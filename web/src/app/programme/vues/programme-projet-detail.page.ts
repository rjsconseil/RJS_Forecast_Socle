import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PercentPipe, cents, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteMomentPipe,
  suiteMoment,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  type SuiteFact,
  type SuiteKpi,
  type SuiteOption,
  type SuiteTabItem,
} from '../../suite-cadre';
import { nomProjet, PROGRAMME_ETATS } from '../programme.etats';
import { niveauRisque } from '../tampon/niveau-risque';
import { ProgrammeStore } from '../tampon/programme.store';
import type { ProjectBudgetData, ProjectDetailData, ProjectTaskRow, RiskRow } from '../tampon/programme.types';

type OngletFiche = 'taches' | 'livrables' | 'risques' | 'decisions' | 'budget';

/** Outil « Projets », la fiche d'un projet : où il en est, puis ses tâches, livrables, risques, décisions et son enveloppe. */
@Component({
  selector: 'programme-projet-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    PercentPipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteDrawerComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteGaugeComponent,
    SuiteKpiStripComponent,
    SuiteMomentPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteTabsComponent,
  ],
  template: `
    <div class="astra-page">
      @if (detail(); as det) {
        <rjs-suite-phase step="etat">
          <rjs-suite-panel [title]="nomProjet(det.project)" accent>
            <ng-container panelActions>
              <rjs-suite-state [of]="etats.priorite" [value]="det.project.priority" />
              <rjs-suite-state [of]="etats.projet" [value]="det.project.status" />
              @if (det.cheminCritique; as chemin) {
                <rjs-suite-state [of]="etats.sante" [value]="chemin.santeProjet" />
              }
            </ng-container>
            <rjs-suite-facts [items]="reperes()" />
            <rjs-suite-gauge
              [label]="'libelle.programme.projets.avancement-pondere' | texte"
              [value]="det.cheminCritique?.avancementPonderePct ?? 0"
              [formattedValue]="(det.cheminCritique?.avancementPonderePct ?? 0) | pct"
              [tone]="(det.cheminCritique?.avancementPonderePct ?? 0) >= 100 ? 'ok' : 'info'"
            />
            <rjs-suite-kpi-strip [items]="kpis()" />
          </rjs-suite-panel>
        </rjs-suite-phase>

        <rjs-suite-phase step="agir">
          <ng-container phaseActions>
            <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreationTache()">
              {{ 'libelle.programme.projets.tache-creer' | texte }}
            </button>
          </ng-container>

          <rjs-suite-tabs [tabs]="onglets" [active]="onglet()" (activeChange)="ouvrirOnglet($event)" />

          @if (onglet() === 'taches') {
            <rjs-suite-panel>
              <div class="suite-table-wrap">
                <table class="suite-table">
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
                        <td><span class="suite-code">{{ t.code }}</span></td>
                        <td>
                          <strong>{{ t.title }}</strong>
                          <div class="suite-actions">
                            @if (t.isMilestone) {
                              <rjs-suite-badge [label]="'libelle.programme.projets.badge-jalon' | texte" tone="accent" />
                            }
                            @if (t.owner) {
                              <span class="suite-muted">{{ t.owner }}</span>
                            }
                          </div>
                        </td>
                        <td>{{ t.weight }}</td>
                        <td>{{ t.dueDate | suiteMoment }}</td>
                        <td><rjs-suite-state [of]="etats.tache" [value]="t.status" /></td>
                        <td>
                          <div class="suite-actions">
                            @if (t.status === 'todo' || t.status === 'blocked') {
                              <button type="button" class="suite-btn" (click)="transitionnerTache(t, 'doing')">
                                {{ 'libelle.programme.projets.tache-demarrer' | texte }}
                              </button>
                            }
                            @if (t.status !== 'done') {
                              <button type="button" class="suite-btn suite-btn-ok" (click)="transitionnerTache(t, 'done')">
                                {{ 'libelle.programme.projets.tache-terminer' | texte }}
                              </button>
                            }
                            @if (t.status !== 'blocked' && t.status !== 'done') {
                              <button type="button" class="suite-btn suite-btn-warn" (click)="transitionnerTache(t, 'blocked')">
                                {{ 'libelle.programme.projets.tache-prioriser' | texte }}
                              </button>
                            }
                            @if (t.status !== 'done') {
                              <button type="button" class="suite-btn suite-btn-danger" (click)="retirerTache(t)">
                                {{ 'libelle.programme.projets.tache-retirer' | texte }}
                              </button>
                            }
                          </div>
                        </td>
                      </tr>
                    } @empty {
                      <tr><td colspan="6" class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </rjs-suite-panel>
          }

          @if (onglet() === 'livrables') {
            <rjs-suite-panel>
              @for (d of det.deliverables; track d.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ d.code }}</span>
                    <strong>{{ d.title }}</strong>
                    <div class="suite-muted">{{ d.pdfPath || d.sourcePath }}</div>
                  </div>
                  <div class="suite-actions">
                    <rjs-suite-state [of]="etats.maturite" [value]="d.maturityStage" />
                    <rjs-suite-badge
                      [label]="'libelle.programme.porte.ratio' | texte: { ok: d.score?.criteresValides ?? 0, total: d.score?.criteresTotal ?? 8 }"
                      [tone]="d.score?.pretPromotion ? 'ok' : 'neutral'"
                    />
                  </div>
                </div>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>
          }

          @if (onglet() === 'risques') {
            <rjs-suite-panel [title]="'libelle.programme.projets.onglet.risques' | texte">
              <button panelActions type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreationRisque()">
                {{ 'libelle.programme.risques.creer' | texte }}
              </button>
              @for (r of det.risks; track r.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ r.code }}</span>
                    <strong>{{ r.title }}</strong>
                    @if (r.mitigationPlan) {
                      <div class="suite-muted">{{ r.mitigationPlan }}</div>
                    }
                  </div>
                  <div class="suite-actions">
                    <rjs-suite-state [of]="etats.niveauRisque" [value]="niveau(r)" [label]="r.probability + '×' + r.impact" />
                    <rjs-suite-state [of]="etats.risque" [value]="r.status" />
                    @if (r.status !== 'clos') {
                      <button type="button" class="suite-btn suite-btn-ok" (click)="cloreRisque(r)">
                        {{ 'libelle.programme.risques.clore' | texte }}
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>
          }

          @if (onglet() === 'decisions') {
            <rjs-suite-panel>
              @for (dec of det.decisions; track dec.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ dec.code }}</span>
                    <strong>{{ dec.title }}</strong>
                    <div class="suite-muted">{{ dec.proposal }}</div>
                  </div>
                  <rjs-suite-state [of]="etats.decision" [value]="dec.decisionStatus" />
                </div>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>
          }
          @if (onglet() === 'budget' && budget()) {
            <rjs-suite-panel accent>
              <rjs-suite-state panelActions [of]="etats.budget" [value]="det.budget?.state ?? 'unallocated'" />
              @if (enveloppe(); as chiffres) {
                <rjs-suite-facts [items]="chiffres" />
              } @else {
                <p class="suite-muted">{{ 'libelle.programme.budget.aucune' | texte }}</p>
                <div class="suite-grid-2">
                  <rjs-suite-field name="env-amount" kind="number" min="1" [label]="'libelle.programme.budget.montant' | texte" [(value)]="envAmount" />
                  <rjs-suite-field name="env-source" [label]="'libelle.programme.budget.source' | texte" [options]="sources" [(value)]="envSource" />
                </div>
                <div class="suite-actions">
                  <button
                    type="button"
                    class="suite-btn suite-btn-primary"
                    [disabled]="envAmount() <= 0 || store.actionEnCours()"
                      (click)="creerEnveloppe(det.project.id)"
                  >
                    {{ 'libelle.programme.budget.creer' | texte }}
                  </button>
                </div>
              }
            </rjs-suite-panel>
          }
        </rjs-suite-phase>
      }

      <rjs-suite-drawer
        [open]="drawerMode() !== null"
        [title]="(drawerMode() === 'risque' ? 'libelle.programme.risques.creer' : 'libelle.programme.projets.tache-creer') | texte"
        [error]="store.erreur()"
        (closed)="drawerMode.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="pd-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
          @if (drawerMode() === 'tache') {
            <div class="suite-grid-2">
              <rjs-suite-field name="pd-owner" [label]="'libelle.programme.projets.responsable' | texte" [(value)]="formOwner" />
              <rjs-suite-field name="pd-weight" kind="number" min="1" max="20" [label]="'libelle.programme.projets.poids' | texte" [(value)]="formWeight" />
            </div>
            <rjs-suite-field name="pd-due" kind="date" [label]="'libelle.programme.projets.echeance-cible' | texte" [(value)]="formDue" />
            <rjs-suite-check [label]="'libelle.programme.projets.badge-jalon' | texte" [(checked)]="formMilestone" />
          } @else {
            <div class="suite-grid-2">
              <rjs-suite-field name="pd-prob" kind="number" min="1" max="5" [label]="'libelle.programme.risques.probabilite' | texte" [(value)]="formProb" />
              <rjs-suite-field name="pd-imp" kind="number" min="1" max="5" [label]="'libelle.programme.risques.impact' | texte" [(value)]="formImpact" />
            </div>
            <rjs-suite-field name="pd-mit" kind="longtext" [label]="'libelle.programme.risques.mitigation' | texte" [(value)]="formMitigation" />
          }
        </div>
        <rjs-suite-submit drawerActions [disabled]="!formTitre().trim()" (save)="enregistrer()" (cancelled)="drawerMode.set(null)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ProgrammeProjetDetailPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly destroyRef = inject(DestroyRef);
  private idOuvert: string | null = null;
  private readonly route = inject(ActivatedRoute);

  protected readonly etats = PROGRAMME_ETATS;

  protected readonly detail = signal<ProjectDetailData | null>(null);
  protected readonly budget = signal<ProjectBudgetData | null>(null);
  protected readonly envAmount = signal(1500);
  protected readonly envSource = signal<'cycle' | 'patrimoine'>('cycle');
  protected readonly sources: readonly SuiteOption<'cycle' | 'patrimoine'>[] = [
    { value: 'cycle', key: 'libelle.programme.budget.source-cycle' },
    { value: 'patrimoine', key: 'libelle.bpm.posting-impact.axe-patrimoine' },
  ];
  protected readonly nomProjet = nomProjet;
  protected readonly onglets: readonly SuiteTabItem<OngletFiche>[] = [
    { id: 'taches', key: 'libelle.programme.projets.onglet.taches' },
    { id: 'livrables', key: 'libelle.programme.projets.onglet.livrables' },
    { id: 'risques', key: 'libelle.programme.projets.onglet.risques' },
    { id: 'decisions', key: 'libelle.programme.projets.onglet.decisions' },
    { id: 'budget', key: 'libelle.programme.projets.onglet.budget' },
  ];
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

  /** Ce qui situe le projet dans son programme. */
  protected readonly reperes = computed<SuiteFact[]>(() => {
    const det = this.detail();
    if (!det) return [];
    return [
      { label: texteDuSite('libelle.programme.champ.vague'), value: det.stream ? `${det.stream.code} · ${det.stream.title}` : null },
      { label: texteDuSite('libelle.programme.projets.responsable'), value: det.project.ownerRole || null },
      { label: texteDuSite('libelle.programme.projets.periode'), value: [det.project.startDate, det.project.dueDate].filter(Boolean).map((d) => suiteMoment(d)).join(' → ') || null },
      { label: texteDuSite('libelle.programme.champ.prompt-ref'), value: det.project.promptRef || null },
      { label: texteDuSite('libelle.programme.projets.dependances'), value: det.project.dependsOn.join(', ') || null },
    ];
  });

  /** L'enveloppe ouverte sur le moteur de Financement ; null tant que le projet n'en a pas. */
  protected readonly enveloppe = computed<SuiteFact[] | null>(() => {
    const figures = this.budget()?.hasEnvelope ? this.budget()?.figures : null;
    if (!figures) return null;
    return [
      { label: texteDuSite('libelle.programme.budget.plafond'), value: cents(figures.ceilingCents) },
      { label: texteDuSite('libelle.projets.reglements.col-regle'), value: cents(figures.paidCents), hint: percentText(this.detail()?.budget?.consommePct) },
      { label: texteDuSite('libelle.calendrier.taches.engage'), value: cents(figures.engagedCents) },
      { label: texteDuSite('libelle.quotidien.apercu.disponible'), value: cents(figures.availableCents) },
      { label: texteDuSite('libelle.projets.reglements.col-reste'), value: cents(figures.remainingCents), tone: figures.remainingCents < 0 ? 'danger' : undefined },
      { label: texteDuSite('libelle.programme.cockpit.a-accorder'), value: cents(this.detail()?.budget?.pendingCents) },
      { label: texteDuSite('libelle.programme.budget.statut'), value: figures.statusLabel },
    ];
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const cc = this.detail()?.cheminCritique;
    const argent = this.detail()?.budget;
    if (!cc) return [];
    return [
      { id: 'taches', label: texteDuSite('libelle.programme.projets.onglet.taches'), value: `${cc.tachesTerminees}/${cc.tachesTotal}`, tone: 'info' },
      { id: 'jalons', label: texteDuSite('libelle.programme.projets.badge-jalon'), value: cc.jalonsTotal, tone: cc.jalonsEnRetard > 0 ? 'danger' : 'ok' },
      { id: 'livrables', label: texteDuSite('libelle.programme.projets.onglet.livrables'), value: cc.livrablesTotal, tone: 'accent' },
      { id: 'risques', label: texteDuSite('libelle.programme.projets.onglet.risques'), value: cc.risquesOuverts, tone: cc.risqueScoreMax >= 15 ? 'danger' : 'ok' },
      {
        id: 'budget',
        label: texteDuSite('libelle.projets.reglements.col-regle'),
        value: argent?.projetsDotes ? cents(argent.paidCents, 'carte') : '—',
        hint: argent?.projetsDotes
          ? `${texteDuSite('libelle.famille.projet.enveloppe')} ${cents(argent.ceilingCents, 'carte')}`
          : texteDuSite('libelle.programme.etat.budget.aucun'),
        tone: PROGRAMME_ETATS.budget[argent?.state ?? 'unallocated'].tone,
      },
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

  protected async ouvrirOnglet(onglet: OngletFiche): Promise<void> {
    this.onglet.set(onglet);
    const id = this.detail()?.project.id;
    if (onglet !== 'budget' || !id) return;
    const data = await this.store.lireBudgetProjet(id);
    if (data && this.detail()?.project.id === id) this.budget.set(data);
  }

  protected async creerEnveloppe(projectId: string): Promise<void> {
    const data = await this.store.creerEnveloppeProjet(projectId, {
      amount: this.envAmount(),
      fundingSource: this.envSource(),
    });
    if (data && this.detail()?.project.id === projectId) this.budget.set(data);
  }

  protected niveau(r: RiskRow): ReturnType<typeof niveauRisque> {
    return niveauRisque(r.probability, r.impact);
  }

  protected async transitionnerTache(t: ProjectTaskRow, status: ProjectTaskRow['status']): Promise<void> {
    const ok = await this.store.transitionnerTacheProjet(t.id, t.revision, status);
    if (ok && this.idOuvert) await this.recharger(this.idOuvert);
  }

  protected async retirerTache(t: ProjectTaskRow): Promise<void> {
    const ok = await this.store.supprimerTacheProjet(t.id, t.revision);
    if (ok && this.idOuvert) await this.recharger(this.idOuvert);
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
        priority: 'medium',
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
