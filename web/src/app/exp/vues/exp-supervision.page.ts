import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteCommandComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFigurePipe,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteSparklineComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  suiteAddress,
  suiteNumber,
  suiteState,
  suiteStateOptions,
  type SuiteKpi,
  type SuiteTabItem,
  type SuiteText,
  type SuiteTone,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';
import type { ExpAlertRow, ExpMetricComparator, ExpMetricDefRow, ExpSnapshotRow } from '../tampon/exp.types';

const FAMILLES: readonly SuiteTabItem[] = [
  { id: 'toutes', key: 'libelle.exp.sup.famille-toutes' },
  ...suiteStateOptions(EXP_ETATS.famille).map(({ value, key }) => ({ id: value, key })),
];

/** Combien d'instantanés chaque courbe montre. */
const PROFONDEURS = ['20', '50', '100'] as const;

/** Les quatre mesures suivies de près. Leur teinte par défaut cède la place à l'état de leur règle d'alerte. */
const COURBES: readonly {
  readonly metrique: string;
  readonly key: SuiteText;
  readonly unite: string;
  readonly tone: SuiteTone;
  readonly valeur: (snapshot: ExpSnapshotRow) => number;
}[] = [
  { metrique: 'rjs_http_request_duration_ms_p95', key: 'libelle.exp.sup.spark-p95', unite: 'ms', tone: 'info', valeur: (s) => s.p95Ms },
  { metrique: 'rjs_process_resident_memory_mb', key: 'libelle.exp.sup.spark-rss', unite: 'Mo', tone: 'accent', valeur: (s) => s.rssMb },
  { metrique: 'rjs_pg_pool_total', key: 'libelle.exp.sup.spark-pg', unite: 'conn', tone: 'ok', valeur: (s) => s.pgPoolTotal },
  { metrique: 'rjs_http_errors_5xx_total', key: 'libelle.exp.sup.spark-err', unite: 'err', tone: 'warn', valeur: (s) => s.http5xxTotal },
];

const GRAFANA_DASHBOARDS: readonly { id: string; uid: string; key: SuiteText }[] = [
  { id: 'exec', uid: 'rjs-forecast-04-slo', key: 'libelle.exp.v2.sup.grafana-exec' },
  { id: 'chub', uid: 'rjs-forecast-01-chub', key: 'libelle.exp.v2.sup.grafana-chub' },
  { id: 'pg', uid: 'rjs-forecast-02-pg17-lru', key: 'libelle.exp.v2.sup.grafana-pg' },
  { id: 'mco', uid: 'rjs-forecast-03-mco', key: 'libelle.exp.v2.sup.grafana-mco' },
];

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

