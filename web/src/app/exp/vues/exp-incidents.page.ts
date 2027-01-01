import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteCommandComponent,
  SuiteCopyComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteMarkdownViewComponent,
  SuiteMomentPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  suiteAddress,
  suiteStateOptions,
  telechargerFichier,
  type SuiteKpi,
  type SuiteTabItem,
  type SuiteTimelineItem,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type { ExpIncidentRow, ExpRunbookRow, ExpSeverity } from '../tampon/exp.types';

/** Une branche du triage : un onglet, et les runbooks qu'il garde (aucun code : tous). */
interface BrancheTriage extends SuiteTabItem {
  readonly codes: readonly string[];
}

const BRANCHES_TRIAGE: readonly BrancheTriage[] = [
  { id: 'tous', key: 'libelle.exp.inc.triage-tous', codes: [] },
  { id: 'boot', key: 'libelle.exp.inc.triage-boot', codes: ['I-01', 'I-07'] },
  { id: 'sante', key: 'libelle.exp.inc.triage-sante', codes: ['I-02', 'I-03'] },
  { id: 'http', key: 'libelle.exp.inc.triage-http', codes: ['I-04', 'I-05', 'I-08'] },
  { id: 'perf', key: 'libelle.exp.inc.triage-temps-reel', codes: ['I-06', 'I-09', 'I-10'] },
  { id: 'pra', key: 'libelle.exp.inc.triage-pra', codes: ['I-11', 'I-12'] },
];

