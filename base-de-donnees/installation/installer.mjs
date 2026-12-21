// CODE D'INSTALLATION DE LA BASE — l'installateur. Il met en place une base NEUVE (schéma vide) en une seule
// transaction, tout ou rien :
//   1. les tables techniques PARAM_ (schema/tables-de-base.mjs) ;
//   2. une table par collection du site, avec toutes ses colonnes métier, ses index et son inscription dans les
//      catalogues PARAM_tables / PARAM_colonnes (schema/declarations.mjs) ;
//   3. (mise à jour seulement) le rechargement des données d'une ancienne base (recharger.mjs) ;
//   4. les garanties (CHECK), posées puis validées sur les données présentes ;
//   5. les objets SQL (objets/*.sql : fonctions, vues, procédures, boîte à outils) et les catalogues
//      PARAM_objets_sql / PARAM_lectures ;
//   6. la version de l'installation (version.mjs), que le site vérifie à l'ouverture.
// Le site (api/) ne fait aucune DDL : il utilise la base telle que cet installateur l'a mise en place. Les bases
// d'essai (tests, e2e, jeux d'essai) sont installées par ce même code, à chaque fois.
import { decrireEntites, controlesRelations, imposerPresence } from '../schema/entites.mjs';
import { DETAILS_PAR_PARENT, installerDetails } from '../schema/details.mjs';
import pg from 'pg';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildCatalog, SYSTEM_COLLECTIONS } from '../../api/src/socle/data/schemas.mjs';
import { Registry } from '../../api/src/socle/registry.mjs';
import { q, sectionPrefixOfTable, tableOf } from '../../api/src/socle/data/engines/tables.mjs';
import { lookupExpression } from '../../api/src/socle/data/engines/pg-payload.mjs';
import {
  COLONNES_DU_JOURNAL, OM_BASE, declaredBusinessIndexesOf, declaredChecksOf, declaredColumnsOf, declaredForeignKeysOf,
  declaredIndexesOf, isSystemOnlyCollection, typeMetier, utiliserApplications,
} from '../schema/declarations.mjs';
import { COLONNES_TECHNIQUES, COLONNES_TECHNIQUES_DU_JOURNAL, TABLES_DE_BASE } from '../schema/tables-de-base.mjs';
import { CLE_VERSION, versionInstallation } from './version.mjs';
import { lignesParamEtats, lignesParamTransitions } from '../../shared/etats.mjs';
import { lignesParamDiagnostics } from '../../shared/diagnostics.mjs';
import { lignesParamListes } from '../../shared/listes.mjs';
import { TYPES_DE_PARAMETRE } from '../../api/src/socle/applications.mjs';

const COMMENTAIRE = 'RJS Forecast payload: ';
const RESERVES = new Set(['data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);
const litteral = (s) => "'" + String(s).replaceAll("'", "''") + "'";

/** Nom de colonne d'un champ : le champ lui-même, sinon « data_<champ> » (nom déjà pris ou trop long). */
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

/** Colonnes d'une table : champ → { col, type, stockage }, sans dupliquer la plomberie OM. */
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

/**
 * Plan d'installation : chaque collection du site (celles des modules et celles du socle), sa table, son espace,
 * ses colonnes, ses index. `modules` : les modules du site (par défaut tous) ; `collections` : une liste explicite.
 */
export async function planDInstallation({ modules, collections } = {}) {
  let liste = collections;
  let espaceDe = () => null;
  const desModules = new Map();
  const kindDe = new Map();
  const kindDefDe = new Map();
  const kindToCollection = new Map();
  utiliserApplications(null);
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const registre = new Registry();
  for (const m of installes) registre.register(m);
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
    // Une nature d'objet d'un module peut déclarer ses colonnes (`colonnes` : champ → type PostgreSQL).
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
    for (const [champ, type] of Object.entries(desModules.get(collection) ?? {})) if (!declarees.has(champ)) declarees.set(champ, type);
    const index = declaredIndexesOf(collection);
    for (const idx of index) if (!declarees.has(idx.field)) declarees.set(idx.field, idx.type ?? 'text');
    const champs = colonnesDe(table, declarees, COLONNES_TECHNIQUES, { kind, entite: true });
    return {
      collection, table, kind, espace: espaceDe(collection), systeme: isSystemOnlyCollection(collection),
      champs, index, requiredReferences,
      businessIndexes: declaredBusinessIndexesOf(collection),
      foreignKeys: declaredForeignKeysOf(collection, table, champs, kindDef, kindToCollection),
    };
  });
  return decrireEntites(plan);
}

