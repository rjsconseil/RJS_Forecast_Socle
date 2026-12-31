// Base commune des données des applications autonomes (27/11/2026, docs/ARCHITECTURE.md §20.2).
// Chaque application autonome déclare son modèle de données dans son propre dossier :
//   web/src/app/sections/<clé>/application/donnees.json   (application d'une section)
//   web/src/app/hybrides/<nom>/donnees.json                (application hybride)
// Le socle en tire les natures d'objets, les tables « AA_ » + préfixe de la section, le catalogue de référence
// (lignes communes à tous, en lecture seule) et les règles d'instanciation d'un projet en cours.
import { isDeepStrictEqual } from 'node:util';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { declareApplicationCollection, sectionByKey, SYSTEM_SECTION } from './m_sections.mjs';
import { manifestSection, webAppDir } from './m_manifest.mjs';
import { MANAGED_FIELDS, SYSTEM_KEYS } from '../m_storage/m_schemas.mjs';
import { declarerListeDApplication } from '../m_settings/m_system_lists.mjs';
import { declarerCalculDApplication } from '../m_settings/m_calculations.mjs';
import { parseFormula, referencesOf } from '../m_validation.mjs';

const RESERVED = new Set([...SYSTEM_KEYS, 'calculs', 'reglages']);
const RESERVED_FIELDS = new Set([...MANAGED_FIELDS, 'application', 'requestKey', 'expectedRevision']);
/** Types des paramètres qu'une application déclare, et leur type de paramètre du socle. */
export const TYPES_DE_PARAMETRE = Object.freeze({ nombre: 'number', entier: 'integer', texte: 'text', booleen: 'boolean', choix: 'text' });
const CLE = /^[a-z][A-Za-z0-9]*$/;

export const FIELD_TYPES = Object.freeze(['texte', 'nombre', 'entier', 'date', 'booleen', 'choix', 'liste', 'json']);
/** Champs communs acceptés sur toute ligne d'application (en plus des champs déclarés). */
export const COMMON_FIELDS = Object.freeze({ refCode: { type: 'texte' }, catalogue: { type: 'texte' } });

/** Les déclarations lues sur le disque ou depuis le manifeste de build (une par application qui en a une). */
export function readApplicationData(root, { fresh = false } = {}) {
  if (root === undefined) {
    const fromManifest = manifestSection('applications', { fresh });
    if (fromManifest) return fromManifest;
  }
  const effectiveRoot = root ?? pathToFileURL(`${webAppDir()}/`);
  const files = [];
  const scan = (dir, sub) => {
    const base = new URL(`${dir}/`, effectiveRoot);
    if (!existsSync(base)) return;
    for (const e of readdirSync(base, { withFileTypes: true })) {
      const file = new URL(`${dir}/${e.name}/${sub}donnees.json`, effectiveRoot);
      if (e.isDirectory() && existsSync(file)) files.push(file);
    }
  };
  scan('sections', 'application/');
  scan('hybrides', '');
  return files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
}

const bad = (app, msg) => { throw new Error(`Données de l'application ${app} : ${msg}`); };

