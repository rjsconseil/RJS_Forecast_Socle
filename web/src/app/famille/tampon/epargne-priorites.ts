// Ce qui compte d'abord sur chaque page de l'épargne : le bloc « Priorité » de la colonne de droite. Chaque page regarde ses
// propres chiffres ; aucune ne répète la phrase d'une autre.
import type { Params } from '@angular/router';
import { familleUrl } from '../famille-parcours';
import { invitationAClore, moisDuJour, objectifQuiPresse, phrase, prochainObjectif, raisonDeLObjectif } from './epargne-mots';
import type { CycleAClore, LecturePatrimoine, Objectif } from './famille-modeles';

/** Le bloc « Priorité » d'une page : un lien vers la page qui règle le point, ou une action à faire ici. */
export interface PrioriteDePage { ton: 'danger' | 'attente' | 'succes' | 'info'; titre: string; detail: string; lien?: string; requete?: Params; action?: string }

const t = phrase;
const objectifs = (o?: Objectif): Pick<PrioriteDePage, 'lien' | 'requete'> => ({ lien: familleUrl('objectifs'), requete: o ? { objectif: o.id } : {} });

/** Un cycle terminé qui attend d'être clos : ce que la clôture ferait à l'épargne. */
export const prioriteDuCycleAClore = (c: CycleAClore): PrioriteDePage => ({
  ton: 'attente', titre: invitationAClore(c), lien: familleUrl('cloture'), requete: { cycle: c.cle },
  detail: t(c.soldeRealiseCents < 0 ? 'libelle.famille.priorite.cloture-prend' : 'libelle.famille.priorite.cloture-verse', { montant: c.soldeRealiseCents }),
});

/** Le prochain objectif à se remplir, avec son mois. */
const bonneNouvelle = (o: Objectif): PrioriteDePage => ({
  ton: 'succes', titre: t('libelle.famille.objectif.priorite.prochain', { nom: o.nom }), ...objectifs(o),
  detail: o.suivi.atteintLe ? t('libelle.famille.priorite.prochain-date', { mois: moisDuJour(o.suivi.atteintLe) }) : raisonDeLObjectif(o),
});

/** Patrimoine : une épargne trop promise, puis un cycle à clore, un objectif qui presse, et sinon le prochain à se remplir. */
export function prioriteDuPatrimoine(d: LecturePatrimoine): PrioriteDePage {
  if (d.courant && d.courant.libreCents < 0) {
    return { ton: 'danger', titre: t('libelle.famille.priorite.trop-promise'), detail: t('libelle.famille.priorite.trop-promise.detail', { montant: d.courant.libreCents }), ...objectifs() };
  }
  if (d.aClore) return prioriteDuCycleAClore(d.aClore);
  const presse = objectifQuiPresse(d.objectifs);
  if (presse) return { ton: 'attente', titre: presse.nom, detail: raisonDeLObjectif(presse), ...objectifs(presse) };
  const prochain = prochainObjectif(d);
  if (prochain) return bonneNouvelle(prochain);
  return d.visees.enCours
    ? { ton: 'succes', titre: t('libelle.famille.priorite.epargne-a-jour'), detail: t('libelle.famille.priorite.epargne-a-jour.detail') }
    : { ton: 'info', titre: t('libelle.famille.priorite.donner-un-but'), detail: t('libelle.famille.priorite.donner-un-but.detail'), action: t('libelle.famille.geste.creer-un-objectif') };
}

/** Ce que le bouton de la priorité fait sur la page Objectifs, et pour lequel. */
export interface PrioriteDesObjectifs extends PrioriteDePage { geste?: 'epargner' | 'atteindre' | 'creer'; objectif?: Objectif }

/** Objectifs : celui qui prend du retard et ce qu'il demande, puis une somme réunie à fêter, sinon le prochain à se remplir. */
export function prioriteDesObjectifs(d: LecturePatrimoine): PrioriteDesObjectifs {
  const presse = objectifQuiPresse(d.objectifs);
  const reuni = d.objectifs.find((o) => o.suivi.raison === 'reuni');
  if (reuni && presse?.suivi.etat !== 'en_retard') {
    return { ton: 'succes', titre: t('libelle.famille.priorite.reuni', { nom: reuni.nom }), detail: t('libelle.famille.priorite.reuni.detail'), geste: 'atteindre', objectif: reuni, action: t('libelle.famille.objectif.marquer-atteint') };
  }
  if (presse) {
    const manque = presse.cyclePresent?.manqueCents;
    return {
      ton: 'attente', titre: presse.nom, geste: 'epargner', objectif: presse, action: t('libelle.famille.action.mettre-de-cote'),
      detail: manque ? t('libelle.famille.priorite.objectif-attend', { montant: manque }) : raisonDeLObjectif(presse),
    };
  }
  const prochain = prochainObjectif(d);
  if (prochain) {
    const { lien: _lien, requete: _requete, ...nouvelle } = bonneNouvelle(prochain);
    return nouvelle;
  }
  return { ton: 'info', titre: t('libelle.famille.priorite.un-reve'), detail: t('libelle.famille.priorite.un-reve.detail'), action: t('libelle.famille.geste.creer-un-objectif'), geste: 'creer' };
}
