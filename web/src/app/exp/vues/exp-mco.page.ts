import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteTimelineComponent,
  type SuiteKpi,
  type SuiteTimelineItem,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type {
  ExpBackupLocation,
  ExpRitualCadence,
  ExpSecretCategory,
  ExpSecretRotationRow,
} from '../tampon/exp.types';

const OPTIONS_LOCATION: readonly { value: ExpBackupLocation; key: string }[] = [
  { value: 'local', key: 'libelle.exp.mco.loc-local' },
  { value: 'external_disk', key: 'libelle.exp.mco.loc-external' },
  { value: 's3', key: 'libelle.exp.mco.loc-s3' },
];

const OPTIONS_SECRET_CAT: readonly ExpSecretCategory[] = [
  'SOCLE_AUTH_SECRET',
  'SOCLE_METRICS_TOKEN',
  'TLS_CERT',
  'PG_PASSWORD',
];

const CADENCES_MCO: readonly { value: ExpRitualCadence; key: string }[] = [
  { value: 'quotidien', key: 'libelle.exp.v2.mco.cadence-quotidien' },
  { value: 'hebdomadaire', key: 'libelle.exp.v2.mco.cadence-hebdomadaire' },
  { value: 'mensuel', key: 'libelle.exp.v2.mco.cadence-mensuel' },
  { value: 'trimestriel', key: 'libelle.exp.v2.mco.cadence-trimestriel' },
];

