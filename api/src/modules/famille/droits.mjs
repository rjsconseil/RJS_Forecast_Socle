// Qui peut faire quoi dans le foyer. La personne est `ctx.acteurId` ; la partition lue ou écrite est `ctx.userId`.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';

const R = ETATS.familleRole;
export const estActif = (membre) => estDansGroupe('MB_budget_participants', 'status', membre.statut, 'actif');
/** Dans le foyer, ou invité à le rejoindre. */
export const estPresent = (membre) => !estDansGroupe('MB_budget_participants', 'status', membre.statut, 'retire');
export const estParent = (membre) => estDansGroupe('FB_membres', 'role', membre.role, 'parent');
export const estPilote = (membre) => estDansGroupe('FB_membres', 'role', membre.role, 'pilote');

/** Les gestes du foyer et les rôles qui les ont. */
const GESTES = Object.freeze({
  configurer: { roles: [R.parent_pilote], refus: 'Seul un parent pilote règle le foyer, ses clés, ses plafonds et ses rôles.' },
  gerer: { roles: [R.parent_pilote, R.co_pilote], refus: 'Ce geste est réservé aux parents du foyer.' },
  proposer: { roles: [R.parent_pilote, R.co_pilote, R.membre_contributeur, R.observateur], refus: 'Rejoins le foyer pour participer.' },
  contribuer: { roles: [R.parent_pilote, R.co_pilote, R.membre_contributeur], refus: 'Un observateur suit le projet sans modifier son contenu.' },
});

/** La couleur de chacun : celle qu'il a choisie, sinon la première que personne n'a prise. */
function avecCouleur(membres) {
  const libres = LISTES_ETATS.familleCouleur.filter((couleur) => !membres.some((m) => m.couleur === couleur));
  return membres.map((m) => (m.couleur ? m : { ...m, couleur: libres.shift() ?? LISTES_ETATS.familleCouleur[0] }));
}

/** `partage()` : le budget partagé du middleware Budget, ouvert avec ces mêmes droits. */
export function createDroits(socle, partage) {
  const { om } = socle;
  const foyerDe = (etat, ctx) => partage().acces.foyerDe(etat, ctx);
  /** Un membre : le participant du budget partagé (son identifiant et sa version), et ce que l'application en sait. */
  const enrichir = (etat, participant) => {
    const [fiche] = om.by(etat, 'membre', 'participantId', participant.id);
    return { ...participant, role: fiche.role, vueBudget: fiche.vueBudget, poidsVote: fiche.poidsVote, couleur: fiche.couleur ?? null, embleme: fiche.embleme ?? null, ficheId: fiche.id };
  };
  const membresDe = (etat, ctx) => avecCouleur(partage().acces.participants(etat, ctx).map((p) => enrichir(etat, p)));
  /** Le membre actif qui agit, ou `null`. */
  const acteurOuNul = (etat, ctx) => membresDe(etat, ctx).find((m) => m.compteId === ctx.acteurId && estActif(m)) ?? null;

  function acteur(etat, ctx) {
    const membre = acteurOuNul(etat, ctx);
    if (!membre) fail('FORBIDDEN', 'Tu ne fais partie d’aucun foyer : crée le tien ou rejoins celui de ta famille avec son code.');
    return membre;
  }

  /** Le membre qui agit, s'il a droit à ce geste ; sinon un refus lisible. */
  function exiger(etat, ctx, geste) {
    const membre = acteur(etat, ctx);
    const { roles, refus } = GESTES[geste];
    if (!roles.includes(membre.role)) fail('FORBIDDEN', refus, { geste, role: membre.role });
    return membre;
  }

  const participe = (etat, membre, projetId) => om.by(etat, 'participant', 'projetId', projetId).some((p) => p.membreId === membre.id && p.actif);

  /** Un geste sur un projet : y participer suffit, ou être parent. */
  function exigerParticipation(etat, ctx, projetId, geste = 'proposer') {
    const membre = exiger(etat, ctx, geste);
    if (!estParent(membre) && !participe(etat, membre, projetId)) fail('FORBIDDEN', 'Tu ne participes pas à ce projet.', { projetId });
    return membre;
  }

  /** Budget détaillé : les parents, et le contributeur à qui un pilote l'a ouvert. */
  const voitTout = (membre) => estParent(membre)
    || (membre.role === R.membre_contributeur && estDansGroupe('FB_membres', 'vueBudget', membre.vueBudget, 'complete'));

  return { foyerDe, membresDe, acteur, acteurOuNul, exiger, participe, exigerParticipation, voitTout };
}
