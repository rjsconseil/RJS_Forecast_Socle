import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteCopyComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFigurePipe,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteLinks,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteSparklineComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  suiteAddress,
  suiteFigure,
  suiteNumber,
  suiteState,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { mesureDeBanc } from '../tampon/exp.mesures';
import { ExpStore } from '../tampon/exp.store';
import type { ExpBaselineRow, ExpBenchKind, ExpCapacityRecommendation } from '../tampon/exp.types';

const PRESETS_CAPACITE: readonly { code: 'T1' | 'T2' | 'T3' | 'T4'; users: number; opsTotal: number; replicas: number }[] = [
  { code: 'T1', users: 3, opsTotal: 20000, replicas: 1 },
  { code: 'T2', users: 20, opsTotal: 150000, replicas: 2 },
  { code: 'T3', users: 100, opsTotal: 750000, replicas: 3 },
  { code: 'T4', users: 600, opsTotal: 5500000, replicas: 8 },
];

/**
 * Outil « Performances » : les mesures face à leurs références, la santé de PostgreSQL, et la taille d'installation à
 * prévoir. Le simulateur remet son résultat à l'outil « Installation » sous la forme d'un brouillon de fichier YAML.
 */
@Component({
  selector: 'exp-performances-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteBadgeComponent,
    SuiteCopyComponent,
    SuiteDrawerComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteFigurePipe,
    SuiteGaugeComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteSparklineComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpisSql()" />

        @if (alertePerformanceActive()) {
          <p class="suite-alert suite-alert-warn" role="alert">
            {{ 'libelle.exp.v2.sup.perf-alerte-bandeau' | texte }}
          </p>
        }

        @if (seriesBaselines().length > 0) {
          <rjs-suite-panel [title]="'libelle.exp.v2.sup.comparateur-titre' | texte" accent>
            <div class="suite-grid-cards">
              @for (serie of seriesBaselines(); track serie.baseline.id) {
                <rjs-suite-sparkline
                  [label]="serie.baseline.benchKind | suiteState: etats.banc"
                  [points]="serie.points"
                  [valueText]="serie.derniere"
                  [tone]="serie.tone"
                  [thresholdWarn]="serie.baseline.referenceVal"
                  [hint]="'libelle.exp.v2.sup.comparateur-ref' | texte: { reference: serie.reference }"
                />
              }
            </div>
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button
            type="button"
            class="suite-btn suite-btn-primary"
            [disabled]="store.actionEnCours() || !store.instanceId()"
            (click)="tiroirImport.set(true)"
          >
            {{ 'libelle.exp.perf.importer-banc' | texte }}
          </button>
          <rjs-suite-copy [text]="campagnesJson()" [label]="'libelle.exp.v2.sup.copier-json-bancs' | texte" />
        </ng-container>

        <rjs-suite-panel [title]="'libelle.exp.perf.baselines-titre' | texte">
          <div class="suite-table-wrap">
            <table class="suite-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.exp.perf.col-banc' | texte }}</th>
                  <th>{{ 'libelle.exp.perf.col-reference' | texte }}</th>
                  <th>{{ 'libelle.exp.perf.col-tolerance' | texte }}</th>
                  <th>{{ 'libelle.exp.inv.col-actions' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (bl of store.baselines(); track bl.id) {
                  <tr>
                    <td>
                      <strong>{{ bl.benchKind | suiteState: etats.banc }}</strong>
                      <div class="suite-code">{{ bl.metricKey }}</div>
                    </td>
                    <td class="suite-figure">{{ mesure(bl.referenceVal, bl.unit) }}</td>
                    <td class="suite-figure">{{ bl.regressionPctLimit | pct }}</td>
                    <td>
                      <button type="button" class="suite-btn" (click)="ouvrirEditionBaseline(bl)">
                        {{ 'libelle.exp.perf.modifier-baseline' | texte }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </rjs-suite-panel>

        <rjs-suite-panel [title]="'libelle.exp.perf.bancs-titre' | texte">
          @if (store.bancs().length === 0) {
            <p class="suite-muted">{{ 'libelle.exp.perf.aucun-banc' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.perf.col-banc' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-mesure' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-ecart' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-verdict' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-commit' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (b of store.bancs(); track b.id) {
                    <tr>
                      <td>
                        <strong>{{ b.benchKind | suiteState: etats.banc }}</strong>
                        @if (b.notes) {
                          <div class="suite-muted">{{ b.notes }}</div>
                        }
                      </td>
                      <td class="suite-figure">{{ mesure(b.measuredVal, unites()[b.benchKind] ?? '') }}</td>
                      <td class="suite-figure">{{ b.comparaison?.ecartPct | pct }}</td>
                      <td><rjs-suite-state [of]="etats.verdict" [value]="b.status" /></td>
                      <td><span class="suite-code">{{ b.commitSha || '—' }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </rjs-suite-panel>

        @if (store.sqlSante()?.live; as live) {
          <rjs-suite-panel [title]="'libelle.exp.perf.sql-titre' | texte">
            <ng-container panelActions>
              <a class="suite-btn suite-btn-ok" [routerLink]="'programme-exploitation' | suiteLink">
                {{ 'libelle.exp.v2.sup.mvcc-nettoyer' | texte }}
              </a>
              <a class="suite-btn" [routerLink]="'exp-incidents' | suiteLink" [queryParams]="{ runbook: 'I-09' }">
                {{ 'libelle.exp.v2.sup.mvcc-runbook-i09' | texte }}
              </a>
            </ng-container>
            <rjs-suite-gauge
              [label]="'libelle.exp.perf.sql-cache-hit' | texte"
              [value]="live.cacheHitPct"
              [target]="99"
              [formattedValue]="live.cacheHitPct | pct"
              [hint]="'libelle.exp.perf.sql-cache-hint' | texte: { taille: (live.dbSizeMb | suiteFigure) }"
              [tone]="live.cacheHitPct >= 99 ? 'ok' : live.cacheHitPct >= 95 ? 'warn' : 'danger'"
            />
            <h3 class="suite-subtitle">{{ 'libelle.exp.perf.bloat-titre' | texte }}</h3>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.perf.col-table' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-schema' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-live' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-dead' | texte }}</th>
                    <th>{{ 'libelle.exp.perf.col-taille' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of live.topBloat.slice(0, 8); track t.schemaname + '.' + t.relname) {
                    <tr>
                      <td><span class="suite-code">{{ t.relname }}</span></td>
                      <td>{{ t.schemaname }}</td>
                      <td class="suite-figure">{{ t.liveTuples | suiteFigure }}</td>
                      <td class="suite-figure">{{ t.deadTuples | suiteFigure }}</td>
                      <td class="suite-figure">{{ 'libelle.exp.perf.kpi-taille-val' | texte: { mo: (t.totalSizeMb | suiteFigure) } }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        <rjs-suite-panel [title]="'libelle.exp.perf.reqid-titre' | texte">
          <div class="suite-inline-form">
            <rjs-suite-field name="exp-perf-reqid-input" [label]="'libelle.exp.perf.reqid-champ' | texte" [placeholder]="'libelle.exp.perf.reqid-placeholder' | texte" [(value)]="reqIdQuery" />
            <button
              type="button"
              class="suite-btn suite-btn-primary"
              [disabled]="store.actionEnCours()"
              (click)="store.rechercherReqId(reqIdQuery())"
            >
              {{ 'libelle.exp.perf.reqid-rechercher' | texte }}
            </button>
          </div>

          @if (store.reqIdResult(); as reqRes) {
            <p class="suite-code">{{ reqRes.applicationNamePattern }}</p>
            @for (a of reqRes.activitesPg; track a.pid) {
              <div class="suite-row">
                <div>
                  <span class="suite-code">{{ a.applicationName || ('#' + a.pid) }}</span>
                  <div class="suite-muted">{{ a.queryPreview }}</div>
                </div>
                <rjs-suite-badge [label]="a.state" tone="info" />
              </div>
            } @empty {
              <p class="suite-muted">{{ 'libelle.exp.perf.reqid-aucun' | texte }}</p>
            }
          }
        </rjs-suite-panel>

        <rjs-suite-panel [title]="'libelle.exp.perf.sim-titre' | texte" accent>
          <ng-container panelActions>
            @for (pr of presets; track pr.code) {
              <button type="button" class="suite-btn" (click)="appliquerPreset(pr)">{{ pr.code }}</button>
            }
          </ng-container>

          <div class="suite-inline-form">
            <rjs-suite-field name="exp-sim-users" kind="number" [label]="'libelle.exp.perf.sim-users' | texte" [(value)]="simUsers" />
            <rjs-suite-field name="exp-sim-ops" kind="number" [label]="'libelle.exp.perf.sim-ops' | texte" [(value)]="simOps" />
            <rjs-suite-field name="exp-sim-replicas" kind="number" [label]="'libelle.exp.perf.sim-replicas' | texte" [(value)]="simReplicas" />
            <button type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours()" (click)="lancerSimulation()">
              {{ 'libelle.exp.perf.sim-lancer' | texte }}
            </button>
          </div>

          @if (store.capaciteResult()?.recommandation; as rec) {
            <rjs-suite-facts [items]="recommandation()" />
            <div class="suite-actions">
              <button type="button" class="suite-btn suite-btn-ok" (click)="genererBrouillonYaml(rec)">
                {{ 'libelle.exp.v2.sup.generer-yaml-capacite' | texte }}
              </button>
            </div>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="tiroirImport()"
        [title]="'libelle.exp.perf.importer-banc' | texte"
        [error]="store.erreur()"
        (closed)="tiroirImport.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-bench-kind" [label]="'libelle.exp.perf.champ-bench-kind' | texte" [options]="bancs" [(value)]="impKind" />
          <rjs-suite-field name="exp-bench-sha" [label]="'libelle.exp.perf.champ-commit' | texte" [(value)]="impSha" />
          <rjs-suite-field name="exp-bench-val" kind="number" [label]="'libelle.exp.perf.champ-mesure' | texte" [(value)]="impVal" />
          <rjs-suite-field name="exp-bench-json" kind="code" [label]="'libelle.exp.perf.champ-json' | texte" [(value)]="impJson" />
          <rjs-suite-field name="exp-bench-notes" [label]="'libelle.exp.perf.champ-notes' | texte" [(value)]="impNotes" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="store.actionEnCours()" (save)="soumettreImportBanc()" (cancelled)="tiroirImport.set(false)" />
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="baselineEditee() !== null"
        [title]="'libelle.exp.perf.modifier-baseline' | texte"
        [subtitle]="baselineEditee()?.metricKey ?? ''"
        [error]="store.erreur()"
        (closed)="baselineEditee.set(null)"
      >
        @if (baselineEditee(); as bl) {
          <div class="suite-form">
            <p>{{ bl.benchKind | suiteState: etats.banc }}</p>
            <rjs-suite-field name="exp-bl-ref" kind="number" [label]="'libelle.exp.perf.champ-ref' | texte" [(value)]="editRefVal" />
            <rjs-suite-field name="exp-bl-limit" kind="number" [label]="'libelle.exp.perf.champ-limit' | texte" [(value)]="editLimitPct" />
          </div>
        }
        <rjs-suite-submit drawerActions [disabled]="store.actionEnCours()" (save)="enregistrerBaseline()" (cancelled)="baselineEditee.set(null)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpPerformancesPage implements OnInit {
  protected readonly store = inject(ExpStore);
  private readonly links = inject(SuiteLinks);
  protected readonly etats = EXP_ETATS;
  protected readonly bancs = suiteStateOptions(EXP_ETATS.banc);
  protected readonly presets = PRESETS_CAPACITE;
  protected readonly mesure = mesureDeBanc;

  protected readonly reqIdQuery = signal('');
  protected readonly simUsers = signal('20');
  protected readonly simOps = signal('150000');
  protected readonly simReplicas = signal('2');

  protected readonly tiroirImport = signal(false);
  protected readonly impKind = signal<ExpBenchKind>('volumetrie_10k');
  protected readonly impSha = signal('');
  protected readonly impVal = signal('');
  protected readonly impJson = signal('');
  protected readonly impNotes = signal('');

  protected readonly baselineEditee = signal<ExpBaselineRow | null>(null);
  protected readonly editRefVal = signal('');
  protected readonly editLimitPct = signal('');

  protected readonly alertePerformanceActive = computed(() => {
    const cacheHit = this.store.sqlSante()?.live?.cacheHitPct ?? 100;
    return this.store.regressionsCount() > 0 || cacheHit < 98;
  });

  protected readonly seriesBaselines = computed(() => {
    const bancs = this.store.bancs();
    return this.store.baselines().map((bl) => {
      const historique = bancs
        .filter((b) => b.benchKind === bl.benchKind)
        .slice(0, 10)
        .reverse();
      const dernier = historique.at(-1) ?? null;
      return {
        baseline: bl,
        reference: mesureDeBanc(bl.referenceVal, bl.unit),
        points: historique.map((b) => b.measuredVal),
        derniere: dernier ? mesureDeBanc(dernier.measuredVal, bl.unit) : '',
        tone: dernier ? suiteState(EXP_ETATS.verdict, dernier.status).tone : ('info' as const),
      };
    });
  });

  /** L'unité de chaque banc, tirée de sa référence. */
  protected readonly unites = computed<Partial<Record<ExpBenchKind, string>>>(() =>
    Object.fromEntries(this.store.baselines().map((bl) => [bl.benchKind, bl.unit])));

  protected readonly kpisSql = computed<SuiteKpi[]>(() => {
    const live = this.store.sqlSante()?.live;
    if (!live) return [];
    return [
      {
        id: 'cacheHit',
        label: texteDuSite('libelle.exp.perf.sql-cache-hit'),
        value: percentText(live.cacheHitPct),
        tone: live.cacheHitPct >= 99 ? 'ok' : live.cacheHitPct >= 95 ? 'warn' : 'danger',
      },
      {
        id: 'conns',
        label: texteDuSite('libelle.exp.perf.kpi-conns'),
        value: texteDuSite('libelle.exp.perf.kpi-conns-val', { actives: live.activeConns, max: live.maxConns }),
        tone: 'info',
      },
      {
        id: 'dead',
        label: texteDuSite('libelle.exp.perf.kpi-dead'),
        value: live.deadTuplesTotal,
        tone: live.deadTuplesTotal > 50000 ? 'warn' : 'ok',
      },
      {
        id: 'size',
        label: texteDuSite('libelle.exp.perf.kpi-taille'),
        value: texteDuSite('libelle.exp.perf.kpi-taille-val', { mo: suiteFigure(live.dbSizeMb) }),
        tone: 'accent',
      },
    ];
  });

  /** Les campagnes relevées, prêtes à coller dans un compte rendu. */
  protected readonly campagnesJson = computed(() => (this.store.bancs().length ? JSON.stringify(this.store.bancs(), null, 2) : ''));

  /** Ce que le simulateur recommande, tel que la base l'a calculé. */
  protected readonly recommandation = computed<SuiteFact[]>(() => {
    const rec = this.store.capaciteResult()?.recommandation;
    if (!rec) return [];
    return [
      { label: texteDuSite('libelle.exp.perf.sim-profil'), value: rec.profil },
      { label: texteDuSite('libelle.exp.perf.sim-api'), value: rec.instancesApi },
      { label: texteDuSite('libelle.exp.perf.sim-ram'), value: rec.ramTotaleGo },
      { label: texteDuSite('libelle.exp.perf.sim-maxconn'), value: rec.maxConnections },
      { label: texteDuSite('libelle.exp.perf.sim-pool'), value: rec.soclePgPool },
      { label: texteDuSite('libelle.exp.perf.sim-cache'), value: rec.soclePartitionCache },
      { label: texteDuSite('libelle.exp.perf.sim-buffers'), value: rec.sharedBuffersMb },
      { label: texteDuSite('libelle.exp.perf.sim-workmem'), value: rec.workMemMb },
      {
        label: texteDuSite('libelle.exp.perf.sim-pgbouncer'),
        value: texteDuSite(rec.pgBouncerRequis ? 'libelle.exp.perf.sim-oui' : 'libelle.exp.perf.sim-non'),
        tone: rec.pgBouncerRequis ? 'warn' : 'ok',
      },
    ];
  });

  ngOnInit(): void {
    if (!this.store.capaciteResult()) {
      void this.lancerSimulation();
    }
  }

  protected appliquerPreset(pr: { users: number; opsTotal: number; replicas: number }): void {
    this.simUsers.set(String(pr.users));
    this.simOps.set(String(pr.opsTotal));
    this.simReplicas.set(String(pr.replicas));
    void this.lancerSimulation();
  }

  protected async lancerSimulation(): Promise<void> {
    await this.store.simulerCapacite({
      users: suiteNumber(this.simUsers()) || 1,
      opsTotal: suiteNumber(this.simOps()) ?? 0,
      replicas: suiteNumber(this.simReplicas()),
    });
  }

  protected async genererBrouillonYaml(rec: ExpCapacityRecommendation): Promise<void> {
    const inst = this.store.instanceCourante();
    const env = inst?.environment === 'prod' ? 'production' : (inst?.environment ?? 'local');
    const name = (inst?.code ?? `forecast-${rec.profil}`).toLowerCase();
    const targetMode = env === 'local'
      ? 'mac-launchd'
      : (rec.instancesApi > 2 ? 'kubernetes' : 'docker-compose');
    const yaml = [
      `# Brouillon déclaratif généré depuis OUT-SUP-03 (profil ${rec.profil})`,
      'apiVersion: forecast.rjs/v1',
      'kind: Instance',
      'metadata:',
      `  name: ${name}`,
      `  environment: ${env}`,
      `  capacityProfile: ${rec.profil}`,
      'target:',
      `  mode: ${targetMode}`,
      'runtime:',
      `  apiInstances: ${rec.instancesApi}`,
      `  pgPoolPerInstance: ${rec.soclePgPool}`,
      `  partitionCache: ${rec.soclePartitionCache}`,
      `  ramTotaleGo: ${rec.ramTotaleGo}`,
      `  pgBouncerRequis: ${rec.pgBouncerRequis}`,
      'database:',
      '  engine: postgresql-17',
      `  sharedBuffersMb: ${rec.sharedBuffersMb}`,
      `  workMemMb: ${rec.workMemMb}`,
      `  maxConnections: ${rec.maxConnections}`,
      '  backup:',
      '    schedule: "03:30"',
      '    retentionDays: 30',
      '    verifyRestore: true',
      '',
    ].join('\n');
    this.store.definirBrouillonYamlCapacite(yaml);
    this.store.notifier({
      text: texteDuSite('libelle.exp.v2.sup.yaml-capacite-pret', { profil: rec.profil }),
      link: suiteAddress('exp-installation'),
      linkLabel: texteDuSite('libelle.exp.nav.installation'),
    });
    await this.links.open('exp-installation');
  }

  protected async soumettreImportBanc(): Promise<void> {
    let metrics: Record<string, unknown> = {};
    const raw = this.impJson().trim();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('objet attendu');
        metrics = parsed as Record<string, unknown>;
      } catch {
        this.store.notifier({ text: texteDuSite('libelle.exp.v2.sup.import-json-invalide') });
        return;
      }
    }
    const measuredVal = suiteNumber(this.impVal());
    const res = await this.store.importerBanc({
      benchKind: this.impKind(),
      commitSha: this.impSha().trim(),
      ...(measuredVal !== null ? { measuredVal } : {}),
      metrics,
      notes: this.impNotes().trim(),
    });
    if (res) {
      this.impJson.set('');
      this.impNotes.set('');
      this.tiroirImport.set(false);
    }
  }

  protected ouvrirEditionBaseline(bl: ExpBaselineRow): void {
    this.baselineEditee.set(bl);
    this.editRefVal.set(String(bl.referenceVal));
    this.editLimitPct.set(String(bl.regressionPctLimit));
  }

  protected async enregistrerBaseline(): Promise<void> {
    const bl = this.baselineEditee();
    if (!bl) return;
    const ok = await this.store.modifierBaseline(bl.id, bl.revision, {
      referenceVal: suiteNumber(this.editRefVal()) ?? bl.referenceVal,
      regressionPctLimit: suiteNumber(this.editLimitPct()) ?? bl.regressionPctLimit,
    });
    if (ok) this.baselineEditee.set(null);
  }
}
