// CODE D'INSTALLATION DU SITE — Installation hermétique du Moteur Autonome de Financement (`f_moteur/`) et
// branchement client Jambe 1 uniquement par boîtes d'entrée standardisées (`F_links`, `F_movements`, `F_series`,
// `F_items`, `F_setting_values`, `F_formula_values`) et tables de résultats (`F_res_*`).
//
// Règles d'or respectées (Option 3A — Moteur Autonome) :
//   1. Le schéma `"Financement"` est 100 % HERMÉTIQUE (`F_EXT_sql: []`, `sensors: true`, `0` dépendance `pg_depend`
//      vers `"public"`, `"Program"` ou toute autre table applicative) ;
//   2. Tous les calculs s'exécutent dans `"Financement"` (`F_PROC_*`, 12 pistons `F_EXT_1..5_*`, compteurs `F_versions`) ;
//   3. La Jambe 1 alimente côté client les boîtes d'entrée statiques `"Financement"."F_*"`, déclenche `F_PROC_open_batch`
//      et lit les 6 tables de résultats standardisées `"Financement"."F_res_*"`.
import { f_install, f_installedVersion } from '../../f_moteur/f_shell/f_shell.mjs';
import { assemblerFinancementAutonome } from '../../shared/moteurs-autonomes/adaptateur-financement.mjs';
import { FORMULES_DELEGUEES_FINANCEMENT } from '../../api/src/produit/calculs/financement.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;
const lit = (s) => `'${String(s).replaceAll("'", "''")}'`;

/** Préfixe historique (conservé uniquement pour la purge `detacherHoteSecondaireFinancement`). */
export const NAMESPACE_FINANCEMENT_JAMBE2 = 'j2';

/** Nom du schéma isolé du moteur de Financement unique pour un schéma hôte donné (`public` → `"Financement"`). */
export function schemaFinancementDe(hostSchema = 'public') {
  if (!hostSchema || hostSchema === 'public') return 'Financement';
  return `Financement_${hostSchema}`.slice(0, 63);
}

/** Adapte les références `"Financement".` d'un script SQL produit vers le schéma compagnon en base d'essai. */
export function adapterSqlFinancement(script, schemaFinancement) {
  if (!schemaFinancement || schemaFinancement === 'Financement') return script;
  return script.replaceAll('"Financement".', `${q(schemaFinancement)}.`);
}

/** Retourne les tables du schéma hôte (possédant `user_id`) qui alimentent une vue `M_EXT_0_*` via `pg_depend`. */
async function tablesAlimentantVue(client, hostSchema, viewName) {
  const { rows: [reg] } = await client.query('SELECT to_regclass($1)::oid AS oid', [`${q(hostSchema)}.${q(viewName)}`]);
  if (!reg?.oid) return [];
  const { rows } = await client.query(`
    WITH RECURSIVE dep(rel_oid) AS (
      SELECT $1::oid
      UNION
      SELECT d.refobjid
      FROM dep
      JOIN pg_rewrite w ON w.ev_class = dep.rel_oid
      JOIN pg_depend d ON (d.classid, d.objid, d.refclassid) = ('pg_rewrite'::regclass, w.oid, 'pg_class'::regclass)
        AND d.refobjid <> dep.rel_oid
    )
    SELECT DISTINCT c.relname::text AS table_name
    FROM dep
    JOIN pg_class c ON c.oid = dep.rel_oid AND c.relkind IN ('r', 'p')
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = $2
    WHERE EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped
    )
    ORDER BY 1
  `, [reg.oid, hostSchema]);
  return rows.map((r) => r.table_name);
}

/** Construit la requête SQL traduisant les 22 formules Forecast (`M_formulas` / `REG_parameters`) au contrat `F_formula_values`. */
function sourceFormulesAutonomeSql(host, avecReg) {
  const branches = FORMULES_DELEGUEES_FINANCEMENT.map(([cleFr, cleF, paires]) => {
    let sqlExpr = 'raw_sql';
    let exprTxt = 'raw_expr';
    for (const [fr, en] of paires) {
      sqlExpr = `replace(${sqlExpr}, ${lit(`{${fr}}`)}, ${lit(`{${en}}`)})`;
      exprTxt = `regexp_replace(${exprTxt}, ${lit(`\\y${fr}\\y`)}, ${lit(en)}, 'g')`;
    }
    const lectureSql = avecReg
      ? `coalesce(
          (SELECT mf."sql" FROM ${host}."REG_parameters" rp
           JOIN ${host}."M_formulas" mf ON mf.cle = ${lit(cleFr)} AND mf.formule = (rp.value #>> '{}')
           WHERE rp.key = ${lit(`calcul.${cleFr}`)} AND NOT rp."isDefault" LIMIT 1),
          (SELECT mf."sql" FROM ${host}."M_formulas" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)
        )`
      : `(SELECT mf."sql" FROM ${host}."M_formulas" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)`;
    const lectureExpr = avecReg
      ? `coalesce(
          (SELECT mf.formule FROM ${host}."REG_parameters" rp
           JOIN ${host}."M_formulas" mf ON mf.cle = ${lit(cleFr)} AND mf.formule = (rp.value #>> '{}')
           WHERE rp.key = ${lit(`calcul.${cleFr}`)} AND NOT rp."isDefault" LIMIT 1),
          (SELECT mf.formule FROM ${host}."M_formulas" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)
        )`
      : `(SELECT mf.formule FROM ${host}."M_formulas" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)`;
    return `SELECT ${lit(cleF)}::text AS key, (${exprTxt})::text AS expression, (${sqlExpr})::text AS sql
FROM (SELECT (${lectureExpr}) AS raw_expr, (${lectureSql}) AS raw_sql) x
WHERE raw_sql IS NOT NULL AND raw_expr IS NOT NULL`;
  });
  return `(\n${branches.join('\nUNION ALL\n')}\n) fm`;
}

/**
 * Génère l'intégralité du pont CLIENT dans `hostSchema` (JAMAIS dans `"Financement"`) :
 *   1. Miroirs synchrones des enveloppes/décisions/retours (`M_envelopes` → `"Financement"."F_envelopes"`, etc.) ;
 *   2. Alimentation des 6 boîtes d'entrée statiques (`F_links`, `F_movements`, `F_series`, `F_items`,
 *      `F_setting_values`, `F_formula_values`) au contrat exact du moteur ;
 *   3. Procédure `PROC_FN_preparer_resultats(profil, jour)` qui appelle `F_PROC_open_batch(..., 'store')` pour peupler
 *      les 6 tables de résultats `"Financement"."F_res_*"` (individuel + partagé).
 */
