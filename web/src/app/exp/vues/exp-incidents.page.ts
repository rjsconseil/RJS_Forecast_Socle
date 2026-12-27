import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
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
import { ExpStore } from '../tampon/exp.store';
import type { ExpIncidentRow, ExpRunbookRow, ExpSeverity } from '../tampon/exp.types';

interface BrancheTriage {
  id: string;
  key: string;
  codes: readonly string[];
}

const BRANCHES_TRIAGE: readonly BrancheTriage[] = [
  { id: 'tous', key: 'libelle.exp.inc.triage-tous', codes: [] },
  { id: 'boot', key: 'libelle.exp.inc.triage-boot', codes: ['I-01', 'I-07'] },
  { id: 'sante', key: 'libelle.exp.inc.triage-sante', codes: ['I-02', 'I-03'] },
  { id: 'http', key: 'libelle.exp.inc.triage-http', codes: ['I-04', 'I-05', 'I-08'] },
  { id: 'perf', key: 'libelle.exp.inc.triage-temps-reel', codes: ['I-06', 'I-09', 'I-10'] },
  { id: 'pra', key: 'libelle.exp.inc.triage-pra', codes: ['I-11', 'I-12'] },
];

const OPTIONS_GRAVITE: readonly ExpSeverity[] = ['P1', 'P2', 'P3'];

