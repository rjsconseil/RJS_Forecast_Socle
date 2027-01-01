// CODE D'INSTALLATION DU SITE — L'arbre de la suite (jambe 2), schéma "Genealogie".
//   1. Les notes de version (`ops-genealogie/notes/`) disent qui naît à chaque livraison : c'est la seule source.
//   2. L'installation en tire une table par personne, `GEN_<niveau>_<parenté>_<prénom>`, une ligne par relation ;
//   3. puis `GEN_res_famille`, la table de résultat qui réunit toutes les relations, la seule que lit le site.
// Rien n'y est saisi par le site : tout se recalcule à chaque installation, il n'y a donc rien à recharger ni à sauvegarder.
// En production : "Genealogie" ; en base d'essai : "Genealogie_<hostSchema>". Mode d'emploi : docs/socle/GENEALOGIE.md.
import { readFileSync, readdirSync } from 'node:fs';
import { LIENS, dresserArbre } from './ops-genealogie/parente.mjs';

const NOTES_DIR = new URL('./ops-genealogie/notes/', import.meta.url);
const SQL_COMMUN = new URL('./ops-genealogie.sql', import.meta.url);

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;
const texte = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`);

/** Les notes de version, dans l'ordre de leurs noms de fichier (la date en tête). */
export const NOTES_FAMILLE = Object.freeze((await Promise.all(
  readdirSync(NOTES_DIR).filter((f) => f.endsWith('.mjs')).sort().map((f) => import(new URL(f, NOTES_DIR).href)),
)).map((module) => module.default));

export const schemaGenealogieDe = (hostSchema = 'public') => (
  !hostSchema || hostSchema === 'public' ? 'Genealogie' : `Genealogie_${hostSchema}`.slice(0, 63)
);

/** Ce qu'une personne dit d'elle-même : les mêmes valeurs sur toutes ses lignes, tenues par la table. */
const attributsDe = (p) => [
  ['personne_id', 'text', p.id],
  ['prenom', 'text', p.prenom],
  ['nom', 'text', p.nom],
  ['niveau', 'smallint', p.niveau],
  ['parente', 'text', p.parente],
  ['ordre', 'smallint', p.ordre],
  ['herite_de', 'text', p.heriteDe],
  ['application', 'text', p.application],
  ['ecran', 'text', p.ecran],
  ['code_outil', 'text', p.codeOutil],
  ['livraison', 'text', p.livraison],
  ['ne_le', 'date', p.neLe],
];

/** La table d'une personne. Son id, son niveau et le reste de son identité sont constants : une autre valeur est refusée. */
function tableDe(schema, p) {
  const colonnes = attributsDe(p).map(([nom, type, valeur]) => (valeur === null
    ? `  ${nom} ${type} CHECK (${nom} IS NULL)`
    : `  ${nom} ${type} NOT NULL DEFAULT ${texte(valeur)} CHECK (${nom} = ${texte(valeur)}::${type})`));
  return `-- ${p.prenom.replaceAll('\n', ' ')} : une ligne par relation ; « lien » dit ce que l'autre est pour cette personne.
CREATE TABLE ${q(schema)}.${q(p.table)} (
${colonnes.join(',\n')},
  relation_id text NOT NULL CHECK (relation_id <> personne_id),
  lien text NOT NULL REFERENCES ${q(schema)}."GEN_liens" (lien),
  PRIMARY KEY (personne_id, relation_id)
);`;
}

/** Toutes les lignes des tables par personne, avec le nom de leur table. */
const lignesDesPersonnes = (schema, arbre) => arbre.map((p) => `SELECT ${texte(p.table)}::text AS objet, t.personne_id, t.relation_id, t.lien,
    t.prenom, t.nom, t.niveau, t.parente, t.ordre, t.herite_de, t.application, t.ecran, t.code_outil, t.livraison, t.ne_le
  FROM ${q(schema)}.${q(p.table)} t`).join('\n  UNION ALL ');

const tablesPresentes = async (client, schema) => (await client.query(
  `-- Les tables de l'arbre présentes dans le schéma.
   SELECT tablename FROM pg_tables WHERE schemaname = $1::text AND tablename LIKE 'GEN\\_%' ORDER BY tablename`, [schema],
)).rows.map((r) => r.tablename);

/**
 * Écrit l'arbre en entier, en une seule transaction : une note fausse laisse l'arbre précédent en place.
 * `schemaProgram` : là où se pose la fonction que lit le site.
 */
export async function installerGenealogie(client, { hostSchema = 'public', schemaProgram = 'Program', notes = NOTES_FAMILLE } = {}) {
  const schema = schemaGenealogieDe(hostSchema);
  const arbre = dresserArbre(notes);
  const sqlCommun = readFileSync(SQL_COMMUN, 'utf8').replaceAll('"Genealogie".', `${q(schema)}.`).replaceAll('"Program".', `${q(schemaProgram)}.`);
  await client.query('BEGIN');
  try {
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${q(schema)}`);
    const anciennes = await tablesPresentes(client, schema);
    if (anciennes.length) await client.query(`DROP TABLE ${anciennes.map((t) => `${q(schema)}.${q(t)}`).join(', ')}`);
    await client.query(sqlCommun);
    // Le vocabulaire des liens, puis les retours que chacun admet.
    await client.query(
      `INSERT INTO ${q(schema)}."GEN_liens" (lien, libelle)
       SELECT l.lien, l.libelle FROM jsonb_to_recordset($1::jsonb) AS l(lien text, libelle text)`,
      [JSON.stringify(Object.entries(LIENS).map(([lien, [libelle]]) => ({ lien, libelle })))],
    );
    await client.query(
      `INSERT INTO ${q(schema)}."GEN_liens_retours" (lien, retour)
       SELECT l.lien, l.retour FROM jsonb_to_recordset($1::jsonb) AS l(lien text, retour text)`,
      [JSON.stringify(Object.entries(LIENS).flatMap(([lien, [, retours]]) => retours.map((retour) => ({ lien, retour }))))],
    );
    await client.query(arbre.map((p) => tableDe(schema, p)).join('\n'));
    for (const p of arbre) {
      // Les relations d'une personne ; son identité vient des valeurs par défaut de sa table.
      await client.query(
        `INSERT INTO ${q(schema)}.${q(p.table)} (relation_id, lien)
         SELECT r."relationId", r.lien FROM jsonb_to_recordset($1::jsonb) AS r("relationId" text, lien text)`,
        [JSON.stringify(p.relations)],
      );
    }
    // La table de résultat : chaque ligne d'une personne, avec ce que l'autre table dit en retour. Un retour absent est refusé.
    await client.query(
      `WITH lignes AS (
         ${lignesDesPersonnes(schema, arbre)}
       )
       INSERT INTO ${q(schema)}."GEN_res_famille" (personne_id, relation_id, lien, lien_retour, objet, prenom, nom, niveau, parente, ordre,
         herite_de, application, ecran, code_outil, livraison, ne_le, relation_prenom, relation_niveau, relation_ordre)
       SELECT a.personne_id, a.relation_id, a.lien, b.lien, a.objet, a.prenom, a.nom, a.niveau, a.parente, a.ordre,
         a.herite_de, a.application, a.ecran, a.code_outil, a.livraison, a.ne_le, b.prenom, b.niveau, b.ordre
       FROM lignes a
       LEFT JOIN lignes b ON b.personne_id = a.relation_id AND b.relation_id = a.personne_id`,
    );
    await client.query(`ANALYZE ${q(schema)}."GEN_res_famille"`);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw new Error(`Installation de la généalogie : ${err.message}`, { cause: err });
  }
  return { schema, personnes: arbre.length, relations: arbre.reduce((n, p) => n + p.relations.length, 0), notes: notes.length };
}

