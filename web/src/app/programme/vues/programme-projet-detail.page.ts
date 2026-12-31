import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  type SuiteKpi,
  type SuiteTone,
} from '../../suite-cadre';
import { niveauRisque } from '../tampon/niveau-risque';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ProjectBudgetData, ProjectDetailData, ProjectRow, ProjectTaskRow, RiskRow } from '../tampon/programme.types';

type OngletFiche = 'taches' | 'livrables' | 'risques' | 'decisions' | 'budget';

/**
 * Fiche Projet dédiée (`/programme/projets/:id`, inspirée de `mpv-projet`) :
 *   - Phase 01 : jauge SVG pondérée SQL, statut 1-clic, compteurs chemin critique, dépendances amont.
 *   - Phase 02 : 4 onglets (Tâches & Jalons, Livrables liés, Risques projet, Décisions & Contexte).
 */
@Component({
  selector: 'programme-projet-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, PercentPipe, CentsPipe, SuiteBadgeComponent, SuiteGaugeComponent, SuiteKpiStripComponent, SuiteDrawerComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <div class="prg-panel-head">
      <a class="prg-btn" routerLink="/programme/projets">{{ 'libelle.programme.projets.retour-liste' | texte }}</a>
      @if (detail(); as det) {
        <div class="prg-actions">
          @if (det.project.status !== 'en_cours') {
            <button type="button" class="prg-btn" (click)="changerStatutProjet(det.project, 'en_cours')">
              {{ 'libelle.programme.gouv.demarrer-projet' | texte }}
            </button>
          }
          @if (det.project.status !== 'termine') {
            <button type="button" class="prg-btn prg-btn-ok" (click)="changerStatutProjet(det.project, 'termine')">
              {{ 'libelle.programme.gouv.terminer-projet' | texte }}
            </button>
          }
          <button type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreationTache()">
            {{ 'libelle.programme.projets.tache-creer' | texte }}
          </button>
        </div>
      }
    </div>

    @if (detail(); as det) {
      <section class="prg-phase" data-cockpit-phase="state">
        <p class="prg-phase-tag">{{ 'libelle.programme.phase.etat' | texte }}</p>
        <section class="prg-panel prg-panel-accent">
          <div class="prg-panel-head">
            <div>
              <span class="prg-code">{{ det.project.code }}</span>
              <h2 class="prg-panel-title">{{ det.project.title }}</h2>
              <p class="prg-muted">
                {{ det.stream?.code ?? '' }} · {{ det.project.ownerRole }} · {{ det.project.promptRef }}
              </p>
            </div>
            <div class="prg-actions">
              <rjs-suite-badge [label]="det.project.priority" [tone]="det.project.priority === 'P0' ? 'accent' : 'info'" />
              <rjs-suite-badge [label]="det.project.status" [tone]="toneStatut(det.project.status)" />
              @if (det.cheminCritique; as cc) {
                <rjs-suite-badge [label]="cc.santeProjet" [tone]="cc.santeProjet === 'critique' ? 'danger' : cc.santeProjet === 'vigilance' ? 'warn' : 'ok'" />
              }
            </div>
          </div>

          <rjs-suite-gauge
            [label]="'libelle.programme.projets.avancement-pondere' | texte"
            [value]="det.cheminCritique?.avancementPonderePct ?? 0"
            [formattedValue]="(det.cheminCritique?.avancementPonderePct ?? 0) | pct"
            [tone]="(det.cheminCritique?.avancementPonderePct ?? 0) >= 100 ? 'ok' : 'info'"
          />

          <rjs-suite-kpi-strip [items]="kpis()" />

          @if (det.project.dependsOn.length) {
            <div class="prg-actions">
              <span class="prg-field-label">{{ 'libelle.programme.projets.dependances' | texte }} :</span>
              @for (dep of det.project.dependsOn; track dep) {
                <rjs-suite-badge [label]="dep" tone="neutral" />
              }
            </div>
          }
        </section>
      </section>

      <section class="prg-phase" data-cockpit-phase="act">
        <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

        <div class="prg-tabs" role="tablist">
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'taches'" (click)="onglet.set('taches')">
            {{ 'libelle.programme.projets.onglet.taches' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'livrables'" (click)="onglet.set('livrables')">
            {{ 'libelle.programme.projets.onglet.livrables' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'risques'" (click)="onglet.set('risques')">
            {{ 'libelle.programme.projets.onglet.risques' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'decisions'" (click)="onglet.set('decisions')">
            {{ 'libelle.programme.projets.onglet.decisions' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'budget'" (click)="ouvrirBudget()">
            {{ 'libelle.programme.projets.onglet.budget' | texte }}
          </button>
        </div>

        @if (onglet() === 'taches') {
          <section class="prg-panel">
            <div class="prg-table-wrap">
              <table class="prg-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.programme.col.code' | texte }}</th>
                    <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                    <th>{{ 'libelle.programme.projets.poids' | texte }}</th>
                    <th>{{ 'libelle.programme.projets.echeance-cible' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                    <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of det.tasks; track t.id) {
                    <tr>
                      <td><span class="prg-code">{{ t.code }}</span></td>
                      <td>
                        <strong>{{ t.title }}</strong>
                        <div class="prg-actions">
                          @if (t.isMilestone) {
                            <rjs-suite-badge [label]="'libelle.programme.projets.badge-jalon' | texte" tone="accent" />
                          }
                          @if (t.owner) {
                            <span class="prg-muted">{{ t.owner }}</span>
                          }
                        </div>
                      </td>
                      <td>{{ t.weight }}</td>
                      <td>{{ t.dueDate ?? '—' }}</td>
                      <td><rjs-suite-badge [label]="t.status" [tone]="toneTache(t.status)" /></td>
                      <td>
                        <div class="prg-actions">
                          @if (t.status === 'a_faire' || t.status === 'bloque') {
                            <button type="button" class="prg-btn" (click)="transitionnerTache(t, 'en_cours')">
                              {{ 'libelle.programme.projets.tache-demarrer' | texte }}
                            </button>
                          }
                          @if (t.status !== 'termine' && t.status !== 'annule') {
                            <button type="button" class="prg-btn prg-btn-ok" (click)="transitionnerTache(t, 'termine')">
                              {{ 'libelle.programme.projets.tache-terminer' | texte }}
                            </button>
                          }
                          @if (t.status !== 'bloque' && t.status !== 'termine' && t.status !== 'annule') {
                            <button type="button" class="prg-btn prg-btn-warn" (click)="transitionnerTache(t, 'bloque')">
                              {{ 'libelle.programme.projets.tache-bloquer' | texte }}
                            </button>
                          }
                          @if (t.status !== 'termine' && t.status !== 'annule') {
                            <button type="button" class="prg-btn prg-btn-danger" (click)="annulerTache(t)">
                              {{ 'libelle.programme.projets.tache-annuler' | texte }}
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        @if (onglet() === 'livrables') {
          <section class="prg-panel">
            @for (d of det.deliverables; track d.id) {
              <div class="prg-check-row">
                <div>
                  <span class="prg-code">{{ d.code }}</span>
                  <strong>{{ d.title }}</strong>
                  <div class="prg-muted">{{ d.pdfPath || d.sourcePath }}</div>
                </div>
                <div class="prg-actions">
                  <rjs-suite-badge [label]="d.maturityStage" tone="info" />
                  <rjs-suite-badge
                    [label]="'libelle.programme.porte.ratio' | texte: { ok: d.score?.criteresValides ?? 0, total: d.score?.criteresTotal ?? 8 }"
                    [tone]="d.score?.pretPromotion ? 'ok' : 'neutral'"
                  />
                </div>
              </div>
            } @empty {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            }
          </section>
        }

        @if (onglet() === 'risques') {
          <section class="prg-panel">
            <header class="prg-panel-head">
              <h3 class="prg-panel-title">{{ 'libelle.programme.projets.onglet.risques' | texte }}</h3>
              <button type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreationRisque()">
                {{ 'libelle.programme.risques.creer' | texte }}
              </button>
            </header>
            @for (r of det.risks; track r.id) {
              <div class="prg-check-row">
                <div>
                  <span class="prg-code">{{ r.code }}</span>
                  <strong>{{ r.title }}</strong>
                  @if (r.mitigationPlan) {
                    <div class="prg-muted">{{ r.mitigationPlan }}</div>
                  }
                </div>
                <div class="prg-actions">
                  <rjs-suite-badge [label]="r.probability + '×' + r.impact" [tone]="toneRisque(r)" />
                  <rjs-suite-badge [label]="r.status" [tone]="r.status === 'clos' ? 'ok' : 'warn'" />
                  @if (r.status !== 'clos') {
                    <button type="button" class="prg-btn prg-btn-ok" (click)="cloreRisque(r)">
                      {{ 'libelle.programme.risques.clore' | texte }}
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            }
          </section>
        }

        @if (onglet() === 'decisions') {
          <section class="prg-panel">
            @for (dec of det.decisions; track dec.id) {
              <div class="prg-check-row">
                <div>
                  <span class="prg-code">{{ dec.code }}</span>
                  <strong>{{ dec.title }}</strong>
                  <div class="prg-muted">{{ dec.proposal }}</div>
                </div>
                <rjs-suite-badge [label]="dec.decisionStatus" [tone]="dec.decisionStatus === 'valide' ? 'ok' : 'warn'" />
              </div>
            } @empty {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            }
          </section>
        }
        @if (onglet() === 'budget') {
          <section class="prg-panel prg-panel-accent">
            @if (budget(); as b) {
              @if (b.hasEnvelope && b.figures) {
                <dl class="prg-dl">
                  <div>
                    <dt>{{ 'libelle.programme.budget.plafond' | texte }}</dt>
                    <dd>{{ b.figures.ceilingCents | cents }}</dd>
                  </div>
                  <div>
                    <dt>{{ 'libelle.calendrier.taches.engage' | texte }}</dt>
                    <dd>{{ b.figures.engagedCents | cents }}</dd>
                  </div>
                  <div>
                    <dt>{{ 'libelle.quotidien.apercu.disponible' | texte }}</dt>
                    <dd>{{ b.figures.availableCents | cents }}</dd>
                  </div>
                  <div>
                    <dt>{{ 'libelle.programme.budget.statut' | texte }}</dt>
                    <dd><rjs-suite-badge [label]="b.figures.statusLabel" tone="ok" /></dd>
                  </div>
                </dl>
              } @else {
                <p class="prg-muted">{{ 'libelle.programme.budget.aucune' | texte }}</p>
                <div class="prg-grid-2">
                  <div class="prg-field">
                    <label class="prg-field-label" for="env-amount">{{ 'libelle.programme.budget.montant' | texte }}</label>
                    <input
                      id="env-amount"
                      type="number"
                      min="1"
                      class="prg-input"
                      [value]="envAmount()"
                      (input)="envAmount.set(Number(inputValue($event)) || 0)"
                    />
                  </div>
                  <div class="prg-field">
                    <label class="prg-field-label" for="env-source">{{ 'libelle.programme.budget.source' | texte }}</label>
                    <select id="env-source" class="prg-select" [value]="envSource()" (change)="envSource.set(inputValue($event) === 'patrimoine' ? 'patrimoine' : 'cycle')">
                      <option value="cycle">{{ 'libelle.programme.budget.source-cycle' | texte }}</option>
                      <option value="patrimoine">{{ 'libelle.bpm.posting-impact.axe-patrimoine' | texte }}</option>
                    </select>
                  </div>
                </div>
                <div class="prg-actions">
                  <button
                    type="button"
                    class="prg-btn prg-btn-primary"
                    [disabled]="envAmount() <= 0 || store.actionEnCours()"
                    (click)="creerEnveloppe(det.project.id)"
                  >
                    {{ 'libelle.programme.budget.creer' | texte }}
                  </button>
                </div>
              }
            }
          </section>
        }
      </section>
    }

    <!-- Tiroir création Tâche/Jalon ou Risque sur ce projet -->
    <rjs-suite-drawer
      [open]="drawerMode() !== null"
      [title]="(drawerMode() === 'risque' ? 'libelle.programme.risques.creer' : 'libelle.programme.projets.tache-creer') | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="drawerMode.set(null)"
    >
      <div class="prg-form">
        <div class="prg-field">
          <label class="prg-field-label" for="pd-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
          <input id="pd-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
        </div>
        @if (drawerMode() === 'tache') {
          <div class="prg-grid-2">
            <div class="prg-field">
              <label class="prg-field-label" for="pd-owner">{{ 'libelle.programme.projets.responsable' | texte }}</label>
              <input id="pd-owner" class="prg-input" [value]="formOwner()" (input)="formOwner.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="pd-weight">{{ 'libelle.programme.projets.poids' | texte }}</label>
              <input id="pd-weight" type="number" min="1" max="20" class="prg-input" [value]="formWeight()" (input)="formWeight.set(Number(inputValue($event)) || 1)" />
            </div>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="pd-due">{{ 'libelle.programme.projets.echeance-cible' | texte }}</label>
            <input id="pd-due" type="date" class="prg-input" [value]="formDue()" (input)="formDue.set(inputValue($event))" />
          </div>
          <label class="prg-actions" for="pd-mile">
            <input id="pd-mile" type="checkbox" [checked]="formMilestone()" (change)="formMilestone.set(!formMilestone())" />
            <span>{{ 'libelle.programme.projets.badge-jalon' | texte }}</span>
          </label>
        } @else {
          <div class="prg-grid-2">
            <div class="prg-field">
              <label class="prg-field-label" for="pd-prob">{{ 'libelle.programme.risques.probabilite' | texte }}</label>
              <input id="pd-prob" type="number" min="1" max="5" class="prg-input" [value]="formProb()" (input)="formProb.set(Number(inputValue($event)) || 3)" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="pd-imp">{{ 'libelle.programme.risques.impact' | texte }}</label>
              <input id="pd-imp" type="number" min="1" max="5" class="prg-input" [value]="formImpact()" (input)="formImpact.set(Number(inputValue($event)) || 3)" />
            </div>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="pd-mit">{{ 'libelle.programme.risques.mitigation' | texte }}</label>
            <textarea id="pd-mit" class="prg-textarea" [value]="formMitigation()" (input)="formMitigation.set(inputValue($event))"></textarea>
          </div>
        }
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!formTitre().trim()" (click)="enregistrer()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="drawerMode.set(null)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeProjetDetailPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly destroyRef = inject(DestroyRef);
  private idOuvert: string | null = null;
  protected readonly inputValue = inputValue;
  protected readonly Number = Number;
  private readonly route = inject(ActivatedRoute);

  protected readonly detail = signal<ProjectDetailData | null>(null);
  protected readonly budget = signal<ProjectBudgetData | null>(null);
  protected readonly envAmount = signal(1500);
  protected readonly envSource = signal<'cycle' | 'patrimoine'>('cycle');
  protected readonly onglet = signal<OngletFiche>('taches');
  protected readonly drawerMode = signal<'tache' | 'risque' | null>(null);

  protected readonly formTitre = signal('');
  protected readonly formOwner = signal('');
  protected readonly formDue = signal('');
  protected readonly formWeight = signal(1);
  protected readonly formMilestone = signal(false);
  protected readonly formProb = signal(3);
  protected readonly formImpact = signal(3);
  protected readonly formMitigation = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const cc = this.detail()?.cheminCritique;
    if (!cc) return [];
    return [
      { id: 'taches', label: texteDuSite('libelle.programme.projets.onglet.taches'), value: `${cc.tachesTerminees}/${cc.tachesTotal}`, tone: 'info' },
      { id: 'jalons', label: texteDuSite('libelle.programme.projets.badge-jalon'), value: cc.jalonsTotal, tone: cc.jalonsEnRetard > 0 ? 'danger' : 'ok' },
      { id: 'livrables', label: texteDuSite('libelle.programme.projets.onglet.livrables'), value: cc.livrablesTotal, tone: 'accent' },
      { id: 'risques', label: texteDuSite('libelle.programme.projets.onglet.risques'), value: cc.risquesOuverts, tone: cc.risqueScoreMax >= 15 ? 'danger' : 'ok' },
    ];
  });

  ngOnInit(): void {
    // La recherche globale peut ouvrir un autre projet sans quitter la page.
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.idOuvert = p.get('id');
      this.detail.set(null);
      this.budget.set(null);
      this.drawerMode.set(null);
      this.onglet.set('taches');
      if (this.idOuvert) void this.recharger(this.idOuvert);
    });
  }

  protected async recharger(id: string): Promise<void> {
    const det = await this.store.lireDetailProjet(id);
    if (det && id === this.idOuvert) this.detail.set(det);
  }

  protected async ouvrirBudget(): Promise<void> {
    this.onglet.set('budget');
    const id = this.detail()?.project.id;
    if (!id) return;
    const projetLu = id;
    const data = await this.store.lireBudgetProjet(id);
    if (data && this.detail()?.project.id === projetLu) this.budget.set(data);
  }

  protected async creerEnveloppe(projectId: string): Promise<void> {
    const projetLu = projectId;
    const data = await this.store.creerEnveloppeProjet(projectId, {
      amount: this.envAmount(),
      fundingSource: this.envSource(),
    });
    if (data && this.detail()?.project.id === projetLu) this.budget.set(data);
  }

  protected toneStatut(st: string): SuiteTone {
    if (st === 'termine') return 'ok';
    if (st === 'en_cours') return 'info';
    if (st === 'bloque') return 'danger';
    return 'neutral';
  }

  protected toneTache(st: ProjectTaskRow['status']): SuiteTone {
    if (st === 'termine') return 'ok';
    if (st === 'en_cours') return 'info';
    if (st === 'bloque') return 'danger';
    return 'neutral';
  }

  protected toneRisque(r: RiskRow): SuiteTone {
    const niveau = niveauRisque(r.probability, r.impact);
    return niveau === 'high' ? 'danger' : niveau === 'med' ? 'warn' : 'info';
  }

  protected async changerStatutProjet(p: ProjectRow, status: ProjectRow['status']): Promise<void> {
    const ok = await this.store.modifierProjet(p.id, p.revision, { status });
    if (ok) await this.recharger(p.id);
  }

  protected async transitionnerTache(t: ProjectTaskRow, status: ProjectTaskRow['status']): Promise<void> {
    const ok = await this.store.transitionnerTacheProjet(t.id, t.revision, status);
    if (ok) await this.recharger(t.projectId);
  }

  protected async annulerTache(t: ProjectTaskRow): Promise<void> {
    const ok = await this.store.supprimerTacheProjet(t.id, t.revision);
    if (ok) await this.recharger(t.projectId);
  }

  protected async cloreRisque(r: RiskRow): Promise<void> {
    const det = this.detail();
    const ok = await this.store.cloreRisque(r.id, r.revision);
    if (ok && det) await this.recharger(det.project.id);
  }

  protected ouvrirCreationTache(): void {
    this.formTitre.set('');
    this.formOwner.set('');
    this.formDue.set('');
    this.formWeight.set(1);
    this.formMilestone.set(false);
    this.drawerMode.set('tache');
  }

  protected ouvrirCreationRisque(): void {
    this.formTitre.set('');
    this.formProb.set(3);
    this.formImpact.set(3);
    this.formMitigation.set('');
    this.drawerMode.set('risque');
  }

  protected async enregistrer(): Promise<void> {
    const det = this.detail();
    if (!det) return;
    if (this.drawerMode() === 'tache') {
      const created = await this.store.creerTacheProjet({
        projectId: det.project.id,
        title: this.formTitre().trim(),
        owner: this.formOwner().trim(),
        dueDate: this.formDue() || null,
        weight: this.formWeight(),
        isMilestone: this.formMilestone(),
        priority: 'P1',
      });
      if (created) {
        this.drawerMode.set(null);
        await this.recharger(det.project.id);
      }
    } else if (this.drawerMode() === 'risque') {
      const created = await this.store.creerRisque({
        programId: det.project.programId,
        projectId: det.project.id,
        title: this.formTitre().trim(),
        category: 'technique',
        probability: this.formProb(),
        impact: this.formImpact(),
        mitigationPlan: this.formMitigation().trim(),
      });
      if (created) {
        this.drawerMode.set(null);
        await this.recharger(det.project.id);
      }
    }
  }
}
