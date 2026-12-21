// CODE D'INSTALLATION DU MOTEUR — installe une base NEUVE (schéma vide) en une seule transaction, tout ou rien :
//   1. les tables techniques M_* sur current_schema() (moteur/m_tables.mjs) ;
//   2. une table par collection du site + catalogues M_tables, M_entites, M_relations, M_colonnes, M_etats,
//      M_transitions, M_diagnostics ;
//   3. les tables de détail normalisées (schema/details.mjs) ;
//   4. (mise à jour seulement) le rechargement fidèle des données d'une ancienne base (moteur/m_recharger.mjs) ;
//   5. les garanties CHECK et clés étrangères multi-tenant ;
//   6. les catalogues applicatifs (M_listes, M_reglages, M_formules) ;
//   7. le noyau SQL moteur (moteur/m_noyau.sql) + les scripts métier installables + triggers M_versions O(1) ;
//   8. la version d'installation (moteur/m_version.mjs) dans M_store.
import { decrireEntites, controlesRelations, imposerPresence } from '../schema/entites.mjs';
import { DETAILS_PAR_PARENT, installerDetails } from '../schema/details.mjs';
import pg from 'pg';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildCatalog, SYSTEM_COLLECTIONS } from '../../api/src/moteur/m_stockage/m_schemas.mjs';
import { Registry } from '../../api/src/moteur/m_registre.mjs';
import { q, sectionPrefixOfTable, tableOf } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';
import { lookupExpression } from '../../api/src/moteur/m_stockage/m_payload.mjs';
import {
  COLONNES_DU_JOURNAL, OM_BASE, declaredBusinessIndexesOf, declaredChecksOf, declaredColumnsOf, declaredForeignKeysOf,
  declaredIndexesOf, isSystemOnlyCollection, typeMetier, utiliserApplications,
} from '../schema/declarations.mjs';
import { M_COLONNES_TECHNIQUES, M_COLONNES_TECHNIQUES_JOURNAL, M_TABLES_BASE } from './m_tables.mjs';
import { M_EXT_C_contratsEtage0, m_compilerExtensionsSql } from './m_extensions_sql.mjs';
import { m_compilerSchemaSql } from './m_schema.mjs';
import { CLE_VERSION, versionInstallation } from './m_version.mjs';
import { lignesParamEtats, lignesParamTransitions } from '../../shared/produit/etats.mjs';
import { lignesParamDiagnostics } from '../../shared/produit/diagnostics.mjs';
import { lignesParamListes } from '../../shared/produit/listes.mjs';
import { TYPES_DE_PARAMETRE } from '../../api/src/moteur/m_services/m_applications.mjs';

const COMMENTAIRE = 'RJS Forecast payload: ';
const RESERVES = new Set(['data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);
const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";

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

export async function planDInstallation({ modules, collections } = {}) {
  let liste = collections;
  let espaceDe = () => null;
  const desModules = new Map();
  const schemasModules = new Map();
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
    }
  }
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
    const table = tableOf(collection);
    const kind = kindDe.get(collection) ?? null;
    const kindDef = kindDefDe.get(collection) ?? null;
    const requiredReferences = kindDef
      ? new Set(Object.entries(kindDef.references ?? {}).filter(([, ref]) => ref?.required).map(([f]) => f))
      : null;
    const declarees = declaredColumnsOf(collection);
    const dsl = schemasModules.get(collection)
      ? m_compilerSchemaSql(table, schemasModules.get(collection), { tableOf })
      : null;
    if (dsl) {
      for (const [champ, type] of dsl.colonnes) if (!declarees.has(champ)) declarees.set(champ, type);
    }
    for (const [champ, type] of Object.entries(desModules.get(collection) ?? {})) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = [...declaredIndexesOf(collection), ...(dsl?.index ?? [])];
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(table, declarees, M_COLONNES_TECHNIQUES, { kind, entite: true });
    return {
      collection, table, kind, espace: espaceDe(collection), systeme: isSystemOnlyCollection(collection) || Boolean(dsl?.systeme),
      champs, index, requiredReferences,
      dslChecks: dsl?.checks ?? [],
      businessIndexes: [...declaredBusinessIndexesOf(collection), ...(dsl?.businessIndexes ?? [])],
      foreignKeys: [
        ...declaredForeignKeysOf(collection, table, champs, kindDef, kindToCollection),
        ...(dsl?.foreignKeys ?? []),
      ],
    };
  });
  return decrireEntites(plan);
}

