// MOTEUR 2IAM (2M_) — Grammaire officielle & taxonomie normative unique du Moteur 2IAM.
// Source unique partagée par le registre (2M1), l'assembleur, l'installateur SQL et le contrôleur statique `2m_control.mjs`.
//
// Loi canonique de nommage (zéro collision avec M_, M2, F_, PRG_, EP_) :
//   SQL noyau tables       "2M_<nom>"                       ex. "2M_objets", "2M_versions", "2M_seq_mapping"
//   SQL noyau techniques   "2M_<SORTE>_<nom>"               VIEW, FUNC, PROC, TRIG, IDX, SEQ, TYPE
//   SQL modules 2IAM       "2M_<TRIG>_<nom>"                trigramme 3 lettres majuscules (ex. "2M_FID_ids")
//   SQL pistons DAG        "2M_EXT_<0-9>_<nom>"             étage ordonné 0..9 (loi stricte j < k)
//   Fichiers & dossiers    2m_<nom>.{mjs,sql} / 2M_EXT_*    ex. 2m_control.mjs, 2m_installer.mjs, 2m_shell/
//   Identifiants JS nus    _2m_<nom> / _2M_<NOM>            échappement ECMAScript exact de 2m_/2M_ (interdiction de M2_/m2_)
//   Clés & pistons JS      '2M_EXT_<bus>' / '2M_EXT_<L>_*'  table fermée _2M_LETTERS = { C, G, H, L, T, P, R, E }

/** Préfixe JS nu réservé au code interne de `2m_moteur/` (`_2m_*` fonctions/variables, `_2M_*` constantes/classes). */
export const _2M_JS_PREFIX = /^(?:_2[Mm]_|2M_EXT_)/;

/** Préfixe de fichier et sous-dossier réservé à `2m_moteur/`. */
export const _2M_FILE_PREFIX = /^(?:2m_|2M_EXT_)/;

/** Motif strictement interdit (évite toute rechute vers l'alias inversé ambigu avec Moteur 2 / organe M2). */
export const _2M_FORBIDDEN_ALIAS = /(?<![A-Za-z0-9])[Mm]2_/;

/** Préfixe SQL réservé au noyau et aux modules du Moteur 2IAM. */
export const _2M_SQL_PREFIX = /^2M_/;

/** Nom de module posé sur le Moteur 2IAM (`2M_<TRIG>_<nom>`). */
export const _2M_MODULE_SQL = /^2M_[A-Z]{3}_[a-z][a-z0-9_]*$/;

/** Identifiant SQL sûr acceptant le préfixe `2M_` (entre guillemets PG 17) comme les identifiants classiques. */
export const _2M_SQL_IDENT = /^(?:2M_|[A-Za-z_])[A-Za-z0-9_]{0,62}$/;

/** Prise racine SQL sans étage (`2M_EXT_sql`). */
export const _2M_EXTENSION_BUS = /^2M_EXT_[a-z][a-z0-9_]*$/;

/** Piston SQL numéroté : étage ordonné du DAG (`0` à `9`). */
export const _2M_EXTENSION_STAGE = /^2M_EXT_([0-9])_[a-z][a-z0-9_]*$/;

/** Piston JS à lettre : famille d'extension fermée. */
export const _2M_EXTENSION_LETTER = /^2M_EXT_([A-Z])_[A-Za-z][A-Za-z0-9_]*$/;

/** Sortes réservées interdites comme trigramme de table module. */
const _2M_RESERVED_SQL_KINDS = new Set(['VIEW', 'FUNC', 'PROC', 'TRIG', 'IDX', 'SEQ', 'TYPE', 'EXT', 'CHK', 'UNQ']);

/** Taxonomie SQL stricte par sorte d'objet (`CREATE <SORTE> "<nom>"`). */
export const _2M_SQL_OBJECT_RULES = Object.freeze({
  TABLE: (name) => {
    if (/^2M_[a-z][a-z0-9_]*$/.test(name)) return true;
    const mod = /^2M_([A-Z]{3})_[a-z][a-z0-9_]*$/.exec(name);
    return Boolean(mod && !_2M_RESERVED_SQL_KINDS.has(mod[1]));
  },
  VIEW: (name) => /^2M_(?:VIEW_[a-z][a-z0-9_]*|EXT_[0-9]_[a-z][a-z0-9_]*|[A-Z]{3}_VIEW_[a-z][a-z0-9_]*)$/.test(name),
  'MATERIALIZED VIEW': (name) => /^2M_(?:VIEW_[a-z][a-z0-9_]*|EXT_[0-9]_[a-z][a-z0-9_]*|[A-Z]{3}_VIEW_[a-z][a-z0-9_]*)$/.test(name),
  FUNCTION: (name) => /^2M_(?:FUNC_[a-z][a-z0-9_]*|EXT_[0-9]_[a-z][a-z0-9_]*|[A-Z]{3}_FUNC_[a-z][a-z0-9_]*)$/.test(name),
  PROCEDURE: (name) => /^2M_(?:PROC_[a-z][a-z0-9_]*|EXT_[0-9]_[a-z][a-z0-9_]*|[A-Z]{3}_PROC_[a-z][a-z0-9_]*)$/.test(name),
  TRIGGER: (name) => /^2M_TRIG_[A-Za-z0-9_]+$/.test(name),
  INDEX: (name) => /^2M_IDX_[a-z][a-z0-9_]*$/.test(name),
  SEQUENCE: (name) => /^2M_SEQ_[a-z][a-z0-9_]*$/.test(name),
  TYPE: (name) => /^2M_TYPE_[a-z][a-z0-9_]*$/.test(name),
});