/** Compare les tables aux notes de version, et la table de résultat aux tables : chaque écart est une anomalie. */
export async function verifierGenealogie(client, hostSchema = 'public', { notes = NOTES_FAMILLE } = {}) {
  const schema = schemaGenealogieDe(hostSchema);
  const arbre = dresserArbre(notes);
  const attendues = ['GEN_liens', 'GEN_liens_retours', 'GEN_res_famille', ...arbre.map((p) => p.table)];
  const presentes = new Set(await tablesPresentes(client, schema));
  const ecarts = [
    ...attendues.filter((t) => !presentes.has(t)).map((t) => `table absente : ${t}`),
    ...[...presentes].filter((t) => !attendues.includes(t)).map((t) => `table inconnue des notes de version : ${t}`),
  ];
  if (attendues.every((t) => presentes.has(t))) {
    const declarees = arbre.flatMap((p) => p.relations.map((r) => ({
      objet: p.table, personne_id: p.id, relation_id: r.relationId, lien: r.lien, niveau: p.niveau, parente: p.parente, herite_de: p.heriteDe,
    })));
    // Trois lectures d'un même lien doivent dire la même chose : la note de version, la table de la personne, la table de résultat.
    const { rows } = await client.query(
      `WITH notes AS (
         SELECT n.objet, n.personne_id, n.relation_id, n.lien, n.niveau, n.parente, n.herite_de
         FROM jsonb_to_recordset($1::jsonb) AS n(objet text, personne_id text, relation_id text, lien text, niveau smallint, parente text, herite_de text)
       ), personnes AS (
         SELECT l.objet, l.personne_id, l.relation_id, l.lien, l.niveau, l.parente, l.herite_de
         FROM (${lignesDesPersonnes(schema, arbre)}) l
       ), resultat AS (
         SELECT f.objet, f.personne_id, f.relation_id, f.lien, f.niveau, f.parente, f.herite_de
         FROM ${q(schema)}."GEN_res_famille" f
       )
       SELECT 'note et table' AS ou, e.personne_id, e.relation_id FROM ((TABLE notes EXCEPT TABLE personnes) UNION (TABLE personnes EXCEPT TABLE notes)) e
       UNION
       SELECT 'table et résultat', e.personne_id, e.relation_id FROM ((TABLE resultat EXCEPT TABLE personnes) UNION (TABLE personnes EXCEPT TABLE resultat)) e
       UNION
       SELECT 'les deux côtés', a.personne_id, a.relation_id
       FROM personnes a
       LEFT JOIN personnes b ON b.personne_id = a.relation_id AND b.relation_id = a.personne_id
       WHERE b.lien IS NULL
          OR NOT EXISTS (SELECT 1 FROM ${q(schema)}."GEN_liens_retours" r WHERE r.lien = a.lien AND r.retour = b.lien)
       ORDER BY 1, 2, 3`,
      [JSON.stringify(declarees)],
    );
    ecarts.push(...rows.map((r) => `${r.ou} ne concordent pas : ${r.personne_id} → ${r.relation_id}`));
  }
  return { schema, installe: presentes.size > 0, personnes: arbre.length, ecarts, anomalies: ecarts.length };
}