export function scriptDesTables(plan) {
  const lignes = [];
  const catalogue = [];
  for (const t of plan) {
    const physiques = [...t.champs.values()].filter((c) => c.stockage === 'colonne');
    const colonnes = physiques.map(({ col, type }) => `, ${q(col)} ${type}`).join('');
    lignes.push(`CREATE TABLE ${q(t.table)} (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial${colonnes});`);
    lignes.push(`CREATE INDEX ${q(t.table + '_user')} ON ${q(t.table)} (user_id, ord);`);
    if (t.uniqueTenant) {
      lignes.push(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(`u_${t.table}_user_id`)} UNIQUE (user_id, id);`);
    }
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
    for (const [champ, { col, type, stockage }] of t.champs) catalogue.push([t.table, champ, col, type, stockage]);
  }
  for (const t of plan) {
    const requis = t.obligatoires.map(litteral).join(', ');
    lignes.push(`INSERT INTO "M_entites" (table_name, obligatoires, parent) VALUES (${litteral(t.table)}, ARRAY[${requis}]::text[], ${t.uniqueTenant});`);
  }
  for (const t of plan) for (const fk of t.foreignKeys) {
    const valeurs = [fk.name, t.table, fk.field, fk.column, fk.targetTable].map(litteral).join(', ');
    lignes.push(`INSERT INTO "M_relations" (nom, table_name, field_key, column_name, target_table) VALUES (${valeurs});`);
  }
  const journal = colonnesDe('M_journal', new Map(Object.entries(COLONNES_DU_JOURNAL)), M_COLONNES_TECHNIQUES_JOURNAL, { entite: false });
  for (const [champ, { col, type }] of journal) {
    lignes.push(`ALTER TABLE "M_journal" ADD COLUMN ${q(col)} ${type};`);
    catalogue.push(['M_journal', champ, col, type, 'colonne']);
  }
  for (const [table, champ, col, , stockage] of catalogue) {
    if (stockage === 'colonne') lignes.push(`COMMENT ON COLUMN ${q(table)}.${q(col)} IS ${litteral(COMMENTAIRE + champ)};`);
  }
  if (catalogue.length) {
    lignes.push(`INSERT INTO "M_colonnes" (table_name, field_key, column_name, column_type, stockage) VALUES\n${catalogue
      .map((c) => `(${c.map(litteral).join(', ')})`).join(',\n')};`);
  }
  const etats = lignesParamEtats();
  if (etats.length) {
    const tableauSql = (xs) => (xs.length ? `ARRAY[${xs.map(litteral).join(', ')}]::text[]` : `'{}'::text[]`);
    lignes.push(`INSERT INTO "M_etats" (entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal) VALUES\n${etats
      .map((e) => `(${litteral(e.entite)}, ${litteral(e.table)}, ${litteral(e.champ)}, ${litteral(e.code)}, ${litteral(e.cleListe)}, ${litteral(e.libelle)}, ${tableauSql(e.groupes)}, ${e.ordre}, ${e.initial}, ${e.terminal})`)
      .join(',\n')};`);
  }
  const transitions = lignesParamTransitions();
  if (transitions.length) {
    lignes.push(`INSERT INTO "M_transitions" ("table", champ, depuis, vers, condition) VALUES\n${transitions
      .map((t) => `(${litteral(t.table)}, ${litteral(t.champ)}, ${litteral(t.depuis)}, ${litteral(t.vers)}, ${t.condition ? litteral(t.condition) : 'NULL'})`)
      .join(',\n')};`);
  }
  const diagnostics = lignesParamDiagnostics();
  if (diagnostics.length) {
    lignes.push(`INSERT INTO "M_diagnostics" (cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif) VALUES\n${diagnostics
      .map((d) => `(${litteral(d.cle)}, ${litteral(d.domaine)}, ${litteral(d.famille)}, ${litteral(d.titre)}, ${litteral(d.ou)}, ${d.priorite}, ${litteral(d.ton)}, ${d.cleTexte ? litteral(d.cleTexte) : 'NULL'}, ${d.cible ? litteral(d.cible) : 'NULL'}, ${litteral(d.quand)}, ${d.formule ? litteral(d.formule) : 'NULL'}, ${d.reglage ? litteral(d.reglage) : 'NULL'}, ${litteral(d.source)}, ${d.actif})`)
      .join(',\n')};`);
  }
  return lignes.join('\n');
}

export async function poserGaranties(client, plan) {
  let nonValidees = 0;
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  for (const t of plan) {
    for (const col of t.obligatoires) nonValidees += await imposerPresence(client, t, col);
    for (const g of [...declaredChecksOf(t.collection, t.table, t.champs), ...(t.dslChecks ?? [])]) {
      await client.query(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(g.name)} CHECK (${g.condition}) NOT VALID`);
      await client.query('SAVEPOINT garantie');
      try {
        await client.query(`ALTER TABLE ${q(t.table)} VALIDATE CONSTRAINT ${q(g.name)}`);
        await client.query('RELEASE SAVEPOINT garantie');
      } catch (err) {
        if (err.code !== '23514') throw err;
        await client.query('ROLLBACK TO SAVEPOINT garantie');
        nonValidees += 1;
      }
    }
    for (const fk of t.foreignKeys ?? []) {
      if (!tablesDuPlan.has(fk.targetTable)) continue;
      await client.query(
        `ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(fk.name)} FOREIGN KEY (user_id, ${q(fk.column)}) REFERENCES ${q(fk.targetTable)} (user_id, id) DEFERRABLE INITIALLY DEFERRED NOT VALID`,
      );
      await client.query('SAVEPOINT garantie');
      try {
        await client.query(`ALTER TABLE ${q(t.table)} VALIDATE CONSTRAINT ${q(fk.name)}`);
        await client.query('RELEASE SAVEPOINT garantie');
      } catch (err) {
        if (err.code !== '23503') throw err;
        await client.query('ROLLBACK TO SAVEPOINT garantie');
        nonValidees += 1;
      }
    }
  }
  return nonValidees;
}

