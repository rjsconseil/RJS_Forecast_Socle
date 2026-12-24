import { Injectable, inject } from '@angular/core';
import { traduireErreurTampon } from '../../../platform/tampon';
import { FamilleAcces } from '../famille-acces';
import { FamilleGestes } from '../famille-gestes';
import { GestesFoyer } from './gestes-foyer';

/** Les premières saisies d'un foyer, faites depuis l'accueil : ce qui revient chaque mois. */
@Injectable({ providedIn: 'root' })
export class GestesDepart {
  private readonly acces = inject(FamilleAcces);
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(GestesFoyer);

  /** Un revenu ou une dépense régulière : les postes proposés sont ceux de ce sens. */
  async prevoir(sens: 'recette' | 'depense'): Promise<void> {
    try {
      const { postes, cycle } = await this.acces.lire('CHUB.FAMILLE.BUDGET.LIRE');
      this.foyer.creerSerie(postes.filter((p) => p.sens === sens), cycle);
    } catch (erreur) {
      this.gestes.annoncer(traduireErreurTampon(erreur).messageUtilisateur, true);
    }
  }
}
