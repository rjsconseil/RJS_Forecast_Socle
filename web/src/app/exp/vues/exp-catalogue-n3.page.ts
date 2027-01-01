import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteCommandComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteKpi,
  type SuiteTabItem,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type {
  ExpMatriceFlotteRow,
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

function texteChaine(val: unknown, defaut = ''): string {
  return typeof val === 'string' ? val.trim() : defaut;
}

function categorieValide(val: unknown): ExpPackageCategory {
  if (val === 'programme' || val === 'exploitation') return val;
  return 'metier';
}

/** Outil « Catalogue N3 » : quelle application tourne sur quelle instance, ses versions, et comment l'installer ou la retirer. */
@Component({
  selector: 'exp-catalogue-n3-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteCommandComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />

        @if (onglet() !== 'matrice') {
          <rjs-suite-panel [title]="'libelle.exp.v2.mnt.cross-titre' | texte" accent>
            @if (store.instances().length === 0 || store.paquets().length === 0) {
              <p class="suite-muted">{{ 'libelle.exp.v2.mnt.cross-vide' | texte }}</p>
            } @else {
              <div class="suite-table-wrap">
                <table class="suite-table">
                  <thead>
                    <tr>
                      <th>{{ 'libelle.exp.dist.col-app' | texte }}</th>
                      @for (inst of store.instances(); track inst.id) {
                        <th><span class="suite-code">{{ inst.code }}</span></th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (pkg of store.paquets(); track pkg.id) {
                      <tr>
                        <td>
                          <strong>{{ pkg.label }}</strong>
                          <div class="suite-code">{{ pkg.appId }}</div>
                        </td>
                        @for (inst of store.instances(); track inst.id) {
                          @let cell = celluleMatrice(inst.id, pkg.id);
                          @let st = cell?.status ?? 'non_installe';
                          <td>
                            <div class="suite-chips">
                              <span class="suite-code">{{ cell?.installedVersion ?? '—' }}</span>
                              <rjs-suite-state [of]="etats.installation" [value]="st" />
                              @if ((st === 'installe' || st === 'maj_dispo') && pkg.appId !== 'mon-projet-de-vie') {
                                <button
                                  type="button"
                                  class="suite-btn suite-btn-danger"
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
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours()" (click)="ouvrirTiroirPaquet()">
            {{ 'libelle.exp.dist.publier-paquet' | texte }}
          </button>
          <button
            type="button"
            class="suite-btn"
            [disabled]="store.actionEnCours() || store.paquets().length === 0"
            (click)="ouvrirTiroirRelease()"
          >
            {{ 'libelle.exp.dist.enregistrer-release' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="ouvrirTiroirImport()">
            {{ 'libelle.exp.v2.mnt.import-ouvrir' | texte }}
          </button>
        </ng-container>

        <rjs-suite-tabs [tabs]="onglets" [(active)]="onglet" />

        @if (store.dernierCompat(); as compat) {
          <rjs-suite-panel [title]="'libelle.exp.dist.compat-titre' | texte">
            <rjs-suite-badge panelActions
              [label]="compat.compatible ? ('libelle.exp.dist.compat-ok' | texte) : ('libelle.exp.dist.compat-ko' | texte)"
              [tone]="compat.compatible ? 'ok' : 'danger'"
            />
            <p class="suite-muted">{{ compat.resume }}</p>

            @if (compat.conflicts.length > 0) {
              <div class="suite-field">
                <span class="suite-field-label">{{ 'libelle.exp.dist.conflits-titre' | texte }}</span>
                <ul class="suite-issues" role="alert">
                  @for (c of compat.conflicts; track $index) {
                    <li>{{ c.detail }}</li>
                  }
                </ul>
              </div>
            }

            @if (compat.missingDeps.length > 0) {
              <div class="suite-field">
                <span class="suite-field-label">{{ 'libelle.exp.dist.deps-titre' | texte }}</span>
                <ul class="suite-issues" role="alert">
                  @for (d of compat.missingDeps; track $index) {
                    <li>{{ d.detail }}</li>
                  }
                </ul>
              </div>
            }
          </rjs-suite-panel>
        }

        @if (onglet() === 'catalogue') {
          <rjs-suite-toolbar
            [searchPlaceholder]="'libelle.exp.dist.recherche' | texte"
            [(search)]="recherche"
          >
            <rjs-suite-filter toolbarFilters [label]="'libelle.object-management.object-management.categorie' | texte" [options]="optionsCategorie" [(value)]="filtreCategorie" />
          </rjs-suite-toolbar>

          @if (paquetsFiltres().length === 0) {
            <rjs-suite-panel>
              <p class="suite-muted">{{ 'libelle.exp.dist.aucun-paquet' | texte }}</p>
            </rjs-suite-panel>
          } @else {
            <div class="suite-grid-cards">
              @for (pkg of paquetsFiltres(); track pkg.id) {
                <article class="suite-card">
                  <header class="suite-panel-head">
                    <div>
                      <span class="suite-code">{{ pkg.appId }}</span>
                      <h3 class="suite-subtitle">{{ pkg.label }}</h3>
                    </div>
                    <div class="suite-actions">
                      <rjs-suite-state [of]="etats.paquet" [value]="pkg.categorie" />
                      @if (pkg.latestVersion) {
                        <rjs-suite-badge [label]="pkg.latestVersion" tone="neutral" />
                      }
                    </div>
                  </header>

                  @if (pkg.description) {
                    <p class="suite-muted">{{ pkg.description }}</p>
                  }

                  <div class="suite-muted">
                    {{ 'libelle.exp.dist.meta-prefix' | texte: {
                      schema: pkg.sqlSchema || '—',
                      sql: pkg.sqlPrefix || '—',
                      chub: pkg.chubPrefix || '—',
                      path: pkg.basePath || '—'
                    } }}
                  </div>

                  <div class="suite-muted">
                    @if (pkg.servicesN2.length > 0) {
                      {{ 'libelle.exp.dist.services-n2' | texte: { services: pkg.servicesN2.join(', ') } }}
                    } @else {
                      {{ 'libelle.exp.dist.aucun-service-n2' | texte }}
                    }
                  </div>

                  <div class="suite-muted">
                    {{ 'libelle.exp.dist.nb-releases' | texte: { nombre: pkg.releases?.length ?? 0 } }}
                  </div>

                  <div class="suite-actions">
                    @if (pkg.latestRelease; as rel) {
                      <button
                        type="button"
                        class="suite-btn suite-btn-primary"
                        [disabled]="store.actionEnCours() || !store.instanceId()"
                        (click)="verifierCompatibilitePaquet(pkg, rel.id)"
                      >
                        {{ 'libelle.exp.dist.verifier-compat' | texte }}
                      </button>
                      <button
                        type="button"
                        class="suite-btn"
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
                        class="suite-btn suite-btn-warn"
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
          <rjs-suite-panel [title]="'libelle.exp.dist.matrice-titre' | texte">
            <rjs-suite-filter panelActions [label]="'libelle.object-management.object-management.categorie' | texte" [options]="optionsCategorie" [(value)]="filtreCategorie" />

            @if (matriceFiltree().length === 0) {
              <p class="suite-muted">{{ 'libelle.exp.dist.matrice-vide' | texte }}</p>
            } @else {
              <div class="suite-table-wrap">
                <table class="suite-table">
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
                        <td><span class="suite-code">{{ row.instanceCode }}</span></td>
                        <td>
                          <strong>{{ row.label }}</strong>
                          <div class="suite-code">{{ row.appId }}</div>
                        </td>
                        <td><rjs-suite-state [of]="etats.paquet" [value]="row.categorie" /></td>
                        <td><span class="suite-code">{{ row.installedVersion ?? '—' }}</span></td>
                        <td><span class="suite-code">{{ row.latestVersion || '—' }}</span></td>
                        <td><rjs-suite-state [of]="etats.installation" [value]="row.status" /></td>
                        <td>
                          <div class="suite-actions">
                            @if (row.aMettreAJour) {
                              <rjs-suite-badge [label]="'libelle.exp.dist.maj-dispo' | texte" tone="warn" />
                            } @else if (row.status === 'installe') {
                              <rjs-suite-badge [label]="'libelle.exp.dist.a-jour' | texte" tone="ok" />
                            } @else {
                              <button
                                type="button"
                                class="suite-btn"
                                [disabled]="store.actionEnCours()"
                                (click)="ouvrirAssistantDepuisMatrice(row)"
                              >
                                {{ 'libelle.exp.dist.planifier-install' | texte }}
                              </button>
                            }
                            @if ((row.status === 'installe' || row.status === 'maj_dispo') && row.appId !== 'mon-projet-de-vie') {
                              <button
                                type="button"
                                class="suite-btn suite-btn-danger"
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
          </rjs-suite-panel>
        }

        @if (onglet() === 'assistant') {
          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.exp.dist.assistant-titre' | texte">
              <div class="suite-form">
                <rjs-suite-field
                  name="exp-dist-ast-inst"
                  [label]="'libelle.exp.dist.champ-instance' | texte"
                  [options]="choixInstances()"
                  [value]="assistantInstanceId()"
                  (valueChange)="assistantInstanceSel.set($event)"
                />
                <rjs-suite-field
                  name="exp-dist-ast-pkg"
                  [label]="'libelle.exp.dist.champ-paquet' | texte"
                  [options]="choixPaquets()"
                  [value]="assistantPackageId()"
                  (valueChange)="selectionnerPaquetAssistant($event)"
                />
                <rjs-suite-field
                  name="exp-dist-ast-rel"
                  [label]="'libelle.exp.dist.champ-release' | texte"
                  [options]="choixReleases()"
                  [value]="assistantReleaseId()"
                  (valueChange)="assistantReleaseSel.set($event)"
                />
                <rjs-suite-field name="exp-dist-ast-cible" [label]="'libelle.exp.dist.champ-cible' | texte" [(value)]="assistantCible" />
                <rjs-suite-check [label]="'libelle.exp.dist.champ-remplacer' | texte" [(checked)]="assistantRemplacer" />
                <rjs-suite-field name="exp-dist-ast-backup" [label]="'libelle.exp.dist.champ-backup-ref' | texte" [(value)]="assistantBackupRef" />
                <rjs-suite-field name="exp-dist-ast-tables" [label]="'libelle.exp.dist.champ-tables' | texte" [(value)]="assistantTables" />

                <div class="suite-actions">
                  <button
                    type="button"
                    class="suite-btn"
                    [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                    (click)="executerCompatAssistant()"
                  >
                    {{ 'libelle.exp.dist.verifier-compat' | texte }}
                  </button>
                  <button
                    type="button"
                    class="suite-btn suite-btn-primary"
                    [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                    (click)="simulerInstallationAssistant()"
                  >
                    {{ 'libelle.exp.dist.planifier-install' | texte }}
                  </button>
                  <button
                    type="button"
                    class="suite-btn suite-btn-ok"
                    [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantReleaseId()"
                    (click)="enregistrerInstallationAssistant()"
                  >
                    {{ 'libelle.exp.dist.enregistrer-install' | texte }}
                  </button>
                  <button
                    type="button"
                    class="suite-btn suite-btn-warn"
                    [disabled]="store.actionEnCours() || !assistantInstanceId() || !assistantPackageId() || paquetAssistant()?.appId === 'mon-projet-de-vie'"
                    (click)="simulerDesinstallationAssistant()"
                  >
                    {{ 'libelle.exp.dist.planifier-desinstall' | texte }}
                  </button>
                </div>
              </div>
            </rjs-suite-panel>

            @if (store.planInstallation(); as plan) {
              <rjs-suite-panel [title]="'libelle.exp.dist.plan-install-titre' | texte" accent>
                <rjs-suite-badge
                  panelActions
                  [label]="plan.compatible ? ('libelle.exp.dist.compat-ok' | texte) : ('libelle.exp.dist.compat-ko' | texte)"
                  [tone]="plan.compatible ? 'ok' : 'danger'"
                />
                <p class="suite-muted">{{ plan.resume }}</p>

                @if (plan.conflicts.length > 0) {
                  <ul class="suite-issues" role="alert">
                    @for (c of plan.conflicts; track $index) {
                      <li>{{ c.detail }}</li>
                    }
                  </ul>
                }

                @if (plan.missingDeps.length > 0) {
                  <ul class="suite-issues" role="alert">
                    @for (d of plan.missingDeps; track $index) {
                      <li>{{ d.detail }}</li>
                    }
                  </ul>
                }

                <rjs-suite-command [label]="'libelle.exp.dist.cmd-empaqueter' | texte" [text]="plan.commandes.empaqueter" />
                <rjs-suite-command [label]="'libelle.exp.dist.cmd-dryrun' | texte" [text]="plan.commandes.dryRun" />
                <rjs-suite-command [label]="'libelle.exp.dist.cmd-installer' | texte" [text]="plan.commandes.installer" />
                <rjs-suite-command [label]="'libelle.exp.dist.etapes-apres' | texte" [text]="plan.etapesApres.join('\n')" />
              </rjs-suite-panel>
            } @else if (store.planDesinstallation(); as des) {
              <rjs-suite-panel [title]="'libelle.exp.dist.plan-desinstall-titre' | texte" accent>
                <rjs-suite-badge panelActions [label]="des.appId" tone="warn" />
                <rjs-suite-command
                  [label]="'libelle.exp.dist.temps1-titre' | texte"
                  [text]="des.temps1.commandeSimulation + '\n' + des.temps1.commandeApplication"
                />
                <rjs-suite-command [label]="'libelle.exp.dist.temps2-titre' | texte" [text]="des.temps2.commandePurge" />
                <rjs-suite-command [label]="'libelle.exp.dist.etapes-apres' | texte" [text]="des.etapesApres.join('\n')" />
              </rjs-suite-panel>
            } @else {
              <rjs-suite-panel [title]="'libelle.exp.dist.plan-install-titre' | texte">
                <p class="suite-muted">{{ 'libelle.exp.dist.intro' | texte }}</p>
              </rjs-suite-panel>
            }
          </div>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="tiroir() === 'paquet'"
        [title]="'libelle.exp.dist.publier-paquet' | texte"
        [error]="store.erreur()"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-dist-pkg-appid" [label]="'libelle.exp.dist.champ-appid' | texte" [(value)]="pkgAppId" />
          <rjs-suite-field name="exp-dist-pkg-label" [label]="'libelle.commun.libelle' | texte" [(value)]="pkgLabel" />
          <rjs-suite-field name="exp-dist-pkg-cat" [label]="'libelle.exp.dist.col-categorie' | texte" [options]="optionsCategorie" [(value)]="pkgCategorie" />
          <rjs-suite-field name="exp-dist-pkg-desc" kind="longtext" [label]="'libelle.exp.dist.champ-desc' | texte" [(value)]="pkgDesc" />
          <div class="suite-grid-2">
            <rjs-suite-field name="exp-dist-pkg-schema" [label]="'libelle.exp.dist.champ-sql-schema' | texte" [(value)]="pkgSqlSchema" />
            <rjs-suite-field name="exp-dist-pkg-sqlprefix" [label]="'libelle.exp.dist.champ-sql-prefix' | texte" [(value)]="pkgSqlPrefix" />
          </div>
          <div class="suite-grid-2">
            <rjs-suite-field name="exp-dist-pkg-chub" [label]="'libelle.exp.dist.champ-chub-prefix' | texte" [(value)]="pkgChubPrefix" />
            <rjs-suite-field name="exp-dist-pkg-path" [label]="'libelle.exp.dist.champ-base-path' | texte" [(value)]="pkgBasePath" />
          </div>
          <rjs-suite-field name="exp-dist-pkg-n2" [label]="'libelle.exp.dist.champ-services-n2' | texte" [(value)]="pkgServicesN2" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !pkgAppId().trim() || !pkgLabel().trim()"
          (save)="soumettrePaquet()"
          (cancelled)="tiroir.set(null)"
        />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroir() === 'release'"
        [title]="'libelle.exp.dist.enregistrer-release' | texte"
        [error]="store.erreur()"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-dist-rel-pkg" [label]="'libelle.exp.dist.champ-paquet' | texte" [options]="choixPaquets()" [(value)]="relPackageId" />
          <rjs-suite-field name="exp-dist-rel-ver" [label]="'libelle.exp.dist.champ-version' | texte" [(value)]="relVersion" />
          <rjs-suite-field name="exp-dist-rel-archive" [label]="'libelle.exp.dist.champ-archive' | texte" [(value)]="relArchiveName" />
          <rjs-suite-field name="exp-dist-rel-sha" [label]="'libelle.exp.dist.champ-sha' | texte" [(value)]="relSha256" />
          <rjs-suite-field name="exp-dist-rel-socle" [label]="'libelle.exp.dist.champ-socle-req' | texte" [(value)]="relSocleReq" />
          <rjs-suite-field name="exp-dist-rel-notes" kind="longtext" [label]="'libelle.exp.dist.champ-notes-version' | texte" [(value)]="relNotes" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !relPackageId() || !relVersion().trim() || !relSha256().trim()"
          (save)="soumettreRelease()"
          (cancelled)="tiroir.set(null)"
        />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroir() === 'import'"
        [title]="'libelle.exp.v2.mnt.import-titre' | texte"
        (closed)="tiroir.set(null)"
      >
        <div class="suite-form">
          <p class="suite-muted">{{ 'libelle.exp.v2.mnt.import-intro' | texte }}</p>

          <rjs-suite-field name="exp-dist-import-json" kind="code" [label]="'libelle.exp.v2.mnt.import-champ-json' | texte" [placeholder]="'libelle.exp.v2.mnt.import-placeholder' | texte" [(value)]="importJsonBrut" />

          <div class="suite-actions">
            <button
              type="button"
              class="suite-btn suite-btn-primary"
              [disabled]="!importJsonBrut().trim()"
              (click)="analyserManifesteAppJson()"
            >
              {{ 'libelle.exp.v2.mnt.import-analyser' | texte }}
            </button>
          </div>

          @if (importErreur()) {
            <p class="suite-alert suite-alert-error" role="alert">{{ 'libelle.exp.v2.mnt.import-invalide' | texte }}</p>
          }

          @if (manifesteImporte(); as imp) {
            <div class="suite-card">
              <p class="suite-field-label">
                {{ 'libelle.exp.v2.mnt.import-apercu' | texte: {
                  appId: imp.appId,
                  label: imp.label,
                  version: imp.version,
                  categorie: imp.categorie
                } }}
              </p>
              <p class="suite-muted">
                {{ 'libelle.exp.v2.mnt.import-apercu-tech' | texte: {
                  schema: imp.sqlSchema || '—',
                  sql: imp.sqlPrefix || '—',
                  chub: imp.chubPrefix || '—',
                  sha: imp.sha256 ? imp.sha256.slice(0, 16) : '—'
                } }}
              </p>
              <div class="suite-actions">
                <button type="button" class="suite-btn suite-btn-primary" (click)="appliquerImportVersPaquet()">
                  {{ 'libelle.exp.v2.mnt.import-vers-paquet' | texte }}
                </button>
                <button
                  type="button"
                  class="suite-btn"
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
        [open]="tiroir() === 'desinstallation'"
        [title]="'libelle.exp.v2.mnt.des-titre' | texte"
        [subtitle]="store.planDesinstallation()?.appId ?? ''"
        [error]="store.erreur()"
        (closed)="tiroir.set(null)"
      >
        @if (store.planDesinstallation(); as des) {
          <div class="suite-form">
            <div class="suite-grid-2">
              <div class="suite-card">
                <div><rjs-suite-badge [label]="'libelle.exp.v2.mnt.des-etape1-badge' | texte" tone="info" /></div>
                <p class="suite-muted">{{ 'libelle.exp.v2.mnt.des-etape1-desc' | texte }}</p>

                <rjs-suite-command [label]="'libelle.exp.v2.mnt.des-etape1-sim' | texte" [text]="des.temps1.commandeSimulation" />
                <rjs-suite-command [label]="'libelle.exp.v2.mnt.des-etape1-app' | texte" [text]="des.temps1.commandeApplication" />
              </div>

              <div class="suite-card">
                <div><rjs-suite-badge [label]="'libelle.exp.v2.mnt.des-etape2-badge' | texte" tone="danger" /></div>
                <p class="suite-muted">{{ 'libelle.exp.v2.mnt.des-etape2-desc' | texte }}</p>
                <p class="suite-muted">
                  {{ 'libelle.exp.v2.mnt.des-etape2-meta' | texte: {
                    schema: des.temps2.schema,
                    prefix: des.temps2.sqlPrefix || '—',
                    garde: des.temps2.gardeSqlState
                  } }}
                </p>

                <rjs-suite-command [label]="'libelle.exp.v2.mnt.des-etape2-purge' | texte" [text]="des.temps2.commandePurge" />
              </div>
            </div>

            <rjs-suite-command [label]="'libelle.exp.dist.etapes-apres' | texte" [text]="des.etapesApres.join('\n')" />
          </div>
        } @else {
          <p class="suite-muted">{{ 'libelle.exp.v2.mnt.des-chargement' | texte }}</p>
        }
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpCatalogueN3Page {
  protected readonly store = inject(ExpStore);

  protected readonly etats = EXP_ETATS;
  protected readonly optionsCategorie = suiteStateOptions(EXP_ETATS.paquet);

  protected readonly onglets: readonly SuiteTabItem<OngletDistrib>[] = [
    { id: 'catalogue', key: 'libelle.exp.dist.onglet-catalogue' },
    { id: 'matrice', key: 'libelle.exp.dist.onglet-matrice' },
    { id: 'assistant', key: 'libelle.exp.dist.onglet-assistant' },
  ];
  protected readonly onglet = signal<OngletDistrib>('catalogue');
  protected readonly recherche = signal('');
  protected readonly filtreCategorie = signal<ExpPackageCategory | ''>('');

  /** Le tiroir ouvert : un seul à la fois. */
  protected readonly tiroir = signal<'paquet' | 'release' | 'import' | 'desinstallation' | null>(null);

  // Assistant
  protected readonly assistantInstanceSel = signal<string>('');
  protected readonly assistantPackageSel = signal<string>('');
  protected readonly assistantReleaseSel = signal<string>('');
  protected readonly assistantCible = signal('');
  protected readonly assistantRemplacer = signal(false);
  protected readonly assistantBackupRef = signal('');
  protected readonly assistantTables = signal('');

  // Publier une application
  protected readonly pkgAppId = signal('');
  protected readonly pkgLabel = signal('');
  protected readonly pkgCategorie = signal<ExpPackageCategory>('metier');
  protected readonly pkgDesc = signal('');
  protected readonly pkgSqlSchema = signal('public');
  protected readonly pkgSqlPrefix = signal('');
  protected readonly pkgChubPrefix = signal('');
  protected readonly pkgBasePath = signal('');
  protected readonly pkgServicesN2 = signal('');

  // Enregistrer une version
  protected readonly relPackageId = signal('');
  protected readonly relVersion = signal('1.4.0');
  protected readonly relArchiveName = signal('');
  protected readonly relSha256 = signal('');
  protected readonly relSocleReq = signal('>=1.3.0 <2.0.0');
  protected readonly relNotes = signal('');

  // Lire un `manifeste-app.json`
  protected readonly importJsonBrut = signal('');
  protected readonly importErreur = signal(false);
  protected readonly manifesteImporte = signal<ParsedManifesteApp | null>(null);

  protected readonly choixInstances = computed(() => this.store.instances().map((i) => ({ value: i.id, label: i.code })));
  protected readonly choixPaquets = computed(() => this.store.paquets().map((p) => ({ value: p.id, label: p.appId })));
  protected readonly choixReleases = computed(() => this.releasesAssistant().map((r) => ({ value: r.id, label: r.version })));

  protected readonly matriceParCle = computed(() => {
    const map = new Map<string, ExpMatriceFlotteRow>();
    for (const row of this.store.matriceFlotte()) {
      map.set(`${row.instanceId}:${row.packageId}`, row);
    }
    return map;
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const flotte = this.store.matriceFlotte();
    const aMettreAJour = flotte.filter((r) => r.aMettreAJour).length;
    return [
      { id: 'paquets', label: texteDuSite('libelle.exp.v2.mnt.cat-kpi-paquets'), value: this.store.paquets().length },
      { id: 'instances', label: texteDuSite('libelle.exp.v2.mnt.cat-kpi-instances'), value: this.store.instances().length, tool: 'exp-inventaire' },
      {
        id: 'actives',
        label: texteDuSite('libelle.exp.v2.mnt.cat-kpi-actives'),
        value: flotte.filter((r) => r.status === 'installe' || r.status === 'maj_dispo').length,
      },
      { id: 'maj', label: texteDuSite('libelle.exp.v2.mnt.cat-kpi-maj'), value: aMettreAJour, tone: aMettreAJour > 0 ? 'warn' : 'ok' },
    ];
  });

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

  protected async ouvrirSimulateurDesinstall(instanceId: string, packageId: string): Promise<void> {
    this.store.planDesinstallation.set(null);
    this.tiroir.set('desinstallation');
    await this.store.planifierDesinstallation({ instanceId, packageId });
  }

  protected ouvrirTiroirImport(): void {
    this.importErreur.set(false);
    this.tiroir.set('import');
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

    this.tiroir.set('paquet');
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

    this.tiroir.set('release');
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
    this.pkgAppId.set('');
    this.pkgLabel.set('');
    this.pkgCategorie.set('metier');
    this.pkgDesc.set('');
    this.pkgSqlSchema.set('public');
    this.pkgSqlPrefix.set('');
    this.pkgChubPrefix.set('');
    this.pkgBasePath.set('');
    this.pkgServicesN2.set('');
    this.tiroir.set('paquet');
  }

  protected ouvrirTiroirRelease(): void {
    const premier = this.store.paquets()[0];
    this.relPackageId.set(premier?.id ?? '');
    this.relVersion.set('1.4.0');
    this.relArchiveName.set(premier ? `${premier.appId}-1.4.0.tgz` : '');
    this.relSha256.set('');
    this.relSocleReq.set('>=1.3.0 <2.0.0');
    this.relNotes.set('');
    this.tiroir.set('release');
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
    if (created) this.tiroir.set(null);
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
    if (created) this.tiroir.set(null);
  }
}
