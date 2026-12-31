import { copierTexte } from '../../shared/copier';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteToolbarComponent,
  type SuiteTone,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type {
  ExpMatriceFlotteRow,
  ExpMatriceStatus,
  ExpPackageCategory,
  ExpPackageRow,
} from '../tampon/exp.types';

type OngletDistrib = 'catalogue' | 'matrice' | 'assistant';

interface ParsedManifesteApp {
  readonly appId: string;
  readonly label: string;
  readonly categorie: ExpPackageCategory;
  readonly description: string;
  readonly version: string;
  readonly sqlSchema: string;
  readonly sqlPrefix: string;
  readonly chubPrefix: string;
  readonly basePath: string;
  readonly servicesN2: string;
  readonly archiveName: string;
  readonly sha256: string;
  readonly socleReq: string;
}

const OPTIONS_CATEGORIE: readonly { value: '' | ExpPackageCategory; key: string }[] = [
  { value: '', key: 'libelle.exp.dist.cat-toutes' },
  { value: 'metier', key: 'libelle.exp.dist.cat-metier' },
  { value: 'programme', key: 'libelle.exp.dist.cat-programme' },
  { value: 'exploitation', key: 'libelle.exp.dist.cat-exploitation' },
];

const OPTIONS_CATEGORIE_FORM: readonly { value: ExpPackageCategory; key: string }[] = [
  { value: 'metier', key: 'libelle.exp.dist.cat-metier' },
  { value: 'programme', key: 'libelle.exp.dist.cat-programme' },
  { value: 'exploitation', key: 'libelle.exp.dist.cat-exploitation' },
];

function texteChaine(val: unknown, defaut = ''): string {
  return typeof val === 'string' ? val.trim() : defaut;
}

function categorieValide(val: unknown): ExpPackageCategory {
  if (val === 'programme' || val === 'exploitation') return val;
  return 'metier';
}

/**
 * Vue `/exploitation/catalogue-n3` (OUT-MNT-02 / EXP-P3) :
 *   - Phase 01 : Matrice croisée Instances × Applications N3 avec simulation 1-clic de désinstallation 2 temps ;
 *   - Phase 02 : Catalogue des paquets N3, Matrice Flotte, Assistant & Import guidé de `manifeste-app.json`.
 */
