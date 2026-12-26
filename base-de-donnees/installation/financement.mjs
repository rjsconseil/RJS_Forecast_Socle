// CODE D'INSTALLATION DU SITE — Branchement SQL du moteur de Financement autonome (`f_moteur/`) sur Forecast.
// Installe le moteur `F_` dans son schéma isolé (`"Financement"` en production sur `public`, `"Financement_<sch>"`
// pour un schéma d'essai isolé), branche ses 7 prises d'étage 0 (`F_EXT_0_*`) sur les bus et catalogues Forecast,
// reprend les lignes déjà présentes (mise à jour sans perte) et pose les déclencheurs synchrones dans la même
// transaction PostgreSQL pour refléter toute écriture `M_envelopes` / `FN_envelope_rules` / `M_envelope_*`.
import { f_install } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';
import { FORMULES_DELEGUEES_FINANCEMENT } from '../../api/src/produit/calculs/financement.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

/** Nom du schéma isolé du moteur de Financement pour un schéma hôte donné (`public` → `"Financement"`). */
export function schemaFinancementDe(hostSchema = 'public') {
  if (!hostSchema || hostSchema === 'public') return 'Financement';
  return `Financement_${hostSchema}`.slice(0, 63);
}

/** Adapte les références `"Financement".` d'un script SQL produit vers le schéma compagnon en base d'essai. */
export function adapterSqlFinancement(script, schemaFinancement) {
  if (!schemaFinancement || schemaFinancement === 'Financement') return script;
  return script.replaceAll('"Financement".', `${q(schemaFinancement)}.`);
}

/**
 * Champs ajoutés par Forecast à `F_envelope_abandonments` (miroir exact de `CHAMPS_DE_FORECAST` dans
 * `api/src/modules/financement/index.mjs` et `base-de-donnees/schema/details.mjs`).
 */
const CHAMPS_ABANDON_FORECAST = Object.freeze({
  envelope: {
    details: {
      abandonment: {
        paidCents: 'bigint',
        toPayCents: 'bigint',
        cancelledEntries: 'integer>=0',
        stoppedRecurrences: 'integer>=0',
        cancelledRequests: 'integer>=0',
        cancelledOverruns: 'integer>=0',
      },
    },
  },
});

const lit = (s) => `'${String(s).replaceAll("'", "''")}'`;

/** Construit la sous-requête SQL traduisant les formules Forecast (`M_formules` / `REG_parameters`) vers `F_EXT_0_formulas`. */
function sourceFormulesSql(host, avecReg) {
  const branches = FORMULES_DELEGUEES_FINANCEMENT.map(([cleFr, cleF, paires]) => {
    let expr = 'raw_sql';
    for (const [fr, en] of paires) {
      expr = `replace(${expr}, ${lit(`{${fr}}`)}, ${lit(`{${en}}`)})`;
    }
    const lecture = avecReg
      ? `coalesce(
          (SELECT mf."sql" FROM ${host}."REG_parameters" rp
           JOIN ${host}."M_formules" mf ON mf.cle = ${lit(cleFr)} AND mf.formule = (rp.value #>> '{}')
           WHERE rp.key = ${lit(`calcul.${cleFr}`)} AND NOT rp."isDefault" LIMIT 1),
          (SELECT mf."sql" FROM ${host}."M_formules" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)
        )`
      : `(SELECT mf."sql" FROM ${host}."M_formules" mf WHERE mf.cle = ${lit(cleFr)} AND mf.origine LIMIT 1)`;
    return `SELECT ${lit(cleF)}::text AS key, (${expr})::text AS sql FROM (SELECT (${lecture}) AS raw_sql) x WHERE raw_sql IS NOT NULL`;
  });
  return `(\n${branches.join('\nUNION ALL\n')}\n) fm`;
}

