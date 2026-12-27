import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  type SuiteKpi,
  type SuiteTone,
} from '../../suite-cadre';
import { ExpStore } from '../tampon/exp.store';

/**
 * Vue `/exploitation/disponibilite` : jauge SVG `rjs-suite-gauge` SLO 30 j (`>= 99,9 %`),
 * compteur de budget d'erreur restant (minutes), édition des cibles SLO, tableau multi-fenêtres
 * SQL (`1 j / 7 j / 30 j / 90 j`) et résultats des 5 sondes synthétiques (`OBS-04`).
 */
@Component({
  selector: 'exp-disponibilite-page',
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
    @if (store.sloCourant(); as slo) {
      <rjs-suite-kpi-strip [items]="kpis()" />
    }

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
export class ExpDisponibilitePage {
  protected readonly store = inject(ExpStore);
  protected readonly inputValue = inputValue;

  protected readonly tiroirSlo = signal(false);
  protected readonly sloAvailX100 = signal('9990');
  protected readonly sloReadMs = signal('100');
  protected readonly sloWriteMs = signal('250');
  protected readonly sloNightH = signal('26');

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

  protected async lancerSondes(): Promise<void> {
    const inst = this.store.instanceCourante();
    const origin = typeof window !== 'undefined' && /^https?:\/\//.test(window.location?.origin ?? '')
      ? window.location.origin
      : undefined;
    const baseUrl = inst?.isLocal && origin ? origin : (inst?.baseUrl || origin);
    await this.store.executerSondes(baseUrl ? { baseUrl } : { mode: 'simule' });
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
      availabilityPctX100: Number(this.sloAvailX100()),
      readP95Ms: Number(this.sloReadMs()),
      writeP95Ms: Number(this.sloWriteMs()),
      maxNightAgeH: Number(this.sloNightH()),
    });
    if (ok) this.tiroirSlo.set(false);
  }
}