/** Script de création des tables du plan, de leurs index et de leur inscription dans les catalogues. */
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
    lignes.push(`INSERT INTO "PARAM_tables" (collection, table_name, section, space, systeme, kind) VALUES (${litteral(t.collection)}, ${litteral(t.table)}, ${litteral(sectionPrefixOfTable(t.table))}, ${t.espace ? litteral(t.espace) : 'NULL'}, ${t.systeme}, ${t.kind ? litteral(t.kind) : 'NULL'});`);
    for (const [champ, { col, type, stockage }] of t.champs) catalogue.push([t.table, champ, col, type, stockage]);
  }
  for (const t of plan) {
    const requis = t.obligatoires.map(litteral).join(', ');
    lignes.push(`INSERT INTO "PARAM_entites" (table_name, obligatoires, parent) VALUES (${litteral(t.table)}, ARRAY[${requis}]::text[], ${t.uniqueTenant});`);
  }
  for (const t of plan) for (const fk of t.foreignKeys) {
    const valeurs = [fk.name, t.table, fk.field, fk.column, fk.targetTable].map(litteral).join(', ');
    lignes.push(`INSERT INTO "PARAM_relations" (nom, table_name, field_key, column_name, target_table) VALUES (${valeurs});`);
  }
  // Journal des commandes : ses champs ont aussi leur colonne et leur place dans le catalogue.
  const journal = colonnesDe('PARAM_journal', new Map(Object.entries(COLONNES_DU_JOURNAL)), COLONNES_TECHNIQUES_DU_JOURNAL, { entite: false });
  for (const [champ, { col, type }] of journal) {
    lignes.push(`ALTER TABLE "PARAM_journal" ADD COLUMN ${q(col)} ${type};`);
    catalogue.push(['PARAM_journal', champ, col, type, 'colonne']);
  }
  for (const [table, champ, col, , stockage] of catalogue) {
    if (stockage === 'colonne') lignes.push(`COMMENT ON COLUMN ${q(table)}.${q(col)} IS ${litteral(COMMENTAIRE + champ)};`);
  }
  if (catalogue.length) {
    lignes.push(`INSERT INTO "PARAM_colonnes" (table_name, field_key, column_name, column_type, stockage) VALUES\n${catalogue
      .map((c) => `(${c.map(litteral).join(', ')})`).join(',\n')};`);
  }
  // Source unique des états et transitions (shared/etats.mjs → PARAM_etats & PARAM_transitions).
  const etats = lignesParamEtats();
  if (etats.length) {
    const tableauSql = (xs) => (xs.length ? `ARRAY[${xs.map(litteral).join(', ')}]::text[]` : `'{}'::text[]`);
    lignes.push(`INSERT INTO "PARAM_etats" (entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal) VALUES\n${etats
      .map((e) => `(${litteral(e.entite)}, ${litteral(e.table)}, ${litteral(e.champ)}, ${litteral(e.code)}, ${litteral(e.cleListe)}, ${litteral(e.libelle)}, ${tableauSql(e.groupes)}, ${e.ordre}, ${e.initial}, ${e.terminal})`)
      .join(',\n')};`);
  }
  const transitions = lignesParamTransitions();
  if (transitions.length) {
    lignes.push(`INSERT INTO "PARAM_transitions" ("table", champ, depuis, vers, condition) VALUES\n${transitions
      .map((t) => `(${litteral(t.table)}, ${litteral(t.champ)}, ${litteral(t.depuis)}, ${litteral(t.vers)}, ${t.condition ? litteral(t.condition) : 'NULL'})`)
      .join(',\n')};`);
  }
  // Source unique des diagnostics du socle (shared/diagnostics.mjs → PARAM_diagnostics).
  const diagnostics = lignesParamDiagnostics();
  if (diagnostics.length) {
    lignes.push(`INSERT INTO "PARAM_diagnostics" (cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif) VALUES\n${diagnostics
      .map((d) => `(${litteral(d.cle)}, ${litteral(d.domaine)}, ${litteral(d.famille)}, ${litteral(d.titre)}, ${litteral(d.ou)}, ${d.priorite}, ${litteral(d.ton)}, ${d.cleTexte ? litteral(d.cleTexte) : 'NULL'}, ${d.cible ? litteral(d.cible) : 'NULL'}, ${litteral(d.quand)}, ${d.formule ? litteral(d.formule) : 'NULL'}, ${d.reglage ? litteral(d.reglage) : 'NULL'}, ${litteral(d.source)}, ${d.actif})`)
      .join(',\n')};`);
  }
  return lignes.join('\n');
}

