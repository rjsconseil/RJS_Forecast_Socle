// MOTEUR AUTONOME (V3) — Installateur PostgreSQL 100 % autonome du moteur M_.
// ZÉRO import hors du périmètre moteur (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`).
// Permet d'extraire les 3 dossiers moteur dans un dépôt tiers et d'installer sur un schéma PostgreSQL vierge :
//   - tables techniques M_* (`M_TABLES_BASE`) + collections système (SY_creation_requests, REG_parameters, …) ;
//   - collections applicatives déclarées par `modules` via `M_EXT_C_schema` (+ colonnes OM_BASE, index, CHECK, FK) ;
//   - noyau SQL `m_noyau.sql` + bus d'extensions `M_EXT_sql` + organes SQL M6→M9 installables (`m_primitives`,
//     `m_temps`, `m_enveloppes`, `m_cycles`, `m_cycles_clotures`, `m_plafonds`) + scripts `sqlScripts` + triggers O(1) `M_versions` ;
//   - formules `@formule` pré-compilées (`M_formules`) et lectures nommées (`M_lectures`).
import pg from 'pg';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildCatalog, SYSTEM_COLLECTIONS } from '../../api/src/moteur/m_stockage/m_schemas.mjs';
import { Registry } from '../../api/src/moteur/m_registre.mjs';
import { q, sectionPrefixOfTable, tableOf } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';
import { lookupExpression } from '../../api/src/moteur/m_stockage/m_payload.mjs';
import { M_COLONNES_TECHNIQUES, M_COLONNES_TECHNIQUES_JOURNAL, M_TABLES_BASE } from './m_tables.mjs';
import { M_EXT_C_contratsEtage0, m_compilerExtensionsSql } from './m_extensions_sql.mjs';
import { proceduresDeclarees } from './m_procedures_declarees.mjs';
import { m_compilerSchemaSql } from './m_schema.mjs';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';

