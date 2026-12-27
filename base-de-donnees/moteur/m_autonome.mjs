// MOTEUR AUTONOME (V3) — Installateur PostgreSQL 100 % autonome du moteur M_.
// ZÉRO import hors du périmètre moteur (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`).
// Permet d'extraire les 3 dossiers moteur dans un dépôt tiers et d'installer, mettre à jour (rechargement
// transactionnel `m_rechargerDepuis`), restaurer après retrait du code (`restaurerCode: true`) ou désinstaller
// (`m_desinstallerAutonome`) sur un schéma PostgreSQL vierge :
//   - tables techniques M_* (`M_TABLES_BASE`) + collections système (`SY_creation_requests`, `REG_*`) ;
//   - collections applicatives déclarées par `modules` via `M_EXT_C_schema` (+ colonnes OM_BASE, index, CHECK, FK) ;
//   - catalogues déclaratifs optionnels (`etats`, `transitions`, `diagnostics`, `listes`, `reglages`, `formules`,
//     `interfaces`, `applications`, `groupesApplications`) ;
//   - noyau SQL `m_noyau.sql` + bus d'extensions `M_EXT_sql` + organes SQL M6→M9 installables (`m_primitives`,
//     `m_temps`, `m_enveloppes`, `m_cycles`, `m_cycles_clotures`, `m_plafonds`) + scripts `sqlScripts` ;
//   - triggers O(1) `M_versions` et, sur option (`verifierTransitionsSql: true`), triggers SQL `M_TRIG_transition_*`.
import pg from 'pg';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildCatalog, SYSTEM_COLLECTIONS } from '../../api/src/moteur/m_stockage/m_schemas.mjs';
import { Registry } from '../../api/src/moteur/m_registre.mjs';
import { q, sectionPrefixOfTable, tableOf } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';
import { lookupExpression } from '../../api/src/moteur/m_stockage/m_payload.mjs';
import { Parameters } from '../../api/src/moteur/m_reglages/m_parametres.mjs';
import { applicationsDeclarees } from '../../api/src/moteur/m_reglages/m_services_apps.mjs';
import { M_COLONNES_TECHNIQUES, M_COLONNES_TECHNIQUES_JOURNAL, M_TABLES_BASE } from './m_tables.mjs';
import { M_EXT_C_contratsEtage0, m_compilerExtensionsSql } from './m_extensions_sql.mjs';
import { installerApplications } from './m_installer_applications.mjs';
import { proceduresDeclarees } from './m_procedures_declarees.mjs';
import { m_compilerSchemaSql } from './m_schema.mjs';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';
export { m_desinstaller, m_desinstallerAutonome } from './m_desinstaller.mjs';
export { m_collecterAutorisationsMigrations, m_rechargerDepuis } from './m_recharger.mjs';

const MOTEUR_DIR = new URL('./', import.meta.url);
const sqlMoteur = (nom) => readFileSync(new URL(`${nom}.sql`, MOTEUR_DIR), 'utf8');
const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";
const RESERVES = new Set(['data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);
const TYPES_REGLAGES_SIMPLES = new Set(['integer', 'number', 'boolean', 'text', 'list']);
const IDENT_SQL = /^[A-Za-z_][A-Za-z0-9_]*$/;

function validerIdentSql(nom, quoi) {
  if (typeof nom !== 'string' || !IDENT_SQL.test(nom)) {
    throw new Error(`${quoi} invalide : « ${nom} » (attendu : identifiant SQL alphanumérique).`);
  }
  return nom;
}

/**
 * Construit une URL PostgreSQL fixant le `search_path` sur le schéma demandé (`options=-c search_path="<schema>"`).
 * Préserve l'hôte, le port, les identifiants et les autres paramètres de l'URL source.
 */
export function m_urlAvecSchema(url, schema) {
  validerIdentSql(schema, 'Schéma PostgreSQL');
  const u = new URL(url);
  u.searchParams.set('options', `-c search_path=${q(schema)}`);
  return u.href;
}

const refSql = (table, schema = null) => (schema ? `${q(schema)}.${q(table)}` : q(table));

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
    FROM ${refSql(r.table_name, r.schema_name)} o WHERE o.${q(r.column_name)} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${refSql(r.target_table, r.target_schema_name)} x
        WHERE (x.user_id, x.id) = (o.user_id, o.${q(r.column_name)}))`).join('\nUNION ALL\n')
    || 'SELECT NULL::text AS user_id, NULL::text AS collection, NULL::text AS champ, NULL::text AS id, NULL::text AS cible WHERE false';
}

function clesEtrangeresDeKind(collection, table, champs, kindDef, kindToCollection, resolveTable = tableOf) {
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
      targetTable: resolveTable(targetCollection),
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
    WHERE relnamespace = quote_ident(current_schema())::regnamespace AND relkind IN ('r', 'v', 'S', 'p', 'm')`);
  return r.n === 0;
}

