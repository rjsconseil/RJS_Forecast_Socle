import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { SuiteApplicationComponent, SuiteStateComponent, type SuiteAlert, type SuiteBadges, type SuiteBridge, type SuiteCreation } from '../../suite-cadre';
import { MAINTENANCE_SUITE } from '../maintenance.application';
import { ExpStore, type ExpLecture } from '../tampon/exp.store';
import { ExpCadre } from './exp-cadre';

/** Poupée 3 · Maintenance : ses instances, leurs réglages et les applications à mettre à jour. */
@Component({
  selector: 'exp-maintenance-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExpStore],
  imports: [TextePipe, SuiteApplicationComponent, SuiteStateComponent],
  templateUrl: './exp-cadre.html',
})
export class MaintenanceCadrePage extends ExpCadre {
  protected readonly fiche = MAINTENANCE_SUITE;
  /** La fiche d'une instance montre aussi sa dernière nuit et sa disponibilité. */
  protected readonly lectures: readonly ExpLecture[] = ['installation', 'distribution', 'mco', 'disponibilite'];

  protected readonly pastilles = computed((): SuiteBadges<typeof MAINTENANCE_SUITE> => ({
    'exp-inventaire': { value: this.store.instances().length || null, tone: 'info' },
    'exp-installation': { value: this.store.manifestes().length || null, tone: 'neutral' },
    'exp-catalogue-n3': { value: this.store.applicationsAMettreAJour() || null, tone: 'warn' },
  }));

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'install', key: 'Y', tool: 'exp-installation', label: texteDuSite('libelle.exp.v2.cadre.action-yaml') },
  ]);

  protected readonly alerte = computed((): SuiteAlert | null => {
    const aMettreAJour = this.store.applicationsAMettreAJour();
    return aMettreAJour > 0
      ? this.alerteVers('exp-catalogue-n3', 'libelle.exp.union.alerte-maj-titre', texteDuSite('libelle.exp.union.alerte-maj-texte', { nb: aMettreAJour }))
      : null;
  });

  protected readonly ponts = computed((): SuiteBridge[] => [this.versMco(), this.versSupervision(), ...this.versLaFratrie()]);

  protected async lancer(geste: string): Promise<void> {
    if (geste === 'install') await this.liens.open('exp-installation');
  }
}
