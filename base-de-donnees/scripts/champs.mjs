#!/usr/bin/env node
// Dictionnaire vivant du schéma PostgreSQL (docs/FORECAST-CHAMPS.csv) : extrait toutes les tables, vues et colonnes
// d'une base fraîchement installée par `base-de-donnees/`, sans valeurs utilisateur.
//
//   npm run base:champs                         génère / met à jour docs/FORECAST-CHAMPS.csv (base d'essai jetable)
//   npm run base:champs -- --verifier           vérifie sans écrire (échoue si le fichier a dérivé)
//   npm run base:champs -- --verifier --url …   vérifie contre une base déjà installée à la version courante
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { CLE_VERSION, versionInstallation } from '../../m_moteur/base-de-donnees/m_version.mjs';

export const CHAMPS_CSV = fileURLToPath(new URL('../../docs/FORECAST-CHAMPS.csv', import.meta.url));
export const ENTETE = 'objet,categorie,nature,position,champ,type_sql,cle_stockage';

const ORDRE_CATEGORIES = {
  collection: 0,
  detail: 1,
  technique: 2,
  procedure_entree: 3,
  procedure_resultat: 4,
  vue: 5,
  autre: 6,
};

const TYPES_COURTS = {
  'timestamp with time zone': 'timestamptz',
  'timestamp without time zone': 'timestamp',
  'character varying': 'varchar',
};