async function poserGarantiesAutonome(client, entites) {
  const parTable = new Map(entites.map((t) => [t.table, t]));
  for (const t of entites) {
    const refT = refSql(t.table, t.schemaName);
    for (const col of t.obligatoires) {
      await client.query(`ALTER TABLE ${refT} ALTER COLUMN ${q(col)} SET NOT NULL`);
    }
    for (const g of t.dslChecks ?? []) {
      await client.query(`ALTER TABLE ${refT} ADD CONSTRAINT ${q(g.name)} CHECK (${g.condition})`);
    }
    for (const fk of t.foreignKeys ?? []) {
      const cible = parTable.get(fk.targetTable);
      const refCible = refSql(fk.targetTable, cible?.schemaName ?? null);
      await client.query(
        `ALTER TABLE ${refT} ADD CONSTRAINT ${q(fk.name)} FOREIGN KEY (user_id, ${q(fk.column)}) REFERENCES ${refCible} (user_id, id) DEFERRABLE INITIALLY DEFERRED`,
      );
    }
  }
}

async function mesurerLesTables(client, entites = []) {
  const { rows } = await client.query(`SELECT schemaname, tablename FROM pg_tables WHERE schemaname = current_schema()`);
  const refs = new Set(rows.map((r) => refSql(r.tablename, r.schemaname)));
  for (const t of entites) {
    if (t.schemaName) refs.add(refSql(t.table, t.schemaName));
  }
  if (refs.size) await client.query(`ANALYZE ${[...refs].join(', ')}`);
}