/** Assemble la configuration SQL du moteur `F_` branchée sur le schéma Forecast `hostSchema`. */
function assemblerPourForecast({ hostSchema, tables }) {
  const host = q(hostSchema);
  const presentes = new Set(tables);
  const avecReg = presentes.has('REG_parameters');
  const avecRegProfil = presentes.has('REG_profile_parameters');

  const branches = [
    {
      bus: 'F_EXT_0_links',
      from: `${host}."M_EXT_0_liens_enveloppes" l`,
      select: {
        user_id: 'l.user_id',
        envelope_id: 'l.enveloppe_id',
        container_id: 'l.conteneur_id',
      },
    },
    {
      bus: 'F_EXT_0_movements',
      from: `${host}."M_EXT_0_mouvements" m`,
      select: {
        user_id: 'm.user_id',
        id: 'm.id',
        container_id: 'm.conteneur_id',
        target_id: 'm.cible_id',
        item_type: 'm.element_type',
        item_id: 'm.element_id',
        direction: 'm.sens',
        flow_kind: "CASE WHEN m.sorte_flux = 'alimentation' THEN @code(flowKind.funding) ELSE @code(flowKind.spending) END",
        amount_cents: 'm.montant',
        planned_amount_cents: 'm.montant_prevu',
        imputation_date: 'm.date_imputation',
        effective_date: 'm.date_effective',
        settled: 'coalesce(m.regle, false)',
        counted: 'coalesce(m.compte, false)',
        shared: 'coalesce(m.partage, false)',
        funding_source: 'm.source_financement',
        series_id: 'm.serie_id',
        occurrence_date: 'm.occurrence_date',
      },
    },
    {
      bus: 'F_EXT_0_series',
      from: `${host}."M_EXT_0_series" s`,
      select: {
        user_id: 's.user_id',
        id: 's.id',
        container_id: 's.conteneur_id',
        item_type: 's.element_type',
        item_id: 's.element_id',
        direction: 's.sens',
        amount_cents: 's.montant',
        cadence: 's.cadence',
        start_date: 's.date_debut',
        end_date: 's.date_fin',
        cancelled_on: 's.annulee',
        funding_source: 's.source_financement',
      },
    },
    {
      bus: 'F_EXT_0_items',
      from: `${host}."M_EXT_0_elements" e`,
      select: {
        user_id: 'e.user_id',
        envelope_id: 'e.enveloppe_id',
        item_type: 'e.element_type',
        item_id: 'e.element_id',
        share_cents: 'e.part_allouee',
        planned_units: 'e.unite_prevue',
        spent_units: 'e.unite_passee',
        done: 'coalesce(e.termine, false)',
        stored_gauge_cents: 'e.jauge_stockee',
        stored_spent_cents: 'e.depense_stockee',
      },
    },
    {
      bus: 'F_EXT_0_versions',
      from: `${host}."M_versions" v`,
      select: {
        user_id: 'v.user_id',
        table_name: `${lit(`${hostSchema}.`)} || v.table_name`,
        ver: 'v.ver',
      },
    },
    {
      bus: 'F_EXT_0_settings',
      from: avecReg
        ? `${host}."M_reglages" reg LEFT JOIN ${host}."REG_parameters" r ON r.key = reg.cle AND NOT r."isDefault" WHERE reg.cle = 'seuil.horizon.engage'`
        : `${host}."M_reglages" reg WHERE reg.cle = 'seuil.horizon.engage'`,
      select: {
        user_id: 'NULL',
        key: "'time.horizonDays'",
        value: avecReg ? 'coalesce(r.value, reg.origine)' : 'reg.origine',
      },
    },
    ...(avecRegProfil ? [{
      bus: 'F_EXT_0_settings',
      from: `${host}."REG_profile_parameters" pp WHERE pp.id LIKE '%~seuil.horizon.engage' AND pp.value IS NOT NULL AND jsonb_typeof(pp.value) <> 'null'`,
      select: {
        user_id: "split_part(pp.id, '~', 1)",
        key: "'time.horizonDays'",
        value: 'pp.value',
      },
    }] : []),
    {
      bus: 'F_EXT_0_formulas',
      from: sourceFormulesSql(host, avecReg),
      select: {
        key: 'fm.key',
        sql: 'fm.sql',
      },
    },
  ];

  return f_assemble({
    locale: 'fr',
    providers: [{
      id: 'forecast_sql',
      F_EXT_C_schema: CHAMPS_ABANDON_FORECAST,
      F_EXT_T_vocabulary: {
        source: { cagnotte: { label: { en: 'Pool', fr: 'Cagnotte' }, groups: ['single'] } },
      },
      F_EXT_sql: branches,
    }],
  });
}

