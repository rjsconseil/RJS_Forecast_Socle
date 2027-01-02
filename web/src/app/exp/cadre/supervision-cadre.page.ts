import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { SuiteApplicationComponent, SuiteStateComponent, suiteState, type SuiteAlert, type SuiteBadges, type SuiteBridge, type SuiteCreation } from '../../suite-cadre';
import { EXP_ETATS } from '../exp.etats';
import { SUPERVISION_SUITE } from '../supervision.application';
import { ExpStore, type ExpLecture } from '../tampon/exp.store';
import { ExpCadre } from './exp-cadre';

/** Poupée 3 · Supervision : ses alertes, sa disponibilité et ses performances. */
@Component({
  selector: 'exp-supervision-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExpStore],
  imports: [TextePipe, SuiteApplicationComponent, SuiteStateComponent],
  templateUrl: './exp-cadre.html',
})
export class SupervisionCadrePage extends ExpCadre {
  protected readonly fiche = SUPERVISION_SUITE;
  protected readonly lectures: readonly ExpLecture[] = ['supervision', 'disponibilite', 'performances'];

  protected readonly pastilles = computed((): SuiteBadges<typeof SUPERVISION_SUITE> => {
    const disponibilite = this.store.sloCourant();
    return {
      'exp-supervision': { value: this.store.alertesOuvertes().length || null, tone: this.store.alertesCritiques().length > 0 ? 'danger' : 'warn' },
      'exp-disponibilite': disponibilite && disponibilite.sondes30jTotal > 0
        ? { value: percentText(disponibilite.disponibilite30jPct), tone: suiteState(EXP_ETATS.mesure, disponibilite.etatSlo).tone }
        : undefined,
      'exp-performances': { value: this.store.regressionsCount() || null, tone: 'danger' },
    };
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'capture', key: 'C', tool: 'exp-supervision', label: texteDuSite('libelle.exp.v2.cadre.action-capturer') },
    { kind: 'probes', key: 'S', tool: 'exp-disponibilite', label: texteDuSite('libelle.exp.v2.cadre.action-sondes') },
  ]);

  /** De la plus pressante à la moins pressante : alertes critiques, budget d'erreur, performances. */
  protected readonly alerte = computed((): SuiteAlert | null => {
    const critiques = this.store.alertesCritiques().length;
    if (critiques > 0) {
      return this.alerteVers('exp-supervision', 'libelle.exp.v2.cadre.alerte-crit-titre', texteDuSite('libelle.exp.v2.cadre.alerte-crit-texte', { nb: critiques }));
    }
    const disponibilite = this.store.sloCourant();
    if (disponibilite && (disponibilite.etatSlo === 'critical' || disponibilite.budgetConsommePct >= 75)) {
      return this.alerteVers('exp-disponibilite', 'libelle.exp.v2.cadre.alerte-slo-titre', texteDuSite('libelle.exp.v2.cadre.alerte-slo-texte', { pct: percentText(disponibilite.budgetConsommePct) }));
    }
    const regressions = this.store.regressionsCount();
    return regressions > 0
      ? this.alerteVers('exp-performances', 'libelle.exp.v2.cadre.alerte-perf-titre', texteDuSite('libelle.exp.v2.cadre.alerte-perf-texte', { nb: regressions }))
      : null;
  });

  protected readonly ponts = computed((): SuiteBridge[] => [this.versMaintenance(), this.versMco(), ...this.versLaFratrie()]);

  protected async lancer(geste: string): Promise<void> {
    if (geste === 'capture') {
      if (await this.store.capturerMetriques()) this.confirmer('exp-supervision', 'libelle.exp.v2.cadre.toast-capture');
    } else if (await this.store.executerSondes()) {
      this.confirmer('exp-disponibilite', 'libelle.exp.v2.cadre.toast-sondes');
    }
  }
}
