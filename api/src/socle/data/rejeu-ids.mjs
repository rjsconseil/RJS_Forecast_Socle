// Identifiants rejoués : quand une écriture est calculée deux fois (première passe sur les lots de la vue, seconde sur
// les lots relus par la base pour le brouillon modifié, voir data-manager.mjs), la seconde passe reprend, nature par
// nature et dans l'ordre, les identifiants tirés par la première. L'état relu par la base et l'état enregistré
// portent ainsi les mêmes objets. Les commandes sont synchrones : le contexte est posé autour de l'appel seulement.

let enCours = null;

/** Un nouvel identifiant de la nature `nature` : rejoué si une passe précédente l'a tiré, sinon `fabriquer()`. */
export function identifiant(nature, fabriquer) {
  if (!enCours) return fabriquer();
  const file = enCours.rejoue?.get(nature);
  const id = file?.length ? file.shift() : fabriquer();
  if (enCours.notes) {
    if (!enCours.notes.has(nature)) enCours.notes.set(nature, []);
    enCours.notes.get(nature).push(id);
  }
  return id;
}

/** Exécute `fn` en notant les identifiants tirés (`notes`) ou en rejouant ceux d'une passe précédente (`rejoue`). */
export function avecIdentifiants({ notes = null, rejoue = null }, fn) {
  const precedent = enCours;
  enCours = { notes, rejoue: rejoue && new Map([...rejoue].map(([nature, ids]) => [nature, [...ids]])) };
  try {
    return fn();
  } finally {
    enCours = precedent;
  }
}
