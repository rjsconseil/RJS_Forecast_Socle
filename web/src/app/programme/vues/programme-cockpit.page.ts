import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe, percentText } from '../../core/format';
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

/** Outil « Cockpit » : où en est le programme, ce qui presse, et la santé du moteur qui le porte. */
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
                    <rjs-suite-state [of]="etats.projet" [value]="vague.status" [label]="vague.avancementPct | pct" />
                  </div>
                  <div class="suite-progress" aria-hidden="true">
                    <span [style.width.%]="vague.avancementPct"></span>
                  </div>
                }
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

        <rjs-suite-phase step="agir">
          <button phaseActions type="button" class="suite-btn" (click)="ouvrirCreationProgramme()">
            {{ 'libelle.programme.cockpit.creer-programme' | texte }}
          </button>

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

            <rjs-suite-panel [title]="'libelle.programme.cockpit.tickets-recents' | texte">
              <a panelActions class="suite-btn" [routerLink]="'ticketing-file' | suiteLink">{{ 'libelle.programme.nav.tickets' | texte }}</a>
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

          <rjs-suite-panel [title]="'libelle.programme.cockpit.decisions-attente' | texte">
            <a panelActions class="suite-btn" [routerLink]="'programme-gouvernance' | suiteLink">{{ 'libelle.programme.gouv.onglet.arbitrages' | texte }}</a>
            @if (c.decisionsEnAttente.length === 0) {
              <p class="suite-muted">{{ 'libelle.programme.cockpit.aucune-decision' | texte }}</p>
            } @else {
              @for (d of c.decisionsEnAttente; track d.id) {
                <div class="suite-row">
                  <div>
                    <span class="suite-code">{{ d.code }}</span>
                    <strong>{{ d.title }}</strong>
                    <div class="suite-muted">{{ d.proposal }}</div>
                  </div>
                  <rjs-suite-state [of]="etats.decision" [value]="d.decisionStatus" />
                </div>
              }
            }
          </rjs-suite-panel>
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
})
export class ProgrammeCockpitPage {
  protected readonly store = inject(ProgrammeStore);
  protected readonly etats = PROGRAMME_ETATS;

  protected readonly creationProgrammeOuverte = signal(false);
  protected readonly newPrgCode = signal('');
  protected readonly newPrgTitre = signal('');
  protected readonly newPrgVision = signal('');

  protected readonly projetsPrioritaires = computed(() => {
    const all = this.store.cockpit()?.cheminCritique ?? this.store.cheminCritique();
    return [...all]
      .filter((c) => c.status !== 'termine')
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
        tool: 'ticketing-file',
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
      {
        id: 'kb',
        label: texteDuSite('libelle.programme.kpi.kb-publies'),
        value: exp.kbPublies,
        hint: texteDuSite('libelle.programme.kpi.capitalisation-hint', { taux: percentText(exp.tauxCapitalisationKbPct) }),
        tone: 'ok',
        tool: 'connaissance-articles',
      },
      {
        id: 'outils',
        label: texteDuSite('libelle.programme.kpi.outils'),
        value: `${exp.outilsOperationnels}/${exp.outilsTotal}`,
        tone: 'accent',
        tool: 'programme-portail',
      },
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
      { label: texteDuSite('libelle.programme.kpi.disponibilite'), ...suiteRate(c.statsExploitation.disponibilitePct, c.statsExploitation.sondesTotal, 99) },
    ];
  });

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
