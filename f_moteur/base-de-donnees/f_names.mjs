// MOTEUR DE FINANCEMENT — Noms dans la base : tout ce que le moteur crée vit dans son schéma, et chaque référence le nomme.
//
// Les fichiers SQL écrivent "F_envelopes" ; l'installation écrit "Financement"."F_envelopes". Rien ne dépend donc du `search_path`
// de la connexion : le moteur marche à côté de n'importe quel autre schéma, et se transporte seul dans une autre base.
//   "F_nom"    → nom complet, sauf là où PostgreSQL veut un nom nu (index, déclencheur, contrainte que l'on crée)
//   @schema    → le nom du schéma, en texte SQL
import { f_sqlText } from '../shared/f_states.mjs';

export const F_DEFAULT_SCHEMA = 'Financement';

const F_SCHEMA_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,62}$/;
const F_REFERENCE = /((?:INDEX(?: IF NOT EXISTS)?|TRIGGER(?: IF EXISTS)?|CONSTRAINT(?: IF EXISTS)?) )?"(F_\w+)"/g;

export const f_quote = (name) => `"${String(name).replaceAll('"', '""')}"`;

/** Écriture des noms du moteur dans un schéma. */
export function f_createNames(schema = F_DEFAULT_SCHEMA) {
  if (!F_SCHEMA_NAME.test(schema)) throw new Error(`Nom de schéma refusé : « ${schema} » (lettres, chiffres et _ seulement).`);
  const prefix = `${f_quote(schema)}.`;
  return Object.freeze({
    schema,
    /** Nom complet d'un objet du moteur. */
    of: (name) => prefix + f_quote(name),
    /** Un texte SQL du moteur, noms et repères de schéma complétés. */
    sql: (text) => text
      .replace(F_REFERENCE, (all, bare, name) => (bare ? all : prefix + f_quote(name)))
      .replaceAll('@schema', f_sqlText(schema)),
  });
}