/** Outil « Supervision » : ce qui alerte maintenant, les courbes des dernières mesures et les seuils qui déclenchent. */
@Component({
  selector: 'exp-supervision-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteCommandComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFigurePipe,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMomentPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteSparklineComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteTabsComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />

        @if (store.alertesCritiques().length > 0) {
          <p class="suite-alert suite-alert-error" role="alert">
            {{ 'libelle.exp.v2.sup.alerte-critique-bandeau' | texte: { nombre: store.alertesCritiques().length } }}
          </p>
        }

        @if (store.alertesOuvertes().length > 0) {
          <rjs-suite-panel [title]="'libelle.exp.sup.alertes-titre' | texte" accent>
            <rjs-suite-badge
              panelActions
              [label]="'' + store.alertesOuvertes().length"
              [tone]="store.alertesCritiques().length > 0 ? 'danger' : 'warn'"
            />
            @for (al of store.alertesOuvertes(); track al.id) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ al.ruleCode }}</span>
                  <strong>{{ al.summary }}</strong>
                  <div class="suite-muted">{{ al.firedAt | suiteMoment }} · {{ al.axis | suiteState: etats.axe }}</div>
                </div>
                <div class="suite-actions">
                  <rjs-suite-state [of]="etats.mesure" [value]="al.severity" />
                  <rjs-suite-state [of]="etats.alerte" [value]="al.status" />
                  @if (al.runbookCode) {
                    <a class="suite-btn" [routerLink]="'exp-incidents' | suiteLink" [queryParams]="{ runbook: al.runbookCode }">
                      {{ 'libelle.exp.sup.ouvrir-runbook' | texte: { code: al.runbookCode } }}
                    </a>
                  }
                  <button
                    type="button"
                    class="suite-btn suite-btn-danger"
                    [disabled]="store.actionEnCours() || !!al.linkedTicketId"
                    (click)="escaladerAlerte(al)"
                  >
                    {{ 'libelle.exp.v2.sup.escalader-incident' | texte }}
                  </button>
                  @if (al.linkedTicketId) {
                    <a class="suite-btn" [routerLink]="'exp-incidents' | suiteLink">
                      {{ 'libelle.exp.v2.sup.voir-incident-lie' | texte }}
                    </a>
                  }
                  @if (al.status === 'active') {
                    <button
                      type="button"
                      class="suite-btn suite-btn-warn"
                      [disabled]="store.actionEnCours()"
                      (click)="store.acquitterAlerte(al.id, al.revision, 'acknowledged')"
                    >
                      {{ 'libelle.exp.sup.acquitter' | texte }}
                    </button>
                  }
                  <button
                    type="button"
                    class="suite-btn suite-btn-ok"
                    [disabled]="store.actionEnCours()"
                    (click)="store.acquitterAlerte(al.id, al.revision, 'resolved')"
                  >
                    {{ 'libelle.exp.sup.resoudre' | texte }}
                  </button>
                </div>
              </div>
            }
          </rjs-suite-panel>
        }

        <rjs-suite-panel [title]="'libelle.exp.v2.sup.courbes-titre' | texte">
          <rjs-suite-tabs
            panelActions
            [label]="'libelle.exp.v2.sup.profondeur-titre' | texte"
            [tabs]="profondeurs()"
            [(active)]="profondeurSnapshots"
          />
          <div class="suite-grid-2">
            @for (courbe of courbes(); track courbe.metrique) {
              <rjs-suite-sparkline
                [label]="courbe.key | texte"
                [points]="courbe.points"
                [unit]="courbe.unite"
                [tone]="courbe.tone"
                [thresholdWarn]="courbe.seuilWarn"
                [thresholdCrit]="courbe.seuilCrit"
              />
            }
          </div>
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button
            type="button"
            class="suite-btn suite-btn-primary"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="store.capturerMetriques()"
          >
            {{ 'libelle.exp.sup.capturer' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="ouvrirExportConfig()">
            {{ 'libelle.exp.sup.exporter-config' | texte }}
          </button>
        </ng-container>

        <rjs-suite-panel [title]="'libelle.exp.sup.catalogue-titre' | texte" accent>
          <rjs-suite-tabs [tabs]="familles" [(active)]="familleActive" />

          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.exp.sup.col-metrique' | texte }}</th>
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
                      <span class="suite-code">{{ m.metricName }}</span>
                      <div class="suite-muted">
                        {{ m.family | suiteState: etats.famille }} · {{ m.axis | suiteState: etats.axe }} · {{ m.comparator | suiteState: etats.comparateur }}
                      </div>
                    </td>
                    <td class="suite-figure">{{ m.evaluation?.metricValue | suiteFigure }}</td>
                    <td class="suite-figure">
                      {{ 'libelle.exp.sup.seuil-paire' | texte: { warn: (m.warnThreshold | suiteFigure), crit: (m.critThreshold | suiteFigure) } }}
                    </td>
                    <td><rjs-suite-state [of]="etats.mesure" [value]="m.evaluation?.etat ?? 'ok'" /></td>
                    <td>
                      @if (m.runbookCode) {
                        <a class="suite-code" [routerLink]="'exp-incidents' | suiteLink" [queryParams]="{ runbook: m.runbookCode }">
                          {{ m.runbookCode }}
                        </a>
                      } @else {
                        <span class="suite-muted">—</span>
                      }
                    </td>
                    <td>
                      <button type="button" class="suite-btn" (click)="ouvrirEditionSeuil(m)">
                        {{ 'libelle.exp.sup.modifier-seuils' | texte }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </rjs-suite-panel>

        <rjs-suite-panel [title]="'libelle.exp.v2.sup.grafana-titre' | texte">
          <span panelActions class="suite-code">{{ grafanaBaseUrl() }}</span>
          <div class="suite-actions">
            @for (dash of liensGrafana(); track dash.id) {
              <a class="suite-btn" [href]="dash.href" target="_blank" rel="noopener noreferrer">{{ dash.key | texte }}</a>
            }
          </div>
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="metriqueEditee() !== null"
        [title]="'libelle.exp.sup.modifier-seuils' | texte"
        [subtitle]="metriqueEditee()?.metricName ?? ''"
        [error]="store.erreur()"
        (closed)="metriqueEditee.set(null)"
      >
        @if (metriqueEditee()) {
          <div class="suite-form">
            <rjs-suite-field name="exp-sup-warn" kind="number" [label]="'libelle.exp.sup.champ-warn' | texte" [(value)]="editWarn" />
            <rjs-suite-field name="exp-sup-crit" kind="number" [label]="'libelle.exp.sup.champ-crit' | texte" [(value)]="editCrit" />
            <rjs-suite-field name="exp-sup-comp" [label]="'libelle.exp.sup.champ-comp' | texte" [options]="comparateurs" [(value)]="editComp" />
            <rjs-suite-check [label]="'libelle.exp.sup.champ-active' | texte" [(checked)]="editEnabled" />
            <div class="suite-row" aria-live="polite">
              <span class="suite-field-label">{{ 'libelle.exp.v2.sup.apercu-seuil' | texte }}</span>
              @if (apercuSeuil(); as prev) {
                <rjs-suite-state [of]="etats.mesure" [value]="prev" />
              } @else {
                <span class="suite-muted">{{ 'libelle.exp.v2.sup.apercu-indisponible' | texte }}</span>
              }
            </div>
          </div>
        }
        <rjs-suite-submit drawerActions [disabled]="store.actionEnCours()" (save)="enregistrerSeuil()" (cancelled)="metriqueEditee.set(null)" />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="tiroirExport()"
        [title]="'libelle.exp.sup.config-titre' | texte"
        (closed)="tiroirExport.set(false)"
      >
        @if (store.configExport()) {
          <rjs-suite-tabs [tabs]="ongletsExport" [(active)]="ongletExport" />
          <rjs-suite-command [text]="contenuExportActif()" />
        }
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpSupervisionPage {
  protected readonly store = inject(ExpStore);
  protected readonly etats = EXP_ETATS;
  protected readonly familles = FAMILLES;
  protected readonly comparateurs = suiteStateOptions(EXP_ETATS.comparateur);
  protected readonly profondeurs = computed<SuiteTabItem<(typeof PROFONDEURS)[number]>[]>(() =>
    PROFONDEURS.map((nombre) => ({ id: nombre, label: texteDuSite('libelle.exp.v2.sup.profondeur-val', { nombre }) })),
  );

  protected readonly familleActive = signal('toutes');
  protected readonly profondeurSnapshots = signal<(typeof PROFONDEURS)[number]>('20');
  protected readonly metriqueEditee = signal<ExpMetricDefRow | null>(null);
  protected readonly editWarn = signal('');
  protected readonly editCrit = signal('');
  protected readonly editComp = signal<ExpMetricComparator>('gt');
  protected readonly editEnabled = signal(true);

  protected readonly tiroirExport = signal(false);
  protected readonly ongletsExport: readonly SuiteTabItem<'prom' | 'alerts' | 'grafana'>[] = [
    { id: 'prom', key: 'libelle.exp.sup.config-prom' },
    { id: 'alerts', key: 'libelle.exp.sup.config-alerts' },
    { id: 'grafana', key: 'libelle.exp.sup.config-grafana' },
  ];
  protected readonly ongletExport = signal<'prom' | 'alerts' | 'grafana'>('prom');

  protected readonly courbes = computed(() => {
    const instantanes = this.store.snapshots().slice(0, +this.profondeurSnapshots()).reverse();
    const regles = this.store.catalogueMetriques();
    return COURBES.map(({ metrique, key, unite, tone, valeur }) => {
      const regle = regles.find((m) => m.metricName === metrique);
      const etat = regle?.evaluation?.etat ?? 'ok';
      return {
        metrique, key, unite,
        points: instantanes.map(valeur),
        tone: etat === 'ok' ? tone : suiteState(EXP_ETATS.mesure, etat).tone,
        seuilWarn: regle?.warnThreshold ?? null,
        seuilCrit: regle?.critThreshold ?? null,
      };
    });
  });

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
    const crit = suiteNumber(this.editCrit());
    const warn = suiteNumber(this.editWarn());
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
        link: suiteAddress('exp-incidents'),
        linkLabel: texteDuSite('libelle.exp.v2.sup.voir-incident-lie'),
      });
    }
  }

  protected async enregistrerSeuil(): Promise<void> {
    const met = this.metriqueEditee();
    if (!met) return;
    const ok = await this.store.modifierSeuilsMetrique(met.id, met.revision, {
      warnThreshold: suiteNumber(this.editWarn()),
      critThreshold: suiteNumber(this.editCrit()),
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
