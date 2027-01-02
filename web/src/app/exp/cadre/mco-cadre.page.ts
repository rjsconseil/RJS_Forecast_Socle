import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { SuiteApplicationComponent, SuiteStateComponent, type SuiteAlert, type SuiteBadges, type SuiteBridge, type SuiteCreation } from '../../suite-cadre';
import { MCO_SUITE } from '../mco.application';
import { ExpStore, type ExpLecture } from '../tampon/exp.store';
import { ExpCadre } from './exp-cadre';

/** Poupée 3 · MCO : ses nuits, ses sauvegardes, ses rituels et ses incidents. */
@Component({
  selector: 'exp-mco-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExpStore],
  imports: [TextePipe, SuiteApplicationComponent, SuiteStateComponent],
  templateUrl: './exp-cadre.html',
})
export class McoCadrePage extends ExpCadre {
  protected readonly fiche = MCO_SUITE;
  protected readonly lectures: readonly ExpLecture[] = ['mco', 'incidents'];

  protected readonly pastilles = computed((): SuiteBadges<typeof MCO_SUITE> => {
    const synthese = this.store.syntheseCourante();
    return {
      'exp-mco': { value: synthese?.rituelsEnRetard || null, tone: 'warn' },
      'exp-incidents': { value: synthese?.incidentsOuverts || null, tone: (synthese?.incidentsP1P2Ouverts ?? 0) > 0 ? 'danger' : 'warn' },
    };
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'incident', key: 'I', tool: 'exp-incidents', label: texteDuSite('libelle.exp.v2.cadre.action-incident') },
    { kind: 'sync-night', key: 'N', tool: 'exp-mco', label: texteDuSite('libelle.exp.v2.cadre.action-nuits') },
  ]);

  /** Un incident grave passe avant une sauvegarde à reprendre. */
  protected readonly alerte = computed((): SuiteAlert | null => {
    const synthese = this.store.syntheseCourante();
    if (!synthese) return null;
    if (synthese.incidentsP1P2Ouverts > 0) {
      return this.alerteVers('exp-incidents', 'libelle.exp.union.alerte-incident-titre', texteDuSite('libelle.exp.union.alerte-incident-texte', { nb: synthese.incidentsP1P2Ouverts }));
    }
    return synthese.dernierEtatNuit === 'echec' || !synthese.regle321Conforme
      ? this.alerteVers('exp-mco', 'libelle.exp.v2.cadre.alerte-mco-titre', texteDuSite('libelle.exp.v2.cadre.alerte-mco-texte', { code: synthese.code }))
      : null;
  });

  protected readonly ponts = computed((): SuiteBridge[] => [this.versMaintenance(), this.versSupervision(), ...this.versLaFratrie()]);

  protected async lancer(geste: string): Promise<void> {
    if (geste === 'sync-night') await this.store.synchroniserNuits();
    await this.liens.open(geste === 'sync-night' ? 'exp-mco' : 'exp-incidents');
  }
}