/** Vérifie et complète une déclaration ; range ses collections dans leur section. */
export function normalizeApplication(decl) {
  const app = decl?.application;
  if (typeof app !== 'string' || !/^[a-z][a-z0-9-]*$/.test(app)) bad(app, 'clé « application » invalide.');
  const sectionKey = decl.section ?? SYSTEM_SECTION;
  if (!sectionByKey(sectionKey)) bad(app, `section inconnue : ${sectionKey}.`);
  const collections = {};
  for (const [name, c] of Object.entries(decl.collections ?? {})) {
    if (!/^[a-z][A-Za-z0-9]*$/.test(name)) bad(app, `nom de collection invalide : ${name}.`);
    if (RESERVED.has(name)) bad(app, `le nom de collection ${name} est réservé par le socle.`);
    if (typeof c.nature !== 'string' || !/^[a-z][A-Za-z0-9]*$/.test(c.nature)) bad(app, `nature invalide pour ${name}.`);
    if (typeof c.prefixe !== 'string' || !/^aa[a-z0-9]{2,10}$/.test(c.prefixe)) bad(app, `préfixe d'identifiant invalide pour ${name} (aa + 2 à 10 lettres ou chiffres).`);
    for (const field of [...Object.keys(c.champs ?? {}), ...Object.keys(c.liens ?? {})]) {
      if (RESERVED_FIELDS.has(field)) bad(app, `champ réservé par le socle : ${name}.${field}.`);
    }
    const champs = {};
    for (const [f, def] of Object.entries(c.champs ?? {})) {
      if (!FIELD_TYPES.includes(def?.type)) bad(app, `type inconnu pour ${name}.${f} : ${def?.type}.`);
      if (def.type === 'choix' && !(Array.isArray(def.valeurs) && def.valeurs.length)) bad(app, `${name}.${f} : un choix liste ses valeurs.`);
      champs[f] = { ...def };
    }
    const liens = {};
    for (const [f, l] of Object.entries(c.liens ?? {})) {
      if (Object.hasOwn(champs, f)) bad(app, `${name}.${f} est déclaré à la fois comme champ et lien.`);
      if (typeof l?.nature !== 'string') bad(app, `lien ${name}.${f} sans nature.`);
      liens[f] = { nature: l.nature, obligatoire: Boolean(l.obligatoire) };
    }
    for (const f of c.unique ?? []) if (!(f in champs) && !(f in liens)) bad(app, `${name} : champ unique inconnu ${f}.`);
    collections[name] = { name, nature: c.nature, prefixe: c.prefixe, libelle: c.libelle ?? name, catalogue: Boolean(c.catalogue), champs, liens, unique: [...(c.unique ?? [])] };
  }
  const catalogue = { version: decl.catalogue?.version ?? null, lignes: decl.catalogue?.lignes ?? {} };
  for (const [name, rows] of Object.entries(catalogue.lignes)) {
    if (!collections[name]?.catalogue) bad(app, `lignes de catalogue pour ${name}, qui n'est pas une collection de catalogue.`);
    const codes = rows.map((r) => r.code);
    if (codes.some((x) => typeof x !== 'string' || !x)) bad(app, `chaque ligne de ${name} a un code.`);
    if (new Set(codes).size !== codes.length) bad(app, `codes en double dans ${name}.`);
  }
  const regles = decl.regles ?? null;
  if (regles && !collections[regles]?.catalogue) bad(app, `les règles d'instanciation (${regles}) doivent être une collection de catalogue.`);
  for (const name of Object.keys(collections)) declareApplicationCollection(name, sectionKey);
  const reglages = normalizeReglages(app, decl.libelle ?? app, decl.reglages);
  return { application: app, section: sectionKey, libelle: decl.libelle ?? app, collections, catalogue, regles, reglages };
}

/**
 * Réglages propres à une application (`reglages` de son donnees.json), pilotés par la section Réglages comme ceux du
 * socle, sous des clés `aa.<appli>.<clé>` rangées dans REG_parameters :
 *   - `parametres` : { cle, libelle, description, type (nombre, entier, texte, booleen, choix), defaut, min?, max?,
 *     valeurs? (choix) } → paramètre `aa.<appli>.<clé>` (Réglages › Paramètres du site, famille de l'application) ;
 *   - `listes` : { cle, libelle, valeurs: [{ cle, libelle }] } → liste système `aa.<appli>.<clé>` (Formats et listes) ;
 *   - `calculs` : { cle, libelle, description, formule, entrees: { nom: { libelle, exemple } }, unite?, decimales? }
 *     → calcul du serveur `aa.<appli>.<clé>` (Calculs de base, famille « Applications autonomes »), évalué par
 *     POST /api/aa/<appli>/calculs.
 */
/**
 * @typedef {{cle:string, libelle:string}} LibelleApplication
 * @typedef {LibelleApplication & {type:string, description:string, defaut:unknown, valeurs?:unknown[], min?:number, max?:number, unite?:string}} ParametreApplication
 * @typedef {LibelleApplication & {description:string, formule:string, entrees:Record<string,{libelle?:string, exemple?:number}>, decimales?:number, unite?:string}} CalculApplication
 * @param {{parametres?:ParametreApplication[], listes?:(LibelleApplication & {valeurs:LibelleApplication[]})[], calculs?:CalculApplication[]}} [r]
 */
