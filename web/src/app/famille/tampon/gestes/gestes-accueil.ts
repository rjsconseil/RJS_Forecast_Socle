import { Injectable, inject } from '@angular/core';
import { FamilleFoyer } from '../famille-foyer';
import { FamilleGestes } from '../famille-gestes';
import { jourLocal } from '../famille-jours';
import { champ, depuisListe } from './champs';

/** Premiers pas : créer son foyer, ou rejoindre celui d'un proche avec le code reçu. */
@Injectable({ providedIn: 'root' })
export class GestesAccueil {
  private readonly gestes = inject(FamilleGestes);
  private readonly foyer = inject(FamilleFoyer);

  creerFoyer(): void {
    this.gestes.ouvrir({
      cle: 'creer-foyer', titre: 'libelle.famille.geste.creer-mon-foyer', demande: 'CHUB.FAMILLE.FOYER.CREER', valider: 'libelle.famille.action.creer-le-foyer', message: 'libelle.famille.message.foyer-cree',
      champs: [
        champ('nom', 'texte', 'libelle.famille.champ.nom-du-foyer', { requis: true }),
        champ('monNom', 'texte', 'libelle.famille.champ.mon-prenom', { requis: true }),
        champ('revenuMensuel', 'montant', 'libelle.famille.champ.revenu-mensuel', { aide: 'libelle.famille.aide.revenu-mensuel' }),
        champ('ancrage', 'nombre', 'libelle.famille.champ.ancrage', { requis: true, aide: 'libelle.famille.aide.ancrage' }),
        champ('demarrage', 'date', 'libelle.famille.champ.demarrage', { requis: true }),
        champ('cle', 'choix', 'libelle.famille.champ.cle', { requis: true, aide: 'libelle.famille.aide.cle', choix: () => depuisListe(this.foyer.liste('familleCle'), ['personnel', 'pourcentages']) }),
        champ('argentDePoche', 'case', 'libelle.famille.champ.argent-de-poche-active', { aide: 'libelle.famille.aide.argent-de-poche' }),
      ],
      valeurs: { ancrage: '1', demarrage: jourLocal(), cle: this.foyer.cleProposee() },
      composer: ({ monNom, revenuMensuel, ...foyer }) => ({ ...foyer, devise: 'EUR', pilote: { nom: monNom, revenuMensuel } }),
    });
  }

  rejoindre(): void {
    this.gestes.ouvrir({
      cle: 'rejoindre', titre: 'libelle.famille.geste.rejoindre-un-foyer', demande: 'CHUB.FAMILLE.MEMBRES.REJOINDRE', valider: 'libelle.famille.action.rejoindre', message: 'libelle.famille.message.foyer-rejoint',
      champs: [champ('code', 'texte', 'libelle.famille.champ.code-invitation', { requis: true, aide: 'libelle.famille.aide.code-invitation' })],
    });
  }
}
