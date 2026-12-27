// MOTEUR — Micro-DSL compact `M_EXT_C_schema` : source unique générant à la fois
//   1. le DDL PostgreSQL (colonnes typées, contraintes CHECK, index, clés étrangères multi-tenant) ;
//   2. la validation runtime JavaScript (utilisée par le levier unifié M_EXT_L_muter).
//
// Grammaire concise d'un champ :
//   'text' | 'text!' | 'bigint' | 'bigint>=0' | 'bigint>0' | 'int' | 'int:1..28' | 'int>0' | 'int>=0'
//   'numeric' | 'numeric>=0' | 'boolean' | 'date' | 'date!' | 'timestamptz' | 'jsonb' | 'text[]'
//   'period' (YYYY-MM) | 'enum:a|b|c' | 'etat:TABLE.champ' | 'fk:collection' | 'fk!:collection'
//   Suffixe '!' = requis (NOT NULL / non vide). Suffixe '?' = facultatif explicite.
import { q } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Parse une spécification compacte de champ en descripteur normalisé (PG + JS).
 * @param {string} nom
 * @param {string | object} spec
 */
export function m_parserChampSchema(nom, spec) {
  if (spec && typeof spec === 'object') {
    return {
      nom,
      pgType: spec.pgType ?? spec.type ?? 'text',
      requis: Boolean(spec.requis ?? spec.required),
      min: spec.min ?? null,
      max: spec.max ?? null,
      strictMin: Boolean(spec.strictMin),
      valeurs: spec.valeurs ?? spec.enum ?? null,
      etat: spec.etat ?? null,
      fk: spec.fk ?? null,
      format: spec.format ?? null,
    };
  }
  const brut = String(spec ?? 'text').trim();
  const requis = brut.endsWith('!');
  const base = requis ? brut.slice(0, -1) : (brut.endsWith('?') ? brut.slice(0, -1) : brut);

  if (base.startsWith('fk!:')) {
    return { nom, pgType: 'text', requis: true, min: null, max: null, strictMin: false, valeurs: null, etat: null, fk: base.slice(4), format: null };
  }
  if (base.startsWith('fk:')) {
    return { nom, pgType: 'text', requis, min: null, max: null, strictMin: false, valeurs: null, etat: null, fk: base.slice(3), format: null };
  }
  if (base.startsWith('enum:')) {
    const valeurs = base.slice(5).split('|').map((s) => s.trim()).filter(Boolean);
    return { nom, pgType: 'text', requis, min: null, max: null, strictMin: false, valeurs, etat: null, fk: null, format: null };
  }
  if (base.startsWith('etat:')) {
    return { nom, pgType: 'text', requis, min: null, max: null, strictMin: false, valeurs: null, etat: base.slice(5), fk: null, format: null };
  }
  if (base === 'period') {
    return { nom, pgType: 'text', requis, min: null, max: null, strictMin: false, valeurs: null, etat: null, fk: null, format: 'period' };
  }

  // Bornes numériques : bigint>=0, bigint>0, int:1..28, numeric>=0
  const mPlage = /^(bigint|integer|int|numeric):(-?\d+(?:\.\d+)?)\.\.(-?\d+(?:\.\d+)?)$/.exec(base);
  if (mPlage) {
    const pgType = mPlage[1] === 'int' ? 'integer' : mPlage[1];
    return { nom, pgType, requis, min: Number(mPlage[2]), max: Number(mPlage[3]), strictMin: false, valeurs: null, etat: null, fk: null, format: null };
  }
  const mBorne = /^(bigint|integer|int|numeric)(>=|>)(-?\d+(?:\.\d+)?)$/.exec(base);
  if (mBorne) {
    const pgType = mBorne[1] === 'int' ? 'integer' : mBorne[1];
    return { nom, pgType, requis, min: Number(mBorne[3]), max: null, strictMin: mBorne[2] === '>', valeurs: null, etat: null, fk: null, format: null };
  }

  const pgType = base === 'int' ? 'integer' : (base === 'bool' ? 'boolean' : base);
  const format = pgType === 'date' ? 'date' : null;
  return { nom, pgType, requis, min: null, max: null, strictMin: false, valeurs: null, etat: null, fk: null, format };
}

/**
 * Compile une déclaration `M_EXT_C_schema` en artefacts PostgreSQL (colonnes, checks, index, FKs).
 * @param {string} table
 * @param {{ champs: Record<string, string | object>, index?: any[], businessIndexes?: any[], checks?: any[], systeme?: boolean }} schema
 * @param {{ tableOf?: (c: string) => string, listesEtats?: Map<string, string[]> }} [ctx]
 */
