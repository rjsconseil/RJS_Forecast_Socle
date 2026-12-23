// P5 · Données gérées — LECTURES NOMMÉES : le seul point d'accès aux données calculées par la base.
//
// Une lecture nommée est déclarée une fois, par le module qui en possède les règles (champ `lectures` du module) :
//   { nom, cle, pages }
// - `nom` : son nom, celui donné à sa procédure en base (`p_lecture` de M_PROC_declarer_procedure) ;
// - `cle` : le champ qui identifie une ligne (une ligne par clé) ;
// - `pages` : les adresses de l'API (GET) qui en ont besoin (« /api/bpm/register » couvre aussi ses sous-adresses).
//
// Les lignes sont toujours calculées par la base, jamais en JavaScript :
// - vue publiée : lots préparés à la lecture (GET) ou relus dans la transaction qui l'a écrite ;
// - brouillon d'une commande : lots de la vue tant qu'il n'est pas modifié, sinon lots relus par la base pour l'état
//   du brouillon (écriture annulée, voir data-manager.mjs) ;
// - aperçu d'une saisie : lots relus pour l'état simulé (`store.apercu`).
// Un lot absent est une erreur explicite (LOTS_ABSENTS) : il n'y a pas de calcul de secours.
//
//   socle.lecture(state, 'operations').get(operationId)     une ligne, ou undefined si la clé n'existe pas
//   socle.lecture(state, 'postings').par('budgetId', id)    les lignes dont un champ vaut une valeur
//   socle.lecture(state, 'monthly').toutes()                toutes les lignes (Map clé → ligne)
import { DomainError } from '../m_erreurs.mjs';
import { lotsDe as lotsDeLEtat } from './m_donnees_ecran.mjs';
import { currentModuleScope, currentRuntime } from '../m_contexte.mjs';

const VIDE = Object.freeze([]);

function grouper(lignes, champ) {
  const index = new Map();
  for (const ligne of lignes.values()) {
    const valeur = ligne[champ];
    const liste = index.get(valeur);
    if (liste) liste.push(ligne); else index.set(valeur, [ligne]);
  }
  return index;
}

/**
 * Catalogue des lectures déclarées par les modules, enrichi des consommations déclarées par les modules consommateurs
 * (`consommationsLectures`). Contrôle P1 : un module ne peut consommer que ses propres lectures ou celles d'une
 * dépendance déclarée dans `dependsOn`.
 * @param {Array<{ module: string, nom: string, cle: string, pages?: string[] }>} declarations
 * @param {Array<{ module: string, nom: string, pages?: string[] }>} [consommations]
 * @param {import('../m_registre.mjs').Registry | null} [registry]
 */
export function createLectures(declarations, consommations = [], registry = null) {
  const pagesParNom = new Map();
  const defs = new Map();
  for (const d of declarations) {
    if (!/^[a-zA-Z]+$/.test(d.nom ?? '')) throw new Error(`Lecture nommée invalide : ${d.nom}`);
    if (defs.has(d.nom)) throw new Error(`Lecture nommée déclarée deux fois : ${d.nom} (${defs.get(d.nom).module}, ${d.module})`);
    if (typeof d.cle !== 'string') throw new Error(`Lecture ${d.nom} : la clé est obligatoire.`);
    defs.set(d.nom, d);
    pagesParNom.set(d.nom, new Set(d.pages ?? []));
  }
  for (const c of consommations ?? []) {
    const def = defs.get(c.nom);
    if (!def) throw new Error(`Consommation de lecture inconnue par ${c.module} : ${c.nom}`);
    if (registry && c.module !== def.module) {
      const mod = registry.modules.get(c.module);
      const deps = mod?.dependsOn ?? [];
      if (!deps.includes(def.module)) {
        throw new DomainError('LAYER_VIOLATION', `Sens unique : ${c.module} déclare consommer la lecture « ${c.nom} » (${def.module}) sans dépendre de ${def.module}.`, {
          principle: 'P1', module: c.module, target: def.module, lecture: c.nom,
        });
      }
    }
    const pages = pagesParNom.get(c.nom);
    for (const p of c.pages ?? []) pages.add(p);
  }
  const catalogue = new Map();
  for (const [nom, d] of defs) {
    catalogue.set(nom, Object.freeze({ ...d, pages: Object.freeze([...pagesParNom.get(nom)]) }));
  }

  function lecture(state, nom) {
    if (!catalogue.has(nom)) throw new Error(`Lecture nommée inconnue : ${nom}`);
    const lots = lotsDeLEtat(state, nom);
    const lignes = lots?.[nom];
    if (!lignes) {
      throw new DomainError('LOTS_ABSENTS', `Le lot ${nom} n'a pas été calculé par la base pour cet état.`, { lecture: nom });
    }
    return surLignes(nom, lots.day, lignes);
  }

  /** Les lignes d'une lecture, prêtes à interroger. */
  function surLignes(nom, jour, lignes) {
    if (!catalogue.has(nom)) throw new Error(`Lecture nommée inconnue : ${nom}`);
    const groupes = new Map();
    return Object.freeze({
      nom,
      /** Jour de la lecture : celui des lots calculés par la base. */
      jour,
      get(cle) {
        if (cle === undefined || cle === null) return undefined;
        return lignes.get(cle);
      },
      toutes: () => lignes,
      par(champ, valeur) {
        if (!groupes.has(champ)) groupes.set(champ, grouper(lignes, champ));
        return groupes.get(champ).get(valeur) ?? VIDE;
      },
    });
  }

  /** Les lots qu'une requête GET doit préparer en base, d'après les pages déclarées (`true` : tous). */
  function lotsDe(path) {
    if (path === true) return null;
    if (typeof path !== 'string') return [];
    return [...catalogue.values()]
      .filter((d) => d.pages.some((p) => path === p || path.startsWith(p + '/')))
      .map((d) => d.nom);
  }

  return { lecture, surLignes, lotsDe, catalogue };
}

/**
 * La lecture nommée du socle en cours, pour les règles qui ne reçoivent que l'état (ex. financement des projets) :
 * applique la portée P1 du module actif (`currentModuleScope().lecture`) lorsque l'appel provient d'un service,
 * d'une route, d'une extension ou d'un contrôle de module ; sinon `socle.lecture` (tests directs hors portée).
 */
export function lectureEnVigueur(state, nom) {
  const scope = currentModuleScope();
  if (scope) return scope.lecture(state, nom);
  const lire = currentRuntime()?.lecture;
  if (!lire) throw new Error(`Lecture ${nom} hors du contexte d'un socle.`);
  return lire(state, nom);
}