/** Vue `/exploitation/incidents` : arbre de triage rapide, 12 runbooks I-01..I-12, suivi horodaté & post-mortem. */
@Component({
  selector: 'exp-incidents-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteKpiStripComponent,
    SuiteToolbarComponent,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteTimelineComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    @if (store.incStats(); as st) {
      <rjs-suite-kpi-strip [items]="kpis()" />
    }

    <section class="exp-panel" aria-labelledby="exp-triage-h">
      <header class="exp-panel-head">
        <h2 id="exp-triage-h" class="exp-panel-title">{{ 'libelle.exp.inc.triage-titre' | texte }}</h2>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="!store.instanceId()"
            (click)="ouvrirNouveauTicket(null, false)"
          >
            {{ 'libelle.exp.inc.ouvrir-incident' | texte }}
          </button>
          <button
            type="button"
            class="exp-btn exp-btn-warn"
            [disabled]="!store.instanceId()"
            (click)="ouvrirNouveauTicket(null, true)"
          >
            {{ 'libelle.exp.inc.lancer-exercice' | texte }}
          </button>
        </div>
      </header>
      <div class="exp-tabs" role="tablist">
        @for (b of branchesTriage; track b.id) {
          <button
            type="button"
            role="tab"
            class="exp-tab"
            [class.exp-tab-active]="brancheActive() === b.id"
            [attr.aria-selected]="brancheActive() === b.id"
            (click)="brancheActive.set(b.id)"
          >
            {{ b.key | texte }}
          </button>
        }
      </div>
    </section>

    <section class="exp-panel" aria-labelledby="exp-tickets-h">
      <header class="exp-panel-head">
        <h2 id="exp-tickets-h" class="exp-panel-title">{{ 'libelle.exp.inc.tickets-titre' | texte }}</h2>
      </header>
      @if (store.incidents().length === 0) {
        <p class="exp-muted">{{ 'libelle.exp.inc.aucun-ticket' | texte }}</p>
      } @else {
        @for (t of store.incidents(); track t.id) {
          <div
            class="exp-check-row exp-row-click"
            role="button"
            tabindex="0"
            (click)="ouvrirDetailTicket(t)"
            (keydown.enter)="ouvrirDetailTicket(t)"
          >
            <div>
              <span class="exp-code">{{ t.code }}</span>
              <strong>{{ t.title }}</strong>
              <div class="exp-muted">{{ t.runbookCode ?? '—' }} · {{ t.openedAt ?? '—' }}</div>
            </div>
            <div class="exp-actions">
              <rjs-suite-badge
                [label]="t.isDrill ? ('libelle.exp.inc.badge-exercice' | texte) : ('libelle.exp.inc.badge-incident' | texte)"
                [tone]="t.isDrill ? 'accent' : 'info'"
              />
              <rjs-suite-badge [label]="t.severity" [tone]="toneGravite(t.severity)" />
              <rjs-suite-badge [label]="t.status" [tone]="toneStatut(t.status)" />
            </div>
          </div>
        }
      }
    </section>

    <section class="exp-panel" aria-labelledby="exp-runbooks-h">
      <header class="exp-panel-head">
        <h2 id="exp-runbooks-h" class="exp-panel-title">{{ 'libelle.exp.inc.runbooks-titre' | texte }}</h2>
      </header>
      <rjs-suite-toolbar
        [search]="rechercheRunbook()"
        [searchPlaceholder]="'libelle.exp.inc.recherche-rb' | texte"
        (searchChange)="rechercheRunbook.set($event)"
      />
      <div class="exp-grid-cards">
        @for (rb of runbooksFiltres(); track rb.id) {
          <article class="exp-card">
            <div class="exp-panel-head">
              <span class="exp-code">{{ rb.code }}</span>
              <rjs-suite-badge [label]="rb.severity" [tone]="toneGravite(rb.severity)" />
            </div>
            <strong>{{ rb.symptom }}</strong>
            <div class="exp-muted">{{ rb.category }}</div>
            <p class="exp-muted">{{ rb.probableCause }}</p>
            <pre class="exp-pre">{{ rb.diagnosticCmd }}</pre>
            <div class="exp-actions">
              <button
                type="button"
                class="exp-btn exp-btn-primary"
                [disabled]="!store.instanceId()"
                (click)="ouvrirNouveauTicket(rb, false)"
              >
                {{ 'libelle.exp.inc.ouvrir-incident' | texte }}
              </button>
              <button
                type="button"
                class="exp-btn"
                [disabled]="!store.instanceId()"
                (click)="ouvrirNouveauTicket(rb, true)"
              >
                {{ 'libelle.exp.inc.lancer-exercice' | texte }}
              </button>
            </div>
          </article>
        }
      </div>
    </section>

    <!-- Tiroir création incident ou exercice Game Day -->
    <rjs-suite-drawer
      [open]="tiroirCreation()"
      [title]="formIsDrill() ? ('libelle.exp.inc.lancer-exercice' | texte) : ('libelle.exp.inc.ouvrir-incident' | texte)"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirCreation.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inc.champ-titre' | texte }}</span>
          <input id="exp-inc-title" class="exp-input" [value]="formTitle()" (input)="formTitle.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inc.champ-gravite' | texte }}</span>
          <select id="exp-inc-sev" class="exp-select" [value]="formSeverity()" (change)="formSeverity.set(inputValue($event))">
            @for (s of optionsGravite; track s) {
              <option [value]="s" [selected]="s === formSeverity()">{{ s }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inc.champ-runbook' | texte }}</span>
          <select id="exp-inc-rb" class="exp-select" [value]="formRunbook()" (change)="formRunbook.set(inputValue($event))">
            @for (rb of store.runbooks(); track rb.code) {
              <option [value]="rb.code" [selected]="rb.code === formRunbook()">{{ rb.code }} · {{ rb.category }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.inc.champ-symptome' | texte }}</span>
          <textarea id="exp-inc-sym" class="exp-textarea" [value]="formSymptom()" (input)="formSymptom.set(inputValue($event))"></textarea>
        </label>
        <label class="exp-checkbox">
          <input type="checkbox" [checked]="formIsDrill()" (change)="formIsDrill.set(inputChecked($event))" />
          <span>{{ 'libelle.exp.inc.champ-drill' | texte }}</span>
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours() || !formTitle().trim()"
            (click)="soumettreTicket()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirCreation.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>

    <!-- Tiroir exécution guidée étape par étape + clôture + post-mortem -->
    <rjs-suite-drawer
      [open]="ticketActif() !== null"
      [title]="ticketActif()?.title ?? ''"
      [subtitle]="ticketActif()?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="fermerDetail()"
    >
      @if (ticketActif(); as t) {
        <div class="exp-actions">
          <rjs-suite-badge [label]="t.severity" [tone]="toneGravite(t.severity)" />
          <rjs-suite-badge [label]="t.status" [tone]="toneStatut(t.status)" />
          @if (t.runbookCode) {
            <rjs-suite-badge [label]="t.runbookCode" tone="accent" />
          }
        </div>

        @if (runbookDuTicket(); as rb) {
          <div class="exp-form">
            <span class="exp-field-label">{{ 'libelle.exp.inc.cause-label' | texte }}</span>
            <p class="exp-muted">{{ rb.probableCause }}</p>
            <span class="exp-field-label">{{ 'libelle.exp.inc.diagnostic-label' | texte }}</span>
            <pre class="exp-pre">{{ rb.diagnosticCmd }}</pre>
            <h3 class="exp-panel-title">{{ 'libelle.exp.inc.etapes-titre' | texte }}</h3>
            @for (etape of rb.remediationSteps; track etape.stepIndex) {
              <div class="exp-check-row">
                <div>
                  <strong>{{ etape.stepIndex }}. {{ etape.label }}</strong>
                  @if (etape.commandHint) {
                    <div class="exp-code">{{ etape.commandHint }}</div>
                  }
                </div>
                @if (estEtapeValidee(t, etape.stepIndex)) {
                  <rjs-suite-badge [label]="'libelle.exp.inc.etape-validee' | texte" tone="ok" />
                } @else {
                  <button
                    type="button"
                    class="exp-btn exp-btn-ok"
                    [disabled]="store.actionEnCours() || t.status === 'clos'"
                    (click)="validerEtape(t, etape.stepIndex, etape.label)"
                  >
                    {{ 'libelle.exp.inc.valider-etape' | texte }}
                  </button>
                }
              </div>
            }
          </div>
        }

        <h3 class="exp-panel-title">{{ 'libelle.exp.inc.chronologie' | texte }}</h3>
        <rjs-suite-timeline [items]="timelineEtapes()" [emptyText]="'libelle.exp.inc.aucun-ticket' | texte" />

        <div class="exp-form">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.inc.postmortem-label' | texte }}</span>
            <textarea
              id="exp-inc-pm"
              class="exp-textarea"
              [value]="postmortemTexte()"
              (input)="postmortemTexte.set(inputValue($event))"
            ></textarea>
          </label>
          <div class="exp-actions">
            @if (t.status !== 'resolu' && t.status !== 'clos') {
              <button
                type="button"
                class="exp-btn exp-btn-ok"
                [disabled]="store.actionEnCours()"
                (click)="cloturer(t, 'resolu')"
              >
                {{ 'libelle.exp.inc.marquer-resolu' | texte }}
              </button>
            }
            @if (t.status === 'resolu') {
              <button
                type="button"
                class="exp-btn exp-btn-primary"
                [disabled]="store.actionEnCours()"
                (click)="cloturer(t, 'clos')"
              >
                {{ 'libelle.exp.inc.cloturer-btn' | texte }}
              </button>
            }
            <button
              type="button"
              class="exp-btn"
              [disabled]="store.actionEnCours()"
              (click)="exporterPm(t.id)"
            >
              {{ 'libelle.exp.inc.exporter-postmortem' | texte }}
            </button>
          </div>
        </div>

        @if (postmortemExport(); as md) {
          <pre class="exp-pre">{{ md }}</pre>
        }
      }
    </rjs-suite-drawer>
  `,
})
export class ExpIncidentsPage {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;

  protected readonly branchesTriage = BRANCHES_TRIAGE;
  protected readonly optionsGravite = OPTIONS_GRAVITE;

  protected readonly brancheActive = signal('tous');
  protected readonly rechercheRunbook = signal('');

  protected readonly tiroirCreation = signal(false);
  protected readonly formTitle = signal('');
  protected readonly formSeverity = signal<ExpSeverity>('P2');
  protected readonly formRunbook = signal('I-01');
  protected readonly formSymptom = signal('');
  protected readonly formIsDrill = signal(false);

  protected readonly ticketActifId = signal<string | null>(null);
  protected readonly postmortemTexte = signal('');
  protected readonly postmortemExport = signal<string | null>(null);

  protected readonly ticketActif = computed<ExpIncidentRow | null>(() => {
    const id = this.ticketActifId();
    return id ? (this.store.incidents().find((t) => t.id === id) ?? null) : null;
  });

  protected readonly runbookDuTicket = computed<ExpRunbookRow | null>(() => {
    const code = this.ticketActif()?.runbookCode;
    return code ? (this.store.runbooks().find((r) => r.code === code) ?? null) : null;
  });

  protected readonly runbooksFiltres = computed(() => {
    const branche = BRANCHES_TRIAGE.find((b) => b.id === this.brancheActive());
    const codes = branche?.codes ?? [];
    const q = this.rechercheRunbook().trim().toLowerCase();
    return this.store.runbooks().filter((rb) => (!codes.length || codes.includes(rb.code))
      && (!q || `${rb.code} ${rb.category} ${rb.symptom} ${rb.probableCause} ${rb.diagnosticCmd}`.toLowerCase().includes(q)));
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const st = this.store.incStats();
    if (!st) return [];
    return [
      {
        id: 'mttr',
        label: texteDuSite('libelle.exp.inc.kpi-mttr'),
        value: texteDuSite('libelle.exp.inc.kpi-mttr-val', { minutes: st.mttrMinutes }),
        tone: 'info',
      },
      {
        id: 'ouverts',
        label: texteDuSite('libelle.exp.inc.kpi-ouverts'),
        value: st.incidentsOuverts,
        hint: texteDuSite('libelle.exp.inc.kpi-repartition', {
          p1: st.incidentsP1Ouverts,
          p2: st.incidentsP2Ouverts,
          p3: st.incidentsP3Ouverts,
        }),
        tone: st.incidentsP1Ouverts > 0 ? 'danger' : st.incidentsOuverts > 0 ? 'warn' : 'ok',
      },
      {
        id: 'runbooks',
        label: texteDuSite('libelle.exp.kpi.runbooks-eprouves'),
        value: `${st.runbooksEprouves}/${st.runbooksTotal}`,
        hint: texteDuSite('libelle.exp.kpi.runbooks-hint', { pct: st.couvertureRunbooksPct }),
        tone: 'accent',
      },
      {
        id: 'exercices',
        label: texteDuSite('libelle.exp.inc.kpi-exercices'),
        value: st.exercicesTotal,
        tone: 'ok',
      },
    ];
  });

  protected readonly timelineEtapes = computed<SuiteTimelineItem[]>(() =>
    (this.ticketActif()?.completedSteps ?? []).map((s) => ({
      id: `${s.stepIndex}-${s.at}`,
      at: s.at,
      title: s.label,
      detail: s.note || undefined,
      author: s.by,
      badge: `#${s.stepIndex}`,
      tone: 'ok',
    })),
  );

  protected estEtapeValidee(t: ExpIncidentRow, stepIndex: number): boolean {
    return (t.completedSteps ?? []).some((s) => s.stepIndex === stepIndex);
  }

  protected ouvrirNouveauTicket(rb: ExpRunbookRow | null, isDrill: boolean): void {
    this.formIsDrill.set(isDrill);
    this.formRunbook.set(rb?.code ?? this.store.runbooks()[0]?.code ?? 'I-01');
    this.formSeverity.set(rb?.severity ?? 'P2');
    this.formTitle.set(rb ? `${rb.code} — ${rb.category}` : '');
    this.formSymptom.set(rb?.symptom ?? '');
    this.tiroirCreation.set(true);
  }

  protected async soumettreTicket(): Promise<void> {
    const iid = this.store.instanceId();
    if (!iid) return;
    const created = await this.store.creerIncident({
      instanceId: iid,
      runbookCode: this.formRunbook() || null,
      isDrill: this.formIsDrill(),
      severity: this.formSeverity(),
      title: this.formTitle().trim(),
      symptom: this.formSymptom().trim(),
    });
    if (created) {
      this.tiroirCreation.set(false);
      this.ouvrirDetailTicket(created);
    }
  }

  protected ouvrirDetailTicket(t: ExpIncidentRow): void {
    this.ticketActifId.set(t.id);
    this.postmortemTexte.set(t.postmortem ?? '');
    this.postmortemExport.set(null);
  }

  protected fermerDetail(): void {
    this.ticketActifId.set(null);
    this.postmortemExport.set(null);
  }

  protected async validerEtape(t: ExpIncidentRow, stepIndex: number, label: string): Promise<void> {
    await this.store.avancerEtape(t.id, t.revision, { stepIndex, label });
  }

  protected async cloturer(t: ExpIncidentRow, status: 'resolu' | 'clos'): Promise<void> {
    await this.store.cloturerIncident(t.id, t.revision, {
      status,
      postmortem: this.postmortemTexte().trim(),
    });
  }

  protected async exporterPm(id: string): Promise<void> {
    const res = await this.store.exporterPostmortem(id);
    if (res) this.postmortemExport.set(res.markdown);
  }

  protected toneGravite(sev: string): SuiteTone {
    if (sev === 'P1') return 'danger';
    if (sev === 'P2') return 'warn';
    return 'info';
  }

  protected toneStatut(status: string): SuiteTone {
    if (status === 'resolu' || status === 'clos') return 'ok';
    if (status === 'remediation') return 'warn';
    return 'info';
  }
}
