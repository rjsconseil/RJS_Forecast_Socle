-- MOTEUR 2IAM (2M4) — Noyau de calcul SQL (Partie I · Général) :
--   1. Réglages et formules en vigueur + pré-compilateur de traitements (`@formula` → SQL) ;
--   2. Graphe de dépendances (`2M_FUNC_graphe`) et empreintes (`2M_empreintes`) ;
--   3. Procédures de lectures nommées auto-générées + protocole 2-RTT (`2M_PROC_ouvrir_lot`) ;
--   4. Pose automatique des capteurs de versions et de recompilation (`2M_PROC_surveiller_tables`).

-- ===================================================================================================================
-- 1. Réglages, formules en vigueur et compilation des traitements
-- ===================================================================================================================

CREATE FUNCTION "2M_FUNC_reglage"(p_key text, p_scope text DEFAULT '*') RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT r.value FROM "2M_EXT_0_reglages" r
     WHERE r.key = p_key AND (r.scope_id = nullif(p_scope, '*') OR r.scope_id IS NULL)
     ORDER BY r.scope_id NULLS LAST LIMIT 1),
    (SELECT c.default_value FROM "2M_reglages" c WHERE c.key = p_key)
  );
$$;

CREATE FUNCTION "2M_FUNC_formule_sql"(p_key text) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text;
BEGIN
  SELECT coalesce((SELECT v.sql FROM "2M_EXT_0_formules" v WHERE v.key = f.key), f.sql) INTO v_sql
  FROM "2M_formules" f WHERE f.key = p_key;
  IF v_sql IS NULL THEN
    RAISE EXCEPTION 'Formule inconnue : %', p_key USING ERRCODE = 'no_data_found';
  END IF;
  RETURN v_sql;
END $$;

CREATE FUNCTION "2M_FUNC_arrondi_sql"(p_expression text, p_decimals integer) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_decimals IS NULL THEN format('(%s)::numeric', p_expression)
    WHEN p_decimals = 0 THEN format('floor((%s)::numeric + 0.5)', p_expression)
    ELSE format('round(floor((%1$s)::numeric * %2$s + 0.5) / %2$s, %3$s)', p_expression, (10::numeric ^ p_decimals)::bigint, p_decimals)
  END $$;

CREATE FUNCTION "2M_FUNC_appel_formule_sql"(p_call jsonb) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text := "2M_FUNC_formule_sql"(p_call ->> 'key');
  v_decimals constant integer := (SELECT f.decimals FROM "2M_formules" f WHERE f.key = p_call ->> 'key');
  v_name text;
BEGIN
  FOR v_name IN SELECT DISTINCT m[1] FROM regexp_matches(v_sql, '\{([A-Za-z]\w*)\}', 'g') m LOOP
    v_sql := replace(v_sql, '{' || v_name || '}', coalesce('(' || (p_call -> 'inputs' ->> v_name) || ')::numeric', 'NULL::numeric'));
  END LOOP;
  RETURN CASE p_call ->> 'use'
    WHEN 'formula' THEN "2M_FUNC_arrondi_sql"(v_sql, v_decimals)
    WHEN 'formula_raw' THEN format('(%s)', v_sql)
    WHEN 'sum' THEN "2M_FUNC_arrondi_sql"(format('coalesce(sum(%s), 0)', v_sql), v_decimals)
    WHEN 'sum_raw' THEN "2M_FUNC_arrondi_sql"(format('sum(%s)', v_sql), v_decimals)
    WHEN 'sum_where' THEN "2M_FUNC_arrondi_sql"(format('coalesce(sum(%s) FILTER (WHERE %s), 0)', v_sql, p_call ->> 'condition'), v_decimals)
  END;
END $$;

