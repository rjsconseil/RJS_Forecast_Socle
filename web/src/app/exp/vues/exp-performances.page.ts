import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  type SuiteKpi,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type { ExpBaselineRow, ExpBenchKind } from '../tampon/exp.types';

const BENCH_KINDS: readonly ExpBenchKind[] = [
  'volumetrie_10k',
  'volumetrie_50k',
  'chub_bench',
  'charge_haute',
  'build_budgets',
];

const PRESETS_CAPACITE: readonly { code: 'T1' | 'T2' | 'T3' | 'T4'; users: number; opsTotal: number; replicas: number }[] = [
  { code: 'T1', users: 3, opsTotal: 20000, replicas: 1 },
  { code: 'T2', users: 20, opsTotal: 150000, replicas: 2 },
  { code: 'T3', users: 100, opsTotal: 750000, replicas: 3 },
  { code: 'T4', users: 600, opsTotal: 5500000, replicas: 8 },
];

/**
 * Vue `/exploitation/performances` : comparateur visuel des bancs face aux baselines officielles
 * (`ok` / `regression` en SQL), santé SQL PostgreSQL 17, corrélation `x-request-id` (`rjs:<reqId>`)
 * et simulateur capacitaire interactif `T1`–`T4` exécuté directement en SQL (`FUNC_EXP_P_dimensionner`).
 */