/** Installe les catalogues déclaratifs (états, transitions, diagnostics, listes, réglages, formules, interfaces, applications). */
async function installerCataloguesDeclaratifs(client, {
  registre,
  etats = [],
  transitions = [],
  diagnostics = [],
  listes = [],
  reglages = [],
  formules = [],
  interfaces = [],
  applications = undefined,
  groupesApplications = [],
}) {
  if (etats.length) {
    const lignes = etats.map((e, idx) => ({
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
    }));
    await client.query(`INSERT INTO "M_etats" (entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal)
      SELECT e.entite, e."table", e.champ, e.code, e."cleListe", e.libelle, e.groupes, e.ordre, e.initial, e.terminal
      FROM jsonb_to_recordset($1::jsonb)
        AS e(entite text, "table" text, champ text, code text, "cleListe" text, libelle text, groupes text[], ordre integer, initial boolean, terminal boolean)
      ON CONFLICT ("table", champ, code) DO UPDATE SET
        entite = EXCLUDED.entite, "cleListe" = EXCLUDED."cleListe", libelle = EXCLUDED.libelle,
        groupes = EXCLUDED.groupes, ordre = EXCLUDED.ordre, initial = EXCLUDED.initial, terminal = EXCLUDED.terminal`,
    [JSON.stringify(lignes)]);
  }

  if (transitions.length) {
    const lignes = transitions.map((t) => ({
      table: t.table,
      champ: t.champ,
      depuis: t.depuis,
      vers: t.vers,
      condition: t.condition ?? null,
    }));
    await client.query(`INSERT INTO "M_transitions" ("table", champ, depuis, vers, condition)
      SELECT t."table", t.champ, t.depuis, t.vers, t.condition
      FROM jsonb_to_recordset($1::jsonb) AS t("table" text, champ text, depuis text, vers text, condition text)
      ON CONFLICT ("table", champ, depuis, vers) DO UPDATE SET condition = EXCLUDED.condition`,
    [JSON.stringify(lignes)]);
  }

  if (diagnostics.length) {
    const lignes = diagnostics.map((d) => ({
      cle: d.cle,
      domaine: d.domaine,
      famille: d.famille,
      titre: d.titre,
      ou: d.ou,
      priorite: d.priorite,
      ton: d.ton,
      cleTexte: d.cleTexte ?? null,
      cible: d.cible ?? null,
      quand: d.quand,
      formule: d.formule ?? null,
      reglage: d.reglage ?? null,
      source: d.source ?? 'module',
      actif: d.actif !== false,
    }));
    await client.query(`INSERT INTO "M_diagnostics" (cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif)
      SELECT d.cle, d.domaine, d.famille, d.titre, d.ou, d.priorite, d.ton, d."cleTexte", d.cible, d.quand, d.formule, d.reglage, d.source, d.actif
      FROM jsonb_to_recordset($1::jsonb)
        AS d(cle text, domaine text, famille text, titre text, ou text, priorite integer, ton text, "cleTexte" text, cible text, quand text, formule text, reglage text, source text, actif boolean)
      ON CONFLICT (cle) DO UPDATE SET
        domaine = EXCLUDED.domaine, famille = EXCLUDED.famille, titre = EXCLUDED.titre, ou = EXCLUDED.ou,
        priorite = EXCLUDED.priorite, ton = EXCLUDED.ton, "cleTexte" = EXCLUDED."cleTexte", cible = EXCLUDED.cible,
        quand = EXCLUDED.quand, formule = EXCLUDED.formule, reglage = EXCLUDED.reglage, source = EXCLUDED.source, actif = EXCLUDED.actif`,
    [JSON.stringify(lignes)]);
  }

  if (listes.length) {
    const lignes = listes.map((l) => ({
      cle: l.cle,
      famille: l.famille ?? 'Général',
      libelle_liste: l.libelle_liste ?? l.cle,
      ordre_liste: l.ordre_liste ?? 1,
      code: l.code,
      libelle: l.libelle ?? l.code,
      ordre: l.ordre ?? 1,
      table_etat: l.table_etat ?? null,
      champ_etat: l.champ_etat ?? null,
      application: l.application ?? null,
    }));
    await client.query(`INSERT INTO "M_listes" (cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat, application)
      SELECT l.cle, l.famille, l.libelle_liste, l.ordre_liste, l.code, l.libelle, l.ordre, l.table_etat, l.champ_etat, l.application
      FROM jsonb_to_recordset($1::jsonb)
        AS l(cle text, famille text, libelle_liste text, ordre_liste integer, code text, libelle text, ordre integer, table_etat text, champ_etat text, application text)
      ON CONFLICT (cle, code) DO UPDATE SET
        famille = EXCLUDED.famille, libelle_liste = EXCLUDED.libelle_liste, ordre_liste = EXCLUDED.ordre_liste,
        libelle = EXCLUDED.libelle, ordre = EXCLUDED.ordre, table_etat = EXCLUDED.table_etat,
        champ_etat = EXCLUDED.champ_etat, application = EXCLUDED.application`,
    [JSON.stringify(lignes)]);
  }

  // Réglages : fusionne les paramètres simples déclarés sur les modules avec `reglages` explicites (ceux-ci priment).
  const parameters = new Parameters({ registry: registre });
  for (const p of registre.collect('parameters')) parameters.register(p);
  const mapReglages = new Map();
  for (const d of parameters.defs.values()) {
    if (!TYPES_REGLAGES_SIMPLES.has(d.type)) continue;
    mapReglages.set(d.key, { cle: d.key, type: d.type, portee: d.scope ?? 'global', origine: d.default ?? null });
  }
  for (const r of reglages) {
    mapReglages.set(r.cle, { cle: r.cle, type: r.type, portee: r.portee ?? 'global', origine: r.origine ?? null });
  }
  if (mapReglages.size) {
    await client.query(`INSERT INTO "M_reglages" (cle, type, portee, origine)
      SELECT r.cle, r.type, r.portee, r.origine
      FROM jsonb_to_recordset($1::jsonb) AS r(cle text, type text, portee text, origine jsonb)
      ON CONFLICT (cle) DO UPDATE SET type = EXCLUDED.type, portee = EXCLUDED.portee, origine = EXCLUDED.origine`,
    [JSON.stringify([...mapReglages.values()])]);
  }

  if (formules.length) {
    await client.query(`INSERT INTO "M_formules" (cle, formule, "sql", origine, sorte, decimales, entrees)
      SELECT f.cle, f.formule, f."sql", coalesce(f.origine, true), f.sorte, f.decimales, f.entrees
      FROM jsonb_to_recordset($1::jsonb)
        AS f(cle text, formule text, "sql" text, origine boolean, sorte text, decimales integer, entrees text[])
      ON CONFLICT (cle, formule) DO UPDATE SET "sql" = excluded."sql", origine = excluded.origine`,
    [JSON.stringify(formules)]);
  }

  if (interfaces.length) {
    const lignes = interfaces.map((i, idx) => ({
      id: i.id,
      code: i.code,
      libelle: i.libelle,
      role: i.role ?? (idx === 0 ? 'standard' : 'specifique'),
      basePath: i.basePath,
      description: i.description ?? '',
      actif: Boolean(i.actif),
      parametres: i.parametres ?? {},
    }));
    // Sur une base neuve, applique `actif` et `parametres` déclarés ; en rechargement ou restauration, préserve ce qui est déjà en base.
    await client.query(`INSERT INTO "M_interfaces" (id, code, libelle, role, "basePath", description, actif, parametres)
      SELECT x.id, x.code, x.libelle, x.role, x."basePath", x.description, x.actif, x.parametres
      FROM jsonb_to_recordset($1::jsonb)
        AS x(id integer, code text, libelle text, role text, "basePath" text, description text, actif boolean, parametres jsonb)
      ON CONFLICT (id) DO UPDATE SET
        code = EXCLUDED.code, libelle = EXCLUDED.libelle, role = EXCLUDED.role,
        "basePath" = EXCLUDED."basePath", description = EXCLUDED.description`,
    [JSON.stringify(lignes)]);
  }

  // Applications N3 (`M_app_signatures` + `M_app_module_params`) : explicite, sinon dérivée des modules signés (sauf `applications: false`).
  if (applications !== false) {
    const apps = Array.isArray(applications)
      ? applications.map((a) => ({ niveau: 3, parametres: [], ...a }))
      : applicationsDeclarees(registre, parameters);
    if (apps.length) await installerApplications(client, apps);
  }

  if (groupesApplications.length) {
    const groupes = groupesApplications.map((g) => ({
      id: g.id,
      libelle: g.libelle,
      description: g.description ?? '',
      actif: g.actif !== false,
    }));
    await client.query(`INSERT INTO "M_app_groups" (id, libelle, description, actif)
      SELECT g.id, g.libelle, g.description, g.actif
      FROM jsonb_to_recordset($1::jsonb) AS g(id text, libelle text, description text, actif boolean)
      ON CONFLICT (id) DO UPDATE SET libelle = EXCLUDED.libelle, description = EXCLUDED.description`,
    [JSON.stringify(groupes)]);
    const membres = groupesApplications.flatMap((g) => (g.membres ?? []).map((appId) => ({ groupId: g.id, appId })));
    if (membres.length) {
      await client.query(`INSERT INTO "M_app_group_members" ("groupId", "appId")
        SELECT m."groupId", m."appId"
        FROM jsonb_to_recordset($1::jsonb) AS m("groupId" text, "appId" text)
        ON CONFLICT ("groupId", "appId") DO NOTHING`,
      [JSON.stringify(membres)]);
    }
  }
}

