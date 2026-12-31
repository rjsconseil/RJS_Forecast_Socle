// Le mois de la famille, pas à pas : cinq étapes, et pour chacune son état et sa raison ; puis l'ordre du jour du conseil de
// famille et les premiers pas d'un nouveau foyer. Rien n'est calculé ici : chaque règle regarde une ligne que la base a déjà
// calculée, et la première qui s'applique parle. Une personne qui ne voit pas le budget complet ne reçoit que les étapes où
// elle a quelque chose à faire.

import { anneeDe, moisDe } from '../../../../m_moteur/api/m_clock.mjs';

const A_JOUR = 'a_jour';
const A_SURVEILLER = 'a_surveiller';
const A_FAIRE = 'a_faire';
/** Le conseil de famille se prépare dans la dernière semaine du cycle. */
const DERNIERS_JOURS = 7;

const etape = (cle, etat, motif, faits = {}) => ({
  id: cle, etat, motif, nombre: null, montantCents: null, date: null, sujet: null, cibleType: null, cibleId: null, projetId: null, ...faits,
});
/** Ce qu'un point d'attention sait déjà dire : son objet, sa date, son montant et où il se règle. */
const depuis = (alerte) => (alerte ? { sujet: alerte.libelle, date: alerte.date, montantCents: alerte.montantCents, cibleType: alerte.cibleType, cibleId: alerte.cibleId, projetId: alerte.projetId } : {});
/** Le premier point d'attention d'une sorte ; ils arrivent déjà du plus pressé au moins pressé. */
const premier = (alertes, sorte) => alertes.find((a) => a.type === sorte);
/** Une tâche à faire avancer. */
const versTache = (tache) => (tache ? { sujet: tache.titre, date: tache.jour, cibleType: 'jalon', cibleId: tache.id, projetId: tache.projetId } : {});

/** Les revenus, les charges et les plafonds du mois sont-ils en place ? */
function preparer({ cycle, plafonds }) {
  if (!cycle.revenusAttendusCents) return etape('preparer', A_FAIRE, 'sans-revenu');
  if (!cycle.depensesTotalCents) return etape('preparer', A_FAIRE, 'sans-depense');
  if (!plafonds?.plafonnes) return etape('preparer', A_SURVEILLER, 'sans-plafond');
  return etape('preparer', A_JOUR, 'pret', { nombre: plafonds.plafonnes });
}

/** Ce qui devait être payé l'est-il, et tient-on dans le budget ? */
function vivre({ cycle, plafonds, alertes, prochaine }) {
  const retards = alertes.filter((a) => a.type === 'retard');
  if (retards.length) return etape('vivre', A_FAIRE, 'retard', { ...depuis(retards[0]), nombre: retards.length });
  if (cycle.soldeProjeteCents < 0) return etape('vivre', A_FAIRE, 'decouvert', { montantCents: cycle.soldeProjeteCents });
  if (plafonds?.depasses) return etape('vivre', A_SURVEILLER, 'plafond', { ...depuis(premier(alertes, 'plafond')), nombre: plafonds.depasses, montantCents: plafonds.depassementCents });
  if (prochaine) return etape('vivre', A_JOUR, 'prochaine', { sujet: prochaine.libelle, date: prochaine.datePrevue, montantCents: prochaine.montantCents, cibleType: 'mouvement', cibleId: prochaine.id });
  return etape('vivre', A_JOUR, 'tranquille');
}

/** Une question attend-elle ma voix, ou celle de quelqu'un d'autre ? */
function decider({ parent, moi, foyer, attentes }) {
  const [attente] = attentes;
  if (attente) return etape('decider', A_FAIRE, 'mon-avis', { nombre: moi.questions, date: attente.dateLimite, sujet: attente.sujet, cibleType: 'sujet', cibleId: attente.sujetId, projetId: attente.projetId });
  if (parent && foyer.questions) return etape('decider', A_SURVEILLER, 'les-autres', { nombre: foyer.questions, date: foyer.prochaineLimite });
  return etape('decider', A_JOUR, 'rien-a-decider');
}

