import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  type SuiteKpi,
  type SuiteTimelineItem,
  type SuiteTone,
} from '../../suite-cadre';
import { niveauRisque } from '../tampon/niveau-risque';
import { ProgrammeStore } from '../tampon/programme.store';
import type {
  DeliverableDetailData,
  DeliverableRow,
  DeliverableSectionRow,
  GapRow,
  ProjectRow,
  RiskRow,
} from '../tampon/programme.types';

type OngletGouv = 'livrables' | 'projets' | 'arbitrages' | 'lacunes' | 'auto_evolution' | 'risques';
type ModeCreation = 'livrable' | 'projet' | 'vague' | 'arbitrage' | 'lacune' | 'evolution' | 'risque';

/** Vue 2.1 (V2) : Gouvernance Programme (Livrables & Porte 8/8, Projets, Arbitrages, Lacunes, Auto-évolution P0, Matrice Risques 5×5). */
@Component({
  selector: 'programme-gouvernance-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteKpiStripComponent,
    SuiteToolbarComponent,
    SuiteDrawerComponent,
    SuiteTimelineComponent,
  ],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <div class="prg-tabs" role="tablist">
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'livrables'" (click)="onglet.set('livrables')">
        {{ 'libelle.programme.gouv.onglet.livrables' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'projets'" (click)="onglet.set('projets')">
        {{ 'libelle.programme.gouv.onglet.projets' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'arbitrages'" (click)="onglet.set('arbitrages')">
        {{ 'libelle.programme.gouv.onglet.arbitrages' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'lacunes'" (click)="onglet.set('lacunes')">
        {{ 'libelle.programme.gouv.onglet.lacunes' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'auto_evolution'" (click)="onglet.set('auto_evolution')">
        {{ 'libelle.programme.gouv.onglet.auto-evolution' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'risques'" (click)="onglet.set('risques')">
        {{ 'libelle.programme.risques.onglet' | texte }}
      </button>
    </div>

    <rjs-suite-toolbar
      [search]="recherche()"
      [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
      (searchChange)="recherche.set($event)"
    >
      @if (onglet() === 'projets') {
        <button toolbarActions type="button" class="prg-btn" (click)="ouvrirCreation('vague')">
          {{ 'libelle.programme.gouv.creer-vague' | texte }}
        </button>
      }
      <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreationParOnglet()">
        {{ titreCreationParOnglet() | texte }}
      </button>
    </rjs-suite-toolbar>

    @if (onglet() === 'livrables') {
      <section class="prg-panel prg-panel-accent">
        <div class="prg-table-wrap">
          <table class="prg-table">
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
                <tr class="prg-row-click" (click)="ouvrirLivrable(d.id)">
                  <td><span class="prg-code">{{ d.code }}</span></td>
                  <td><strong>{{ d.title }}</strong></td>
                  <td><rjs-suite-badge [label]="d.maturityStage" [tone]="toneMaturite(d.maturityStage)" /></td>
                  <td>
                    <rjs-suite-badge
                      [label]="'libelle.programme.porte.ratio' | texte: { ok: d.score?.criteresValides ?? 0, total: d.score?.criteresTotal ?? 8 }"
                      [tone]="d.score?.pretPromotion ? 'ok' : 'neutral'"
                    />
                  </td>
                  <td><rjs-suite-badge [label]="d.syncStatus" [tone]="d.syncStatus === 'synchronise' || d.syncStatus === 'promu' ? 'ok' : 'warn'" /></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (onglet() === 'projets') {
      <section class="prg-panel prg-panel-accent">
        <div class="prg-table-wrap">
          <table class="prg-table">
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
                  <td><a class="prg-code" [routerLink]="['/programme/projets', p.id]">{{ p.code }}</a></td>
                  <td>
                    <strong>{{ p.title }}</strong>
                    <div class="prg-muted">{{ p.ownerRole }}</div>
                  </td>
                  <td><rjs-suite-badge [label]="p.priority" [tone]="p.priority === 'P0' ? 'accent' : 'info'" /></td>
                  <td><rjs-suite-badge [label]="p.status" [tone]="toneProjet(p.status)" /></td>
                  <td>
                    <div class="prg-actions">
                      <a class="prg-btn" [routerLink]="['/programme/projets', p.id]">
                        {{ 'libelle.programme.projets.ouvrir-fiche' | texte }}
                      </a>
                      @if (p.status !== 'en_cours') {
                        <button type="button" class="prg-btn" (click)="changerStatutProjet(p, 'en_cours')">
                          {{ 'libelle.programme.gouv.demarrer-projet' | texte }}
                        </button>
                      }
                      @if (p.status !== 'termine') {
                        <button type="button" class="prg-btn prg-btn-ok" (click)="changerStatutProjet(p, 'termine')">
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
      </section>
    }

    @if (onglet() === 'arbitrages') {
      <section class="prg-grid-cards">
        @for (dec of decisionsFiltrees(); track dec.id) {
          <article class="prg-card">
            <div class="prg-panel-head">
              <span class="prg-code">{{ dec.code }}</span>
              <rjs-suite-badge [label]="dec.decisionStatus" [tone]="dec.decisionStatus === 'valide' ? 'ok' : 'warn'" />
            </div>
            <strong>{{ dec.title }}</strong>
            <p class="prg-muted">{{ dec.proposal }}</p>
            @if (dec.rationale) {
              <p class="prg-pre">{{ dec.rationale }}</p>
            }
            <div class="prg-actions">
              @if (dec.decisionStatus !== 'valide') {
                <button type="button" class="prg-btn prg-btn-ok" (click)="store.arbitrerDecision(dec.id, dec.revision, 'valide', dec.rationale || dec.proposal)">
                  {{ 'libelle.programme.gouv.valider-decision' | texte }}
                </button>
                <button type="button" class="prg-btn prg-btn-warn" (click)="store.arbitrerDecision(dec.id, dec.revision, 'a_reprendre', dec.rationale)">
                  {{ 'libelle.programme.gouv.ajourner-decision' | texte }}
                </button>
              }
              <button type="button" class="prg-btn" [disabled]="store.actionEnCours()" (click)="exporterDecisionMd(dec.id)">
                {{ 'libelle.programme.decisions.exporter-md' | texte }}
              </button>
            </div>
          </article>
        }
      </section>
    }

    @if (onglet() === 'lacunes') {
      <section class="prg-panel">
        <div class="prg-table-wrap">
          <table class="prg-table">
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
                  <td><rjs-suite-badge [label]="g.category" [tone]="g.category === 'evolution_outil_prg' ? 'accent' : 'neutral'" /></td>
                  <td>
                    <strong>{{ g.title }}</strong>
                    @if (g.description) {
                      <div class="prg-muted">{{ g.description }}</div>
                    }
                  </td>
                  <td><rjs-suite-badge [label]="g.severity" [tone]="g.severity === 'bloquant' ? 'danger' : 'warn'" /></td>
                  <td><rjs-suite-badge [label]="g.status" [tone]="g.status === 'resolu' ? 'ok' : 'warn'" /></td>
                  <td>
                    @if (g.status !== 'resolu') {
                      <button type="button" class="prg-btn prg-btn-ok" (click)="store.resoudreLacune(g.id, g.revision)">
                        {{ 'libelle.programme.gouv.resoudre-lacune' | texte }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (onglet() === 'auto_evolution') {
      <rjs-suite-kpi-strip [items]="autoEvolutionKpis()" />
      <section class="prg-panel">
        <div class="prg-table-wrap">
          <table class="prg-table">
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
                      <div class="prg-muted">{{ g.description }}</div>
                    }
                  </td>
                  <td><rjs-suite-badge [label]="g.severity" [tone]="g.severity === 'bloquant' ? 'danger' : 'warn'" /></td>
                  <td><rjs-suite-badge [label]="g.status" [tone]="g.status === 'resolu' ? 'ok' : 'info'" /></td>
                  <td>
                    @if (g.status !== 'resolu') {
                      <button type="button" class="prg-btn prg-btn-ok" (click)="store.resoudreLacune(g.id, g.revision)">
                        {{ 'libelle.programme.gouv.resoudre-lacune' | texte }}
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (onglet() === 'risques') {
      <rjs-suite-kpi-strip [items]="risquesKpis()" />
      <div class="prg-grid-2">
        <section class="prg-panel prg-panel-accent">
          <h3 class="prg-panel-title">{{ 'libelle.programme.risques.matrice-titre' | texte }}</h3>
          <div class="prg-risk-grid" role="grid">
            <div class="prg-risk-axis">{{ 'libelle.programme.risques.axe-pi' | texte }}</div>
            @for (imp of axes5; track imp) {
              <div class="prg-risk-axis">{{ 'libelle.programme.risques.axe-i' | texte: { n: imp } }}</div>
            }
            @for (prob of axes5Desc; track prob) {
              <div class="prg-risk-axis">{{ 'libelle.programme.risques.axe-p' | texte: { n: prob } }}</div>
              @for (imp of axes5; track imp) {
                @let cell = celluleRisque(prob, imp);
                <div class="prg-risk-cell" [attr.data-level]="cell.level">
                  <span>{{ cell.count }}</span>
                </div>
              }
            }
          </div>
        </section>

        <section class="prg-panel">
          <h3 class="prg-panel-title">{{ 'libelle.programme.risques.onglet' | texte }}</h3>
          @for (r of risquesFiltres(); track r.id) {
            <div class="prg-check-row">
              <div>
                <span class="prg-code">{{ r.code }}</span>
                <strong>{{ r.title }}</strong>
                <div class="prg-muted">{{ r.category }} · {{ r.owner || '—' }} · {{ r.mitigationPlan }}</div>
              </div>
              <div class="prg-actions">
                <rjs-suite-badge [label]="r.probability + '×' + r.impact" [tone]="toneRisque(r)" />
                <rjs-suite-badge [label]="r.status" [tone]="r.status === 'clos' ? 'ok' : 'warn'" />
                @if (r.status === 'identifie') {
                  <button type="button" class="prg-btn" (click)="store.modifierRisque(r.id, r.revision, { status: 'attenue' })">
                    {{ 'libelle.programme.risques.attenuer' | texte }}
                  </button>
                }
                @if (r.status !== 'clos') {
                  <button type="button" class="prg-btn prg-btn-warn" [disabled]="store.actionEnCours()" (click)="escaladerRisque(r)">
                    {{ 'libelle.programme.risques.escalader' | texte }}
                  </button>
                  <button type="button" class="prg-btn prg-btn-ok" (click)="store.cloreRisque(r.id, r.revision)">
                    {{ 'libelle.programme.risques.clore' | texte }}
                  </button>
                }
              </div>
            </div>
          } @empty {
            <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
          }
        </section>
      </div>
    }

    <!-- Tiroir 2.1.1 : Détail livrable, Sections (PRG_sections), Porte 8/8, progression maturité et Preuves terrain -->
    <rjs-suite-drawer
      [open]="detailLivrable() !== null"
      [title]="detailLivrable()?.deliverable?.title ?? ''"
      [subtitle]="detailLivrable()?.deliverable?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="detailLivrable.set(null)"
    >
      @if (detailLivrable(); as det) {
        <div class="prg-actions">
          <rjs-suite-badge [label]="det.deliverable.maturityStage" [tone]="toneMaturite(det.deliverable.maturityStage)" />
          <rjs-suite-badge [label]="det.deliverable.syncStatus" [tone]="det.deliverable.syncStatus === 'synchronise' ? 'ok' : 'warn'" />
          @if (prochainStade(det.deliverable.maturityStage); as nextStage) {
            <button type="button" class="prg-btn prg-btn-primary" (click)="avancerMaturite(det.deliverable, nextStage)">
              {{ 'libelle.programme.gouv.avancer-maturite' | texte: { stade: nextStage } }}
            </button>
          }
        </div>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.gouv.sections-titre' | texte }}</h3>
          @for (sec of det.sections; track sec.id) {
            <div class="prg-check-row">
              <div>
                <span class="prg-code">{{ sec.sectionCode }}</span>
                <strong>{{ sec.title }}</strong>
                @if (sec.isExtension) {
                  <rjs-suite-badge [label]="'libelle.programme.gouv.badge-extension' | texte" tone="accent" />
                }
              </div>
              <div class="prg-actions">
                <rjs-suite-badge [label]="sec.depthLevel" [tone]="sec.depthLevel === 'eprouve' ? 'ok' : 'info'" />
                @if (prochaineProfondeur(sec.depthLevel); as nextDepth) {
                  <button type="button" class="prg-btn" (click)="avancerSection(det.deliverable.id, sec, nextDepth)">
                    {{ 'libelle.programme.gouv.avancer-section' | texte: { niveau: nextDepth } }}
                  </button>
                }
              </div>
            </div>
          }
          <div class="prg-grid-2">
            <div class="prg-field">
              <label class="prg-field-label" for="sec-code">{{ 'libelle.programme.champ.code' | texte }}</label>
              <input id="sec-code" class="prg-input" [value]="secCode()" (input)="secCode.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="sec-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="sec-title" class="prg-input" [value]="secTitre()" (input)="secTitre.set(inputValue($event))" />
            </div>
          </div>
          <label class="prg-actions" for="sec-ext">
            <input id="sec-ext" type="checkbox" [checked]="secExtension()" (change)="secExtension.set(!secExtension())" />
            <span>{{ 'libelle.programme.gouv.section-extension' | texte }}</span>
          </label>
          <button
            type="button"
            class="prg-btn prg-btn-primary"
            [disabled]="!secCode().trim() || !secTitre().trim()"
            (click)="enregistrerSection(det.deliverable.id)"
          >
            {{ 'libelle.programme.gouv.ajouter-section' | texte }}
          </button>
        </section>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.gouv.porte-titre' | texte }}</h3>
          @for (chk of det.checks; track chk.id) {
            <div class="prg-check-row">
              <div>
                <span class="prg-code">{{ chk.criterionCode }}</span>
                <span>{{ chk.label }}</span>
              </div>
              <button
                type="button"
                class="prg-btn"
                [class.prg-btn-ok]="chk.passed"
                (click)="basculerCritere(det.deliverable.id, chk.criterionCode, chk.revision, !chk.passed)"
              >
                {{ (chk.passed ? 'libelle.programme.porte.valide' : 'libelle.programme.porte.a-valider') | texte }}
              </button>
            </div>
          }
        </section>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.gouv.preuves-titre' | texte }}</h3>
          <rjs-suite-timeline [items]="preuvesTimeline()" [emptyText]="'libelle.programme.cadre.aucune-donnee' | texte" />
          <div class="prg-field">
            <label class="prg-field-label" for="evd-summary">{{ 'libelle.programme.champ.resume' | texte }}</label>
            <input id="evd-summary" class="prg-input" [value]="preuveResume()" (input)="preuveResume.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="evd-cmd">{{ 'libelle.programme.champ.commande' | texte }}</label>
            <input id="evd-cmd" class="prg-input" [value]="preuveCmd()" (input)="preuveCmd.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="evd-type">{{ 'libelle.programme.gouv.preuve-type' | texte }}</label>
            <select id="evd-type" class="prg-select" (change)="preuveType.set($any(inputValue($event)))">
              @for (opt of typesPreuve; track opt) {
                <option [value]="opt" [selected]="opt === preuveType()">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="evd-result">{{ 'libelle.programme.gouv.preuve-resultat' | texte }}</label>
            <select id="evd-result" class="prg-select" (change)="preuveResultat.set($any(inputValue($event)))">
              @for (opt of resultatsPreuve; track opt) {
                <option [value]="opt" [selected]="opt === preuveResultat()">{{ opt }}</option>
              }
            </select>
          </div>
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!preuveResume().trim()" (click)="enregistrerPreuve(det.deliverable.id)">
            {{ 'libelle.programme.gouv.ajouter-preuve' | texte }}
          </button>
        </section>
      }
    </rjs-suite-drawer>

    <!-- Tiroir 2.1.2 : Création rapide Livrable / Projet / Vague / Lacune / Évolution P0 / Décision / Risque -->
    <rjs-suite-drawer
      [open]="creationOuverte()"
      [title]="titreCreation() | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationOuverte.set(false)"
    >
      <div class="prg-form">
        @if (modeCreation() === 'risque') {
          <div class="prg-field">
            <label class="prg-field-label" for="rsk-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="rsk-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="rsk-cat">{{ 'libelle.programme.col.categorie' | texte }}</label>
            <select id="rsk-cat" class="prg-select" [value]="formRiskCat()" (change)="formRiskCat.set(inputValue($event))">
              @for (opt of categoriesRisque; track opt) {
                <option [value]="opt" [selected]="opt === formRiskCat()">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-grid-2">
            <div class="prg-field">
              <label class="prg-field-label" for="rsk-prob">{{ 'libelle.programme.risques.probabilite' | texte }}</label>
              <input id="rsk-prob" type="number" min="1" max="5" class="prg-input" [value]="formProb()" (input)="formProb.set(Number(inputValue($event)) || 3)" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="rsk-imp">{{ 'libelle.programme.risques.impact' | texte }}</label>
              <input id="rsk-imp" type="number" min="1" max="5" class="prg-input" [value]="formImpact()" (input)="formImpact.set(Number(inputValue($event)) || 3)" />
            </div>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="rsk-mit">{{ 'libelle.programme.risques.mitigation' | texte }}</label>
            <textarea id="rsk-mit" class="prg-textarea" [value]="formDesc()" (input)="formDesc.set(inputValue($event))"></textarea>
          </div>
        } @else if (modeCreation() === 'lacune' || modeCreation() === 'evolution') {
          <div class="prg-field">
            <label class="prg-field-label" for="gap-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="gap-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          @if (modeCreation() === 'lacune') {
            <div class="prg-field">
              <label class="prg-field-label" for="gap-cat">{{ 'libelle.programme.col.categorie' | texte }}</label>
              <select id="gap-cat" class="prg-select" [value]="formCat()" (change)="formCat.set(inputValue($event))">
                @for (opt of categoriesLacune; track opt) {
                  <option [value]="opt" [selected]="opt === formCat()">{{ opt }}</option>
                }
              </select>
            </div>
          }
          <div class="prg-field">
            <label class="prg-field-label" for="gap-sev">{{ 'libelle.programme.col.severite' | texte }}</label>
            <select id="gap-sev" class="prg-select" [value]="formSev()" (change)="formSev.set(inputValue($event))">
              @for (opt of severitesLacune; track opt) {
                <option [value]="opt" [selected]="opt === formSev()">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="gap-desc">{{ 'libelle.programme.champ.description' | texte }}</label>
            <textarea id="gap-desc" class="prg-textarea" [value]="formDesc()" (input)="formDesc.set(inputValue($event))"></textarea>
          </div>
        } @else if (modeCreation() === 'arbitrage') {
          <div class="prg-field">
            <label class="prg-field-label" for="dec-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="dec-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dec-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="dec-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dec-prop">{{ 'libelle.programme.champ.rationale' | texte }}</label>
            <textarea id="dec-prop" class="prg-textarea" [value]="formDesc()" (input)="formDesc.set(inputValue($event))"></textarea>
          </div>
        } @else if (modeCreation() === 'vague') {
          <div class="prg-field">
            <label class="prg-field-label" for="str-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="str-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="str-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="str-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="str-nat">{{ 'libelle.programme.champ.nature' | texte }}</label>
            <select id="str-nat" class="prg-select" [value]="formNature()" (change)="formNature.set(inputValue($event))">
              @for (opt of naturesVague; track opt) {
                <option [value]="opt" [selected]="opt === formNature()">{{ opt }}</option>
              }
            </select>
          </div>
        } @else if (modeCreation() === 'projet') {
          <div class="prg-field">
            <label class="prg-field-label" for="prj-wave">{{ 'libelle.programme.champ.vague' | texte }}</label>
            <select id="prj-wave" class="prg-select" [value]="formStreamId()" (change)="formStreamId.set(inputValue($event))">
              @for (w of vaguesDisponibles(); track w.id) {
                <option [value]="w.id" [selected]="w.id === formStreamId()">{{ w.code }} — {{ w.title }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="prj-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="prj-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="prj-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="prj-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="prj-prio">{{ 'libelle.programme.col.severite' | texte }}</label>
            <select id="prj-prio" class="prg-select" [value]="formPriorite()" (change)="formPriorite.set(inputValue($event))">
              @for (opt of prioritesProjet; track opt) {
                <option [value]="opt" [selected]="opt === formPriorite()">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="prj-ref">{{ 'libelle.programme.champ.prompt-ref' | texte }}</label>
            <input id="prj-ref" class="prg-input" [value]="formSource()" (input)="formSource.set(inputValue($event))" />
          </div>
        } @else {
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-project">{{ 'libelle.programme.gouv.livrable-projet' | texte }}</label>
            <select id="dlv-project" class="prg-select" (change)="formProjectId.set(inputValue($event))">
              <option value="">{{ 'libelle.programme.gouv.choisir-projet' | texte }}</option>
              @for (p of store.projets(); track p.id) {
                <option [value]="p.id" [selected]="p.id === formProjectId()">{{ p.code }} — {{ p.title }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="dlv-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="dlv-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-src">{{ 'libelle.programme.champ.source-path' | texte }}</label>
            <input id="dlv-src" class="prg-input" [value]="formSource()" (input)="formSource.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-pdf">{{ 'libelle.programme.champ.pdf-path' | texte }}</label>
            <input id="dlv-pdf" class="prg-input" [value]="formPdf()" (input)="formPdf.set(inputValue($event))" />
          </div>
        }
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!formTitre().trim() || (modeCreation() === 'livrable' && !formProjectId())" (click)="validerCreation()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="creationOuverte.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeGouvernancePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly Number = Number;
  protected readonly categoriesLacune = ['profondeur', 'cas_limite', 'hors_perimetre', 'evolution_outil_prg'] as const;
  protected readonly severitesLacune = ['bloquant', 'majeur', 'mineur'] as const;
  protected readonly naturesVague = ['gouvernance', 'app_n3', 'infra', 'documentation'] as const;
  protected readonly prioritesProjet = ['P0', 'P1', 'P2', 'P3'] as const;
  protected readonly categoriesRisque = ['technique', 'exploitation', 'securite', 'planning', 'qualite'] as const;
  protected readonly axes5 = [1, 2, 3, 4, 5] as const;
  protected readonly axes5Desc = [5, 4, 3, 2, 1] as const;

  protected readonly onglet = signal<OngletGouv>('livrables');
  protected readonly recherche = signal('');
  protected readonly detailLivrable = signal<DeliverableDetailData | null>(null);
  protected readonly creationOuverte = signal(false);
  protected readonly modeCreation = signal<ModeCreation>('livrable');

  protected readonly preuveResume = signal('');
  protected readonly preuveCmd = signal('');
  protected readonly typesPreuve = ['test_terrain', 'pr_ci', 'benchmark', 'game_day', 'audit'] as const;
  protected readonly resultatsPreuve = ['pass', 'partial', 'fail'] as const;
  protected readonly preuveType = signal<(typeof this.typesPreuve)[number]>('test_terrain');
  protected readonly preuveResultat = signal<(typeof this.resultatsPreuve)[number]>('pass');
  protected readonly formProjectId = signal('');
  protected readonly secCode = signal('');
  protected readonly secTitre = signal('');
  protected readonly secExtension = signal(false);
  protected readonly formCode = signal('');
  protected readonly formTitre = signal('');
  protected readonly formDesc = signal('');
  protected readonly formCat = signal('profondeur');
  protected readonly formSev = signal('majeur');
  protected readonly formNature = signal('app_n3');
  protected readonly formStreamId = signal('');
  protected readonly formPriorite = signal('P1');
  protected readonly formSource = signal('');
  protected readonly formPdf = signal('');
  protected readonly formRiskCat = signal('technique');
  protected readonly formProb = signal(3);
  protected readonly formImpact = signal(3);

  protected readonly vaguesDisponibles = computed(() => this.store.cockpit()?.feuilleRoute ?? []);

  protected readonly titreCreationParOnglet = computed(() => {
    const o = this.onglet();
    if (o === 'projets') return 'libelle.programme.gouv.creer-projet';
    if (o === 'lacunes') return 'libelle.programme.gouv.creer-lacune';
    if (o === 'auto_evolution') return 'libelle.programme.gouv.creer-evolution';
    if (o === 'arbitrages') return 'libelle.programme.gouv.creer-decision';
    if (o === 'risques') return 'libelle.programme.risques.creer';
    return 'libelle.programme.gouv.creer-livrable';
  });

  protected readonly titreCreation = computed(() => {
    const m = this.modeCreation();
    if (m === 'projet') return 'libelle.programme.gouv.creer-projet';
    if (m === 'vague') return 'libelle.programme.gouv.creer-vague';
    if (m === 'lacune') return 'libelle.programme.gouv.creer-lacune';
    if (m === 'evolution') return 'libelle.programme.gouv.creer-evolution';
    if (m === 'arbitrage') return 'libelle.programme.gouv.creer-decision';
    if (m === 'risque') return 'libelle.programme.risques.creer';
    return 'libelle.programme.gouv.creer-livrable';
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
      { id: 'r-mit', label: texteDuSite('libelle.programme.risques.mitigation'), value: `${syn.tauxMitigationPct} %`, tone: syn.tauxMitigationPct >= 80 ? 'ok' : 'warn' },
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
      { id: 'ae-rate', label: texteDuSite('libelle.programme.auto-evo.taux'), value: `${stats.tauxResolutionPct} %`, tone: stats.tauxResolutionPct >= 80 ? 'ok' : 'accent' },
    ];
  });

  protected readonly preuvesTimeline = computed<SuiteTimelineItem[]>(() =>
    (this.detailLivrable()?.evidences ?? []).map((e) => ({
      id: e.id,
      at: e.recordedAt,
      title: e.summary,
      detail: e.commandOrRef || undefined,
      badge: e.result,
      tone: e.result === 'pass' ? 'ok' : e.result === 'partial' ? 'warn' : 'danger',
    })),
  );

  ngOnInit(): void {
    void this.store.chargerGouvernance();
  }

  protected celluleRisque(prob: number, imp: number): { count: number; level: 'low' | 'med' | 'high' } {
    const open = (this.store.risquesMatrice()?.items ?? []).filter(
      (r) => r.status !== 'clos' && r.probability === prob && r.impact === imp,
    );
    return { count: open.length, level: niveauRisque(prob, imp) };
  }

  protected toneRisque(r: RiskRow): SuiteTone {
    const niveau = niveauRisque(r.probability, r.impact);
    return niveau === 'high' ? 'danger' : niveau === 'med' ? 'warn' : 'info';
  }

  protected toneMaturite(stage: string): SuiteTone {
    if (stage === 'promu_officiel' || stage === 'pret_promotion') return 'ok';
    if (stage === 'eprouve_terrain' || stage === 'en_approfondissement') return 'info';
    return 'neutral';
  }

  protected toneProjet(status: string): SuiteTone {
    if (status === 'termine') return 'ok';
    if (status === 'en_cours') return 'info';
    if (status === 'bloque') return 'danger';
    return 'neutral';
  }

  protected prochainStade(stage: DeliverableRow['maturityStage']): DeliverableRow['maturityStage'] | null {
    const ordre: DeliverableRow['maturityStage'][] = [
      'brouillon_md',
      'ebauche_pdf',
      'en_approfondissement',
      'eprouve_terrain',
      'pret_promotion',
      'promu_officiel',
    ];
    const idx = ordre.indexOf(stage);
    return idx >= 0 && idx < ordre.length - 1 ? ordre[idx + 1] : null;
  }

  protected prochaineProfondeur(level: DeliverableSectionRow['depthLevel']): DeliverableSectionRow['depthLevel'] | null {
    const ordre: DeliverableSectionRow['depthLevel'][] = ['contour', 'detaille', 'exhaustif', 'eprouve'];
    const idx = ordre.indexOf(level);
    return idx >= 0 && idx < ordre.length - 1 ? ordre[idx + 1] : null;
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
        link: '/programme/tickets',
        linkLabel: texteDuSite('libelle.programme.toast.ouvrir'),
      });
    }
  }

  protected async exporterDecisionMd(id: string): Promise<void> {
    const exp = await this.store.exporterDecisionMarkdown(id);
    if (!exp) return;
    const blob = new Blob([exp.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exp.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  protected ouvrirCreationParOnglet(): void {
    const map: Record<OngletGouv, ModeCreation> = {
      livrables: 'livrable',
      projets: 'projet',
      arbitrages: 'arbitrage',
      lacunes: 'lacune',
      auto_evolution: 'evolution',
      risques: 'risque',
    };
    this.ouvrirCreation(map[this.onglet()]);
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
    this.formStreamId.set(this.vaguesDisponibles()[0]?.id ?? '');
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
        category: this.formRiskCat() as RiskRow['category'],
        probability: this.formProb(),
        impact: this.formImpact(),
        mitigationPlan: this.formDesc().trim(),
      });
      ok = Boolean(created);
    } else if (mode === 'lacune' || mode === 'evolution') {
      ok = await this.store.creerLacune({
        programId: pid,
        category: mode === 'evolution' ? 'evolution_outil_prg' : (this.formCat() as GapRow['category']),
        severity: this.formSev() as GapRow['severity'],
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
        nature: this.formNature() as 'gouvernance' | 'app_n3' | 'infra' | 'documentation',
      });
    } else if (mode === 'projet') {
      const streamId = this.formStreamId() || this.vaguesDisponibles()[0]?.id;
      if (!streamId) return;
      const created = await this.store.creerProjet({
        programId: pid,
        streamId,
        code: this.formCode().trim() || 'PRJ-NEW',
        title: this.formTitre().trim(),
        priority: this.formPriorite() as ProjectRow['priority'],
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
