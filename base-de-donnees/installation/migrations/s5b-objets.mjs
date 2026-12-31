// CODE D'INSTALLATION DE LA BASE — Migration S5b (pureté du cœur : plomberie OM hors tables métier & détails normalisés).
// Lors d'un rechargement depuis une base pré-S5b :
//   1. Restaure `data_revision` → `revision` sur chaque table qui portait l'ancienne colonne dupliquée ;
//   2. Migre `provenance`, `"lastChange"`, `_forecast_json_nulls` (et les marqueurs d'ensembles vides `=champ` pour les
//      détails) vers la table technique unique `"PARAM_objet_meta"` ;
//   3. Migre les 3 champs JSONB de détails (`SY_credentials.revokedSessions`, `M_envelopes.abandonment`,
//      `PT_patrimoines.corrections`) vers leurs tables enfants via `CALL "PROC_<table>"` (vérification de fidélité incluse).
// Idempotent : sur une base déjà en S5b (sans `data_revision`, avec `PARAM_objet_meta` et tables de détails), ne fait rien.
import { q } from '../../../m_moteur/api/m_storage/m_table_names.mjs';
import { DETAILS, DETAILS_PAR_PARENT } from '../../schema/details.mjs';
import { colonnes, existe } from './introspection.mjs';

const COLONNES_OM_RETIREES = Object.freeze([
  'data_id', 'data_revision', 'userId', 'kind', 'provenance', 'lastChange', '_forecast_json_nulls',
]);
const PAQUET = 1000;

function colonnesMigreesS5b(tablesDuPlan) {
  const map = new Map();
  for (const table of tablesDuPlan) {
    const cols = new Set(COLONNES_OM_RETIREES);
    for (const d of DETAILS_PAR_PARENT.get(table) ?? []) cols.add(d.champ);
    map.set(table, cols);
  }
  return map;
}