function normalizeReglages(app, libelle, r = {}) {
  const famille = `Application ${libelle}`;
  const cles = new Set();
  const cle = (sorte, x) => {
    if (typeof x?.cle !== 'string' || !CLE.test(x.cle)) bad(app, `${sorte} : clé invalide (${x?.cle}).`);
    if (cles.has(x.cle)) bad(app, `${sorte} : clé ${x.cle} en double dans les réglages.`);
    cles.add(x.cle);
    if (typeof x.libelle !== 'string' || !x.libelle.trim()) bad(app, `${sorte} ${x.cle} : libellé attendu.`);
    return `aa.${app}.${x.cle}`;
  };
  const parametres = (r.parametres ?? []).map((p) => {
    const key = cle('paramètre', p);
    if (!TYPES_DE_PARAMETRE[p.type]) bad(app, `paramètre ${p.cle} : type inconnu (${p.type}).`);
    if (!p.description) bad(app, `paramètre ${p.cle} : description attendue.`);
    if (p.type === 'choix' && !(Array.isArray(p.valeurs) && p.valeurs.includes(p.defaut))) bad(app, `paramètre ${p.cle} : un choix liste ses valeurs, dont la valeur d'origine.`);
    if (p.defaut === undefined) bad(app, `paramètre ${p.cle} : valeur d'origine attendue.`);
    return { key, cle: p.cle, famille, label: p.libelle, description: p.description, type: p.type, defaut: p.defaut, min: p.min, max: p.max, valeurs: p.valeurs ?? null, unite: p.unite ?? null };
  });
  const listes = (r.listes ?? []).map((l) => {
    const key = cle('liste', l);
    const valeurs = l.valeurs ?? [];
    if (!valeurs.length || valeurs.some((x) => typeof x?.cle !== 'string' || !x.cle || typeof x.libelle !== 'string' || !x.libelle.trim())) bad(app, `liste ${l.cle} : des valeurs { cle, libelle } attendues.`);
    if (new Set(valeurs.map((x) => x.cle)).size !== valeurs.length) bad(app, `liste ${l.cle} : clés en double.`);
    return declarerListeDApplication({ key, famille, label: l.libelle, valeurs, application: app });
  });
  const calculs = (r.calculs ?? []).map((c) => {
    if (typeof c?.cle !== 'string' || !/^[a-z][A-Za-z]*$/.test(c.cle)) bad(app, `calcul : clé invalide (${c?.cle}), lettres seulement.`);
    const key = cle('calcul', c);
    if (!c.description || typeof c.formule !== 'string') bad(app, `calcul ${c.cle} : description et formule attendues.`);
    const entrees = Object.fromEntries(Object.entries(c.entrees ?? {}).map(([n, e]) => [n, { label: e?.libelle ?? n, exemple: e?.exemple ?? null }]));
    let refs;
    try { refs = referencesOf(parseFormula(c.formule)); } catch (e) { bad(app, `calcul ${c.cle} : formule illisible (${e.message}).`); }
    for (const n of refs) if (!Object.hasOwn(entrees, n)) bad(app, `calcul ${c.cle} : entrée inconnue « ${n} ».`);
    return declarerCalculDApplication({ key, label: c.libelle, description: c.description, formule: c.formule, entrees, unite: c.unite ?? 'nombre', decimales: c.decimales ?? 2 });
  });
  return { parametres, listes, calculs };
}

/**
 * Remplit les catalogues de référence (partition système) depuis les déclarations : ajoute les lignes nouvelles,
 * met à jour celles qui ont changé. Rejoué à chaque démarrage ; sans changement, rien n'est écrit.
 */
export async function syncCatalogues(socle) {
  const apps = [...socle.registry.modules.values()].flatMap((m) => m.applications ?? []);
  if (!apps.some((a) => Object.keys(a.catalogue.lignes).length)) return null;
  return socle.store.mutate((draft) => {
    const now = new Date().toISOString();
    const tx = { draft, command: 'aa.catalogue.sync', now, created: /** @type {{id:string}[]} */ ([]), updated: /** @type {{id:string}[]} */ ([]), unchanged: false, userId: null, requestKey: null };
    for (const a of apps) {
      for (const [name, rows] of Object.entries(a.catalogue.lignes)) {
        const c = a.collections[name];
        const existing = new Map(socle.om.list(draft, c.nature, (r) => !r.userId).map((r) => [r.code, r]));
        for (const line of rows) {
          const fields = { application: a.application, catalogue: a.catalogue.version, ...structuredClone(line) };
          const old = existing.get(line.code);
          if (!old) socle.om.create(tx, c.nature, fields, { userId: null });
          else if (Object.entries(fields).some(([k, v]) => !isDeepStrictEqual(old[k], v))) socle.om.update(tx, old, fields);
        }
      }
    }
    if (!tx.created.length && !tx.updated.length) return { unchanged: true, value: { created: 0, updated: 0 } };
    draft.journal.push({ at: now, command: tx.command, userId: null, requestKey: null, created: tx.created.map((x) => x.id), updated: [...new Set(tx.updated.map((u) => u.id))], outcome: 'committed' });
    return { value: { created: tx.created.length, updated: tx.updated.length } };
  }, { partition: '' });
}
