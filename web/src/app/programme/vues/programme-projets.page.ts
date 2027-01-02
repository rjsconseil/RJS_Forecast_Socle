import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, cents, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteGanttViewComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteLinks,
  SuiteMomentPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteKpi,
  type SuiteTabItem,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { CriticalPathRow, ProjectRow, WaveRow } from '../tampon/programme.types';

type ModeVueProjets = 'liste' | 'kanban' | 'frise' | 'gantt';

/** Les quatre colonnes du noyau, chacune avec les états de projet qu'elle réunit ; le premier la nomme. */
const COLONNES: readonly (readonly ProjectRow['status'][])[] = [
  ['planned', 'onHold'],
  ['paused', 'toResume'],
  ['active', 'toFinish'],
  ['done'],
];

/** Outil « Projets » : le portefeuille en liste, en colonnes, par vague ou dans le temps. Chaque projet a sa fiche. */
@Component({
  selector: 'programme-projets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    CentsPipe,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteGanttViewComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMomentPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirCreationProjet()">
            {{ 'libelle.programme.gouv.creer-projet' | texte }}
          </button>
          <button type="button" class="suite-btn" (click)="ouvrirCreationVague()">
            {{ 'libelle.programme.gouv.creer-vague' | texte }}
          </button>
        </ng-container>

        <rjs-suite-tabs [tabs]="modesVue" [active]="modeVue()" (activeChange)="ouvrirOnglet($event)" />

        <!-- Le calendrier montre toutes les tâches : la recherche et les filtres ne servent qu’aux trois autres vues. -->
        @if (modeVue() !== 'gantt') {
          <rjs-suite-toolbar [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte" [(search)]="recherche">
            <rjs-suite-filter toolbarFilters [label]="'libelle.programme.champ.vague' | texte" [options]="choixVagues()" [(value)]="filtreVague" />
            <rjs-suite-filter toolbarFilters [label]="'libelle.programme.col.statut' | texte" [options]="statutsProjet" [(value)]="filtreStatut" />
          </rjs-suite-toolbar>
        }

        @if (modeVue() === 'liste') {
          <rjs-suite-panel accent>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.commun.projet' | texte }}</th>
                    <th>{{ 'libelle.programme.col.avancement' | texte }}</th>
                    <th class="suite-num">{{ 'libelle.famille.projet.enveloppe' | texte }}</th>
                    <th class="suite-num">{{ 'libelle.projets.reglements.col-regle' | texte }}</th>
                    <th class="suite-num">{{ 'libelle.calendrier.taches.engage' | texte }}</th>
                    <th>{{ 'libelle.site.mini-calendar.fin' | texte }}</th>
                    <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of projetsFiltres(); track p.id) {
                    @let cc = cheminDe(p.id);
                    <tr (suiteOpen)="ouvrirFiche(p.id)">
                      <td>
                        <a class="suite-code" [routerLink]="'programme-projets' | suiteLink: p.id">{{ p.code || ('libelle.programme.projets.ouvrir-fiche' | texte) }}</a>
                        <div><strong>{{ p.title }}</strong></div>
                        <div class="suite-actions">
                          <rjs-suite-state [of]="etats.priorite" [value]="p.priority" />
                          @if (p.budget && (p.budget.state === 'at-risk' || p.budget.state === 'deficit')) {
                            <rjs-suite-state [of]="etats.budget" [value]="p.budget.state" />
                          }
                          <span class="suite-muted">{{ situation(p) }}</span>
                        </div>
                      </td>
                      <td>{{ (cc?.avancementPonderePct ?? 0) | pct }}</td>
                      @if (p.budget && p.budget.projetsDotes) {
                        <td class="suite-num">{{ p.budget.ceilingCents | cents }}</td>
                        <td class="suite-num">{{ p.budget.paidCents | cents }}</td>
                        <td class="suite-num">{{ p.budget.engagedCents | cents }}</td>
                      } @else {
                        <td colspan="3" class="suite-num suite-muted">{{ 'libelle.programme.etat.budget.aucun' | texte }}</td>
                      }
                      <td>{{ p.dueDate | suiteMoment }}</td>
                      <td>
                        <div class="suite-actions">
                          <rjs-suite-state [of]="etats.projet" [value]="p.status" />
                          <rjs-suite-state [of]="etats.sante" [value]="cc?.santeProjet ?? 'sain'" />
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                  }
                </tbody>
                @if (store.budgetTotal(); as total) {
                  <tfoot>
                    <tr>
                      <th scope="row">{{ 'libelle.programme.projets.total' | texte }}</th>
                      <td>{{ (store.cockpit()?.syntheseProgramme?.avancementProgrammePct ?? 0) | pct }}</td>
                      @if (total.projetsDotes) {
                        <td class="suite-num">{{ total.ceilingCents | cents }}</td>
                        <td class="suite-num">{{ total.paidCents | cents }}</td>
                        <td class="suite-num">{{ total.engagedCents | cents }}</td>
                      } @else {
                        <td colspan="3" class="suite-num"></td>
                      }
                      <td>{{ total.dueDate | suiteMoment }}</td>
                      <td><rjs-suite-state [of]="etats.budget" [value]="total.state" /></td>
                    </tr>
                  </tfoot>
                }
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (modeVue() === 'kanban') {
          <div class="kanban">
            @for (col of kanbanColonnes(); track col.statut) {
              <section class="kanban-col">
                <header class="kanban-head">
                  <span>{{ col.statut | suiteState: etats.projet }}</span>
                  <rjs-suite-state [of]="etats.projet" [value]="col.statut" [label]="'' + col.items.length" />
                </header>
                @for (p of col.items; track p.id) {
                  @let cc = cheminDe(p.id);
                  <article class="suite-card" (suiteOpen)="ouvrirFiche(p.id)">
                    <div class="suite-panel-head">
                      <span class="suite-code">{{ p.code }}</span>
                      <rjs-suite-state [of]="etats.priorite" [value]="p.priority" />
                    </div>
                    <strong>{{ p.title }}</strong>
                    <div class="suite-muted">{{ situation(p) }}</div>
                    <div class="suite-progress" aria-hidden="true">
                      <span [style.width.%]="cc?.avancementPonderePct ?? 0"></span>
                    </div>
                    @if (p.status !== col.statut) {
                      <rjs-suite-state [of]="etats.projet" [value]="p.status" />
                    }
                  </article>
                } @empty {
                  <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
                }
              </section>
            }
          </div>
        }

        @if (modeVue() === 'frise') {
          @for (groupe of friseVagues(); track groupe.id) {
            <rjs-suite-panel [title]="groupe.titre" accent>
              @if (groupe.vague; as vague) {
                <rjs-suite-state panelActions [of]="etats.vague" [value]="vague.status" [label]="vague.avancementPct | pct" />
              }
              @for (p of groupe.projets; track p.id) {
                @let cc = cheminDe(p.id);
                <div class="frise-row">
                  <div>
                    <a class="suite-code" [routerLink]="'programme-projets' | suiteLink: p.id">{{ p.code || ('libelle.programme.projets.ouvrir-fiche' | texte) }}</a>
                    <div><strong>{{ p.title }}</strong></div>
                    @if (p.dependsOn.length) {
                      <div class="suite-muted">{{ 'libelle.programme.projets.dependances' | texte }} : {{ p.dependsOn.join(', ') }}</div>
                    }
                  </div>
                  <div class="suite-progress" aria-hidden="true">
                    <span [style.width.%]="cc?.avancementPonderePct ?? 0"></span>
                  </div>
                  <div class="suite-actions">
                    <span>{{ (cc?.avancementPonderePct ?? 0) | pct }}</span>
                    <rjs-suite-state [of]="etats.sante" [value]="cc?.santeProjet ?? 'sain'" />
                  </div>
                </div>
              } @empty {
                <p class="suite-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </rjs-suite-panel>
          }
        }

        @if (modeVue() === 'gantt') {
          <rjs-suite-panel accent>
            <rjs-suite-gantt-view
              [items]="store.gantt()?.items ?? []"
              [states]="etats.tache"
              [title]="'libelle.programme.gantt.titre' | texte"
              [cycleAlertText]="'libelle.programme.gantt.alerte-cycle' | texte"
              [criticalLabel]="cheminCritique()"
              [emptyText]="'libelle.programme.gantt.vide' | texte"
              (selectProject)="ouvrirFiche($event)"
            />
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="drawerMode() !== null"
        [title]="(drawerMode() === 'vague' ? 'libelle.programme.gouv.creer-vague' : 'libelle.programme.gouv.creer-projet') | texte"
        [error]="store.erreur()"
        (closed)="drawerMode.set(null)"
      >
        <div class="suite-form">
          @if (drawerMode() === 'projet') {
            <rjs-suite-field name="p-wave" [label]="'libelle.programme.champ.vague' | texte" [options]="choixVagues()" [(value)]="formStreamId" />
            <rjs-suite-field name="p-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="p-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="p-prio" [label]="'libelle.programme.col.severite' | texte" [options]="prioritesProjet" [(value)]="formPrio" />
          } @else {
            <rjs-suite-field name="w-code" [label]="'libelle.programme.champ.code' | texte" [(value)]="formCode" />
            <rjs-suite-field name="w-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
            <rjs-suite-field name="w-nat" [label]="'libelle.programme.champ.nature' | texte" [options]="naturesVague" [(value)]="formNature" />
          }
        </div>
        <rjs-suite-submit drawerActions [disabled]="!formTitre().trim()" (save)="enregistrerCreation()" (cancelled)="drawerMode.set(null)" />
      </rjs-suite-drawer>
    </div>
  `,
  styles: `
    .suite-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    tfoot th, tfoot td { border-top: var(--trait-1) solid var(--bpm-line); font-weight: var(--fw-semibold); }
    .kanban { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items: start; gap: var(--a-gap); }
    .kanban-col {
      display: flex; flex-direction: column; gap: var(--ecart-10); padding: var(--ecart-10);
      border: var(--trait-1) solid var(--bpm-line); border-radius: var(--a-radius-sm); background: var(--bpm-soft);
    }
    .kanban-head {
      display: flex; align-items: center; justify-content: space-between; padding-bottom: var(--ecart-6);
      border-bottom: var(--trait-1) solid var(--bpm-line); font-size: var(--fs-sm); font-weight: var(--fw-semibold);
    }
    .frise-row {
      display: grid; grid-template-columns: minmax(180px, 260px) minmax(0, 1fr) auto; align-items: center; gap: var(--ecart-12);
      padding: var(--ecart-8) 0; border-bottom: var(--trait-1) solid var(--bpm-line);
    }
    .frise-row:last-child { border-bottom: 0; }
    @media (max-width: 760px) { .frise-row { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class ProgrammeProjetsPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly liens = inject(SuiteLinks);

  protected readonly etats = PROGRAMME_ETATS;
  protected readonly statutsProjet = suiteStateOptions(PROGRAMME_ETATS.projet);
  protected readonly prioritesProjet = suiteStateOptions(PROGRAMME_ETATS.priorite);
  protected readonly naturesVague = suiteStateOptions(PROGRAMME_ETATS.natureVague);

  protected readonly modesVue: readonly SuiteTabItem<ModeVueProjets>[] = [
    { id: 'liste', key: 'libelle.programme.projets.vue.liste' },
    { id: 'kanban', key: 'libelle.programme.projets.vue.kanban' },
    { id: 'frise', key: 'libelle.programme.projets.vue.frise' },
    { id: 'gantt', key: 'libelle.programme.projets.vue.gantt' },
  ];
  protected readonly modeVue = signal<ModeVueProjets>('liste');
  protected readonly recherche = signal('');
  protected readonly filtreVague = signal('');
  protected readonly filtreStatut = signal<ProjectRow['status'] | ''>('');
  protected readonly drawerMode = signal<'projet' | 'vague' | null>(null);

  protected readonly formStreamId = signal('');
  protected readonly formCode = signal('');
  protected readonly formTitre = signal('');
  protected readonly formPrio = signal<ProjectRow['priority']>('medium');
  protected readonly formNature = signal<keyof typeof PROGRAMME_ETATS.natureVague>('app_n3');

  protected readonly vagues = computed(() => this.store.cockpit()?.feuilleRoute ?? []);
  protected readonly choixVagues = computed(() => this.vagues().map((vague) => ({ value: vague.id, label: this.nomVague(vague) })));

  protected readonly cheminMap = computed(() => {
    const m = new Map<string, CriticalPathRow>();
    for (const c of this.store.cheminCritique()) m.set(c.id, c);
    return m;
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const syn = this.store.cockpit()?.syntheseProgramme;
    const budget = this.store.budgetTotal();
    const rsk = this.store.cockpit()?.risquesMatrice ?? this.store.risquesMatrice()?.synthese;
    return [
      {
        id: 'avancement',
        label: texteDuSite('libelle.programme.kpi.projets-avancement'),
        value: percentText(syn?.avancementProgrammePct ?? 0),
        hint: texteDuSite('libelle.programme.kpi.projets-hint', {
          termines: syn?.projetsTermines ?? 0,
          total: syn?.projetsTotal ?? 0,
        }),
        tone: 'info',
      },
      {
        id: 'budget',
        label: texteDuSite('libelle.projets.reglements.col-regle'),
        value: budget?.projetsDotes ? cents(budget.paidCents, 'carte') : '—',
        hint: budget?.projetsDotes
          ? `${texteDuSite('libelle.famille.projet.enveloppe')} ${cents(budget.ceilingCents, 'carte')}`
          : texteDuSite('libelle.programme.etat.budget.aucun'),
        tone: PROGRAMME_ETATS.budget[budget?.state ?? 'unallocated'].tone,
      },
      {
        id: 'vagues',
        label: texteDuSite('libelle.programme.kpi.vagues'),
        value: syn?.vaguesTotal ?? 0,
        tone: 'accent',
      },
      {
        id: 'livrables',
        label: texteDuSite('libelle.programme.kpi.livrables'),
        value: syn?.livrablesTotal ?? 0,
        hint: texteDuSite('libelle.programme.kpi.prets-hint', { prets: syn?.livrablesPretsPromotion ?? 0 }),
        tone: 'ok',
        tool: 'programme-gouvernance',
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
    ];
  });

  protected readonly projetsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const w = this.filtreVague();
    const st = this.filtreStatut();
    return this.store.projets().filter(
      (p) => (!w || p.streamId === w)
        && (!st || p.status === st)
        && (!q || `${p.code} ${p.title} ${p.ownerRole} ${p.status}`.toLowerCase().includes(q)),
    );
  });

  protected readonly kanbanColonnes = computed(() => {
    const list = this.projetsFiltres();
    return COLONNES.map((statuts) => ({ statut: statuts[0], items: list.filter((p) => statuts.includes(p.status)) }));
  });

  protected readonly friseVagues = computed(() => {
    const list = this.projetsFiltres();
    const groupes: { id: string; titre: string; vague: WaveRow | null; projets: ProjectRow[] }[] = this.vagues().map((vague) => ({
      id: vague.id, titre: this.nomVague(vague), vague, projets: list.filter((p) => p.streamId === vague.id),
    }));
    const sansVague = list.filter((p) => !p.streamId);
    if (sansVague.length) groupes.push({ id: '', titre: texteDuSite('libelle.programme.projets.sans-vague'), vague: null, projets: sansVague });
    return groupes;
  });

  ngOnInit(): void {
    void this.store.chargerGouvernance();
  }

  protected readonly cheminCritique = computed(() => texteDuSite('libelle.programme.gantt.critiques', { n: this.store.gantt()?.criticalTasks ?? 0 }));

  /** Le calendrier se lit quand on l'ouvre : la base y cherche les tâches qui s'attendent en rond. */
  protected ouvrirOnglet(vue: ModeVueProjets): void {
    this.modeVue.set(vue);
    if (vue === 'gantt') void this.store.chargerGantt();
  }

  protected nomVague(vague: WaveRow): string {
    return `${vague.code} · ${vague.title}`;
  }

  protected cheminDe(id: string): CriticalPathRow | null {
    return this.cheminMap().get(id) ?? null;
  }

  /** Qui le tient et dans quelle vague il est rangé ; vide pour un projet qui n'a encore ni l'un ni l'autre. */
  protected situation(p: ProjectRow): string {
    return [p.ownerRole, this.vagues().find((v) => v.id === p.streamId)?.code].filter(Boolean).join(' · ');
  }

  protected ouvrirFiche(id: string): void {
    void this.liens.openItem('programme-projets', id);
  }

  protected ouvrirCreationProjet(): void {
    this.formCode.set('');
    this.formTitre.set('');
    this.formStreamId.set(this.vagues()[0]?.id ?? '');
    this.drawerMode.set('projet');
  }

  protected ouvrirCreationVague(): void {
    this.formCode.set('');
    this.formTitre.set('');
    this.drawerMode.set('vague');
  }

  protected async enregistrerCreation(): Promise<void> {
    const pid = this.store.programId();
    if (!pid) return;
    if (this.drawerMode() === 'vague') {
      const ok = await this.store.creerChantier({
        programId: pid,
        code: this.formCode().trim() || 'V-NEW',
        title: this.formTitre().trim(),
        nature: this.formNature(),
      });
      if (ok) this.drawerMode.set(null);
      return;
    }
    const created = await this.store.creerProjet({
      programId: pid,
      streamId: this.formStreamId() || null,
      code: this.formCode().trim() || 'PRJ-NEW',
      title: this.formTitre().trim(),
      priority: this.formPrio(),
    });
    if (created) this.drawerMode.set(null);
  }
}