// ——— Objets SQL ———
const MOTEUR_DIR = new URL('./', import.meta.url);
const OBJETS = new URL('../objets/', import.meta.url);
const sqlMoteur = (nom) => readFileSync(new URL(nom + '.sql', MOTEUR_DIR), 'utf8');
const sql = (nom) => (nom.startsWith('m_') ? sqlMoteur(nom) : readFileSync(new URL(nom + '.sql', OBJETS), 'utf8'));

export const M_FICHIERS_NOYAU = ['m_noyau'];
/** Fichiers SQL des organes moteur M6→M9 (installés si leurs tables requises sont présentes, après les bus M_EXT_0_*). */
export const M_FICHIERS_ORGANES = ['m_primitives', 'm_temps', 'm_enveloppes', 'm_cycles_clotures', 'm_plafonds'];
export const FICHIERS = [
  '00-filtres', '00-regles', '01-relations', '02-calculs', '06-echeances', '07-cycles',
  '10-financement-fn', '11-budget', '12-bilans', '13-cloture', '14-projet-de-vie',
  '15-projets-finances', '16-postes', '17-perspectives', '18-reglements-cycles',
];
const EXTENSION = '04-application-projets';

/** Lectures nommées directes (SELECT) de 03-lectures.sql (les lectures de procédures s'enregistrent via M_PROC_declarer_procedure). */
export function lecturesSql() {
  const parties = sql('03-lectures').split(/^-- lecture (\w+)\s*$/m).slice(1);
  const lectures = [];
  for (let i = 0; i < parties.length; i += 2) {
    const texte = parties[i + 1].trim();
    lectures.push({
      nom: parties[i],
      procedure: texte.match(/^CALL\s+"?(\w+)"?/im)?.[1] ?? null,
      parametres: /\$3\b/.test(texte) ? 'profil text, jour date, mode text' : /\$2\b/.test(texte) ? 'profil text, jour date' : 'profil text',
      texte,
    });
  }
  return lectures;
}

/** Filtres d'état compilés depuis M_etats. */
export function filtresEtat(fichier) {
  const appels = /CALL "M_PROC_synchroniser_filtre_etat"\(\s*'(\w+)',\s*'\w+',\s*'(\w+)',\s*'(\w+)',\s*'(\w+)'\s*\)/g;
  return [...sql(fichier).matchAll(appels)].map(([, nom, table, champ, groupe]) => ({ nom, table, champ, groupe }));
}

