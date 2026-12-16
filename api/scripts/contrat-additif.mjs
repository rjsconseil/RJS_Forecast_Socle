// Règle « l'API ne fait qu'ajouter » (11/12/2026) : plusieurs interfaces (dont l'archive BPM-Astra) parlent au même
// back office ; on ajoute des routes et des champs, on n'en retire ni n'en renomme jamais un. Ce module repère les
// retraits entre deux photos : routes de l'API (api/test/contrat/routes-api.json) et champs des réponses de recette
// (web/src/app/bpm/testing/api-fixtures.json).

/** Les routes présentes avant et absentes maintenant (« MÉTHODE /api/… »), tous modules confondus. */
export function routesRetirees(avant, maintenant) {
  const toutes = (photo) => new Set(Object.values(photo ?? {}).flat());
  const apres = toutes(maintenant);
  return [...toutes(avant)].filter((r) => !apres.has(r)).sort();
}

/** Les chemins de champs d'une réponse JSON : `lecture.champ.sous[].champ` (les éléments d'une liste sont fondus). */
export function cheminsDesChamps(valeur, prefixe = '', out = new Set()) {
  if (Array.isArray(valeur)) { for (const v of valeur) cheminsDesChamps(v, prefixe + '[]', out); return out; }
  if (valeur && typeof valeur === 'object') {
    for (const [k, v] of Object.entries(valeur)) { const p = prefixe ? `${prefixe}.${k}` : k; out.add(p); cheminsDesChamps(v, p, out); }
  }
  return out;
}

/** Les champs présents dans l'ancienne réponse de recette et absents de la nouvelle. */
export function champsRetires(avant, maintenant) {
  const apres = cheminsDesChamps(maintenant);
  return [...cheminsDesChamps(avant)].filter((p) => !apres.has(p)).sort();
}

/**
 * Contrôle additif des contrats d'écriture (POST/PUT) : repère tout champ retiré dans les corps acceptés
 * (`requestFields`) ou dans les réponses renvoyées (`responseFields`) par rapport à la photo figée.
 */
export function contratsEcritureRetires(avant, maintenant) {
  const retires = [];
  for (const [route, specAvant] of Object.entries(avant ?? {})) {
    const specApres = maintenant?.[route];
    if (!specApres) {
      retires.push(`${route} (route retirée)`);
      continue;
    }
    const reqApres = new Set(specApres.requestFields ?? []);
    for (const f of specAvant.requestFields ?? []) {
      if (!reqApres.has(f)) retires.push(`${route} [request] : ${f}`);
    }
    const resApres = new Set(specApres.responseFields ?? []);
    for (const f of specAvant.responseFields ?? []) {
      if (!resApres.has(f)) retires.push(`${route} [response] : ${f}`);
    }
  }
  return retires.sort();
}