const comparerTexte = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Échappe une cellule CSV (RFC 4180). */
export function celluleCsv(valeur) {
  const texte = valeur == null ? '' : String(valeur);
  return /[",\r\n]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
}

/** Normalise le type SQL renvoyé par PostgreSQL vers les noms courts du projet. */
export function formaterTypeSql(typeSql) {
  return TYPES_COURTS[typeSql] ?? typeSql;
}

/** Extrait la liste déterministe des colonnes de toutes les tables et vues du schéma courant. */
export async function extraireChampsDepuisClient(client) {
  const { rows } = await client.query(`
    SELECT
      c.relname AS objet,
      CASE
        WHEN c.relkind = 'v' THEN 'vue'
        WHEN pt.table_name IS NOT NULL THEN 'collection'
        WHEN pd.detail_table IS NOT NULL THEN 'detail'
        WHEN c.relname ~ '^[A-Z]+_ent_' THEN 'procedure_entree'
        WHEN c.relname ~ '^[A-Z]+_res_' THEN 'procedure_resultat'
        WHEN c.relname LIKE 'M\_%' OR c.relname LIKE 'PARAM\_%' THEN 'technique'
        ELSE 'autre'
      END AS categorie,
      CASE c.relkind WHEN 'v' THEN 'VIEW' ELSE 'BASE TABLE' END AS nature,
      row_number() OVER (PARTITION BY c.oid ORDER BY a.attnum)::int AS position,
      a.attname AS champ,
      pg_catalog.format_type(a.atttypid, a.atttypmod) AS type_sql,
      coalesce(pc.field_key, '') AS cle_stockage
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN "M_tables" pt ON pt.table_name = c.relname
    LEFT JOIN "M_details" pd ON pd.detail_table = c.relname
    LEFT JOIN "M_columns" pc ON pc.table_name = c.relname AND pc.column_name = a.attname AND pc.stockage IN ('colonne', 'technique')
    WHERE n.nspname = current_schema()
      AND c.relkind IN ('r', 'v')
  `);
  return rows
    .map((r) => ({ ...r, type_sql: formaterTypeSql(r.type_sql) }))
    .sort((a, b) => (ORDRE_CATEGORIES[a.categorie] - ORDRE_CATEGORIES[b.categorie])
      || comparerTexte(a.objet, b.objet)
      || (a.position - b.position));
}

/** Sérialise les lignes extraites en CSV déterministe (UTF-8, LF). */
export function formaterCsv(lignes) {
  const corps = lignes.map((l) => [
    l.objet, l.categorie, l.nature, l.position, l.champ, l.type_sql, l.cle_stockage,
  ].map(celluleCsv).join(','));
  return `${[ENTETE, ...corps].join('\n')}\n`;
}

/** Résumé synthétique par catégorie d'objet. */
export function resumerChamps(lignes) {
  const parCategorie = {};
  const vus = new Set();
  for (const l of lignes) {
    if (vus.has(l.objet)) continue;
    vus.add(l.objet);
    parCategorie[l.categorie] = (parCategorie[l.categorie] ?? 0) + 1;
  }
  return { objets: vus.size, champs: lignes.length, parCategorie };
}

/** Compare le CSV attendu au CSV enregistré et renvoie une liste lisible d'écarts (vide si identique). */
export function comparerChamps(attenduCsv, enregistreCsv) {
  if (attenduCsv === enregistreCsv) return [];
  if (!enregistreCsv) return ['fichier absent (lancer « npm run base:champs »)'];
  const lignesA = enregistreCsv.trimEnd().split('\n');
  const lignesB = attenduCsv.trimEnd().split('\n');
  const ecarts = [];
  if (lignesA[0] !== lignesB[0]) ecarts.push(`en-tête différent : « ${lignesA[0]} » ≠ « ${lignesB[0]} »`);
  const indexer = (lignes) => {
    const objets = new Map();
    for (const ligne of lignes.slice(1)) {
      const idx = ligne.indexOf(',');
      const objet = idx >= 0 ? ligne.slice(0, idx) : ligne;
      if (!objets.has(objet)) objets.set(objet, []);
      objets.get(objet).push(ligne);
    }
    return objets;
  };
  const avant = indexer(lignesA);
  const apres = indexer(lignesB);
  for (const objet of [...new Set([...avant.keys(), ...apres.keys()])].sort(comparerTexte)) {
    const a = avant.get(objet);
    const b = apres.get(objet);
    if (!a) ecarts.push(`+ objet ${objet} (${b.length} champs)`);
    else if (!b) ecarts.push(`− objet ${objet} (${a.length} champs)`);
    else if (a.join('\n') !== b.join('\n')) {
      const setA = new Set(a);
      const setB = new Set(b);
      const ajouts = b.filter((l) => !setA.has(l)).length;
      const retraits = a.filter((l) => !setB.has(l)).length;
      ecarts.push(`~ objet ${objet} (+${ajouts} / −${retraits} ligne(s))`);
    }
  }
  return ecarts.length ? ecarts : ['ordre ou formatage des lignes différent'];
}

async function verifierVersionInstallee(client) {
  const { rows: [t] } = await client.query(`SELECT to_regclass('"M_store"') IS NOT NULL AS ok`);
  if (!t?.ok) throw new Error('Base non installée : lancer « npm run base:installer ».');
  const { rows: [v] } = await client.query('SELECT value FROM "M_store" WHERE key = $1', [CLE_VERSION]);
  const installee = v ? JSON.parse(v.value) : null;
  if (installee !== versionInstallation()) {
    throw new Error('Base non alignée avec les scripts du dépôt : réinstaller ou utiliser une base d’essai.');
  }
}

/**
 * Extrait le dictionnaire depuis `url` (déjà installée à la version courante) ou depuis un schéma d'essai neuf.
 * @param {{ url?: string | null }} [options]
 */
export async function extraireChamps({ url = null } = {}) {
  const essai = url ? null : await ouvrirBaseEssai();
  const client = new pg.Client({ connectionString: url || essai.url });
  await client.connect();
  try {
    if (url) await verifierVersionInstallee(client);
    const lignes = await extraireChampsDepuisClient(client);
    return { lignes, csv: formaterCsv(lignes), resume: resumerChamps(lignes) };
  } finally {
    await client.end();
    if (essai) await essai.supprimer();
  }
}

/** Point d'entrée CLI testable : génère le CSV ou vérifie sa conformité sans écrire. */
export async function executerCli(argv = process.argv.slice(2), { sortie = CHAMPS_CSV } = {}) {
  const verifier = argv.includes('--verifier');
  const idxUrl = argv.indexOf('--url');
  const url = idxUrl >= 0 ? argv[idxUrl + 1] : null;
  const { csv, resume } = await extraireChamps({ url });
  const detail = `${resume.objets} objets (${resume.parCategorie.collection ?? 0} collections, ${resume.parCategorie.detail ?? 0} détails, ${resume.parCategorie.technique ?? 0} techniques, ${resume.parCategorie.procedure_entree ?? 0} entrées, ${resume.parCategorie.procedure_resultat ?? 0} résultats, ${resume.parCategorie.vue ?? 0} vues) ; ${resume.champs} champs`;
  if (verifier) {
    const enregistre = existsSync(sortie) ? readFileSync(sortie, 'utf8') : '';
    const ecarts = comparerChamps(csv, enregistre);
    if (ecarts.length) {
      const extrait = ecarts.slice(0, 25).join('\n- ');
      const reste = ecarts.length > 25 ? `\n… et ${ecarts.length - 25} autre(s) écart(s)` : '';
      return {
        ok: false,
        ecarts,
        resume,
        message: `✗ Dictionnaire docs/FORECAST-CHAMPS.csv obsolète (${ecarts.length} écart(s)) :\n- ${extrait}${reste}\n\nLancer « npm run base:champs » pour le régénérer.`,
      };
    }
    return { ok: true, ecarts: [], resume, message: `✓ Dictionnaire à jour : docs/FORECAST-CHAMPS.csv (${detail}).` };
  }
  writeFileSync(sortie, csv, 'utf8');
  return { ok: true, ecarts: [], resume, message: `✓ Dictionnaire écrit : docs/FORECAST-CHAMPS.csv (${detail}).` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const res = await executerCli();
    (res.ok ? console.log : console.error)(res.message);
    if (!res.ok) process.exitCode = 1;
  } catch (err) {
    console.error(`Échec : ${err.message}`);
    process.exitCode = 1;
  }
}
