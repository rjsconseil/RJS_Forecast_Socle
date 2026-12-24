// MOTEUR — Compilateur des pistons d'extension SQL `M_EXT_` (bus racines + étages DAG 0 -> 1 -> 2 -> 3).
// Principes :
//   - Chaque bus d'étage `M_EXT_<k>_<nom>` a une signature canonique typée (colonnes fixes).
//   - Les modules branchent des branches SQL sur les étages 0 (admission) ou déclarent des vues/fonctions d'étage k > 0.
//   - Règle DAG statique : un étage k ne peut référencer que des étages j < k (jamais j >= k).
//   - Si aucune branche n'est active pour un bus d'étage 0 (ex. moteur nu sans module métier), une vue vide
//     correctement typée (`SELECT NULL::<type> AS <col>, ... WHERE false`) est compilée automatiquement :
//     les organes moteur M6→M9 démarrent et répondent toujours, même sur base vierge !
import { estNomMExtValide, RE_EXT_ETAGE } from '../../shared/moteur/m_grammaire.mjs';
import { q } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';

/**
 * Contrats canoniques des bus d'étage 0 (admission brute des modules vers le moteur).
 * Une colonne qui porte une valeur par défaut (3e élément) est facultative : une branche qui ne la fournit pas la reçoit.
 */
export const M_EXT_C_contratsEtage0 = Object.freeze({
  M_EXT_0_mouvements: [
    ['user_id', 'text'], ['id', 'text'], ['conteneur_id', 'text'], ['element_type', 'text'], ['element_id', 'text'],
    ['sens', 'text'], ['montant', 'bigint'], ['montant_prevu', 'bigint'],
    ['date_prevue', 'date'], ['date_effective', 'date'], ['date_imputation', 'date'],
    ['regle', 'boolean'], ['compte', 'boolean'], ['annule', 'boolean'],
    ['source_financement', 'text'], ['poste_ref', 'text'], ['libelle', 'text'],
    ['serie_id', 'text'], ['occurrence_date', 'date'], ['gain_independant', 'boolean'],
    ['origin_table', 'text'], ['partage', 'boolean', 'false'],
    // Ce que le mouvement finance quand ce n'est pas son conteneur, et s'il dépense (`courant`) ou s'il remplit une réserve (`alimentation`).
    ['cible_id', 'text', 'NULL'], ['sorte_flux', 'text', "'courant'"],
  ],
  M_EXT_0_series: [
    ['user_id', 'text'], ['id', 'text'], ['conteneur_id', 'text'], ['element_type', 'text'], ['element_id', 'text'],
    ['sens', 'text'], ['montant', 'bigint'], ['cadence', 'text'],
    ['date_debut', 'date'], ['date_fin', 'date'], ['annulee', 'date'],
    ['source_financement', 'text'], ['poste_ref', 'text'], ['libelle', 'text'],
    ['origin_table', 'text'], ['partage', 'boolean', 'false'],
  ],
  M_EXT_0_elements: [
    ['user_id', 'text'], ['enveloppe_id', 'text'], ['element_type', 'text'], ['element_id', 'text'],
    ['part_allouee', 'bigint'], ['unite_prevue', 'numeric'], ['unite_passee', 'numeric'],
    ['termine', 'boolean'], ['jauge_stockee', 'bigint'], ['depense_stockee', 'bigint'],
  ],
  M_EXT_0_liens_enveloppes: [
    ['user_id', 'text'], ['enveloppe_id', 'text'], ['conteneur_id', 'text'],
    // L'enveloppe est tenue pour un groupe : elle ne se calcule pas avec celles d'une personne.
    ['partage', 'boolean', 'false'],
  ],
  M_EXT_0_evenements: [
    ['user_id', 'text'], ['id', 'text'], ['sorte', 'text'], ['date_evt', 'date'],
    ['libelle', 'text'], ['statut', 'text'], ['conteneur_id', 'text'],
    ['element_id', 'text'], ['montant', 'bigint'],
  ],
  M_EXT_0_points: [
    ['user_id', 'text'], ['lien_id', 'text'], ['periode_cle', 'text'], ['point_id', 'text'],
    ['sorte', 'text'], ['groupe', 'text'], ['statut', 'text'], ['montant', 'bigint'],
    ['date_prevue', 'date'], ['decision_id', 'text'], ['payload', 'jsonb'],
  ],
  M_EXT_0_taxonomie: [
    ['user_id', 'text'], ['ref', 'text'], ['cle', 'text'], ['libelle', 'text'],
    ['sens', 'text'], ['ordre', 'integer'], ['origin_table', 'text'],
  ],
});

function selectVide(colonnes) {
  return `SELECT ${colonnes.map(([nom, typ]) => `NULL::${typ} AS ${q(nom)}`).join(', ')} WHERE false`;
}