export function m_compilerSchemaSql(table, schema, { tableOf = null, listesEtats = null } = {}) {
  const colonnes = new Map();
  const checks = [...(schema.checks ?? [])];
  const foreignKeys = [];
  const obligatoires = [];
  const champsCompiles = new Map();

  for (const [nom, spec] of Object.entries(schema.champs ?? {})) {
    const d = m_parserChampSchema(nom, spec);
    champsCompiles.set(nom, d);
    colonnes.set(nom, d.pgType);
    if (d.requis) obligatoires.push(nom);
    const col = q(nom);
    if (d.min !== null && d.max !== null) {
      checks.push({ name: `g_${table}_${nom}_plage`, condition: `${col} IS NULL OR ${col} BETWEEN ${d.min} AND ${d.max}` });
    } else if (d.min !== null) {
      const op = d.strictMin ? '>' : '>=';
      const suffixe = d.min === 0 ? (d.strictMin ? 'strictement_positif' : 'positif') : 'min';
      checks.push({ name: `g_${table}_${nom}_${suffixe}`, condition: `${col} IS NULL OR ${col} ${op} ${d.min}` });
    }
    if (d.format === 'period') {
      checks.push({ name: `g_${table}_${nom}_periode`, condition: `${col} IS NULL OR ${col} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'` });
    }
    const liste = d.valeurs ?? (d.etat ? listesEtats?.get(d.etat) : null);
    if (liste?.length) {
      const lits = liste.map((v) => `'${String(v).replaceAll("'", "''")}'`).join(', ');
      checks.push({ name: `g_${table}_${nom}_liste`, condition: `${col} IS NULL OR ${col} IN (${lits})` });
    }
    if (d.fk && tableOf) {
      foreignKeys.push({
        name: `fk_${table}_${nom}`,
        field: nom,
        column: nom,
        targetCollection: d.fk,
        targetTable: tableOf(d.fk),
      });
    }
  }

  return {
    table,
    schema: schema.schema ?? null,
    colonnes,
    champs: champsCompiles,
    obligatoires,
    checks,
    foreignKeys,
    index: schema.index ?? [],
    businessIndexes: schema.businessIndexes ?? [],
    systeme: Boolean(schema.systeme),
  };
}

/**
 * Valide un objet JS contre un schéma `M_EXT_C_schema`. Rend la liste d'erreurs `{ field, message }`.
 * @param {{ champs: Record<string, string | object> }} schema
 * @param {Record<string, unknown>} obj
 * @param {{ partiel?: boolean, listesEtats?: Map<string, string[]> }} [options]
 */
export function m_validerParSchema(schema, obj, { partiel = false, listesEtats = null } = {}) {
  const erreurs = [];
  if (!obj || typeof obj !== 'object') return [{ field: '', message: 'Objet attendu.' }];
  for (const [nom, spec] of Object.entries(schema.champs ?? {})) {
    const d = m_parserChampSchema(nom, spec);
    const present = Object.hasOwn(obj, nom);
    if (!present) {
      if (!partiel && d.requis) erreurs.push({ field: nom, message: `Le champ « ${nom} » est obligatoire.` });
      continue;
    }
    const v = obj[nom];
    if (v === null || v === undefined) {
      if (d.requis) erreurs.push({ field: nom, message: `Le champ « ${nom} » ne peut pas être vide.` });
      continue;
    }
    if (d.pgType === 'text') {
      if (typeof v !== 'string') { erreurs.push({ field: nom, message: `Texte attendu pour « ${nom} ».` }); continue; }
      if (d.requis && !v.trim()) erreurs.push({ field: nom, message: `Le champ « ${nom} » est obligatoire.` });
      if (d.format === 'period' && !PERIOD_RE.test(v)) erreurs.push({ field: nom, message: `Période AAAA-MM attendue pour « ${nom} ».` });
      const liste = d.valeurs ?? (d.etat ? listesEtats?.get(d.etat) : null);
      if (liste?.length && !liste.includes(v)) erreurs.push({ field: nom, message: `Valeur « ${v} » hors liste pour « ${nom} ».` });
    } else if (d.pgType === 'date') {
      if (typeof v !== 'string' || !DATE_RE.test(v)) erreurs.push({ field: nom, message: `Date AAAA-MM-JJ attendue pour « ${nom} ».` });
    } else if (d.pgType === 'boolean') {
      if (typeof v !== 'boolean') erreurs.push({ field: nom, message: `Booléen attendu pour « ${nom} ».` });
    } else if (d.pgType === 'bigint' || d.pgType === 'integer') {
      if (typeof v !== 'number' || !Number.isInteger(v)) { erreurs.push({ field: nom, message: `Entier attendu pour « ${nom} ».` }); continue; }
      if (d.min !== null && (d.strictMin ? v <= d.min : v < d.min)) erreurs.push({ field: nom, message: `Valeur minimale pour « ${nom} » : ${d.strictMin ? '>' : '>='} ${d.min}.` });
      if (d.max !== null && v > d.max) erreurs.push({ field: nom, message: `Valeur maximale pour « ${nom} » : <= ${d.max}.` });
    } else if (d.pgType === 'numeric') {
      if (typeof v !== 'number' || !Number.isFinite(v)) { erreurs.push({ field: nom, message: `Nombre attendu pour « ${nom} ».` }); continue; }
      if (d.min !== null && (d.strictMin ? v <= d.min : v < d.min)) erreurs.push({ field: nom, message: `Valeur minimale pour « ${nom} » : ${d.strictMin ? '>' : '>='} ${d.min}.` });
      if (d.max !== null && v > d.max) erreurs.push({ field: nom, message: `Valeur maximale pour « ${nom} » : <= ${d.max}.` });
    } else if (d.pgType === 'text[]') {
      if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) erreurs.push({ field: nom, message: `Liste de textes attendue pour « ${nom} ».` });
    }
  }
  return erreurs;
}
