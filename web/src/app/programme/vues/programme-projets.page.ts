import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGanttViewComponent,
  SuiteKpiStripComponent,
  SuiteToolbarComponent,
  type SuiteKpi,
  type SuiteTone,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { CriticalPathRow, ProjectRow } from '../tampon/programme.types';

type ModeVueProjets = 'liste' | 'kanban' | 'frise' | 'gantt';

/**
 * Vue V2 : Portefeuille Projets & Feuille de route (Liste, Kanban 4 colonnes, Frise Vagues V0–V5).
 * Chaque projet s'ouvre en Fiche Projet dédiée (`/programme/projets/:id`) avec tâches/jalons et risques.
 */
@Component({
  selector: 'programme-projets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteKpiStripComponent,
    SuiteToolbarComponent,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteGanttViewComponent,
  ],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <section class="prg-phase" data-cockpit-phase="state">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.etat' | texte }}</p>
      <rjs-suite-kpi-strip [items]="kpis()" />
    </section>

    <section class="prg-phase" data-cockpit-phase="act">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

      <div class="prg-panel-head">
        <div class="prg-tabs" role="tablist">
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="modeVue() === 'liste'" (click)="modeVue.set('liste')">
            {{ 'libelle.programme.projets.vue.liste' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="modeVue() === 'kanban'" (click)="modeVue.set('kanban')">
            {{ 'libelle.programme.projets.vue.kanban' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="modeVue() === 'frise'" (click)="modeVue.set('frise')">
            {{ 'libelle.programme.projets.vue.frise' | texte }}
          </button>
          <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="modeVue() === 'gantt'" (click)="ouvrirGantt()">
            {{ 'libelle.programme.projets.vue.gantt' | texte }}
          </button>
        </div>

        <div class="prg-actions">
          <button type="button" class="prg-btn" (click)="ouvrirCreationVague()">
            {{ 'libelle.programme.gouv.creer-vague' | texte }}
          </button>
          <button type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreationProjet()">
            {{ 'libelle.programme.gouv.creer-projet' | texte }}
          </button>
        </div>
      </div>

      <rjs-suite-toolbar
        [search]="recherche()"
        [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
        (searchChange)="recherche.set($event)"
      >
        <select toolbarFilters class="prg-select" [value]="filtreVague()" (change)="filtreVague.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (w of vagues(); track w.id) {
            <option [value]="w.id" [selected]="w.id === filtreVague()">{{ w.code }} — {{ w.title }}</option>
          }
        </select>
        <select toolbarFilters class="prg-select" [value]="filtreStatut()" (change)="filtreStatut.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (st of statutsProjet; track st) {
            <option [value]="st" [selected]="st === filtreStatut()">{{ st }}</option>
          }
        </select>
      </rjs-suite-toolbar>

      <!-- Mode 1 : Liste tabulaire enrichie par PROC_PRG_chemin_critique -->
      @if (modeVue() === 'liste') {
        <section class="prg-panel prg-panel-accent">
          <div class="prg-table-wrap">
            <table class="prg-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.programme.col.code' | texte }}</th>
                  <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                  <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                  <th>{{ 'libelle.programme.col.avancement' | texte }}</th>
                  <th>{{ 'libelle.programme.col.sante' | texte }}</th>
                  <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                  <th>{{ 'libelle.programme.col.actions' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (p of projetsFiltres(); track p.id) {
                  @let cc = cheminDe(p.id);
                  <tr class="prg-row-click" (click)="ouvrirFiche(p.id)">
                    <td><span class="prg-code">{{ p.code }}</span></td>
                    <td>
                      <strong>{{ p.title }}</strong>
                      <div class="prg-muted">{{ p.ownerRole }} · {{ vagueCode(p.streamId) }}</div>
                    </td>
                    <td><rjs-suite-badge [label]="p.priority" [tone]="p.priority === 'P0' ? 'accent' : 'info'" /></td>
                    <td>
                      <rjs-suite-badge [label]="(cc?.avancementPonderePct ?? 0) | pct" tone="info" />
                    </td>
                    <td>
                      <rjs-suite-badge [label]="cc?.santeProjet ?? 'sain'" [tone]="toneSante(cc?.santeProjet ?? 'sain')" />
                    </td>
                    <td><rjs-suite-badge [label]="p.status" [tone]="toneProjet(p.status)" /></td>
                    <td>
                      <a class="prg-btn" [routerLink]="['/programme/projets', p.id]" (click)="$event.stopPropagation()">
                        {{ 'libelle.programme.projets.ouvrir-fiche' | texte }}
                      </a>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- Mode 2 : Kanban 4 colonnes -->
      @if (modeVue() === 'kanban') {
        <div class="prg-kanban">
          @for (col of kanbanColonnes(); track col.statut) {
            <section class="prg-kanban-col">
              <header class="prg-kanban-head">
                <span>{{ col.libelle }}</span>
                <rjs-suite-badge [label]="String(col.items.length)" [tone]="toneProjet(col.statut)" />
              </header>
              @for (p of col.items; track p.id) {
                @let cc = cheminDe(p.id);
                <article
                  class="prg-card prg-card-clickable"
                  tabindex="0"
                  role="button"
                  (click)="ouvrirFiche(p.id)"
                  (keydown.enter)="$event.target === $event.currentTarget && ouvrirFiche(p.id)"
                >
                  <div class="prg-panel-head">
                    <span class="prg-code">{{ p.code }}</span>
                    <rjs-suite-badge [label]="p.priority" [tone]="p.priority === 'P0' ? 'accent' : 'info'" />
                  </div>
                  <strong>{{ p.title }}</strong>
                  <div class="prg-muted">{{ vagueCode(p.streamId) }} · {{ p.ownerRole }}</div>
                  <div class="prg-progress-bar" aria-hidden="true">
                    <div class="prg-progress-fill" [style.width.%]="cc?.avancementPonderePct ?? 0"></div>
                  </div>
                  <div class="prg-actions">
                    @if (p.status !== 'en_cours') {
                      <button type="button" class="prg-btn" (click)="changerStatut($event, p, 'en_cours')">
                        {{ 'libelle.programme.gouv.demarrer-projet' | texte }}
                      </button>
                    }
                    @if (p.status !== 'termine') {
                      <button type="button" class="prg-btn prg-btn-ok" (click)="changerStatut($event, p, 'termine')">
                        {{ 'libelle.programme.gouv.terminer-projet' | texte }}
                      </button>
                    }
                  </div>
                </article>
              } @empty {
                <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
              }
            </section>
          }
        </div>
      }

      <!-- Mode 3 : Frise Vagues (Gantt V0–V5) -->
      @if (modeVue() === 'frise') {
        @for (vague of friseVagues(); track vague.id) {
          <section class="prg-panel prg-panel-accent">
            <header class="prg-panel-head">
              <div>
                <span class="prg-code">{{ vague.code }}</span>
                <h2 class="prg-panel-title">{{ vague.title }}</h2>
              </div>
              <rjs-suite-badge [label]="vague.avancementPct | pct" [tone]="vague.status === 'termine' ? 'ok' : 'info'" />
            </header>
            @for (p of vague.projets; track p.id) {
              @let cc = cheminDe(p.id);
              <div class="prg-gantt-row">
                <div>
                  <a class="prg-code" [routerLink]="['/programme/projets', p.id]">{{ p.code }}</a>
                  <div><strong>{{ p.title }}</strong></div>
                  @if (p.dependsOn.length) {
                    <div class="prg-muted">{{ 'libelle.programme.projets.dependances' | texte }} : {{ p.dependsOn.join(', ') }}</div>
                  }
                </div>
                <div>
                  <div class="prg-progress-bar" aria-hidden="true">
                    <div class="prg-progress-fill" [style.width.%]="cc?.avancementPonderePct ?? 0"></div>
                  </div>
                </div>
                <div class="prg-actions">
                  <rjs-suite-badge [label]="(cc?.avancementPonderePct ?? 0) | pct" tone="info" />
                  <rjs-suite-badge [label]="cc?.santeProjet ?? 'sain'" [tone]="toneSante(cc?.santeProjet ?? 'sain')" />
                </div>
              </div>
            } @empty {
              <p class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</p>
            }
          </section>
        }
      }
      <!-- Mode 4 : Gantt SQL (FUNC_PRG_projets_gantt + détection récursive des cycles) -->
      @if (modeVue() === 'gantt') {
        <section class="prg-panel prg-panel-accent">
          <rjs-suite-gantt-view
            [items]="store.gantt()?.items ?? []"
            [title]="'libelle.programme.gantt.titre' | texte"
            [cycleAlertText]="'libelle.programme.gantt.alerte-cycle' | texte"
            [criticalLabel]="'libelle.programme.gantt.critiques' | texte: { n: store.gantt()?.criticalTasks ?? 0 }"
            [emptyText]="'libelle.programme.gantt.vide' | texte"
            (selectProject)="ouvrirFiche($event)"
          />
        </section>
      }
    </section>

    <!-- Tiroir création Projet ou Vague -->
    <rjs-suite-drawer
      [open]="drawerMode() !== null"
      [title]="(drawerMode() === 'vague' ? 'libelle.programme.gouv.creer-vague' : 'libelle.programme.gouv.creer-projet') | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="drawerMode.set(null)"
    >
      <div class="prg-form">
        @if (drawerMode() === 'projet') {
          <div class="prg-field">
            <label class="prg-field-label" for="p-wave">{{ 'libelle.programme.champ.vague' | texte }}</label>
            <select id="p-wave" class="prg-select" [value]="formStreamId()" (change)="formStreamId.set(inputValue($event))">
              @for (w of vagues(); track w.id) {
                <option [value]="w.id" [selected]="w.id === formStreamId()">{{ w.code }} — {{ w.title }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="p-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="p-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="p-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="p-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="p-prio">{{ 'libelle.programme.col.severite' | texte }}</label>
            <select id="p-prio" class="prg-select" [value]="formPrio()" (change)="formPrio.set(inputValue($event))">
              @for (opt of prioritesProjet; track opt) {
                <option [value]="opt" [selected]="opt === formPrio()">{{ opt }}</option>
              }
            </select>
          </div>
        } @else {
          <div class="prg-field">
            <label class="prg-field-label" for="w-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="w-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="w-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="w-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="w-nat">{{ 'libelle.programme.champ.nature' | texte }}</label>
            <select id="w-nat" class="prg-select" [value]="formNature()" (change)="formNature.set(inputValue($event))">
              @for (n of naturesVague; track n) {
                <option [value]="n" [selected]="n === formNature()">{{ n }}</option>
              }
            </select>
          </div>
        }
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!formTitre().trim()" (click)="enregistrerCreation()">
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
export class ProgrammeProjetsPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly String = String;
  private readonly router = inject(Router);

  protected readonly statutsProjet = ['planifie', 'en_cours', 'bloque', 'termine'] as const;
  protected readonly prioritesProjet = ['P0', 'P1', 'P2', 'P3'] as const;
  protected readonly naturesVague = ['gouvernance', 'app_n3', 'infra', 'documentation'] as const;

  protected readonly modeVue = signal<ModeVueProjets>('liste');
  protected readonly recherche = signal('');
  protected readonly filtreVague = signal('');
  protected readonly filtreStatut = signal('');
  protected readonly drawerMode = signal<'projet' | 'vague' | null>(null);

  protected readonly formStreamId = signal('');
  protected readonly formCode = signal('');
  protected readonly formTitre = signal('');
  protected readonly formPrio = signal('P1');
  protected readonly formNature = signal('app_n3');

  protected readonly vagues = computed(() => this.store.cockpit()?.feuilleRoute ?? []);

  protected readonly cheminMap = computed(() => {
    const m = new Map<string, CriticalPathRow>();
    for (const c of this.store.cheminCritique()) m.set(c.id, c);
    return m;
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const syn = this.store.cockpit()?.syntheseProgramme;
    const rsk = this.store.cockpit()?.risquesMatrice ?? this.store.risquesMatrice()?.synthese;
    return [
      {
        id: 'avancement',
        label: texteDuSite('libelle.programme.kpi.projets-avancement'),
        value: `${syn?.avancementProgrammePct ?? 0} %`,
        hint: texteDuSite('libelle.programme.kpi.projets-hint', {
          termines: syn?.projetsTermines ?? 0,
          total: syn?.projetsTotal ?? 0,
        }),
        tone: 'info',
      },
      {
        id: 'vagues',
        label: texteDuSite('libelle.programme.cockpit.feuille-route'),
        value: syn?.vaguesTotal ?? 0,
        tone: 'accent',
      },
      {
        id: 'livrables',
        label: texteDuSite('libelle.programme.kpi.livrables'),
        value: syn?.livrablesTotal ?? 0,
        hint: texteDuSite('libelle.programme.kpi.prets-hint', { prets: syn?.livrablesPretsPromotion ?? 0 }),
        tone: 'ok',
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
    return [
      { statut: 'planifie' as const, libelle: texteDuSite('libelle.programme.projets.col-planifie'), items: list.filter((p) => p.status === 'planifie') },
      { statut: 'en_cours' as const, libelle: texteDuSite('libelle.programme.projets.col-en-cours'), items: list.filter((p) => p.status === 'en_cours') },
      { statut: 'bloque' as const, libelle: texteDuSite('libelle.programme.projets.col-bloque'), items: list.filter((p) => p.status === 'bloque') },
      { statut: 'termine' as const, libelle: texteDuSite('libelle.programme.projets.col-termine'), items: list.filter((p) => p.status === 'termine') },
    ];
  });

  protected readonly friseVagues = computed(() => {
    const list = this.projetsFiltres();
    return this.vagues().map((v) => ({
      ...v,
      projets: list.filter((p) => p.streamId === v.id),
    }));
  });

  ngOnInit(): void {
    void this.store.chargerGouvernance();
  }

  protected ouvrirGantt(): void {
    this.modeVue.set('gantt');
    void this.store.chargerGantt();
  }

  protected cheminDe(id: string): CriticalPathRow | null {
    return this.cheminMap().get(id) ?? null;
  }

  protected vagueCode(streamId: string): string {
    return this.vagues().find((v) => v.id === streamId)?.code ?? '';
  }

  protected toneProjet(status: string): SuiteTone {
    if (status === 'termine') return 'ok';
    if (status === 'en_cours') return 'info';
    if (status === 'bloque') return 'danger';
    return 'neutral';
  }

  protected toneSante(sante: string): SuiteTone {
    if (sante === 'critique') return 'danger';
    if (sante === 'vigilance') return 'warn';
    return 'ok';
  }

  protected ouvrirFiche(id: string): void {
    void this.router.navigate(['/programme/projets', id]);
  }

  protected changerStatut(event: Event, p: ProjectRow, status: ProjectRow['status']): void {
    event.stopPropagation();
    void this.store.modifierProjet(p.id, p.revision, { status });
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
        nature: this.formNature() as 'gouvernance' | 'app_n3' | 'infra' | 'documentation',
      });
      if (ok) this.drawerMode.set(null);
      return;
    }
    const streamId = this.formStreamId() || this.vagues()[0]?.id;
    if (!streamId) return;
    const created = await this.store.creerProjet({
      programId: pid,
      streamId,
      code: this.formCode().trim() || 'PRJ-NEW',
      title: this.formTitre().trim(),
      priority: this.formPrio() as ProjectRow['priority'],
    });
    if (created) this.drawerMode.set(null);
  }
}
