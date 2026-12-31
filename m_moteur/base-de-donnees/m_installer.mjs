// CODE D'INSTALLATION DU MOTEUR — installe une base NEUVE (schéma vide) en une seule transaction, tout ou rien :
//   1. les tables techniques M_* sur current_schema() (moteur/m_tables.mjs) ;
//   2. une table par collection du site + catalogues M_tables, M_entities, M_relations, M_columns, M_states,
//      M_transitions, M_diagnostics ;
//   3. les tables de détail normalisées (schema/details.mjs) ;
//   4. (mise à jour seulement) le rechargement fidèle des données d'une ancienne base (moteur/m_reload.mjs) ;
//   5. les garanties CHECK et clés étrangères multi-tenant ;
//   6. les catalogues applicatifs (M_lists, M_settings, M_formulas) ;
//   7. le noyau SQL moteur (moteur/m_core.sql) + les scripts métier installables + triggers M_versions O(1) ;
//   8. la version d'installation (moteur/m_version.mjs) dans M_store.
import { decrireEntites, controlesRelations, imposerPresence } from '../../base-de-donnees/schema/entites.mjs';
import { DETAILS_PAR_PARENT, installerDetails } from '../../base-de-donnees/schema/details.mjs';
import { adapterSqlFinancement, installerFinancement } from '../../base-de-donnees/installation/financement.mjs';
import { installerMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import pg from 'pg';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { buildCatalog, SYSTEM_COLLECTIONS } from '../api/m_storage/m_schemas.mjs';
import { Registry } from '../api/m_registry.mjs';
import { q, sectionPrefixOfTable, tableOf } from '../api/m_storage/m_table_names.mjs';
import { lookupExpression } from '../api/m_storage/m_payload.mjs';
import {
  COLONNES_DU_JOURNAL, OM_BASE, declaredBusinessIndexesOf, declaredChecksOf, declaredColumnsOf, declaredForeignKeysOf,
  declaredIndexesOf, isSystemOnlyCollection, typeMetier, utiliserApplications,
} from '../../base-de-donnees/schema/declarations.mjs';
import { M_TECHNICAL_COLUMNS, M_JOURNAL_TECHNICAL_COLUMNS, M_BASE_TABLES } from './m_tables.mjs';
import { M_EXT_C_stage0Contracts, m_compileExtensionsSql } from './m_extensions_sql.mjs';
import { installerApplications } from './m_application_installer.mjs';
import { m_compileSchemaSql } from './m_schema.mjs';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';
import { proceduresDeclarees } from './m_declared_procedures.mjs';
export { m_uninstall, m_uninstallStandalone, m_installStandalone, m_reloadFrom, m_urlWithSchema } from './m_standalone.mjs';
import { lignesParamEtats, lignesParamTransitions } from '../../shared/produit/etats.mjs';
import { lignesParamDiagnostics } from '../../shared/produit/diagnostics.mjs';
import { FICHES, lirePiece } from '../shared/m_registrations.mjs';
import { lignesParamListes } from '../../shared/produit/listes.mjs';
import { TYPES_DE_PARAMETRE } from '../api/m_services/m_applications.mjs';

const COMMENTAIRE = 'RJS Forecast payload: ';
const RESERVES = new Set(['data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);
const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";
const refSql = (table, schema = null) => (schema ? `${q(schema)}.${q(table)}` : q(table));

function nomDeColonne(champ, pris) {
  if (champ && Buffer.byteLength(champ) <= 63 && !pris.has(champ) && !RESERVES.has(champ)) return champ;
  const prefixe = 'data_' + champ;
  if (Buffer.byteLength(prefixe) <= 63 && !pris.has(prefixe)) return prefixe;
  for (let essai = 0; ; essai++) {
    const nom = 'data_' + createHash('sha256').update(JSON.stringify([champ, essai])).digest('hex').slice(0, 48);
    if (!pris.has(nom)) return nom;
  }
}

const CHAMPS_TECHNIQUES = Object.freeze({
  id: { col: 'id', type: 'text' },
  userId: { col: 'user_id', type: 'text' },
  revision: { col: 'revision', type: 'bigint' },
});
const CHAMPS_META = new Set(['provenance', 'lastChange']);

function colonnesDe(table, declarees, techniques, { kind = null, entite = true } = {}) {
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
    champs.set(champ, { col, type: typeMetier(table, champ, type), stockage: 'colonne' });
  }
  if (entite) {
    for (const detail of DETAILS_PAR_PARENT.get(table) ?? []) {
      champs.set(detail.champ, { col: detail.table, type: 'jsonb', stockage: 'detail' });
    }
  }
  return champs;
}

export async function planDInstallation({ modules, collections, schemasCollections = {}, inclureFksKind = false } = {}) {
  let liste = collections;
  let espaceDe = () => null;
  const desModules = new Map();
  const schemasModules = new Map();
  const tablesModules = new Map();
  const kindDe = new Map();
  const kindDefDe = new Map();
  const kindToCollection = new Map();
  utiliserApplications(null);
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const registre = new Registry();
  for (const m of installes) {
    registre.register(m);
    for (const [colName, schemaDsl] of Object.entries(m.M_EXT_C_schema ?? {})) {
      schemasModules.set(colName, schemaDsl);
      if (schemaDsl?.table) tablesModules.set(colName, schemaDsl.table);
    }
  }
  const resolveTable = (collection) => tablesModules.get(collection) ?? tableOf(collection);
  for (const [k, def] of registre.kinds) {
    kindToCollection.set(k, def.collection);
    if (!kindDe.has(def.collection)) {
      kindDe.set(def.collection, k);
      kindDefDe.set(def.collection, def);
    }
  }
  if (!liste) {
    utiliserApplications(installes.find((m) => m.id === 'applications')?.applications ?? []);
    const catalogue = buildCatalog(registre);
    liste = catalogue.collections;
    espaceDe = catalogue.spaceOf;
    for (const m of installes) {
      for (const kind of Object.values(m.kinds ?? {})) if (kind.colonnes) desModules.set(kind.collection, { ...OM_BASE, ...kind.colonnes });
    }
  }
  const plan = [...new Set([...SYSTEM_COLLECTIONS, ...liste])].map((collection) => {
    const table = resolveTable(collection);
    const kind = kindDe.get(collection) ?? null;
    const kindDef = kindDefDe.get(collection) ?? null;
    const isSys = SYSTEM_COLLECTIONS.includes(collection);
    const requiredReferences = kindDef
      ? new Set(Object.entries(kindDef.references ?? {}).filter(([, ref]) => ref?.required).map(([f]) => f))
      : null;
    const declarees = declaredColumnsOf(collection);
    const dsl = schemasModules.get(collection)
      ? m_compileSchemaSql(table, schemasModules.get(collection), { tableOf: resolveTable })
      : null;
    if (dsl) {
      if (!isSys) {
        for (const [champ, type] of Object.entries(OM_BASE)) if (!declarees.has(champ)) declarees.set(champ, type);
      }
      for (const [champ, type] of dsl.colonnes) if (!declarees.has(champ)) declarees.set(champ, type);
    }
    for (const [champ, type] of Object.entries(desModules.get(collection) ?? {})) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = [...declaredIndexesOf(collection), ...(dsl?.index ?? [])];
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(table, declarees, M_TECHNICAL_COLUMNS, { kind, entite: true });
    const schemaName = isSys ? null : (schemasCollections?.[collection] ?? dsl?.schema ?? null);
    const fksDeclarees = declaredForeignKeysOf(collection, table, champs, kindDef, kindToCollection);
    const fksKind = [];
    if (inclureFksKind && dsl && !fksDeclarees.length && !isSystemOnlyCollection(collection)) {
      for (const [field, ref] of Object.entries(kindDef?.references ?? {})) {
        const targetKind = Array.isArray(ref?.kind) ? null : ref?.kind;
        const targetCollection = targetKind ? kindToCollection.get(targetKind) : null;
        if (!targetCollection || !champs.has(field)) continue;
        fksKind.push({
          name: `fk_${table}_${field}`,
          field,
          column: champs.get(field).col,
          targetCollection,
          targetTable: resolveTable(targetCollection),
        });
      }
    }
    const fksDedups = [];
    const champsFkVus = new Set();
    for (const fk of [...fksDeclarees, ...fksKind, ...(dsl?.foreignKeys ?? [])]) {
      if (champsFkVus.has(fk.field)) continue;
      champsFkVus.add(fk.field);
      fksDedups.push(fk);
    }
    return {
      collection, table, schemaName, kind, espace: espaceDe(collection), systeme: isSystemOnlyCollection(collection) || Boolean(dsl?.systeme),
      champs, index, requiredReferences,
      dslChecks: dsl?.checks ?? [],
      businessIndexes: [...declaredBusinessIndexesOf(collection), ...(dsl?.businessIndexes ?? [])],
      foreignKeys: fksDedups,
    };
  });
  return decrireEntites(plan);
}

export function scriptDesTables(plan, { extraEtats = [], extraTransitions = [] } = {}) {
  const lignes = [];
  const catalogue = [];
  const schemaParTable = new Map(plan.map((t) => [t.table, t.schemaName ?? null]));
  for (const t of plan) {
    const refT = refSql(t.table, t.schemaName);
    const physiques = [...t.champs.values()].filter((c) => c.stockage === 'colonne');
    const colonnes = physiques.map(({ col, type }) => `, ${q(col)} ${type}`).join('');
    lignes.push(`CREATE TABLE ${refT} (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial${colonnes});`);
    lignes.push(`CREATE INDEX ${q(t.table + '_user')} ON ${refT} (user_id, ord);`);
    if (t.uniqueTenant) {
      lignes.push(`ALTER TABLE ${refT} ADD CONSTRAINT ${q(`u_${t.table}_user_id`)} UNIQUE (user_id, id);`);
    }
    for (const idx of t.index) {
      const col = t.champs.get(idx.field);
      lignes.push(`CREATE ${idx.unique ? 'UNIQUE ' : ''}INDEX ${q(`${t.table}_${idx.field}`)} ON ${refT} (${idx.parUtilisateur ? 'user_id, ' : ''}${lookupExpression(col)})${idx.where ? ` WHERE ${idx.where}` : ''};`);
    }
    for (const bidx of t.businessIndexes ?? []) {
      const cols = bidx.columns.map((c) => q(t.champs.get(c)?.col ?? c)).join(', ');
      if (bidx.deferrable) {
        lignes.push(`ALTER TABLE ${refT} ADD CONSTRAINT ${q(bidx.name)} UNIQUE (${cols}) DEFERRABLE INITIALLY DEFERRED;`);
      } else {
        lignes.push(`CREATE ${bidx.unique ? 'UNIQUE ' : ''}INDEX ${q(bidx.name)} ON ${refT} (${cols})${bidx.where ? ` WHERE ${bidx.where}` : ''};`);
      }
    }
    lignes.push(`INSERT INTO "M_tables" (collection, table_name, section, space, systeme, kind, schema_name) VALUES (${litteral(t.collection)}, ${litteral(t.table)}, ${litteral(sectionPrefixOfTable(t.table))}, ${t.espace ? litteral(t.espace) : 'NULL'}, ${t.systeme}, ${t.kind ? litteral(t.kind) : 'NULL'}, ${t.schemaName ? litteral(t.schemaName) : 'NULL'});`);
    for (const [champ, { col, type, stockage }] of t.champs) catalogue.push([t.table, champ, col, type, stockage]);
  }
  for (const t of plan) {
    const requis = t.obligatoires.map(litteral).join(', ');
    lignes.push(`INSERT INTO "M_entities" (table_name, obligatoires, parent) VALUES (${litteral(t.table)}, ARRAY[${requis}]::text[], ${t.uniqueTenant});`);
  }
  for (const t of plan) for (const fk of t.foreignKeys) {
    const valeurs = [fk.name, t.table, fk.field, fk.column, fk.targetTable].map(litteral).join(', ');
    lignes.push(`INSERT INTO "M_relations" (nom, table_name, field_key, column_name, target_table) VALUES (${valeurs});`);
  }
  const journal = colonnesDe('M_journal', new Map(Object.entries(COLONNES_DU_JOURNAL)), M_JOURNAL_TECHNICAL_COLUMNS, { entite: false });
  for (const [champ, { col, type }] of journal) {
    lignes.push(`ALTER TABLE "M_journal" ADD COLUMN ${q(col)} ${type};`);
    catalogue.push(['M_journal', champ, col, type, 'colonne']);
  }
  for (const [table, champ, col, , stockage] of catalogue) {
    if (stockage === 'colonne') lignes.push(`COMMENT ON COLUMN ${refSql(table, schemaParTable.get(table) ?? null)}.${q(col)} IS ${litteral(COMMENTAIRE + champ)};`);
  }
  if (catalogue.length) {
    lignes.push(`INSERT INTO "M_columns" (table_name, field_key, column_name, column_type, stockage) VALUES\n${catalogue
      .map((c) => `(${c.map(litteral).join(', ')})`).join(',\n')};`);
  }
  const etats = [
    ...lignesParamEtats(),
    ...extraEtats.map((e, idx) => ({
      entite: e.entite,
      table: e.table,
      champ: e.champ,
      code: e.code,
      cleListe: e.cleListe ?? `${e.entite}.${e.champ}`,
      libelle: e.libelle ?? e.code,
      groupes: Array.isArray(e.groupes) ? e.groupes : [],
      ordre: e.ordre ?? idx + 1,
      initial: Boolean(e.initial),
      terminal: Boolean(e.terminal),
    })),
  ];
  if (etats.length) {
    const tableauSql = (xs) => (xs.length ? `ARRAY[${xs.map(litteral).join(', ')}]::text[]` : `'{}'::text[]`);
    lignes.push(`INSERT INTO "M_states" (entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal) VALUES\n${etats
      .map((e) => `(${litteral(e.entite)}, ${litteral(e.table)}, ${litteral(e.champ)}, ${litteral(e.code)}, ${litteral(e.cleListe)}, ${litteral(e.libelle)}, ${tableauSql(e.groupes)}, ${e.ordre}, ${e.initial}, ${e.terminal})`)
      .join(',\n')}\nON CONFLICT ("table", champ, code) DO NOTHING;`);
  }
  const transitions = [
    ...lignesParamTransitions(),
    ...extraTransitions.map((t) => ({
      table: t.table,
      champ: t.champ,
      depuis: t.depuis,
      vers: t.vers,
      condition: t.condition ?? null,
    })),
  ];
  if (transitions.length) {
    lignes.push(`INSERT INTO "M_transitions" ("table", champ, depuis, vers, condition) VALUES\n${transitions
      .map((t) => `(${litteral(t.table)}, ${litteral(t.champ)}, ${litteral(t.depuis)}, ${litteral(t.vers)}, ${t.condition ? litteral(t.condition) : 'NULL'})`)
      .join(',\n')}\nON CONFLICT ("table", champ, depuis, vers) DO NOTHING;`);
  }
  const diagnostics = lignesParamDiagnostics();
  if (diagnostics.length) {
    lignes.push(`INSERT INTO "M_diagnostics" (cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif) VALUES\n${diagnostics
      .map((d) => `(${litteral(d.cle)}, ${litteral(d.domaine)}, ${litteral(d.famille)}, ${litteral(d.titre)}, ${litteral(d.ou)}, ${d.priorite}, ${litteral(d.ton)}, ${d.cleTexte ? litteral(d.cleTexte) : 'NULL'}, ${d.cible ? litteral(d.cible) : 'NULL'}, ${litteral(d.quand)}, ${d.formule ? litteral(d.formule) : 'NULL'}, ${d.reglage ? litteral(d.reglage) : 'NULL'}, ${litteral(d.source)}, ${d.actif})`)
      .join(',\n')};`);
  }
  return lignes.join('\n');
}

async function validerContrainte(client, refTable, nom, sqlAjout, codeIgnore) {
  await client.query(`ALTER TABLE ${refTable} ADD CONSTRAINT ${q(nom)} ${sqlAjout} NOT VALID`);
  await client.query('SAVEPOINT garantie');
  try {
    await client.query(`ALTER TABLE ${refTable} VALIDATE CONSTRAINT ${q(nom)}`);
    await client.query('RELEASE SAVEPOINT garantie');
    return 0;
  } catch (err) {
    if (err.code !== codeIgnore) throw err;
    await client.query('ROLLBACK TO SAVEPOINT garantie');
    return 1;
  }
}

export async function poserGaranties(client, plan) {
  let nonValidees = 0;
  const parTable = new Map(plan.map((t) => [t.table, t]));
  for (const t of plan) {
    const refT = refSql(t.table, t.schemaName);
    for (const col of t.obligatoires) nonValidees += await imposerPresence(client, t, col);
    for (const g of [...declaredChecksOf(t.collection, t.table, t.champs), ...(t.dslChecks ?? [])]) {
      nonValidees += await validerContrainte(client, refT, g.name, `CHECK (${g.condition})`, '23514');
    }
    for (const fk of t.foreignKeys ?? []) {
      const cible = parTable.get(fk.targetTable);
      if (!cible) continue;
      nonValidees += await validerContrainte(
        client, refT, fk.name,
        `FOREIGN KEY (user_id, ${q(fk.column)}) REFERENCES ${refSql(fk.targetTable, cible.schemaName)} (user_id, id) DEFERRABLE INITIALLY DEFERRED`,
        '23503',
      );
    }
  }
  return nonValidees;
}

// ——— Objets SQL ———
const MOTEUR_DIR = new URL('./', import.meta.url);
const OBJETS = new URL('../../base-de-donnees/objets/', import.meta.url);
const sqlMoteur = (nom) => readFileSync(new URL(nom + '.sql', MOTEUR_DIR), 'utf8');
/** Les objets SQL de chaque application inscrite : nom du script → son fichier. Ils s'installent après ceux du socle. */
const SQL_DES_APPLICATIONS = new Map(FICHES.flatMap((f) => f.sql).map((chemin) => [basename(chemin, '.sql'), lirePiece(chemin).url]));
const sql = (nom) => (nom.startsWith('m_') ? sqlMoteur(nom) : readFileSync(SQL_DES_APPLICATIONS.get(nom) ?? new URL(nom + '.sql', OBJETS), 'utf8'));

export const M_CORE_FILES = ['m_core'];
/** Fichiers SQL des organes moteur M6→M9 (installés si leurs tables requises sont présentes, après les bus M_EXT_0_*). */
export const M_ORGAN_FILES = ['m_primitives', 'm_time', 'm_envelopes', 'm_cycles', 'm_cycle_closures', 'm_caps'];
export const FICHIERS = [
  '00-filtres', '00-regles', '01-relations', '02-lectures', '06-echeances', '07-cycles',
  '10-financement-fn', '11-budget', '12-bilans', '13-cloture', '14-projet-de-vie',
  '15-projets-finances', '16-postes', '17-perspectives', '18-reglements-cycles', '19-budget-partage',
  ...SQL_DES_APPLICATIONS.keys(),
];
const EXTENSION = '04-application-projets';
// Un script d'application ne remplace jamais un script du socle, ni celui d'une autre application.
const SCRIPTS_DES_APPLICATIONS = FICHES.flatMap((f) => f.sql).map((chemin) => lirePiece(chemin).url.href);
for (const nom of SQL_DES_APPLICATIONS.keys()) {
  const duSocle = new URL(nom + '.sql', OBJETS);
  const candidats = new Set([...SCRIPTS_DES_APPLICATIONS.filter((href) => href.endsWith(`/${nom}.sql`)), ...(existsSync(duSocle) ? [duSocle.href] : [])]);
  if (candidats.size > 1 || nom.startsWith('m_')) throw new Error(`Fiches d'application : le script ${nom}.sql porte un nom déjà pris.`);
}

/** Filtres d'état compilés depuis M_states. */
export function filtresEtat(fichier) {
  const appels = /CALL "M_PROC_sync_state_filter"\(\s*'(\w+)',\s*'\w+',\s*'(\w+)',\s*'(\w+)',\s*'(\w+)'\s*\)/g;
  return [...sql(fichier).matchAll(appels)].map(([, nom, table, champ, groupe]) => ({ nom, table, champ, groupe }));
}

/** Objets SQL déclarés dans une liste de fichiers (y compris macros M_PROC_*). */
export function objetsSql(fichiers = [...M_CORE_FILES, ...M_ORGAN_FILES, ...FICHIERS, EXTENSION]) {
  const sortes = { VIEW: 'vue', FUNCTION: 'fonction', PROCEDURE: 'procedure', TRIGGER: 'trigger', TABLE: 'table', INDEX: 'index' };
  const objets = [];
  for (const fichier of fichiers) {
    const contenu = sql(fichier);
    for (const { nom } of filtresEtat(fichier)) objets.push({ nom, sorte: 'fonction', fichier: `${fichier}.sql` });
    for (const [, nom] of contenu.matchAll(/CALL "M_PROC_declare_treatment"\(\s*'(\w+)'/g)) {
      objets.push({ nom, sorte: 'fonction', fichier: `${fichier}.sql` });
    }
    for (const { section: sec, traitement: tr, enregistree } of proceduresDeclarees(contenu)) {
      if (enregistree) objets.push({ nom: `${sec}_res_${tr}`, sorte: 'table', fichier: `${fichier}.sql` });
      objets.push({ nom: `PROC_${sec}_${tr}`, sorte: 'procedure', fichier: `${fichier}.sql` });
      objets.push({ nom: `PROC_${sec}_lot`, sorte: 'procedure', fichier: `${fichier}.sql` });
    }
    const re = /CREATE (?:OR REPLACE |)(VIEW|FUNCTION|PROCEDURE|TRIGGER|TABLE IF NOT EXISTS|INDEX IF NOT EXISTS) "(\w+)"/g;
    for (const [, sorte, nom] of contenu.matchAll(re)) {
      objets.push({ nom, sorte: sortes[sorte.split(' ')[0]], fichier: `${fichier}.sql` });
    }
  }
  return [...new Map(objets.map((o) => [`${o.sorte}:${o.nom}`, o])).values()];
}

const TYPES_LUS_EN_BASE = ['integer', 'number', 'boolean', 'text', 'list'];
const sansCommentaires = (script) => script.replace(/--[^\n]*/g, '');

function objetsCreesPar(script) {
  const propre = sansCommentaires(script);
  const crees = new Set();
  for (const [, nom] of propre.matchAll(/CREATE (?:TABLE IF NOT EXISTS|OR REPLACE (?:FUNCTION|VIEW|PROCEDURE)) "(\w+)"/g)) {
    crees.add(nom);
  }
  for (const [, nom] of propre.matchAll(/M_PROC_sync_state_filter"\(\s*'(\w+)'/g)) {
    crees.add(nom);
  }
  for (const [, nom] of propre.matchAll(/M_PROC_declare_treatment"\(\s*'(\w+)'/g)) {
    crees.add(nom);
  }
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

/** Installation modulaire fichier par fichier : chaque script SQL ne s'installe que si toutes ses dépendances existent. */
export function fichiersInstallables(tables) {
  const disponibles = new Set([
    ...tables,
    ...[...tables].flatMap((t) => (DETAILS_PAR_PARENT.get(t) ?? []).map((d) => d.table)),
    ...Array.from(M_BASE_TABLES.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]),
    ...Object.keys(M_EXT_C_stage0Contracts),
    'M_FUNC_version_code',
    ...(tables.includes('M_envelopes') ? ['Financement'] : []),
  ]);
  const retenus = [];
  for (const fichier of M_CORE_FILES) {
    const script = sql(fichier);
    retenus.push(fichier);
    for (const nom of objetsCreesPar(script)) disponibles.add(nom);
  }
  for (const fichier of [...M_ORGAN_FILES, ...FICHIERS, EXTENSION]) {
    const script = sql(fichier);
    const propres = objetsCreesPar(script);
    const requis = objetsRequisPar(script, propres);
    if ([...requis].every((nom) => disponibles.has(nom))) {
      retenus.push(fichier);
      for (const nom of propres) disponibles.add(nom);
    }
  }
  return { fichiers: retenus, disponibles };
}

export async function installerCataloguesSocle(client, plan, { modules } = {}) {
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const [{ Parameters }, { MetricEngine }, { calculsDeclares }, { requetesDesFormulesDOrigine }, { createRuntimeContext, runIsolated }, { CHUB_INTERFACES }, { applicationsDeclarees }] = await Promise.all([
    import('../api/m_settings/m_parameters.mjs'),
    import('../api/m_settings/m_metrics.mjs'),
    import('../../api/src/produit/calculs/index.mjs'),
    import('../api/m_settings/m_calculations.mjs'),
    import('../api/m_context.mjs'),
    import('../../api/src/produit/chub-interfaces.mjs'),
    import('../api/m_settings/m_app_services.mjs'),
  ]);
  const registre = new Registry();
  for (const m of installes) registre.register(m);
  const fakeSocle = { registry: registre, lecteurs: [] };
  const parameters = new Parameters(fakeSocle);
  const metrics = new MetricEngine(fakeSocle);
  fakeSocle.parameters = parameters;
  fakeSocle.metrics = metrics;
  for (const p of registre.collect('parameters')) parameters.register(p);
  for (const v of registre.collect('variables')) metrics.registerVariable(v);
  for (const m of registre.collect('metrics')) metrics.registerMetric(m);

  const adminMod = registre.modules.get('administration');
  if (adminMod?.setup) runIsolated(createRuntimeContext(), () => adminMod.setup(fakeSocle));
  const appsMod = registre.modules.get('applications');
  const appListes = [];
  const appCalculKeys = new Set();
  for (const a of appsMod?.applications ?? []) {
    for (const p of a.reglages.parametres) {
      if (parameters.defs.has(p.key)) continue;
      parameters.register({
        key: p.key, module: 'applications', group: p.famille, label: p.label, description: p.description,
        type: TYPES_DE_PARAMETRE[p.type], default: p.defaut, unit: p.unite ?? undefined,
        ...(p.min !== undefined ? { min: p.min } : {}), ...(p.max !== undefined ? { max: p.max } : {}),
        ...(p.type === 'choix' ? { choices: p.valeurs } : {}),
      });
    }
    for (const l of a.reglages.listes) appListes.push(l);
    for (const c of a.reglages.calculs) appCalculKeys.add(c.key);
  }

  const listes = lignesParamListes(appListes);
  if (listes.length) {
    await client.query(`INSERT INTO "M_lists" (cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat, application)
      SELECT l.cle, l.famille, l.libelle_liste, l.ordre_liste, l.code, l.libelle, l.ordre, l.table_etat, l.champ_etat, l.application
      FROM jsonb_to_recordset($1::jsonb)
        AS l(cle text, famille text, libelle_liste text, ordre_liste integer, code text, libelle text, ordre integer, table_etat text, champ_etat text, application text)`,
    [JSON.stringify(listes)]);
  }

  const simples = [...parameters.defs.values()]
    .filter((d) => TYPES_LUS_EN_BASE.includes(d.type))
    .filter((d) => {
      const m = /^(?:liste\.)?(aa\.[^.]+\.[^.]+)$/.exec(d.key);
      if (!m) return true;
      const appKey = m[1];
      return (appsMod?.applications ?? []).some((a) =>
        a.reglages.parametres.some((p) => p.key === appKey) || a.reglages.listes.some((l) => l.key === appKey));
    });
  if (simples.length) {
    await client.query(`INSERT INTO "M_settings" (cle, type, portee, origine)
      SELECT r.cle, r.type, r.portee, r.origine
      FROM jsonb_to_recordset($1::jsonb) AS r(cle text, type text, portee text, origine jsonb)`,
    [JSON.stringify(simples.map((d) => ({ cle: d.key, type: d.type, portee: d.scope, origine: d.default ?? null })))]);
  }

  const calculsActifs = calculsDeclares().filter((d) => !d.key.startsWith('aa.') || appCalculKeys.has(d.key));
  const metriquesActives = [...metrics.metrics.values()];
  const hasRegParams = plan.some((t) => t.table === 'REG_parameters');
  const reglees = [];
  if (hasRegParams) {
    const { rows } = await client.query(`SELECT key, value #>> '{}' AS formule FROM "REG_parameters"
      WHERE (key LIKE 'calcul.%' OR key LIKE 'metric.%') AND NOT "isDefault"`);
    for (const r of rows) {
      const cle = r.key.startsWith('calcul.') ? r.key.slice('calcul.'.length) : r.key.slice('metric.'.length);
      reglees.push([cle, r.formule]);
    }
  }
  for (const { text, values } of requetesDesFormulesDOrigine(reglees, { calculs: calculsActifs, metriques: metriquesActives })) {
    await client.query(text, values);
  }

  // Table de paramétrage statique des interfaces CHUB (M_interfaces) : peuple/met à jour les descriptions
  // et retire les interfaces supprimées du catalogue, sans jamais écraser le drapeau `actif` ni les `parametres`
  // déjà réglés en base pour les interfaces conservées.
  if (CHUB_INTERFACES.length) {
    const idsActifs = CHUB_INTERFACES.map(({ id }) => id);
    await client.query(`DELETE FROM "M_interfaces" WHERE NOT (id = ANY($1::integer[]))`, [idsActifs]);
    await client.query(`INSERT INTO "M_interfaces" (id, code, libelle, role, "basePath", description)
      SELECT x.id, x.code, x.libelle, x.role, x."basePath", x.description
      FROM jsonb_to_recordset($1::jsonb) AS x(id integer, code text, libelle text, role text, "basePath" text, description text)
      ON CONFLICT (id) DO UPDATE SET
        code = EXCLUDED.code,
        libelle = EXCLUDED.libelle,
        role = EXCLUDED.role,
        "basePath" = EXCLUDED."basePath",
        description = EXCLUDED.description`,
    [JSON.stringify(CHUB_INTERFACES.map(({ id, code, libelle, role, basePath, description }) => ({ id, code, libelle, role, basePath, description })))]);
  }
  await installerApplications(client, applicationsDeclarees(registre, parameters));
  // Normalisation éventuelle d'un ancien paramètre texte (`chub.interfaceActive = "mon-projet-de-vie"`) ou d'un
  // identifiant d'interface retiré du catalogue vers son état valide en base.
  if (hasRegParams && CHUB_INTERFACES.length) {
    const { rows: [oldChub] } = await client.query(`SELECT value, "isDefault" FROM "REG_parameters" WHERE key = 'chub.interfaceActive' LIMIT 1`);
    if (oldChub) {
      const match = CHUB_INTERFACES.find((i) => i.id === oldChub.value || i.code === oldChub.value);
      if (match && !oldChub.isDefault) {
        if (typeof oldChub.value === 'string') {
          await client.query(`UPDATE "REG_parameters" SET value = to_jsonb($1::integer) WHERE key = 'chub.interfaceActive'`, [match.id]);
        }
        const { rows: [dejaActif] } = await client.query(`SELECT 1 AS ok FROM "M_interfaces" WHERE actif LIMIT 1`);
        if (!dejaActif) {
          await client.query(`UPDATE "M_interfaces" SET actif = (id = $1::integer), "updatedAt" = now()`, [match.id]);
        }
      } else if (!match) {
        const standard = CHUB_INTERFACES.find((i) => i.role === 'standard') ?? CHUB_INTERFACES[0];
        await client.query(
          `UPDATE "REG_parameters" SET value = to_jsonb($1::integer), "isDefault" = true WHERE key = 'chub.interfaceActive'`,
          [standard.id],
        );
      }
    }
  }
}

/** Installe le noyau SQL M_ (current_schema(), zéro verrou global), les objets installables, les triggers O(1) et M_readings. */
export async function installerObjets(client, tables, version, { extensionsSql = [], libererVerrous = false } = {}) {
  const { fichiers, disponibles } = fichiersInstallables(tables);
  if (!fichiers.length) return;
  const { rows: [schRow] } = await client.query('SELECT current_schema() AS sch');
  const hostSchema = schRow?.sch || 'public';
  const { rows: relations } = await client.query(`SELECT t.collection, r.table_name, t.schema_name, r.field_key, r.column_name, r.target_table, tt.schema_name AS target_schema_name
    FROM "M_relations" r
    JOIN "M_tables" t ON t.table_name = r.table_name
    JOIN "M_tables" tt ON tt.table_name = r.target_table
    ORDER BY r.nom`);
  const ext = m_compileExtensionsSql(extensionsSql, disponibles);
  const noyauSql = fichiers.filter((f) => M_CORE_FILES.includes(f)).map(sql).join('\n');
  const organesSql = fichiers.filter((f) => M_ORGAN_FILES.includes(f)).map(sql).join('\n');
  await client.query(`
CREATE OR REPLACE FUNCTION "M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${litteral(version)}::text $$;
${noyauSql.replace('/* liens du catalogue */', () => controlesRelations(relations, litteral))}
${ext.sql}
${organesSql}`);
  // Libère les verrous DDL accumulés (tables, contraintes, index) avant de poser le schéma compagnon
  // Financement, afin de rester très largement sous `max_locks_per_transaction` même sous forte concurrence.
  if (libererVerrous) {
    await client.query('COMMIT');
    await client.query('BEGIN');
  }
  const fin = await installerFinancement(client, { hostSchema, tables });
  if (libererVerrous && fin) {
    await client.query('COMMIT');
    await client.query('BEGIN');
  }
  const metierSql = fichiers
    .filter((f) => !M_CORE_FILES.includes(f) && !M_ORGAN_FILES.includes(f))
    .map((f) => adapterSqlFinancement(sql(f), fin?.schema))
    .join('\n');
  if (metierSql.trim()) await client.query(metierSql);
  await client.query('CALL "M_PROC_attach_version_triggers"()');
  await client.query('CALL "M_PROC_attach_transition_triggers"()');
  // fillfactor 80 + autovacuum fréquent sur M_fingerprints, M_versions, M_partitions et M_object_meta (tables à fort renouvellement HOT).
  await client.query('ALTER TABLE "M_fingerprints" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)');
  await client.query('ALTER TABLE "M_versions" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)');
  await client.query('ALTER TABLE "M_partitions" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)');
  await client.query('ALTER TABLE "M_object_meta" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)');
  // F3b : index temporel sur M_journal pour les purges par lots (M_PROC_archive_journal).
  await client.query('CREATE INDEX IF NOT EXISTS "M_journal_at" ON "M_journal" (at)');
  // F2 : index partiel sur SY_creation_requests."completedAt" + autovacuum agressif (purge TTL par lots).
  await client.query(`DO $$ BEGIN
    IF to_regclass(format('%I.%I', current_schema(), 'SY_creation_requests')) IS NOT NULL THEN
      CREATE INDEX IF NOT EXISTS "SY_creation_requests_completedAt" ON "SY_creation_requests" ("completedAt") WHERE "completedAt" IS NOT NULL;
      ALTER TABLE "SY_creation_requests" SET (autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50);
    END IF;
  END $$`);
  // F5 : anti-bloat soft-deletes / mises à jour HOT (fillfactor 85 + autovacuum 2 %) sur les tables métier
  // portant un marquage logique (removed / cancelledAt / cancelledFrom / deletedAt / archived), découvertes via M_columns.
  await client.query(`DO $$
  DECLARE r record;
  BEGIN
    FOR r IN
      SELECT DISTINCT c.table_name
      FROM "M_columns" c
      JOIN "M_tables" t ON t.table_name = c.table_name
      WHERE NOT t.systeme
        AND t.schema_name IS NULL
        AND c.field_key IN ('removed', 'cancelledAt', 'cancelledFrom', 'deletedAt', 'archived')
      ORDER BY c.table_name
    LOOP
      IF to_regclass(format('%I.%I', current_schema(), r.table_name)) IS NOT NULL THEN
        EXECUTE format('ALTER TABLE %I SET (fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)', r.table_name);
      END IF;
    END LOOP;
  END $$`);
  await client.query(`INSERT INTO "M_sql_objects" (nom, sorte, fichier, version, "installeLe")
    SELECT o.nom, o.sorte, o.fichier, $2::text, now() FROM jsonb_to_recordset($1::jsonb) AS o(nom text, sorte text, fichier text)
    ON CONFLICT (sorte, nom) DO NOTHING`,
  [JSON.stringify([...objetsSql(fichiers), ...ext.objets]), version]);
  return fin;
}

/**
 * Statistiques des tables rechargées, pour que PostgreSQL choisisse le bon plan dès l'ouverture du site. Le passage
 * automatique du serveur ignore une table de moins de 50 lignes modifiées : la plupart des nôtres.
 */
async function mesurerLesTables(client) {
  const { rows } = await client.query(`SELECT string_agg(quote_ident(tablename), ', ') AS tables
    FROM pg_tables WHERE schemaname = current_schema()`);
  await client.query(`ANALYZE ${rows[0].tables}`);
}

async function schemaVide(client) {
  const { rows: [r] } = await client.query(`SELECT count(*)::int AS n FROM pg_class
    WHERE relnamespace = quote_ident(current_schema())::regnamespace AND relkind IN ('r', 'v', 'S', 'p', 'm')`);
  return r.n === 0;
}

/**
 * Installe la base désignée par `url` (son schéma courant doit être vide).
 * @param {string} url
 * @param {{ modules?: object[], collections?: string[], recharger?: (client: pg.Client, plan: object[]) => Promise<object> }} [options]
 */
export async function installer(url, { modules, collections, recharger, extensionsSql = [], ancienneUrl = null } = {}) {
  const plan = await planDInstallation({ modules, collections });
  const version = versionInstallation();
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const extModules = [
    ...installes.flatMap((m) => m.M_EXT_sql ?? []),
    ...extensionsSql,
  ];
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  let hostSchema = 'public';
  let result;
  try {
    await client.query('BEGIN');
    if (!(await schemaVide(client))) {
      throw new Error('Installation refusée : la base n’est pas vide. Une base existante se met à jour par « npm run base:mettre-a-jour » (réinstaller puis recharger).');
    }
    hostSchema = (await client.query('SELECT current_schema() AS sch')).rows[0]?.sch || 'public';
    await client.query(M_BASE_TABLES);
    await client.query(scriptDesTables(plan));
    await installerDetails(client, plan);
    const recharge = recharger ? await recharger(client, plan) : null;
    const garantiesNonValidees = await poserGaranties(client, plan);
    await installerCataloguesSocle(client, plan, { modules });
    await installerObjets(client, plan.map((t) => t.table), version, { extensionsSql: extModules, libererVerrous: true });
    await client.query('INSERT INTO "M_store" (key, value) VALUES ($1, $2)', [CLE_VERSION, JSON.stringify(version)]);
    await client.query('COMMIT');
    if (recharge) await mesurerLesTables(client);
    const { rows: [objets] } = await client.query('SELECT count(*)::int AS n FROM "M_sql_objects"');
    result = {
      version, tables: plan.length, colonnes: plan.reduce((n, t) => n + t.champs.size, 0),
      garantiesNonValidees, objets: objets.n, recharge,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
  // Installe le Moteur #2 ("Program" + "Operations") dans sa propre transaction sur installation complète du site.
  if (!modules && !collections) {
    const exploitation = await installerMoteurExploitation(url, { hostSchema, ancienneUrl, version });
    if (exploitation) result.exploitation = exploitation;
  }
  return result;
}