CREATE PROCEDURE "2M_PROC_compiler_traitements"(p_name text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  t record;
  c record;
  v_body text;
  v_hash text;
BEGIN
  FOR t IN SELECT x.name, x.args, x.returns, x.template, x.calls, x.hash FROM "2M_traitements" x WHERE p_name IS NULL OR x.name = p_name ORDER BY x.name LOOP
    v_body := t.template;
    FOR c IN SELECT x.call, x.rank - 1 AS rank FROM jsonb_array_elements(t.calls) WITH ORDINALITY AS x(call, rank) ORDER BY x.rank LOOP
      v_body := replace(v_body, format('@{%s}', c.rank), "2M_FUNC_appel_formule_sql"(c.call));
    END LOOP;
    v_hash := md5(concat_ws('§', t.args, t.returns, v_body));
    CONTINUE WHEN t.hash = v_hash;
    EXECUTE format($f$
CREATE OR REPLACE FUNCTION %I.%I(%s) RETURNS %s
LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $body$
#variable_conflict use_column
BEGIN
  RETURN QUERY %s;
END $body$
$f$, @schema, t.name, t.args, t.returns, btrim(v_body, E' \n;'));
    UPDATE "2M_traitements" SET hash = v_hash WHERE name = t.name;
  END LOOP;
END $$;

CREATE PROCEDURE "2M_PROC_declarer_traitement"(p_name text, p_args text, p_returns text, p_template text, p_calls jsonb)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "2M_traitements" (name, args, returns, template, calls) VALUES (p_name, p_args, p_returns, p_template, p_calls);
  CALL "2M_PROC_compiler_traitements"(p_name);
END $$;

CREATE FUNCTION "2M_FUNC_recompiler"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  CALL "2M_PROC_compiler_traitements"();
  RETURN NULL;
END $$;

-- ===================================================================================================================
-- 2. Graphe de dépendances et empreintes de lectures
-- ===================================================================================================================

-- Découvre récursivement toutes les tables (2M_* ou hôtes derrière une prise) et traitements atteints par un piston.
-- Motif `(?:2M_|[A-Za-z_])\w*` indispensable pour reconnaître les identifiants commençant par `2M_`.
CREATE FUNCTION "2M_FUNC_graphe"(p_names text[], OUT tables text[], OUT treatments text[])
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE known AS MATERIALIZED (
    SELECT p.proname::text AS name, NULL::oid AS relation, p.prosrc AS source
    FROM pg_proc p WHERE p.pronamespace = to_regnamespace(quote_ident(@schema)) AND p.prokind = 'f'
    UNION ALL
    SELECT c.relname::text, c.oid, CASE WHEN c.relkind IN ('v', 'm') THEN pg_get_viewdef(c.oid) END
    FROM pg_class c WHERE c.relnamespace = to_regnamespace(quote_ident(@schema)) AND c.relkind IN ('r', 'p', 'f', 'v', 'm')
  ),
  named AS (
    SELECT k.name, k.relation, k.source FROM known k WHERE k.name = ANY (p_names)
    UNION
    SELECT k.name, k.relation, k.source
    FROM named n
    CROSS JOIN LATERAL (SELECT DISTINCT m[1] AS word FROM regexp_matches(n.source, '(?:2M_|[A-Za-z_])\w*', 'g') m) w
    JOIN known k ON k.name = w.word
  ),
  relations AS (
    SELECT n.relation FROM named n WHERE n.relation IS NOT NULL
    UNION
    SELECT d.refobjid
    FROM relations r
    JOIN pg_rewrite w ON w.ev_class = r.relation
    JOIN pg_depend d ON (d.classid, d.objid, d.refclassid) = ('pg_rewrite'::regclass, w.oid, 'pg_class'::regclass) AND d.refobjid <> r.relation
  )
  SELECT ARRAY(
           SELECT CASE WHEN s.nspname = @schema THEN c.relname::text ELSE s.nspname || '.' || c.relname END AS name
           FROM relations r
           JOIN pg_class c ON c.oid = r.relation AND c.relkind IN ('r', 'p', 'f')
           JOIN pg_namespace s ON s.oid = c.relnamespace
           WHERE s.nspname <> @schema
              OR c.relname NOT IN ('2M_objets', '2M_etats', '2M_transitions', '2M_reglages', '2M_formules', '2M_traitements', '2M_procedures', '2M_empreintes', '2M_versions')
           ORDER BY 1),
         ARRAY(SELECT DISTINCT t.name FROM "2M_traitements" t JOIN named n ON n.name = t.name ORDER BY 1) $$;

CREATE FUNCTION "2M_FUNC_entrees"(p_procedure text, p_scope text) RETURNS TABLE (kind text, name text, value text)
LANGUAGE sql STABLE AS $$
  SELECT 'table'::text, t.name, coalesce(sum(v.ver), 0)::text
  FROM "2M_procedures" p
  CROSS JOIN LATERAL unnest(p.tables) AS t(name)
  LEFT JOIN "2M_EXT_0_versions" v ON v.table_name = t.name AND v.scope_id IN (p_scope, '*')
  WHERE p.name = p_procedure
  GROUP BY t.name
  UNION ALL
  SELECT 'treatment'::text, t.name, t.hash
  FROM "2M_procedures" p
  JOIN "2M_traitements" t ON t.name = ANY (p.treatments)
  WHERE p.name = p_procedure $$;

CREATE FUNCTION "2M_FUNC_empreinte"(p_procedure text, p_scope text, p_day date) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT md5("2M_FUNC_version_code"() || '§' || p_day || '§'
    || coalesce(string_agg(i.kind || '=' || i.name || ':' || i.value, '|' ORDER BY i.kind, i.name), ''))
  FROM "2M_FUNC_entrees"(p_procedure, p_scope) i $$;

CREATE FUNCTION "2M_FUNC_est_a_jour"(p_procedure text, p_scope text, p_fingerprint text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM "2M_empreintes" e WHERE (e.procedure, e.scope_id, e.fingerprint) = (p_procedure, p_scope, p_fingerprint)) $$;

CREATE PROCEDURE "2M_PROC_oublier_resultats"(p_scope text)
LANGUAGE plpgsql AS $$
DECLARE
  v_reading text;
BEGIN
  FOR v_reading IN SELECT p.reading FROM "2M_procedures" p ORDER BY p.name LOOP
    EXECUTE format('DELETE FROM %I.%I WHERE scope_id = $1', @schema, '2M_res_' || v_reading) USING p_scope;
  END LOOP;
  DELETE FROM "2M_empreintes" WHERE scope_id = p_scope;
END $$;

-- ===================================================================================================================
-- 3. Procédures de lectures nommées et ouverture par lot 2-RTT
-- ===================================================================================================================

CREATE PROCEDURE "2M_PROC_declarer_lecture"(p_reading text, p_treatment text, p_position integer)
LANGUAGE plpgsql AS $$
DECLARE
  v_procedure constant text := '2M_PROC_' || p_reading;
  v_results constant text := '2M_res_' || p_reading;
  v_columns text[];
  v_definition text;
  v_list text;
  v_graph record;
BEGIN
  SELECT array_agg(a.name ORDER BY a.rank),
         string_agg(format('%I %s', a.name, format_type(a.type, NULL)), ', ' ORDER BY a.rank),
         string_agg(quote_ident(a.name), ', ' ORDER BY a.rank)
    INTO v_columns, v_definition, v_list
  FROM pg_proc p
  CROSS JOIN LATERAL unnest(p.proargmodes, p.proargnames, p.proallargtypes) WITH ORDINALITY AS a(mode, name, type, rank)
  WHERE p.pronamespace = to_regnamespace(quote_ident(@schema)) AND p.proname = p_treatment AND a.mode = 't';
  IF v_columns IS NULL OR 'id' <> ALL (v_columns) THEN
    RAISE EXCEPTION 'Lecture « % » : le piston % doit rendre des lignes avec une colonne id.', p_reading, p_treatment;
  END IF;

  EXECUTE format('CREATE TABLE %I.%I (scope_id text NOT NULL, result_rank bigint NOT NULL, %s, PRIMARY KEY (scope_id, id)) WITH (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)',
    @schema, v_results, v_definition);
  SELECT g.tables, g.treatments INTO v_graph FROM "2M_FUNC_graphe"(ARRAY[p_treatment]) g;
  INSERT INTO "2M_procedures" (reading, name, treatment, position, columns, tables, treatments)
  VALUES (p_reading, v_procedure, p_treatment, p_position, v_columns, v_graph.tables, v_graph.treatments);

  EXECUTE format($p$
CREATE PROCEDURE %5$I.%1$I(p_scope text, p_day date, p_mode text,
  INOUT p_cursor refcursor DEFAULT NULL, INOUT p_outcome text DEFAULT NULL, INOUT p_fingerprint text DEFAULT NULL)
LANGUAGE plpgsql SET jit = off SET plan_cache_mode = force_generic_plan AS $body$
DECLARE
  v_rows integer;
BEGIN
  IF p_mode = 'store' THEN PERFORM pg_advisory_xact_lock(hashtext(concat_ws(':', %5$L, %1$L, p_scope))); END IF;
  p_fingerprint := "2M_FUNC_empreinte"(%1$L, p_scope, p_day);
  CASE p_mode
  WHEN 'inputs' THEN
    p_outcome := 'inputs';
    OPEN p_cursor FOR SELECT i.kind, i.name, i.value FROM "2M_FUNC_entrees"(%1$L, p_scope) i ORDER BY i.kind, i.name;
  WHEN 'full' THEN
    IF "2M_FUNC_est_a_jour"(%1$L, p_scope, p_fingerprint) THEN
      p_outcome := 'reused';
      OPEN p_cursor FOR SELECT %4$s FROM %5$I.%2$I WHERE scope_id = p_scope ORDER BY result_rank;
    ELSE
      p_outcome := 'computed';
      OPEN p_cursor FOR SELECT %4$s FROM %5$I.%3$I(p_scope, p_day);
    END IF;
  WHEN 'store' THEN
    IF "2M_FUNC_est_a_jour"(%1$L, p_scope, p_fingerprint) THEN
      p_outcome := 'already_stored';
    ELSE
      p_outcome := 'stored';
      DELETE FROM %5$I.%2$I WHERE scope_id = p_scope;
      INSERT INTO %5$I.%2$I (scope_id, result_rank, %4$s) SELECT p_scope, row_number() OVER (), %4$s FROM %5$I.%3$I(p_scope, p_day);
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      INSERT INTO "2M_empreintes" (procedure, scope_id, day, fingerprint, rows) VALUES (%1$L, p_scope, p_day, p_fingerprint, v_rows)
      ON CONFLICT (procedure, scope_id) DO UPDATE SET day = EXCLUDED.day, fingerprint = EXCLUDED.fingerprint, rows = EXCLUDED.rows, computed_at = now();
    END IF;
    OPEN p_cursor FOR SELECT %4$s FROM %5$I.%2$I WHERE scope_id = p_scope ORDER BY result_rank;
  ELSE
    RAISE EXCEPTION 'Mode de lecture inconnu : %%', p_mode;
  END CASE;
END $body$
$p$, v_procedure, v_results, p_treatment, v_list, @schema);
END $$;

CREATE PROCEDURE "2M_PROC_ouvrir_lot"(p_scope text, p_day date, p_readings text[] DEFAULT NULL, p_mode text DEFAULT 'full', p_close boolean DEFAULT false,
  INOUT p_opened jsonb DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  p record;
  v_cursor refcursor;
  v_outcome text;
  v_fingerprint text;
  v_start timestamptz;
BEGIN
  p_opened := '[]';
  FOR p IN SELECT x.reading, x.name FROM "2M_procedures" x WHERE p_readings IS NULL OR x.reading = ANY (p_readings) ORDER BY x.position, x.name LOOP
    v_start := clock_timestamp();
    v_cursor := NULL;
    EXECUTE format('CALL %I.%I($1, $2, $3, $4, $5, $6)', @schema, p.name) INTO v_cursor, v_outcome, v_fingerprint
      USING p_scope, p_day, p_mode, v_cursor, v_outcome, v_fingerprint;
    IF p_close THEN CLOSE v_cursor; END IF;
    p_opened := p_opened || jsonb_build_object(
      'reading', p.reading,
      'cursor', CASE WHEN NOT p_close THEN v_cursor::text END,
      'outcome', v_outcome,
      'fingerprint', v_fingerprint,
      'ms', round((extract(epoch FROM clock_timestamp() - v_start) * 1000)::numeric, 3)
    );
  END LOOP;
END $$;

-- ===================================================================================================================
-- 4. Pose automatique des capteurs de versions et de recompilation
-- ===================================================================================================================

CREATE PROCEDURE "2M_PROC_surveiller_tables"(p_host boolean)
LANGUAGE plpgsql AS $$
DECLARE
  t record;
BEGIN
  FOR t IN
    WITH watched AS (
      SELECT DISTINCT unnest(p.tables) AS name, false AS recompiles FROM "2M_procedures" p
      UNION
      SELECT '2M_reglages_valeurs'::text AS name, false AS recompiles
      UNION ALL
      SELECT unnest(g.tables), true FROM "2M_FUNC_graphe"(ARRAY['2M_EXT_0_formules']) g
    ),
    split AS (
      SELECT w.name, w.recompiles,
             CASE WHEN strpos(w.name, '.') > 0 THEN split_part(w.name, '.', 1) ELSE @schema END AS nsp,
             CASE WHEN strpos(w.name, '.') > 0 THEN split_part(w.name, '.', 2) ELSE w.name END AS rel
      FROM watched w
    )
    SELECT s.name, s.recompiles, c.relkind, format('%I.%I', n.nspname, c.relname) AS relation, d.parent,
           EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'scope_id' AND NOT a.attisdropped) AS own
    FROM split s
    JOIN pg_namespace n ON n.nspname = s.nsp
    JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = s.rel
    LEFT JOIN LATERAL (
      SELECT format('%I.%I', pn.nspname, pc.relname) AS parent
      FROM pg_constraint k
      JOIN pg_attribute a ON (a.attrelid, a.attname) = (c.oid, 'parent_id') AND k.conkey = ARRAY[a.attnum]
      JOIN pg_class pc ON pc.oid = k.confrelid
      JOIN pg_namespace pn ON pn.oid = pc.relnamespace
      WHERE k.conrelid = c.oid AND k.contype = 'f'
    ) d ON true
    WHERE c.relkind IN ('r', 'p', 'f') AND (p_host OR n.nspname = @schema)
    ORDER BY s.name, s.recompiles
  LOOP
    IF t.relkind = 'f' THEN
      RAISE EXCEPTION 'La table étrangère % ne peut pas être suivie : branchez une table locale ou passez par feed().', t.name;
    ELSIF t.recompiles THEN
      EXECUTE format('CREATE OR REPLACE TRIGGER "2M_TRIG_recompiler" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %s
        FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_recompiler"()', t.relation);
    ELSE
      EXECUTE format('
        CREATE OR REPLACE TRIGGER "2M_TRIG_versions_insert" AFTER INSERT ON %1$s REFERENCING NEW TABLE AS lignes_nouvelles FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_incrementer_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "2M_TRIG_versions_update" AFTER UPDATE ON %1$s REFERENCING OLD TABLE AS lignes_anciennes NEW TABLE AS lignes_nouvelles FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_incrementer_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "2M_TRIG_versions_delete" AFTER DELETE ON %1$s REFERENCING OLD TABLE AS lignes_anciennes FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_incrementer_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "2M_TRIG_versions_truncate" AFTER TRUNCATE ON %1$s FOR EACH STATEMENT EXECUTE FUNCTION "2M_FUNC_incrementer_versions"(%2$s);',
        t.relation,
        concat_ws(', ', quote_literal(t.name), quote_literal(CASE WHEN t.own THEN 'own' WHEN t.parent IS NOT NULL THEN 'parent' ELSE 'all' END), quote_literal(t.parent)));
    END IF;
  END LOOP;
END $$;