/** Vue `/exploitation/mco` (OUT-MCO-01 V2) : nuits + runbook I-11, sauvegardes 3-2-1, Liste/Calendrier MCO & double-secret. */
@Component({
  selector: 'exp-mco-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteKpiStripComponent,
    SuiteBadgeComponent,
    SuiteTimelineComponent,
    SuiteDrawerComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" data-cockpit-phase="state">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.mco.phase-etat' | texte }}</p>
      @if (store.etatMco(); as mco) {
        <rjs-suite-kpi-strip [items]="kpis()" />
      }
    </section>

    <div class="exp-actions">
      <button
        type="button"
        class="exp-btn exp-btn-primary"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="store.synchroniserNuits()"
      >
        {{ 'libelle.exp.mco.sync-nuits' | texte }}
      </button>
      <button
        type="button"
        class="exp-btn"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="tiroirSauvegarde.set(true)"
      >
        {{ 'libelle.exp.mco.enregistrer-sauvegarde' | texte }}
      </button>
      <button
        type="button"
        class="exp-btn"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="tiroirSecret.set(true)"
      >
        {{ 'libelle.exp.mco.noter-rotation' | texte }}
      </button>
      <div class="exp-tabs" role="tablist" [attr.aria-label]="'libelle.exp.v2.mco.mode-affichage' | texte">
        <button
          type="button"
          role="tab"
          class="exp-tab"
          [class.exp-tab-active]="modeVue() === 'liste'"
          [attr.aria-selected]="modeVue() === 'liste'"
          (click)="modeVue.set('liste')"
        >
          {{ 'libelle.exp.v2.mco.vue-liste' | texte }}
        </button>
        <button
          type="button"
          role="tab"
          class="exp-tab"
          [class.exp-tab-active]="modeVue() === 'calendrier'"
          [attr.aria-selected]="modeVue() === 'calendrier'"
          (click)="modeVue.set('calendrier')"
        >
          {{ 'libelle.exp.v2.mco.vue-calendrier' | texte }}
        </button>
      </div>
      <a class="exp-btn" routerLink="/programme/exploitation">
        {{ 'libelle.exp.v2.mco.lien-prg-mco' | texte }}
      </a>
      <a class="exp-btn" routerLink="/programme/tickets">
        {{ 'libelle.exp.v2.mco.lien-prg-tickets' | texte }}
      </a>
    </div>

    <section class="exp-phase" data-cockpit-phase="act">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.mco.phase-agir' | texte }}</p>

      <div class="exp-grid-2">
        <section class="exp-panel exp-panel-accent" aria-labelledby="exp-mco-nuits-h">
          <header class="exp-panel-head">
            <h2 id="exp-mco-nuits-h" class="exp-panel-title">{{ 'libelle.exp.mco.nuits-titre' | texte }}</h2>
            @if (store.etatMco(); as mco) {
              <rjs-suite-badge [label]="mco.etat.tauxReussiteNuits30jPct | pct" [tone]="mco.etat.tauxReussiteNuits30jPct >= 90 ? 'ok' : 'warn'" />
            }
          </header>

          @if (nuitsEnIncident().length > 0) {
            <div class="exp-alert-banner">
              <strong class="exp-panel-title">{{ 'libelle.exp.v2.mco.nuits-incident-titre' | texte }}</strong>
              @for (n of nuitsEnIncident(); track n.id) {
                <div class="exp-alert-item">
                  <div>
                    <span class="exp-code">{{ n.ranAt ?? '—' }}</span>
                    <div class="exp-muted">
                      {{ 'libelle.exp.mco.nuit-detail' | texte: { fichier: n.backupFile || '—', anomalies: n.anomaliesCount, duree: n.durationMs } }}
                    </div>
                  </div>
                  <div class="exp-actions">
                    <rjs-suite-badge [label]="n.nightState" [tone]="n.nightState === 'echec' ? 'danger' : 'warn'" />
                    <a
                      class="exp-btn"
                      [class.exp-btn-danger]="n.nightState === 'echec'"
                      [class.exp-btn-warn]="n.nightState !== 'echec'"
                      [routerLink]="['/exploitation/incidents']"
                      [queryParams]="{ runbook: 'I-11' }"
                    >
                      {{ 'libelle.exp.v2.mco.ouvrir-runbook-i11' | texte }}
                    </a>
                  </div>
                </div>
              }
            </div>
          }

          <rjs-suite-timeline
            [items]="timelineNuits()"
            [emptyText]="'libelle.exp.mco.aucune-nuit' | texte"
          />
        </section>

        <section class="exp-panel" aria-labelledby="exp-mco-bkp-h">
          <header class="exp-panel-head">
            <h2 id="exp-mco-bkp-h" class="exp-panel-title">{{ 'libelle.exp.mco.sauvegardes-titre' | texte }}</h2>
            @if (store.etatMco(); as mco) {
              <rjs-suite-badge
                [label]="mco.etat.regle321Conforme ? ('libelle.exp.kpi.conforme' | texte) : ('libelle.exp.kpi.incomplete' | texte)"
                [tone]="mco.etat.regle321Conforme ? 'ok' : 'warn'"
              />
            }
          </header>
          @if (store.sauvegardes().length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.mco.aucune-sauvegarde' | texte }}</p>
          } @else {
            @for (b of store.sauvegardes(); track b.id) {
              <div class="exp-check-row">
                <div>
                  <span class="exp-code">{{ b.fileName }}</span>
                  <div class="exp-muted">{{ b.location }} · {{ b.capturedAt ?? '—' }}</div>
                </div>
                <div class="exp-actions">
                  @if (b.encrypted) {
                    <rjs-suite-badge [label]="'libelle.exp.mco.bkp-chiffree' | texte" tone="info" />
                  }
                  @if (b.verifiedRestore) {
                    <rjs-suite-badge [label]="'libelle.exp.mco.bkp-verifiee' | texte" tone="ok" />
                  }
                </div>
              </div>
            }
          }
        </section>
      </div>

      @if (modeVue() === 'liste') {
        <div class="exp-grid-2">
          <section class="exp-panel" aria-labelledby="exp-mco-rituels-h">
            <header class="exp-panel-head">
              <h2 id="exp-mco-rituels-h" class="exp-panel-title">{{ 'libelle.exp.mco.rituels-titre' | texte }}</h2>
            </header>
            @for (r of store.rituels(); track r.id) {
              <div class="exp-check-row">
                <div>
                  <span class="exp-code">{{ r.code }}</span>
                  <strong>{{ r.title }}</strong>
                  <div class="exp-muted">
                    {{ 'libelle.exp.mco.prochaine-echeance' | texte: { date: r.nextDueAt ?? '—' } }}
                  </div>
                </div>
                <div class="exp-actions">
                  <rjs-suite-badge [label]="r.cadence" tone="neutral" />
                  <button
                    type="button"
                    class="exp-btn exp-btn-ok"
                    [disabled]="store.actionEnCours()"
                    (click)="store.acquitterRituel(r.id, r.revision)"
                  >
                    {{ 'libelle.exp.mco.acquitter' | texte }}
                  </button>
                </div>
              </div>
            }
          </section>

          <section class="exp-panel" aria-labelledby="exp-mco-secrets-h">
            <header class="exp-panel-head">
              <h2 id="exp-mco-secrets-h" class="exp-panel-title">{{ 'libelle.exp.mco.secrets-titre' | texte }}</h2>
            </header>
            <p class="exp-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
            @if (store.secrets().length === 0) {
              <p class="exp-muted">{{ 'libelle.exp.mco.aucune-rotation' | texte }}</p>
            } @else {
              @for (s of store.secrets(); track s.id) {
                <div class="exp-check-row">
                  <div>
                    <span class="exp-code">{{ s.secretCategory }}</span>
                    <div class="exp-muted">{{ s.rotatedAt ?? '—' }} · {{ s.owner }}</div>
                    @if (s.notes) {
                      <div class="exp-muted">{{ s.notes }}</div>
                    }
                  </div>
                  <div class="exp-actions">
                    <rjs-suite-badge
                      [label]="s.previousRemovedAt ? ('libelle.exp.v2.mco.secret-clos-badge' | texte) : ('libelle.exp.v2.mco.secret-double-fenetre' | texte)"
                      [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
                    />
                    <rjs-suite-badge
                      [label]="s.nextDueAt ?? '—'"
                      [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
                    />
                    @if (!s.previousRemovedAt) {
                      <button
                        type="button"
                        class="exp-btn exp-btn-warn"
                        [disabled]="store.actionEnCours()"
                        (click)="cloreAncienSecret(s)"
                      >
                        {{ 'libelle.exp.v2.mco.clore-ancien-secret' | texte }}
                      </button>
                    }
                  </div>
                </div>
              }
            }
          </section>
        </div>
      } @else {
        <!-- Mode Calendrier MCO : regroupement par cadence + bloc dédié échéances de rotation de secrets -->
        <div class="exp-grid-2">
          @for (groupe of calendrierRituels(); track groupe.cadence) {
            <section class="exp-panel exp-panel-accent">
              <header class="exp-panel-head">
                <h2 class="exp-panel-title">{{ groupe.key | texte }}</h2>
                <rjs-suite-badge
                  [label]="'libelle.exp.v2.mco.nb-rituels-cadence' | texte: { nombre: groupe.items.length }"
                  tone="info"
                />
              </header>
              @if (groupe.items.length === 0) {
                <p class="exp-muted">{{ 'libelle.exp.v2.mco.calendrier-vide' | texte }}</p>
              } @else {
                @for (r of groupe.items; track r.id) {
                  <div class="exp-check-row">
                    <div>
                      <span class="exp-code">{{ r.code }}</span>
                      <strong>{{ r.title }}</strong>
                      <div class="exp-muted">
                        {{ 'libelle.exp.mco.prochaine-echeance' | texte: { date: r.nextDueAt ?? '—' } }}
                      </div>
                    </div>
                    <button
                      type="button"
                      class="exp-btn exp-btn-ok"
                      [disabled]="store.actionEnCours()"
                      (click)="store.acquitterRituel(r.id, r.revision)"
                    >
                      {{ 'libelle.exp.mco.acquitter' | texte }}
                    </button>
                  </div>
                }
              }
            </section>
          }
        </div>

        <section class="exp-panel exp-panel-accent" aria-labelledby="exp-mco-cal-secrets-h">
          <header class="exp-panel-head">
            <h2 id="exp-mco-cal-secrets-h" class="exp-panel-title">{{ 'libelle.exp.v2.mco.calendrier-secrets-titre' | texte }}</h2>
          </header>
          <p class="exp-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
          @if (secretsParEcheance().length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.mco.aucune-rotation' | texte }}</p>
          } @else {
            @for (s of secretsParEcheance(); track s.id) {
              <div class="exp-check-row">
                <div>
                  <span class="exp-code">{{ s.secretCategory }}</span>
                  <div class="exp-muted">{{ s.rotatedAt ?? '—' }} · {{ s.owner }}</div>
                  @if (s.notes) {
                    <div class="exp-muted">{{ s.notes }}</div>
                  }
                </div>
                <div class="exp-actions">
                  <rjs-suite-badge
                    [label]="'libelle.exp.v2.mco.secret-echeance-badge' | texte: { date: s.nextDueAt ?? '—' }"
                    [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
                  />
                  @if (!s.previousRemovedAt) {
                    <button
                      type="button"
                      class="exp-btn exp-btn-warn"
                      [disabled]="store.actionEnCours()"
                      (click)="cloreAncienSecret(s)"
                    >
                      {{ 'libelle.exp.v2.mco.clore-ancien-secret' | texte }}
                    </button>
                  } @else {
                    <rjs-suite-badge [label]="'libelle.exp.v2.mco.secret-clos-badge' | texte" tone="ok" />
                  }
                </div>
              </div>
            }
          }
        </section>
      }
    </section>

    <rjs-suite-drawer
      [open]="tiroirSauvegarde()"
      [title]="'libelle.exp.mco.enregistrer-sauvegarde' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirSauvegarde.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.mco.bkp-support' | texte }}</span>
          <select id="exp-bkp-loc" class="exp-select" [value]="bkpLocation()" (change)="bkpLocation.set(inputValue($event))">
            @for (opt of optionsLocation; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === bkpLocation()">{{ opt.key | texte }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.mco.bkp-fichier' | texte }}</span>
          <input id="exp-bkp-file" class="exp-input" [value]="bkpFileName()" (input)="bkpFileName.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.mco.bkp-sha' | texte }}</span>
          <input id="exp-bkp-sha" class="exp-input" [value]="bkpSha()" (input)="bkpSha.set(inputValue($event))" />
        </label>
        <label class="exp-checkbox">
          <input type="checkbox" [checked]="bkpEncrypted()" (change)="bkpEncrypted.set(inputChecked($event))" />
          <span>{{ 'libelle.exp.mco.bkp-chiffree' | texte }}</span>
        </label>
        <label class="exp-checkbox">
          <input type="checkbox" [checked]="bkpVerified()" (change)="bkpVerified.set(inputChecked($event))" />
          <span>{{ 'libelle.exp.mco.bkp-verifiee' | texte }}</span>
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !bkpFileName().trim()"
            (click)="soumettreSauvegarde()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirSauvegarde.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirSecret()"
      [title]="'libelle.exp.mco.noter-rotation' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirSecret.set(false)"
    >
      <div class="exp-form">
        <p class="exp-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.mco.secret-famille' | texte }}</span>
          <select id="exp-sec-cat" class="exp-select" [value]="secCategory()" (change)="secCategory.set(inputValue($event))">
            @for (c of optionsSecretCat; track c) {
              <option [value]="c" [selected]="c === secCategory()">{{ c }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.mco.secret-notes' | texte }}</span>
          <textarea id="exp-sec-notes" class="exp-textarea" [value]="secNotes()" (input)="secNotes.set(inputValue($event))"></textarea>
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours()"
            (click)="soumettreRotation()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirSecret.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ExpMcoPage {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;

  protected readonly optionsLocation = OPTIONS_LOCATION;
  protected readonly optionsSecretCat = OPTIONS_SECRET_CAT;

  protected readonly modeVue = signal<'liste' | 'calendrier'>('liste');

  protected readonly tiroirSauvegarde = signal(false);
  protected readonly bkpLocation = signal<ExpBackupLocation>('external_disk');
  protected readonly bkpFileName = signal('');
  protected readonly bkpSha = signal('');
  protected readonly bkpEncrypted = signal(false);
  protected readonly bkpVerified = signal(false);

  protected readonly tiroirSecret = signal(false);
  protected readonly secCategory = signal<ExpSecretCategory>('SOCLE_AUTH_SECRET');
  protected readonly secNotes = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const etat = this.store.etatMco()?.etat;
    if (!etat) return [];
    return [
      {
        id: 'rpo',
        label: texteDuSite('libelle.exp.mco.kpi-rpo'),
        value: etat.rpoEffectifHeures !== null
          ? texteDuSite('libelle.exp.kpi.nuit-heures', { heures: etat.rpoEffectifHeures })
          : texteDuSite('libelle.exp.kpi.nuit-aucune'),
        tone: etat.rpoEffectifHeures !== null && etat.rpoEffectifHeures <= 24 ? 'ok' : 'warn',
      },
      {
        id: 'nuits30j',
        label: texteDuSite('libelle.exp.mco.kpi-nuits'),
        value: `${etat.tauxReussiteNuits30jPct} %`,
        hint: texteDuSite('libelle.exp.mco.kpi-nuits-hint', { ok: etat.nuitsOk30j, total: etat.nuitsTotal30j }),
        tone: etat.tauxReussiteNuits30jPct >= 90 ? 'ok' : 'warn',
      },
      {
        id: 'regle321',
        label: texteDuSite('libelle.exp.kpi.regle-321'),
        value: etat.regle321Conforme
          ? texteDuSite('libelle.exp.kpi.conforme')
          : texteDuSite('libelle.exp.kpi.incomplete'),
        tone: etat.regle321Conforme ? 'ok' : 'warn',
      },
      {
        id: 'rotations',
        label: texteDuSite('libelle.exp.mco.kpi-rotations'),
        value: etat.rotationsDues,
        hint: texteDuSite('libelle.exp.mco.kpi-rotations-hint', { attente: etat.secretsEnAttenteRetrait }),
        tone: etat.rotationsDues > 0 ? 'warn' : 'ok',
      },
    ];
  });

  protected readonly nuitsEnIncident = computed(() =>
    (this.store.etatMco()?.nuits ?? []).filter((n) => n.nightState === 'echec' || n.nightState === 'anomalies'),
  );

  protected readonly timelineNuits = computed<SuiteTimelineItem[]>(() =>
    (this.store.etatMco()?.nuits ?? []).map((n) => ({
      id: n.id,
      at: n.ranAt ?? '—',
      title: n.nightState,
      detail: texteDuSite('libelle.exp.mco.nuit-detail', {
        fichier: n.backupFile || '—',
        anomalies: n.anomaliesCount,
        duree: n.durationMs,
      }),
      badge: n.restoreOk ? texteDuSite('libelle.exp.mco.bkp-verifiee') : n.nightState,
      tone: n.nightState === 'ok' ? 'ok' : n.nightState === 'anomalies' ? 'warn' : 'danger',
    })),
  );

  protected readonly calendrierRituels = computed(() => {
    const rituels = this.store.rituels();
    return CADENCES_MCO.map((cad) => ({
      cadence: cad.value,
      key: cad.key,
      items: rituels
        .filter((r) => r.cadence === cad.value)
        .sort((a, b) => String(a.nextDueAt ?? '').localeCompare(String(b.nextDueAt ?? ''))),
    }));
  });

  protected readonly secretsParEcheance = computed(() =>
    [...this.store.secrets()].sort((a, b) => String(a.nextDueAt ?? '9999-12-31').localeCompare(String(b.nextDueAt ?? '9999-12-31'))),
  );

  protected async cloreAncienSecret(rot: ExpSecretRotationRow): Promise<void> {
    const ok = await this.store.cloreRotationSecret(rot.id, rot.revision);
    if (ok) {
      this.store.notifier({
        text: texteDuSite('libelle.exp.v2.mco.toast-secret-clos', { categorie: rot.secretCategory }),
      });
    }
  }

  protected async soumettreSauvegarde(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const ok = await this.store.enregistrerSauvegarde({
      instanceId: iid,
      location: this.bkpLocation(),
      encrypted: this.bkpEncrypted(),
      fileName: this.bkpFileName().trim(),
      sha256: this.bkpSha().trim(),
      verifiedRestore: this.bkpVerified(),
    });
    if (ok) {
      this.bkpFileName.set('');
      this.bkpSha.set('');
      this.tiroirSauvegarde.set(false);
    }
  }

  protected async soumettreRotation(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const ok = await this.store.noterRotationSecret({
      instanceId: iid,
      secretCategory: this.secCategory(),
      notes: this.secNotes().trim(),
    });
    if (ok) {
      this.secNotes.set('');
      this.tiroirSecret.set(false);
    }
  }
}