/**
 * Table fermée des 8 familles sobres de pistons à lettre :
 *   - 5 familles socles héritées de M_ / F_ (`C`, `G`, `H`, `L`, `T`) ;
 *   - 3 familles sobres du protocole 2IAM (`P` Projection O(1), `R` Réconciliation code hôte ↔ 2M_*, `E` Émetteur trace neutre).
 * Zéro logique RBAC / latitude métier dans le moteur (N2/N3 classique côté hôte).
 */
export const _2M_LETTERS = Object.freeze({
  C: Object.freeze({ id: 'contract', part: 'general', label: { en: 'Contract', fr: 'Contrat' }, purpose: { en: 'What a host declares or configures.', fr: 'Ce qu’un hôte déclare ou paramètre.' } }),
  G: Object.freeze({ id: 'guard', part: 'general', label: { en: 'Guard', fr: 'Garde' }, purpose: { en: 'Pure rule that refuses an invalid write or action before it happens.', fr: 'Règle pure qui refuse une écriture ou action invalide avant exécution.' } }),
  H: Object.freeze({ id: 'hook', part: 'general', label: { en: 'Hook', fr: 'Suite' }, purpose: { en: 'Acts right after an ACID write.', fr: 'Agit juste après une écriture ACID validée.' } }),
  L: Object.freeze({ id: 'lever', part: 'general', label: { en: 'Lever', fr: 'Levier' }, purpose: { en: 'Single entry point of an engine action.', fr: 'Entrée unique d’une action du moteur.' } }),
  T: Object.freeze({ id: 'translator', part: 'general', label: { en: 'Translator', fr: 'Traducteur' }, purpose: { en: 'Translates between neutral 2M_ protocol and host transport or texts.', fr: 'Traduit entre le protocole neutre 2M_ et le transport ou les textes de l’hôte.' } }),
  P: Object.freeze({ id: 'projection', part: 'protocole2iam', label: { en: 'O(1) Projection', fr: 'Projection O(1)' }, purpose: { en: 'Materializes and serves O(1) flat projections (entries[0..N], sitemap, 3D).', fr: 'Matérialise et sert en O(1) les projections plates (entries[0..N], sitemap, 3D).' } }),
  R: Object.freeze({ id: 'reconciliation', part: 'protocole2iam', label: { en: 'Reconciliation', fr: 'Réconciliation' }, purpose: { en: 'Only external plugs of Part II: reconcile host code attributes with 2M_* tables.', fr: 'Seules intrusions extérieures Partie II : réconcilient le code hôte et les tables 2M_*.' } }),
  E: Object.freeze({ id: 'emitter', part: 'protocole2iam', label: { en: 'Emitter', fr: 'Émetteur' }, purpose: { en: 'Emits neutral timestamped traces or optional host events.', fr: 'Émet les traces horodatées neutres ou un événement hôte optionnel.' } }),
});

/** Vérifie qu'un nom d'objet SQL respecte exactement la taxonomie de sa sorte (`TABLE`, `VIEW`, `IDX`, `FUNC`, etc.). */
export function _2m_isValidSqlObjectName(kind, name) {
  const normalizedKind = String(kind).trim().toUpperCase().replace(/\s+/g, ' ');
  const rule = _2M_SQL_OBJECT_RULES[normalizedKind];
  return rule ? rule(String(name)) : false;
}

/** Étage d'un piston SQL numéroté (`0` à `9`), ou `null`. */
export function _2m_stageOf(name) {
  const m = _2M_EXTENSION_STAGE.exec(String(name));
  return m ? Number(m[1]) : null;
}

/** Lettre d'un piston JS quand sa famille est dans `_2M_LETTERS`, ou `null`. */
export function _2m_letterOf(name) {
  const m = _2M_EXTENSION_LETTER.exec(String(name));
  return m && Object.hasOwn(_2M_LETTERS, m[1]) ? m[1] : null;
}

/** Vrai si `name` respecte la grammaire officielle `2M_EXT_*`. */
export function _2m_isExtensionName(name) {
  return _2m_stageOf(name) !== null || _2m_letterOf(name) !== null || _2M_EXTENSION_BUS.test(String(name));
}

/** Vrai si `ident` est un identifiant SQL licite pour le Moteur `2IAM` (accepte `^2M_` et `^[A-Za-z_]`). */
export function _2m_isValidSqlIdent(ident) {
  return _2M_SQL_IDENT.test(String(ident));
}

/** Trie les pistons SQL numérotés dans leur ordre topologique strict (`etage ASC, nom ASC`). */
export function _2m_sortByStage(names) {
  return [...names].sort((a, b) => (_2m_stageOf(a) ?? 10) - (_2m_stageOf(b) ?? 10) || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Contrôle la loi DAG stricte `j < k` : un piston d'étage `k` ne peut lire aucun piston d'étage `j >= k`.
 * Retourne la liste des références fautives (tableau vide = conforme).
 */
export function _2m_stageViolations(name, references) {
  const stage = _2m_stageOf(name);
  if (stage === null) return [];
  return [...new Set(references)].filter((ref) => ref !== name && _2m_stageOf(ref) !== null && _2m_stageOf(ref) >= stage);
}
