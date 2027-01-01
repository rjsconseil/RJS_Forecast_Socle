import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FigureLabels } from '../../core/figure-labels';
import { PercentPipe, cents, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  suiteRate,
  type SuiteFact,
  type SuiteKpi,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { AttentionRow } from '../tampon/programme.types';

/** Outil « Cockpit » : où en sont le programme et son argent, ce qui attend le responsable, et la santé du moteur. */
@Component({
  selector: 'programme-cockpit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteDrawerComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMomentPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
  ],
  template: `
    <div class="astra-page">
      @if (store.cockpit(); as c) {
        <rjs-suite-phase step="etat">
          <rjs-suite-kpi-strip [items]="kpis()" />

          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.programme.cockpit.feuille-route' | texte" accent>
              <a panelActions class="suite-btn" [routerLink]="'programme-projets' | suiteLink">{{ 'libelle.programme.nav.projets' | texte }}</a>

              @if (c.feuilleRoute.length === 0) {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              } @else {
                @for (vague of c.feuilleRoute; track vague.id) {
                  <div class="suite-row">
                    <div>
                      <span class="suite-code">{{ vague.code }}</span>
                      <strong>{{ vague.title }}</strong>
                      <div class="suite-muted">
                        {{ 'libelle.programme.vague.compte' | texte: { termines: vague.projetsTermines, total: vague.projetsTotal, livrables: vague.livrablesTotal } }}
                      </div>
                    </div>
                    <rjs-suite-state [of]="etats.vague" [value]="vague.status" [label]="vague.avancementPct | pct" />
                  </div>
                  <div class="suite-progress" aria-hidden="true">
                    <span [style.width.%]="vague.avancementPct"></span>
                  </div>
                }
              }
            </rjs-suite-panel>

            <div class="pile">
              <rjs-suite-panel [title]="'libelle.programme.cockpit.argent' | texte">
                <rjs-suite-state panelActions [of]="etats.budget" [value]="c.budget?.state ?? 'unallocated'" />
                <rjs-suite-facts [items]="argent()" />
              </rjs-suite-panel>

              <rjs-suite-panel [title]="'libelle.programme.cockpit.tickets-recents' | texte">
                <a panelActions class="suite-btn" [routerLink]="'programme-tickets' | suiteLink">{{ 'libelle.programme.nav.tickets' | texte }}</a>
                @if (c.derniersTickets.length === 0) {
                  <p class="suite-muted">{{ 'libelle.programme.cockpit.aucun-ticket' | texte }}</p>
                } @else {
                  @for (t of c.derniersTickets; track t.id) {
                    <div class="suite-row">
                      <div>
                        <span class="suite-code">{{ t.code }}</span>
                        <strong>{{ t.title }}</strong>
                        <div class="suite-muted">{{ t.component }}</div>
                      </div>
                      <div class="suite-actions">
                        <rjs-suite-state [of]="etats.gravite" [value]="t.severity" />
                        <rjs-suite-state [of]="etats.ticket" [value]="t.status" />
                      </div>
                    </div>
                  }
                }
              </rjs-suite-panel>
            </div>
          </div>
        </rjs-suite-phase>

        <rjs-suite-phase step="agir">
          <button phaseActions type="button" class="suite-btn" (click)="ouvrirCreationProgramme()">
            {{ 'libelle.programme.cockpit.creer-programme' | texte }}
          </button>

          <rjs-suite-panel [title]="'libelle.programme.cockpit.a-traiter' | texte" accent>
            @if (c.attention?.length) {
              <span panelActions class="suite-muted">
                {{ 'libelle.programme.cockpit.a-traiter-compte' | texte: { affiches: c.attention!.length, total: c.attention![0].total } }}
              </span>
            }
            @if (c.prochaineEtape; as etape) {
              <a class="suite-row suite-row-click" [routerLink]="'programme-projets' | suiteLink: etape.projectId!">
                <div>
                  <span class="suite-code">{{ etape.code }}</span>
                  <strong>{{ etape.title }}</strong>
                  <div class="suite-muted">{{ etape.projectTitle }} · {{ etape.dueDate | suiteMoment }}</div>
                </div>
                <rjs-suite-state [of]="etats.attention" value="etape" />
              </a>
            }
            @for (a of c.attention; track a.id) {
              <a class="suite-row suite-row-click" [routerLink]="surProjet(a) ? ('programme-projets' | suiteLink: a.projectId!) : ('programme-gouvernance' | suiteLink)">
                <div>
                  <span class="suite-code">{{ a.code }}</span>
                  <strong>{{ a.title }}</strong>
                  <div class="suite-muted">{{ precision(a) }}</div>
                </div>
                <rjs-suite-state [of]="etats.attention" [value]="a.nature" />
              </a>
            } @empty {
              <p class="suite-muted">{{ 'libelle.programme.cockpit.rien-a-traiter' | texte }}</p>
            }
          </rjs-suite-panel>

          <div class="suite-grid-2">
            <rjs-suite-panel [title]="'libelle.programme.cockpit.chemin-critique' | texte" accent>
              @for (cc of projetsPrioritaires(); track cc.id) {
                <a class="suite-row suite-row-click" [routerLink]="'programme-projets' | suiteLink: cc.id">
                  <div>
                    <span class="suite-code">{{ cc.code }}</span>
                    <strong>{{ cc.title }}</strong>
                    <div class="suite-muted">{{ cc.tachesTerminees }}/{{ cc.tachesTotal }} · {{ cc.avancementPonderePct | pct }}</div>
                  </div>
                  <rjs-suite-state [of]="etats.sante" [value]="cc.santeProjet" />
                </a>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>

            <rjs-suite-panel [title]="'libelle.programme.cockpit.sante-moteurs' | texte">
              <a panelActions class="suite-btn" [routerLink]="'programme-exploitation' | suiteLink">{{ 'libelle.programme.nav.exploitation' | texte }}</a>
              <rjs-suite-facts [items]="sante()" />
              @if (c.derniereNuit; as nuit) {
                <div class="suite-row">
                  <div>
                    <strong>{{ 'libelle.programme.sante.derniere-nuit' | texte }}</strong>
                    <div class="suite-muted">{{ nuit.le | suiteMoment }}</div>
                  </div>
                  <rjs-suite-state [of]="etats.nuit" [value]="nuit.etat" />
                </div>
              }
            </rjs-suite-panel>
          </div>
        </rjs-suite-phase>
      }

      <rjs-suite-drawer
        [open]="creationProgrammeOuverte()"
        [title]="'libelle.programme.cockpit.creer-programme' | texte"
        [error]="store.erreur()"
        (closed)="creationProgrammeOuverte.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="new-prg-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="newPrgCode" />
          <rjs-suite-field name="new-prg-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="newPrgTitre" />
          <rjs-suite-field name="new-prg-vision" kind="longtext" [label]="'libelle.programme.cockpit.vision' | texte" [(value)]="newPrgVision" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="!newPrgCode().trim() || !newPrgTitre().trim()"
          (save)="creerProgramme()"
          (cancelled)="creationProgrammeOuverte.set(false)"
        />
      </rjs-suite-drawer>
    </div>
  `,
  styles: `.pile { display: grid; align-content: start; gap: var(--a-gap); min-width: 0; }`,
})
export class ProgrammeCockpitPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly noms = inject(FigureLabels);
  protected readonly etats = PROGRAMME_ETATS;

  protected readonly creationProgrammeOuverte = signal(false);
  protected readonly newPrgCode = signal('');
  protected readonly newPrgTitre = signal('');
  protected readonly newPrgVision = signal('');

  protected readonly projetsPrioritaires = computed(() => {
    const all = this.store.cockpit()?.cheminCritique ?? this.store.cheminCritique();
    return [...all]
      .filter((c) => c.status !== 'done')
      .sort((a, b) => {
        const score = (s: string) => (s === 'critique' ? 0 : s === 'vigilance' ? 1 : 2);
        return score(a.santeProjet) - score(b.santeProjet);
      })
      .slice(0, 6);
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const c = this.store.cockpit();
    if (!c) return [];
    const syn = c.syntheseProgramme;
    const exp = c.statsExploitation;
    const rsk = c.risquesMatrice;
    return [
      this.chiffreDuCycle('bpm.soldeAttendu'),
      this.chiffreDuCycle('bpm.patrimoineDisponible'),
      {
        id: 'projets',
        label: texteDuSite('libelle.programme.kpi.projets-avancement'),
        value: percentText(syn?.avancementProgrammePct ?? 0),
        hint: texteDuSite('libelle.programme.kpi.projets-hint', {
          termines: syn?.projetsTermines ?? 0,
          total: syn?.projetsTotal ?? 0,
        }),
        tone: 'info',
        tool: 'programme-projets',
      },
      {
        id: 'tickets',
        label: texteDuSite('libelle.programme.kpi.tickets-ouverts'),
        value: exp.ticketsOuverts,
        hint: texteDuSite('libelle.programme.kpi.p1-hint', { nombre: exp.ticketsP1Ouverts }),
        tone: exp.ticketsP1Ouverts > 0 ? 'danger' : exp.ticketsOuverts > 0 ? 'warn' : 'ok',
        tool: 'programme-tickets',
      },
      {
        id: 'risques',
        label: texteDuSite('libelle.programme.kpi.risques-critiques'),
        value: rsk?.risquesCritiques ?? 0,
        hint: texteDuSite('libelle.programme.kpi.risques-hint', {
          ouverts: rsk?.risquesOuverts ?? 0,
          taux: percentText(rsk?.tauxMitigationPct ?? 100),
        }),
        tone: (rsk?.risquesCritiques ?? 0) > 0 ? 'danger' : 'ok',
        tool: 'programme-gouvernance',
      },
      {
        id: 'livrables',
        label: texteDuSite('libelle.programme.kpi.livrables'),
        value: syn?.livrablesTotal ?? 0,
        hint: texteDuSite('libelle.programme.kpi.prets-hint', { prets: syn?.livrablesPretsPromotion ?? 0 }),
        tone: 'info',
        tool: 'programme-gouvernance',
      },
    ];
  });

  /** Un chiffre du cycle, nommé et calculé par le moteur. */
  private chiffreDuCycle(cle: 'bpm.soldeAttendu' | 'bpm.patrimoineDisponible'): SuiteKpi {
    const lu = this.store.cycle();
    const cycle = lu?.context.budgets.length ? lu : null;
    const montant = cycle?.figures[cle]?.valueCents ?? null;
    return {
      id: cle,
      label: this.noms.of(cle),
      value: montant === null ? '—' : cents(montant, 'carte'),
      hint: cycle ? (cycle.figures[cle]?.unavailableReason ?? cycle.context.period.label) : texteDuSite('libelle.programme.cockpit.cycle-absent'),
      tone: montant === null ? 'neutral' : montant < 0 ? 'danger' : 'ok',
    };
  }

  protected readonly argent = computed<SuiteFact[]>(() => {
    const c = this.store.cockpit();
    const b = c?.budget;
    const montant = (v: number | null | undefined) => (b?.projetsDotes ? cents(v) : null);
    return [
      {
        label: texteDuSite('libelle.famille.projet.enveloppe'),
        value: montant(b?.ceilingCents),
        hint: texteDuSite('libelle.programme.cockpit.argent-hint', { dotes: b?.projetsDotes ?? 0, total: c?.syntheseProgramme?.projetsTotal ?? 0 }),
      },
      { label: texteDuSite('libelle.projets.reglements.col-regle'), value: montant(b?.paidCents), hint: b?.projetsDotes ? percentText(b.consommePct) : undefined },
      { label: texteDuSite('libelle.calendrier.taches.engage'), value: montant(b?.engagedCents) },
      { label: texteDuSite('libelle.projets.reglements.col-reste'), value: montant(b?.remainingCents), tone: (b?.remainingCents ?? 0) < 0 ? 'danger' : undefined },
      { label: texteDuSite('libelle.programme.cockpit.a-accorder'), value: montant(b?.pendingCents), tone: (b?.pendingCents ?? 0) > 0 ? 'warn' : undefined },
    ];
  });

  protected readonly sante = computed<SuiteFact[]>(() => {
    const c = this.store.cockpit();
    if (!c) return [];
    return [
      { label: texteDuSite('libelle.programme.sante.rss'), value: texteDuSite('libelle.programme.unite.mo', { valeur: c.processus.rssMb }) },
      { label: texteDuSite('libelle.programme.sante.heap'), value: texteDuSite('libelle.programme.unite.mo', { valeur: c.processus.heapUsedMb }) },
      { label: texteDuSite('libelle.programme.sante.uptime'), value: texteDuSite('libelle.programme.unite.secondes', { valeur: c.processus.uptimeSeconds }) },
      { label: texteDuSite('libelle.programme.sante.node'), value: c.processus.nodeVersion },
      { label: texteDuSite('libelle.programme.kpi.mco-taux'), ...suiteRate(c.statsExploitation.mcoTauxReussitePct, c.statsExploitation.mcoRunsTotal, 90) },
      { label: texteDuSite('libelle.programme.kpi.outils'), value: `${c.statsExploitation.outilsOperationnels}/${c.statsExploitation.outilsTotal}` },
      { label: texteDuSite('libelle.programme.kpi.kb-publies'), value: c.statsExploitation.kbPublies },
      { label: texteDuSite('libelle.programme.kpi.disponibilite'), ...suiteRate(c.statsExploitation.disponibilitePct, c.statsExploitation.sondesTotal, 99) },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerCycle();
  }

  /** Budgets, accords et tâches se règlent dans la fiche du projet ; risques, décisions et livrables, dans Gouvernance. */
  protected surProjet(a: AttentionRow): boolean {
    return a.projectId !== null && ['budget', 'accord', 'jalon', 'tache'].includes(a.nature);
  }

  protected precision(a: AttentionRow): string {
    return [
      a.projectTitle === a.title ? null : a.projectTitle,
      a.joursRetard === null ? null : texteDuSite('libelle.programme.cockpit.retard', { jours: a.joursRetard }),
      a.amountCents === null ? null : cents(a.amountCents),
      a.score === null ? null : texteDuSite('libelle.programme.cockpit.score', { score: a.score }),
    ].filter(Boolean).join(' · ');
  }

  protected ouvrirCreationProgramme(): void {
    this.newPrgCode.set('');
    this.newPrgTitre.set('');
    this.newPrgVision.set('');
    this.creationProgrammeOuverte.set(true);
  }

  protected async creerProgramme(): Promise<void> {
    const ok = await this.store.creerProgramme({
      code: this.newPrgCode().trim(),
      title: this.newPrgTitre().trim(),
      vision: this.newPrgVision().trim(),
    });
    if (ok) this.creationProgrammeOuverte.set(false);
  }
}