/**
 * Installe le moteur M_ à nu sur un schéma PostgreSQL vide (ou réinstalle son code après un retrait `data: false`
 * lorsque `restaurerCode: true`), sans aucune dépendance au dépôt RJS Forecast.
 *
 * @param {string} url URL PostgreSQL pointant sur le schéma cible (`search_path=...`)
 * @param {{
 *   modules?: any[],
 *   sqlScripts?: string[],
 *   lectures?: Array<{ nom: string, procedure?: string | null, parametres: string, texte: string }>,
 *   formules?: Array<{ cle: string, formule: string, sql: string, origine?: boolean, sorte: string, decimales?: number | null, entrees: string[] }>,
 *   etats?: Array<{ entite: string, table: string, champ: string, code: string, cleListe?: string, libelle?: string, groupes?: string[], ordre?: number, initial?: boolean, terminal?: boolean }>,
 *   transitions?: Array<{ table: string, champ: string, depuis: string, vers: string, condition?: string | null }>,
 *   diagnostics?: Array<Record<string, any>>,
 *   listes?: Array<Record<string, any>>,
 *   reglages?: Array<{ cle: string, type: string, portee?: string, origine?: any }>,
 *   interfaces?: Array<{ id: number, code: string, libelle: string, role?: 'standard' | 'specifique', basePath: string, description?: string, actif?: boolean, parametres?: Record<string, any> }>,
 *   applications?: false | Array<{ signature: string, appId: string, libelle: string, niveau?: number, parametres?: Array<{ moduleId: string, paramKey: string, value: unknown }> }>,
 *   groupesApplications?: Array<{ id: string, libelle: string, description?: string, actif?: boolean, membres?: string[] }>,
 *   extensionsSql?: Array<{ bus?: string, nom?: string, sql: string, tablesRequises?: string[], fichier?: string }>,
 *   schema?: string | null,
 *   schemasCollections?: Record<string, string>,
 *   recharger?: null | ((client: pg.Client, plan: Array<Record<string, any>>) => Promise<Record<string, any>>),
 *   restaurerCode?: boolean,
 *   verifierTransitionsSql?: boolean,
 *   version?: string,
 * }} [options]
 */
