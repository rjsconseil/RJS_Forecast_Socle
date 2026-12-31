import { expectedRevisionOf } from '../../../m_moteur/api/m_validation.mjs';

// Un service parle le vocabulaire de son contrat ; ses lignes vivent dans des colonnes communes à d'autres usages.
// `traduire` fait le passage dans les deux sens : `{ champ du contrat: colonne }`, plus les champs qui se déduisent.
export function traduire(colonnes, { lire = () => ({}), ecrire = () => ({}) } = {}) {
  const paires = Object.entries(colonnes);
  return Object.freeze({
    lire: (o) => ({
      id: o.id, revision: o.revision, userId: o.userId, createdAt: o.createdAt,
      ...Object.fromEntries(paires.map(([champ, colonne]) => [champ, o[colonne] ?? null])), ...lire(o),
    }),
    ecrire: (m) => ({ ...Object.fromEntries(paires.filter(([champ]) => Object.hasOwn(m, champ)).map(([champ, colonne]) => [colonne, m[champ]])), ...ecrire(m) }),
  });
}

/** Refuse une saisie faite sur une version dépassée ; la version à jour est rendue dans le vocabulaire du contrat. */
export const verifierVersion = (om, mot, objet, input) => om.checkRevision({ kind: objet.kind, updatedAt: objet.updatedAt, lastChange: objet.lastChange, ...mot.lire(objet) }, expectedRevisionOf(input));
