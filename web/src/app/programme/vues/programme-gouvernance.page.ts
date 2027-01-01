import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  suiteAddress,
  suiteRate,
  suiteState,
  suiteStateOptions,
  telechargerFichier,
  type SuiteKpi,
  type SuiteOption,
  type SuiteTabItem,
  type SuiteText,
  type SuiteTimelineItem,
  type SuiteTone,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { niveauRisque } from '../tampon/niveau-risque';
import { ProgrammeStore } from '../tampon/programme.store';
import type {
  DeliverableDetailData,
  DeliverableRow,
  DeliverableSectionRow,
  EvidenceRow,
  GapRow,
  ProjectRow,
  RiskRow,
} from '../tampon/programme.types';

type OngletGouv = 'livrables' | 'projets' | 'arbitrages' | 'lacunes' | 'auto_evolution' | 'risques';
type ModeCreation = 'livrable' | 'projet' | 'vague' | 'arbitrage' | 'lacune' | 'evolution' | 'risque';

/** Ce que chaque onglet permet de créer, et le titre que prennent le bouton et le tiroir. */
const CREATIONS: Readonly<Record<OngletGouv, ModeCreation>> = {
  livrables: 'livrable',
  projets: 'projet',
  arbitrages: 'arbitrage',
  lacunes: 'lacune',
  auto_evolution: 'evolution',
  risques: 'risque',
};

const TITRES: Readonly<Record<ModeCreation, SuiteText>> = {
  livrable: 'libelle.programme.gouv.creer-livrable',
  projet: 'libelle.programme.gouv.creer-projet',
  vague: 'libelle.programme.gouv.creer-vague',
  arbitrage: 'libelle.programme.gouv.creer-decision',
  lacune: 'libelle.programme.gouv.creer-lacune',
  evolution: 'libelle.programme.gouv.creer-evolution',
  risque: 'libelle.programme.risques.creer',
};

/** L'ordre dans lequel un livrable mûrit, et celui dans lequel une de ses sections s'approfondit. */
const STADES = Object.keys(PROGRAMME_ETATS.maturite) as DeliverableRow['maturityStage'][];
const PROFONDEURS = Object.keys(PROGRAMME_ETATS.profondeur) as DeliverableSectionRow['depthLevel'][];