export async function m_installerAutonome(url, {
  modules = [],
  sqlScripts = [],
  lectures = [],
  formules = [],
  etats = [],
  transitions = [],
  diagnostics = [],
  listes = [],
  reglages = [],
  interfaces = [],
  applications = undefined,
  groupesApplications = [],
  extensionsSql = [],
  schema = null,
  schemasCollections = {},
  recharger = null,
  restaurerCode = false,
  verifierTransitionsSql = false,
  version = versionInstallation(),
} = {}) {
  if (schema !== null && schema !== undefined) validerIdentSql(schema, 'Schéma moteur');
  for (const [col, sch] of Object.entries(schemasCollections ?? {})) {
    if (sch) validerIdentSql(sch, `Schéma de la collection ${col}`);
  }
  const registre = new Registry();
  const schemasModules = new Map();
  const tablesModules = new Map();
  const moduleSchemaOf = new Map();
  const kindDe = new Map();
  const kindDefDe = new Map();
  const kindToCollection = new Map();
  for (const m of modules) {
    registre.register(m);
    const modSch = m.schema ? validerIdentSql(m.schema, `Schéma du module ${m.id}`) : null;
    for (const [colName, schemaDsl] of Object.entries(m.M_EXT_C_schema ?? {})) {
      schemasModules.set(colName, schemaDsl);
      if (schemaDsl?.table) tablesModules.set(colName, validerIdentSql(schemaDsl.table, `Table de la collection ${colName}`));
      if (schemaDsl?.schema) moduleSchemaOf.set(colName, validerIdentSql(schemaDsl.schema, `Schéma de la collection ${colName}`));
      else if (modSch) moduleSchemaOf.set(colName, modSch);
    }
    if (modSch) {
      for (const def of Object.values(m.kinds ?? {})) {
        if (def?.collection && !moduleSchemaOf.has(def.collection)) moduleSchemaOf.set(def.collection, modSch);
      }
      for (const colName of m.collections ?? []) {
        if (!moduleSchemaOf.has(colName)) moduleSchemaOf.set(colName, modSch);
      }
    }
  }
  const resolveTable = (collection) => tablesModules.get(collection) ?? tableOf(collection);
  for (const [k, def] of registre.kinds) {
    kindToCollection.set(k, def.collection);
    if (!kindDe.has(def.collection)) { kindDe.set(def.collection, k); kindDefDe.set(def.collection, def); }
  }
  const catalogue = buildCatalog(registre);
  const plan = [...new Set([...SYSTEM_COLLECTIONS, ...catalogue.collections])].map((collection) => {
    const table = resolveTable(collection);
    const kind = kindDe.get(collection) ?? null;
    const kindDef = kindDefDe.get(collection) ?? null;
    const isSys = SYSTEM_COLLECTIONS.includes(collection);
    const declarees = new Map(Object.entries(isSys ? (M_COLONNES_SYSTEME[collection] ?? {}) : M_OM_BASE));
    const dsl = schemasModules.get(collection) ? m_compilerSchemaSql(table, schemasModules.get(collection), { tableOf: resolveTable }) : null;
    if (dsl) for (const [champ, type] of dsl.colonnes) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = dsl?.index ?? [];
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(declarees, M_COLONNES_TECHNIQUES, { kind, entite: true });
    const rawSchema = isSys ? null : (schemasCollections?.[collection] ?? dsl?.schema ?? moduleSchemaOf.get(collection) ?? null);
    return {
      collection,
      table,
      schemaName: rawSchema,
      kind,
      espace: catalogue.spaceOf(collection),
      systeme: M_PURE_SYSTEM_COLLECTIONS.has(collection) || Boolean(dsl?.systeme),
      champs,
      index,
      dslChecks: dsl?.checks ?? [],
      businessIndexes: dsl?.businessIndexes ?? [],
      foreignKeys: [
        ...clesEtrangeresDeKind(collection, table, champs, kindDef, kindToCollection, resolveTable),
        ...(dsl?.foreignKeys ?? []),
      ],
    };
  });
  const entites = decrireEntitesAutonome(plan);
  const extModules = [...modules.flatMap((m) => m.M_EXT_sql ?? []), ...extensionsSql];

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  let recharge = null;
  try {
    await client.query('BEGIN');
    if (schema) {
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${q(schema)}`);
      await client.query(`SET LOCAL search_path TO ${q(schema)}`);
    }
    const engineSchema = (await client.query('SELECT current_schema() AS s')).rows[0]?.s || 'public';
    // Normalise : une table qui réside dans le schéma principal du moteur porte `schemaName = null` dans `M_tables`.
    for (const t of entites) {
      if (t.schemaName === engineSchema) t.schemaName = null;
    }
    const schemasSecondaires = [...new Set(entites.map((t) => t.schemaName).filter(Boolean))];

    const vide = await schemaVide(client);
    if (!vide && !restaurerCode) {
      throw new Error('Installation autonome refusée : le schéma cible n’est pas vide.');
    }

    if (vide) {
      for (const sch of schemasSecondaires) {
        await client.query(`CREATE SCHEMA IF NOT EXISTS ${q(sch)}`);
      }
      for (const t of entites) {
        if (!t.schemaName) continue;
        const { rows: [dej] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS oui', [refSql(t.table, t.schemaName)]);
        if (dej.oui) {
          throw new Error(`Installation autonome refusée : la table secondaire ${refSql(t.table, t.schemaName)} existe déjà.`);
        }
      }
      await client.query(M_TABLES_BASE);
      const lignes = [];
      const catCols = [];
      for (const t of entites) {
        const refT = refSql(t.table, t.schemaName);
        const physiques = [...t.champs.values()].filter((c) => c.stockage === 'colonne');
        const colonnes = physiques.map(({ col, type }) => `, ${q(col)} ${type}`).join('');
        lignes.push(`CREATE TABLE ${refT} (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial${colonnes});`);
        lignes.push(`CREATE INDEX ${q(`${t.table}_user`)} ON ${refT} (user_id, ord);`);
        if (t.uniqueTenant) lignes.push(`ALTER TABLE ${refT} ADD CONSTRAINT ${q(`u_${t.table}_user_id`)} UNIQUE (user_id, id);`);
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
      if (recharger) recharge = await recharger(client, entites);
      await poserGarantiesAutonome(client, entites);
    } else {
      // Restauration du code/catalogues sur données conservées après `m_desinstallerAutonome({ data: false })`.
      const tablesBaseIdempotentes = M_TABLES_BASE
        .replaceAll('CREATE TABLE "', 'CREATE TABLE IF NOT EXISTS "')
        .replaceAll('CREATE INDEX "', 'CREATE INDEX IF NOT EXISTS "')
        .replaceAll('CREATE UNIQUE INDEX "', 'CREATE UNIQUE INDEX IF NOT EXISTS "');
      await client.query(tablesBaseIdempotentes);
    }

    await installerCataloguesDeclaratifs(client, {
      registre, etats, transitions, diagnostics, listes, reglages, formules, interfaces, applications, groupesApplications,
    });

    const { rows: relations } = await client.query(`SELECT t.collection, r.table_name, t.schema_name, r.field_key, r.column_name, r.target_table, tt.schema_name AS target_schema_name
      FROM "M_relations" r
      JOIN "M_tables" t ON t.table_name = r.table_name
      JOIN "M_tables" tt ON tt.table_name = r.target_table
      ORDER BY r.nom`);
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
    if (verifierTransitionsSql) {
      await client.query('CALL "M_PROC_attacher_triggers_transitions"()');
    }
    if (lectures.length) {
      await client.query(`INSERT INTO "M_lectures" (nom, procedure, parametres, texte, version, "installeLe")
        SELECT l.nom, l.procedure, l.parametres, l.texte, $2::text, now()
        FROM jsonb_to_recordset($1::jsonb) AS l(nom text, procedure text, parametres text, texte text)
        ON CONFLICT (nom) DO UPDATE SET texte = EXCLUDED.texte`,
      [JSON.stringify(lectures), version]);
    }
    const objetsScripts = [];
    for (const s of sqlScripts) {
      const propre = sansCommentaires(s);
      for (const [, nom] of propre.matchAll(/M_PROC_synchroniser_filtre_etat"\(\s*'(\w+)'/g)) {
        objetsScripts.push({ nom, sorte: 'fonction', fichier: 'autonome.sql' });
      }
      for (const [, sorte, nom] of propre.matchAll(/CREATE (?:OR REPLACE |)(VIEW|FUNCTION|PROCEDURE) "(\w+)"/g)) {
        const sMap = { VIEW: 'vue', FUNCTION: 'fonction', PROCEDURE: 'procedure' };
        objetsScripts.push({ nom, sorte: sMap[sorte], fichier: 'autonome.sql' });
      }
    }
    if (objetsScripts.length) {
      await client.query(`INSERT INTO "M_objets_sql" (nom, sorte, fichier, version, "installeLe")
        SELECT o.nom, o.sorte, o.fichier, $2::text, now()
        FROM jsonb_to_recordset($1::jsonb) AS o(nom text, sorte text, fichier text)
        ON CONFLICT (sorte, nom) DO NOTHING`,
      [JSON.stringify(objetsScripts), version]);
    }
    await client.query(
      `INSERT INTO "M_store" (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [CLE_VERSION, JSON.stringify(version)],
    );
    await client.query('COMMIT');
    if (recharge) await mesurerLesTables(client, entites);
    return {
      version,
      schema: engineSchema,
      ...(schemasSecondaires.length ? { schemasSecondaires } : {}),
      tables: entites.length,
      organesSql: organesActifs,
      ...(recharge ? { recharge } : {}),
      ...(restaurerCode && !vide ? { restaure: true } : {}),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}
