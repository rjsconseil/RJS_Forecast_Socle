// MOTEUR 2IAM (2M_) — Noms SQL et qualification de schéma (Partie I · Général).
// Chaque objet créé vit dans son schéma dédié (par défaut "2IAM") et toute référence est qualifiée explicitement :
// le moteur fonctionne même avec un `search_path` totalement vide (`-c search_path=`).
import { _2M_SQL_IDENT } from '../shared/2m_grammar.mjs';
import { _2m_sqlText } from '../shared/2m_states.mjs';

export const _2M_DEFAULT_SCHEMA = '2IAM';

const _2M_SCHEMA_NAME = /^[A-Za-z0-9_][A-Za-z0-9_]{0,62}$/;
const _2M_REFERENCE = /((?:INDEX(?: IF NOT EXISTS)?|TRIGGER(?: IF EXISTS)?|CONSTRAINT(?: IF EXISTS)?) )?"(2M_\w+)"/g;

/** Échappe un identifiant PostgreSQL entre guillemets doubles. */
export const _2m_quote = (name) => `"${String(name).replaceAll('"', '""')}"`;

/** Valide un identifiant SQL licite (accepte `^2M_` comme `^[A-Za-z_]`) puis le cite. */
export function _2m_pgIdent(ident) {
  const raw = String(ident);
  if (!_2M_SQL_IDENT.test(raw)) {
    throw new Error(`Identifiant SQL 2M_ refusé : « ${raw} » (attendu ^2M_ ou ^[A-Za-z_], max 63 car.).`);
  }
  return _2m_quote(raw);
}

/** Littéral texte SQL sûr (compatible avec toute valeur incluant les préfixes `2M_`). */
export const _2m_pgText = _2m_sqlText;

/** Construit les fonctions de qualification pour un schéma cible (défaut : `"2IAM"`). */
export function _2m_createNames(schema = _2M_DEFAULT_SCHEMA) {
  if (!_2M_SCHEMA_NAME.test(schema)) {
    throw new Error(`Nom de schéma refusé : « ${schema} » (lettres, chiffres et _ uniquement, max 63 car.).`);
  }
  const prefix = `${_2m_quote(schema)}.`;
  return Object.freeze({
    schema,
    of: (name) => prefix + _2m_quote(name),
    sql: (text) => text
      .replace(_2M_REFERENCE, (all, bare, name) => (bare ? all : prefix + _2m_quote(name)))
      .replaceAll('@schema', _2m_sqlText(schema)),
  });
}
