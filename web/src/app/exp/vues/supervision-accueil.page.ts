import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteFamilleComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMomentPipe,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  suiteFigure,
  suiteState,
  type SuiteEnfantEtat,
  type SuiteKpi,
} from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { ExpStore } from '../tampon/exp.store';

/** Outil d'accueil de Supervision : ce que ses enfants mesurent, puis les alertes ouvertes et les deux mesures à relancer. */
@Component({
  selector: 'supervision-accueil-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, TextePipe, SuiteFamilleComponent, SuiteKpiStripComponent, SuiteLinkPipe, SuiteMomentPipe, SuitePanelComponent,
    SuitePhaseComponent, SuiteStateComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
        <rjs-suite-famille membre="supervision" [etats]="enfants()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="store.capturerMetriques()">
            {{ 'libelle.exp.sup.capturer' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours() || !store.instanceId()" (click)="store.executerSondes()">
            {{ 'libelle.exp.dispo.lancer-sondes' | texte }}
          </button>
        </ng-container>

        <rjs-suite-panel [title]="'libelle.exp.sup.alertes-titre' | texte">
          <a panelActions class="suite-btn" [routerLink]="'exp-supervision' | suiteLink">{{ 'libelle.site.calendar.ouvrir' | texte }}</a>
          @for (alerte of store.alertesOuvertes(); track alerte.id) {
            <div class="suite-row">
              <div>
                <span class="suite-code">{{ alerte.ruleCode }}</span>
                <strong>{{ alerte.summary }}</strong>
                <div class="suite-muted">{{ alerte.firedAt | suiteMoment }}</div>
              </div>
              <div class="suite-actions">
                <rjs-suite-state [of]="etats.mesure" [value]="alerte.severity" />
                <rjs-suite-state [of]="etats.alerte" [value]="alerte.status" />
              </div>
            </div>
          } @empty {
            <p class="suite-muted">{{ 'libelle.exp.union.alertes-vide' | texte }}</p>
          }
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
})
export class SupervisionAccueilPage {
  protected readonly store = inject(ExpStore);
  protected readonly etats = EXP_ETATS;

  private readonly alertes = computed(() => ({
    value: this.store.alertesOuvertes().length,
    tone: this.store.alertesCritiques().length > 0 ? 'danger' as const : this.store.alertesOuvertes().length > 0 ? 'warn' as const : 'ok' as const,
  }));

  private readonly disponibilite = computed(() => {
    const slo = this.store.sloCourant();
    return slo && slo.sondes30jTotal > 0
      ? { value: percentText(slo.disponibilite30jPct), tone: suiteState(EXP_ETATS.mesure, slo.etatSlo).tone }
      : { value: '—', tone: 'neutral' as const };
  });

  /** Sans banc mesuré, aucune régression n'est dite absente. */
  private readonly regressions = computed(() => (this.store.bancs().length > 0
    ? { value: this.store.regressionsCount(), tone: this.store.regressionsCount() > 0 ? 'danger' as const : 'ok' as const }
    : { value: '—', tone: 'neutral' as const }));

  protected readonly enfants = computed((): Record<string, SuiteEnfantEtat> => ({
    alertes: { ...this.alertes(), label: texteDuSite('libelle.exp.union.etat-alertes') },
    disponibilite: { ...this.disponibilite(), label: texteDuSite('libelle.exp.union.etat-disponibilite') },
    performances: { ...this.regressions(), label: texteDuSite('libelle.exp.union.etat-performances') },
  }));

  protected readonly kpis = computed((): SuiteKpi[] => {
    const slo = this.store.sloCourant();
    const mesuree = Boolean(slo && slo.sondes30jTotal > 0);
    return [
      { id: 'alertes', tool: 'exp-supervision', label: texteDuSite('libelle.exp.sup.kpi-alertes'), ...this.alertes() },
      {
        id: 'disponibilite', tool: 'exp-disponibilite', label: texteDuSite('libelle.exp.dispo.kpi-dispo-30j'), ...this.disponibilite(),
        hint: slo && mesuree
          ? texteDuSite('libelle.exp.dispo.kpi-dispo-hint', { ok: slo.sondes30jOk, total: slo.sondes30jTotal })
          : texteDuSite('libelle.exp.dispo.kpi-dispo-vide'),
      },
      {
        id: 'budget', tool: 'exp-disponibilite', label: texteDuSite('libelle.exp.dispo.kpi-budget-restant'),
        value: slo && mesuree ? texteDuSite('libelle.exp.dispo.kpi-budget-val', { minutes: suiteFigure(slo.budgetRestantMin) }) : '—',
        tone: slo && mesuree ? suiteState(EXP_ETATS.mesure, slo.etatSlo).tone : 'neutral',
      },
      { id: 'regressions', tool: 'exp-performances', label: texteDuSite('libelle.exp.union.kpi-regressions'), ...this.regressions() },
    ];
  });
}
