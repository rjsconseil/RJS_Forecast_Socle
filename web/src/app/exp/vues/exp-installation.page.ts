import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteTimelineComponent,
  type SuiteTimelineItem,
  type SuiteTone,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type { ExpDeploymentStatus, ExpManifestRow } from '../tampon/exp.types';

type OngletInstall = 'manifestes' | 'deploiements' | 'controles';

const OPTIONS_SOURCE: readonly { value: 'github' | 'local'; key: string }[] = [
  { value: 'github', key: 'libelle.exp.inst.source-github' },
  { value: 'local', key: 'libelle.exp.inst.source-local' },
];

const OPTIONS_DEP_STATUT: readonly { value: ExpDeploymentStatus; key: string }[] = [
  { value: 'reussi', key: 'libelle.exp.inst.dep-reussi' },
  { value: 'echec', key: 'libelle.exp.inst.dep-echec' },
  { value: 'rollback', key: 'libelle.exp.inst.dep-rollback' },
  { value: 'planifie', key: 'libelle.exp.inst.dep-planifie' },
];

/** Vue `/exploitation/installation` : éditeur/validateur YAML, journal déploiements & contrôles de réception. */
@Component({
  selector: 'exp-installation-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, SuiteDrawerComponent, SuiteTimelineComponent],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <div class="exp-panel-head">
      <div class="exp-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="exp-tab"
          [class.exp-tab-active]="onglet() === 'manifestes'"
          [attr.aria-selected]="onglet() === 'manifestes'"
          (click)="onglet.set('manifestes')"
        >
          {{ 'libelle.exp.inst.onglet-manifestes' | texte }}
        </button>
        <button
          type="button"
          role="tab"
          class="exp-tab"
          [class.exp-tab-active]="onglet() === 'deploiements'"
          [attr.aria-selected]="onglet() === 'deploiements'"
          (click)="onglet.set('deploiements')"
        >
          {{ 'libelle.exp.inst.onglet-deploiements' | texte }}
        </button>
        <button
          type="button"
          role="tab"
          class="exp-tab"
          [class.exp-tab-active]="onglet() === 'controles'"
          [attr.aria-selected]="onglet() === 'controles'"
          (click)="onglet.set('controles')"
        >
          {{ 'libelle.exp.inst.onglet-controles' | texte }}
        </button>
      </div>

      <div class="exp-actions">
        <button
          type="button"
          class="exp-btn"
          [disabled]="store.actionEnCours() || !store.instanceId()"
          (click)="tiroirDeploiement.set(true)"
        >
          {{ 'libelle.exp.inst.enregistrer-deploiement' | texte }}
        </button>
        <button
          type="button"
          class="exp-btn exp-btn-primary"
          [disabled]="store.actionEnCours() || !store.instanceId()"
          (click)="store.executerControleLocal()"
        >
          {{ 'libelle.exp.inst.executer-local' | texte }}
        </button>
      </div>
    </div>

    @if (onglet() === 'manifestes') {
      <div class="exp-grid-2">
        <section class="exp-panel" aria-labelledby="exp-yaml-editeur-h">
          <header class="exp-panel-head">
            <h2 id="exp-yaml-editeur-h" class="exp-panel-title">{{ 'libelle.exp.inst.editeur-titre' | texte }}</h2>
            @if (manifesteSelectionne(); as sel) {
              <rjs-suite-badge
                [label]="sel.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                [tone]="sel.validationOk ? 'ok' : 'danger'"
              />
            }
          </header>

          <div class="exp-form">
            <label class="exp-field">
              <span class="exp-field-label">{{ 'libelle.exp.inst.version-label' | texte }}</span>
              <input
                id="exp-yaml-version"
                class="exp-input"
                [value]="yamlVersion()"
                (input)="yamlVersion.set(inputValue($event))"
              />
            </label>
            <label class="exp-field">
              <span class="exp-field-label">{{ 'libelle.exp.inst.yaml-label' | texte }}</span>
              <textarea
                id="exp-yaml-content"
                class="exp-textarea exp-textarea-mono"
                [value]="yamlContent()"
                (input)="yamlContent.set(inputValue($event))"
              ></textarea>
            </label>

            @if (manifesteSelectionne()?.validationErrors?.length) {
              <ul class="exp-list" role="alert">
                @for (err of manifesteSelectionne()!.validationErrors; track $index) {
                  <li>{{ err }}</li>
                }
              </ul>
            }

            <div class="exp-actions">
              <button
                type="button"
                class="exp-btn exp-btn-primary"
                [disabled]="store.actionEnCours() || !store.instanceId() || !yamlVersion().trim() || !yamlContent().trim()"
                (click)="enregistrerNouveauManifeste()"
              >
                {{ 'libelle.exp.inst.enregistrer-manifeste' | texte }}
              </button>
              @if (manifesteSelectionne(); as sel) {
                <button
                  type="button"
                  class="exp-btn exp-btn-ok"
                  [disabled]="store.actionEnCours() || !yamlContent().trim()"
                  (click)="revaliderManifeste(sel)"
                >
                  {{ 'libelle.exp.inst.valider-manifeste' | texte }}
                </button>
              }
            </div>
          </div>
        </section>

        <section class="exp-panel" aria-labelledby="exp-yaml-hist-h">
          <header class="exp-panel-head">
            <h2 id="exp-yaml-hist-h" class="exp-panel-title">{{ 'libelle.exp.inst.manifestes-historique' | texte }}</h2>
          </header>

          @if (store.manifestes().length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.inst.aucun-manifeste' | texte }}</p>
          } @else {
            @for (m of store.manifestes(); track m.id) {
              <div
                class="exp-check-row exp-row-click"
                role="button"
                tabindex="0"
                (click)="chargerManifeste(m)"
                (keydown.enter)="chargerManifeste(m)"
              >
                <div>
                  <span class="exp-code">{{ m.versionLabel }}</span>
                  <div class="exp-muted">{{ m.validatedAt ?? '—' }}</div>
                </div>
                <rjs-suite-badge
                  [label]="m.validationOk ? ('libelle.exp.inst.manifeste-valide' | texte) : ('libelle.exp.inst.manifeste-invalide' | texte)"
                  [tone]="m.validationOk ? 'ok' : 'danger'"
                />
              </div>
            }
          }
        </section>
      </div>
    }

    @if (onglet() === 'deploiements') {
      <section class="exp-panel" aria-labelledby="exp-dep-h">
        <header class="exp-panel-head">
          <h2 id="exp-dep-h" class="exp-panel-title">{{ 'libelle.exp.inst.onglet-deploiements' | texte }}</h2>
        </header>
        @if (store.deploiements().length === 0) {
          <p class="exp-muted">{{ 'libelle.exp.inst.aucun-deploiement' | texte }}</p>
        } @else {
          <div class="exp-table-wrap">
            <table class="exp-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.exp.inst.dep-col-date' | texte }}</th>
                  <th>{{ 'libelle.exp.inst.dep-col-ref' | texte }}</th>
                  <th>{{ 'libelle.exp.inst.dep-col-options' | texte }}</th>
                  <th>{{ 'libelle.commun.statut' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (d of store.deploiements(); track d.id) {
                  <tr>
                    <td><span class="exp-code">{{ d.startedAt ?? '—' }}</span></td>
                    <td>
                      <strong>{{ d.targetRef }}</strong>
                      <div class="exp-muted">{{ d.source }} · {{ d.commitSha || '—' }}</div>
                    </td>
                    <td>
                      <div class="exp-actions">
                        @if (d.dryRun) {
                          <rjs-suite-badge [label]="'libelle.exp.inst.dep-dryrun' | texte" tone="info" />
                        }
                        @if (d.dbMigrated) {
                          <rjs-suite-badge [label]="'libelle.exp.inst.dep-db' | texte" tone="accent" />
                        }
                      </div>
                    </td>
                    <td>
                      <rjs-suite-badge [label]="d.status" [tone]="toneDeploiement(d.status)" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    }

    @if (onglet() === 'controles') {
      <section class="exp-panel" aria-labelledby="exp-chk-h">
        <header class="exp-panel-head">
          <h2 id="exp-chk-h" class="exp-panel-title">{{ 'libelle.exp.inst.onglet-controles' | texte }}</h2>
        </header>
        <rjs-suite-timeline
          [items]="timelineControles()"
          [emptyText]="'libelle.exp.inst.aucun-controle' | texte"
        />
      </section>
    }

    <rjs-suite-drawer
      [open]="tiroirDeploiement()"
      [title]="'libelle.exp.inst.enregistrer-deploiement' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirDeploiement.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inst.dep-source' | texte }}</span>
          <select id="exp-dep-source" class="exp-select" [value]="depSource()" (change)="depSource.set(inputValue($event))">
            @for (opt of optionsSource; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === depSource()">{{ opt.key | texte }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inst.dep-ref' | texte }}</span>
          <input id="exp-dep-ref" class="exp-input" [value]="depRef()" (input)="depRef.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inst.dep-sha' | texte }}</span>
          <input id="exp-dep-sha" class="exp-input" [value]="depSha()" (input)="depSha.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.commun.statut' | texte }}</span>
          <select id="exp-dep-status" class="exp-select" [value]="depStatus()" (change)="depStatus.set(inputValue($event))">
            @for (opt of optionsDepStatut; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === depStatus()">{{ opt.key | texte }}</option>
            }
          </select>
        </label>
        <label class="exp-checkbox">
          <input type="checkbox" [checked]="depDryRun()" (change)="depDryRun.set(inputChecked($event))" />
          <span>{{ 'libelle.exp.inst.dep-dryrun' | texte }}</span>
        </label>
        <label class="exp-checkbox">
          <input type="checkbox" [checked]="depDbMigrated()" (change)="depDbMigrated.set(inputChecked($event))" />
          <span>{{ 'libelle.exp.inst.dep-db' | texte }}</span>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inst.dep-resume' | texte }}</span>
          <textarea id="exp-dep-summary" class="exp-textarea" [value]="depSummary()" (input)="depSummary.set(inputValue($event))"></textarea>
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !depRef().trim()"
            (click)="soumettreDeploiement()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirDeploiement.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ExpInstallationPage {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;

  protected readonly optionsSource = OPTIONS_SOURCE;
  protected readonly optionsDepStatut = OPTIONS_DEP_STATUT;

  protected readonly onglet = signal<OngletInstall>('manifestes');
  protected readonly manifesteActifId = signal<string | null>(null);
  protected readonly yamlVersion = signal('v1.3.0-custom');
  protected readonly yamlContent = signal('');

  protected readonly tiroirDeploiement = signal(false);
  protected readonly depSource = signal<'github' | 'local'>('github');
  protected readonly depRef = signal('v1.3.0');
  protected readonly depSha = signal('');
  protected readonly depStatus = signal<ExpDeploymentStatus>('reussi');
  protected readonly depDryRun = signal(false);
  protected readonly depDbMigrated = signal(false);
  protected readonly depSummary = signal('');

  protected readonly manifesteSelectionne = computed<ExpManifestRow | null>(() => {
    const id = this.manifesteActifId();
    const list = this.store.manifestes();
    return (id ? list.find((m) => m.id === id) : list[0]) ?? null;
  });

  protected readonly timelineControles = computed<SuiteTimelineItem[]>(() =>
    this.store.controles().map((c) => ({
      id: c.id,
      at: c.checkedAt ?? '—',
      title: c.summary,
      detail: texteDuSite('libelle.exp.inst.controle-score', { ok: c.passedCount, ko: c.failedCount }),
      badge: `${c.checkType} · ${c.status}`,
      tone: c.status === 'ok' ? 'ok' : c.status === 'warning' ? 'warn' : 'danger',
    })),
  );

  constructor() {
    const premier = this.store.manifestes()[0];
    if (premier) {
      this.manifesteActifId.set(premier.id);
      this.yamlVersion.set(premier.versionLabel);
      this.yamlContent.set(premier.yamlContent);
    }
  }

  protected chargerManifeste(m: ExpManifestRow): void {
    this.manifesteActifId.set(m.id);
    this.yamlVersion.set(m.versionLabel);
    this.yamlContent.set(m.yamlContent);
  }

  protected async enregistrerNouveauManifeste(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const saved = await this.store.enregistrerManifeste({
      instanceId: iid,
      versionLabel: this.yamlVersion().trim(),
      yamlContent: this.yamlContent(),
    });
    if (saved) this.manifesteActifId.set(saved.id);
  }

  protected async revaliderManifeste(m: ExpManifestRow): Promise<void> {
    const updated = await this.store.validerManifeste(m.id, m.revision, this.yamlContent());
    if (updated) this.manifesteActifId.set(updated.id);
  }

  protected async soumettreDeploiement(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const ok = await this.store.enregistrerDeploiement({
      instanceId: iid,
      source: this.depSource(),
      targetRef: this.depRef().trim(),
      commitSha: this.depSha().trim(),
      dryRun: this.depDryRun(),
      dbMigrated: this.depDbMigrated(),
      status: this.depStatus(),
      summary: this.depSummary().trim(),
    });
    if (ok) {
      this.tiroirDeploiement.set(false);
      this.onglet.set('deploiements');
    }
  }

  protected toneDeploiement(status: string): SuiteTone {
    if (status === 'reussi') return 'ok';
    if (status === 'echec') return 'danger';
    if (status === 'rollback') return 'warn';
    return 'info';
  }
}
