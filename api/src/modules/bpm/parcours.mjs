// BPM — le parcours du cycle en cinq étapes : préparer, vivre, mener ses projets, clôturer, faire grandir le patrimoine.
// Lecture seule, tirée des volets du projet de vie (life.mjs) via le cadre unique `evaluerDiagnostic`
// (`shared/diagnostics.mjs` / table `PARAM_diagnostics`) : pour chaque étape, son état (à faire, à surveiller, à jour),
// la phrase qui dit pourquoi (RJSF TM, famille « Messages : parcours du cycle ») et un nombre quand il y en a un ; puis
// la prochaine étape à faire. Les écrans lisent ce bloc tel quel : aucun état ni aucune priorité ne se calcule à l'écran.
// Générique : il sert toute interface bâtie sur BPM (BPM-Astra, Mon projet de vie…).

import { evaluerDiagnostic } from './diagnostic.mjs';
import { PREDICATS_ETATS } from '../../../../shared/moteur/m_etats.mjs';

/** Les étapes, dans l'ordre du parcours. */
export const ETAPES_DU_PARCOURS = Object.freeze(['preparer', 'vivre', 'projets', 'cloturer', 'patrimoine']);

/**
 * Ordre de priorité pour choisir la prochaine étape : un cycle terminé à clôturer passe avant tout, puis un cycle à
 * préparer, puis les retards de règlement, les décisions des projets et enfin le patrimoine visé.
 */
export const PRIORITE_DU_PARCOURS = Object.freeze(['cloturer', 'preparer', 'vivre', 'projets', 'patrimoine']);

/** Étape proposée quand rien n'est à faire : le geste du quotidien, noter ce qui est reçu et dépensé. */
export const ETAPE_PAR_DEFAUT = 'vivre';

const TON_VERS_ETAT = Object.freeze({ alert: 'a-faire', unknown: 'a-faire', watch: 'a-surveiller', ok: 'a-jour' });

// Le parcours apporte les conditions et les valeurs. La sélection de la phrase et du ton est commune.
function evaluerEtape(cle, propositions) {
  const d = evaluerDiagnostic(`parcours.${cle}`, propositions);
  return {
    cle,
    ordre: ETAPES_DU_PARCOURS.indexOf(cle) + 1,
    etat: d.etat ?? TON_VERS_ETAT[d.ton],
    nombre: d.nombre ?? null,
    texte: d.texte,
  };
}

function preparer({ cycle, natures, budgetType }) {
  const nombre = (natures.indispensable.overCount ?? 0) + (natures.courante.overCount ?? 0);
  return evaluerEtape('preparer', [
    { cle: 'parcours.preparer.cycle', si: !PREDICATS_ETATS.estCycleActif(cycle.status) || !cycle.period },
    { cle: 'parcours.preparer.budget', si: Boolean(budgetType.empty) },
    { cle: 'parcours.preparer.plafonds', si: Boolean(nombre), nombre, parametres: () => ({ nombre }) },
    { cle: 'parcours.preparer.pret', si: true },
  ]);
}

function vivre({ dueSoon }) {
  const aujourdhui = dueSoon.lines.filter((l) => l.status === 'due').length;
  return evaluerEtape('vivre', [
    { cle: 'parcours.vivre.retards', si: Boolean(dueSoon.lateCount), nombre: dueSoon.lateCount, parametres: () => ({ nombre: dueSoon.lateCount }) },
    { cle: 'parcours.vivre.aujourdhui', si: Boolean(aujourdhui), etat: 'a-faire', nombre: aujourdhui, parametres: () => ({ nombre: aujourdhui }) },
    { cle: 'parcours.vivre.aJour', si: true },
  ]);
}

function projets({ projects }) {
  const decisions = projects.pendingRequests.length + projects.taskRequestCount;
  return evaluerEtape('projets', [
    { cle: 'parcours.projets.decisions', si: Boolean(decisions), nombre: decisions, parametres: () => ({ nombre: decisions }) },
    { cle: 'parcours.projets.deficit', si: Boolean(projects.deficitCount), nombre: projects.deficitCount, parametres: () => ({ nombre: projects.deficitCount }) },
    { cle: 'parcours.projets.aJour', si: true },
  ]);
}

function cloturer({ cycle, results }, { clotureProche }) {
  const jours = cycle.reading === 'current' ? cycle.days?.left ?? null : null;
  return evaluerEtape('cloturer', [
    { cle: 'parcours.cloturer.aCloturer', si: Boolean(results.toCloseCount), nombre: results.toCloseCount, parametres: () => ({ nombre: results.toCloseCount }) },
    { cle: 'parcours.cloturer.proche', si: jours !== null && jours <= clotureProche, nombre: jours, parametres: () => ({ nombre: jours }) },
    { cle: 'parcours.cloturer.plusTard', si: jours !== null, nombre: jours, parametres: () => ({ nombre: jours }) },
    { cle: 'parcours.cloturer.aJour', si: true },
  ]);
}

function patrimoine({ patrimoine: p }) {
  return evaluerEtape('patrimoine', [
    { cle: 'parcours.patrimoine.pointDeDepart', si: p.stockCents === null },
    { cle: 'parcours.patrimoine.objectif', si: p.objectiveCents === null || p.objectiveCents === undefined },
    { cle: 'parcours.patrimoine.aJour', si: true },
  ]);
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
