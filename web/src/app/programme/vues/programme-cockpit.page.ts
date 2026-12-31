import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import { SuiteBadgeComponent, SuiteDrawerComponent, SuiteKpiStripComponent, type SuiteKpi, type SuiteTone } from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';

/** Vue 2.0 (V2) : Cockpit exécutif unifié au format *Mon projet de vie* (`01 · État des lieux` / `02 · Agir`). */
@Component({
  selector: 'programme-cockpit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, PercentPipe, SuiteKpiStripComponent, SuiteBadgeComponent, SuiteDrawerComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    @if (store.cockpit(); as c) {
      <section class="prg-phase" data-cockpit-phase="state">
        <div class="prg-panel-head">
          <p class="prg-phase-tag">{{ 'libelle.programme.phase.etat' | texte }}</p>
          <div class="prg-actions">
            @if (c.programmes.length > 0) {
              <label class="prg-actions" for="prg-selector">
                <span class="prg-field-label">{{ 'libelle.programme.cockpit.programme-actif' | texte }}</span>
                <select
                  id="prg-selector"
                  class="prg-select"
                  [value]="store.programId() ?? ''"
                  (change)="changerProgramme(inputValue($event))"
                >
                  @for (p of c.programmes; track p.id) {
                    <option [value]="p.id" [selected]="p.id === (store.programId() ?? '')">{{ p.code }} — {{ p.title }}</option>
                  }
                </select>
              </label>
            }
            <button type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreationProgramme()">
              {{ 'libelle.programme.cockpit.creer-programme' | texte }}
            </button>
          </div>
        </div>

        <rjs-suite-kpi-strip [items]="kpis()" (selectKpi)="onKpiClick($event)" />
      </section>

      <section class="prg-phase" data-cockpit-phase="act">
        <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

        <div class="prg-grid-2">
          <section class="prg-panel prg-panel-accent" aria-labelledby="prg-feuille-route-h">
            <header class="prg-panel-head">
              <h2 id="prg-feuille-route-h" class="prg-panel-title">{{ 'libelle.programme.cockpit.feuille-route' | texte }}</h2>
              <a class="prg-btn" routerLink="/programme/projets">{{ 'libelle.programme.nav.projets' | texte }}</a>
            </header>

            @if (c.feuilleRoute.length === 0) {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            } @else {
              @for (vague of c.feuilleRoute; track vague.id) {
                <div class="prg-check-row">
                  <div>
                    <span class="prg-code">{{ vague.code }}</span>
                    <strong>{{ vague.title }}</strong>
                    <div class="prg-muted">
                      {{ 'libelle.programme.vague.compte' | texte: { termines: vague.projetsTermines, total: vague.projetsTotal, livrables: vague.livrablesTotal } }}
                    </div>
                  </div>
                  <rjs-suite-badge [label]="vague.avancementPct | pct" [tone]="toneVague(vague.status)" />
                </div>
                <div class="prg-progress-bar" aria-hidden="true">
                  <div class="prg-progress-fill" [style.width.%]="vague.avancementPct"></div>
                </div>
              }
            }
          </section>

          <section class="prg-panel prg-panel-accent" aria-labelledby="prg-cc-h">
            <header class="prg-panel-head">
              <h2 id="prg-cc-h" class="prg-panel-title">{{ 'libelle.programme.cockpit.chemin-critique' | texte }}</h2>
              <a class="prg-btn" routerLink="/programme/projets">{{ 'libelle.programme.projets.ouvrir-fiche' | texte }}</a>
            </header>

            @for (cc of projetsPrioritaires(); track cc.id) {
              <a class="prg-check-row prg-row-click" [routerLink]="['/programme/projets', cc.id]">
                <div>
                  <span class="prg-code">{{ cc.code }}</span>
                  <strong>{{ cc.title }}</strong>
                  <div class="prg-muted">{{ cc.tachesTerminees }}/{{ cc.tachesTotal }} · {{ cc.avancementPonderePct | pct }}</div>
                </div>
                <rjs-suite-badge [label]="cc.santeProjet" [tone]="cc.santeProjet === 'critique' ? 'danger' : cc.santeProjet === 'vigilance' ? 'warn' : 'ok'" />
              </a>
            } @empty {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            }
          </section>
        </div>

        <div class="prg-grid-2">
          <section class="prg-panel" aria-labelledby="prg-sante-h">
            <header class="prg-panel-head">
              <h2 id="prg-sante-h" class="prg-panel-title">{{ 'libelle.programme.cockpit.sante-moteurs' | texte }}</h2>
              <a class="prg-btn" routerLink="/programme/exploitation">{{ 'libelle.programme.nav.exploitation' | texte }}</a>
            </header>
            <dl class="prg-dl">
              <div>
                <dt>{{ 'libelle.programme.sante.rss' | texte }}</dt>
                <dd>{{ 'libelle.programme.unite.mo' | texte: { valeur: c.processus.rssMb } }}</dd>
              </div>
              <div>
                <dt>{{ 'libelle.programme.sante.heap' | texte }}</dt>
                <dd>{{ 'libelle.programme.unite.mo' | texte: { valeur: c.processus.heapUsedMb } }}</dd>
              </div>
              <div>
                <dt>{{ 'libelle.programme.sante.uptime' | texte }}</dt>
                <dd>{{ 'libelle.programme.unite.secondes' | texte: { valeur: c.processus.uptimeSeconds } }}</dd>
              </div>
              <div>
                <dt>{{ 'libelle.programme.sante.node' | texte }}</dt>
                <dd>{{ c.processus.nodeVersion }}</dd>
              </div>
              <div>
                <dt>{{ 'libelle.programme.kpi.mco-taux' | texte }}</dt>
                <dd>{{ c.statsExploitation.mcoTauxReussitePct | pct }}</dd>
              </div>
              <div>
                <dt>{{ 'libelle.programme.kpi.disponibilite' | texte }}</dt>
                <dd>{{ c.statsExploitation.disponibilitePct | pct }}</dd>
              </div>
            </dl>
            @if (c.derniereNuit; as nuit) {
              <div class="prg-check-row">
                <div>
                  <strong>{{ 'libelle.programme.sante.derniere-nuit' | texte }}</strong>
                  <div class="prg-muted">{{ nuit.le ?? '—' }}</div>
                </div>
                <rjs-suite-badge [label]="nuit.etat" [tone]="nuit.etat === 'ok' ? 'ok' : 'warn'" />
              </div>
            }
          </section>

          <section class="prg-panel" aria-labelledby="prg-tickets-recents-h">
            <header class="prg-panel-head">
              <h2 id="prg-tickets-recents-h" class="prg-panel-title">{{ 'libelle.programme.cockpit.tickets-recents' | texte }}</h2>
              <a class="prg-btn" routerLink="/programme/tickets">{{ 'libelle.programme.nav.tickets' | texte }}</a>
            </header>
            @if (c.derniersTickets.length === 0) {
              <p class="prg-muted">{{ 'libelle.programme.cockpit.aucun-ticket' | texte }}</p>
            } @else {
              @for (t of c.derniersTickets; track t.id) {
                <div class="prg-check-row">
                  <div>
                    <span class="prg-code">{{ t.code }}</span>
                    <strong>{{ t.title }}</strong>
                    <div class="prg-muted">{{ t.component }}</div>
                  </div>
                  <div class="prg-actions">
                    <rjs-suite-badge [label]="t.severity" [tone]="t.severity === 'P1' ? 'danger' : 'warn'" />
                    <rjs-suite-badge [label]="t.status" [tone]="t.status === 'resolu' || t.status === 'clos' ? 'ok' : 'info'" />
                  </div>
                </div>
              }
            }
          </section>
        </div>

        <section class="prg-panel" aria-labelledby="prg-decisions-h">
          <header class="prg-panel-head">
            <h2 id="prg-decisions-h" class="prg-panel-title">{{ 'libelle.programme.cockpit.decisions-attente' | texte }}</h2>
            <a class="prg-btn" routerLink="/programme/gouvernance">{{ 'libelle.programme.gouv.onglet.arbitrages' | texte }}</a>
          </header>
          @if (c.decisionsEnAttente.length === 0) {
            <p class="prg-muted">{{ 'libelle.programme.cockpit.aucune-decision' | texte }}</p>
          } @else {
            @for (d of c.decisionsEnAttente; track d.id) {
              <div class="prg-check-row">
                <div>
                  <span class="prg-code">{{ d.code }}</span>
                  <strong>{{ d.title }}</strong>
                  <div class="prg-muted">{{ d.proposal }}</div>
                </div>
                <rjs-suite-badge [label]="d.decisionStatus" tone="warn" />
              </div>
            }
          }
        </section>
      </section>
    }

    <!-- Tiroir 2.0.1 : Créer un nouveau programme piloté -->
    <rjs-suite-drawer
      [open]="creationProgrammeOuverte()"
      [title]="'libelle.programme.cockpit.creer-programme' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationProgrammeOuverte.set(false)"
    >
      <div class="prg-form">
        <div class="prg-field">
          <label class="prg-field-label" for="new-prg-code">{{ 'libelle.programme.champ.code' | texte }}</label>
          <input id="new-prg-code" class="prg-input" [value]="newPrgCode()" (input)="newPrgCode.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="new-prg-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
          <input id="new-prg-title" class="prg-input" [value]="newPrgTitre()" (input)="newPrgTitre.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="new-prg-vision">{{ 'libelle.programme.cockpit.vision' | texte }}</label>
          <textarea id="new-prg-vision" class="prg-textarea" [value]="newPrgVision()" (input)="newPrgVision.set(inputValue($event))"></textarea>
        </div>
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!newPrgCode().trim() || !newPrgTitre().trim()" (click)="creerProgramme()">
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="creationProgrammeOuverte.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeCockpitPage {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  private readonly router = inject(Router);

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
        value: `${syn?.avancementProgrammePct ?? 0} %`,
        hint: texteDuSite('libelle.programme.kpi.projets-hint', {
          termines: syn?.projetsTermines ?? 0,
          total: syn?.projetsTotal ?? 0,
        }),
        tone: 'info',
        clickable: true,
      },
      {
        id: 'tickets',
        label: texteDuSite('libelle.programme.kpi.tickets-ouverts'),
        value: exp.ticketsOuverts,
        hint: texteDuSite('libelle.programme.kpi.p1-hint', { p1: exp.ticketsP1Ouverts }),
        tone: exp.ticketsP1Ouverts > 0 ? 'danger' : exp.ticketsOuverts > 0 ? 'warn' : 'ok',
        clickable: true,
      },
      {
        id: 'risques',
        label: texteDuSite('libelle.programme.kpi.risques-critiques'),
        value: rsk?.risquesCritiques ?? 0,
        hint: texteDuSite('libelle.programme.kpi.risques-hint', {
          ouverts: rsk?.risquesOuverts ?? 0,
          taux: rsk?.tauxMitigationPct ?? 100,
        }),
        tone: (rsk?.risquesCritiques ?? 0) > 0 ? 'danger' : 'ok',
        clickable: true,
      },
      {
        id: 'livrables',
        label: texteDuSite('libelle.programme.kpi.livrables'),
        value: syn?.livrablesTotal ?? 0,
        hint: texteDuSite('libelle.programme.kpi.prets-hint', { prets: syn?.livrablesPretsPromotion ?? 0 }),
        tone: 'info',
        clickable: true,
      },
      {
        id: 'kb',
        label: texteDuSite('libelle.programme.kpi.kb-publies'),
        value: exp.kbPublies,
        hint: texteDuSite('libelle.programme.kpi.capitalisation-hint', { taux: exp.tauxCapitalisationKbPct }),
        tone: 'ok',
        clickable: true,
      },
      {
        id: 'outils',
        label: texteDuSite('libelle.programme.kpi.outils'),
        value: `${exp.outilsOperationnels}/${exp.outilsTotal}`,
        tone: 'accent',
        clickable: true,
      },
    ];
  });

  protected toneVague(status: string): SuiteTone {
    if (status === 'termine') return 'ok';
    if (status === 'en_cours') return 'info';
    return 'neutral';
  }

  protected onKpiClick(kpi: SuiteKpi): void {
    const routes: Record<string, string> = {
      projets: '/programme/projets',
      livrables: '/programme/gouvernance',
      risques: '/programme/gouvernance',
      tickets: '/programme/tickets',
      kb: '/programme/connaissance',
      outils: '/programme/portail',
    };
    const target = routes[kpi.id];
    if (target) void this.router.navigateByUrl(target);
  }

  protected changerProgramme(id: string): void {
    if (id) void this.store.selectionnerProgramme(id);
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
