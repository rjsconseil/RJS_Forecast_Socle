import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteSparklineComponent,
  type SuiteKpi,
  type SuiteTone,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type { ExpAlertRow, ExpMetricComparator, ExpMetricDefRow } from '../tampon/exp.types';

const FAMILLES: readonly { id: string; key: string }[] = [
  { id: 'toutes', key: 'libelle.exp.sup.famille-toutes' },
  { id: 'http_chub', key: 'libelle.exp.sup.famille-http' },
  { id: 'process_lru', key: 'libelle.exp.sup.famille-lru' },
  { id: 'postgresql', key: 'libelle.exp.sup.famille-pg' },
  { id: 'mco', key: 'libelle.exp.sup.famille-mco' },
];

const COMPARATEURS: readonly ExpMetricComparator[] = ['gt', 'lt', 'eq'];
const PROFONDEURS: readonly (20 | 50 | 100)[] = [20, 50, 100];

const GRAFANA_DASHBOARDS: readonly { id: string; uid: string; key: string }[] = [
  { id: 'exec', uid: 'rjs-forecast-04-slo', key: 'libelle.exp.v2.sup.grafana-exec' },
  { id: 'chub', uid: 'rjs-forecast-01-chub', key: 'libelle.exp.v2.sup.grafana-chub' },
  { id: 'pg', uid: 'rjs-forecast-02-pg17-lru', key: 'libelle.exp.v2.sup.grafana-pg' },
  { id: 'mco', uid: 'rjs-forecast-03-mco', key: 'libelle.exp.v2.sup.grafana-mco' },
];

function parseSeuilOptionnel(raw: string): number | null {
  const propre = raw.trim();
  if (propre === '') return null;
  const val = +propre;
  return val === val ? val : null;
}

function franchitSeuil(valeur: number, seuil: number, comparator: ExpMetricComparator): boolean {
  if (comparator === 'lt') return valeur < seuil;
  if (comparator === 'eq') return valeur === seuil;
  return valeur > seuil;
}

function baseGrafanaPour(baseUrl: string | undefined): string {
  const source = (baseUrl || 'http://127.0.0.1:4300').trim();
  try {
    const parsed = new URL(source);
    return `${parsed.protocol}//${parsed.hostname}:3000`;
  } catch {
    return 'http://127.0.0.1:3000';
  }
}

/**
 * Vue `/exploitation/supervision` (OUT-SUP-01 V2 MPV) :
 * Phase 01 · État des lieux (KPIs, bandeau d'alertes actives avec escalade 1-clic & runbook,
 * 4 sparklines SVG avec seuils Warn/Crit & profondeur 20/50/100) ;
 * Phase 02 · Agir (catalogue 29 métriques, tiroir seuils avec aperçu live, 4 liens Grafana OBS-01 & export config).
 */
