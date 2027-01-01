import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteTimelineComponent,
  suiteRate,
  suiteState,
  suiteStateOptions,
  type SuiteKpi,
  type SuiteTabItem,
  type SuiteTimelineItem,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type { ExpBackupLocation, ExpSecretCategory, ExpSecretRotationRow } from '../tampon/exp.types';

const OPTIONS_SECRET_CAT: readonly ExpSecretCategory[] = [
  'SOCLE_AUTH_SECRET',
  'SOCLE_METRICS_TOKEN',
  'TLS_CERT',
  'PG_PASSWORD',
];

/** Outil « MCO & Sauvegardes » : les nuits, les sauvegardes 3-2-1, les rituels et la rotation des secrets. */
@Component({
  selector: 'exp-mco-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMomentPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteTimelineComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        @if (store.etatMco(); as mco) {
          <rjs-suite-kpi-strip [items]="kpis()" />
        }

        @if (nuitsEnIncident().length > 0) {
          <rjs-suite-panel [title]="'libelle.exp.v2.mco.nuits-incident-titre' | texte" accent>
            <a panelActions class="suite-btn suite-btn-warn" [routerLink]="'exp-incidents' | suiteLink" [queryParams]="{ runbook: 'I-11' }">
              {{ 'libelle.exp.v2.mco.ouvrir-runbook-i11' | texte }}
            </a>
            @for (n of nuitsEnIncident(); track n.id) {
              <div class="suite-row">
                <div>
                  <strong>{{ n.ranAt | suiteMoment }}</strong>
                  <div class="suite-muted">
                    {{ 'libelle.exp.mco.nuit-detail' | texte: { fichier: n.backupFile || '—', anomalies: n.anomaliesCount, duree: n.durationMs } }}
                  </div>
                </div>
                <rjs-suite-state [of]="etats.nuit" [value]="n.nightState" />
              </div>
            }
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button
            type="button"
            class="suite-btn suite-btn-primary"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="store.synchroniserNuits()"
          >
            {{ 'libelle.exp.mco.sync-nuits' | texte }}
          </button>
          <button
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="tiroirSauvegarde.set(true)"
          >
            {{ 'libelle.exp.mco.enregistrer-sauvegarde' | texte }}
          </button>
          <button
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="tiroirSecret.set(true)"
          >
            {{ 'libelle.exp.mco.noter-rotation' | texte }}
          </button>
        </ng-container>

        <div class="suite-grid-2">
          <rjs-suite-panel [title]="'libelle.exp.mco.nuits-titre' | texte" accent>
            <ng-container panelActions>
              @if (store.etatMco(); as mco) {
                @let nuits = taux(mco.etat.tauxReussiteNuits30jPct, mco.etat.nuitsTotal30j, 90);
                <rjs-suite-badge [label]="nuits.value" [tone]="nuits.tone" />
              }
            </ng-container>

            <rjs-suite-timeline [items]="timelineNuits()" [emptyText]="'libelle.exp.mco.aucune-nuit' | texte" />
          </rjs-suite-panel>

          <rjs-suite-panel [title]="'libelle.exp.mco.sauvegardes-titre' | texte">
            <ng-container panelActions>
              @if (store.etatMco(); as mco) {
                <rjs-suite-badge
                  [label]="mco.etat.regle321Conforme ? ('libelle.exp.kpi.conforme' | texte) : ('libelle.exp.kpi.incomplete' | texte)"
                  [tone]="mco.etat.regle321Conforme ? 'ok' : 'warn'"
                />
              }
            </ng-container>
            @if (store.sauvegardes().length === 0) {
              <p class="suite-muted">{{ 'libelle.exp.mco.aucune-sauvegarde' | texte }}</p>
            } @else {
              @for (b of store.sauvegardes(); track b.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ b.fileName }}</span>
                    <div class="suite-muted">{{ b.location | suiteState: etats.support }} · {{ b.capturedAt | suiteMoment }}</div>
                  </div>
                  <div class="suite-actions">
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
          </rjs-suite-panel>
        </div>

        <rjs-suite-tabs [tabs]="modesVue" [label]="'libelle.exp.v2.mco.mode-affichage' | texte" [(active)]="modeVue" />

        @if (modeVue() === 'liste') {
          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.exp.mco.rituels-titre' | texte">
              @for (r of store.rituels(); track r.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ r.code }}</span>
                    <strong>{{ r.title }}</strong>
                    <div class="suite-muted">
                      {{ 'libelle.exp.mco.prochaine-echeance' | texte: { date: (r.nextDueAt | suiteMoment) } }}
                    </div>
                  </div>
                  <div class="suite-actions">
                    <rjs-suite-state [of]="etats.cadence" [value]="r.cadence" />
                    <button
                      type="button"
                      class="suite-btn suite-btn-ok"
                      [disabled]="store.actionEnCours()"
                      (click)="store.acquitterRituel(r.id, r.revision)"
                    >
                      {{ 'libelle.exp.mco.acquitter' | texte }}
                    </button>
                  </div>
                </div>
              }
            </rjs-suite-panel>

            <rjs-suite-panel [title]="'libelle.exp.mco.secrets-titre' | texte">
              <p class="suite-alert suite-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
              @if (store.secrets().length === 0) {
                <p class="suite-muted">{{ 'libelle.exp.mco.aucune-rotation' | texte }}</p>
              } @else {
                @for (s of store.secrets(); track s.id) {
                  <div class="suite-row">
                    <div>
                      <span class="suite-code">{{ s.secretCategory }}</span>
                      <div class="suite-muted">{{ s.rotatedAt | suiteMoment }} · {{ s.owner }}</div>
                      @if (s.notes) {
                        <div class="suite-muted">{{ s.notes }}</div>
                      }
                    </div>
                    <div class="suite-actions">
                      <rjs-suite-badge
                        [label]="s.previousRemovedAt ? ('libelle.exp.v2.mco.secret-clos-badge' | texte) : ('libelle.exp.v2.mco.secret-double-fenetre' | texte)"
                        [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
                      />
                      <rjs-suite-badge [label]="s.nextDueAt | suiteMoment" [tone]="s.previousRemovedAt ? 'ok' : 'warn'" />
                      @if (!s.previousRemovedAt) {
                        <button
                          type="button"
                          class="suite-btn suite-btn-warn"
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
            </rjs-suite-panel>
          </div>
        } @else {
          <!-- Calendrier : les rituels par cadence, puis les secrets à tourner, du plus pressé au moins pressé. -->
          <div class="suite-grid-2">
            @for (groupe of calendrierRituels(); track groupe.cadence) {
              <rjs-suite-panel [title]="groupe.cadence | suiteState: etats.cadence" accent>
                <rjs-suite-badge panelActions
                  [label]="'libelle.exp.v2.mco.nb-rituels-cadence' | texte: { nombre: groupe.items.length }"
                  tone="info"
                />
                @if (groupe.items.length === 0) {
                  <p class="suite-muted">{{ 'libelle.exp.v2.mco.calendrier-vide' | texte }}</p>
                } @else {
                  @for (r of groupe.items; track r.id) {
                    <div class="suite-row">
                      <div>
                        <span class="suite-code">{{ r.code }}</span>
                        <strong>{{ r.title }}</strong>
                        <div class="suite-muted">
                          {{ 'libelle.exp.mco.prochaine-echeance' | texte: { date: (r.nextDueAt | suiteMoment) } }}
                        </div>
                      </div>
                      <button
                        type="button"
                        class="suite-btn suite-btn-ok"
                        [disabled]="store.actionEnCours()"
                        (click)="store.acquitterRituel(r.id, r.revision)"
                      >
                        {{ 'libelle.exp.mco.acquitter' | texte }}
                      </button>
                    </div>
                  }
                }
              </rjs-suite-panel>
            }
          </div>

          <rjs-suite-panel [title]="'libelle.exp.v2.mco.calendrier-secrets-titre' | texte" accent>
            <p class="suite-alert suite-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
            @if (secretsParEcheance().length === 0) {
              <p class="suite-muted">{{ 'libelle.exp.mco.aucune-rotation' | texte }}</p>
            } @else {
              @for (s of secretsParEcheance(); track s.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ s.secretCategory }}</span>
                    <div class="suite-muted">{{ s.rotatedAt | suiteMoment }} · {{ s.owner }}</div>
                    @if (s.notes) {
                      <div class="suite-muted">{{ s.notes }}</div>
                    }
                  </div>
                  <div class="suite-actions">
                    <rjs-suite-badge
                      [label]="'libelle.exp.v2.mco.secret-echeance-badge' | texte: { date: (s.nextDueAt | suiteMoment) }"
                      [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
                    />
                    @if (!s.previousRemovedAt) {
                      <button
                        type="button"
                        class="suite-btn suite-btn-warn"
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
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="tiroirSauvegarde()"
        [title]="'libelle.exp.mco.enregistrer-sauvegarde' | texte"
        [error]="store.erreur()"
        (closed)="tiroirSauvegarde.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-bkp-loc" [label]="'libelle.exp.mco.bkp-support' | texte" [options]="optionsLocation" [(value)]="bkpLocation" />
          <rjs-suite-field name="exp-bkp-file" [label]="'libelle.exp.mco.bkp-fichier' | texte" [(value)]="bkpFileName" />
          <rjs-suite-field name="exp-bkp-sha" [label]="'libelle.exp.mco.bkp-sha' | texte" [(value)]="bkpSha" />
          <rjs-suite-check [label]="'libelle.exp.mco.bkp-chiffree' | texte" [(checked)]="bkpEncrypted" />
          <rjs-suite-check [label]="'libelle.exp.mco.bkp-verifiee' | texte" [(checked)]="bkpVerified" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !bkpFileName().trim()"
          (save)="soumettreSauvegarde()"
          (cancelled)="tiroirSauvegarde.set(false)"
        />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroirSecret()"
        [title]="'libelle.exp.mco.noter-rotation' | texte"
        [error]="store.erreur()"
        (closed)="tiroirSecret.set(false)"
      >
        <div class="suite-form">
          <p class="suite-alert suite-alert-warn">{{ 'libelle.exp.mco.secret-avertissement' | texte }}</p>
          <rjs-suite-field name="exp-sec-cat" [label]="'libelle.exp.mco.secret-famille' | texte" [options]="optionsSecretCat" [(value)]="secCategory" />
          <rjs-suite-field name="exp-sec-notes" kind="longtext" [label]="'libelle.exp.mco.secret-notes' | texte" [(value)]="secNotes" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours()"
          (save)="soumettreRotation()"
          (cancelled)="tiroirSecret.set(false)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpMcoPage {
  protected readonly store = inject(ExpStore);

  protected readonly etats = EXP_ETATS;
  protected readonly taux = suiteRate;
  protected readonly optionsLocation = suiteStateOptions(EXP_ETATS.support);
  protected readonly optionsSecretCat = OPTIONS_SECRET_CAT;

  protected readonly modesVue: readonly SuiteTabItem<'liste' | 'calendrier'>[] = [
    { id: 'liste', key: 'libelle.exp.v2.mco.vue-liste' },
    { id: 'calendrier', key: 'libelle.exp.v2.mco.vue-calendrier' },
  ];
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
        ...suiteRate(etat.tauxReussiteNuits30jPct, etat.nuitsTotal30j, 90),
        hint: texteDuSite('libelle.exp.mco.kpi-nuits-hint', { ok: etat.nuitsOk30j, total: etat.nuitsTotal30j }),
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
    (this.store.etatMco()?.nuits ?? []).map((n) => {
      const { label, tone } = suiteState(EXP_ETATS.nuit, n.nightState);
      return {
        id: n.id,
        at: n.ranAt,
        title: label,
        detail: texteDuSite('libelle.exp.mco.nuit-detail', {
          fichier: n.backupFile || '—',
          anomalies: n.anomaliesCount,
          duree: n.durationMs,
        }),
        badge: n.restoreOk ? texteDuSite('libelle.exp.mco.bkp-verifiee') : undefined,
        tone,
      };
    }),
  );

  protected readonly calendrierRituels = computed(() => {
    const rituels = this.store.rituels();
    return suiteStateOptions(EXP_ETATS.cadence).map(({ value: cadence }) => ({
      cadence,
      items: rituels
        .filter((r) => r.cadence === cadence)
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