function scriptClientFinancementSql(hostSchema, schemaFinancement, {
  avecReg,
  avecRegProfil,
  avecMReglages,
  avecMFormules,
  tablesLinks,
  tablesItems,
  tablesMovements,
  tablesSeries,
  avecMqOperations,
  avecMbRecurrences,
}) {
  const host = q(hostSchema);
  const fsch = q(schemaFinancement);

  const envCols = [
    'id', 'user_id', 'revision', '"createdAt"', '"updatedAt"',
    '"targetType"', '"funderType"', '"funderId"', '"fundingSource"', '"amountCents"', '"allocationDate"', 'status',
    '"abandonedAt"', '"abandonReason"', 'shared',
    '"provisionPerPeriodCents"', '"provisionPeriods"', '"provisionStartKey"', '"provisionedCents"',
  ];
  const ruleCols = [
    'parent_id', '"taskFundingRequired"', '"taskCostMode"', '"hourlyRateCents"', 'essential', '"projectKind"',
    '"allowMultiplePendingOverruns"', '"overrunBillingMode"', '"overrunFundingSource"',
    '"allowZeroAllocation"', '"subItemReservationMode"', '"releaseOnInactive"',
  ];
  const abCols = [
    'parent_id', 'regime', '"allocationBeforeCents"', '"allocationAfterCents"', '"releasedCents"',
    '"cancelledOverrunCount"', '"trimmedOverrunId"', '"trimmedOverrunCents"', '"cancelledRequestCount"',
    '"refusedPendingOverrunCount"', '"cancelledReturnCount"', '"paidCents"', '"toPayCents"',
    '"cancelledEntries"', '"stoppedRecurrences"', '"cancelledRequests"', '"cancelledOverruns"',
  ];
  const ovrCols = [
    'id', 'user_id', 'revision', '"createdAt"', '"updatedAt"',
    '"envelopeId"', '"requestId"', '"requesterType"', '"requesterId"', '"periodKey"',
    '"amountCents"', 'status', 'reason', 'note', '"requestedAt"', '"decidedAt"', '"billingDate"', '"billedAt"', '"cancelledAt"',
    'shared', '"allowConcurrent"', '"requestedBy"', '"decidedBy"', '"decisionNote"',
  ];
  const reqCols = [
    'id', 'user_id', 'revision', '"createdAt"', '"updatedAt"',
    '"envelopeId"', '"overrunId"', '"requesterType"', '"requesterId"',
    '"amountCents"', 'status', 'reason', 'note', '"requestedAt"', '"decidedAt"', 'shared',
  ];
  const retCols = [
    'id', 'user_id', 'revision', '"createdAt"', '"updatedAt"',
    '"envelopeId"', '"sourceType"', '"sourceId"', 'label', '"amountCents"', 'cadence',
    '"createdEntryType"', '"createdEntryId"', '"triggeredAt"', '"cancelledAt"', 'shared',
  ];
  const updSet = (cols, skip) => cols.filter((c) => !skip.includes(c)).map((c) => `${c} = EXCLUDED.${c}`).join(', ');
  const valsOf = (prefix, cols, overrides = {}) => cols.map((c) => overrides[c] ?? `${prefix}.${c}`).join(', ');

  const envOv = (p) => ({
    user_id: `coalesce(${p}.user_id, '')`,
    revision: `coalesce(${p}.revision, 1)`,
    status: `coalesce(${p}.status, 'active')`,
  });
  const ovrOv = (p) => ({
    user_id: `coalesce(${p}.user_id, '')`,
    revision: `coalesce(${p}.revision, 1)`,
    status: `coalesce(${p}.status, 'pending')`,
  });
  const reqOv = (p) => ({
    user_id: `coalesce(${p}.user_id, '')`,
    revision: `coalesce(${p}.revision, 1)`,
    status: `coalesce(${p}.status, 'pending')`,
  });
  const retOv = (p) => ({
    user_id: `coalesce(${p}.user_id, '')`,
    revision: `coalesce(${p}.revision, 1)`,
  });

  // Générateur de déclencheurs statement-level par profil (transition tables NEW TABLE / OLD TABLE).
  const triggersProfilPour = (tables, suffixe) => tables.map((tbl) => `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_${suffixe}_ins" ON ${host}.${q(tbl)};
CREATE TRIGGER "TRIG_AFT_FN_sync_${suffixe}_ins" AFTER INSERT ON ${host}.${q(tbl)}
  REFERENCING NEW TABLE AS fn_new FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_${suffixe}_ins"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_${suffixe}_upd" ON ${host}.${q(tbl)};
CREATE TRIGGER "TRIG_AFT_FN_sync_${suffixe}_upd" AFTER UPDATE ON ${host}.${q(tbl)}
  REFERENCING OLD TABLE AS fn_old NEW TABLE AS fn_new FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_${suffixe}_upd"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_${suffixe}_del" ON ${host}.${q(tbl)};
CREATE TRIGGER "TRIG_AFT_FN_sync_${suffixe}_del" AFTER DELETE ON ${host}.${q(tbl)}
  REFERENCING OLD TABLE AS fn_old FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_${suffixe}_del"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_${suffixe}_trunc" ON ${host}.${q(tbl)};
CREATE TRIGGER "TRIG_AFT_FN_sync_${suffixe}_trunc" AFTER TRUNCATE ON ${host}.${q(tbl)}
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_${suffixe}_trunc"();`).join('\n');

  const autresMovements = tablesMovements.filter((t) => !(avecMqOperations && t === 'MQ_operations'));
  const autresSeries = tablesSeries.filter((t) => !(avecMbRecurrences && t === 'MB_recurrences'));

  const sqlSyncSettings = avecMReglages ? `
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_settings"() LANGUAGE plpgsql AS $fn$
DECLARE
  v_global jsonb;
BEGIN
  ${avecReg
    ? `SELECT coalesce(r.value, reg.origine) INTO v_global
       FROM ${host}."M_settings" reg
       LEFT JOIN ${host}."REG_parameters" r ON r.key = reg.cle AND NOT r."isDefault"
       WHERE reg.cle = 'seuil.horizon.engage' LIMIT 1;`
    : `SELECT reg.origine INTO v_global FROM ${host}."M_settings" reg WHERE reg.cle = 'seuil.horizon.engage' LIMIT 1;`}
  DELETE FROM ${fsch}."F_setting_values" WHERE key = 'time.horizonDays';
  IF v_global IS NOT NULL THEN
    INSERT INTO ${fsch}."F_setting_values" (user_id, key, value)
    VALUES ('*', 'time.horizonDays', v_global)
    ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value;
  END IF;
  ${avecRegProfil ? `
  INSERT INTO ${fsch}."F_setting_values" (user_id, key, value)
  SELECT split_part(pp.id, '~', 1), 'time.horizonDays', pp.value
  FROM ${host}."REG_profile_parameters" pp
  WHERE pp.id LIKE '%~seuil.horizon.engage'
    AND split_part(pp.id, '~', 1) <> ''
    AND pp.value IS NOT NULL
    AND jsonb_typeof(pp.value) <> 'null'
  ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value;` : ''}
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_settings"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimentation de la boîte d'entrée ${fsch}."F_setting_values" (tracé par M_FUNC_sql_graph)
  CALL ${host}."PROC_FN_sync_settings"();
  RETURN NULL;
END $fn$;
` : `
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_settings"() LANGUAGE plpgsql AS $fn$
BEGIN NULL; END $fn$;
`;

  const sqlSyncFormulas = avecMFormules ? `
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_formulas"() LANGUAGE plpgsql AS $fn$
BEGIN
  INSERT INTO ${fsch}."F_formula_values" (key, expression, sql)
  SELECT fm.key, fm.expression, fm.sql
  FROM ${sourceFormulesAutonomeSql(host, avecReg)}
  ON CONFLICT (key) DO UPDATE
    SET expression = EXCLUDED.expression, sql = EXCLUDED.sql
    WHERE ${fsch}."F_formula_values".sql IS DISTINCT FROM EXCLUDED.sql
       OR ${fsch}."F_formula_values".expression IS DISTINCT FROM EXCLUDED.expression;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_formulas"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimentation de la boîte d'entrée ${fsch}."F_formula_values" (déclenche F_TRIG_recompile côté moteur)
  CALL ${host}."PROC_FN_sync_formulas"();
  RETURN NULL;
END $fn$;
` : `
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_formulas"() LANGUAGE plpgsql AS $fn$
BEGIN NULL; END $fn$;
`;

  return `
-- =============================================================================================================
-- PONT CLIENT JAMBE 1 (${host}) → MOTEUR AUTONOME DE FINANCEMENT (${fsch})
-- Aucun objet dans ${fsch} ne référence ${host} : 100 % des entrées sont poussées par le client au contrat F_*.
-- =============================================================================================================

-- 1. Procédures d'alimentation des 4 boîtes d'entrée statiques (F_links, F_movements, F_series, F_items)
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_links"(p_profil text DEFAULT NULL) LANGUAGE plpgsql AS $fn$
BEGIN
  IF to_regclass(${lit(`${host}."M_EXT_0_envelope_links"`)}) IS NULL THEN RETURN; END IF;
  IF p_profil IS NULL THEN
    DELETE FROM ${fsch}."F_links";
    INSERT INTO ${fsch}."F_links" (user_id, envelope_id, container_id)
    SELECT l.user_id, l.enveloppe_id, l.conteneur_id
    FROM ${host}."M_EXT_0_envelope_links" l
    WHERE l.user_id IS NOT NULL AND l.conteneur_id IS NOT NULL
    ON CONFLICT (user_id, container_id) DO UPDATE SET envelope_id = EXCLUDED.envelope_id;
  ELSE
    DELETE FROM ${fsch}."F_links" WHERE user_id = p_profil;
    INSERT INTO ${fsch}."F_links" (user_id, envelope_id, container_id)
    SELECT l.user_id, l.enveloppe_id, l.conteneur_id
    FROM ${host}."M_EXT_0_envelope_links" l
    WHERE l.user_id = p_profil AND l.conteneur_id IS NOT NULL
    ON CONFLICT (user_id, container_id) DO UPDATE SET envelope_id = EXCLUDED.envelope_id;
  END IF;
END $fn$;

CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_items"(p_profil text DEFAULT NULL) LANGUAGE plpgsql AS $fn$
BEGIN
  IF to_regclass(${lit(`${host}."M_EXT_0_items"`)}) IS NULL THEN RETURN; END IF;
  IF p_profil IS NULL THEN
    DELETE FROM ${fsch}."F_items";
    INSERT INTO ${fsch}."F_items" (user_id, envelope_id, item_type, item_id, share_cents, planned_units, spent_units, done, stored_gauge_cents, stored_spent_cents)
    SELECT e.user_id, e.enveloppe_id, e.element_type, e.element_id, e.part_allouee, e.unite_prevue, e.unite_passee, coalesce(e.termine, false), e.jauge_stockee, e.depense_stockee
    FROM ${host}."M_EXT_0_items" e
    WHERE e.user_id IS NOT NULL AND e.enveloppe_id IS NOT NULL AND e.element_id IS NOT NULL
    ON CONFLICT (user_id, envelope_id, item_id) DO UPDATE SET
      item_type = EXCLUDED.item_type, share_cents = EXCLUDED.share_cents, planned_units = EXCLUDED.planned_units,
      spent_units = EXCLUDED.spent_units, done = EXCLUDED.done, stored_gauge_cents = EXCLUDED.stored_gauge_cents,
      stored_spent_cents = EXCLUDED.stored_spent_cents;
  ELSE
    DELETE FROM ${fsch}."F_items" WHERE user_id = p_profil;
    INSERT INTO ${fsch}."F_items" (user_id, envelope_id, item_type, item_id, share_cents, planned_units, spent_units, done, stored_gauge_cents, stored_spent_cents)
    SELECT e.user_id, e.enveloppe_id, e.element_type, e.element_id, e.part_allouee, e.unite_prevue, e.unite_passee, coalesce(e.termine, false), e.jauge_stockee, e.depense_stockee
    FROM ${host}."M_EXT_0_items" e
    WHERE e.user_id = p_profil AND e.enveloppe_id IS NOT NULL AND e.element_id IS NOT NULL
    ON CONFLICT (user_id, envelope_id, item_id) DO UPDATE SET
      item_type = EXCLUDED.item_type, share_cents = EXCLUDED.share_cents, planned_units = EXCLUDED.planned_units,
      spent_units = EXCLUDED.spent_units, done = EXCLUDED.done, stored_gauge_cents = EXCLUDED.stored_gauge_cents,
      stored_spent_cents = EXCLUDED.stored_spent_cents;
  END IF;
END $fn$;

CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_movements"(p_profil text DEFAULT NULL) LANGUAGE plpgsql AS $fn$
BEGIN
  IF to_regclass(${lit(`${host}."M_EXT_0_movements"`)}) IS NULL THEN RETURN; END IF;
  IF p_profil IS NULL THEN
    DELETE FROM ${fsch}."F_movements";
    INSERT INTO ${fsch}."F_movements" (
      user_id, id, container_id, target_id, item_type, item_id, direction, flow_kind,
      amount_cents, planned_amount_cents, imputation_date, effective_date,
      settled, counted, shared, funding_source, series_id, occurrence_date
    )
    SELECT m.user_id, m.id, m.conteneur_id, m.cible_id, m.element_type, m.element_id, m.sens,
           CASE WHEN m.sorte_flux = 'alimentation' THEN 'funding' ELSE 'spending' END,
           m.montant, m.montant_prevu, m.date_imputation, m.date_effective,
           coalesce(m.regle, false), coalesce(m.compte, false), coalesce(m.partage, false),
           m.source_financement, m.serie_id, m.occurrence_date
    FROM ${host}."M_EXT_0_movements" m
    WHERE m.user_id IS NOT NULL AND m.id IS NOT NULL
    ON CONFLICT (user_id, id) DO UPDATE SET
      container_id = EXCLUDED.container_id, target_id = EXCLUDED.target_id, item_type = EXCLUDED.item_type,
      item_id = EXCLUDED.item_id, direction = EXCLUDED.direction, flow_kind = EXCLUDED.flow_kind,
      amount_cents = EXCLUDED.amount_cents, planned_amount_cents = EXCLUDED.planned_amount_cents,
      imputation_date = EXCLUDED.imputation_date, effective_date = EXCLUDED.effective_date,
      settled = EXCLUDED.settled, counted = EXCLUDED.counted, shared = EXCLUDED.shared,
      funding_source = EXCLUDED.funding_source, series_id = EXCLUDED.series_id, occurrence_date = EXCLUDED.occurrence_date;
  ELSE
    DELETE FROM ${fsch}."F_movements" WHERE user_id = p_profil;
    INSERT INTO ${fsch}."F_movements" (
      user_id, id, container_id, target_id, item_type, item_id, direction, flow_kind,
      amount_cents, planned_amount_cents, imputation_date, effective_date,
      settled, counted, shared, funding_source, series_id, occurrence_date
    )
    SELECT m.user_id, m.id, m.conteneur_id, m.cible_id, m.element_type, m.element_id, m.sens,
           CASE WHEN m.sorte_flux = 'alimentation' THEN 'funding' ELSE 'spending' END,
           m.montant, m.montant_prevu, m.date_imputation, m.date_effective,
           coalesce(m.regle, false), coalesce(m.compte, false), coalesce(m.partage, false),
           m.source_financement, m.serie_id, m.occurrence_date
    FROM ${host}."M_EXT_0_movements" m
    WHERE m.user_id = p_profil AND m.id IS NOT NULL
    ON CONFLICT (user_id, id) DO UPDATE SET
      container_id = EXCLUDED.container_id, target_id = EXCLUDED.target_id, item_type = EXCLUDED.item_type,
      item_id = EXCLUDED.item_id, direction = EXCLUDED.direction, flow_kind = EXCLUDED.flow_kind,
      amount_cents = EXCLUDED.amount_cents, planned_amount_cents = EXCLUDED.planned_amount_cents,
      imputation_date = EXCLUDED.imputation_date, effective_date = EXCLUDED.effective_date,
      settled = EXCLUDED.settled, counted = EXCLUDED.counted, shared = EXCLUDED.shared,
      funding_source = EXCLUDED.funding_source, series_id = EXCLUDED.series_id, occurrence_date = EXCLUDED.occurrence_date;
  END IF;
END $fn$;

CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_series"(p_profil text DEFAULT NULL) LANGUAGE plpgsql AS $fn$
BEGIN
  IF to_regclass(${lit(`${host}."M_EXT_0_series"`)}) IS NULL THEN RETURN; END IF;
  IF p_profil IS NULL THEN
    DELETE FROM ${fsch}."F_series";
    INSERT INTO ${fsch}."F_series" (
      user_id, id, container_id, item_type, item_id, direction, amount_cents,
      cadence, start_date, end_date, cancelled_on, funding_source
    )
    SELECT s.user_id, s.id, s.conteneur_id, s.element_type, s.element_id, s.sens, s.montant,
           s.cadence, s.date_debut, s.date_fin, s.annulee, s.source_financement
    FROM ${host}."M_EXT_0_series" s
    WHERE s.user_id IS NOT NULL AND s.id IS NOT NULL
    ON CONFLICT (user_id, id) DO UPDATE SET
      container_id = EXCLUDED.container_id, item_type = EXCLUDED.item_type, item_id = EXCLUDED.item_id,
      direction = EXCLUDED.direction, amount_cents = EXCLUDED.amount_cents, cadence = EXCLUDED.cadence,
      start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, cancelled_on = EXCLUDED.cancelled_on,
      funding_source = EXCLUDED.funding_source;
  ELSE
    DELETE FROM ${fsch}."F_series" WHERE user_id = p_profil;
    INSERT INTO ${fsch}."F_series" (
      user_id, id, container_id, item_type, item_id, direction, amount_cents,
      cadence, start_date, end_date, cancelled_on, funding_source
    )
    SELECT s.user_id, s.id, s.conteneur_id, s.element_type, s.element_id, s.sens, s.montant,
           s.cadence, s.date_debut, s.date_fin, s.annulee, s.source_financement
    FROM ${host}."M_EXT_0_series" s
    WHERE s.user_id = p_profil AND s.id IS NOT NULL
    ON CONFLICT (user_id, id) DO UPDATE SET
      container_id = EXCLUDED.container_id, item_type = EXCLUDED.item_type, item_id = EXCLUDED.item_id,
      direction = EXCLUDED.direction, amount_cents = EXCLUDED.amount_cents, cadence = EXCLUDED.cadence,
      start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, cancelled_on = EXCLUDED.cancelled_on,
      funding_source = EXCLUDED.funding_source;
  END IF;
END $fn$;

${sqlSyncSettings}
${sqlSyncFormulas}

-- 2. Déclencheurs d'alimentation des 4 boîtes d'entrée statiques (100 % côté hôte ${host})
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_links_ins"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_links"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_new WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_links"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_links_upd"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_links"
  FOR v_uid IN SELECT DISTINCT user_id FROM (SELECT user_id FROM fn_old UNION SELECT user_id FROM fn_new) u WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_links"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_links_del"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_links"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_old WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_links"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_links_trunc"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimente ${fsch}."F_links"
  CALL ${host}."PROC_FN_sync_links"(NULL);
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_items_ins"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_items"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_new WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_items"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_items_upd"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_items"
  FOR v_uid IN SELECT DISTINCT user_id FROM (SELECT user_id FROM fn_old UNION SELECT user_id FROM fn_new) u WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_items"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_items_del"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_items"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_old WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_items"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_items_trunc"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimente ${fsch}."F_items"
  CALL ${host}."PROC_FN_sync_items"(NULL);
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_movements_ins"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_movements"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_new WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_movements"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_movements_upd"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_movements"
  FOR v_uid IN SELECT DISTINCT user_id FROM (SELECT user_id FROM fn_old UNION SELECT user_id FROM fn_new) u WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_movements"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_movements_del"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_movements"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_old WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_movements"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_movements_trunc"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimente ${fsch}."F_movements"
  CALL ${host}."PROC_FN_sync_movements"(NULL);
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_series_ins"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_series"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_new WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_series"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_series_upd"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_series"
  FOR v_uid IN SELECT DISTINCT user_id FROM (SELECT user_id FROM fn_old UNION SELECT user_id FROM fn_new) u WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_series"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_series_del"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_uid text;
BEGIN
  -- Alimente ${fsch}."F_series"
  FOR v_uid IN SELECT DISTINCT user_id FROM fn_old WHERE user_id IS NOT NULL LOOP
    CALL ${host}."PROC_FN_sync_series"(v_uid);
  END LOOP;
  RETURN NULL;
END $fn$;
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_series_trunc"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  -- Alimente ${fsch}."F_series"
  CALL ${host}."PROC_FN_sync_series"(NULL);
  RETURN NULL;
END $fn$;

${avecMqOperations ? `
-- Voie rapide O(1) par ligne pour MQ_operations → ${fsch}."F_movements"
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_mq_operations"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.user_id IS NOT NULL THEN
      DELETE FROM ${fsch}."F_movements" WHERE user_id = OLD.user_id AND id = OLD.id;
    END IF;
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id AND OLD.user_id IS NOT NULL THEN
    DELETE FROM ${fsch}."F_movements" WHERE user_id = OLD.user_id AND id = OLD.id;
  END IF;
  IF NEW.user_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO ${fsch}."F_movements" (
    user_id, id, container_id, target_id, item_type, item_id, direction, flow_kind,
    amount_cents, planned_amount_cents, imputation_date, effective_date,
    settled, counted, shared, funding_source, series_id, occurrence_date
  ) VALUES (
    NEW.user_id, NEW.id, NEW."budgetId",
    CASE WHEN NEW.shared AND NEW.nature IN ('depense', 'versement') THEN NEW."projectRef" END,
    CASE WHEN NEW."lineRef" IS NOT NULL THEN 'ligne' WHEN NEW."taskId" IS NOT NULL THEN 'task' END,
    coalesce(NEW."lineRef", NEW."taskId"),
    NEW.direction,
    CASE WHEN NEW.shared AND NEW.nature = 'versement' THEN 'funding' ELSE 'spending' END,
    NEW."realizedAmountCents", NEW."amountCents",
    coalesce(NEW."accountingDate", NEW."realizedDate"), NEW."realizedDate",
    (NEW.status = 'realized'), (NEW.status IN ('planned', 'realized')), coalesce(NEW.shared, false),
    CASE WHEN NEW.shared AND NEW.nature = 'versement' THEN 'cagnotte' ELSE coalesce(NEW."fundingSource", NEW."plannedFundingSource") END,
    NEW."recurrenceId", NEW."occurrenceDate"
  )
  ON CONFLICT (user_id, id) DO UPDATE SET
    container_id = EXCLUDED.container_id, target_id = EXCLUDED.target_id, item_type = EXCLUDED.item_type,
    item_id = EXCLUDED.item_id, direction = EXCLUDED.direction, flow_kind = EXCLUDED.flow_kind,
    amount_cents = EXCLUDED.amount_cents, planned_amount_cents = EXCLUDED.planned_amount_cents,
    imputation_date = EXCLUDED.imputation_date, effective_date = EXCLUDED.effective_date,
    settled = EXCLUDED.settled, counted = EXCLUDED.counted, shared = EXCLUDED.shared,
    funding_source = EXCLUDED.funding_source, series_id = EXCLUDED.series_id, occurrence_date = EXCLUDED.occurrence_date;
  RETURN NULL;
END $fn$;

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_mq_operations" ON ${host}."MQ_operations";
CREATE TRIGGER "TRIG_AFT_FN_sync_mq_operations" AFTER INSERT OR UPDATE OR DELETE ON ${host}."MQ_operations"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_mq_operations"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_mq_operations_trunc" ON ${host}."MQ_operations";
CREATE TRIGGER "TRIG_AFT_FN_sync_mq_operations_trunc" AFTER TRUNCATE ON ${host}."MQ_operations"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_movements_trunc"();
` : ''}

${avecMbRecurrences ? `
-- Voie rapide O(1) par ligne pour MB_recurrences → ${fsch}."F_series"
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_sync_mb_recurrences"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.user_id IS NOT NULL THEN
      DELETE FROM ${fsch}."F_series" WHERE user_id = OLD.user_id AND id = OLD.id;
    END IF;
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id AND OLD.user_id IS NOT NULL THEN
    DELETE FROM ${fsch}."F_series" WHERE user_id = OLD.user_id AND id = OLD.id;
  END IF;
  IF NEW.user_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO ${fsch}."F_series" (
    user_id, id, container_id, item_type, item_id, direction, amount_cents,
    cadence, start_date, end_date, cancelled_on, funding_source
  ) VALUES (
    NEW.user_id, NEW.id, NEW."budgetId",
    CASE WHEN NEW."taskId" IS NOT NULL THEN 'task'::text END, NEW."taskId",
    NEW.direction, NEW."amountCents", NEW.cadence, NEW."firstDate", NEW."endDate", NEW."cancelledAt", NULL::text
  )
  ON CONFLICT (user_id, id) DO UPDATE SET
    container_id = EXCLUDED.container_id, item_type = EXCLUDED.item_type, item_id = EXCLUDED.item_id,
    direction = EXCLUDED.direction, amount_cents = EXCLUDED.amount_cents, cadence = EXCLUDED.cadence,
    start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, cancelled_on = EXCLUDED.cancelled_on,
    funding_source = EXCLUDED.funding_source;
  RETURN NULL;
END $fn$;

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_mb_recurrences" ON ${host}."MB_recurrences";
CREATE TRIGGER "TRIG_AFT_FN_sync_mb_recurrences" AFTER INSERT OR UPDATE OR DELETE ON ${host}."MB_recurrences"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_mb_recurrences"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_mb_recurrences_trunc" ON ${host}."MB_recurrences";
CREATE TRIGGER "TRIG_AFT_FN_sync_mb_recurrences_trunc" AFTER TRUNCATE ON ${host}."MB_recurrences"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_series_trunc"();
` : ''}

${triggersProfilPour(tablesLinks, 'links')}
${triggersProfilPour(tablesItems, 'items')}
${triggersProfilPour(autresMovements, 'movements')}
${triggersProfilPour(autresSeries, 'series')}

${avecMReglages ? `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_settings_reglages" ON ${host}."M_settings";
CREATE TRIGGER "TRIG_AFT_FN_sync_settings_reglages" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${host}."M_settings"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_settings"();` : ''}
${avecMReglages && avecReg ? `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_settings_params" ON ${host}."REG_parameters";
CREATE TRIGGER "TRIG_AFT_FN_sync_settings_params" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${host}."REG_parameters"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_settings"();` : ''}
${avecMReglages && avecRegProfil ? `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_settings_profile" ON ${host}."REG_profile_parameters";
CREATE TRIGGER "TRIG_AFT_FN_sync_settings_profile" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${host}."REG_profile_parameters"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_settings"();` : ''}
${avecMFormules ? `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_recompile_formules" ON ${host}."M_formulas";
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_formulas_mf" ON ${host}."M_formulas";
CREATE TRIGGER "TRIG_AFT_FN_sync_formulas_mf" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${host}."M_formulas"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_formulas"();` : ''}
${avecMFormules && avecReg ? `
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_recompile_reg_formules" ON ${host}."REG_parameters";
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_sync_formulas_reg" ON ${host}."REG_parameters";
CREATE TRIGGER "TRIG_AFT_FN_sync_formulas_reg" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${host}."REG_parameters"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_sync_formulas"();` : ''}
DROP FUNCTION IF EXISTS ${host}."FUNC_FN_trig_recompile_moteur"();

-- 3. Miroirs synchrones des objets enveloppes/décisions/retours (${host} → ${fsch})
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_enveloppes"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelopes" WHERE id = OLD.id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelopes" (${envCols.join(', ')})
  VALUES (${valsOf('NEW', envCols, envOv('NEW'))})
  ON CONFLICT (id) DO UPDATE SET ${updSet(envCols, ['id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_regles"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelope_rules" WHERE parent_id = OLD.parent_id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelope_rules" (${ruleCols.join(', ')})
  VALUES (${valsOf('NEW', ruleCols)})
  ON CONFLICT (parent_id) DO UPDATE SET ${updSet(ruleCols, ['parent_id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_sources"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    DELETE FROM ${fsch}."F_envelope_sources" WHERE parent_id = OLD.parent_id AND source = OLD.source;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    INSERT INTO ${fsch}."F_envelope_sources" (parent_id, source, "amountCents")
    VALUES (NEW.parent_id, NEW.source, NEW."amountCents")
    ON CONFLICT (parent_id, source) DO UPDATE SET "amountCents" = EXCLUDED."amountCents";
  END IF;
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_abandons"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelope_abandonments" WHERE parent_id = OLD.parent_id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelope_abandonments" (${abCols.join(', ')})
  VALUES (${valsOf('NEW', abCols)})
  ON CONFLICT (parent_id) DO UPDATE SET ${updSet(abCols, ['parent_id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_depassements"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelope_overruns" WHERE id = OLD.id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelope_overruns" (${ovrCols.join(', ')})
  VALUES (${valsOf('NEW', ovrCols, ovrOv('NEW'))})
  ON CONFLICT (id) DO UPDATE SET ${updSet(ovrCols, ['id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_demandes"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelope_requests" WHERE id = OLD.id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelope_requests" (${reqCols.join(', ')})
  VALUES (${valsOf('NEW', reqCols, reqOv('NEW'))})
  ON CONFLICT (id) DO UPDATE SET ${updSet(reqCols, ['id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_retours"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelope_returns" WHERE id = OLD.id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelope_returns" (${retCols.join(', ')})
  VALUES (${valsOf('NEW', retCols, retOv('NEW'))})
  ON CONFLICT (id) DO UPDATE SET ${updSet(retCols, ['id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  EXECUTE format('DELETE FROM %I.%I WHERE %I NOT LIKE ''%%::%%''', ${lit(schemaFinancement)}, TG_ARGV[0], TG_ARGV[1]);
  RETURN NULL;
END $fn$;

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_enveloppes" ON ${host}."M_envelopes";
CREATE TRIGGER "TRIG_AFT_FN_miroir_enveloppes" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelopes"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_enveloppes"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_enveloppes" ON ${host}."M_envelopes";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_enveloppes" AFTER TRUNCATE ON ${host}."M_envelopes"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelopes', 'id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_regles" ON ${host}."FN_envelope_rules";
CREATE TRIGGER "TRIG_AFT_FN_miroir_regles" AFTER INSERT OR UPDATE OR DELETE ON ${host}."FN_envelope_rules"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_regles"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_regles" ON ${host}."FN_envelope_rules";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_regles" AFTER TRUNCATE ON ${host}."FN_envelope_rules"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_rules', 'parent_id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_sources" ON ${host}."M_envelope_sources";
CREATE TRIGGER "TRIG_AFT_FN_miroir_sources" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_sources"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_sources"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_sources" ON ${host}."M_envelope_sources";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_sources" AFTER TRUNCATE ON ${host}."M_envelope_sources"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_sources', 'parent_id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_abandons" ON ${host}."M_envelope_abandonments";
CREATE TRIGGER "TRIG_AFT_FN_miroir_abandons" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_abandonments"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_abandons"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_abandons" ON ${host}."M_envelope_abandonments";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_abandons" AFTER TRUNCATE ON ${host}."M_envelope_abandonments"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_abandonments', 'parent_id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_depassements" ON ${host}."M_envelope_overruns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_depassements" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_overruns"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_depassements"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_depassements" ON ${host}."M_envelope_overruns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_depassements" AFTER TRUNCATE ON ${host}."M_envelope_overruns"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_overruns', 'id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_demandes" ON ${host}."M_envelope_requests";
CREATE TRIGGER "TRIG_AFT_FN_miroir_demandes" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_requests"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_demandes"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_demandes" ON ${host}."M_envelope_requests";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_demandes" AFTER TRUNCATE ON ${host}."M_envelope_requests"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_requests', 'id');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_retours" ON ${host}."M_envelope_returns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_retours" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_returns"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_retours"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_retours" ON ${host}."M_envelope_returns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_retours" AFTER TRUNCATE ON ${host}."M_envelope_returns"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_returns', 'id');

-- 4. Procédure d'alimentation complète + matérialisation des 6 tables de résultats ${fsch}."F_res_*"
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_sync_tout"(p_profil text DEFAULT NULL) LANGUAGE plpgsql AS $fn$
BEGIN
  IF p_profil IS NULL THEN
    INSERT INTO ${fsch}."F_envelopes" (${envCols.join(', ')})
    SELECT ${valsOf('e', envCols, envOv('e'))} FROM ${host}."M_envelopes" e
    ON CONFLICT (id) DO UPDATE SET ${updSet(envCols, ['id'])};

    INSERT INTO ${fsch}."F_envelope_rules" (${ruleCols.join(', ')})
    SELECT ${valsOf('r', ruleCols)} FROM ${host}."FN_envelope_rules" r
    ON CONFLICT (parent_id) DO UPDATE SET ${updSet(ruleCols, ['parent_id'])};

    INSERT INTO ${fsch}."F_envelope_sources" (parent_id, source, "amountCents")
    SELECT s.parent_id, s.source, s."amountCents" FROM ${host}."M_envelope_sources" s
    ON CONFLICT (parent_id, source) DO UPDATE SET "amountCents" = EXCLUDED."amountCents";

    INSERT INTO ${fsch}."F_envelope_abandonments" (${abCols.join(', ')})
    SELECT ${valsOf('a', abCols)} FROM ${host}."M_envelope_abandonments" a
    ON CONFLICT (parent_id) DO UPDATE SET ${updSet(abCols, ['parent_id'])};

    INSERT INTO ${fsch}."F_envelope_overruns" (${ovrCols.join(', ')})
    SELECT ${valsOf('o', ovrCols, ovrOv('o'))} FROM ${host}."M_envelope_overruns" o
    ON CONFLICT (id) DO UPDATE SET ${updSet(ovrCols, ['id'])};

    INSERT INTO ${fsch}."F_envelope_requests" (${reqCols.join(', ')})
    SELECT ${valsOf('q', reqCols, reqOv('q'))} FROM ${host}."M_envelope_requests" q
    ON CONFLICT (id) DO UPDATE SET ${updSet(reqCols, ['id'])};

    INSERT INTO ${fsch}."F_envelope_returns" (${retCols.join(', ')})
    SELECT ${valsOf('t', retCols, retOv('t'))} FROM ${host}."M_envelope_returns" t
    ON CONFLICT (id) DO UPDATE SET ${updSet(retCols, ['id'])};
  END IF;

  CALL ${host}."PROC_FN_sync_links"(p_profil);
  CALL ${host}."PROC_FN_sync_items"(p_profil);
  CALL ${host}."PROC_FN_sync_movements"(p_profil);
  CALL ${host}."PROC_FN_sync_series"(p_profil);
  CALL ${host}."PROC_FN_sync_settings"();
  CALL ${host}."PROC_FN_sync_formulas"();
END $fn$;

-- Déclenche le moteur autonome (${fsch}."F_PROC_open_batch", mode 'store') pour mettre à jour les 6 tables
-- de résultats ${fsch}."F_res_*" (no-op O(1) via F_fingerprints quand rien n'a changé).
CREATE OR REPLACE PROCEDURE ${host}."PROC_FN_preparer_resultats"(p_profil text, p_jour date) LANGUAGE plpgsql AS $fn$
DECLARE
  v_opened jsonb;
BEGIN
  IF p_profil IS NULL OR p_profil = '' THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM ${fsch}."F_envelopes" WHERE user_id = p_profil)
     AND NOT EXISTS (SELECT 1 FROM ${fsch}."F_fingerprints" WHERE user_id = p_profil) THEN
    RETURN;
  END IF;
  CALL ${fsch}."F_PROC_open_batch"(p_profil, p_jour, NULL, 'store', true, v_opened, false);
  IF EXISTS (SELECT 1 FROM ${fsch}."F_envelopes" WHERE user_id = p_profil AND coalesce(shared, false)) THEN
    CALL ${fsch}."F_PROC_open_batch"(p_profil, p_jour, ARRAY['envelopes','items','balances','sources','settlements'], 'store', true, v_opened, true);
  END IF;
END $fn$;

-- 5. Alimentation initiale (installation neuve ou mise à jour)
CALL ${host}."PROC_FN_sync_tout"(NULL);
`;
}

/** Installe le pont client (boîtes d'entrée + miroirs + PROC_FN_preparer_resultats) dans `hostSchema`. */
async function installerPontClientHote(client, { hostSchema, schemaFinancement, tables = null }) {
  const presentes = new Set(
    tables ?? (await client.query(`SELECT table_name FROM ${q(hostSchema)}."M_tables"`)).rows.map((r) => r.table_name),
  );
  const tablesLinks = await tablesAlimentantVue(client, hostSchema, 'M_EXT_0_envelope_links');
  const tablesItems = await tablesAlimentantVue(client, hostSchema, 'M_EXT_0_items');
  const tablesMovements = await tablesAlimentantVue(client, hostSchema, 'M_EXT_0_movements');
  const tablesSeries = await tablesAlimentantVue(client, hostSchema, 'M_EXT_0_series');
  const { rows: [hasReglages] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(hostSchema)}."M_settings"`]);
  const { rows: [hasFormules] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(hostSchema)}."M_formulas"`]);

  await client.query(scriptClientFinancementSql(hostSchema, schemaFinancement, {
    avecReg: presentes.has('REG_parameters'),
    avecRegProfil: presentes.has('REG_profile_parameters'),
    avecMReglages: Boolean(hasReglages?.ok),
    avecMFormules: Boolean(hasFormules?.ok),
    tablesLinks,
    tablesItems,
    tablesMovements,
    tablesSeries,
    avecMqOperations: presentes.has('MQ_operations'),
    avecMbRecurrences: presentes.has('MB_recurrences'),
  }));
}

/**
 * Installe le Moteur de Financement en mode 100 % HERMÉTIQUE (`F_EXT_sql: []`, `sensors: true`) dans son schéma
 * dédié, puis branche le pont client côté `hostSchema` (boîtes d'entrée statiques `F_*` + `PROC_FN_preparer_resultats`).
 * Sans table `M_envelopes` dans `hostSchema`, ne fait rien.
 */
export async function installerFinancement(client, { hostSchema = 'public', tables }) {
  const presentes = new Set(tables);
  if (!presentes.has('M_envelopes')) return null;
  const schema = schemaFinancementDe(hostSchema);
  const assembly = assemblerFinancementAutonome();
  const installed = await f_install(client, {
    assembly,
    schema,
    sensors: true,
    transaction: false,
    force: true,
  });
  await installerPontClientHote(client, { hostSchema, schemaFinancement: schema, tables });
  return { schema, version: installed.version, hermetique: true };
}

/**
 * Remet à niveau, dans la transaction de l'appelant, le schéma Financement de `hostSchema` quand sa version installée n'est pas celle
 * du code. Les données sont gardées ; l'hôte renvoie ensuite ses réglages et ses formules. Rend une ligne par schéma changé.
 */
export async function remettreFinancementANiveau(client, hostSchema = 'public') {
  const schema = schemaFinancementDe(hostSchema);
  if (!await f_installedVersion(client, schema)) return [];
  const { previous, version, changed } = await f_install(client, { assembly: assemblerFinancementAutonome(), schema, sensors: true, transaction: false });
  if (!changed) return [];
  for (const nom of ['PROC_FN_sync_settings', 'PROC_FN_sync_formulas']) {
    const procedure = `${q(hostSchema)}.${q(nom)}()`;
    const { rows: [connue] } = await client.query('SELECT to_regprocedure($1) IS NOT NULL AS oui', [procedure]);
    if (connue.oui) await client.query(`CALL ${procedure}`);
  }
  return [{ schema, previous, version }];
}

/**
 * Installe ou met à niveau de manière autonome le schéma `"Financement"` (utilisable même sans Jambe 1 ni Jambe 2
 * pour une maintenance / réinstallation à chaud du serveur Financement :3440).
 */
export async function installerFinancementAutonome(client, {
  schema = 'Financement',
  force = false,
  hostSchema = 'public',
  synchroniserHote = true,
  nu = false,
} = {}) {
  const assembly = assemblerFinancementAutonome({ nu });
  const installed = await f_install(client, {
    assembly,
    schema,
    sensors: true,
    transaction: true,
    force,
  });
  let hoteSynchronise = false;
  if (synchroniserHote && hostSchema) {
    const { rows: [regHost] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(hostSchema)}."M_envelopes"`]);
    if (regHost?.ok) {
      await client.query('BEGIN');
      try {
        await installerPontClientHote(client, { hostSchema, schemaFinancement: schema });
        await client.query('COMMIT');
        hoteSynchronise = true;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      }
    }
  }
  const verif = await verifierIntegriteFinancement(client, hostSchema, schema);
  return {
    schema,
    version: installed.version,
    previous: installed.previous,
    changed: installed.changed,
    hoteSynchronise,
    dependancesExternesSql: verif.dependancesExternesSql,
    hermetique: verif.hermetique,
    anomalies: verif.anomalies,
  };
}

/** Vérifie l'intégrité du schéma `"Financement"` + son herméticité (0 dépendance `pg_depend` vers tout autre schéma). */
export async function verifierIntegriteFinancement(client, hostSchema = 'public', schemaOverride = null) {
  const schema = schemaOverride || schemaFinancementDe(hostSchema);
  const installed = await f_installedVersion(client, schema);
  if (!installed) {
    return { schema, installe: false, version: null, anomalies: 1, dependancesExternesSql: 0, hermetique: false };
  }
  const { rows: [row] } = await client.query(`SELECT count(*)::int AS n FROM ${q(schema)}."F_VIEW_integrity"`);
  const { rows: [deps] } = await client.query(`
    SELECT count(*)::int AS n
    FROM pg_depend d
    JOIN pg_rewrite rw ON rw.oid = d.objid
    JOIN pg_class src ON src.oid = rw.ev_class
    JOIN pg_namespace sn ON sn.oid = src.relnamespace
    JOIN pg_class ref ON ref.oid = d.refobjid
    JOIN pg_namespace rn ON rn.oid = ref.relnamespace
    WHERE sn.nspname = $1 AND rn.nspname NOT IN ($1, 'pg_catalog', 'information_schema')
  `, [schema]);
  const dependancesExternesSql = Number(deps?.n ?? 0);
  return {
    schema,
    installe: true,
    version: installed,
    anomalies: Number(row?.n ?? 0),
    dependancesExternesSql,
    hermetique: dependancesExternesSql === 0,
  };
}

/**
 * Détache complètement un hôte secondaire (ex. Jambe 2 `"Program"`) et garantit que `"Financement"` reste
 * 100 % hermétique (0 trigger miroir sur `secondarySchema`, 0 ligne `j2::`, 0 vue vers un hôte).
 */
export async function detacherHoteSecondaireFinancement(client, {
  primarySchema = 'public',
  secondarySchema = 'Program',
  namespace = NAMESPACE_FINANCEMENT_JAMBE2,
}) {
  const schema = schemaFinancementDe(primarySchema);
  const fsch = q(schema);
  const sec = q(secondarySchema);
  const likePx = `${namespace}::%`;

  const pairesTriggers = [
    ['M_envelopes', ['TRIG_AFT_FN_miroir_enveloppes', 'TRIG_AFT_FN_miroir_trunc_enveloppes']],
    ['FN_envelope_rules', ['TRIG_AFT_FN_miroir_regles', 'TRIG_AFT_FN_miroir_trunc_regles']],
    ['M_envelope_sources', ['TRIG_AFT_FN_miroir_sources', 'TRIG_AFT_FN_miroir_trunc_sources']],
    ['M_envelope_abandonments', ['TRIG_AFT_FN_miroir_abandons', 'TRIG_AFT_FN_miroir_trunc_abandons']],
    ['M_envelope_overruns', ['TRIG_AFT_FN_miroir_depassements', 'TRIG_AFT_FN_miroir_trunc_depassements']],
    ['M_envelope_requests', ['TRIG_AFT_FN_miroir_demandes', 'TRIG_AFT_FN_miroir_trunc_demandes']],
    ['M_envelope_returns', ['TRIG_AFT_FN_miroir_retours', 'TRIG_AFT_FN_miroir_trunc_retours']],
  ];
  for (const [tbl, trigs] of pairesTriggers) {
    const { rows: [reg] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${sec}.${q(tbl)}`]);
    if (!reg?.ok) continue;
    for (const tg of trigs) {
      await client.query(`DROP TRIGGER IF EXISTS ${q(tg)} ON ${sec}.${q(tbl)}`);
    }
  }

  const { rows: [fExists] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${fsch}."F_envelopes"`]);
  let lignesPurgees = 0;
  if (fExists?.ok) {
    const purges = [
      ['F_envelope_overruns', 'id'],
      ['F_envelope_requests', 'id'],
      ['F_envelope_returns', 'id'],
      ['F_envelope_sources', 'parent_id'],
      ['F_envelope_rules', 'parent_id'],
      ['F_envelope_abandonments', 'parent_id'],
      ['F_envelopes', 'id'],
    ];
    for (const [tbl, col] of purges) {
      const r = await client.query(`DELETE FROM ${fsch}.${q(tbl)} WHERE ${q(col)} LIKE $1`, [likePx]);
      lignesPurgees += Number(r.rowCount ?? 0);
    }
  }

  const inst = await installerFinancementAutonome(client, {
    schema,
    force: false,
    hostSchema: primarySchema,
    synchroniserHote: true,
  });
  return {
    schema,
    primarySchema,
    secondarySchemaDetache: secondarySchema,
    namespacePurge: namespace,
    lignesPurgees,
    version: inst.version,
    hermetique: inst.hermetique,
    anomaliesFinancement: inst.anomalies,
  };
}