@Component({
  selector: 'exp-catalogue-n3-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteToolbarComponent, SuiteBadgeComponent, SuiteDrawerComponent],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" aria-labelledby="exp-cat-phase-1">
      <p id="exp-cat-phase-1" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-cat-etat' | texte }}</p>

      <div class="exp-stat-grid">
        <div class="exp-stat-box">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cat-kpi-paquets' | texte }}</span>
          <span class="exp-stat-value">{{ store.paquets().length }}</span>
        </div>
        <div class="exp-stat-box">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cat-kpi-instances' | texte }}</span>
          <span class="exp-stat-value">{{ store.instances().length }}</span>
        </div>
        <div class="exp-stat-box">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cat-kpi-actives' | texte }}</span>
          <span class="exp-stat-value">{{ nbInstallationsActives() }}</span>
        </div>
        <div class="exp-stat-box">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.cat-kpi-maj' | texte }}</span>
          <span class="exp-stat-value">{{ nbMisesAJourDispo() }}</span>
        </div>
      </div>

      @if (onglet() !== 'matrice') {
        <section class="exp-panel exp-panel-accent" aria-labelledby="exp-dist-cross-h">
          <header class="exp-panel-head">
            <h2 id="exp-dist-cross-h" class="exp-panel-title">{{ 'libelle.exp.v2.mnt.cross-titre' | texte }}</h2>
          </header>

          @if (store.instances().length === 0 || store.paquets().length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.v2.mnt.cross-vide' | texte }}</p>
          } @else {
            <div class="exp-table-wrap">
              <table class="exp-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.dist.col-app' | texte }}</th>
                    @for (inst of store.instances(); track inst.id) {
                      <th><span class="exp-code">{{ inst.code }}</span></th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (pkg of store.paquets(); track pkg.id) {
                    <tr>
                      <td>
                        <strong>{{ pkg.label }}</strong>
                        <div class="exp-code">{{ pkg.appId }}</div>
                      </td>
                      @for (inst of store.instances(); track inst.id) {
                        @let cell = celluleMatrice(inst.id, pkg.id);
                        @let st = cell?.status ?? 'non_installe';
                        <td>
                          <div class="exp-field">
                            <span class="exp-code">{{ cell?.installedVersion ?? '—' }}</span>
                            <rjs-suite-badge [label]="libelleStatutMatrice(st)" [tone]="toneStatutMatrice(st)" />
                            @if ((st === 'installe' || st === 'maj_dispo') && pkg.appId !== 'mon-projet-de-vie') {
                              <button
                                type="button"
                                class="exp-btn exp-btn-danger"
                                [disabled]="store.actionEnCours()"
                                (click)="ouvrirSimulateurDesinstall(inst.id, pkg.id)"
                              >
                                {{ 'libelle.exp.v2.mnt.cross-sim-desinstall' | texte }}
                              </button>
                            }
                          </div>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </section>

    <section class="exp-phase" aria-labelledby="exp-cat-phase-2">
      <p id="exp-cat-phase-2" class="exp-phase-tag">{{ 'libelle.exp.v2.mnt.phase-cat-agir' | texte }}</p>

      <div class="exp-panel-head">
        <div class="exp-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class="exp-tab"
            [class.exp-tab-active]="onglet() === 'catalogue'"
            [attr.aria-selected]="onglet() === 'catalogue'"
            (click)="onglet.set('catalogue')"
          >
            {{ 'libelle.exp.dist.onglet-catalogue' | texte }}
          </button>
          <button
            type="button"
            role="tab"
            class="exp-tab"
            [class.exp-tab-active]="onglet() === 'matrice'"
            [attr.aria-selected]="onglet() === 'matrice'"
            (click)="onglet.set('matrice')"
          >
            {{ 'libelle.exp.dist.onglet-matrice' | texte }}
          </button>
          <button
            type="button"
            role="tab"
            class="exp-tab"
            [class.exp-tab-active]="onglet() === 'assistant'"
            [attr.aria-selected]="onglet() === 'assistant'"
            (click)="onglet.set('assistant')"
          >
            {{ 'libelle.exp.dist.onglet-assistant' | texte }}
          </button>
        </div>

        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn"
            [disabled]="store.actionEnCours() || store.paquets().length === 0"
            (click)="ouvrirTiroirRelease()"
          >
            {{ 'libelle.exp.dist.enregistrer-release' | texte }}
          </button>
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours()"
            (click)="ouvrirTiroirPaquet()"
          >
            {{ 'libelle.exp.dist.publier-paquet' | texte }}
          </button>
          <button
            type="button"
            class="exp-btn"
            [disabled]="store.actionEnCours()"
            (click)="ouvrirTiroirImportManifeste()"
          >
            {{ 'libelle.exp.v2.mnt.import-ouvrir' | texte }}
          </button>
        </div>
      </div>

      @if (store.dernierCompat(); as compat) {
        <section class="exp-panel" aria-labelledby="exp-dist-compat-h">
          <header class="exp-panel-head">
            <h2 id="exp-dist-compat-h" class="exp-panel-title">{{ 'libelle.exp.dist.compat-titre' | texte }}</h2>
            <rjs-suite-badge
              [label]="compat.compatible ? ('libelle.exp.dist.compat-ok' | texte) : ('libelle.exp.dist.compat-ko' | texte)"
              [tone]="compat.compatible ? 'ok' : 'danger'"
            />
          </header>
          <p class="exp-muted">{{ compat.resume }}</p>

          @if (compat.conflicts.length > 0) {
            <div class="exp-field">
              <span class="exp-field-label">{{ 'libelle.exp.dist.conflits-titre' | texte }}</span>
              <ul class="exp-list" role="alert">
                @for (c of compat.conflicts; track $index) {
                  <li>{{ c.detail }}</li>
                }
              </ul>
            </div>
          }

          @if (compat.missingDeps.length > 0) {
            <div class="exp-field">
              <span class="exp-field-label">{{ 'libelle.exp.dist.deps-titre' | texte }}</span>
              <ul class="exp-list" role="alert">
                @for (d of compat.missingDeps; track $index) {
                  <li>{{ d.detail }}</li>
                }
              </ul>
            </div>
          }
        </section>
      }

      @if (onglet() === 'catalogue') {
        <rjs-suite-toolbar
          [search]="recherche()"
          [searchPlaceholder]="'libelle.exp.dist.recherche' | texte"
          (searchChange)="recherche.set($event)"
        >
          <select
            toolbarFilters
            id="exp-dist-cat-filter"
            class="exp-select"
            [value]="filtreCategorie()"
            [attr.aria-label]="'libelle.exp.dist.filtre-cat' | texte"
            (change)="filtreCategorie.set(inputValue($event))"
          >
            @for (opt of optionsCategorie; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === filtreCategorie()">{{ opt.key | texte }}</option>
            }
          </select>
        </rjs-suite-toolbar>

        @if (paquetsFiltres().length === 0) {
          <section class="exp-panel">
            <p class="exp-muted">{{ 'libelle.exp.dist.aucun-paquet' | texte }}</p>
          </section>
        } @else {
          <div class="exp-grid-cards">
            @for (pkg of paquetsFiltres(); track pkg.id) {
              <article class="exp-card">
                <header class="exp-panel-head">
                  <div>
                    <span class="exp-code">{{ pkg.appId }}</span>
                    <h3 class="exp-panel-title">{{ pkg.label }}</h3>
                  </div>
                  <div class="exp-actions">
                    <rjs-suite-badge [label]="libelleCategorie(pkg.categorie)" [tone]="toneCategorie(pkg.categorie)" />
                    @if (pkg.latestVersion) {
                      <rjs-suite-badge [label]="pkg.latestVersion" tone="neutral" />
                    }
                  </div>
                </header>

                @if (pkg.description) {
                  <p class="exp-muted">{{ pkg.description }}</p>
                }

                <div class="exp-muted">
                  {{ 'libelle.exp.dist.meta-prefix' | texte: {
                    schema: pkg.sqlSchema || '—',
                    sql: pkg.sqlPrefix || '—',
                    chub: pkg.chubPrefix || '—',
                    path: pkg.basePath || '—'
                  } }}
                </div>

                <div class="exp-muted">
                  @if (pkg.servicesN2.length > 0) {
                    {{ 'libelle.exp.dist.services-n2' | texte: { services: pkg.servicesN2.join(', ') } }}
                  } @else {
                    {{ 'libelle.exp.dist.aucun-service-n2' | texte }}
                  }
                </div>

                <div class="exp-muted">
                  {{ 'libelle.exp.dist.nb-releases' | texte: { nombre: pkg.releases?.length ?? 0 } }}
                </div>

                <div class="exp-actions">
                  @if (pkg.latestRelease; as rel) {
                    <button
                      type="button"
                      class="exp-btn exp-btn-primary"
                      [disabled]="store.actionEnCours() || !store.instanceId()"
                      (click)="verifierCompatibilitePaquet(pkg, rel.id)"
                    >
                      {{ 'libelle.exp.dist.verifier-compat' | texte }}
                    </button>
                    <button
                      type="button"
                      class="exp-btn"
                      [disabled]="store.actionEnCours() || !store.instanceId()"
                      (click)="preparerInstallation(pkg, rel.id)"
                    >
                      {{ 'libelle.exp.dist.planifier-install' | texte }}
                    </button>
                  }
                  @if (pkg.appId === 'mon-projet-de-vie') {
                    <rjs-suite-badge [label]="'libelle.exp.dist.standard-protege' | texte" tone="info" />
                  } @else {
                    <button
                      type="button"
                      class="exp-btn exp-btn-warn"
                      [disabled]="store.actionEnCours() || !store.instanceId()"
                      (click)="preparerDesinstallation(pkg)"
                    >
                      {{ 'libelle.exp.dist.planifier-desinstall' | texte }}
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        }
      }

      @if (onglet() === 'matrice') {
        <section class="exp-panel" aria-labelledby="exp-dist-mat-h">
          <header class="exp-panel-head">
            <h2 id="exp-dist-mat-h" class="exp-panel-title">{{ 'libelle.exp.dist.matrice-titre' | texte }}</h2>
            <select
              id="exp-dist-mat-cat"
              class="exp-select"
              [value]="filtreCategorie()"
              [attr.aria-label]="'libelle.exp.dist.filtre-cat' | texte"
              (change)="filtreCategorie.set(inputValue($event))"
            >
              @for (opt of optionsCategorie; track opt.value) {
                <option [value]="opt.value" [selected]="opt.value === filtreCategorie()">{{ opt.key | texte }}</option>
              }
            </select>
          </header>

          @if (matriceFiltree().length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.dist.matrice-vide' | texte }}</p>
          } @else {
            <div class="exp-table-wrap">
              <table class="exp-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.dist.col-instance' | texte }}</th>
                    <th>{{ 'libelle.exp.dist.col-app' | texte }}</th>
                    <th>{{ 'libelle.exp.dist.col-categorie' | texte }}</th>
                    <th>{{ 'libelle.exp.dist.col-installee' | texte }}</th>
                    <th>{{ 'libelle.exp.dist.col-derniere' | texte }}</th>
                    <th>{{ 'libelle.commun.statut' | texte }}</th>
                    <th>{{ 'libelle.exp.dist.col-maj' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of matriceFiltree(); track row.id) {
                    <tr>
                      <td><span class="exp-code">{{ row.instanceCode }}</span></td>
                      <td>
                        <strong>{{ row.label }}</strong>
                        <div class="exp-code">{{ row.appId }}</div>
                      </td>
                      <td><rjs-suite-badge [label]="libelleCategorie(row.categorie)" [tone]="toneCategorie(row.categorie)" /></td>
                      <td><span class="exp-code">{{ row.installedVersion ?? '—' }}</span></td>
                      <td><span class="exp-code">{{ row.latestVersion || '—' }}</span></td>
                      <td><rjs-suite-badge [label]="libelleStatutMatrice(row.status)" [tone]="toneStatutMatrice(row.status)" /></td>
                      <td>
                        <div class="exp-actions">
                          @if (row.aMettreAJour) {
                            <rjs-suite-badge [label]="'libelle.exp.dist.maj-dispo' | texte" tone="warn" />
                          } @else if (row.status === 'installe') {
                            <rjs-suite-badge [label]="'libelle.exp.dist.a-jour' | texte" tone="ok" />
                          } @else {
                            <button
                              type="button"
                              class="exp-btn"
                              [disabled]="store.actionEnCours()"
                              (click)="ouvrirAssistantDepuisMatrice(row)"
                            >
                              {{ 'libelle.exp.dist.planifier-install' | texte }}
                            </button>
                          }
                          @if ((row.status === 'installe' || row.status === 'maj_dispo') && row.appId !== 'mon-projet-de-vie') {
                            <button
                              type="button"
                              class="exp-btn exp-btn-danger"
                              [disabled]="store.actionEnCours()"
                              (click)="ouvrirSimulateurDesinstall(row.instanceId, row.packageId)"
                            >
                              {{ 'libelle.exp.v2.mnt.cross-sim-desinstall' | texte }}
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      @if (onglet() === 'assistant') {
        <div class="exp-grid-2">
          <section class="exp-panel" aria-labelledby="exp-dist-ast-h">
            <header class="exp-panel-head">
              <h2 id="exp-dist-ast-h" class="exp-panel-title">{{ 'libelle.exp.dist.assistant-titre' | texte }}</h2>
            </header>

            <div class="exp-form">
              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-instance' | texte }}</span>
                <select
                  id="exp-dist-ast-inst"
                  class="exp-select"
                  [value]="assistantInstanceId()"
                  (change)="assistantInstanceSel.set(inputValue($event))"
                >
                  @for (inst of store.instances(); track inst.id) {
                    <option [value]="inst.id" [selected]="inst.id === assistantInstanceId()">{{ inst.code }}</option>
                  }
                </select>
              </label>

              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-paquet' | texte }}</span>
                <select
                  id="exp-dist-ast-pkg"
                  class="exp-select"
                  [value]="assistantPackageId()"
                  (change)="selectionnerPaquetAssistant(inputValue($event))"
                >
                  @for (pkg of store.paquets(); track pkg.id) {
                    <option [value]="pkg.id" [selected]="pkg.id === assistantPackageId()">{{ pkg.appId }}</option>
                  }
                </select>
              </label>

              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-release' | texte }}</span>
                <select
                  id="exp-dist-ast-rel"
                  class="exp-select"
                  [value]="assistantReleaseId()"
                  (change)="assistantReleaseSel.set(inputValue($event))"
                >
                  @for (rel of releasesAssistant(); track rel.id) {
                    <option [value]="rel.id" [selected]="rel.id === assistantReleaseId()">{{ rel.version }}</option>
                  }
                </select>
              </label>

              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-cible' | texte }}</span>
                <input
                  id="exp-dist-ast-cible"
                  class="exp-input"
                  [value]="assistantCible()"
                  (input)="assistantCible.set(inputValue($event))"
                />
              </label>

              <label class="exp-checkbox">
                <input
                  id="exp-dist-ast-remplacer"
                  type="checkbox"
                  [checked]="assistantRemplacer()"
                  (change)="assistantRemplacer.set(inputChecked($event))"
                />
                <span>{{ 'libelle.exp.dist.champ-remplacer' | texte }}</span>
              </label>

              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-backup-ref' | texte }}</span>
                <input
                  id="exp-dist-ast-backup"
                  class="exp-input"
                  [value]="assistantBackupRef()"
                  (input)="assistantBackupRef.set(inputValue($event))"
                />
              </label>

              <label class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.champ-tables' | texte }}</span>
                <input
                  id="exp-dist-ast-tables"
                  class="exp-input"
                  [value]="assistantTables()"
                  (input)="assistantTables.set(inputValue($event))"
                />
              </label>

              <div class="exp-actions">
                <button
                  type="button"
                  class="exp-btn"
                  [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                  (click)="executerCompatAssistant()"
                >
                  {{ 'libelle.exp.dist.verifier-compat' | texte }}
                </button>
                <button
                  type="button"
                  class="exp-btn exp-btn-primary"
                  [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                  (click)="simulerInstallationAssistant()"
                >
                  {{ 'libelle.exp.dist.planifier-install' | texte }}
                </button>
                <button
                  type="button"
                  class="exp-btn exp-btn-ok"
                  [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                  (click)="enregistrerInstallationAssistant()"
                >
                  {{ 'libelle.exp.dist.enregistrer-install' | texte }}
                </button>
                <button
                  type="button"
                  class="exp-btn exp-btn-warn"
                  [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantPackageId() || paquetAssistant()?.appId === 'mon-projet-de-vie'"
                  (click)="simulerDesinstallationAssistant()"
                >
                  {{ 'libelle.exp.dist.planifier-desinstall' | texte }}
                </button>
              </div>
            </div>
          </section>

          <section class="exp-panel" aria-labelledby="exp-dist-plan-h">
            @if (store.planInstallation(); as plan) {
              <header class="exp-panel-head">
                <h2 id="exp-dist-plan-h" class="exp-panel-title">{{ 'libelle.exp.dist.plan-install-titre' | texte }}</h2>
                <rjs-suite-badge
                  [label]="plan.compatible ? ('libelle.exp.dist.compat-ok' | texte) : ('libelle.exp.dist.compat-ko' | texte)"
                  [tone]="plan.compatible ? 'ok' : 'danger'"
                />
              </header>
              <p class="exp-muted">{{ plan.resume }}</p>

              @if (plan.conflicts.length > 0) {
                <ul class="exp-list" role="alert">
                  @for (c of plan.conflicts; track $index) {
                    <li>{{ c.detail }}</li>
                  }
                </ul>
              }

              @if (plan.missingDeps.length > 0) {
                <ul class="exp-list" role="alert">
                  @for (d of plan.missingDeps; track $index) {
                    <li>{{ d.detail }}</li>
                  }
                </ul>
              }

              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.cmd-empaqueter' | texte }}</span>
                <pre class="exp-pre"><code>{{ plan.commandes.empaqueter }}</code></pre>
              </div>
              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.cmd-dryrun' | texte }}</span>
                <pre class="exp-pre"><code>{{ plan.commandes.dryRun }}</code></pre>
              </div>
              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.cmd-installer' | texte }}</span>
                <pre class="exp-pre"><code>{{ plan.commandes.installer }}</code></pre>
              </div>
              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.etapes-apres' | texte }}</span>
                <pre class="exp-pre"><code>{{ plan.etapesApres.join('\n') }}</code></pre>
              </div>
            } @else if (store.planDesinstallation(); as des) {
              <header class="exp-panel-head">
                <h2 id="exp-dist-plan-h" class="exp-panel-title">{{ 'libelle.exp.dist.plan-desinstall-titre' | texte }}</h2>
                <rjs-suite-badge [label]="des.appId" tone="warn" />
              </header>

              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.temps1-titre' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.temps1.commandeSimulation }}&#10;{{ des.temps1.commandeApplication }}</code></pre>
              </div>
              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.temps2-titre' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.temps2.commandePurge }}</code></pre>
              </div>
              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.dist.etapes-apres' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.etapesApres.join('\n') }}</code></pre>
              </div>
            } @else {
              <h2 id="exp-dist-plan-h" class="exp-panel-title">{{ 'libelle.exp.dist.plan-install-titre' | texte }}</h2>
              <p class="exp-muted">{{ 'libelle.exp.dist.intro' | texte }}</p>
            }
          </section>
        </div>
      }
    </section>

    <rjs-suite-drawer
      [open]="tiroirPaquet()"
      [title]="'libelle.exp.dist.publier-paquet' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirPaquet.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-appid' | texte }}</span>
          <input id="exp-dist-pkg-appid" class="exp-input" [value]="pkgAppId()" (input)="pkgAppId.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.commun.libelle' | texte }}</span>
          <input id="exp-dist-pkg-label" class="exp-input" [value]="pkgLabel()" (input)="pkgLabel.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.col-categorie' | texte }}</span>
          <select id="exp-dist-pkg-cat" class="exp-select" [value]="pkgCategorie()" (change)="pkgCategorie.set(inputValue($event))">
            @for (opt of optionsCategorieForm; track opt.value) {
              <option [value]="opt.value" [selected]="opt.value === pkgCategorie()">{{ opt.key | texte }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-desc' | texte }}</span>
          <textarea id="exp-dist-pkg-desc" class="exp-textarea" [value]="pkgDesc()" (input)="pkgDesc.set(inputValue($event))"></textarea>
        </label>
        <div class="exp-grid-2">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.dist.champ-sql-schema' | texte }}</span>
            <input id="exp-dist-pkg-schema" class="exp-input" [value]="pkgSqlSchema()" (input)="pkgSqlSchema.set(inputValue($event))" />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.dist.champ-sql-prefix' | texte }}</span>
            <input id="exp-dist-pkg-sqlprefix" class="exp-input" [value]="pkgSqlPrefix()" (input)="pkgSqlPrefix.set(inputValue($event))" />
          </label>
        </div>
        <div class="exp-grid-2">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.dist.champ-chub-prefix' | texte }}</span>
            <input id="exp-dist-pkg-chub" class="exp-input" [value]="pkgChubPrefix()" (input)="pkgChubPrefix.set(inputValue($event))" />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.dist.champ-base-path' | texte }}</span>
            <input id="exp-dist-pkg-path" class="exp-input" [value]="pkgBasePath()" (input)="pkgBasePath.set(inputValue($event))" />
          </label>
        </div>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-services-n2' | texte }}</span>
          <input id="exp-dist-pkg-n2" class="exp-input" [value]="pkgServicesN2()" (input)="pkgServicesN2.set(inputValue($event))" />
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !pkgAppId().trim() || !pkgLabel().trim()"
            (click)="soumettrePaquet()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirPaquet.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirRelease()"
      [title]="'libelle.exp.dist.enregistrer-release' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirRelease.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-paquet' | texte }}</span>
          <select id="exp-dist-rel-pkg" class="exp-select" [value]="relPackageId()" (change)="relPackageId.set(inputValue($event))">
            @for (pkg of store.paquets(); track pkg.id) {
              <option [value]="pkg.id" [selected]="pkg.id === relPackageId()">{{ pkg.appId }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-version' | texte }}</span>
          <input id="exp-dist-rel-ver" class="exp-input" [value]="relVersion()" (input)="relVersion.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-archive' | texte }}</span>
          <input id="exp-dist-rel-archive" class="exp-input" [value]="relArchiveName()" (input)="relArchiveName.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-sha' | texte }}</span>
          <input id="exp-dist-rel-sha" class="exp-input" [value]="relSha256()" (input)="relSha256.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-socle-req' | texte }}</span>
          <input id="exp-dist-rel-socle" class="exp-input" [value]="relSocleReq()" (input)="relSocleReq.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dist.champ-notes-version' | texte }}</span>
          <textarea id="exp-dist-rel-notes" class="exp-textarea" [value]="relNotes()" (input)="relNotes.set(inputValue($event))"></textarea>
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !relPackageId() || !relVersion().trim() || !relSha256().trim()"
            (click)="soumettreRelease()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirRelease.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirImportManifeste()"
      [title]="'libelle.exp.v2.mnt.import-titre' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirImportManifeste.set(false)"
    >
      <div class="exp-form">
        <p class="exp-muted">{{ 'libelle.exp.v2.mnt.import-intro' | texte }}</p>

        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.import-champ-json' | texte }}</span>
          <textarea
            id="exp-dist-import-json"
            class="exp-textarea exp-textarea-mono"
            [value]="importJsonBrut()"
            [placeholder]="'libelle.exp.v2.mnt.import-placeholder' | texte"
            (input)="importJsonBrut.set(inputValue($event))"
          ></textarea>
        </label>

        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="!importJsonBrut().trim()"
            (click)="analyserManifesteAppJson()"
          >
            {{ 'libelle.exp.v2.mnt.import-analyser' | texte }}
          </button>
        </div>

        @if (importErreur()) {
          <p class="exp-alert-error" role="alert">{{ 'libelle.exp.v2.mnt.import-invalide' | texte }}</p>
        }

        @if (manifesteImporte(); as imp) {
          <div class="exp-card">
            <p class="exp-field-label">
              {{ 'libelle.exp.v2.mnt.import-apercu' | texte: {
                appId: imp.appId,
                label: imp.label,
                version: imp.version,
                categorie: imp.categorie
              } }}
            </p>
            <p class="exp-muted">
              {{ 'libelle.exp.v2.mnt.import-apercu-tech' | texte: {
                schema: imp.sqlSchema || '—',
                sql: imp.sqlPrefix || '—',
                chub: imp.chubPrefix || '—',
                sha: imp.sha256 ? imp.sha256.slice(0, 16) : '—'
              } }}
            </p>
            <div class="exp-actions">
              <button type="button" class="exp-btn exp-btn-primary" (click)="appliquerImportVersPaquet()">
                {{ 'libelle.exp.v2.mnt.import-vers-paquet' | texte }}
              </button>
              <button
                type="button"
                class="exp-btn"
                [disabled]="store.paquets().length === 0"
                (click)="appliquerImportVersRelease()"
              >
                {{ 'libelle.exp.v2.mnt.import-vers-release' | texte }}
              </button>
            </div>
          </div>
        }
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirSimDesinstall()"
      [title]="'libelle.exp.v2.mnt.des-titre' | texte"
      [subtitle]="store.planDesinstallation()?.appId ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirSimDesinstall.set(false)"
    >
      @if (store.planDesinstallation(); as des) {
        <div class="exp-form">
          <div class="exp-grid-2">
            <div class="exp-card">
              <header class="exp-panel-head">
                <rjs-suite-badge [label]="'libelle.exp.v2.mnt.des-etape1-badge' | texte" tone="info" />
              </header>
              <p class="exp-muted">{{ 'libelle.exp.v2.mnt.des-etape1-desc' | texte }}</p>

              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.des-etape1-sim' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.temps1.commandeSimulation }}</code></pre>
                <div class="exp-actions">
                  <button type="button" class="exp-btn" (click)="copierCommande(des.temps1.commandeSimulation)">
                    {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
                  </button>
                </div>
              </div>

              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.des-etape1-app' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.temps1.commandeApplication }}</code></pre>
                <div class="exp-actions">
                  <button type="button" class="exp-btn" (click)="copierCommande(des.temps1.commandeApplication)">
                    {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
                  </button>
                </div>
              </div>
            </div>

            <div class="exp-card">
              <header class="exp-panel-head">
                <rjs-suite-badge [label]="'libelle.exp.v2.mnt.des-etape2-badge' | texte" tone="danger" />
              </header>
              <p class="exp-muted">{{ 'libelle.exp.v2.mnt.des-etape2-desc' | texte }}</p>
              <p class="exp-muted">
                {{ 'libelle.exp.v2.mnt.des-etape2-meta' | texte: {
                  schema: des.temps2.schema,
                  prefix: des.temps2.sqlPrefix || '—',
                  garde: des.temps2.gardeSqlState
                } }}
              </p>

              <div class="exp-field">
                <span class="exp-field-label">{{ 'libelle.exp.v2.mnt.des-etape2-purge' | texte }}</span>
                <pre class="exp-pre"><code>{{ des.temps2.commandePurge }}</code></pre>
                <div class="exp-actions">
                  <button type="button" class="exp-btn exp-btn-danger" (click)="copierCommande(des.temps2.commandePurge)">
                    {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.dist.etapes-apres' | texte }}</span>
            <pre class="exp-pre"><code>{{ des.etapesApres.join('\n') }}</code></pre>
            <div class="exp-actions">
              <button type="button" class="exp-btn" (click)="copierCommande(des.etapesApres.join('\n'))">
                {{ 'libelle.exp.v2.mnt.cli-copier' | texte }}
              </button>
            </div>
          </div>
        </div>
      } @else {
        <p class="exp-muted">{{ 'libelle.exp.v2.mnt.des-chargement' | texte }}</p>
      }
    </rjs-suite-drawer>
  `,
})
export class ExpCatalogueN3Page {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;

  protected readonly optionsCategorie = OPTIONS_CATEGORIE;
  protected readonly optionsCategorieForm = OPTIONS_CATEGORIE_FORM;

  protected readonly onglet = signal<OngletDistrib>('catalogue');
  protected readonly recherche = signal('');
  protected readonly filtreCategorie = signal('');

  // Assistant
  protected readonly assistantInstanceSel = signal<string>('');
  protected readonly assistantPackageSel = signal<string>('');
  protected readonly assistantReleaseSel = signal<string>('');
  protected readonly assistantCible = signal('');
  protected readonly assistantRemplacer = signal(false);
  protected readonly assistantBackupRef = signal('');
  protected readonly assistantTables = signal('');

  // Tiroir Paquet
  protected readonly tiroirPaquet = signal(false);
  protected readonly pkgAppId = signal('');
  protected readonly pkgLabel = signal('');
  protected readonly pkgCategorie = signal<ExpPackageCategory>('metier');
  protected readonly pkgDesc = signal('');
  protected readonly pkgSqlSchema = signal('public');
  protected readonly pkgSqlPrefix = signal('');
  protected readonly pkgChubPrefix = signal('');
  protected readonly pkgBasePath = signal('');
  protected readonly pkgServicesN2 = signal('');

  // Tiroir Release
  protected readonly tiroirRelease = signal(false);
  protected readonly relPackageId = signal('');
  protected readonly relVersion = signal('1.4.0');
  protected readonly relArchiveName = signal('');
  protected readonly relSha256 = signal('');
  protected readonly relSocleReq = signal('>=1.3.0 <2.0.0');
  protected readonly relNotes = signal('');

  // V2 : Tiroir Import guidé manifeste-app.json & Simulateur désinstallation 2 temps
  protected readonly tiroirImportManifeste = signal(false);
  protected readonly importJsonBrut = signal('');
  protected readonly importErreur = signal(false);
  protected readonly manifesteImporte = signal<ParsedManifesteApp | null>(null);
  protected readonly tiroirSimDesinstall = signal(false);

  protected readonly matriceParCle = computed(() => {
    const map = new Map<string, ExpMatriceFlotteRow>();
    for (const row of this.store.matriceFlotte()) {
      map.set(`${row.instanceId}:${row.packageId}`, row);
    }
    return map;
  });

  protected readonly nbInstallationsActives = computed(
    () => this.store.matriceFlotte().filter((r) => r.status === 'installe' || r.status === 'maj_dispo').length,
  );

  protected readonly nbMisesAJourDispo = computed(
    () => this.store.matriceFlotte().filter((r) => r.aMettreAJour).length,
  );

  protected readonly paquetsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const cat = this.filtreCategorie();
    return this.store.paquets().filter((p) => (!cat || p.categorie === cat)
      && (!q || `${p.appId} ${p.label} ${p.description} ${p.sqlPrefix} ${p.chubPrefix} ${p.basePath}`.toLowerCase().includes(q)));
  });

  protected readonly matriceFiltree = computed(() => {
    const cat = this.filtreCategorie();
    return this.store.matriceFlotte().filter((row) => !cat || row.categorie === cat);
  });

  protected readonly assistantInstanceId = computed(() =>
    this.assistantInstanceSel() || this.store.instanceId() || this.store.instances()[0]?.id || '',
  );

  protected readonly assistantPackageId = computed(() =>
    this.assistantPackageSel() || this.store.paquets()[0]?.id || '',
  );

  protected readonly paquetAssistant = computed(() =>
    this.store.paquets().find((p) => p.id === this.assistantPackageId()) ?? null,
  );

  protected readonly releasesAssistant = computed(() => this.paquetAssistant()?.releases ?? []);

  protected readonly assistantReleaseId = computed(() => {
    const sel = this.assistantReleaseSel();
    const list = this.releasesAssistant();
    if (sel && list.some((r) => r.id === sel)) return sel;
    return list[0]?.id ?? '';
  });

  protected celluleMatrice(instanceId: string, packageId: string): ExpMatriceFlotteRow | null {
    return this.matriceParCle().get(`${instanceId}:${packageId}`) ?? null;
  }

  protected libelleCategorie(cat: ExpPackageCategory): string {
    if (cat === 'programme') return texteDuSite('libelle.exp.dist.cat-programme');
    if (cat === 'exploitation') return texteDuSite('libelle.exp.dist.cat-exploitation');
    return texteDuSite('libelle.exp.dist.cat-metier');
  }

  protected toneCategorie(cat: ExpPackageCategory): SuiteTone {
    if (cat === 'exploitation') return 'accent';
    if (cat === 'programme') return 'info';
    return 'ok';
  }

  protected libelleStatutMatrice(status: ExpMatriceStatus): string {
    if (status === 'installe') return texteDuSite('libelle.exp.dist.statut-installe');
    if (status === 'maj_dispo') return texteDuSite('libelle.exp.dist.statut-maj-dispo');
    if (status === 'planifie') return texteDuSite('libelle.exp.dist.statut-planifie');
    if (status === 'desinstalle_code') return texteDuSite('libelle.exp.dist.statut-desinstalle-code');
    if (status === 'retire') return texteDuSite('libelle.exp.dist.statut-retire');
    return texteDuSite('libelle.exp.dist.statut-non-installe');
  }

  protected toneStatutMatrice(status: ExpMatriceStatus): SuiteTone {
    if (status === 'installe') return 'ok';
    if (status === 'maj_dispo') return 'warn';
    if (status === 'planifie') return 'info';
    if (status === 'desinstalle_code') return 'accent';
    return 'neutral';
  }

  protected async copierCommande(cmd: string): Promise<void> {
    if (!(await copierTexte(cmd))) return;
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.cli-copie') });
  }

  protected async ouvrirSimulateurDesinstall(instanceId: string, packageId: string): Promise<void> {
    this.tiroirPaquet.set(false);
    this.tiroirRelease.set(false);
    this.tiroirImportManifeste.set(false);
    this.store.planDesinstallation.set(null);
    this.tiroirSimDesinstall.set(true);
    await this.store.planifierDesinstallation({ instanceId, packageId });
  }

  protected ouvrirTiroirImportManifeste(): void {
    this.tiroirPaquet.set(false);
    this.tiroirRelease.set(false);
    this.tiroirSimDesinstall.set(false);
    this.importErreur.set(false);
    this.tiroirImportManifeste.set(true);
  }

  protected analyserManifesteAppJson(): void {
    this.importErreur.set(false);
    try {
      const parsed = JSON.parse(this.importJsonBrut()) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        this.manifesteImporte.set(null);
        this.importErreur.set(true);
        return;
      }
      const appId = texteChaine(parsed['id'] ?? parsed['appId']).toLowerCase();
      if (!appId) {
        this.manifesteImporte.set(null);
        this.importErreur.set(true);
        return;
      }
      const label = texteChaine(parsed['libelle'] ?? parsed['label'], appId);
      const version = texteChaine(parsed['version'], '1.0.0');
      const categorie = categorieValide(parsed['categorie']);
      const database = (parsed['database'] && typeof parsed['database'] === 'object')
        ? (parsed['database'] as Record<string, unknown>)
        : {};
      const requires = (parsed['requires'] && typeof parsed['requires'] === 'object')
        ? (parsed['requires'] as Record<string, unknown>)
        : {};
      const carteOutil = (parsed['carteOutil'] && typeof parsed['carteOutil'] === 'object')
        ? (parsed['carteOutil'] as Record<string, unknown>)
        : {};
      const rawServices = Array.isArray(requires['servicesN2'])
        ? requires['servicesN2']
        : (Array.isArray(parsed['servicesN2']) ? parsed['servicesN2'] : []);
      const servicesN2 = rawServices.map((s) => String(s).trim()).filter(Boolean).join(', ');
      const sqlSchema = texteChaine(database['schema'] ?? parsed['sqlSchema'], 'public');
      const sqlPrefix = texteChaine(database['prefix'] ?? parsed['sqlPrefix']);
      const chubPrefix = texteChaine(parsed['chubPrefix']);
      const basePath = texteChaine(parsed['basePath'], `/${appId}`);
      const description = texteChaine(parsed['description'] ?? carteOutil['description']);
      const sha256 = texteChaine(parsed['empreinteGlobale'] ?? parsed['sha256']);
      const archiveName = texteChaine(parsed['archiveName'], `${appId}-${version}.tgz`);
      const socleReq = texteChaine(requires['socle'], '>=1.3.0 <2.0.0');

      this.manifesteImporte.set({
        appId,
        label,
        categorie,
        description,
        version,
        sqlSchema,
        sqlPrefix,
        chubPrefix,
        basePath,
        servicesN2,
        archiveName,
        sha256,
        socleReq,
      });
    } catch {
      this.manifesteImporte.set(null);
      this.importErreur.set(true);
    }
  }

  protected appliquerImportVersPaquet(): void {
    const imp = this.manifesteImporte();
    if (!imp) return;
    this.pkgAppId.set(imp.appId);
    this.pkgLabel.set(imp.label);
    this.pkgCategorie.set(imp.categorie);
    this.pkgDesc.set(imp.description);
    this.pkgSqlSchema.set(imp.sqlSchema);
    this.pkgSqlPrefix.set(imp.sqlPrefix);
    this.pkgChubPrefix.set(imp.chubPrefix);
    this.pkgBasePath.set(imp.basePath);
    this.pkgServicesN2.set(imp.servicesN2);

    this.relVersion.set(imp.version);
    this.relArchiveName.set(imp.archiveName);
    this.relSha256.set(imp.sha256);
    this.relSocleReq.set(imp.socleReq);

    this.tiroirImportManifeste.set(false);
    this.tiroirPaquet.set(true);
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.import-pret-paquet') });
  }

  protected appliquerImportVersRelease(): void {
    const imp = this.manifesteImporte();
    if (!imp) return;
    const existant = this.store.paquets().find((p) => p.appId === imp.appId);
    if (!existant) {
      // Une version ne se rattache qu'au paquet de la même application.
      this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.import-paquet-absent', { app: imp.appId }) });
      return;
    }
    this.relPackageId.set(existant.id);
    this.relVersion.set(imp.version);
    this.relArchiveName.set(imp.archiveName);
    this.relSha256.set(imp.sha256);
    this.relSocleReq.set(imp.socleReq);
    this.relNotes.set(imp.description);

    this.tiroirImportManifeste.set(false);
    this.tiroirRelease.set(true);
    this.store.notifier({ text: texteDuSite('libelle.exp.v2.mnt.import-pret-release') });
  }

  protected async verifierCompatibilitePaquet(pkg: ExpPackageRow, releaseId: string): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    this.assistantPackageSel.set(pkg.id);
    this.assistantReleaseSel.set(releaseId);
    await this.store.verifierCompatibilite(iid, releaseId);
  }

  protected async preparerInstallation(pkg: ExpPackageRow, releaseId: string): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    this.assistantInstanceSel.set(iid);
    this.assistantPackageSel.set(pkg.id);
    this.assistantReleaseSel.set(releaseId);
    this.onglet.set('assistant');
    await this.store.planifierInstallation({ instanceId: iid, releaseId });
  }

  protected async preparerDesinstallation(pkg: ExpPackageRow): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    this.assistantInstanceSel.set(iid);
    this.assistantPackageSel.set(pkg.id);
    this.onglet.set('assistant');
    await this.store.planifierDesinstallation({ instanceId: iid, packageId: pkg.id });
  }

  protected async ouvrirAssistantDepuisMatrice(row: ExpMatriceFlotteRow): Promise<void> {
    const pkg = this.store.paquets().find((p) => p.id === row.packageId);
    const relId = pkg?.latestRelease?.id ?? '';
    this.assistantInstanceSel.set(row.instanceId);
    this.assistantPackageSel.set(row.packageId);
    if (relId) this.assistantReleaseSel.set(relId);
    this.onglet.set('assistant');
    if (relId) {
      await this.store.planifierInstallation({ instanceId: row.instanceId, releaseId: relId });
    }
  }

  protected selectionnerPaquetAssistant(packageId: string): void {
    this.assistantPackageSel.set(packageId);
    const pkg = this.store.paquets().find((p) => p.id === packageId);
    this.assistantReleaseSel.set(pkg?.releases?.[0]?.id ?? '');
  }

  protected async executerCompatAssistant(): Promise<void> {
    const iid = this.assistantInstanceId();
    const rid = this.assistantReleaseId();
    if (!iid || !rid) return;
    await this.store.verifierCompatibilite(iid, rid);
  }

  protected async simulerInstallationAssistant(): Promise<void> {
    const iid = this.assistantInstanceId();
    const rid = this.assistantReleaseId();
    if (!iid || !rid) return;
    await this.store.planifierInstallation({
      instanceId: iid,
      releaseId: rid,
      cible: this.assistantCible().trim() || undefined,
      remplacer: this.assistantRemplacer(),
    });
  }

  protected async enregistrerInstallationAssistant(): Promise<void> {
    const iid = this.assistantInstanceId();
    const rid = this.assistantReleaseId();
    const pid = this.assistantPackageId();
    if (!iid || !rid || !pid) return;
    const saved = await this.store.enregistrerInstallation({
      instanceId: iid,
      releaseId: rid,
      packageId: pid,
      status: 'installe',
      backupRef: this.assistantBackupRef().trim() || undefined,
    });
    if (saved) this.onglet.set('matrice');
  }

  protected async simulerDesinstallationAssistant(): Promise<void> {
    const iid = this.assistantInstanceId();
    const pid = this.assistantPackageId();
    if (!iid || !pid) return;
    const tables = this.assistantTables()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await this.store.planifierDesinstallation({
      instanceId: iid,
      packageId: pid,
      cible: this.assistantCible().trim() || undefined,
      tables,
    });
  }

  protected ouvrirTiroirPaquet(): void {
    this.tiroirRelease.set(false);
    this.tiroirImportManifeste.set(false);
    this.tiroirSimDesinstall.set(false);
    this.pkgAppId.set('');
    this.pkgLabel.set('');
    this.pkgCategorie.set('metier');
    this.pkgDesc.set('');
    this.pkgSqlSchema.set('public');
    this.pkgSqlPrefix.set('');
    this.pkgChubPrefix.set('');
    this.pkgBasePath.set('');
    this.pkgServicesN2.set('');
    this.tiroirPaquet.set(true);
  }

  protected ouvrirTiroirRelease(): void {
    this.tiroirPaquet.set(false);
    this.tiroirImportManifeste.set(false);
    this.tiroirSimDesinstall.set(false);
    const premier = this.store.paquets()[0];
    this.relPackageId.set(premier?.id ?? '');
    this.relVersion.set('1.4.0');
    this.relArchiveName.set(premier ? `${premier.appId}-1.4.0.tgz` : '');
    this.relSha256.set('');
    this.relSocleReq.set('>=1.3.0 <2.0.0');
    this.relNotes.set('');
    this.tiroirRelease.set(true);
  }

  protected async soumettrePaquet(): Promise<void> {
    const servicesN2 = this.pkgServicesN2()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = await this.store.publierPaquet({
      appId: this.pkgAppId().trim().toLowerCase(),
      label: this.pkgLabel().trim(),
      categorie: this.pkgCategorie(),
      description: this.pkgDesc().trim(),
      sqlSchema: this.pkgSqlSchema().trim() || 'public',
      sqlPrefix: this.pkgSqlPrefix().trim(),
      chubPrefix: this.pkgChubPrefix().trim(),
      basePath: this.pkgBasePath().trim(),
      servicesN2,
    });
    if (created) this.tiroirPaquet.set(false);
  }

  protected async soumettreRelease(): Promise<void> {
    const pkg = this.store.paquets().find((p) => p.id === this.relPackageId());
    const version = this.relVersion().trim();
    const created = await this.store.enregistrerRelease({
      packageId: this.relPackageId(),
      version,
      archiveName: this.relArchiveName().trim() || (pkg ? `${pkg.appId}-${version}.tgz` : `${version}.tgz`),
      sha256: this.relSha256().trim(),
      manifest: {
        requires: {
          socle: this.relSocleReq().trim() || '>=1.3.0 <2.0.0',
          moteurSite: '>=3.0.0 <4.0.0',
          moteurFinancement: '>=1.0.0 <2.0.0',
          chubProtocol: '1.0.0',
          servicesN2: pkg?.servicesN2 ?? [],
        },
        database: { schema: pkg?.sqlSchema ?? 'public', prefix: pkg?.sqlPrefix || null },
        chubPrefix: pkg?.chubPrefix ?? '',
        basePath: pkg?.basePath ?? '',
      },
      releaseNotes: this.relNotes().trim(),
    });
    if (created) this.tiroirRelease.set(false);
  }
}
