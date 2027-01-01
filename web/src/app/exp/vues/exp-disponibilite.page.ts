import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe, percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFigurePipe,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteUptimeBarComponent,
  suiteFigure,
  suiteNumber,
  suiteState,
  type SuiteKpi,
  type SuiteUptimeDay,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';

/** Outil « Disponibilité » : la promesse de service, ce qui en reste à consommer, et les sondes qui la mesurent. */
@Component({
  selector: 'exp-disponibilite-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFigurePipe,
    SuiteGaugeComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMomentPipe,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteSubmitComponent,
    SuiteUptimeBarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />

        @if (alerteDisponibiliteActive()) {
          <div class="suite-alert suite-alert-warn" role="alert">
            <div class="suite-panel-head">
              <span>{{ 'libelle.exp.v2.sup.slo-alerte-bandeau' | texte }}</span>
              <a class="suite-btn" [routerLink]="'programme-projets' | suiteLink">
                {{ 'libelle.exp.v2.sup.slo-ouvrir-projets' | texte }}
              </a>
            </div>
          </div>
        }

        <rjs-suite-uptime-bar
          [label]="'libelle.exp.v2.sup.uptime-30j-titre' | texte"
          [summary]="resumeUptime30j()"
          [days]="joursUptimeBar()"
        />

        @if (sloParcItems().length > 0) {
          <rjs-suite-panel [title]="'libelle.exp.v2.sup.slo-parc-titre' | texte" accent>
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.v2.sup.slo-col-instance' | texte }}</th>
                    <th>{{ 'libelle.exp.v2.sup.slo-col-dispo' | texte }}</th>
                    <th>{{ 'libelle.exp.v2.sup.slo-col-objectif' | texte }}</th>
                    <th>{{ 'libelle.exp.v2.sup.slo-col-budget' | texte }}</th>
                    <th>{{ 'libelle.exp.v2.sup.slo-col-politique' | texte }}</th>
                    <th>{{ 'libelle.exp.inv.col-actions' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of sloParcItems(); track item.instanceId) {
                    <tr>
                      <td>
                        <span class="suite-code">{{ item.code }}</span>
                        <div class="suite-muted">{{ item.label }} · {{ item.environment | suiteState: etats.environnement }}</div>
                      </td>
                      <td><rjs-suite-state [of]="etats.mesure" [value]="item.etatSlo" [label]="item.sondes30jTotal > 0 ? (item.disponibilite30jPct | pct) : '—'" /></td>
                      <td>{{ item.objectifDispoPct | pct }}</td>
                      <td>
                        <div>{{ item.budgetConsommePct | pct }}</div>
                        <div class="suite-muted">
                          {{ 'libelle.exp.dispo.kpi-budget-val' | texte: { minutes: (item.budgetRestantMin | suiteFigure) } }}
                        </div>
                      </td>
                      <td><rjs-suite-state [of]="etats.budgetErreur" [value]="item.politiqueBudget" /></td>
                      <td>
                        @if (item.politiqueBudget !== 'normal') {
                          <a class="suite-btn suite-btn-warn" [routerLink]="'programme-projets' | suiteLink">
                            {{ 'libelle.exp.v2.sup.slo-ouvrir-projets' | texte }}
                          </a>
                        } @else {
                          <span class="suite-muted">—</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        @if (store.sloCourant(); as slo) {
          <div class="suite-grid-2">
            <rjs-suite-gauge
              [label]="'libelle.exp.dispo.jauge-slo30' | texte"
              [value]="mesuree() ? slo.disponibilite30jPct : 0"
              [target]="slo.objectifDispoPct"
              [formattedValue]="mesuree() ? (slo.disponibilite30jPct | pct) : '—'"
              [hint]="'libelle.exp.dispo.jauge-slo-hint' | texte: { objectif: (slo.objectifDispoPct | pct), ok: slo.sondes30jOk, total: slo.sondes30jTotal }"
              [tone]="mesuree() ? etatDuService().tone : 'neutral'"
            />
            <rjs-suite-gauge
              [label]="'libelle.exp.dispo.jauge-latence' | texte"
              [value]="slo.tauxConformiteLatencePct"
              [target]="95"
              [formattedValue]="slo.tauxConformiteLatencePct | pct"
              [hint]="'libelle.exp.dispo.jauge-lat-hint' | texte: { seuil: slo.writeP95Ms, dernier: slo.derniereLatenceP95Ms }"
              [tone]="slo.tauxConformiteLatencePct >= 95 ? 'ok' : slo.tauxConformiteLatencePct >= 80 ? 'warn' : 'danger'"
            />
          </div>
        }
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="lancerSondes()">
            {{ 'libelle.exp.dispo.lancer-sondes' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="ouvrirEditionSlo()">
            {{ 'libelle.exp.dispo.modifier-slo' | texte }}
          </button>
        </ng-container>

        @if (store.sloCourant(); as slo) {
          <rjs-suite-panel [title]="'libelle.exp.dispo.fenetres-titre' | texte">
            <rjs-suite-state panelActions [of]="etats.mesure" [value]="slo.etatSlo" />
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.dispo.col-fenetre' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-reussites' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-taux' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (fenetre of fenetres(); track fenetre.key) {
                    <tr>
                      <td>{{ fenetre.key | texte }}</td>
                      <td>{{ 'libelle.exp.dispo.ratio' | texte: { ok: fenetre.ok, total: fenetre.total } }}</td>
                      <td>
                        @if (fenetre.total) {
                          <rjs-suite-badge [label]="fenetre.disponibilitePct | pct" [tone]="fenetre.disponibilitePct >= slo.objectifDispoPct ? 'ok' : 'danger'" />
                        } @else {
                          <span class="suite-muted">—</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </rjs-suite-panel>
        }

        <rjs-suite-panel [title]="'libelle.exp.dispo.sondes-titre' | texte">
          @if (store.dernierLotSondes().length === 0) {
            <p class="suite-muted">{{ 'libelle.exp.dispo.aucune-sonde' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.exp.dispo.col-sonde' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-http' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-latence' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-verdict' | texte }}</th>
                    <th>{{ 'libelle.exp.dispo.col-horodatage' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of store.dernierLotSondes(); track p.id) {
                    <tr>
                      <td>
                        <strong>{{ p.probeType | suiteState: etats.sonde }}</strong>
                        <div class="suite-code">{{ p.probeType }}</div>
                        @if (p.details.message) {
                          <div class="suite-muted">{{ p.details.message }}</div>
                        }
                      </td>
                      <td><span class="suite-code">{{ p.httpStatus }}</span></td>
                      <td>{{ 'libelle.exp.dispo.latence-ms' | texte: { ms: p.latencyMs } }}</td>
                      <td>
                        <rjs-suite-badge
                          [label]="p.ok ? ('libelle.exp.dispo.sonde-ok' | texte) : ('libelle.exp.dispo.sonde-ko' | texte)"
                          [tone]="p.ok ? 'ok' : 'danger'"
                        />
                      </td>
                      <td><span class="suite-muted">{{ p.probedAt | suiteMoment }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="tiroirSlo()"
        [title]="'libelle.exp.dispo.modifier-slo' | texte"
        [error]="store.erreur()"
        (closed)="tiroirSlo.set(false)"
      >
        <div class="suite-form">
          <rjs-suite-field name="exp-slo-avail" kind="number" [label]="'libelle.exp.dispo.slo-cible-dispo' | texte" [(value)]="sloAvailX100" />
          <rjs-suite-field name="exp-slo-read" kind="number" [label]="'libelle.exp.dispo.slo-cible-read' | texte" [(value)]="sloReadMs" />
          <rjs-suite-field name="exp-slo-write" kind="number" [label]="'libelle.exp.dispo.slo-cible-write' | texte" [(value)]="sloWriteMs" />
          <rjs-suite-field name="exp-slo-night" kind="number" [label]="'libelle.exp.dispo.slo-cible-nuit' | texte" [(value)]="sloNightH" />
        </div>
        <rjs-suite-submit drawerActions [disabled]="store.actionEnCours()" (save)="enregistrerSlo()" (cancelled)="tiroirSlo.set(false)" />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ExpDisponibilitePage {
  protected readonly store = inject(ExpStore);
  protected readonly etats = EXP_ETATS;

  protected readonly tiroirSlo = signal(false);
  protected readonly sloAvailX100 = signal('9990');
  protected readonly sloReadMs = signal('100');
  protected readonly sloWriteMs = signal('250');
  protected readonly sloNightH = signal('26');

  /** Sans sonde lancée, aucun taux n'est montré : 100 % de rien n'est pas une mesure. */
  protected readonly mesuree = computed(() => (this.store.sloCourant()?.sondes30jTotal ?? 0) > 0);

  protected readonly etatDuService = computed(() => suiteState(EXP_ETATS.mesure, this.store.sloCourant()?.etatSlo));

  protected readonly sloParcItems = computed(() => this.store.sloParc()?.items ?? []);

  protected readonly joursUptimeBar = computed<SuiteUptimeDay[]>(() =>
    (this.store.sloParc()?.jours30 ?? []).map((jour) => ({
      date: jour.date,
      status: jour.status === 'degraded' ? 'warn' : jour.status === 'down' ? 'fail' : jour.status,
    })),
  );

  /** La même promesse mesurée sur un jour, une semaine, un mois et un trimestre. */
  protected readonly fenetres = computed(() => {
    const slo = this.store.sloCourant();
    return slo ? [
      { key: 'libelle.exp.dispo.fenetre-1j', ok: slo.sondes1jOk, total: slo.sondes1jTotal, disponibilitePct: slo.disponibilite1jPct },
      { key: 'libelle.exp.dispo.fenetre-7j', ok: slo.sondes7jOk, total: slo.sondes7jTotal, disponibilitePct: slo.disponibilite7jPct },
      { key: 'libelle.exp.dispo.fenetre-30j', ok: slo.sondes30jOk, total: slo.sondes30jTotal, disponibilitePct: slo.disponibilite30jPct },
      { key: 'libelle.exp.dispo.fenetre-90j', ok: slo.sondes90jOk, total: slo.sondes90jTotal, disponibilitePct: slo.disponibilite90jPct },
    ] : [];
  });

  protected readonly resumeUptime30j = computed(() => {
    const slo = this.store.sloCourant();
    if (!slo) return '';
    if (!this.mesuree()) return texteDuSite('libelle.exp.dispo.kpi-dispo-vide');
    return texteDuSite('libelle.exp.v2.sup.uptime-30j-resume', {
      dispo: percentText(slo.disponibilite30jPct),
      total: slo.sondes30jTotal,
    });
  });

  protected readonly alerteDisponibiliteActive = computed(() => {
    const slo = this.store.sloCourant();
    const budgetVigilance = Boolean(slo && slo.budgetConsommePct >= 75);
    const sondeSecuriteKo = this.store.dernierLotSondes().some(
      (p) => !p.ok && (p.probeType === 'etancheite_hors_chub_404' || p.probeType === 'csp_nonce_headers'),
    );
    return budgetVigilance || sondeSecuriteKo;
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const slo = this.store.sloCourant();
    if (!slo) return [];
    return [
      {
        id: 'dispo30',
        label: texteDuSite('libelle.exp.dispo.kpi-dispo-30j'),
        value: this.mesuree() ? percentText(slo.disponibilite30jPct) : '—',
        hint: this.mesuree()
          ? texteDuSite('libelle.exp.dispo.kpi-dispo-hint', { ok: slo.sondes30jOk, total: slo.sondes30jTotal })
          : texteDuSite('libelle.exp.dispo.kpi-dispo-vide'),
        tone: !this.mesuree() ? 'neutral' : slo.disponibilite30jPct >= slo.objectifDispoPct ? 'ok' : 'danger',
      },
      {
        id: 'budget',
        label: texteDuSite('libelle.exp.dispo.kpi-budget-restant'),
        value: texteDuSite('libelle.exp.dispo.kpi-budget-val', { minutes: suiteFigure(slo.budgetRestantMin) }),
        hint: texteDuSite('libelle.exp.dispo.kpi-budget-hint', {
          consomme: suiteFigure(slo.budgetConsommeMin),
          total: suiteFigure(slo.budgetTotalMin),
        }),
        tone: slo.budgetRestantMin <= 0 ? 'danger' : slo.budgetConsommePct >= 50 ? 'warn' : 'ok',
      },
      {
        id: 'objectif',
        label: texteDuSite('libelle.exp.dispo.kpi-objectif'),
        value: percentText(slo.objectifDispoPct),
        hint: texteDuSite('libelle.exp.dispo.kpi-objectif-hint', { minutes: suiteFigure(slo.budgetTotalMin) }),
        tone: 'info',
      },
      {
        id: 'etatSlo',
        label: texteDuSite('libelle.exp.dispo.kpi-etat-slo'),
        value: this.etatDuService().label,
        tone: this.etatDuService().tone,
      },
    ];
  });

  constructor() {
    // Le parc est relu à chaque changement d'instance.
    effect(() => {
      this.store.instanceId();
      untracked(() => void this.store.chargerSloParc());
    });
  }

  protected async lancerSondes(): Promise<void> {
    const ok = await this.store.executerSondes();
    if (ok) void this.store.chargerSloParc();
  }

  protected ouvrirEditionSlo(): void {
    const slo = this.store.sloCourant();
    if (slo) {
      this.sloAvailX100.set(String(slo.availabilityPctX100));
      this.sloReadMs.set(String(slo.readP95Ms));
      this.sloWriteMs.set(String(slo.writeP95Ms));
      this.sloNightH.set(String(slo.maxNightAgeH));
    }
    this.tiroirSlo.set(true);
  }

  protected async enregistrerSlo(): Promise<void> {
    const ok = await this.store.modifierSlo({
      availabilityPctX100: suiteNumber(this.sloAvailX100()) ?? 9990,
      readP95Ms: suiteNumber(this.sloReadMs()) ?? 100,
      writeP95Ms: suiteNumber(this.sloWriteMs()) ?? 250,
      maxNightAgeH: suiteNumber(this.sloNightH()) ?? 26,
    });
    if (ok) {
      this.tiroirSlo.set(false);
      void this.store.chargerSloParc();
    }
  }
}
