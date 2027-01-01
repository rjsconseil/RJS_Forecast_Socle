// Collections lues à la demande (`onDemand: true` sur la nature) : leurs objets ne sont jamais chargés avec la
// partition d'un user. Leur nombre ne pèse donc ni sur l'ouverture d'un profil, ni sur l'avancement ou la clôture d'un
// cycle. Une lecture les demande à la base (`om.fetch`, `om.fetchList`) ; une commande nomme ceux qu'elle modifie
// (option `load`). Ce module suit ce que chaque vue contient vraiment : lire une vue qui ne les a pas est une erreur de
// programmation, jamais une liste vide.
import { baseOf, deepFreeze } from './m_draft.mjs';

/** Vue → 'loaded' (les seuls objets demandés par la commande) ou 'complete' (tous ceux du périmètre). */
const CONTENT = new WeakMap();

/** Ce que contient une vue, ou le brouillon qui en part : `null` (rien), 'loaded' ou 'complete'. */
export const onDemandContent = (state) => CONTENT.get(baseOf(state) ?? state) ?? null;

/**
 * La vue `base`, avec les objets donnés en plus. Les autres collections restent les mêmes objets gelés (leurs index
 * mémorisés servent encore). Chaque objet est rangé par `collectionOf(objet)`.
 */
export function withOnDemand(base, objects, collectionOf, content = 'loaded') {
  const added = {};
  for (const object of objects) {
    if (!object) continue;
    const collection = collectionOf(object);
    (added[collection] ??= {})[object.id] = deepFreeze(object);
  }
  const view = { ...base };
  for (const [collection, rows] of Object.entries(added)) view[collection] = Object.freeze(rows);
  Object.freeze(view);
  CONTENT.set(view, content);
  return view;
}