@Component({
  selector: 'exp-performances-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    PercentPipe,
    SuiteKpiStripComponent,
    SuiteGaugeComponent,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    @if (store.sqlSante()?.live; as live) {
      <rjs-suite-kpi-strip [items]="kpisSql()" />
    }

    <div class="exp-actions">
      <button
        type="button"
        class="exp-btn exp-btn-primary"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="tiroirImport.set(true)"
      >
        {{ 'libelle.exp.perf.importer-banc' | texte }}
      </button>
    </div>

    <div class="exp-grid-2">
      <section class="exp-panel" aria-labelledby="exp-perf-bl-h">
        <header class="exp-panel-head">
          <h2 id="exp-perf-bl-h" class="exp-panel-title">{{ 'libelle.exp.perf.baselines-titre' | texte }}</h2>
        </header>
        <div class="exp-table-wrap">
          <table class="exp-table">
            <thead>
              <tr>
                <th>{{ 'libelle.exp.perf.col-banc' | texte }}</th>
                <th>{{ 'libelle.exp.perf.col-indicateur' | texte }}</th>
                <th>{{ 'libelle.exp.perf.col-reference' | texte }}</th>
                <th>{{ 'libelle.exp.perf.col-tolerance' | texte }}</th>
                <th>{{ 'libelle.exp.inv.col-actions' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (bl of store.baselines(); track bl.id) {
                <tr>
                  <td><span class="exp-code">{{ bl.benchKind }}</span></td>
                  <td><span class="exp-muted">{{ bl.metricKey }}</span></td>
                  <td>
                    <span class="exp-code">
                      {{ 'libelle.exp.perf.valeur-unite' | texte: { val: bl.referenceVal, unite: bl.unit } }}
                    </span>
                  </td>
                  <td>{{ bl.regressionPctLimit | pct }}</td>
                  <td>
                    <button type="button" class="exp-btn" (click)="ouvrirEditionBaseline(bl)">
                      {{ 'libelle.exp.perf.modifier-baseline' | texte }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="exp-panel" aria-labelledby="exp-perf-bancs-h">
        <header class="exp-panel-head">
          <h2 id="exp-perf-bancs-h" class="exp-panel-title">{{ 'libelle.exp.perf.bancs-titre' | texte }}</h2>
        </header>
        @if (store.bancs().length === 0) {
          <p class="exp-muted">{{ 'libelle.exp.perf.aucun-banc' | texte }}</p>
        } @else {
          <div class="exp-table-wrap">
            <table class="exp-table">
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
                      <span class="exp-code">{{ b.benchKind }}</span>
                      @if (b.notes) {
                        <div class="exp-muted">{{ b.notes }}</div>
                      }
                    </td>
                    <td><span class="exp-code">{{ b.measuredVal }}</span></td>
                    <td>
                      @if (b.comparaison; as comp) {
                        {{ comp.ecartPct | pct }}
                      } @else {
                        <span class="exp-muted">—</span>
                      }
                    </td>
                    <td>
                      <rjs-suite-badge
                        [label]="b.status === 'regression' ? ('libelle.exp.perf.verdict-regression' | texte) : ('libelle.exp.perf.verdict-ok' | texte)"
                        [tone]="b.status === 'regression' ? 'danger' : 'ok'"
                      />
                    </td>
                    <td><span class="exp-code">{{ b.commitSha || '—' }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>

    <div class="exp-grid-2">
      <section class="exp-panel" aria-labelledby="exp-perf-sql-h">
        <header class="exp-panel-head">
          <h2 id="exp-perf-sql-h" class="exp-panel-title">{{ 'libelle.exp.perf.sql-titre' | texte }}</h2>
        </header>
        @if (store.sqlSante()?.live; as live) {
          <rjs-suite-gauge
            [label]="'libelle.exp.perf.sql-cache-hit' | texte"
            [value]="live.cacheHitPct"
            [target]="99"
            [formattedValue]="live.cacheHitPct | pct"
            [hint]="'libelle.exp.perf.sql-cache-hint' | texte: { taille: live.dbSizeMb }"
            [tone]="live.cacheHitPct >= 99 ? 'ok' : live.cacheHitPct >= 95 ? 'warn' : 'danger'"
          />
          <h3 class="exp-panel-title">{{ 'libelle.exp.perf.bloat-titre' | texte }}</h3>
          <div class="exp-table-wrap">
            <table class="exp-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.exp.perf.col-table' | texte }}</th>
                  <th>{{ 'libelle.exp.perf.col-live' | texte }}</th>
                  <th>{{ 'libelle.exp.perf.col-dead' | texte }}</th>
                  <th>{{ 'libelle.exp.perf.col-taille' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (t of live.topBloat.slice(0, 8); track t.schemaname + '.' + t.relname) {
                  <tr>
                    <td><span class="exp-code">{{ t.relname }}</span></td>
                    <td>{{ t.liveTuples }}</td>
                    <td>{{ t.deadTuples }}</td>
                    <td>{{ 'libelle.exp.perf.kpi-taille-val' | texte: { mo: t.totalSizeMb } }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="exp-panel" aria-labelledby="exp-perf-reqid-h">
        <header class="exp-panel-head">
          <h2 id="exp-perf-reqid-h" class="exp-panel-title">{{ 'libelle.exp.perf.reqid-titre' | texte }}</h2>
        </header>
        <div class="exp-inline-form">
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.perf.reqid-titre' | texte }}</span>
            <input
              id="exp-perf-reqid-input"
              class="exp-input"
              [value]="reqIdQuery()"
              [placeholder]="'libelle.exp.perf.reqid-placeholder' | texte"
              (input)="reqIdQuery.set(inputValue($event))"
            />
          </label>
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours()"
            (click)="store.rechercherReqId(reqIdQuery())"
          >
            {{ 'libelle.exp.perf.reqid-rechercher' | texte }}
          </button>
        </div>

        @if (store.reqIdResult(); as reqRes) {
          <p class="exp-code">{{ reqRes.applicationNamePattern }}</p>
          @if (reqRes.activitesPg.length === 0) {
            <p class="exp-muted">{{ 'libelle.exp.perf.reqid-aucun' | texte }}</p>
          } @else {
            @for (a of reqRes.activitesPg; track a.pid) {
              <div class="exp-check-row">
                <div>
                  <span class="exp-code">{{ a.applicationName || ('#' + a.pid) }}</span>
                  <div class="exp-muted">{{ a.queryPreview }}</div>
                </div>
                <rjs-suite-badge [label]="a.state" tone="info" />
              </div>
            }
          }
        }
      </section>
    </div>

    <section class="exp-panel" aria-labelledby="exp-perf-sim-h">
      <header class="exp-panel-head">
        <h2 id="exp-perf-sim-h" class="exp-panel-title">{{ 'libelle.exp.perf.sim-titre' | texte }}</h2>
        <div class="exp-actions">
          @for (pr of presets; track pr.code) {
            <button type="button" class="exp-btn" (click)="appliquerPreset(pr)">
              <code>{{ pr.code }}</code>
            </button>
          }
        </div>
      </header>

      <div class="exp-inline-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.sim-users' | texte }}</span>
          <input
            id="exp-sim-users"
            type="number"
            class="exp-input"
            [value]="simUsers()"
            (input)="simUsers.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.sim-ops' | texte }}</span>
          <input
            id="exp-sim-ops"
            type="number"
            class="exp-input"
            [value]="simOps()"
            (input)="simOps.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.sim-replicas' | texte }}</span>
          <input
            id="exp-sim-replicas"
            type="number"
            class="exp-input"
            [value]="simReplicas()"
            (input)="simReplicas.set(inputValue($event))"
          />
        </label>
        <button
          type="button"
          class="exp-btn exp-btn-primary"
          [disabled]="store.actionEnCours()"
          (click)="lancerSimulation()"
        >
          {{ 'libelle.exp.perf.sim-lancer' | texte }}
        </button>
      </div>

      @if (store.capaciteResult()?.recommandation; as rec) {
        <div class="exp-stat-grid">
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-profil' | texte }}</span>
            <span class="exp-stat-value">{{ rec.profil }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-api' | texte }}</span>
            <span class="exp-stat-value">{{ rec.instancesApi }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-pool' | texte }}</span>
            <span class="exp-stat-value">{{ rec.soclePgPool }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-cache' | texte }}</span>
            <span class="exp-stat-value">{{ rec.soclePartitionCache }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-buffers' | texte }}</span>
            <span class="exp-stat-value">{{ rec.sharedBuffersMb }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-workmem' | texte }}</span>
            <span class="exp-stat-value">{{ rec.workMemMb }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-maxconn' | texte }}</span>
            <span class="exp-stat-value">{{ rec.maxConnections }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-ram' | texte }}</span>
            <span class="exp-stat-value">{{ rec.ramTotaleGo }}</span>
          </div>
          <div class="exp-stat-box">
            <span class="exp-field-label">{{ 'libelle.exp.perf.sim-pgbouncer' | texte }}</span>
            <rjs-suite-badge
              [label]="rec.pgBouncerRequis ? ('libelle.exp.perf.sim-oui' | texte) : ('libelle.exp.perf.sim-non' | texte)"
              [tone]="rec.pgBouncerRequis ? 'warn' : 'ok'"
            />
          </div>
        </div>
      }
    </section>

    <rjs-suite-drawer
      [open]="tiroirImport()"
      [title]="'libelle.exp.perf.importer-banc' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirImport.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.champ-bench-kind' | texte }}</span>
          <select
            id="exp-bench-kind"
            class="exp-select"
            [value]="impKind()"
            (change)="impKind.set(asBenchKind(inputValue($event)))"
          >
            @for (k of benchKinds; track k) {
              <option [value]="k" [selected]="k === impKind()">{{ k }}</option>
            }
          </select>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.champ-commit' | texte }}</span>
          <input id="exp-bench-sha" class="exp-input" [value]="impSha()" (input)="impSha.set(inputValue($event))" />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.champ-mesure' | texte }}</span>
          <input
            id="exp-bench-val"
            type="number"
            class="exp-input"
            [value]="impVal()"
            (input)="impVal.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.champ-json' | texte }}</span>
          <textarea
            id="exp-bench-json"
            class="exp-textarea exp-textarea-mono"
            [value]="impJson()"
            (input)="impJson.set(inputValue($event))"
          ></textarea>
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.perf.champ-notes' | texte }}</span>
          <input id="exp-bench-notes" class="exp-input" [value]="impNotes()" (input)="impNotes.set(inputValue($event))" />
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours()"
            (click)="soumettreImportBanc()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirImport.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>

    <rjs-suite-drawer
      [open]="baselineEditee() !== null"
      [title]="'libelle.exp.perf.modifier-baseline' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="baselineEditee.set(null)"
    >
      @if (baselineEditee(); as bl) {
        <div class="exp-form">
          <p class="exp-code">{{ bl.benchKind }} · {{ bl.metricKey }}</p>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.perf.champ-ref' | texte }}</span>
            <input
              id="exp-bl-ref"
              type="number"
              class="exp-input"
              [value]="editRefVal()"
              (input)="editRefVal.set(inputValue($event))"
            />
          </label>
          <label class="exp-field">
            <span class="exp-field-label">{{ 'libelle.exp.perf.champ-limit' | texte }}</span>
            <input
              id="exp-bl-limit"
              type="number"
              class="exp-input"
              [value]="editLimitPct()"
              (input)="editLimitPct.set(inputValue($event))"
            />
          </label>
          <div class="exp-actions">
            <button
              type="button"
              class="exp-btn exp-btn-primary"
              [disabled]="store.actionEnCours()"
              (click)="enregistrerBaseline()"
            >
              {{ 'libelle.commun.enregistrer' | texte }}
            </button>
            <button type="button" class="exp-btn" (click)="baselineEditee.set(null)">
              {{ 'libelle.commun.annuler' | texte }}
            </button>
          </div>
        </div>
      }
    </rjs-suite-drawer>
  `,
})
export class ExpPerformancesPage implements OnInit {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;
  protected readonly benchKinds = BENCH_KINDS;
  protected readonly presets = PRESETS_CAPACITE;

  protected readonly reqIdQuery = signal('');
  protected readonly simUsers = signal('20');
  protected readonly simOps = signal('150000');
  protected readonly simReplicas = signal('2');

  protected readonly tiroirImport = signal(false);
  protected readonly impKind = signal<ExpBenchKind>('volumetrie_10k');
  protected readonly impSha = signal('');
  protected readonly impVal = signal('920');
  protected readonly impJson = signal('');
  protected readonly impNotes = signal('');

  protected readonly baselineEditee = signal<ExpBaselineRow | null>(null);
  protected readonly editRefVal = signal('');
  protected readonly editLimitPct = signal('');

  protected readonly kpisSql = computed<SuiteKpi[]>(() => {
    const live = this.store.sqlSante()?.live;
    if (!live) return [];
    return [
      {
        id: 'cacheHit',
        label: texteDuSite('libelle.exp.perf.sql-cache-hit'),
        value: `${live.cacheHitPct} %`,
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
        value: texteDuSite('libelle.exp.perf.kpi-taille-val', { mo: live.dbSizeMb }),
        tone: 'accent',
      },
    ];
  });

  ngOnInit(): void {
    if (!this.store.capaciteResult()) {
      void this.lancerSimulation();
    }
  }

  protected asBenchKind(val: string): ExpBenchKind {
    return (BENCH_KINDS as readonly string[]).includes(val) ? (val as ExpBenchKind) : 'volumetrie_10k';
  }

  protected appliquerPreset(pr: { users: number; opsTotal: number; replicas: number }): void {
    this.simUsers.set(String(pr.users));
    this.simOps.set(String(pr.opsTotal));
    this.simReplicas.set(String(pr.replicas));
    void this.lancerSimulation();
  }

  protected async lancerSimulation(): Promise<void> {
    const repRaw = this.simReplicas().trim();
    await this.store.simulerCapacite({
      users: Number(this.simUsers()) || 1,
      opsTotal: Number(this.simOps()) || 0,
      replicas: repRaw === '' ? null : Number(repRaw),
    });
  }

  protected async soumettreImportBanc(): Promise<void> {
    let metrics: Record<string, unknown> = {};
    const raw = this.impJson().trim();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') metrics = parsed as Record<string, unknown>;
      } catch {
        metrics = {};
      }
    }
    const valRaw = this.impVal().trim();
    const res = await this.store.importerBanc({
      benchKind: this.impKind(),
      commitSha: this.impSha().trim(),
      ...(valRaw !== '' ? { measuredVal: Number(valRaw) } : {}),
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
      referenceVal: Number(this.editRefVal()),
      regressionPctLimit: Number(this.editLimitPct()),
    });
    if (ok) this.baselineEditee.set(null);
  }
}