const MOTEUR_DIR = new URL('./', import.meta.url);
const sqlMoteur = (nom) => readFileSync(new URL(`${nom}.sql`, MOTEUR_DIR), 'utf8');
const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";
const RESERVES = new Set(['data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);

/** Fichiers SQL du noyau et des organes moteur M6→M9. */
export const M_FICHIERS_NOYAU = ['m_noyau'];
export const M_FICHIERS_ORGANES = ['m_primitives', 'm_temps', 'm_enveloppes', 'm_cycles', 'm_cycles_clotures', 'm_plafonds'];

/** Colonnes Object Management communes à toutes les entités gérées par le moteur. */
export const M_OM_BASE = Object.freeze({
  id: 'text',
  kind: 'text',
  userId: 'text',
  revision: 'bigint',
  createdAt: 'timestamptz',
  updatedAt: 'timestamptz',
  provenance: 'jsonb',
  lastChange: 'jsonb',
});

/** Collections purement système (user_id IS NULL). */
export const M_PURE_SYSTEM_COLLECTIONS = new Set([
  'parameters',
  'settingsSnapshots',
  'settingsJournal',
  'settingsRights',
]);

/** Colonnes des collections système du moteur (`SYSTEM_COLLECTIONS`). */
export const M_COLONNES_SYSTEME = Object.freeze({
  creationRequests: {
    requestKey: 'text',
    command: 'text',
    userId: 'text',
    fingerprint: 'text',
    status: 'text',
    createdObjects: 'jsonb',
    result: 'jsonb',
    completedAt: 'timestamptz',
  },
  parameters: {
    key: 'text',
    value: 'jsonb',
    isDefault: 'boolean',
    revision: 'bigint',
    updatedAt: 'timestamptz',
    history: 'jsonb',
  },
  settingsSnapshots: {
    id: 'text',
    label: 'text',
    note: 'text',
    at: 'timestamptz',
    by: 'jsonb',
    automatic: 'boolean',
    imported: 'boolean',
    values: 'jsonb',
    preferences: 'jsonb',
  },
  settingsJournal: {
    id: 'text',
    key: 'text',
    famille: 'text',
    revision: 'bigint',
    value: 'jsonb',
    previous: 'jsonb',
    at: 'timestamptz',
    note: 'text',
    by: 'jsonb',
    restoredFrom: 'text',
    isDefault: 'boolean',
    diff: 'boolean',
  },
  settingsRights: {
    id: 'text',
    membre: 'text',
    familles: 'jsonb',
    revision: 'bigint',
    at: 'timestamptz',
    by: 'jsonb',
  },
  profileParameters: {
    id: 'text',
    userId: 'text',
    key: 'text',
    value: 'jsonb',
    revision: 'bigint',
    updatedAt: 'timestamptz',
    history: 'jsonb',
  },
});

/** Colonnes des entrées du journal des commandes (`M_journal`). */
export const M_COLONNES_DU_JOURNAL = Object.freeze({
  at: 'timestamptz',
  command: 'text',
  outcome: 'text',
  created: 'jsonb',
  updated: 'jsonb',
  requestKey: 'text',
  userId: 'text',
});

const CHAMPS_TECHNIQUES = Object.freeze({
  id: { col: 'id', type: 'text' },
  userId: { col: 'user_id', type: 'text' },
  revision: { col: 'revision', type: 'bigint' },
});
const CHAMPS_META = new Set(['provenance', 'lastChange']);

function nomDeColonne(champ, pris) {
  if (champ && Buffer.byteLength(champ) <= 63 && !pris.has(champ) && !RESERVES.has(champ)) return champ;
  const prefixe = 'data_' + champ;
  if (Buffer.byteLength(prefixe) <= 63 && !pris.has(prefixe)) return prefixe;
  for (let essai = 0; ; essai++) {
    const nom = 'data_' + createHash('sha256').update(JSON.stringify([champ, essai])).digest('hex').slice(0, 48);
    if (!pris.has(nom)) return nom;
  }
}

function colonnesDe(declarees, techniques, { kind = null, entite = true } = {}) {
  const pris = new Set(techniques);
  const champs = new Map();
  for (const [champ, type] of declarees) {
    if (entite && Object.hasOwn(CHAMPS_TECHNIQUES, champ)) {
      champs.set(champ, { ...CHAMPS_TECHNIQUES[champ], stockage: 'technique' });
      continue;
    }
    if (entite && champ === 'kind' && kind) {
      champs.set(champ, { col: 'kind', type: 'text', stockage: 'constante' });
      continue;
    }
    if (entite && CHAMPS_META.has(champ)) {
      champs.set(champ, { col: champ, type: 'jsonb', stockage: 'meta' });
      continue;
    }
    const col = nomDeColonne(champ, pris);
    pris.add(col);
    champs.set(champ, { col, type, stockage: 'colonne' });
  }
  return champs;
}

const sansCommentaires = (script) => script.replace(/--[^\n]*/g, '');

function objetsCreesPar(script) {
  const propre = sansCommentaires(script);
  const crees = new Set();
  for (const [, nom] of propre.matchAll(/CREATE (?:TABLE IF NOT EXISTS|OR REPLACE (?:FUNCTION|VIEW|PROCEDURE)) "(\w+)"/g)) {
    crees.add(nom);
  }
  for (const [, nom] of propre.matchAll(/M_PROC_synchroniser_filtre_etat"\(\s*'(\w+)'/g)) crees.add(nom);
  for (const [, nom] of propre.matchAll(/M_PROC_declarer_traitement"\(\s*'(\w+)'/g)) crees.add(nom);
  for (const { section: sec, traitement: tr, enregistree } of proceduresDeclarees(propre)) {
    if (enregistree) crees.add(`${sec}_res_${tr}`);
    crees.add(`PROC_${sec}_${tr}`);
    crees.add(`PROC_${sec}_lot`);
  }
  return crees;
}

function objetsRequisPar(script, propres = new Set()) {
  const propre = sansCommentaires(script);
  const requis = new Set();
  for (const [, nom] of propre.matchAll(/(?:FROM|JOIN|INTO)\s+"(\w+)"/g)) requis.add(nom);
  for (const [, nom] of propre.matchAll(/CALL\s+"(\w+)"/g)) requis.add(nom);
  for (const [, nom] of propre.matchAll(/"((?:M_)?(?:FUNC|VIEW|PROC|EXT)_\w+)"/g)) requis.add(nom);
  for (const { section: sec, traitement: tr } of proceduresDeclarees(propre)) {
    requis.add(`FUNC_${sec}_${tr}`);
  }
  for (const nom of propres) requis.delete(nom);
  return requis;
}

function controlesRelations(relations) {
  return relations.map((r) => `SELECT o.user_id, ${litteral(r.collection)}::text AS collection,
      ${litteral(r.field_key)}::text AS champ, o.id, o.${q(r.column_name)} AS cible
    FROM ${q(r.table_name)} o WHERE o.${q(r.column_name)} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${q(r.target_table)} x
        WHERE (x.user_id, x.id) = (o.user_id, o.${q(r.column_name)}))`).join('\nUNION ALL\n')
    || 'SELECT NULL::text AS user_id, NULL::text AS collection, NULL::text AS champ, NULL::text AS id, NULL::text AS cible WHERE false';
}

function clesEtrangeresDeKind(collection, table, champs, kindDef, kindToCollection) {
  if (M_PURE_SYSTEM_COLLECTIONS.has(collection)) return [];
  const list = [];
  const seen = new Set();
  for (const [field, ref] of Object.entries(kindDef?.references ?? {})) {
    const targetKind = Array.isArray(ref?.kind) ? null : ref?.kind;
    const targetCollection = targetKind ? kindToCollection?.get(targetKind) : null;
    if (!targetCollection || !champs.has(field) || seen.has(field)) continue;
    seen.add(field);
    list.push({
      name: `fk_${table}_${field}`,
      field,
      column: champs.get(field).col,
      targetCollection,
      targetTable: tableOf(targetCollection),
    });
  }
  return list;
}

function decrireEntitesAutonome(plan) {
  const parTable = new Map(plan.map((t) => [t.table, t]));
  if (parTable.size !== plan.length) throw new Error('Deux entités partagent la même table.');
  const parents = new Set();
  for (const t of plan) {
    const vues = new Set();
    t.foreignKeys = t.foreignKeys.filter((fk) => {
      if (!parTable.has(fk.targetTable) || vues.has(fk.field)) return false;
      vues.add(fk.field);
      return true;
    });
    for (const fk of t.foreignKeys) {
      const cible = parTable.get(fk.targetTable);
      if (cible.collection !== fk.targetCollection || t.champs.get(fk.field)?.type !== 'text') {
        throw new Error(`Relation incohérente : ${fk.name}`);
      }
      parents.add(cible);
    }
    t.obligatoires = t.foreignKeys.length ? ['user_id'] : [];
  }
  for (const t of plan) t.uniqueTenant = parents.has(t);
  return plan;
}

async function schemaVide(client) {
  const { rows: [r] } = await client.query(`SELECT count(*)::int AS n FROM pg_class
    WHERE relnamespace = current_schema()::regnamespace AND relkind IN ('r', 'v', 'S', 'p', 'm')`);
  return r.n === 0;
}

async function poserGarantiesAutonome(client, entites) {
  for (const t of entites) {
    for (const col of t.obligatoires) {
      await client.query(`ALTER TABLE ${q(t.table)} ALTER COLUMN ${q(col)} SET NOT NULL`);
    }
    for (const g of t.dslChecks ?? []) {
      await client.query(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(g.name)} CHECK (${g.condition})`);
    }
    for (const fk of t.foreignKeys ?? []) {
      await client.query(
        `ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(fk.name)} FOREIGN KEY (user_id, ${q(fk.column)}) REFERENCES ${q(fk.targetTable)} (user_id, id) DEFERRABLE INITIALLY DEFERRED`,
      );
    }
  }
}

/**
 * Installe le moteur M_ à nu sur un schéma PostgreSQL vide, sans aucune dépendance au dépôt RJS Forecast.
 *
 * @param {string} url URL PostgreSQL pointant sur un schéma vierge (`search_path=...`)
 * @param {{
 *   modules?: any[],
 *   sqlScripts?: string[],
 *   lectures?: Array<{ nom: string, procedure?: string | null, parametres: string, texte: string }>,
 *   formules?: Array<{ cle: string, formule: string, sql: string, origine?: boolean, sorte: string, decimales?: number | null, entrees: string[] }>,
 *   extensionsSql?: Array<{ bus?: string, nom?: string, sql: string, tablesRequises?: string[], fichier?: string }>,
 *   version?: string,
 * }} [options]
 */
export async function m_installerAutonome(url, {
  modules = [],
  sqlScripts = [],
  lectures = [],
  formules = [],
  extensionsSql = [],
  version = versionInstallation(),
} = {}) {
  const registre = new Registry();
  const schemasModules = new Map();
  const kindDe = new Map();
  const kindDefDe = new Map();
  const kindToCollection = new Map();
  for (const m of modules) {
    registre.register(m);
    for (const [colName, schemaDsl] of Object.entries(m.M_EXT_C_schema ?? {})) schemasModules.set(colName, schemaDsl);
  }
  for (const [k, def] of registre.kinds) {
    kindToCollection.set(k, def.collection);
    if (!kindDe.has(def.collection)) { kindDe.set(def.collection, k); kindDefDe.set(def.collection, def); }
  }
  const catalogue = buildCatalog(registre);
  const plan = [...new Set([...SYSTEM_COLLECTIONS, ...catalogue.collections])].map((collection) => {
    const table = tableOf(collection);
    const kind = kindDe.get(collection) ?? null;
    const kindDef = kindDefDe.get(collection) ?? null;
    const isSys = SYSTEM_COLLECTIONS.includes(collection);
    const declarees = new Map(Object.entries(isSys ? (M_COLONNES_SYSTEME[collection] ?? {}) : M_OM_BASE));
    const dsl = schemasModules.get(collection) ? m_compilerSchemaSql(table, schemasModules.get(collection), { tableOf }) : null;
    if (dsl) for (const [champ, type] of dsl.colonnes) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = dsl?.index ?? [];
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(declarees, M_COLONNES_TECHNIQUES, { kind, entite: true });
    return {
      collection,
      table,
      kind,
      espace: catalogue.spaceOf(collection),
      systeme: M_PURE_SYSTEM_COLLECTIONS.has(collection) || Boolean(dsl?.systeme),
      champs,
      index,
      dslChecks: dsl?.checks ?? [],
      businessIndexes: dsl?.businessIndexes ?? [],
      foreignKeys: [
        ...clesEtrangeresDeKind(collection, table, champs, kindDef, kindToCollection),
        ...(dsl?.foreignKeys ?? []),
      ],
    };
  });
  const entites = decrireEntitesAutonome(plan);
  const extModules = [...modules.flatMap((m) => m.M_EXT_sql ?? []), ...extensionsSql];

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (!(await schemaVide(client))) throw new Error('Installation autonome refusée : le schéma cible n’est pas vide.');
    await client.query(M_TABLES_BASE);

    const lignes = [];
    const catCols = [];
    for (const t of entites) {
      const physiques = [...t.champs.values()].filter((c) => c.stockage === 'colonne');
      const colonnes = physiques.map(({ col, type }) => `, ${q(col)} ${type}`).join('');
      lignes.push(`CREATE TABLE ${q(t.table)} (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial${colonnes});`);
      lignes.push(`CREATE INDEX ${q(`${t.table}_user`)} ON ${q(t.table)} (user_id, ord);`);
      if (t.uniqueTenant) lignes.push(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(`u_${t.table}_user_id`)} UNIQUE (user_id, id);`);
      for (const idx of t.index) {
        const col = t.champs.get(idx.field);
        lignes.push(`CREATE ${idx.unique ? 'UNIQUE ' : ''}INDEX ${q(`${t.table}_${idx.field}`)} ON ${q(t.table)} (${idx.parUtilisateur ? 'user_id, ' : ''}${lookupExpression(col)})${idx.where ? ` WHERE ${idx.where}` : ''};`);
      }
      for (const bidx of t.businessIndexes ?? []) {
        const cols = bidx.columns.map((c) => q(t.champs.get(c)?.col ?? c)).join(', ');
        if (bidx.deferrable) {
          lignes.push(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(bidx.name)} UNIQUE (${cols}) DEFERRABLE INITIALLY DEFERRED;`);
        } else {
          lignes.push(`CREATE ${bidx.unique ? 'UNIQUE ' : ''}INDEX ${q(bidx.name)} ON ${q(t.table)} (${cols})${bidx.where ? ` WHERE ${bidx.where}` : ''};`);
        }
      }
      lignes.push(`INSERT INTO "M_tables" (collection, table_name, section, space, systeme, kind) VALUES (${litteral(t.collection)}, ${litteral(t.table)}, ${litteral(sectionPrefixOfTable(t.table))}, ${t.espace ? litteral(t.espace) : 'NULL'}, ${t.systeme}, ${t.kind ? litteral(t.kind) : 'NULL'});`);
      for (const [champ, { col, type, stockage }] of t.champs) catCols.push([t.table, champ, col, type, stockage]);
    }
    for (const t of entites) {
      const requis = t.obligatoires.map(litteral).join(', ');
      lignes.push(`INSERT INTO "M_entites" (table_name, obligatoires, parent) VALUES (${litteral(t.table)}, ARRAY[${requis}]::text[], ${t.uniqueTenant});`);
    }
    for (const t of entites) for (const fk of t.foreignKeys) {
      const vals = [fk.name, t.table, fk.field, fk.column, fk.targetTable].map(litteral).join(', ');
      lignes.push(`INSERT INTO "M_relations" (nom, table_name, field_key, column_name, target_table) VALUES (${vals});`);
    }
    const journal = colonnesDe(new Map(Object.entries(M_COLONNES_DU_JOURNAL)), M_COLONNES_TECHNIQUES_JOURNAL, { entite: false });
    for (const [champ, { col, type }] of journal) {
      lignes.push(`ALTER TABLE "M_journal" ADD COLUMN ${q(col)} ${type};`);
      catCols.push(['M_journal', champ, col, type, 'colonne']);
    }
    if (catCols.length) {
      lignes.push(`INSERT INTO "M_colonnes" (table_name, field_key, column_name, column_type, stockage) VALUES\n${catCols.map((c) => `(${c.map(litteral).join(', ')})`).join(',\n')};`);
    }
    await client.query(lignes.join('\n'));
    await poserGarantiesAutonome(client, entites);

    if (formules.length) {
      await client.query(`INSERT INTO "M_formules" (cle, formule, "sql", origine, sorte, decimales, entrees)
        SELECT f.cle, f.formule, f."sql", coalesce(f.origine, true), f.sorte, f.decimales, f.entrees
        FROM jsonb_to_recordset($1::jsonb)
          AS f(cle text, formule text, "sql" text, origine boolean, sorte text, decimales integer, entrees text[])
        ON CONFLICT (cle, formule) DO UPDATE SET "sql" = excluded."sql", origine = excluded.origine`,
      [JSON.stringify(formules)]);
    }

    const { rows: relations } = await client.query(`SELECT t.collection, r.table_name, r.field_key, r.column_name, r.target_table
      FROM "M_relations" r JOIN "M_tables" t USING (table_name) ORDER BY r.nom`);
    const tablesDispo = new Set([
      ...entites.map((t) => t.table),
      ...Array.from(M_TABLES_BASE.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]),
      ...Object.keys(M_EXT_C_contratsEtage0),
    ]);
    const noyauSql = sqlMoteur('m_noyau');
    for (const nom of objetsCreesPar(noyauSql)) tablesDispo.add(nom);
    const organesRetenus = [];
    const organesActifs = [];
    for (const f of M_FICHIERS_ORGANES) {
      const s = sqlMoteur(f);
      const propres = objetsCreesPar(s);
      if ([...objetsRequisPar(s, propres)].every((nom) => tablesDispo.has(nom))) {
        organesRetenus.push(s);
        organesActifs.push(f);
        for (const nom of propres) tablesDispo.add(nom);
      }
    }
    const ext = m_compilerExtensionsSql(extModules, tablesDispo);
    await client.query(`
CREATE OR REPLACE FUNCTION "M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${litteral(version)}::text $$;
${noyauSql.replace('/* liens du catalogue */', () => controlesRelations(relations))}
${ext.sql}
${organesRetenus.join('\n')}
${sqlScripts.join('\n')}`);
    await client.query('CALL "M_PROC_attacher_triggers_versions"()');
    if (lectures.length) {
      await client.query(`INSERT INTO "M_lectures" (nom, procedure, parametres, texte, version, "installeLe")
        SELECT l.nom, l.procedure, l.parametres, l.texte, $2::text, now()
        FROM jsonb_to_recordset($1::jsonb) AS l(nom text, procedure text, parametres text, texte text)
        ON CONFLICT (nom) DO UPDATE SET texte = EXCLUDED.texte`,
      [JSON.stringify(lectures), version]);
    }
    await client.query('INSERT INTO "M_store" (key, value) VALUES ($1, $2)', [CLE_VERSION, JSON.stringify(version)]);
    await client.query('COMMIT');
    return { version, tables: entites.length, organesSql: organesActifs };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}