/** Outil « Gouvernance » : les livrables et leur porte de promotion, les projets, les arbitrages, les lacunes et les risques. */
@Component({
  selector: 'programme-gouvernance-page',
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
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteTimelineComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreation(creations[onglet()])">
            {{ titres[creations[onglet()]] | texte }}
          </button>
          @if (onglet() === 'projets') {
            <button type="button" class="suite-btn" (click)="ouvrirCreation('vague')">{{ titres.vague | texte }}</button>
          }
        </ng-container>

        <rjs-suite-tabs [tabs]="onglets" [(active)]="onglet" />
        <rjs-suite-toolbar [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte" [(search)]="recherche" />

        @if (onglet() === 'livrables') {
          <rjs-suite-panel accent>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.programme.col.code' | texte }}</th>
                    <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                    <th>{{ 'libelle.programme.col.maturite' | texte }}</th>
                    <th>{{ 'libelle.programme.col.porte' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (d of livrablesFiltres(); track d.id) {
                    <tr (suiteOpen)="ouvrirLivrable(d.id)">
                      <td><span class="suite-code">{{ d.code }}</span></td>
                      <td><strong>{{ d.title }}</strong></td>
                      <td><rjs-suite-state [of]="etats.maturite" [value]="d.maturityStage" /></td>
                      <td>
                        <rjs-suite-badge
                          [label]="'libelle.programme.porte.ratio' | texte: { ok: d.score?.criteresValides ?? 0, total: d.score?.criteresTotal ?? 8 }"
                          [tone]="d.score?.pretPromotion ? 'ok' : 'neutral'"
                        />
                      </td>
                      <td><rjs-suite-state [of]="etats.synchro" [value]="d.syncStatus" /></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (onglet() === 'projets') {
          <rjs-suite-panel accent>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.programme.col.code' | texte }}</th>
                    <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                    <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                    <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of projetsFiltres(); track p.id) {
                    <tr>
                      <td><a class="suite-code" [routerLink]="'programme-projets' | suiteLink: p.id">{{ p.code }}</a></td>
                      <td>
                        <strong>{{ p.title }}</strong>
                        <div class="suite-muted">{{ p.ownerRole }}</div>
                      </td>
                      <td><rjs-suite-state [of]="etats.priorite" [value]="p.priority" /></td>
                      <td><rjs-suite-state [of]="etats.projet" [value]="p.status" /></td>
                      <td>
                        <div class="suite-actions">
                          <a class="suite-btn" [routerLink]="'programme-projets' | suiteLink: p.id">
                            {{ 'libelle.programme.projets.ouvrir-fiche' | texte }}
                          </a>
                          @if (p.status !== 'en_cours') {
                            <button type="button" class="suite-btn" (click)="changerStatutProjet(p, 'en_cours')">
                              {{ 'libelle.programme.gouv.demarrer-projet' | texte }}
                            </button>
                          }
                          @if (p.status !== 'termine') {
                            <button type="button" class="suite-btn suite-btn-ok" (click)="changerStatutProjet(p, 'termine')">
                              {{ 'libelle.programme.gouv.terminer-projet' | texte }}
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (onglet() === 'arbitrages') {
          <section class="suite-grid-cards">
            @for (dec of decisionsFiltrees(); track dec.id) {
              <article class="suite-card">
                <div class="suite-panel-head">
                  <span class="suite-code">{{ dec.code }}</span>
                  <rjs-suite-state [of]="etats.decision" [value]="dec.decisionStatus" />
                </div>
                <strong>{{ dec.title }}</strong>
                <p class="suite-muted">{{ dec.proposal }}</p>
                @if (dec.rationale) {
                  <p class="suite-pre">{{ dec.rationale }}</p>
                }
                <div class="suite-actions">
                  @if (dec.decisionStatus !== 'valide') {
                    <button type="button" class="suite-btn suite-btn-ok" (click)="store.arbitrerDecision(dec.id, dec.revision, 'valide', dec.rationale || dec.proposal)">
                      {{ 'libelle.programme.gouv.valider-decision' | texte }}
                    </button>
                    <button type="button" class="suite-btn suite-btn-warn" (click)="store.arbitrerDecision(dec.id, dec.revision, 'a_reprendre', dec.rationale)">
                      {{ 'libelle.programme.gouv.ajourner-decision' | texte }}
                    </button>
                  }
                  <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="exporterDecisionMd(dec.id)">
                    {{ 'libelle.programme.decisions.exporter-md' | texte }}
                  </button>
                </div>
              </article>
            }
          </section>
        }

        @if (onglet() === 'lacunes') {
          <rjs-suite-panel>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.programme.col.categorie' | texte }}</th>
                    <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                    <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                    <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (g of lacunesFiltrees(); track g.id) {
                    <tr>
                      <td>{{ g.category | suiteState: etats.categorieLacune }}</td>
                      <td>
                        <strong>{{ g.title }}</strong>
                        @if (g.description) {
                          <div class="suite-muted">{{ g.description }}</div>
                        }
                      </td>
                      <td><rjs-suite-state [of]="etats.graviteLacune" [value]="g.severity" /></td>
                      <td><rjs-suite-state [of]="etats.lacune" [value]="g.status" /></td>
                      <td>
                        @if (g.status !== 'resolu') {
                          <button type="button" class="suite-btn suite-btn-ok" (click)="store.resoudreLacune(g.id, g.revision)">
                            {{ 'libelle.programme.gouv.resoudre-lacune' | texte }}
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (onglet() === 'auto_evolution') {
          <rjs-suite-kpi-strip [items]="autoEvolutionKpis()" />
          <rjs-suite-panel>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                    <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                    <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (g of autoEvolutionFiltrees(); track g.id) {
                    <tr>
                      <td>
                        <strong>{{ g.title }}</strong>
                        @if (g.description) {
                          <div class="suite-muted">{{ g.description }}</div>
                        }
                      </td>
                      <td><rjs-suite-state [of]="etats.graviteLacune" [value]="g.severity" /></td>
                      <td><rjs-suite-state [of]="etats.lacune" [value]="g.status" /></td>
                      <td>
                        @if (g.status !== 'resolu') {
                          <button type="button" class="suite-btn suite-btn-ok" (click)="store.resoudreLacune(g.id, g.revision)">
                            {{ 'libelle.programme.gouv.resoudre-lacune' | texte }}
                          </button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (onglet() === 'risques') {
          <rjs-suite-kpi-strip [items]="risquesKpis()" />
          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.programme.risques.matrice-titre' | texte" accent>
              <table class="matrice">
                <thead>
                  <tr>
                    <th scope="col">{{ 'libelle.programme.risques.axe-pi' | texte }}</th>
                    @for (impact of echelle; track impact) {
                      <th scope="col">{{ 'libelle.programme.risques.axe-i' | texte: { n: impact } }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (rangee of matrice(); track rangee.probabilite) {
                    <tr>
                      <th scope="row">{{ 'libelle.programme.risques.axe-p' | texte: { n: rangee.probabilite } }}</th>
                      @for (cellule of rangee.cellules; track cellule.impact) {
                        <td [attr.data-tone]="cellule.tone">{{ cellule.ouverts }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </rjs-suite-panel>

            <rjs-suite-panel [title]="'libelle.programme.risques.onglet' | texte">
              @for (r of risquesFiltres(); track r.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ r.code }}</span>
                    <strong>{{ r.title }}</strong>
                    <div class="suite-muted">{{ r.category | suiteState: etats.categorieRisque }} · {{ r.owner || '—' }} · {{ r.mitigationPlan }}</div>
                  </div>
                  <div class="suite-actions">
                    <rjs-suite-state [of]="etats.niveauRisque" [value]="niveau(r)" [label]="r.probability + '×' + r.impact" />
                    <rjs-suite-state [of]="etats.risque" [value]="r.status" />
                    @if (r.status === 'identifie') {
                      <button type="button" class="suite-btn" (click)="store.modifierRisque(r.id, r.revision, { status: 'attenue' })">
                        {{ 'libelle.programme.risques.attenuer' | texte }}
                      </button>
                    }
                    @if (r.status !== 'clos') {
                      <button type="button" class="suite-btn suite-btn-warn" [disabled]="store.actionEnCours()" (click)="escaladerRisque(r)">
                        {{ 'libelle.programme.risques.escalader' | texte }}
                      </button>
                      <button type="button" class="suite-btn suite-btn-ok" (click)="store.cloreRisque(r.id, r.revision)">
                        {{ 'libelle.programme.risques.clore' | texte }}
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>
          </div>
        }

      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="detailLivrable() !== null"
        [title]="detailLivrable()?.deliverable?.title ?? ''"
        [subtitle]="detailLivrable()?.deliverable?.code ?? ''"
        [error]="store.erreur()"
        (closed)="detailLivrable.set(null)"
      >
        @if (detailLivrable(); as det) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.maturite" [value]="det.deliverable.maturityStage" />
            <rjs-suite-state [of]="etats.synchro" [value]="det.deliverable.syncStatus" />
            @if (stadeSuivant(det.deliverable); as stade) {
              <button type="button" class="suite-btn suite-btn-primary" (click)="avancerMaturite(det.deliverable, stade)">
                {{ 'libelle.programme.gouv.avancer-maturite' | texte: { stade: (stade | suiteState: etats.maturite) } }}
              </button>
            }
          </div>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.programme.gouv.sections-titre' | texte }}</h3>
            @for (sec of det.sections; track sec.id) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ sec.sectionCode }}</span>
                  <strong>{{ sec.title }}</strong>
                  @if (sec.isExtension) {
                    <rjs-suite-badge [label]="'libelle.programme.gouv.badge-extension' | texte" tone="accent" />
                  }
                </div>
                <div class="suite-actions">
                  <rjs-suite-state [of]="etats.profondeur" [value]="sec.depthLevel" />
                  @if (profondeurSuivante(sec); as profondeur) {
                    <button type="button" class="suite-btn" (click)="avancerSection(det.deliverable.id, sec, profondeur)">
                      {{ 'libelle.programme.gouv.avancer-section' | texte: { niveau: (profondeur | suiteState: etats.profondeur) } }}
                    </button>
                  }
                </div>
              </div>
            }
            <div class="suite-grid-2">
              <rjs-suite-field name="sec-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="secCode" />
              <rjs-suite-field name="sec-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="secTitre" />
            </div>
            <rjs-suite-check [label]="'libelle.programme.gouv.section-extension' | texte" [(checked)]="secExtension" />
            <button
              type="button"
              class="suite-btn suite-btn-primary"
              [disabled]="!secCode().trim() || !secTitre().trim()"
              (click)="enregistrerSection(det.deliverable.id)"
            >
              {{ 'libelle.programme.gouv.ajouter-section' | texte }}
            </button>
          </section>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.programme.gouv.porte-titre' | texte }}</h3>
            @for (chk of det.checks; track chk.id) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ chk.criterionCode }}</span>
                  <span>{{ chk.label }}</span>
                </div>
                <button
                  type="button"
                  class="suite-btn"
                  [class.suite-btn-ok]="chk.passed"
                  (click)="basculerCritere(det.deliverable.id, chk.criterionCode, chk.revision, !chk.passed)"
                >
                  {{ (chk.passed ? 'libelle.programme.porte.valide' : 'libelle.programme.porte.a-valider') | texte }}
                </button>
              </div>
            }
          </section>

          <section class="suite-form">
            <h3 class="suite-subtitle">{{ 'libelle.programme.gouv.preuves-titre' | texte }}</h3>
            <rjs-suite-timeline [items]="preuvesTimeline()" [emptyText]="'libelle.programme.cadre.aucune-donnee' | texte" />
            <rjs-suite-field name="evd-summary" [label]="'libelle.programme.champ.resume' | texte" [(value)]="preuveResume" />
            <rjs-suite-field name="evd-cmd" [label]="'libelle.programme.champ.commande' | texte" [(value)]="preuveCmd" />
            <div class="suite-grid-2">
              <rjs-suite-field name="evd-type" [label]="'libelle.programme.gouv.preuve-type' | texte" [options]="typesPreuve" [(value)]="preuveType" />
              <rjs-suite-field name="evd-result" [label]="'libelle.programme.gouv.preuve-resultat' | texte" [options]="resultatsPreuve" [(value)]="preuveResultat" />
            </div>
            <button type="button" class="suite-btn suite-btn-primary" [disabled]="!preuveResume().trim()" (click)="enregistrerPreuve(det.deliverable.id)">
              {{ 'libelle.programme.gouv.ajouter-preuve' | texte }}
            </button>
          </section>
        }
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="creationOuverte()"
        [title]="titres[modeCreation()] | texte"
        [error]="store.erreur()"
        (closed)="creationOuverte.set(false)"
      >
        <div class="suite-form">
          @if (modeCreation() === 'risque') {
            <rjs-suite-field name="rsk-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="rsk-cat" [label]="'libelle.programme.col.categorie' | texte" [options]="categoriesRisque" [(value)]="formRiskCat" />
            <div class="suite-grid-2">
              <rjs-suite-field name="rsk-prob" kind="number" min="1" max="5" [label]="'libelle.programme.risques.probabilite' | texte" [(value)]="formProb" />
              <rjs-suite-field name="rsk-imp" kind="number" min="1" max="5" [label]="'libelle.programme.risques.impact' | texte" [(value)]="formImpact" />
            </div>
            <rjs-suite-field name="rsk-mit" kind="longtext" [label]="'libelle.programme.risques.mitigation' | texte" [(value)]="formDesc" />
          } @else if (modeCreation() === 'lacune' || modeCreation() === 'evolution') {
            <rjs-suite-field name="gap-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            @if (modeCreation() === 'lacune') {
              <rjs-suite-field name="gap-cat" [label]="'libelle.programme.col.categorie' | texte" [options]="categoriesLacune" [(value)]="formCat" />
            }
            <rjs-suite-field name="gap-sev" [label]="'libelle.programme.col.severite' | texte" [options]="severitesLacune" [(value)]="formSev" />
            <rjs-suite-field name="gap-desc" kind="longtext" [label]="'libelle.programme.champ.description' | texte" [(value)]="formDesc" />
          } @else if (modeCreation() === 'arbitrage') {
            <rjs-suite-field name="dec-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="dec-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="dec-prop" kind="longtext" [label]="'libelle.programme.champ.rationale' | texte" [(value)]="formDesc" />
          } @else if (modeCreation() === 'vague') {
            <rjs-suite-field name="str-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="str-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="str-nat" [label]="'libelle.programme.champ.nature' | texte" [options]="naturesVague" [(value)]="formNature" />
          } @else if (modeCreation() === 'projet') {
            <rjs-suite-field name="prj-wave" [label]="'libelle.programme.champ.vague' | texte" [options]="choixVagues()" [(value)]="formStreamId" />
            <rjs-suite-field name="prj-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="prj-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="prj-prio" [label]="'libelle.programme.col.severite' | texte" [options]="prioritesProjet" [(value)]="formPriorite" />
            <rjs-suite-field name="prj-ref" [label]="'libelle.programme.champ.prompt-ref' | texte" [(value)]="formSource" />
          } @else {
            <rjs-suite-field
              name="dlv-project"
              [label]="'libelle.programme.gouv.livrable-projet' | texte"
              [options]="choixProjets()"
              [emptyLabel]="'libelle.programme.gouv.choisir-projet' | texte"
              [(value)]="formProjectId"
            />
            <rjs-suite-field name="dlv-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="dlv-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="dlv-src" [label]="'libelle.programme.champ.source-path' | texte" [(value)]="formSource" />
            <rjs-suite-field name="dlv-pdf" [label]="'libelle.programme.champ.pdf-path' | texte" [(value)]="formPdf" />
          }
        </div>
        <rjs-suite-submit drawerActions [disabled]="!formTitre().trim() || (modeCreation() === 'livrable' && !formProjectId())" (save)="validerCreation()" (cancelled)="creationOuverte.set(false)" />
      </rjs-suite-drawer>
    </div>
  `,
  styles: `
    .matrice { width: 100%; border-spacing: var(--ecart-4); table-layout: fixed; text-align: center; font-size: var(--fs-xs); }
    .matrice th { color: var(--bpm-muted); font-weight: var(--fw-bold); }
    .matrice td {
      height: 40px; border: var(--trait-1) solid var(--bpm-line); border-radius: 6px;
      font-weight: var(--fw-bold); font-variant-numeric: tabular-nums;
    }
    .matrice [data-tone='ok'] { background: var(--status-success-surface); color: var(--status-success); }
    .matrice [data-tone='warn'] { background: var(--status-warning-surface); color: var(--status-warning); }
    .matrice [data-tone='danger'] { background: var(--status-danger-surface); color: var(--status-danger); }
  `,
})
export class ProgrammeGouvernancePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly etats = PROGRAMME_ETATS;
  protected readonly creations = CREATIONS;
  protected readonly titres = TITRES;
  protected readonly categoriesLacune = suiteStateOptions(PROGRAMME_ETATS.categorieLacune);
  protected readonly severitesLacune = suiteStateOptions(PROGRAMME_ETATS.graviteLacune);
  protected readonly naturesVague = suiteStateOptions(PROGRAMME_ETATS.natureVague);
  protected readonly prioritesProjet = suiteStateOptions(PROGRAMME_ETATS.priorite);
  protected readonly categoriesRisque = suiteStateOptions(PROGRAMME_ETATS.categorieRisque);
  protected readonly typesPreuve = suiteStateOptions(PROGRAMME_ETATS.typePreuve);
  protected readonly resultatsPreuve = suiteStateOptions(PROGRAMME_ETATS.preuve);
  /** La probabilité et l'impact d'un risque se notent de 1 à 5. */
  protected readonly echelle = [1, 2, 3, 4, 5];

  protected readonly onglets: readonly SuiteTabItem<OngletGouv>[] = [
    { id: 'livrables', key: 'libelle.programme.gouv.onglet.livrables' },
    { id: 'projets', key: 'libelle.programme.gouv.onglet.projets' },
    { id: 'arbitrages', key: 'libelle.programme.gouv.onglet.arbitrages' },
    { id: 'lacunes', key: 'libelle.programme.gouv.onglet.lacunes' },
    { id: 'auto_evolution', key: 'libelle.programme.gouv.onglet.auto-evolution' },
    { id: 'risques', key: 'libelle.programme.risques.onglet' },
  ];
  protected readonly onglet = signal<OngletGouv>('livrables');
  protected readonly recherche = signal('');
  protected readonly detailLivrable = signal<DeliverableDetailData | null>(null);
  protected readonly creationOuverte = signal(false);
  protected readonly modeCreation = signal<ModeCreation>('livrable');

  protected readonly preuveResume = signal('');
  protected readonly preuveCmd = signal('');
  protected readonly preuveType = signal<EvidenceRow['evidenceType']>('test_terrain');
  protected readonly preuveResultat = signal<EvidenceRow['result']>('pass');
  protected readonly formProjectId = signal('');
  protected readonly secCode = signal('');
  protected readonly secTitre = signal('');
  protected readonly secExtension = signal(false);
  protected readonly formCode = signal('');
  protected readonly formTitre = signal('');
  protected readonly formDesc = signal('');
  protected readonly formCat = signal<GapRow['category']>('profondeur');
  protected readonly formSev = signal<GapRow['severity']>('majeur');
  protected readonly formNature = signal<keyof typeof PROGRAMME_ETATS.natureVague>('app_n3');
  protected readonly formStreamId = signal('');
  protected readonly formPriorite = signal<ProjectRow['priority']>('P1');
  protected readonly formSource = signal('');
  protected readonly formPdf = signal('');
  protected readonly formRiskCat = signal<RiskRow['category']>('technique');
  protected readonly formProb = signal(3);
  protected readonly formImpact = signal(3);

  protected readonly choixVagues = computed<SuiteOption[]>(() =>
    (this.store.cockpit()?.feuilleRoute ?? []).map((vague) => ({ value: vague.id, label: `${vague.code} · ${vague.title}` })),
  );
  protected readonly choixProjets = computed<SuiteOption[]>(() =>
    this.store.projets().map((projet) => ({ value: projet.id, label: `${projet.code} · ${projet.title}` })),
  );

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const synthese = this.store.cockpit()?.syntheseProgramme;
    const risques = this.store.cockpit()?.risquesMatrice;
    if (!synthese) return [];
    return [
      {
        id: 'livrables',
        label: texteDuSite('libelle.programme.kpi.livrables'),
        value: synthese.livrablesTotal,
        hint: texteDuSite('libelle.programme.kpi.prets-hint', { prets: synthese.livrablesPretsPromotion }),
        tone: 'info',
      },
      {
        id: 'arbitrages',
        label: texteDuSite('libelle.programme.cockpit.decisions-attente'),
        value: synthese.decisionsEnAttente,
        hint: texteDuSite('libelle.programme.kpi.arbitrages-hint', { valides: synthese.decisionsValidees }),
        tone: synthese.decisionsEnAttente > 0 ? 'warn' : 'ok',
      },
      {
        id: 'lacunes',
        label: texteDuSite('libelle.programme.kpi.lacunes'),
        value: synthese.gapsOuvertsTotal,
        hint: texteDuSite('libelle.programme.kpi.lacunes-hint', { nombre: synthese.gapsAutoEvolutionOuverts }),
        tone: synthese.gapsOuvertsTotal > 0 ? 'warn' : 'ok',
      },
      {
        id: 'risques',
        label: texteDuSite('libelle.programme.kpi.risques-critiques'),
        value: risques?.risquesCritiques ?? 0,
        hint: texteDuSite('libelle.programme.kpi.risques-hint', {
          ouverts: risques?.risquesOuverts ?? 0,
          taux: percentText(risques?.tauxMitigationPct ?? 100),
        }),
        tone: (risques?.risquesCritiques ?? 0) > 0 ? 'danger' : 'ok',
      },
    ];
  });

  /** Les risques ouverts, rangés par probabilité (la plus forte en haut) et par impact. */
  protected readonly matrice = computed(() => {
    const ouverts = (this.store.risquesMatrice()?.items ?? []).filter((r) => r.status !== 'clos');
    return [...this.echelle].reverse().map((probabilite) => ({
      probabilite,
      cellules: this.echelle.map((impact): { impact: number; ouverts: number; tone: SuiteTone } => ({
        impact,
        ouverts: ouverts.filter((r) => r.probability === probabilite && r.impact === impact).length,
        tone: suiteState(PROGRAMME_ETATS.niveauRisque, niveauRisque(probabilite, impact)).tone,
      })),
    }));
  });

  protected readonly livrablesFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.livrables().filter((d) => !q || `${d.code} ${d.title} ${d.maturityStage}`.toLowerCase().includes(q));
  });

  protected readonly projetsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.projets().filter((p) => !q || `${p.code} ${p.title} ${p.status}`.toLowerCase().includes(q));
  });

  protected readonly decisionsFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.decisions().filter((d) => !q || `${d.code} ${d.title} ${d.proposal}`.toLowerCase().includes(q));
  });

  protected readonly lacunesFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.lacunes().filter((g) => !q || `${g.category} ${g.title} ${g.description}`.toLowerCase().includes(q));
  });

  protected readonly autoEvolutionFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const liste = this.store.autoEvolution()?.items
      ?? this.store.lacunes().filter((g) => g.category === 'evolution_outil_prg');
    return liste.filter((g) => !q || `${g.title} ${g.description} ${g.severity}`.toLowerCase().includes(q));
  });

  protected readonly risquesFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return (this.store.risquesMatrice()?.items ?? []).filter(
      (r) => !q || `${r.code} ${r.title} ${r.category} ${r.status}`.toLowerCase().includes(q),
    );
  });

  protected readonly risquesKpis = computed<SuiteKpi[]>(() => {
    const syn = this.store.risquesMatrice()?.synthese;
    if (!syn) return [];
    return [
      { id: 'r-crit', label: texteDuSite('libelle.programme.kpi.risques-critiques'), value: syn.risquesCritiques, tone: syn.risquesCritiques > 0 ? 'danger' : 'ok' },
      { id: 'r-ouv', label: texteDuSite('libelle.programme.risques.onglet'), value: syn.risquesOuverts, tone: 'warn' },
      { id: 'r-mit', label: texteDuSite('libelle.programme.risques.mitigation'), ...suiteRate(syn.tauxMitigationPct, syn.risquesTotal, 80) },
      { id: 'r-max', label: texteDuSite('libelle.programme.risques.score'), value: syn.scoreExpositionMax, tone: syn.scoreExpositionMax >= 15 ? 'danger' : 'info' },
    ];
  });

  protected readonly autoEvolutionKpis = computed<SuiteKpi[]>(() => {
    const stats = this.store.autoEvolution()?.stats;
    if (!stats) return [];
    return [
      { id: 'ae-total', label: texteDuSite('libelle.programme.auto-evo.total'), value: stats.total, tone: 'info' },
      { id: 'ae-open', label: texteDuSite('libelle.programme.auto-evo.ouvertes'), value: stats.ouverts, tone: stats.ouverts > 0 ? 'warn' : 'ok' },
      { id: 'ae-done', label: texteDuSite('libelle.programme.auto-evo.resolues'), value: stats.resolus, tone: 'ok' },
      { id: 'ae-rate', label: texteDuSite('libelle.programme.auto-evo.taux'), ...suiteRate(stats.tauxResolutionPct, stats.total, 80) },
    ];
  });

  protected readonly preuvesTimeline = computed<SuiteTimelineItem[]>(() =>
    (this.detailLivrable()?.evidences ?? []).map((e) => ({
      id: e.id,
      at: e.recordedAt,
      title: e.summary,
      detail: e.commandOrRef || undefined,
      badge: suiteState(PROGRAMME_ETATS.preuve, e.result).label,
      tone: suiteState(PROGRAMME_ETATS.preuve, e.result).tone,
    })),
  );

  ngOnInit(): void {
    void this.store.chargerGouvernance();
  }

  protected niveau(r: RiskRow): ReturnType<typeof niveauRisque> {
    return niveauRisque(r.probability, r.impact);
  }

  /** L'étape d'après ; undefined au bout du chemin. */
  protected stadeSuivant(livrable: DeliverableRow): DeliverableRow['maturityStage'] | undefined {
    return STADES[STADES.indexOf(livrable.maturityStage) + 1];
  }

  protected profondeurSuivante(section: DeliverableSectionRow): DeliverableSectionRow['depthLevel'] | undefined {
    return PROFONDEURS[PROFONDEURS.indexOf(section.depthLevel) + 1];
  }

  protected async ouvrirLivrable(id: string): Promise<void> {
    const det = await this.store.lireDetailLivrable(id);
    if (det) this.detailLivrable.set(det);
  }

  protected async avancerMaturite(d: DeliverableRow, next: DeliverableRow['maturityStage']): Promise<void> {
    const ok = await this.store.modifierLivrable(d.id, d.revision, { maturityStage: next });
    if (ok) await this.ouvrirLivrable(d.id);
  }

  protected async enregistrerSection(deliverableId: string): Promise<void> {
    const ok = await this.store.creerSection(deliverableId, {
      sectionCode: this.secCode().trim(),
      title: this.secTitre().trim(),
      isExtension: this.secExtension(),
    });
    if (ok) {
      this.secCode.set('');
      this.secTitre.set('');
      this.secExtension.set(false);
      await this.ouvrirLivrable(deliverableId);
    }
  }

  protected async avancerSection(
    deliverableId: string,
    sec: DeliverableSectionRow,
    next: DeliverableSectionRow['depthLevel'],
  ): Promise<void> {
    const ok = await this.store.modifierSection(sec.id, sec.revision, { depthLevel: next });
    if (ok) await this.ouvrirLivrable(deliverableId);
  }

  protected async basculerCritere(id: string, code: string, rev: number, passed: boolean): Promise<void> {
    const ok = await this.store.evaluerPromotion(id, code, rev, passed);
    if (ok) await this.ouvrirLivrable(id);
  }

  protected async enregistrerPreuve(id: string): Promise<void> {
    const ok = await this.store.ajouterPreuve(id, {
      evidenceType: this.preuveType(),
      summary: this.preuveResume().trim(),
      commandOrRef: this.preuveCmd().trim(),
      result: this.preuveResultat(),
    });
    if (ok) {
      this.preuveResume.set('');
      this.preuveCmd.set('');
      await this.ouvrirLivrable(id);
    }
  }

  protected changerStatutProjet(p: ProjectRow, status: ProjectRow['status']): void {
    void this.store.modifierProjet(p.id, p.revision, { status });
  }

  protected async escaladerRisque(r: RiskRow): Promise<void> {
    const res = await this.store.escaladerRisque(r.id);
    if (res) {
      this.store.notifier({
        text: texteDuSite('libelle.programme.risques.escalade-ok', { code: res.ticket.code }),
        link: suiteAddress('programme-tickets'),
        linkLabel: texteDuSite('libelle.programme.toast.ouvrir'),
      });
    }
  }

  protected async exporterDecisionMd(id: string): Promise<void> {
    const exp = await this.store.exporterDecisionMarkdown(id);
    if (exp) telechargerFichier(exp.filename, exp.markdown);
  }

  protected ouvrirCreation(mode: ModeCreation): void {
    this.modeCreation.set(mode);
    this.formCode.set('');
    this.formTitre.set('');
    this.formDesc.set('');
    this.formSource.set('');
    this.formPdf.set('');
    this.formProjectId.set('');
    this.formProb.set(3);
    this.formImpact.set(3);
    this.formStreamId.set(this.choixVagues()[0]?.value ?? '');
    this.creationOuverte.set(true);
  }

  protected async validerCreation(): Promise<void> {
    const pid = this.store.programId();
    if (!pid) return;
    let ok = false;
    const mode = this.modeCreation();
    if (mode === 'risque') {
      const created = await this.store.creerRisque({
        programId: pid,
        title: this.formTitre().trim(),
        category: this.formRiskCat(),
        probability: this.formProb(),
        impact: this.formImpact(),
        mitigationPlan: this.formDesc().trim(),
      });
      ok = Boolean(created);
    } else if (mode === 'lacune' || mode === 'evolution') {
      ok = await this.store.creerLacune({
        programId: pid,
        category: mode === 'evolution' ? 'evolution_outil_prg' : this.formCat(),
        severity: this.formSev(),
        title: this.formTitre().trim(),
        description: this.formDesc().trim(),
      });
    } else if (mode === 'arbitrage') {
      ok = await this.store.creerDecision({
        programId: pid,
        code: this.formCode().trim() || 'V-NEW',
        title: this.formTitre().trim(),
        proposal: this.formDesc().trim() || this.formTitre().trim(),
      });
    } else if (mode === 'vague') {
      ok = await this.store.creerChantier({
        programId: pid,
        code: this.formCode().trim() || 'V-NEW',
        title: this.formTitre().trim(),
        nature: this.formNature(),
      });
    } else if (mode === 'projet') {
      const streamId = this.formStreamId();
      if (!streamId) return;
      const created = await this.store.creerProjet({
        programId: pid,
        streamId,
        code: this.formCode().trim() || 'PRJ-NEW',
        title: this.formTitre().trim(),
        priority: this.formPriorite(),
        promptRef: this.formSource().trim(),
      });
      ok = Boolean(created);
    } else {
      if (!this.formProjectId()) return;
      const created = await this.store.creerLivrable({
        projectId: this.formProjectId(),
        code: this.formCode().trim() || 'RJSF-NEW',
        title: this.formTitre().trim(),
        deliverableType: 'document_pdf',
        sourcePath: this.formSource().trim(),
        pdfPath: this.formPdf().trim(),
      });
      ok = Boolean(created);
    }
    if (ok) this.creationOuverte.set(false);
  }
}
