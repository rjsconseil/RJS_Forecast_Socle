import { copierTexte } from '../../shared/copier';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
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
import type { ExpDeploymentStatus, ExpInstallMode, ExpManifestRow } from '../tampon/exp.types';

type OngletInstall = 'manifestes' | 'deploiements' | 'controles';
type ExpYamlDiffKind = 'ctx' | 'add' | 'del';

interface ExpYamlDiffLine {
  readonly kind: ExpYamlDiffKind;
  readonly prefix: string;
  readonly text: string;
}

const OPTIONS_MODE_CLI: readonly ExpInstallMode[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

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

/** Comparateur pur ligne à ligne de deux révisions texte YAML (LCS sans aucun calcul métier). */
function calculerDiffLignesYaml(texteA: string, texteB: string): readonly ExpYamlDiffLine[] {
  const lignesA = texteA ? texteA.split(/\r?\n/) : [];
  const lignesB = texteB ? texteB.split(/\r?\n/) : [];
  const lenA = lignesA.length;
  const lenB = lignesB.length;

  if (lenA === 0 && lenB === 0) return [];

  if (lenA > 300 || lenB > 300) {
    const out: ExpYamlDiffLine[] = [];
    const borne = lenA > lenB ? lenA : lenB;
    for (let i = 0; i < borne; i += 1) {
      const a = lignesA[i];
      const b = lignesB[i];
      if (a === b && a !== undefined) {
        out.push({ kind: 'ctx', prefix: ' ', text: a });
      } else {
        if (a !== undefined) out.push({ kind: 'del', prefix: '-', text: a });
        if (b !== undefined) out.push({ kind: 'add', prefix: '+', text: b });
      }
    }
    return out;
  }

  const dp: number[][] = Array.from({ length: lenA + 1 }, () => new Array<number>(lenB + 1).fill(0));
  for (let i = lenA - 1; i >= 0; i -= 1) {
    for (let j = lenB - 1; j >= 0; j -= 1) {
      if (lignesA[i] === lignesB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const resultat: ExpYamlDiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < lenA && j < lenB) {
    if (lignesA[i] === lignesB[j]) {
      resultat.push({ kind: 'ctx', prefix: ' ', text: lignesA[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      resultat.push({ kind: 'del', prefix: '-', text: lignesA[i] });
      i += 1;
    } else {
      resultat.push({ kind: 'add', prefix: '+', text: lignesB[j] });
      j += 1;
    }
  }
  while (i < lenA) {
    resultat.push({ kind: 'del', prefix: '-', text: lignesA[i] });
    i += 1;
  }
  while (j < lenB) {
    resultat.push({ kind: 'add', prefix: '+', text: lignesB[j] });
    j += 1;
  }
  return resultat;
}

/** Vue `/exploitation/installation` (OUT-MNT-01) : éditeur/validateur YAML, diff visuel, assistant CLI M1–M6 & contrôles. */
@Component({
  selector: 'exp-installation-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, SuiteDrawerComponent, SuiteTimelineComponent],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" aria-labelledby="exp-inst-phase-1">
      <p id="exp-inst-phase-1" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-inst-etat' | texte }}</p>

      @if (store.brouillonYamlCapacite()) {
        <section class="exp-alert-info" [attr.aria-label]="'libelle.exp.v2.mnt.cap-brouillon-charger' | texte">
          <p>{{ 'libelle.exp.v2.mnt.cap-brouillon-msg' | texte }}</p>
          <div class="exp-actions">
            <button type="button" class="exp-btn exp-btn-primary" (click)="chargerBrouillonCapacite()">
              {{ 'libelle.exp.v2.mnt.cap-brouillon-charger' | texte }}
            </button>
            <button type="button" class="exp-btn" (click)="ignorerBrouillonCapacite()">
              {{ 'libelle.exp.v2.mnt.cap-brouillon-ignorer' | texte }}
            </button>
          </div>
        </section>
      }

      <section class="exp-panel exp-panel-accent" aria-labelledby="exp-inst-etat-h">
        <header class="exp-panel-head">
          <h2 id="exp-inst-etat-h" class="exp-panel-title">{{ 'libelle.exp.v2.mnt.inst-etat-titre' | texte }}</h2>
        </header>
        <div class="exp-stat-grid">
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.inst-kpi-manifeste' | texte }}</span>
            <span class="exp-code">{{ manifesteSelectionne()?.versionLabel ?? '—' }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.inst-kpi-revisions' | texte }}</span>
            <span class="exp-stat-value">{{ store.manifestes().length }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.inst-kpi-deploiement' | texte }}</span>
            <span class="exp-code">{{ store.deploiements()[0]?.targetRef ?? '—' }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.inst-kpi-controle' | texte }}</span>
            @if (store.controles()[0]; as chk) {
              <rjs-suite-badge [label]="chk.status" [tone]="chk.status === 'ok' ? 'ok' : chk.status === 'warning' ? 'warn' : 'danger'" />
            } @else {
              <span class="exp-muted">—</span>
            }
          </div>
        </div>
      </section>
    </section>

    <section class="exp-phase" aria-labelledby="exp-inst-phase-2">
      <p id="exp-inst-phase-2" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-inst-agir' | texte }}</p>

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
            (click)="ouvrirTiroirDeploiement()"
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
          <button
            type="button"
            class="exp-btn"
            [disabled]="store.manifestes().length === 0"
            (click)="ouvrirTiroirDiff()"
          >
            {{ 'libelle.exp.v2.mnt.diff-ouvrir' | texte }}
          </button>
          <button
            type="button"
            class="exp-btn"
            (click)="ouvrirTiroirCli()"
          >
            {{ 'libelle.exp.v2.mnt.cli-ouvrir' | texte }}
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
    </section>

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

    <rjs-suite-drawer
      [open]="tiroirDiff()"
      [title]="'libelle.exp.v2.mnt.diff-titre' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirDiff.set(false)"
    >
      <div class="exp-form">
        @if (store.manifestes().length < 2) {
          <p class="exp-alert-warn">{{ 'libelle.exp.v2.mnt.diff-besoin-deux' | texte }}</p>
        }

        <div class="exp-grid-2">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.diff-rev-a' | texte }}</span>
            <select id="exp-diff-rev-a" class="exp-select" [value]="diffRevAId()" (change)="diffRevASel.set(inputValue($event))">
              @for (m of store.manifestes(); track m.id) {
                <option [value]="m.id" [selected]="m.id === diffRevAId()">{{ m.versionLabel }}</option>
              }
            </select>
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.diff-rev-b' | texte }}</span>
            <select id="exp-diff-rev-b" class="exp-select" [value]="diffRevBId()" (change)="diffRevBSel.set(inputValue($event))">
              @for (m of store.manifestes(); track m.id) {
                <option [value]="m.id" [selected]="m.id === diffRevBId()">{{ m.versionLabel }}</option>
              }
            </select>
          </label>
        </div>

        <p class="exp-muted">
          {{ 'libelle.exp.v2.mnt.diff-resume' | texte: {
            ajouts: diffCompteurs().ajouts,
            retraits: diffCompteurs().retraits,
            communes: diffCompteurs().communes
          } }}
        </p>

        @if (diffIdentiques()) {
          <p class="exp-muted">{{ 'libelle.exp.v2.mnt.diff-identiques' | texte }}</p>
        }

        <div class="exp-diff-list">
          @for (ligne of lignesDiff(); track $index) {
            <div class="exp-diff-line" [attr.data-kind]="ligne.kind"><code>{{ ligne.prefix }} {{ ligne.text }}</code></div>
          }
        </div>
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirCli()"
      [title]="'libelle.exp.v2.mnt.cli-titre' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirCli.set(false)"
    >
      <div class="exp-form">
        <p class="exp-muted">
          {{ 'libelle.exp.v2.mnt.cli-contexte' | texte: {
            code: instanceCodeCli(),
            version: manifesteSelectionne()?.versionLabel ?? 'v1.3.0',
            mode: cliModeActif()
          } }}
        </p>

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cli-mode-label' | texte }}</span>
          <select id="exp-cli-mode" class="exp-select" [value]="cliModeActif()" (change)="cliModeSel.set(asInstallMode(inputValue($event)))">
            @for (m of optionsModeCli; track m) {
              <option [value]="m" [selected]="m === cliModeActif()">{{ m }}</option>
            }
          </select>
        </label>

        <div class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cli-setup-label' | texte }}</span>
          <pre class="exp-pre"><code>{{ commandesCli().setup }}</code></pre>
          <div class="exp-actions">
            <button type="button" class="exp-btn" (click)="copierCommande(commandesCli().setup)">
              {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
            </button>
          </div>
        </div>

        <div class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cli-mode-cmd' | texte: { mode: cliModeActif() } }}</span>
          <pre class="exp-pre"><code>{{ commandesCli().modeSpecifique }}</code></pre>
          <div class="exp-actions">
            <button type="button" class="exp-btn" (click)="copierCommande(commandesCli().modeSpecifique)">
              {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
            </button>
          </div>
        </div>

        <div class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cli-ansible-label' | texte }}</span>
          <pre class="exp-pre"><code>{{ commandesCli().ansible }}</code></pre>
          <div class="exp-actions">
            <button type="button" class="exp-btn" (click)="copierCommande(commandesCli().ansible)">
              {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
            </button>
          </div>
        </div>

        <div class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cli-helm-label' | texte }}</span>
          <pre class="exp-pre"><code>{{ commandesCli().helm }}</code></pre>
          <div class="exp-actions">
            <button type="button" class="exp-btn" (click)="copierCommande(commandesCli().helm)">
              {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
            </button>
          </div>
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
  protected readonly optionsModeCli = OPTIONS_MODE_CLI;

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

  // V2 : Diff visuel ligne à ligne & Assistant CLI M1–M6
  protected readonly tiroirDiff = signal(false);
  protected readonly diffRevASel = signal<string>('');
  protected readonly diffRevBSel = signal<string>('');
  protected readonly tiroirCli = signal(false);
  protected readonly cliModeSel = signal<ExpInstallMode | null>(null);

  protected readonly manifesteSelectionne = computed<ExpManifestRow | null>(() => {
    const id = this.manifesteActifId();
    const list = this.store.manifestes();
    return (id ? list.find((m) => m.id === id) : list[0]) ?? null;
  });

  protected readonly diffRevAId = computed(() => {
    const sel = this.diffRevASel();
    const list = this.store.manifestes();
    if (sel && list.some((m) => m.id === sel)) return sel;
    return list[1]?.id ?? list[0]?.id ?? '';
  });

  protected readonly diffRevBId = computed(() => {
    const sel = this.diffRevBSel();
    const list = this.store.manifestes();
    if (sel && list.some((m) => m.id === sel)) return sel;
    return list[0]?.id ?? '';
  });

  protected readonly lignesDiff = computed<readonly ExpYamlDiffLine[]>(() => {
    const list = this.store.manifestes();
    const revA = list.find((m) => m.id === this.diffRevAId());
    const revB = list.find((m) => m.id === this.diffRevBId());
    return calculerDiffLignesYaml(revA?.yamlContent ?? '', revB?.yamlContent ?? '');
  });

  protected readonly diffCompteurs = computed(() => {
    const lignes = this.lignesDiff();
    return {
      ajouts: lignes.filter((l) => l.kind === 'add').length,
      retraits: lignes.filter((l) => l.kind === 'del').length,
      communes: lignes.filter((l) => l.kind === 'ctx').length,
    };
  });

  protected readonly diffIdentiques = computed(() => {
    const c = this.diffCompteurs();
    return c.ajouts === 0 && c.retraits === 0;
  });

  protected readonly instanceCodeCli = computed(() => this.store.instanceCourante()?.code ?? 'MAC-LOCAL');

  protected readonly cliModeActif = computed<ExpInstallMode>(
    () => this.cliModeSel() ?? this.store.instanceCourante()?.installMode ?? 'M3',
  );

  protected readonly commandesCli = computed(() => {
    const code = this.instanceCodeCli();
    const slug = code.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const ref = this.manifesteSelectionne()?.versionLabel || this.store.instanceCourante()?.appVersion || 'v1.3.0';
    const mode = this.cliModeActif();

    const setup = [
      `npm run instance:setup -- --valider forecast-instance.yaml`,
      `npm run instance:setup -- --plan forecast-instance.yaml`,
      `npm run instance:setup -- --generer forecast-instance.yaml --sortie .livraison/instance-${slug}`,
    ].join('\n');

    const ansible = `ansible-playbook -i deploy/ansible/inventory.example.ini deploy/ansible/playbook.yml -e instance_code=${code} -e target_ref=${ref}`;
    const helm = `helm upgrade --install rjs-forecast-${slug} deploy/helm/rjs-forecast --namespace rjs-forecast --create-namespace --set instance.code=${code} --set image.tag=${ref}`;

    let modeSpecifique = setup;
    if (mode === 'M1') {
      modeSpecifique = `npm run base:mettre-a-jour && npm start`;
    } else if (mode === 'M2') {
      modeSpecifique = `npm run mac:automatismes -- --installer && npm run mac:automatismes -- --verifier`;
    } else if (mode === 'M3') {
      modeSpecifique = `npm run instance:setup -- --generer forecast-instance.yaml --sortie .livraison/instance-${slug} && sudo systemctl daemon-reload && sudo systemctl restart rjs-forecast-site`;
    } else if (mode === 'M4') {
      modeSpecifique = `docker compose -f deploy/docker-compose.prod.yml -f .livraison/instance-${slug}/docker-compose.override.yml --env-file deploy/.env.prod up -d`;
    } else if (mode === 'M5') {
      modeSpecifique = ansible;
    } else if (mode === 'M6') {
      modeSpecifique = helm;
    }

    return { setup, modeSpecifique, ansible, helm };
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
    // Le manifeste ouvert suit l'instance choisie ; une saisie en cours sur la même instance n'est pas remplacée.
    let instanceDuManifeste: string | null = null;
    effect(() => {
      const instanceId = this.store.instanceId();
      const premier = this.store.manifestes().find((m) => m.instanceId === instanceId);
      if (!premier || instanceDuManifeste === instanceId) return;
      instanceDuManifeste = instanceId;
      untracked(() => {
        this.manifesteActifId.set(premier.id);
        this.yamlVersion.set(premier.versionLabel);
        this.yamlContent.set(premier.yamlContent);
      });
    });
  }

  protected asInstallMode(val: string): ExpInstallMode {
    return (OPTIONS_MODE_CLI as readonly string[]).includes(val) ? (val as ExpInstallMode) : 'M3';
  }

  protected chargerBrouillonCapacite(): void {
    const brouillon = this.store.brouillonYamlCapacite();
    if (!brouillon) return;
    this.onglet.set('manifestes');
    this.yamlContent.set(brouillon);
    this.store.definirBrouillonYamlCapacite(null);
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.cap-brouillon-charge') });
  }

  protected ignorerBrouillonCapacite(): void {
    this.store.definirBrouillonYamlCapacite(null);
  }

  protected ouvrirTiroirDeploiement(): void {
    this.tiroirDiff.set(false);
    this.tiroirCli.set(false);
    this.tiroirDeploiement.set(true);
  }

  protected ouvrirTiroirDiff(): void {
    this.tiroirDeploiement.set(false);
    this.tiroirCli.set(false);
    this.tiroirDiff.set(true);
  }

  protected ouvrirTiroirCli(): void {
    this.tiroirDeploiement.set(false);
    this.tiroirDiff.set(false);
    this.tiroirCli.set(true);
  }

  protected async copierCommande(cmd: string): Promise<void> {
    if (!(await copierTexte(cmd))) return;
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.cli-copie') });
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