/** Objets SQL déclarés dans une liste de fichiers (y compris macros M_PROC_*). */
export function objetsSql(fichiers = [...M_FICHIERS_NOYAU, ...M_FICHIERS_ORGANES, ...FICHIERS, EXTENSION]) {
  const sortes = { VIEW: 'vue', FUNCTION: 'fonction', PROCEDURE: 'procedure', TRIGGER: 'trigger', TABLE: 'table', INDEX: 'index' };
  const objets = [];
  for (const fichier of fichiers) {
    const contenu = sql(fichier);
    for (const { nom } of filtresEtat(fichier)) objets.push({ nom, sorte: 'fonction', fichier: `${fichier}.sql` });
    for (const [, nom] of contenu.matchAll(/CALL "M_PROC_declarer_traitement"\(\s*'(\w+)'/g)) {
      objets.push({ nom, sorte: 'fonction', fichier: `${fichier}.sql` });
    }
    for (const [, sec, tr] of contenu.matchAll(/CALL "M_PROC_declarer_procedure"\(\s*'([A-Z]+)'\s*,\s*'(\w+)'/g)) {
      objets.push({ nom: `${sec}_res_${tr}`, sorte: 'table', fichier: `${fichier}.sql` });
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
  for (const [, nom] of propre.matchAll(/M_PROC_synchroniser_filtre_etat"\(\s*'(\w+)'/g)) {
    crees.add(nom);
  }
  for (const [, nom] of propre.matchAll(/M_PROC_declarer_traitement"\(\s*'(\w+)'/g)) {
    crees.add(nom);
  }
  for (const [, sec, tr] of propre.matchAll(/M_PROC_declarer_procedure"\(\s*'([A-Z]+)'\s*,\s*'(\w+)'/g)) {
    crees.add(`${sec}_res_${tr}`);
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
  for (const [, sec, tr] of propre.matchAll(/M_PROC_declarer_procedure"\(\s*'([A-Z]+)'\s*,\s*'(\w+)'/g)) {
    requis.add(`FUNC_${sec}_${tr}`);
  }
  for (const nom of propres) requis.delete(nom);
  return requis;
}

/** Installation modulaire fichier par fichier : chaque script SQL ne s'installe que si toutes ses dépendances existent. */
export function fichiersInstallables(tables) {
  const disponibles = new Set([
    ...tables,
    ...Array.from(M_TABLES_BASE.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]),
    ...Object.keys(M_EXT_C_contratsEtage0),
    'M_FUNC_version_code',
  ]);
  const retenus = [];
  for (const fichier of M_FICHIERS_NOYAU) {
    const script = sql(fichier);
    retenus.push(fichier);
    for (const nom of objetsCreesPar(script)) disponibles.add(nom);
  }
  for (const fichier of [...M_FICHIERS_ORGANES, ...FICHIERS, EXTENSION]) {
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

async function installerCataloguesSocle(client, plan, { modules } = {}) {
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const [{ Parameters }, { MetricEngine }, { calculsDeclares }, { requetesDesFormulesDOrigine }, { createRuntimeContext, runIsolated }] = await Promise.all([
    import('../../api/src/moteur/m_reglages/m_parametres.mjs'),
    import('../../api/src/moteur/m_reglages/m_metriques.mjs'),
    import('../../api/src/produit/calculs/index.mjs'),
    import('../../api/src/moteur/m_reglages/m_calculs.mjs'),
    import('../../api/src/moteur/m_contexte.mjs'),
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
    await client.query(`INSERT INTO "M_listes" (cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat, application)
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
    await client.query(`INSERT INTO "M_reglages" (cle, type, portee, origine)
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
}

/** Installe le noyau SQL M_ (current_schema(), zéro verrou global), les objets installables, les triggers O(1) et M_lectures. */
export async function installerObjets(client, tables, version, { extensionsSql = [] } = {}) {
  const { fichiers, disponibles } = fichiersInstallables(tables);
  if (!fichiers.length) return;
  const { rows: relations } = await client.query(`SELECT t.collection, r.table_name, r.field_key, r.column_name, r.target_table
    FROM "M_relations" r JOIN "M_tables" t USING (table_name) ORDER BY r.nom`);
  const ext = m_compilerExtensionsSql(extensionsSql, disponibles);
  for (const o of ext.objets) disponibles.add(o.nom);
  const noyauSql = fichiers.filter((f) => M_FICHIERS_NOYAU.includes(f)).map(sql).join('\n');
  const organesSql = fichiers.filter((f) => M_FICHIERS_ORGANES.includes(f)).map(sql).join('\n');
  const metierSql = fichiers.filter((f) => !M_FICHIERS_NOYAU.includes(f) && !M_FICHIERS_ORGANES.includes(f)).map(sql).join('\n');
  await client.query(`
CREATE OR REPLACE FUNCTION "M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${litteral(version)}::text $$;
${noyauSql.replace('/* liens du catalogue */', () => controlesRelations(relations, litteral))}
${ext.sql}
${organesSql}
${metierSql}`);
  await client.query('CALL "M_PROC_attacher_triggers_versions"()');
  // Autovacuum plus fréquent sur M_empreintes et M_versions (tables à fort renouvellement).
  await client.query('ALTER TABLE "M_empreintes" SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)');
  await client.query('ALTER TABLE "M_versions" SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)');
  await client.query(`INSERT INTO "M_objets_sql" (nom, sorte, fichier, version, "installeLe")
    SELECT o.nom, o.sorte, o.fichier, $2::text, now() FROM jsonb_to_recordset($1::jsonb) AS o(nom text, sorte text, fichier text)
    ON CONFLICT (sorte, nom) DO NOTHING`,
  [JSON.stringify([...objetsSql(fichiers), ...ext.objets]), version]);
  const lectures = lecturesSql().filter((l) => [...objetsRequisPar(l.texte)].every((nom) => disponibles.has(nom)));
  if (lectures.length) {
    await client.query(`INSERT INTO "M_lectures" (nom, procedure, parametres, texte, version, "installeLe")
      SELECT l.nom, l.procedure, l.parametres, l.texte, $2::text, now()
      FROM jsonb_to_recordset($1::jsonb) AS l(nom text, procedure text, parametres text, texte text)
      ON CONFLICT (nom) DO UPDATE SET procedure = EXCLUDED.procedure, parametres = EXCLUDED.parametres,
        texte = EXCLUDED.texte, version = EXCLUDED.version, "installeLe" = EXCLUDED."installeLe"`,
    [JSON.stringify(lectures), version]);
  }
}

async function schemaVide(client) {
  const { rows: [r] } = await client.query(`SELECT count(*)::int AS n FROM pg_class
    WHERE relnamespace = current_schema()::regnamespace AND relkind IN ('r', 'v', 'S', 'p', 'm')`);
  return r.n === 0;
}

/**
 * Installe la base désignée par `url` (son schéma courant doit être vide).
 * @param {string} url
 * @param {{ modules?: object[], collections?: string[], recharger?: (client: pg.Client, plan: object[]) => Promise<object> }} [options]
 */
export async function installer(url, { modules, collections, recharger, extensionsSql = [] } = {}) {
  const plan = await planDInstallation({ modules, collections });
  const version = versionInstallation();
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const extModules = [
    ...installes.flatMap((m) => m.M_EXT_sql ?? []),
    ...extensionsSql,
  ];
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (!(await schemaVide(client))) {
      throw new Error('Installation refusée : la base n’est pas vide. Une base existante se met à jour par « npm run base:mettre-a-jour » (réinstaller puis recharger).');
    }
    await client.query(M_TABLES_BASE);
    await client.query(scriptDesTables(plan));
    await installerDetails(client, plan);
    const recharge = recharger ? await recharger(client, plan) : null;
    const garantiesNonValidees = await poserGaranties(client, plan);
    await installerCataloguesSocle(client, plan, { modules });
    await installerObjets(client, plan.map((t) => t.table), version, { extensionsSql: extModules });
    await client.query('INSERT INTO "M_store" (key, value) VALUES ($1, $2)', [CLE_VERSION, JSON.stringify(version)]);
    await client.query('COMMIT');
    const { rows: [objets] } = await client.query('SELECT count(*)::int AS n FROM "M_objets_sql"');
      return {
        version, tables: plan.length, colonnes: plan.reduce((n, t) => n + t.champs.size, 0),
        garantiesNonValidees, objets: objets.n, recharge,
      };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

/**
 * Installe le moteur M_ à nu sur un schéma PostgreSQL vide, SANS aucun module ni catalogue RJS Forecast :
 *   - tables techniques M_* + collections système (SY_creation_requests, REG_parameters, …) ;
 *   - collections déclarées par `modules` via `M_EXT_C_schema` (avec colonnes OM_BASE automatiques) ;
 *   - noyau SQL `m_noyau.sql` + extensions `M_EXT_sql` + scripts `sqlScripts` + triggers O(1) `M_versions` ;
 *   - formules optionnelles dans `M_formules` (pré-compilées par `@formule`!).
 * Preuve d'agnosticisme total : permet d'embarquer le moteur dans n'importe quelle application tierce.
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
    const declarees = isSys ? declaredColumnsOf(collection) : new Map(Object.entries(OM_BASE));
    const dsl = schemasModules.get(collection) ? m_compilerSchemaSql(table, schemasModules.get(collection), { tableOf }) : null;
    if (dsl) for (const [champ, type] of dsl.colonnes) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = dsl?.index ?? [];
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(table, declarees, M_COLONNES_TECHNIQUES, { kind, entite: true });
    return {
      collection, table, kind, espace: catalogue.spaceOf(collection),
      systeme: isSystemOnlyCollection(collection) || Boolean(dsl?.systeme),
      champs, index,
      requiredReferences: kindDef ? new Set(Object.entries(kindDef.references ?? {}).filter(([, ref]) => ref?.required).map(([f]) => f)) : null,
      dslChecks: dsl?.checks ?? [],
      businessIndexes: dsl?.businessIndexes ?? [],
      foreignKeys: [
        ...declaredForeignKeysOf(collection, table, champs, kindDef, kindToCollection),
        ...(dsl?.foreignKeys ?? []),
      ],
    };
  });
  const entites = decrireEntites(plan);
  const extModules = [...modules.flatMap((m) => m.M_EXT_sql ?? []), ...extensionsSql];

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (!(await schemaVide(client))) throw new Error('Installation autonome refusée : le schéma cible n’est pas vide.');
    await client.query(M_TABLES_BASE);
    // Tables + catalogues techniques (sans états/diagnostics produit RJS Forecast)
    const lignes = [];
    const catCols = [];
    for (const t of entites) {
      const physiques = [...t.champs.values()].filter((c) => c.stockage === 'colonne');
      const colonnes = physiques.map(({ col, type }) => `, ${q(col)} ${type}`).join('');
      lignes.push(`CREATE TABLE ${q(t.table)} (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial${colonnes});`);
      lignes.push(`CREATE INDEX ${q(t.table + '_user')} ON ${q(t.table)} (user_id, ord);`);
      if (t.uniqueTenant) lignes.push(`ALTER TABLE ${q(t.table)} ADD CONSTRAINT ${q(`u_${t.table}_user_id`)} UNIQUE (user_id, id);`);
      for (const idx of t.index) {
        const col = t.champs.get(idx.field);
        lignes.push(`CREATE ${idx.unique ? 'UNIQUE ' : ''}INDEX ${q(`${t.table}_${idx.field}`)} ON ${q(t.table)} (${idx.parUtilisateur ? 'user_id, ' : ''}${lookupExpression(col)})${idx.where ? ` WHERE ${idx.where}` : ''};`);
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
    const journal = colonnesDe('M_journal', new Map(Object.entries(COLONNES_DU_JOURNAL)), M_COLONNES_TECHNIQUES_JOURNAL, { entite: false });
    for (const [champ, { col, type }] of journal) {
      lignes.push(`ALTER TABLE "M_journal" ADD COLUMN ${q(col)} ${type};`);
      catCols.push(['M_journal', champ, col, type, 'colonne']);
    }
    if (catCols.length) {
      lignes.push(`INSERT INTO "M_colonnes" (table_name, field_key, column_name, column_type, stockage) VALUES\n${catCols.map((c) => `(${c.map(litteral).join(', ')})`).join(',\n')};`);
    }
    await client.query(lignes.join('\n'));
    await poserGaranties(client, entites);
    if (formules.length) {
      await client.query(`INSERT INTO "M_formules" (cle, formule, "sql", origine, sorte, decimales, entrees)
        SELECT f.cle, f.formule, f."sql", f.origine, f.sorte, f.decimales, f.entrees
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
    for (const f of M_FICHIERS_ORGANES) {
      const s = sqlMoteur(f);
      const propres = objetsCreesPar(s);
      if ([...objetsRequisPar(s, propres)].every((nom) => tablesDispo.has(nom))) {
        organesRetenus.push(s);
        for (const nom of propres) tablesDispo.add(nom);
      }
    }
    const organesSql = organesRetenus.join('\n');
    const ext = m_compilerExtensionsSql(extModules, tablesDispo);
    await client.query(`
CREATE OR REPLACE FUNCTION "M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${litteral(version)}::text $$;
${noyauSql.replace('/* liens du catalogue */', () => controlesRelations(relations, litteral))}
${ext.sql}
${organesSql}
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
    return { version, tables: entites.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}