/** Génère le SQL de reprise initiale et des triggers synchrones `hostSchema` → `schemaFinancement`. */
function scriptMiroirsSql(hostSchema, schemaFinancement, { avecReg }) {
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

  return `
-- 1. Reprise fidèle des données déjà chargées (installation neuve ou base:mettre-a-jour).
INSERT INTO ${fsch}."F_envelopes" (${envCols.join(', ')})
SELECT ${valsOf('e', envCols, { user_id: "coalesce(e.user_id, '')", revision: 'coalesce(e.revision, 1)', status: "coalesce(e.status, 'active')" })}
FROM ${host}."M_envelopes" e
ON CONFLICT (id) DO UPDATE SET ${updSet(envCols, ['id'])};

INSERT INTO ${fsch}."F_envelope_rules" (${ruleCols.join(', ')})
SELECT ${valsOf('r', ruleCols)}
FROM ${host}."FN_envelope_rules" r
ON CONFLICT (parent_id) DO UPDATE SET ${updSet(ruleCols, ['parent_id'])};

INSERT INTO ${fsch}."F_envelope_sources" (parent_id, source, "amountCents")
SELECT s.parent_id, s.source, s."amountCents"
FROM ${host}."M_envelope_sources" s
ON CONFLICT (parent_id, source) DO UPDATE SET "amountCents" = EXCLUDED."amountCents";

INSERT INTO ${fsch}."F_envelope_abandonments" (${abCols.join(', ')})
SELECT ${valsOf('a', abCols)}
FROM ${host}."M_envelope_abandonments" a
ON CONFLICT (parent_id) DO UPDATE SET ${updSet(abCols, ['parent_id'])};

INSERT INTO ${fsch}."F_envelope_overruns" (${ovrCols.join(', ')})
SELECT ${valsOf('o', ovrCols, { user_id: "coalesce(o.user_id, '')", revision: 'coalesce(o.revision, 1)', status: "coalesce(o.status, 'pending')" })}
FROM ${host}."M_envelope_overruns" o
ON CONFLICT (id) DO UPDATE SET ${updSet(ovrCols, ['id'])};

INSERT INTO ${fsch}."F_envelope_requests" (${reqCols.join(', ')})
SELECT ${valsOf('q', reqCols, { user_id: "coalesce(q.user_id, '')", revision: 'coalesce(q.revision, 1)', status: "coalesce(q.status, 'pending')" })}
FROM ${host}."M_envelope_requests" q
ON CONFLICT (id) DO UPDATE SET ${updSet(reqCols, ['id'])};

INSERT INTO ${fsch}."F_envelope_returns" (${retCols.join(', ')})
SELECT ${valsOf('t', retCols, { user_id: "coalesce(t.user_id, '')", revision: 'coalesce(t.revision, 1)' })}
FROM ${host}."M_envelope_returns" t
ON CONFLICT (id) DO UPDATE SET ${updSet(retCols, ['id'])};

-- 2. Déclencheurs synchrones (même transaction PostgreSQL, brouillons SAVEPOINT inclus).
CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_enveloppes"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM ${fsch}."F_envelopes" WHERE id = OLD.id;
    RETURN NULL;
  END IF;
  INSERT INTO ${fsch}."F_envelopes" (${envCols.join(', ')})
  VALUES (${valsOf('NEW', envCols, { user_id: "coalesce(NEW.user_id, '')", revision: 'coalesce(NEW.revision, 1)', status: "coalesce(NEW.status, 'active')" })})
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
  VALUES (${valsOf('NEW', ovrCols, { user_id: "coalesce(NEW.user_id, '')", revision: 'coalesce(NEW.revision, 1)', status: "coalesce(NEW.status, 'pending')" })})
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
  VALUES (${valsOf('NEW', reqCols, { user_id: "coalesce(NEW.user_id, '')", revision: 'coalesce(NEW.revision, 1)', status: "coalesce(NEW.status, 'pending')" })})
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
  VALUES (${valsOf('NEW', retCols, { user_id: "coalesce(NEW.user_id, '')", revision: 'coalesce(NEW.revision, 1)' })})
  ON CONFLICT (id) DO UPDATE SET ${updSet(retCols, ['id'])};
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  EXECUTE format('DELETE FROM %I.%I', ${lit(schemaFinancement)}, TG_ARGV[0]);
  RETURN NULL;
END $fn$;

CREATE OR REPLACE FUNCTION ${host}."FUNC_FN_trig_recompile_moteur"() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  CALL ${fsch}."F_PROC_compile_treatments"();
  RETURN NULL;
END $fn$;

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_enveloppes" ON ${host}."M_envelopes";
CREATE TRIGGER "TRIG_AFT_FN_miroir_enveloppes" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelopes"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_enveloppes"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_enveloppes" ON ${host}."M_envelopes";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_enveloppes" AFTER TRUNCATE ON ${host}."M_envelopes"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelopes');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_regles" ON ${host}."FN_envelope_rules";
CREATE TRIGGER "TRIG_AFT_FN_miroir_regles" AFTER INSERT OR UPDATE OR DELETE ON ${host}."FN_envelope_rules"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_regles"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_regles" ON ${host}."FN_envelope_rules";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_regles" AFTER TRUNCATE ON ${host}."FN_envelope_rules"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_rules');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_sources" ON ${host}."M_envelope_sources";
CREATE TRIGGER "TRIG_AFT_FN_miroir_sources" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_sources"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_sources"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_sources" ON ${host}."M_envelope_sources";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_sources" AFTER TRUNCATE ON ${host}."M_envelope_sources"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_sources');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_abandons" ON ${host}."M_envelope_abandonments";
CREATE TRIGGER "TRIG_AFT_FN_miroir_abandons" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_abandonments"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_abandons"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_abandons" ON ${host}."M_envelope_abandonments";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_abandons" AFTER TRUNCATE ON ${host}."M_envelope_abandonments"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_abandonments');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_depassements" ON ${host}."M_envelope_overruns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_depassements" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_overruns"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_depassements"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_depassements" ON ${host}."M_envelope_overruns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_depassements" AFTER TRUNCATE ON ${host}."M_envelope_overruns"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_overruns');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_demandes" ON ${host}."M_envelope_requests";
CREATE TRIGGER "TRIG_AFT_FN_miroir_demandes" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_requests"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_demandes"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_demandes" ON ${host}."M_envelope_requests";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_demandes" AFTER TRUNCATE ON ${host}."M_envelope_requests"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_requests');

DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_retours" ON ${host}."M_envelope_returns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_retours" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_envelope_returns"
  FOR EACH ROW EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_retours"();
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_miroir_trunc_retours" ON ${host}."M_envelope_returns";
CREATE TRIGGER "TRIG_AFT_FN_miroir_trunc_retours" AFTER TRUNCATE ON ${host}."M_envelope_returns"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_miroir_truncate"('F_envelope_returns');

-- 3. Recompilation automatique du moteur F_ quand une formule Forecast change.
DROP TRIGGER IF EXISTS "TRIG_AFT_FN_recompile_formules" ON ${host}."M_formules";
CREATE TRIGGER "TRIG_AFT_FN_recompile_formules" AFTER INSERT OR UPDATE OR DELETE ON ${host}."M_formules"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_recompile_moteur"();
${avecReg ? `DROP TRIGGER IF EXISTS "TRIG_AFT_FN_recompile_reg_formules" ON ${host}."REG_parameters";
CREATE TRIGGER "TRIG_AFT_FN_recompile_reg_formules" AFTER INSERT OR UPDATE OR DELETE ON ${host}."REG_parameters"
  FOR EACH STATEMENT EXECUTE FUNCTION ${host}."FUNC_FN_trig_recompile_moteur"();` : ''}
`;
}

/**
 * Installe le moteur de Financement `F_` dans son schéma dédié, reprend les données déjà rechargées et attache
 * les déclencheurs miroirs Forecast → `F_`. Sans table `M_envelopes` (ex. base moteur nu sans Financement), ne fait rien.
 * @param {any} client connexion PostgreSQL dans la transaction d'installation
 * @param {{ hostSchema?: string, tables: string[] }} options
 */
export async function installerFinancement(client, { hostSchema = 'public', tables }) {
  const presentes = new Set(tables);
  if (!presentes.has('M_envelopes')) return null;
  const schema = schemaFinancementDe(hostSchema);
  const assembly = assemblerPourForecast({ hostSchema, tables });
  const installed = await f_install(client, {
    assembly,
    schema,
    sensors: false,
    transaction: false,
    force: true,
  });
  await client.query(scriptMiroirsSql(hostSchema, schema, { avecReg: presentes.has('REG_parameters') }));
  return { schema, version: installed.version };
}