@Component({
  selector: 'exp-supervision-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteKpiStripComponent,
    SuiteBadgeComponent,
    SuiteSparklineComponent,
    SuiteDrawerComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" data-cockpit-phase="state">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.sup.phase-etat' | texte }}</p>

      <rjs-suite-kpi-strip [items]="kpis()" />

      @if (store.alertesCritiques().length > 0) {
        <p class="exp-alert-error" role="alert">
          {{ 'libelle.exp.v2.sup.alerte-critique-bandeau' | texte: { nombre: store.alertesCritiques().length } }}
        </p>
      }

      @if (store.alertesOuvertes().length > 0) {
        <section class="exp-alert-banner" aria-labelledby="exp-sup-alertes-h">
          <header class="exp-panel-head">
            <h2 id="exp-sup-alertes-h" class="exp-panel-title">{{ 'libelle.exp.sup.alertes-titre' | texte }}</h2>
            <rjs-suite-badge
              [label]="'' + store.alertesOuvertes().length"
              [tone]="store.alertesCritiques().length > 0 ? 'danger' : 'warn'"
            />
          </header>
          @for (al of store.alertesOuvertes(); track al.id) {
            <div class="exp-alert-item">
              <div>
                <span class="exp-code">{{ al.ruleCode }}</span>
                <strong> {{ al.summary }}</strong>
                <div class="exp-muted">{{ al.firedAt ?? '—' }} · {{ al.axis }}</div>
              </div>
              <div class="exp-actions">
                <rjs-suite-badge
                  [label]="libelleEtatAlerte(al.severity)"
                  [tone]="al.severity === 'critical' ? 'danger' : 'warn'"
                />
                <rjs-suite-badge
                  [label]="libelleStatutAlerte(al.status)"
                  [tone]="al.status === 'active' ? 'danger' : 'info'"
                />
                @if (al.runbookCode) {
                  <a
                    class="exp-btn"
                    [routerLink]="['/exploitation/incidents']"
                    [queryParams]="{ runbook: al.runbookCode }"
                  >
                    {{ 'libelle.exp.sup.ouvrir-runbook' | texte: { code: al.runbookCode } }}
                  </a>
                }
                <button
                  type="button"
                  class="exp-btn exp-btn-danger"
                  [disabled]="store.actionEnCours() || !!al.linkedTicketId"
                  (click)="escaladerAlerte(al)"
                >
                  {{ 'libelle.exp.v2.sup.escalader-incident' | texte }}
                </button>
                @if (al.linkedTicketId) {
                  <a class="exp-btn" [routerLink]="['/exploitation/incidents']">
                    {{ 'libelle.exp.v2.sup.voir-incident-lie' | texte }}
                  </a>
                }
                @if (al.status === 'active') {
                  <button
                    type="button"
                    class="exp-btn exp-btn-warn"
                    [disabled]="store.actionEnCours()"
                    (click)="store.acquitterAlerte(al.id, al.revision, 'acknowledged')"
                  >
                    {{ 'libelle.exp.sup.acquitter' | texte }}
                  </button>
                }
                <button
                  type="button"
                  class="exp-btn exp-btn-ok"
                  [disabled]="store.actionEnCours()"
                  (click)="store.acquitterAlerte(al.id, al.revision, 'resolved')"
                >
                  {{ 'libelle.exp.sup.resoudre' | texte }}
                </button>
              </div>
            </div>
          }
        </section>
      }

      <div class="exp-panel-head">
        <span class="exp-field-label">{{ 'libelle.exp.v2.sup.profondeur-titre' | texte }}</span>
        <div
          class="exp-tabs"
          role="group"
          [attr.aria-label]="'libelle.exp.v2.sup.profondeur-titre' | texte"
        >
          @for (prof of profondeurs; track prof) {
            <button
              type="button"
              class="exp-tab"
              [class.exp-tab-active]="profondeurSnapshots() === prof"
              [attr.aria-pressed]="profondeurSnapshots() === prof"
              (click)="profondeurSnapshots.set(prof)"
            >
              {{ 'libelle.exp.v2.sup.profondeur-val' | texte: { nombre: prof } }}
            </button>
          }
        </div>
      </div>

      <div class="exp-grid-2">
        <rjs-suite-sparkline
          [label]="'libelle.exp.sup.spark-p95' | texte"
          [points]="serieP95()"
          [unit]="'ms'"
          [tone]="toneSerie('rjs_http_request_duration_ms_p95', 'info')"
          [thresholdWarn]="seuilDe('rjs_http_request_duration_ms_p95', 'warn')"
          [thresholdCrit]="seuilDe('rjs_http_request_duration_ms_p95', 'crit')"
        />
        <rjs-suite-sparkline
          [label]="'libelle.exp.sup.spark-rss' | texte"
          [points]="serieRss()"
          [unit]="'Mo'"
          [tone]="toneSerie('rjs_process_resident_memory_mb', 'accent')"
          [thresholdWarn]="seuilDe('rjs_process_resident_memory_mb', 'warn')"
          [thresholdCrit]="seuilDe('rjs_process_resident_memory_mb', 'crit')"
        />
        <rjs-suite-sparkline
          [label]="'libelle.exp.sup.spark-pg' | texte"
          [points]="seriePgPool()"
          [unit]="'conn'"
          [tone]="toneSerie('rjs_pg_pool_total', 'ok')"
          [thresholdWarn]="seuilDe('rjs_pg_pool_total', 'warn')"
          [thresholdCrit]="seuilDe('rjs_pg_pool_total', 'crit')"
        />
        <rjs-suite-sparkline
          [label]="'libelle.exp.sup.spark-err' | texte"
          [points]="serieErreurs()"
          [unit]="'err'"
          [tone]="toneSerie('rjs_http_errors_5xx_total', 'warn')"
          [thresholdWarn]="seuilDe('rjs_http_errors_5xx_total', 'warn')"
          [thresholdCrit]="seuilDe('rjs_http_errors_5xx_total', 'crit')"
        />
      </div>
    </section>

    <div class="exp-actions">
      <button
        type="button"
        class="exp-btn exp-btn-primary"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="store.capturerMetriques()"
      >
        {{ 'libelle.exp.sup.capturer' | texte }}
      </button>
      <button
        type="button"
        class="exp-btn"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="ouvrirExportConfig()"
      >
        {{ 'libelle.exp.sup.exporter-config' | texte }}
      </button>
    </div>

    <section class="exp-phase" data-cockpit-phase="act">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.sup.phase-agir' | texte }}</p>

      <section class="exp-panel exp-panel-accent" aria-labelledby="exp-sup-cat-h">
        <header class="exp-panel-head">
          <h2 id="exp-sup-cat-h" class="exp-panel-title">{{ 'libelle.exp.sup.catalogue-titre' | texte }}</h2>
          <div class="exp-tabs" role="tablist">
            @for (f of familles; track f.id) {
              <button
                type="button"
                role="tab"
                class="exp-tab"
                [class.exp-tab-active]="familleActive() === f.id"
                [attr.aria-selected]="familleActive() === f.id"
                (click)="familleActive.set(f.id)"
              >
                {{ f.key | texte }}
              </button>
            }
          </div>
        </header>

        <div class="exp-table-wrap">
          <table class="exp-table">
            <thead>
              <tr>
                <th>{{ 'libelle.exp.sup.col-metrique' | texte }}</th>
                <th>{{ 'libelle.exp.sup.col-axe' | texte }}</th>
                <th>{{ 'libelle.exp.sup.col-valeur' | texte }}</th>
                <th>{{ 'libelle.exp.sup.col-seuils' | texte }}</th>
                <th>{{ 'libelle.exp.sup.col-etat' | texte }}</th>
                <th>{{ 'libelle.exp.sup.col-runbook' | texte }}</th>
                <th>{{ 'libelle.exp.inv.col-actions' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (m of metriquesFiltrees(); track m.id) {
                <tr>
                  <td>
                    <span class="exp-code">{{ m.metricName }}</span>
                    <div class="exp-muted">{{ m.family }} · {{ m.comparator }}</div>
                  </td>
                  <td><rjs-suite-badge [label]="m.axis" tone="neutral" /></td>
                  <td>
                    <span class="exp-code">
                      {{ m.evaluation?.metricValue ?? '—' }}
                    </span>
                  </td>
                  <td>
                    <span class="exp-muted">
                      {{ 'libelle.exp.sup.seuil-paire' | texte: {
                        warn: m.warnThreshold ?? '—',
                        crit: m.critThreshold ?? '—'
                      } }}
                    </span>
                  </td>
                  <td>
                    <rjs-suite-badge
                      [label]="libelleEtatAlerte(m.evaluation?.etat ?? 'ok')"
                      [tone]="toneEtat(m.evaluation?.etat ?? 'ok')"
                    />
                  </td>
                  <td>
                    @if (m.runbookCode) {
                      <a
                        class="exp-code"
                        [routerLink]="['/exploitation/incidents']"
                        [queryParams]="{ runbook: m.runbookCode }"
                      >
                        {{ m.runbookCode }}
                      </a>
                    } @else {
                      <span class="exp-muted">—</span>
                    }
                  </td>
                  <td>
                    <button type="button" class="exp-btn" (click)="ouvrirEditionSeuil(m)">
                      {{ 'libelle.exp.sup.modifier-seuils' | texte }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="exp-panel" aria-labelledby="exp-sup-grafana-h">
        <header class="exp-panel-head">
          <h2 id="exp-sup-grafana-h" class="exp-panel-title">{{ 'libelle.exp.v2.sup.grafana-titre' | texte }}</h2>
          <span class="exp-code">{{ grafanaBaseUrl() }}</span>
        </header>
        <div class="exp-actions">
          @for (dash of liensGrafana(); track dash.id) {
            <a
              class="exp-btn"
              [href]="dash.href"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ dash.key | texte }}
            </a>
          }
        </div>
      </section>
    </section>

    <rjs-suite-drawer
      [open]="metriqueEditee() !== null"
      [title]="'libelle.exp.sup.modifier-seuils' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="metriqueEditee.set(null)"
    >
      @if (metriqueEditee(); as met) {
        <div class="exp-form">
          <p class="exp-code">{{ met.metricName }}</p>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.sup.champ-warn' | texte }}</span>
            <input
              id="exp-sup-warn"
              type="number"
              class="exp-input"
              [value]="editWarn()"
              (input)="editWarn.set(inputValue($event))"
            />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.sup.champ-crit' | texte }}</span>
            <input
              id="exp-sup-crit"
              type="number"
              class="exp-input"
              [value]="editCrit()"
              (input)="editCrit.set(inputValue($event))"
            />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.sup.champ-comp' | texte }}</span>
            <select
              id="exp-sup-comp"
              class="exp-select"
              [value]="editComp()"
              (change)="editComp.set(asComparator(inputValue($event)))"
            >
              @for (c of comparateurs; track c) {
                <option [value]="c" [selected]="c === editComp()">{{ c }}</option>
              }
            </select>
          </label>
          <label class="exp-checkbox">
            <input type="checkbox" [checked]="editEnabled()" (change)="editEnabled.set(inputChecked($event))" />
            <span>{{ 'libelle.exp.sup.champ-active' | texte }}</span>
          </label>
          <div class="exp-check-row" aria-live="polite">
            <span class="exp-field-label">{{ 'libelle.exp.v2.sup.apercu-seuil' | texte }}</span>
            @if (apercuSeuil(); as prev) {
              <rjs-suite-badge [label]="libelleEtatAlerte(prev)" [tone]="toneEtat(prev)" />
            } @else {
              <span class="exp-muted">{{ 'libelle.exp.v2.sup.apercu-indisponible' | texte }}</span>
            }
          </div>
          <div class="exp-actions">
            <button
              type="button"
              class="exp-btn exp-btn-primary"
              [disabled]="store.actionEnCours()"
              (click)="enregistrerSeuil()"
            >
              {{ 'libelle.commun.enregistrer' | texte }}
            </button>
            <button type="button" class="exp-btn" (click)="metriqueEditee.set(null)">
              {{ 'libelle.commun.annuler' | texte }}
            </button>
          </div>
        </div>
      }
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="tiroirExport()"
      [title]="'libelle.exp.sup.config-titre' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirExport.set(false)"
    >
      @if (store.configExport(); as cfg) {
        <div class="exp-form">
          <div class="exp-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="exp-tab"
              [class.exp-tab-active]="ongletExport() === 'prom'"
              [attr.aria-selected]="ongletExport() === 'prom'"
              (click)="ongletExport.set('prom')"
            >
              {{ 'libelle.exp.sup.config-prom' | texte }}
            </button>
            <button
              type="button"
              role="tab"
              class="exp-tab"
              [class.exp-tab-active]="ongletExport() === 'alerts'"
              [attr.aria-selected]="ongletExport() === 'alerts'"
              (click)="ongletExport.set('alerts')"
            >
              {{ 'libelle.exp.sup.config-alerts' | texte }}
            </button>
            <button
              type="button"
              role="tab"
              class="exp-tab"
              [class.exp-tab-active]="ongletExport() === 'grafana'"
              [attr.aria-selected]="ongletExport() === 'grafana'"
              (click)="ongletExport.set('grafana')"
            >
              {{ 'libelle.exp.sup.config-grafana' | texte }}
            </button>
          </div>
          <pre class="exp-pre">{{ contenuExportActif() }}</pre>
        </div>
      }
    </rjs-suite-drawer>
  `,
})
export class ExpSupervisionPage {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  protected readonly familles = FAMILLES;
  protected readonly comparateurs = COMPARATEURS;
  protected readonly profondeurs = PROFONDEURS;

  protected readonly familleActive = signal<string>('toutes');
  protected readonly profondeurSnapshots = signal<20 | 50 | 100>(20);
  protected readonly metriqueEditee = signal<ExpMetricDefRow | null>(null);
  protected readonly editWarn = signal('');
  protected readonly editCrit = signal('');
  protected readonly editComp = signal<ExpMetricComparator>('gt');
  protected readonly editEnabled = signal(true);

  protected readonly tiroirExport = signal(false);
  protected readonly ongletExport = signal<'prom' | 'alerts' | 'grafana'>('prom');

  protected readonly snapshotsChrono = computed(() =>
    [...this.store.snapshots()].slice(0, this.profondeurSnapshots()).reverse(),
  );
  protected readonly serieP95 = computed(() => this.snapshotsChrono().map((s) => s.p95Ms));
  protected readonly serieRss = computed(() => this.snapshotsChrono().map((s) => s.rssMb));
  protected readonly seriePgPool = computed(() => this.snapshotsChrono().map((s) => s.pgPoolTotal));
  protected readonly serieErreurs = computed(() => this.snapshotsChrono().map((s) => s.http5xxTotal));

  protected readonly grafanaBaseUrl = computed(() =>
    baseGrafanaPour(this.store.instanceCourante()?.baseUrl),
  );

  protected readonly liensGrafana = computed(() => {
    const base = this.grafanaBaseUrl();
    return GRAFANA_DASHBOARDS.map((d) => ({
      id: d.id,
      key: d.key,
      href: `${base}/d/${d.uid}`,
    }));
  });

  protected readonly apercuSeuil = computed<'ok' | 'warning' | 'critical' | null>(() => {
    const met = this.metriqueEditee();
    if (!met) return null;
    if (!this.editEnabled()) return 'ok';
    const val = met.evaluation?.metricValue ?? null;
    if (val === null) return null;
    const comp = this.editComp();
    const crit = parseSeuilOptionnel(this.editCrit());
    const warn = parseSeuilOptionnel(this.editWarn());
    if (crit !== null && franchitSeuil(val, crit, comp)) return 'critical';
    if (warn !== null && franchitSeuil(val, warn, comp)) return 'warning';
    return 'ok';
  });

  protected readonly metriquesFiltrees = computed(() => {
    const fam = this.familleActive();
    const toutes = this.store.catalogueMetriques();
    return fam === 'toutes' ? toutes : toutes.filter((m) => m.family === fam);
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const ouvertes = this.store.alertesOuvertes().length;
    const critiques = this.store.alertesCritiques().length;
    const dernier = this.store.snapshots()[0] ?? null;
    const listenOk = dernier ? dernier.pgListenOk : true;
    return [
      {
        id: 'alertes',
        label: texteDuSite('libelle.exp.sup.kpi-alertes'),
        value: ouvertes,
        tone: critiques > 0 ? 'danger' : ouvertes > 0 ? 'warn' : 'ok',
      },
      {
        id: 'snapshots',
        label: texteDuSite('libelle.exp.sup.kpi-snapshots'),
        value: this.store.snapshots().length,
        tone: 'info',
      },
      {
        id: 'catalogue',
        label: texteDuSite('libelle.exp.sup.kpi-catalogue'),
        value: this.store.catalogueMetriques().length,
        tone: 'accent',
      },
      {
        id: 'listen',
        label: texteDuSite('libelle.exp.sup.kpi-listen'),
        value: listenOk
          ? texteDuSite('libelle.exp.sup.listen-ok')
          : texteDuSite('libelle.exp.sup.listen-ko'),
        tone: listenOk ? 'ok' : 'danger',
      },
    ];
  });

  protected readonly contenuExportActif = computed(() => {
    const cfg = this.store.configExport();
    if (!cfg) return '';
    const tab = this.ongletExport();
    if (tab === 'alerts') return cfg.alertsForecastYml;
    if (tab === 'grafana') return cfg.grafanaDashboardJson;
    return cfg.prometheusYml;
  });

  protected seuilDe(metricName: string, kind: 'warn' | 'crit'): number | null {
    const item = this.store.catalogueMetriques().find((m) => m.metricName === metricName);
    if (!item) return null;
    return kind === 'warn' ? item.warnThreshold : item.critThreshold;
  }

  protected toneSerie(metricName: string, fallback: SuiteTone): SuiteTone {
    const item = this.store.catalogueMetriques().find((m) => m.metricName === metricName);
    const etat = item?.evaluation?.etat;
    if (etat === 'critical') return 'danger';
    if (etat === 'warning') return 'warn';
    return fallback;
  }

  protected toneEtat(etat: string): SuiteTone {
    if (etat === 'critical') return 'danger';
    if (etat === 'warning') return 'warn';
    return 'ok';
  }

  protected libelleEtatAlerte(etat: string): string {
    if (etat === 'critical') return texteDuSite('libelle.exp.sup.etat-critical');
    if (etat === 'warning') return texteDuSite('libelle.exp.sup.etat-warning');
    return texteDuSite('libelle.exp.sup.etat-ok');
  }

  protected libelleStatutAlerte(status: string): string {
    if (status === 'acknowledged') return texteDuSite('libelle.exp.sup.statut-acquittee');
    if (status === 'resolved') return texteDuSite('libelle.exp.sup.statut-resolue');
    return texteDuSite('libelle.exp.sup.statut-active');
  }

  protected asComparator(val: string): ExpMetricComparator {
    return val === 'lt' || val === 'eq' ? val : 'gt';
  }

  protected ouvrirEditionSeuil(m: ExpMetricDefRow): void {
    this.metriqueEditee.set(m);
    this.editWarn.set(m.warnThreshold === null ? '' : String(m.warnThreshold));
    this.editCrit.set(m.critThreshold === null ? '' : String(m.critThreshold));
    this.editComp.set(m.comparator);
    this.editEnabled.set(m.enabled);
  }

  protected async escaladerAlerte(al: ExpAlertRow): Promise<void> {
    const res = await this.store.escaladerAlerteEnIncident(al.id);
    if (res) {
      this.store.notifier({
        text: texteDuSite('libelle.exp.v2.sup.escalade-ok', { code: res.incident.code }),
        link: '/exploitation/incidents',
        linkLabel: texteDuSite('libelle.exp.v2.sup.voir-incident-lie'),
      });
    }
  }

  protected async enregistrerSeuil(): Promise<void> {
    const met = this.metriqueEditee();
    if (!met) return;
    const ok = await this.store.modifierSeuilsMetrique(met.id, met.revision, {
      warnThreshold: parseSeuilOptionnel(this.editWarn()),
      critThreshold: parseSeuilOptionnel(this.editCrit()),
      comparator: this.editComp(),
      enabled: this.editEnabled(),
    });
    if (ok) this.metriqueEditee.set(null);
  }

  protected async ouvrirExportConfig(): Promise<void> {
    const res = await this.store.exporterConfigMonitoring();
    if (res) {
      this.ongletExport.set('prom');
      this.tiroirExport.set(true);
    }
  }
}
