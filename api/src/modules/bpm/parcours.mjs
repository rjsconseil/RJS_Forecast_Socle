// BPM — le parcours du cycle en cinq étapes : préparer, vivre, mener ses projets, clôturer, faire grandir le patrimoine.
// Lecture seule, tirée des volets du projet de vie (life.mjs) : pour chaque étape, son état (à faire, à surveiller, à jour),
// la phrase qui dit pourquoi (RJSF TM, famille « Messages : parcours du cycle ») et un nombre quand il y en a un ; puis
// la prochaine étape à faire. Les écrans lisent ce bloc tel quel : aucun état ni aucune priorité ne se calcule à l'écran.
// Générique : il sert toute interface bâtie sur BPM (BPM-Astra, Mon projet de vie…).
import { texteDuSite } from '../../socle/rjsf-texte/index.mjs';

/** Les étapes, dans l'ordre du parcours. */
export const ETAPES_DU_PARCOURS = Object.freeze(['preparer', 'vivre', 'projets', 'cloturer', 'patrimoine']);

/**
 * Ordre de priorité pour choisir la prochaine étape : un cycle terminé à clôturer passe avant tout, puis un cycle à
 * préparer, puis les retards de règlement, les décisions des projets et enfin le patrimoine visé.
 */
export const PRIORITE_DU_PARCOURS = Object.freeze(['cloturer', 'preparer', 'vivre', 'projets', 'patrimoine']);

/** Étape proposée quand rien n'est à faire : le geste du quotidien, noter ce qui est reçu et dépensé. */
export const ETAPE_PAR_DEFAUT = 'vivre';

// La phrase de chaque cas est écrite ici par sa clé (texteDuSite) : les contrôles des textes relient ainsi chaque phrase
// du catalogue au code qui l'écrit ; l'inventaire des cas est dans RJSF TM › situations (parcours.<étape>).
const etape = (cle, etat, texte, nombre = null) => ({ cle, ordre: ETAPES_DU_PARCOURS.indexOf(cle) + 1, etat, nombre, texte });

function preparer({ cycle, natures, budgetType }) {
  if (cycle.status !== 'active' || !cycle.period) return etape('preparer', 'a-faire', texteDuSite('message.parcours.preparer.cycle'));
  if (budgetType.empty) return etape('preparer', 'a-faire', texteDuSite('message.parcours.preparer.budget'));
  const nombre = (natures.indispensable.overCount ?? 0) + (natures.courante.overCount ?? 0);
  if (nombre) return etape('preparer', 'a-surveiller', texteDuSite('message.parcours.preparer.plafonds', { nombre }), nombre);
  return etape('preparer', 'a-jour', texteDuSite('message.parcours.preparer.pret'));
}

function vivre({ dueSoon }) {
  if (dueSoon.lateCount) return etape('vivre', 'a-faire', texteDuSite('message.parcours.vivre.retards', { nombre: dueSoon.lateCount }), dueSoon.lateCount);
  const aujourdhui = dueSoon.lines.filter((l) => l.status === 'due').length;
  if (aujourdhui) return etape('vivre', 'a-faire', texteDuSite('message.parcours.vivre.aujourdhui', { nombre: aujourdhui }), aujourdhui);
  return etape('vivre', 'a-jour', texteDuSite('message.parcours.vivre.aJour'));
}

function projets({ projects }) {
  const decisions = projects.pendingRequests.length + projects.taskRequestCount;
  if (decisions) return etape('projets', 'a-faire', texteDuSite('message.parcours.projets.decisions', { nombre: decisions }), decisions);
  if (projects.deficitCount) return etape('projets', 'a-surveiller', texteDuSite('message.parcours.projets.deficit', { nombre: projects.deficitCount }), projects.deficitCount);
  return etape('projets', 'a-jour', texteDuSite('message.parcours.projets.aJour'));
}

function cloturer({ cycle, results }, { clotureProche }) {
  if (results.toCloseCount) return etape('cloturer', 'a-faire', texteDuSite('message.parcours.cloturer.aCloturer', { nombre: results.toCloseCount }), results.toCloseCount);
  const jours = cycle.reading === 'current' ? cycle.days?.left ?? null : null;
  if (jours !== null && jours <= clotureProche) return etape('cloturer', 'a-surveiller', texteDuSite('message.parcours.cloturer.proche', { nombre: jours }), jours);
  if (jours !== null) return etape('cloturer', 'a-jour', texteDuSite('message.parcours.cloturer.plusTard', { nombre: jours }), jours);
  return etape('cloturer', 'a-jour', texteDuSite('message.parcours.cloturer.aJour'));
}

function patrimoine({ patrimoine: p }) {
  if (p.stockCents === null) return etape('patrimoine', 'a-faire', texteDuSite('message.parcours.patrimoine.pointDeDepart'));
  if (p.objectiveCents === null || p.objectiveCents === undefined) return etape('patrimoine', 'a-faire', texteDuSite('message.parcours.patrimoine.objectif'));
  return etape('patrimoine', 'a-jour', texteDuSite('message.parcours.patrimoine.aJour'));
}

/**
 * Le parcours du cycle d'après les volets du projet de vie.
 * @param volets  `{ cycle, natures, projects, results, patrimoine, budgetType, dueSoon }` tels que life.mjs les rend
 * @param regles  `{ clotureProche }` : jours avant la fin du cycle où la clôture passe « à surveiller » (Réglages)
 * @returns `{ etapes: [{ cle, ordre, etat, nombre, texte }], prochaine }`
 */
export function parcoursOf(volets, { clotureProche }) {
  const etapes = [preparer(volets), vivre(volets), projets(volets), cloturer(volets, { clotureProche }), patrimoine(volets)];
  const parCle = Object.fromEntries(etapes.map((e) => [e.cle, e]));
  const prochaine = PRIORITE_DU_PARCOURS.find((c) => parCle[c].etat === 'a-faire') ?? ETAPE_PAR_DEFAUT;
  return { etapes, prochaine };
}
