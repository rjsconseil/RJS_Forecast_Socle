// Petites règles communes aux calculs sur brouillon des lectures nommées (voir lectures.mjs) : elles reproduisent en
// JavaScript le comportement de PostgreSQL pour les jointures, les arrondis et les textes.

/** Objet lié par une jointure `(user_id, id)` : même profil exigé, comme dans les vues SQL. */
export function lie(collection, id, userId) {
  if (id === undefined || id === null) return null;
  const o = collection?.[id];
  return o && o.userId != null && o.userId === userId ? o : null;
}

/** `round()` de PostgreSQL sur un numeric : au plus proche, la moitié s'éloignant de zéro, sans erreur de virgule flottante. */
export function arrondi(x) {
  if (x === null || x === undefined || Number.isNaN(x)) return null;
  const exact = Number(x.toPrecision(15));
  return Math.sign(exact) * Math.round(Math.abs(exact));
}

/** `btrim()` de PostgreSQL : retire les espaces (seulement les espaces) en début et en fin. */
export const sansEspacesDeBord = (s) => (typeof s === 'string' ? s.replace(/^ +| +$/g, '') : s ?? null);

/** Somme SQL : null si aucune valeur, les nulls ignorés. */
export function somme(valeurs) {
  let total = null;
  for (const v of valeurs) if (v !== null && v !== undefined) total = (total ?? 0) + v;
  return total;
}

/** Les objets d'une collection, dans leur ordre d'écriture (celui de la colonne `ord`). */
export const objets = (collection) => Object.values(collection ?? {});
