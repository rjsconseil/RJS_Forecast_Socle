import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import type { ExpBackupLocation, ExpSecretCategory } from '../tampon/exp.types';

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

/** Vue `/exploitation/mco` : synchro nuit.json, sauvegardes 3-2-1, rituels MCO & rotations de secrets. */
@Component({
  selector: 'exp-mco-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, SuiteKpiStripComponent, SuiteBadgeComponent, SuiteTimelineComponent, SuiteDrawerComponent],
  styleUrls: ['../exp-ui.scss'],
  template: `
    @if (store.etatMco(); as mco) {
      <rjs-suite-kpi-strip [items]="kpis()" />
    }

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
    </div>

    <div class="exp-grid-2">
      <section class="exp-panel" aria-labelledby="exp-mco-nuits-h">
        <header class="exp-panel-head">
          <h2 id="exp-mco-nuits-h" class="exp-panel-title">{{ 'libelle.exp.mco.nuits-titre' | texte }}</h2>
          @if (store.etatMco(); as mco) {
            <rjs-suite-badge [label]="mco.etat.tauxReussiteNuits30jPct | pct" [tone]="mco.etat.tauxReussiteNuits30jPct >= 90 ? 'ok' : 'warn'" />
          }
        </header>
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
              <rjs-suite-badge
                [label]="s.nextDueAt ?? '—'"
                [tone]="s.previousRemovedAt ? 'ok' : 'warn'"
              />
            </div>
          }
        }
      </section>
    </div>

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

  protected readonly tiroirSauvegarde = signal(false);
  protected readonly bkpLocation = signal<ExpBackupLocation>('external_disk');
  protected readonly bkpFileName = signal('');
  protected readonly bkpSha = signal('');
  protected readonly bkpEncrypted = signal(true);
  protected readonly bkpVerified = signal(true);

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