/** Outil « Incidents et runbooks » : reconnaître un symptôme, suivre sa procédure pas à pas, garder le bilan. */
@Component({
  selector: 'exp-incidents-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteCommandComponent,
    SuiteCopyComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteMarkdownViewComponent,
    SuiteMomentPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteTabsComponent,
    SuiteTimelineComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />

        <rjs-suite-panel [title]="'libelle.exp.inc.tickets-titre' | texte">
          @if (store.incidents().length === 0) {
            <p class="suite-muted">{{ 'libelle.exp.inc.aucun-ticket' | texte }}</p>
          } @else {
            @for (t of store.incidents(); track t.id) {
              <div class="suite-row" (suiteOpen)="ouvrirDetailTicket(t)">
                <div>
                  <span class="suite-code">{{ t.code }}</span>
                  <strong>{{ t.title }}</strong>
                  <div class="suite-muted">{{ t.runbookCode ?? '—' }} · {{ t.openedAt | suiteMoment }}</div>
                </div>
                <div class="suite-actions">
                  <rjs-suite-badge
                    [label]="t.isDrill ? ('libelle.exp.inc.badge-exercice' | texte) : ('libelle.exp.inc.badge-incident' | texte)"
                    [tone]="t.isDrill ? 'accent' : 'info'"
                  />
                  <rjs-suite-state [of]="etats.gravite" [value]="t.severity" />
                  <rjs-suite-state [of]="etats.incident" [value]="t.status" />
                </div>
              </div>
            }
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" [disabled]="!store.instanceId()" (click)="ouvrirNouveauTicket(null, false)">
            {{ 'libelle.exp.inc.ouvrir-incident' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="!store.instanceId()" (click)="ouvrirNouveauTicket(null, true)">
            {{ 'libelle.exp.inc.lancer-exercice' | texte }}
          </button>
        </ng-container>

        <rjs-suite-panel [title]="'libelle.exp.inc.runbooks-titre' | texte" accent>
          <p class="suite-subtitle">{{ 'libelle.exp.inc.triage-titre' | texte }}</p>
          <rjs-suite-tabs [label]="'libelle.exp.inc.triage-titre' | texte" [tabs]="branchesTriage" [(active)]="brancheActive" />
          <rjs-suite-toolbar [searchPlaceholder]="'libelle.exp.inc.recherche-rb' | texte" [(search)]="rechercheRunbook" />
          <div class="suite-grid-cards">
            @for (rb of runbooksFiltres(); track rb.id) {
              <article class="suite-card">
                <div class="suite-panel-head">
                  <span class="suite-code">{{ rb.code }}</span>
                  <rjs-suite-state [of]="etats.gravite" [value]="rb.severity" />
                </div>
                <strong>{{ rb.symptom }}</strong>
                <div class="suite-muted">{{ rb.category }}</div>
                <p class="suite-muted">{{ rb.probableCause }}</p>
                <pre class="suite-pre">{{ rb.diagnosticCmd }}</pre>
                <div class="suite-actions">
                  <button type="button" class="suite-btn" (click)="runbookActifCode.set(rb.code)">
                    {{ 'libelle.exp.v2.mco.rb-ouvrir-fiche' | texte }}
                  </button>
                  <button type="button" class="suite-btn" [disabled]="!store.instanceId()" (click)="ouvrirNouveauTicket(rb, false)">
                    {{ 'libelle.exp.inc.ouvrir-incident' | texte }}
                  </button>
                  <button type="button" class="suite-btn" [disabled]="!store.instanceId()" (click)="ouvrirNouveauTicket(rb, true)">
                    {{ 'libelle.exp.inc.lancer-exercice' | texte }}
                  </button>
                </div>
              </article>
            }
          </div>
        </rjs-suite-panel>
      </rjs-suite-phase>

      <!-- La fiche d’un runbook, aussi ouverte par l’adresse (?runbook=I-11) -->
      <rjs-suite-drawer
        [open]="runbookActif() !== null"
        [title]="runbookActif()?.category ?? ''"
        [subtitle]="runbookActif()?.code ?? ''"
        (closed)="runbookActifCode.set(null)"
      >
        @if (runbookActif(); as rb) {
          <div class="suite-actions">
            <rjs-suite-badge [label]="rb.code" tone="accent" />
            <rjs-suite-state [of]="etats.gravite" [value]="rb.severity" />
            <rjs-suite-badge [label]="rb.category" tone="info" />
          </div>

          <div class="suite-form">
            <span class="suite-field-label">{{ 'libelle.exp.v2.mco.rb-symptome-label' | texte }}</span>
            <strong>{{ rb.symptom }}</strong>
            <span class="suite-field-label">{{ 'libelle.exp.inc.cause-label' | texte }}</span>
            <p class="suite-muted">{{ rb.probableCause }}</p>
            <rjs-suite-command [label]="'libelle.exp.inc.diagnostic-label' | texte" [text]="rb.diagnosticCmd" />

            <h3 class="suite-subtitle">{{ 'libelle.exp.inc.etapes-titre' | texte }}</h3>
            @for (etape of rb.remediationSteps; track etape.stepIndex) {
              <div class="suite-row">
                <div>
                  <strong>{{ etape.stepIndex }}. {{ etape.label }}</strong>
                  @if (etape.commandHint) {
                    <div class="suite-code">{{ etape.commandHint }}</div>
                  }
                </div>
              </div>
            }
          </div>
        }
        <ng-container drawerActions>
          @if (runbookActif(); as rb) {
            <button type="button" class="suite-btn suite-btn-primary" [disabled]="!store.instanceId()" (click)="declarerDepuisRunbook(rb, false)">
              {{ 'libelle.exp.v2.mco.rb-declarer-incident' | texte }}
            </button>
            <button type="button" class="suite-btn" [disabled]="!store.instanceId()" (click)="declarerDepuisRunbook(rb, true)">
              {{ 'libelle.exp.inc.lancer-exercice' | texte }}
            </button>
          }
        </ng-container>
      </rjs-suite-drawer>

      <!-- Un incident, ou un exercice « Game Day » -->
      <rjs-suite-drawer
        [open]="tiroirCreation()"
        [title]="formIsDrill() ? ('libelle.exp.inc.lancer-exercice' | texte) : ('libelle.exp.inc.ouvrir-incident' | texte)"
        [error]="store.erreur()"
        (closed)="tiroirCreation.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-inc-title" [label]="'libelle.exp.inc.champ-titre' | texte" [(value)]="formTitle" />
          <rjs-suite-field name="exp-inc-sev" [label]="'libelle.exp.inc.champ-gravite' | texte" [options]="optionsGravite" [(value)]="formSeverity" />
          <rjs-suite-field name="exp-inc-rb" [label]="'libelle.exp.inc.champ-runbook' | texte" [options]="choixRunbooks()" [(value)]="formRunbook" />
          <rjs-suite-field name="exp-inc-sym" kind="longtext" [label]="'libelle.exp.inc.champ-symptome' | texte" [(value)]="formSymptom" />
          <rjs-suite-check [label]="'libelle.exp.inc.champ-drill' | texte" [(checked)]="formIsDrill" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="store.actionEnCours() || !formTitle().trim()"
          (save)="soumettreTicket()"
          (cancelled)="tiroirCreation.set(false)"
        />
      </rjs-suite-drawer>

      <!-- Un incident ouvert : la procédure pas à pas, son bilan, sa clôture, puis ce qu’on en garde dans Programme -->
      <rjs-suite-drawer
        [open]="ticketActif() !== null"
        [title]="ticketActif()?.title ?? ''"
        [subtitle]="ticketActif()?.code ?? ''"
        [error]="store.erreur()"
        (closed)="fermerDetail()"
      >
        @if (ticketActif(); as t) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.gravite" [value]="t.severity" />
            <rjs-suite-state [of]="etats.incident" [value]="t.status" />
            @if (t.runbookCode) {
              <rjs-suite-badge [label]="t.runbookCode" tone="accent" />
            }
          </div>

          @if (runbookDuTicket(); as rb) {
            <div class="suite-form">
              <span class="suite-field-label">{{ 'libelle.exp.inc.cause-label' | texte }}</span>
              <p class="suite-muted">{{ rb.probableCause }}</p>
              <rjs-suite-command [label]="'libelle.exp.inc.diagnostic-label' | texte" [text]="rb.diagnosticCmd" />
              <h3 class="suite-subtitle">{{ 'libelle.exp.inc.etapes-titre' | texte }}</h3>
              @for (etape of rb.remediationSteps; track etape.stepIndex) {
                <div class="suite-row">
                  <div>
                    <strong>{{ etape.stepIndex }}. {{ etape.label }}</strong>
                    @if (etape.commandHint) {
                      <div class="suite-code">{{ etape.commandHint }}</div>
                    }
                  </div>
                  @if (estEtapeValidee(t, etape.stepIndex)) {
                    <rjs-suite-badge [label]="'libelle.exp.inc.etape-validee' | texte" tone="ok" />
                  } @else {
                    <button
                      type="button"
                      class="suite-btn suite-btn-ok"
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

          <h3 class="suite-subtitle">{{ 'libelle.exp.inc.chronologie' | texte }}</h3>
          <rjs-suite-timeline [items]="timelineEtapes()" [emptyText]="'libelle.exp.inc.aucun-ticket' | texte" />

          <div class="suite-form">
            <rjs-suite-field name="exp-inc-pm" kind="longtext" [label]="'libelle.exp.inc.postmortem-label' | texte" [(value)]="postmortemTexte" />
            <div class="suite-actions">
              @if (t.status !== 'resolu' && t.status !== 'clos') {
                <button
                  type="button"
                  class="suite-btn suite-btn-ok"
                  [disabled]="store.actionEnCours()"
                  (click)="cloturer(t, 'resolu')"
                >
                  {{ 'libelle.exp.inc.marquer-resolu' | texte }}
                </button>
              }
              @if (t.status === 'resolu') {
                <button
                  type="button"
                  class="suite-btn suite-btn-primary"
                  [disabled]="store.actionEnCours()"
                  (click)="cloturer(t, 'clos')"
                >
                  {{ 'libelle.exp.inc.cloturer-btn' | texte }}
                </button>
              }
              <button
                type="button"
                class="suite-btn"
                [disabled]="store.actionEnCours()"
                (click)="exporterPm(t.id)"
              >
                {{ 'libelle.exp.inc.exporter-postmortem' | texte }}
              </button>
            </div>
          </div>

          @if (t.status === 'resolu' || t.status === 'clos') {
            <rjs-suite-panel [title]="'libelle.exp.v2.mco.pont-prg-titre' | texte" accent>
              <p class="suite-muted">{{ 'libelle.exp.v2.mco.pont-prg-aide' | texte }}</p>
              <div class="suite-actions">
                <button
                  type="button"
                  class="suite-btn suite-btn-ok"
                  [disabled]="store.actionEnCours()"
                  (click)="capitaliserEnKb(t)"
                >
                  {{ 'libelle.exp.v2.mco.capitaliser-kb' | texte }}
                </button>
                <button
                  type="button"
                  class="suite-btn"
                  [disabled]="store.actionEnCours()"
                  (click)="enregistrerPreuve(t)"
                >
                  {{ 'libelle.exp.v2.mco.enregistrer-preuve' | texte }}
                </button>
              </div>
            </rjs-suite-panel>
          }

          @if (postmortemExport(); as md) {
            <rjs-suite-panel [title]="titreMarkdown(md)" accent>
              <rjs-suite-copy panelActions [text]="md" [label]="'libelle.exp.v2.mco.pm-copier' | texte" />
              <button panelActions type="button" class="suite-btn" (click)="telechargerPostmortem(t.code, md)">
                {{ 'libelle.exp.v2.mco.pm-telecharger' | texte }}
              </button>
              <rjs-suite-markdown-view [content]="md" />
            </rjs-suite-panel>
          }
        }
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpIncidentsPage {
  protected readonly store = inject(ExpStore);
  private readonly route = inject(ActivatedRoute, { optional: true });

  protected readonly branchesTriage = BRANCHES_TRIAGE;
  protected readonly etats = EXP_ETATS;
  protected readonly optionsGravite = suiteStateOptions(EXP_ETATS.gravite);

  protected readonly brancheActive = signal('tous');
  protected readonly rechercheRunbook = signal('');

  protected readonly queryRunbookCode = signal<string | null>(
    this.route?.snapshot.queryParamMap.get('runbook') ?? null,
  );
  protected readonly runbookActifCode = signal<string | null>(null);
  private dernierRunbookAuto = '';

  protected readonly tiroirCreation = signal(false);
  protected readonly formTitle = signal('');
  protected readonly formSeverity = signal<ExpSeverity>('P2');
  protected readonly formRunbook = signal('I-01');
  protected readonly formSymptom = signal('');
  protected readonly formIsDrill = signal(false);

  protected readonly ticketActifId = signal<string | null>(null);
  protected readonly postmortemTexte = signal('');
  protected readonly postmortemExport = signal<string | null>(null);

  protected readonly choixRunbooks = computed(() => this.store.runbooks().map((rb) => ({ value: rb.code, label: `${rb.code} · ${rb.category}` })));

  protected readonly runbookActif = computed<ExpRunbookRow | null>(() => {
    const code = this.runbookActifCode();
    return code ? (this.store.runbooks().find((r) => r.code === code) ?? null) : null;
  });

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
        value: st.incidentsResolus + st.incidentsClos > 0 ? texteDuSite('libelle.exp.inc.kpi-mttr-val', { minutes: st.mttrMinutes }) : '—',
        tone: 'info',
      },
      {
        id: 'ouverts',
        label: texteDuSite('libelle.exp.inc.kpi-ouverts'),
        value: st.incidentsOuverts,
        hint: texteDuSite('libelle.exp.inc.kpi-repartition', {
          critiques: st.incidentsP1Ouverts,
          majeurs: st.incidentsP2Ouverts,
          moderes: st.incidentsP3Ouverts,
        }),
        tone: st.incidentsP1Ouverts > 0 ? 'danger' : st.incidentsOuverts > 0 ? 'warn' : 'ok',
      },
      {
        id: 'runbooks',
        label: texteDuSite('libelle.exp.kpi.runbooks-eprouves'),
        value: `${st.runbooksEprouves}/${st.runbooksTotal}`,
        hint: texteDuSite('libelle.exp.kpi.runbooks-hint', { pct: percentText(st.couvertureRunbooksPct) }),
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

  constructor() {
    this.route?.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const next = params.get('runbook');
        if (next !== this.queryRunbookCode()) {
          this.dernierRunbookAuto = '';
          this.queryRunbookCode.set(next);
        }
      });

    effect(() => {
      const code = this.queryRunbookCode();
      const rbs = this.store.runbooks();
      if (!code || !rbs.length || code === this.dernierRunbookAuto) return;
      const cible = code.trim().toUpperCase();
      const match = rbs.find((r) => r.code.toUpperCase() === cible);
      if (match) {
        this.dernierRunbookAuto = code;
        this.runbookActifCode.set(match.code);
      }
    });
  }

  protected estEtapeValidee(t: ExpIncidentRow, stepIndex: number): boolean {
    return (t.completedSteps ?? []).some((s) => s.stepIndex === stepIndex);
  }

  /** Le titre du document : sa première ligne, sans la marque de titre du Markdown. */
  protected titreMarkdown(md: string): string {
    return md.split('\n')[0].replace(/^#+\s*/, '');
  }

  protected declarerDepuisRunbook(rb: ExpRunbookRow, isDrill: boolean): void {
    this.runbookActifCode.set(null);
    this.ouvrirNouveauTicket(rb, isDrill);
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

  protected telechargerPostmortem(code: string, md: string): void {
    telechargerFichier(`postmortem-${code}.md`, md);
  }

  protected async capitaliserEnKb(t: ExpIncidentRow): Promise<void> {
    const res = await this.store.capitaliserIncidentEnKb(t.id);
    if (!res) return;
    this.store.notifier({
      text: texteDuSite('libelle.exp.v2.mco.toast-kb-cree', { code: res.articleCode, titre: res.title }),
      link: suiteAddress('connaissance-articles'),
      linkLabel: texteDuSite('libelle.exp.v2.mco.toast-ouvrir-kb'),
    });
  }

  protected async enregistrerPreuve(t: ExpIncidentRow): Promise<void> {
    const res = await this.store.enregistrerPreuveProgramme(t.id);
    if (!res) return;
    this.store.notifier({
      text: texteDuSite('libelle.exp.v2.mco.toast-preuve-cree', { livrable: res.deliverableCode }),
      link: suiteAddress('programme-gouvernance'),
      linkLabel: texteDuSite('libelle.exp.v2.mco.toast-ouvrir-gouvernance'),
    });
  }
}