export const MIGRATION_S5B_OBJETS = {
  id: 's5b-objets',
  estActive: (tablesDuPlan) => tablesDuPlan.size > 0,
  tablesMigrees: new Set(),
  colonnesMigrees: colonnesMigreesS5b,
  async executer({ ancienne, neuve, plan }) {
    if (!(await existe(neuve, 'M_object_meta'))) return {};
    const tablesDuPlan = new Set(plan.map((t) => t.table));
    const hasMetaAncienne = (await existe(ancienne, 'M_object_meta')) || (await existe(ancienne, 'M_objet_meta')) || (await existe(ancienne, 'PARAM_objet_meta'));

    let revisions = 0;
    let meta = 0;
    const details = {};

    for (const t of plan) {
      if (!(await existe(ancienne, t.table))) continue;
      const colsAvant = new Set((await colonnes(ancienne, t.table)).map((c) => c.col));

      // 1. Restauration de la révision d'objet (data_revision → revision) : sur pré-S5b, `revision` portait la révision
      //    de partition et `data_revision` la révision optimiste Object Management.
      if (colsAvant.has('data_revision')) {
        for (let offset = 0; ; offset += PAQUET) {
          const { rows: [{ taille, lot }] } = await ancienne.query(`
            SELECT count(*)::int AS taille, coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)::text AS lot
            FROM (SELECT id, data_revision AS rev FROM ${q(t.table)} ORDER BY id LIMIT ${PAQUET} OFFSET ${offset}) x
          `);
          if (!taille) break;
          const upd = await neuve.query(`
            UPDATE ${q(t.table)} AS dst SET revision = src.rev
            FROM jsonb_to_recordset($1::jsonb) AS src(id text, rev bigint)
            WHERE dst.id = src.id
          `, [lot]);
          revisions += upd.rowCount;
          if (taille < PAQUET) break;
        }
      }

      // 2. Migration des métadonnées OM (provenance, lastChange, _forecast_json_nulls + détails vides) → PARAM_objet_meta.
      if (!hasMetaAncienne) {
        const hasProv = colsAvant.has('provenance');
        const hasLast = colsAvant.has('lastChange');
        const hasNulls = colsAvant.has('_forecast_json_nulls');
        const emptyMarkers = (DETAILS_PAR_PARENT.get(t.table) ?? [])
          .filter((d) => colsAvant.has(d.champ))
          .map((d) => {
            const vide = d.type === 'array' ? `'[]'::jsonb` : `'{}'::jsonb`;
            return `CASE WHEN ${q(d.champ)} = ${vide} THEN ARRAY['=${d.champ}']::text[] ELSE '{}'::text[] END`;
          });

        if (hasProv || hasLast || hasNulls || emptyMarkers.length) {
          const exprProv = hasProv ? 'provenance' : 'NULL::jsonb';
          const exprLast = hasLast ? '"lastChange"' : 'NULL::jsonb';
          const baseNulls = hasNulls ? `coalesce(_forecast_json_nulls, '{}'::text[])` : `'{}'::text[]`;
          const exprNulls = emptyMarkers.length ? `(${baseNulls} || ${emptyMarkers.join(' || ')})` : baseNulls;
          for (let offset = 0; ; offset += PAQUET) {
            const { rows: [{ taille, lot }] } = await ancienne.query(`
              SELECT count(*)::int AS taille, coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)::text AS lot
              FROM (
                SELECT id AS object_id, user_id, ${exprProv} AS provenance, ${exprLast} AS "lastChange", ${exprNulls} AS null_fields
                FROM ${q(t.table)}
                WHERE (${hasProv ? 'provenance IS NOT NULL' : 'false'})
                   OR (${hasLast ? '"lastChange" IS NOT NULL' : 'false'})
                   OR cardinality(${exprNulls}) > 0
                ORDER BY id LIMIT ${PAQUET} OFFSET ${offset}
              ) x
            `);
            if (!taille) break;
            const ins = await neuve.query(`
              INSERT INTO "M_object_meta" (table_name, object_id, user_id, provenance, "lastChange", null_fields)
              SELECT $1, x.object_id, x.user_id, x.provenance, x."lastChange", x.null_fields
              FROM jsonb_to_recordset($2::jsonb) AS x(object_id text, user_id text, provenance jsonb, "lastChange" jsonb, null_fields text[])
              ON CONFLICT (table_name, object_id) DO UPDATE
                SET user_id = excluded.user_id, provenance = excluded.provenance, "lastChange" = excluded."lastChange", null_fields = excluded.null_fields
            `, [t.table, lot]);
            meta += ins.rowCount;
            if (taille < PAQUET) break;
          }
        }
      }
    }

    // 3. Migration des 3 colonnes JSONB de détails vers leurs tables normalisées via leurs PROC_* (fidélité vérifiée).
    for (const d of DETAILS) {
      if (!tablesDuPlan.has(d.parent)) continue;
      if (!(await existe(neuve, d.table))) continue;
      if (await existe(ancienne, d.table)) continue;
      if (!(await existe(ancienne, d.parent))) continue;
      const colsParent = new Set((await colonnes(ancienne, d.parent)).map((c) => c.col));
      if (!colsParent.has(d.champ)) continue;
      let total = 0;
      for (let offset = 0; ; offset += PAQUET) {
        const { rows } = await ancienne.query(`
          SELECT id, ${q(d.champ)} AS valeur
          FROM ${q(d.parent)}
          WHERE ${q(d.champ)} IS NOT NULL
          ORDER BY id LIMIT ${PAQUET} OFFSET ${offset}
        `);
        if (!rows.length) break;
        await neuve.query(
          `CALL ${q(d.writeProc)}($1::text[], $2::jsonb)`,
          [rows.map((r) => r.id), JSON.stringify(rows.map((r) => r.valeur))],
        );
        total += rows.length;
        if (rows.length < PAQUET) break;
      }
      if (total > 0) details[d.table] = total;
    }

    if (revisions === 0 && meta === 0 && Object.keys(details).length === 0) return {};
    return { s5bObjets: { revisions, meta, details } };
  },
};