/** Complète une branche des colonnes facultatives qu'elle ne fournit pas : un module écrit avant elles reste branchable. */
function completerBranche(sqlTexte, colonnes) {
  const sansCom = sqlTexte.replace(/--[^\n]*/g, '');
  const absentes = colonnes.filter(([nom, , defaut]) => defaut !== undefined && !new RegExp(`\\bAS\\s+"?${nom}"?(?!\\w)`, 'i').test(sansCom));
  if (!absentes.length) return sqlTexte;
  const liste = colonnes.map((c) => (absentes.includes(c) ? `${c[2]}::${c[1]} AS ${q(c[0])}` : `b.${q(c[0])}`));
  return `SELECT ${liste.join(', ')} FROM (\n${sqlTexte}\n) b`;
}

function verifierNomEtDag(nom, sqlTexte) {
  if (!estNomMExtValide(nom)) {
    throw new Error(`Extension SQL « ${nom} » non conforme à la grammaire M_EXT_.`);
  }
  const m = RE_EXT_ETAGE.exec(nom);
  if (!m) return null;
  const k = Number(m[1]);
  const sansCom = sqlTexte.replace(/--[^\n]*/g, '');
  for (const ref of sansCom.matchAll(/\b(M_EXT_([0-9])_[a-z][a-z0-9_]*)\b/g)) {
    const cible = ref[1];
    const j = Number(ref[2]);
    if (cible === nom) continue;
    if (j >= k) {
      throw new Error(`Violation DAG M_EXT_ : ${nom} (étage ${k}) ne peut pas référencer ${cible} (étage ${j} >= ${k}).`);
    }
  }
  return k;
}

/**
 * Compile toutes les extensions SQL `M_EXT_` dans l'ordre strict des étages (0 → 1 → 2 → 3 → bus racines).
 *
 * Chaque entrée de `declarations` peut être :
 *  - une branche d'un bus d'étage 0 : `{ bus: 'M_EXT_0_mouvements', sql: 'SELECT ...', tablesRequises?: string[] }`
 *  - une vue ou fonction d'étage k > 0 ou bus racine : `{ nom: 'M_EXT_1_flux', sql: 'CREATE OR REPLACE ...', tablesRequises?: string[] }`
 *
 * @param {Array<{ bus?: string, nom?: string, sql: string, tablesRequises?: string[], fichier?: string }>} [declarations]
 * @param {Set<string>} [tablesDisponibles]
 * @returns {{ sql: string, objets: Array<{ nom: string, sorte: string, fichier: string }> }}
 */
export function m_compilerExtensionsSql(declarations = [], tablesDisponibles = new Set()) {
  const branchesParBus = new Map(Object.keys(M_EXT_C_contratsEtage0).map((b) => [b, []]));
  const definitions = [];

  for (const decl of declarations) {
    const req = decl.tablesRequises ?? [];
    if (req.length && !req.every((t) => tablesDisponibles.has(t))) continue;
    if (decl.bus) {
      if (!branchesParBus.has(decl.bus)) {
        throw new Error(`Bus M_EXT_ inconnu : ${decl.bus}`);
      }
      verifierNomEtDag(decl.bus, decl.sql);
      branchesParBus.get(decl.bus).push(completerBranche(decl.sql.trim().replace(/;\s*$/, ''), M_EXT_C_contratsEtage0[decl.bus]));
    } else if (decl.nom) {
      const etage = verifierNomEtDag(decl.nom, decl.sql);
      definitions.push({ ...decl, etage: etage ?? 99 });
    }
  }

  const blocs = [];
  const objets = [];

  // 1. Étages 0 : vue UNION ALL (ou vue vide typée si aucune branche active).
  for (const [bus, colonnes] of Object.entries(M_EXT_C_contratsEtage0)) {
    const branches = branchesParBus.get(bus);
    const corps = branches.length ? branches.join('\nUNION ALL\n') : selectVide(colonnes);
    blocs.push(`CREATE OR REPLACE VIEW ${q(bus)} AS\n${corps};`);
    objets.push({ nom: bus, sorte: 'vue', fichier: 'm_extensions_sql.mjs' });
  }

  // 2. Étages 1 -> 2 -> 3 puis bus racines (tri strict par niveau d'étage puis nom).
  definitions.sort((a, b) => a.etage - b.etage || a.nom.localeCompare(b.nom));
  for (const d of definitions) {
    blocs.push(d.sql.trim().endsWith(';') ? d.sql.trim() : `${d.sql.trim()};`);
    const sorte = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i.test(d.sql) ? 'fonction' : 'vue';
    objets.push({ nom: d.nom, sorte, fichier: d.fichier ?? 'm_extensions_sql.mjs' });
  }

  return { sql: blocs.join('\n\n'), objets };
}
