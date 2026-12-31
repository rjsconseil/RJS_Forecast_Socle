// Ce qui compte d'abord sur chaque page de l'épargne : le bloc « Priorité » de la colonne de droite. Chaque page regarde ses
// propres chiffres ; aucune ne répète la phrase d'une autre.
import type { Params } from '@angular/router';
import { texteDuSite } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { aCloreAvant } from './cloture-mots';
import { invitationAClore, moisDuJour, moisSeul, objectifQuiPresse, prochainObjectif, raisonDeLObjectif } from './epargne-mots';
import { moisDuCycle } from './famille-jours';
import type { CycleAClore, LectureBilans, LectureCloture, LecturePatrimoine, Objectif } from './famille-modeles';

/** Le bloc « Priorité » d'une page : un lien vers la page qui règle le point, ou une action à faire ici. */
export interface PrioriteDePage { ton: 'danger' | 'attente' | 'succes' | 'info'; titre: string; detail: string; lien?: string; requete?: Params; action?: string }

const t = texteDuSite;
const objectifs = (o?: Objectif): Pick<PrioriteDePage, 'lien' | 'requete'> => ({ lien: familleUrl('objectifs'), requete: o ? { objectif: o.id } : {} });

/** Un cycle terminé qui attend d'être clos : ce que la clôture ferait à l'épargne. */
export const prioriteDuCycleAClore = (c: CycleAClore): PrioriteDePage => ({
  ton: 'attente', titre: invitationAClore(c), lien: familleUrl('cloture'), requete: { cycle: c.cle },
  detail: t(c.soldeRealiseCents < 0 ? 'libelle.famille.priorite.cloture-prend' : 'libelle.famille.priorite.cloture-verse', { montant: Math.abs(c.soldeRealiseCents) }),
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

/** Clôture : ce que fait le bouton de la priorité. */
export interface PrioriteDeLaCloture extends PrioriteDePage { geste?: 'regler' | 'clore' }

/** Clôture : le point qui bloque, puis un cycle prêt, puis le cycle à venir. Un cycle clos renvoie à celui qui attend. */
export function prioriteDeLaCloture(d: LectureCloture): PrioriteDeLaCloture {
  const mois = moisSeul(d.cycle.cle), avant = aCloreAvant(d), autre = d.aFermer.find((c) => c.cle !== d.cycle.cle);
  if (d.cycle.clos && !autre) return { ton: 'succes', titre: t('libelle.famille.priorite.cloture-a-jour'), detail: t('libelle.famille.priorite.cloture-a-jour.detail') };
  if (d.cycle.clos && autre) return { ton: 'attente', titre: t('libelle.famille.priorite.cloture-autre', { mois: moisSeul(autre.cle) }), detail: '', lien: familleUrl('cloture'), requete: { cycle: autre.cle } };
  if (avant) return { ton: 'attente', titre: t('libelle.famille.priorite.cloture-avant', { mois: moisSeul(avant.cle) }), detail: t('libelle.famille.priorite.cloture-avant.detail'), lien: familleUrl('cloture'), requete: { cycle: avant.cle } };
  if (d.pret) return { ton: 'succes', titre: t('libelle.famille.priorite.cloture-prete', { mois: moisDuCycle(d.cycle.cle) }), detail: t(d.resultatCents < 0 ? 'libelle.famille.priorite.cloture-prend' : 'libelle.famille.priorite.cloture-verse', { montant: Math.abs(d.resultatCents) }), geste: 'clore', action: t('libelle.famille.cloture.inviter-pret', { mois }) };
  const [point] = d.points;
  if (point && (d.cycle.phase === 'passe' || point.retard)) {
    return { ton: 'attente', titre: point.libelle, detail: t('libelle.famille.priorite.cloture-point', { montant: point.montantCents, jour: point.datePrevue, mois }), geste: 'regler', action: t('libelle.famille.action.regler') };
  }
  return { ton: 'info', titre: t('libelle.famille.priorite.cloture-plus-tard', { jour: d.cycle.fin }), detail: d.suivi.restants ? t('libelle.famille.cloture.regler.en-cours', { nombre: d.suivi.restants }) : t('libelle.famille.cloture.regler.bien', { nombre: d.suivi.points }) };
}

/** Bilans : un cycle fini qui attend d'être clos, sinon ce que le dernier cycle clos a laissé. */
export function prioriteDesBilans(d: LectureBilans): PrioriteDePage {
  if (d.aClore) return prioriteDuCycleAClore(d.aClore);
  const dernier = d.cycles.filter((c) => c.clos).sort((a, b) => b.debut.localeCompare(a.debut))[0];
  if (!dernier) return { ton: 'info', titre: t('libelle.famille.priorite.bilan-premier'), detail: t('libelle.famille.priorite.bilan-premier.detail') };
  const lien = { lien: familleUrl('bilans'), requete: { cycle: dernier.cle } };
  if (dernier.soldeCents < 0) return { ton: 'info', titre: t('libelle.famille.priorite.bilan-pris', { montant: Math.abs(dernier.soldeCents) }), detail: t('libelle.famille.priorite.bilan-dernier', { mois: moisSeul(dernier.cle) }), ...lien };
  return { ton: 'succes', titre: t('libelle.famille.priorite.bilan-gagne', { montant: dernier.soldeCents }), detail: t('libelle.famille.priorite.bilan-dernier', { mois: moisSeul(dernier.cle) }), ...lien };
}