/** Les tâches et les enveloppes des projets suivent-elles ? */
function avancer({ parent, moi, foyer, alertes, maTache }) {
  const [depasse, demande] = [premier(alertes, 'projet'), premier(alertes, 'depassement')];
  if (moi.tachesEnRetard) return etape('avancer', A_FAIRE, 'mes-retards', { ...versTache(maTache), nombre: moi.tachesEnRetard });
  if (parent && demande) return etape('avancer', A_FAIRE, 'demande', depuis(demande));
  if (parent && depasse) return etape('avancer', A_FAIRE, 'enveloppe', depuis(depasse));
  if (parent && foyer.tachesEnRetard) return etape('avancer', A_SURVEILLER, 'leurs-retards', { nombre: foyer.tachesEnRetard });
  if (moi.taches) return etape('avancer', A_JOUR, 'mes-taches', { ...versTache(maTache), nombre: moi.taches });
  return etape('avancer', A_JOUR, parent && !foyer.projets ? 'sans-projet' : 'rien-a-faire');
}

/** Le mois se termine : on se réunit, puis on clôt. */
function conclure({ cycle, alertes, conseil }) {
  const cloture = premier(alertes, 'cloture');
  if (cloture) return etape('conclure', A_FAIRE, 'cloture', depuis(cloture));
  if (conseil && conseil.jour >= cycle.debut) return etape('conclure', A_JOUR, 'conseil-tenu', { date: conseil.jour });
  const bientot = cycle.joursRestants <= DERNIERS_JOURS;
  return etape('conclure', bientot ? A_SURVEILLER : A_JOUR, bientot ? 'conseil-bientot' : 'plus-tard', { nombre: cycle.joursRestants });
}

export const etapesDuMois = (faits) => [
  ...(faits.tout ? [preparer(faits), vivre(faits)] : []), decider(faits), avancer(faits), ...(faits.tout ? [conclure(faits)] : []),
];

/** L'humeur du mois, en un mot : `vide` tant que rien n'est prévu, `rouge` s'il doit manquer de l'argent, `serre` si un point est à surveiller, sinon `bien`. */
export function humeurDuMois({ cycle, plafonds }) {
  if (!cycle.revenusAttendusCents && !cycle.depensesTotalCents) return 'vide';
  if (cycle.soldeProjeteCents < 0) return 'rouge';
  return cycle.retards || plafonds?.depasses ? 'serre' : 'bien';
}

// Le conseil de famille : six temps, chacun présenté par une personne. Les deux premiers parlent d'argent, donc à qui voit le
// budget complet ; les autres peuvent être présentés par un enfant.
const ORDRE_DU_JOUR = Object.freeze([
  { id: 'mois', argent: true }, { id: 'comptes', argent: true }, { id: 'decisions' }, { id: 'projets' }, { id: 'taches' }, { id: 'trace' },
]);

/**
 * Qui présente chaque temps du conseil, qui prend le relais quand cette personne n'est pas là, et combien de points on y verra
 * (`nombres`, par temps). L'ordre tourne d'un cycle à l'autre, pour que chacun présente tour à tour.
 */
export function ordreDuJour(membres, voitTout, debut, nombres) {
  const tour = anneeDe(debut) * 12 + moisDe(debut);
  return ORDRE_DU_JOUR.map(({ id, argent }, rang) => {
    const choix = (argent ? membres.filter(voitTout) : membres).map((m) => m.id);
    const premier = (tour + rang) % (choix.length || 1);
    const [membreId = null, ...suppleants] = [...choix.slice(premier), ...choix.slice(0, premier)];
    return { id, membreId, suppleants, nombre: nombres[id] ?? null };
  });
}

/** Les premiers pas d'un foyer : ce qui est déjà en place, pour ne montrer que ce qui manque. */
export const premiersPas = ({ cycle, plafonds, membres, projets, epargne }) => [
  { id: 'famille', fait: membres > 1 },
  { id: 'revenus', fait: !!cycle.revenusAttendusCents },
  { id: 'charges', fait: !!cycle.depensesTotalCents },
  { id: 'plafonds', fait: !!plafonds?.plafonnes },
  { id: 'epargne', fait: epargne },
  { id: 'projet', fait: projets > 0 },
];
