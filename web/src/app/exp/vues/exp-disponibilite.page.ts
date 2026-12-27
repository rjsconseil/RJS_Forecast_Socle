import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteUptimeBarComponent,
  type SuiteKpi,
  type SuiteTone,
  type SuiteUptimeDay,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';
import type { ExpSloParcItem } from '../tampon/exp.types';

function parseSloEntier(raw: string, fallback: number): number {
  const propre = raw.trim();
  if (propre === '') return fallback;
  const val = +propre;
  return val === val ? val : fallback;
}

/**
 * Vue `/exploitation/disponibilite` (OUT-SUP-02 V2 MPV) :
 * Phase 01 · État des lieux (KPIs, barre de disponibilité 30 jours SVG `rjs-suite-uptime-bar`,
 * bandeau comparatif SLO multi-instances + Politique Error Budget & jauges SVG) ;
 * Phase 02 · Agir (fenêtres SQL 1j/7j/30j/90j, 5 sondes synthétiques OBS-04 & édition cibles SLO).
 */
@Component({
  selector: 'exp-disponibilite-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    PercentPipe,
    SuiteKpiStripComponent,
    SuiteGaugeComponent,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteUptimeBarComponent,
  ],
  styleUrls: ['../exp-ui.scss'],
  template: `
    <section class="exp-phase" data-cockpit-phase="state">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.sup.phase-etat' | texte }}</p>

      @if (store.sloCourant(); as slo) {
        <rjs-suite-kpi-strip [items]="kpis()" />
      }

      @if (alerteDisponibiliteActive()) {
        <div class="exp-alert-warn" role="alert">
          <div class="exp-panel-head">
            <span>{{ 'libelle.exp.v2.sup.slo-alerte-bandeau' | texte }}</span>
            <a class="exp-btn" [routerLink]="['/programme/projets']">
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
        <section class="exp-panel exp-panel-accent" aria-labelledby="exp-dispo-parc-h">
          <header class="exp-panel-head">
            <h2 id="exp-dispo-parc-h" class="exp-panel-title">{{ 'libelle.exp.v2.sup.slo-parc-titre' | texte }}</h2>
          </header>
          <div class="exp-table-wrap">
            <table class="exp-table">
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
                      <span class="exp-code">{{ item.code }}</span>
                      <div class="exp-muted">{{ item.label }} · {{ item.environment }}</div>
                    </td>
                    <td>
                      <rjs-suite-badge
                        [label]="item.disponibilite30jPct | pct"
                        [tone]="toneSlo(item.etatSlo)"
                      />
                    </td>
                    <td>{{ item.objectifDispoPct | pct }}</td>
                    <td>
                      <div>{{ item.budgetConsommePct | pct }}</div>
                      <div class="exp-muted">
                        {{ 'libelle.exp.dispo.kpi-budget-val' | texte: { minutes: item.budgetRestantMin } }}
                      </div>
                    </td>
                    <td>
                      <rjs-suite-badge
                        [label]="libellePolitiqueBudget(item.politiqueBudget)"
                        [tone]="tonePolitiqueBudget(item.politiqueBudget)"
                      />
                    </td>
                    <td>
                      @if (item.politiqueBudget !== 'normal') {
                        <a class="exp-btn exp-btn-warn" [routerLink]="['/programme/projets']">
                          {{ 'libelle.exp.v2.sup.slo-ouvrir-projets' | texte }}
                        </a>
                      } @else {
                        <span class="exp-muted">—</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      @if (store.sloCourant(); as slo) {
        <div class="exp-grid-2">
          <rjs-suite-gauge
            [label]="'libelle.exp.dispo.jauge-slo30' | texte"
            [value]="slo.disponibilite30jPct"
            [target]="slo.objectifDispoPct"
            [formattedValue]="slo.disponibilite30jPct | pct"
            [hint]="'libelle.exp.dispo.jauge-slo-hint' | texte: {
              objectif: slo.objectifDispoPct,
              ok: slo.sondes30jOk,
              total: slo.sondes30jTotal
            }"
            [tone]="toneSlo(slo.etatSlo)"
          />
          <rjs-suite-gauge
            [label]="'libelle.exp.dispo.jauge-latence' | texte"
            [value]="slo.tauxConformiteLatencePct"
            [target]="95"
            [formattedValue]="slo.tauxConformiteLatencePct | pct"
            [hint]="'libelle.exp.dispo.jauge-lat-hint' | texte: {
              seuil: slo.writeP95Ms,
              dernier: slo.derniereLatenceP95Ms
            }"
            [tone]="slo.tauxConformiteLatencePct >= 95 ? 'ok' : slo.tauxConformiteLatencePct >= 80 ? 'warn' : 'danger'"
          />
        </div>
      }
    </section>

    <div class="exp-actions">
      <button
        type="button"
        class="exp-btn exp-btn-primary"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="lancerSondes()"
      >
        {{ 'libelle.exp.dispo.lancer-sondes' | texte }}
      </button>
      <button
        type="button"
        class="exp-btn"
        [disabled]="store.actionEnCours() || !store.instanceId()"
        (click)="ouvrirEditionSlo()"
      >
        {{ 'libelle.exp.dispo.modifier-slo' | texte }}
      </button>
    </div>

    <section class="exp-phase" data-cockpit-phase="act">
      <p class="exp-phase-tag">{{ 'libelle.exp.v2.sup.phase-agir' | texte }}</p>

      @if (store.sloCourant(); as slo) {
        <section class="exp-panel" aria-labelledby="exp-dispo-fenetres-h">
          <header class="exp-panel-head">
            <h2 id="exp-dispo-fenetres-h" class="exp-panel-title">{{ 'libelle.exp.dispo.fenetres-titre' | texte }}</h2>
            <rjs-suite-badge [label]="libelleEtatSlo(slo.etatSlo)" [tone]="toneSlo(slo.etatSlo)" />
          </header>
          <div class="exp-table-wrap">
            <table class="exp-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.exp.dispo.col-fenetre' | texte }}</th>
                  <th>{{ 'libelle.exp.dispo.col-reussites' | texte }}</th>
                  <th>{{ 'libelle.exp.dispo.col-taux' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{{ 'libelle.exp.dispo.fenetre-1j' | texte }}</td>
                  <td>{{ 'libelle.exp.dispo.ratio' | texte: { ok: slo.sondes1jOk, total: slo.sondes1jTotal } }}</td>
                  <td><rjs-suite-badge [label]="slo.disponibilite1jPct | pct" [tone]="slo.disponibilite1jPct >= slo.objectifDispoPct ? 'ok' : 'danger'" /></td>
                </tr>
                <tr>
                  <td>{{ 'libelle.exp.dispo.fenetre-7j' | texte }}</td>
                  <td>{{ 'libelle.exp.dispo.ratio' | texte: { ok: slo.sondes7jOk, total: slo.sondes7jTotal } }}</td>
                  <td><rjs-suite-badge [label]="slo.disponibilite7jPct | pct" [tone]="slo.disponibilite7jPct >= slo.objectifDispoPct ? 'ok' : 'danger'" /></td>
                </tr>
                <tr>
                  <td>{{ 'libelle.exp.dispo.fenetre-30j' | texte }}</td>
                  <td>{{ 'libelle.exp.dispo.ratio' | texte: { ok: slo.sondes30jOk, total: slo.sondes30jTotal } }}</td>
                  <td><rjs-suite-badge [label]="slo.disponibilite30jPct | pct" [tone]="slo.disponibilite30jPct >= slo.objectifDispoPct ? 'ok' : 'danger'" /></td>
                </tr>
                <tr>
                  <td>{{ 'libelle.exp.dispo.fenetre-90j' | texte }}</td>
                  <td>{{ 'libelle.exp.dispo.ratio' | texte: { ok: slo.sondes90jOk, total: slo.sondes90jTotal } }}</td>
                  <td><rjs-suite-badge [label]="slo.disponibilite90jPct | pct" [tone]="slo.disponibilite90jPct >= slo.objectifDispoPct ? 'ok' : 'danger'" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      }

      <section class="exp-panel" aria-labelledby="exp-dispo-sondes-h">
        <header class="exp-panel-head">
          <h2 id="exp-dispo-sondes-h" class="exp-panel-title">{{ 'libelle.exp.dispo.sondes-titre' | texte }}</h2>
        </header>
        @if (store.dernierLotSondes().length === 0) {
          <p class="exp-muted">{{ 'libelle.exp.dispo.aucune-sonde' | texte }}</p>
        } @else {
          <div class="exp-table-wrap">
            <table class="exp-table">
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
                      <span class="exp-code">{{ p.probeType }}</span>
                      @if (p.details.message) {
                        <div class="exp-muted">{{ p.details.message }}</div>
                      }
                    </td>
                    <td><span class="exp-code">{{ p.httpStatus }}</span></td>
                    <td>{{ 'libelle.exp.dispo.latence-ms' | texte: { ms: p.latencyMs } }}</td>
                    <td>
                      <rjs-suite-badge
                        [label]="p.ok ? ('libelle.exp.dispo.sonde-ok' | texte) : ('libelle.exp.dispo.sonde-ko' | texte)"
                        [tone]="p.ok ? 'ok' : 'danger'"
                      />
                    </td>
                    <td><span class="exp-muted">{{ p.probedAt ?? '—' }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </section>

    <rjs-suite-drawer
      [open]="tiroirSlo()"
      [title]="'libelle.exp.dispo.modifier-slo' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="tiroirSlo.set(false)"
    >
      <div class="exp-form">
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dispo.slo-cible-dispo' | texte }}</span>
          <input
            id="exp-slo-avail"
            type="number"
            class="exp-input"
            [value]="sloAvailX100()"
            (input)="sloAvailX100.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dispo.slo-cible-read' | texte }}</span>
          <input
            id="exp-slo-read"
            type="number"
            class="exp-input"
            [value]="sloReadMs()"
            (input)="sloReadMs.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dispo.slo-cible-write' | texte }}</span>
          <input
            id="exp-slo-write"
            type="number"
            class="exp-input"
            [value]="sloWriteMs()"
            (input)="sloWriteMs.set(inputValue($event))"
          />
        </label>
        <label class="exp-field">
          <span class="exp-field-label">{{ 'libelle.exp.dispo.slo-cible-nuit' | texte }}</span>
          <input
            id="exp-slo-night"
            type="number"
            class="exp-input"
            [value]="sloNightH()"
            (input)="sloNightH.set(inputValue($event))"
          />
        </label>
        <div class="exp-actions">
          <button
            type="button"
            class="exp-btn exp-btn-primary"
            [disabled]="store.actionEnCours()"
            (click)="enregistrerSlo()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="exp-btn" (click)="tiroirSlo.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ExpDisponibilitePage implements OnInit {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;

  protected readonly tiroirSlo = signal(false);
  protected readonly sloAvailX100 = signal('9990');
  protected readonly sloReadMs = signal('100');
  protected readonly sloWriteMs = signal('250');
  protected readonly sloNightH = signal('26');

  protected readonly sloParcItems = computed(() => this.store.sloParc()?.items ?? []);

  protected readonly joursUptimeBar = computed<SuiteUptimeDay[]>(() =>
    (this.store.sloParc()?.jours30 ?? []).map((jour) => ({
      date: jour.date,
      status: jour.status === 'degraded' ? 'warn' : jour.status === 'down' ? 'fail' : jour.status,
      detail: jour.label,
    })),
  );

  protected readonly resumeUptime30j = computed(() => {
    const slo = this.store.sloCourant();
    if (!slo) return '';
    return texteDuSite('libelle.exp.v2.sup.uptime-30j-resume', {
      dispo: slo.disponibilite30jPct,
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
        value: `${slo.disponibilite30jPct} %`,
        hint: texteDuSite('libelle.exp.dispo.ratio', { ok: slo.sondes30jOk, total: slo.sondes30jTotal }),
        tone: slo.disponibilite30jPct >= slo.objectifDispoPct ? 'ok' : 'danger',
      },
      {
        id: 'budget',
        label: texteDuSite('libelle.exp.dispo.kpi-budget-restant'),
        value: texteDuSite('libelle.exp.dispo.kpi-budget-val', { minutes: slo.budgetRestantMin }),
        hint: texteDuSite('libelle.exp.dispo.kpi-budget-hint', {
          consomme: slo.budgetConsommeMin,
          total: slo.budgetTotalMin,
        }),
        tone: slo.budgetRestantMin <= 0 ? 'danger' : slo.budgetConsommePct >= 50 ? 'warn' : 'ok',
      },
      {
        id: 'objectif',
        label: texteDuSite('libelle.exp.dispo.kpi-objectif'),
        value: `${slo.objectifDispoPct} %`,
        hint: texteDuSite('libelle.exp.dispo.kpi-budget-val', { minutes: slo.budgetTotalMin }),
        tone: 'info',
      },
      {
        id: 'etatSlo',
        label: texteDuSite('libelle.exp.dispo.kpi-etat-slo'),
        value: this.libelleEtatSlo(slo.etatSlo),
        tone: this.toneSlo(slo.etatSlo),
      },
    ];
  });

  ngOnInit(): void {
    void this.store.chargerSloParc();
  }

  protected toneSlo(etat: string): SuiteTone {
    if (etat === 'critical') return 'danger';
    if (etat === 'warning') return 'warn';
    return 'ok';
  }

  protected libelleEtatSlo(etat: string): string {
    if (etat === 'critical') return texteDuSite('libelle.exp.sup.etat-critical');
    if (etat === 'warning') return texteDuSite('libelle.exp.sup.etat-warning');
    return texteDuSite('libelle.exp.sup.etat-ok');
  }

  protected tonePolitiqueBudget(politique: ExpSloParcItem['politiqueBudget']): SuiteTone {
    if (politique === 'gel_recommande') return 'danger';
    if (politique === 'vigilance') return 'warn';
    return 'ok';
  }

  protected libellePolitiqueBudget(politique: ExpSloParcItem['politiqueBudget']): string {
    if (politique === 'gel_recommande') return texteDuSite('libelle.exp.v2.sup.politique-gel');
    if (politique === 'vigilance') return texteDuSite('libelle.exp.v2.sup.politique-vigilance');
    return texteDuSite('libelle.exp.v2.sup.politique-normal');
  }

  protected async lancerSondes(): Promise<void> {
    const inst = this.store.instanceCourante();
    const origin = typeof window !== 'undefined' && /^https?:\/\//.test(window.location?.origin ?? '')
      ? window.location.origin
      : undefined;
    const baseUrl = inst?.isLocal && origin ? origin : (inst?.baseUrl || origin);
    const ok = await this.store.executerSondes(baseUrl ? { baseUrl } : { mode: 'simule' });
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
      availabilityPctX100: parseSloEntier(this.sloAvailX100(), 9990),
      readP95Ms: parseSloEntier(this.sloReadMs(), 100),
      writeP95Ms: parseSloEntier(this.sloWriteMs(), 250),
      maxNightAgeH: parseSloEntier(this.sloNightH(), 26),
    });
    if (ok) {
      this.tiroirSlo.set(false);
      void this.store.chargerSloParc();
    }
  }
}