/**
 * Garanties (CHECK) du plan : posées NOT VALID (les écritures suivantes sont contrôlées), puis validées sur les lignes
 * présentes. Une donnée rechargée qui ne respecte pas une règle laisse sa garantie NOT VALID, visible dans
 * VIEW_PARAM_garanties : rien n'est perdu ni bloqué. Rend le nombre de garanties restées non validées.
 */
export async function poserGaranties(client, plan) {
  let nonValidees = 0;
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  for (const t of plan) {
    for (const col of t.obligatoires) nonValidees += await imposerPresence(client, t, col);
    for (const g of declaredChecksOf(t.collection, t.table, t.champs)) {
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
const OBJETS = new URL('../objets/', import.meta.url);
const sql = (nom) => readFileSync(new URL(nom + '.sql', OBJETS), 'utf8');
// Filtres et règles (fonctions SQL), relations, calculs, contrôles puis échéances : les vues s'appuient sur les
// filtres et les règles. Le cadre technique pur (08-procedures) est indépendant des sections métier (08b+).
export const FICHIERS = ['00-filtres', '00-regles', '01-relations', '02-calculs', '05-controles', '06-echeances', '07-cycles', '08-procedures', '08b-cycles-procedures', '09-reglages', '10-financement-fn', '11-budget', '12-bilans', '13-cloture', '14-projet-de-vie', '15-projets-finances', '16-postes', '17-perspectives', '18-reglements-cycles'];
// Extension installée seulement quand les tables de l'application autonome Mes projets existent.
const EXTENSION = '04-application-projets';

/** Lectures nommées de 03-lectures.sql : une par bloc « -- lecture <nom> » (l'en-tête n'est que commentaire). */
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

// Les filtres d'état sont créés par le compilateur SQL à partir des codes de PARAM_etats.
// Conserver le même inventaire que pour une fonction écrite à la main, sans dupliquer sa condition.
export function filtresEtat(fichier) {
  const appels = /CALL outils\."PROC_synchroniser_filtre_etat"\(\s*'(\w+)',\s*'\w+',\s*'(\w+)',\s*'(\w+)',\s*'(\w+)'\s*\)/g;
  return [...sql(fichier).matchAll(appels)].map(([, nom, table, champ, groupe]) => ({ nom, table, champ, groupe }));
}

/** Objets créés par des fichiers SQL : une ligne par vue, fonction, procédure, table et index, avec son fichier. */
export function objetsSql(fichiers = [...FICHIERS, EXTENSION]) {
  const sortes = { VIEW: 'vue', FUNCTION: 'fonction', PROCEDURE: 'procedure', TRIGGER: 'trigger', TABLE: 'table', INDEX: 'index' };
  const objets = [];
  for (const fichier of fichiers) {
    for (const { nom } of filtresEtat(fichier)) objets.push({ nom, sorte: 'fonction', fichier: fichier + '.sql' });
    const re = /CREATE (?:OR REPLACE |)(VIEW|FUNCTION|PROCEDURE|TRIGGER|TABLE IF NOT EXISTS|INDEX IF NOT EXISTS) ((?:outils\.)?"?\w+"?)/g;
    for (const [, sorte, nom] of sql(fichier).matchAll(re)) {
      objets.push({ nom: nom.replace(/"/g, ''), sorte: sortes[sorte.split(' ')[0]], fichier: `${fichier}.sql` });
    }
  }
  return [...new Map(objets.map((o) => [`${o.sorte}:${o.nom}`, o])).values()];
}

/** Types de réglages simples peuplés dans `PARAM_reglages` (lus par `outils."FUNC_reglage_…"`). */
const TYPES_LUS_EN_BASE = ['integer', 'number', 'boolean', 'text', 'list'];

const sansCommentaires = (script) => script.replace(/--[^\n]*/g, '');

function objetsCreesPar(script) {
  const propre = sansCommentaires(script);
  const crees = new Set();
  for (const [, nom] of propre.matchAll(/CREATE (?:TABLE IF NOT EXISTS|OR REPLACE (?:FUNCTION|VIEW|PROCEDURE)) ((?:outils\.)?"?\w+"?)/g)) {
    crees.add(nom.replace(/"/g, ''));
  }
  for (const [, nom] of propre.matchAll(/PROC_synchroniser_filtre_etat"\(\s*'(\w+)'/g)) {
    crees.add(nom);
  }
  return crees;
}

function objetsRequisPar(script, propres = new Set()) {
  const propre = sansCommentaires(script);
  const requis = new Set();
  for (const [, nom] of propre.matchAll(/(?:FROM|JOIN|INTO)\s+"(\w+)"/g)) requis.add(nom);
  for (const [, nom] of propre.matchAll(/CALL\s+"(\w+)"/g)) requis.add(nom);
  for (const [, nom] of propre.matchAll(/(?<!outils\.)"((?:FUNC|VIEW|PROC)_[A-Z]+_\w+)"/g)) requis.add(nom);
  for (const [, nom] of propre.matchAll(/(outils\."\w+")/g)) requis.add(nom.replace(/"/g, ''));
  for (const [, sec, tr] of propre.matchAll(/PROC_declarer_procedure"\(\s*'PROC_\w+'\s*,\s*'(\w+)'\s*,\s*'(\w+)'/g)) {
    requis.add(`FUNC_${sec}_${tr}`);
    requis.add(`FUNC_${sec}_${tr}_entrees`);
  }
  for (const nom of propres) requis.delete(nom);
  return requis;
}

/**
 * Installation modulaire fichier par fichier : chaque script SQL ne s'installe que si toutes les tables, vues,
 * fonctions et procédures qu'il lit existent déjà (dans le plan ou dans un script précédent). Ainsi un site
 * sans BPM (ex. N1 + N2 uniquement) installe tout le socle technique (`00-*`, `05-controles`, `06-echeances`,
 * `08-procedures`, `09-reglages`, `10-financement-fn`) sans blocage tout-ou-rien.
 */
export function fichiersInstallables(tables) {
  const disponibles = new Set([
    ...tables,
    ...Array.from(TABLES_DE_BASE.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]),
    'outils.FUNC_version_code',
  ]);
  const retenus = [];
  for (const fichier of [...FICHIERS, EXTENSION]) {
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

/**
 * Peuple les catalogues applicatifs du socle directement à l'installation (`PARAM_formules`, `PARAM_reglages`,
 * `PARAM_listes`), après l'éventuel rechargement des données (`recharger`) afin de traduire aussi les formules
 * réglées (`calcul.*` et `metric.*`) présentes dans `REG_parameters`.
 */
async function installerCataloguesSocle(client, plan, { modules } = {}) {
  const installes = modules ?? (await import('../../api/src/modules/index.mjs')).SOCLE_MODULES;
  const [{ Parameters }, { MetricEngine }, { calculsDeclares }, { requetesDesFormulesDOrigine }, { createRuntimeContext, runIsolated }] = await Promise.all([
    import('../../api/src/socle/parameters.mjs'),
    import('../../api/src/socle/calc/metrics.mjs'),
    import('../../api/src/socle/calc/catalogue/index.mjs'),
    import('../../api/src/socle/calc/calculs-serveur.mjs'),
    import('../../api/src/socle/runtime-context.mjs'),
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

  // Enregistre les paramètres portés par les modules transverses de réglages (`administration`, `applications`),
  // dans un contexte runtime isolé (sans jamais lire ni altérer un socle déjà ouvert dans le processus).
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

  // 1. PARAM_listes (22 listes du socle + listes d'applications autonomes du plan).
  const listes = lignesParamListes(appListes);
  if (listes.length) {
    await client.query(`INSERT INTO "PARAM_listes" (cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat, application)
      SELECT l.cle, l.famille, l.libelle_liste, l.ordre_liste, l.code, l.libelle, l.ordre, l.table_etat, l.champ_etat, l.application
      FROM jsonb_to_recordset($1::jsonb)
        AS l(cle text, famille text, libelle_liste text, ordre_liste integer, code text, libelle text, ordre integer, table_etat text, champ_etat text, application text)`,
    [JSON.stringify(listes)]);
  }

  // 2. PARAM_reglages (toutes les valeurs simples d'origine, y compris `liste.*` et `aa.*`).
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
    await client.query(`INSERT INTO "PARAM_reglages" (cle, type, portee, origine)
      SELECT r.cle, r.type, r.portee, r.origine
      FROM jsonb_to_recordset($1::jsonb) AS r(cle text, type text, portee text, origine jsonb)`,
    [JSON.stringify(simples.map((d) => ({ cle: d.key, type: d.type, portee: d.scope, origine: d.default ?? null })))]);
  }

  // 3. PARAM_formules (104 calculs serveur + 36 métriques MetricEngine + calculs aa.* + surcharges REG_parameters).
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

/**
 * Installe les objets SQL et leurs catalogues. La boîte à outils (schéma `outils`) est commune à tous les schémas de
 * la base : un seul installateur à la fois la remplace (verrou consultatif jusqu'à la fin de la transaction).
 */
export async function installerObjets(client, tables, version) {
  const { fichiers, disponibles } = fichiersInstallables(tables);
  if (!fichiers.length) return;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('base_outils'))");
  const { rows: relations } = await client.query(`SELECT t.collection, r.table_name, r.field_key, r.column_name, r.target_table
    FROM "PARAM_relations" r JOIN "PARAM_tables" t USING (table_name) ORDER BY r.nom`);
  // Version du code, lue par l'empreinte des procédures : un code changé invalide tous les résultats enregistrés.
  await client.query(`CREATE SCHEMA IF NOT EXISTS outils;
CREATE OR REPLACE FUNCTION outils."FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${litteral(version)}::text $$;
${fichiers.map(sql).join('\n').replace('/* liens du catalogue */', () => controlesRelations(relations, litteral))}`);
  // Tables de cache à fort renouvellement (DELETE + INSERT) : autovacuum plus fréquent pour contenir le gonflement MVCC.
  const { rows: tablesCache } = await client.query(`SELECT tablename FROM pg_tables
    WHERE schemaname = current_schema() AND (tablename ~ '^[A-Z]+_(ent|res)_' OR tablename = 'PARAM_empreintes')
    ORDER BY tablename`);
  for (const { tablename } of tablesCache) {
    await client.query(`ALTER TABLE ${q(tablename)} SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)`);
  }
  await client.query(`INSERT INTO "PARAM_objets_sql" (nom, sorte, fichier, version, "installeLe")
    SELECT o.nom, o.sorte, o.fichier, $2::text, now() FROM jsonb_to_recordset($1::jsonb) AS o(nom text, sorte text, fichier text)`,
  [JSON.stringify(objetsSql(fichiers)), version]);
  const lectures = lecturesSql().filter((l) => [...objetsRequisPar(l.texte)].every((nom) => disponibles.has(nom)));
  if (lectures.length) {
    await client.query(`INSERT INTO "PARAM_lectures" (nom, procedure, parametres, texte, version, "installeLe")
      SELECT l.nom, l.procedure, l.parametres, l.texte, $2::text, now()
      FROM jsonb_to_recordset($1::jsonb) AS l(nom text, procedure text, parametres text, texte text)`,
    [JSON.stringify(lectures), version]);
  }
}

/** Le schéma courant est-il vide (aucune table, vue, séquence) ? */
async function schemaVide(client) {
  const { rows: [r] } = await client.query(`SELECT count(*)::int AS n FROM pg_class
    WHERE relnamespace = current_schema()::regnamespace AND relkind IN ('r', 'v', 'S', 'p', 'm')`);
  return r.n === 0;
}

/**
 * Installe la base désignée par `url` (son schéma courant doit être vide).
 * `recharger(client, plan)` : rechargement des données d'une ancienne base, dans la même transaction, avant les
 * garanties (mise à jour). Rend un compte rendu : tables, colonnes, garanties, objets, version.
 * @param {string} url
 * @param {{ modules?: object[], collections?: string[], recharger?: (client: pg.Client, plan: object[]) => Promise<object> }} [options]
 */
export async function installer(url, { modules, collections, recharger } = {}) {
  const plan = await planDInstallation({ modules, collections });
  const version = versionInstallation();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('BEGIN');
    if (!(await schemaVide(client))) {
      throw new Error('Installation refusée : la base n’est pas vide. Une base existante se met à jour par « npm run base:mettre-a-jour » (réinstaller puis recharger).');
    }
    await client.query(TABLES_DE_BASE);
    await client.query(scriptDesTables(plan));
    await installerDetails(client, plan);
    const recharge = recharger ? await recharger(client, plan) : null;
    const garantiesNonValidees = await poserGaranties(client, plan);
    await installerCataloguesSocle(client, plan, { modules });
    await installerObjets(client, plan.map((t) => t.table), version);
    await client.query('INSERT INTO "PARAM_store" (key, value) VALUES ($1, $2)', [CLE_VERSION, JSON.stringify(version)]);
    await client.query('COMMIT');
    const { rows: [objets] } = await client.query('SELECT count(*)::int AS n FROM "PARAM_objets_sql"');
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
