-- MOTEUR DE FINANCEMENT F4 — Noyau de calcul : formules et réglages en vigueur, traitements compilés, résultats gardés.
--
-- 1. Compilation : une formule réglable est écrite en toutes lettres dans le traitement qui l'emploie ; aucune n'est évaluée à part.
-- 2. Empreintes : un résultat gardé vaut tant que ni ses formules, ni les tables qu'il lit n'ont changé.
-- 3. Procédures : une par lecture, générée, planifiée une fois ; elles s'ouvrent toutes en un aller-retour.
-- 4. Capteurs : ce qui fait avancer les compteurs et recompile les traitements, sans que personne n'ait à y penser.

-- ===================================================================================================================
-- 1. Réglages et formules en vigueur, compilation des traitements
-- ===================================================================================================================

-- Valeur d'un réglage : celle du profil, sinon celle de l'installation, sinon celle d'origine.
CREATE FUNCTION "F_FUNC_setting"(p_key text, p_profile text DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT s.value FROM "F_EXT_0_settings" s
     WHERE s.key = p_key AND (s.user_id = p_profile OR s.user_id IS NULL)
     ORDER BY s.user_id NULLS LAST LIMIT 1),
    (SELECT c.default_value FROM "F_settings" c WHERE c.key = p_key)) $$;

-- Formule en vigueur, traduite en SQL ; ses valeurs restent des repères {nom}.
CREATE FUNCTION "F_FUNC_formula_sql"(p_key text) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text;
BEGIN
  SELECT coalesce((SELECT v.sql FROM "F_EXT_0_formulas" v WHERE v.key = f.key), f.sql) INTO v_sql
  FROM "F_formulas" f WHERE f.key = p_key;
  IF v_sql IS NULL THEN
    RAISE EXCEPTION 'Formule inconnue : %', p_key USING ERRCODE = 'no_data_found';
  END IF;
  RETURN v_sql;
END $$;

-- Arrondi d'un résultat, une moitié vers le haut (-2,5 → -2). Sans décimales connues, rien n'est arrondi.
CREATE FUNCTION "F_FUNC_rounded_sql"(p_expression text, p_decimals integer) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_decimals IS NULL THEN format('(%s)::numeric', p_expression)
    WHEN p_decimals = 0 THEN format('floor((%s)::numeric + 0.5)', p_expression)
    ELSE format('round(floor((%1$s)::numeric * %2$s + 0.5) / %2$s, %3$s)', p_expression, (10::numeric ^ p_decimals)::bigint, p_decimals)
  END $$;

-- Une formule appliquée aux expressions d'un traitement. `p_call` : { use, key, inputs: { nom: expression }, condition? }.
-- Une valeur que le traitement ne donne pas est inconnue.
CREATE FUNCTION "F_FUNC_formula_call_sql"(p_call jsonb) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text := "F_FUNC_formula_sql"(p_call ->> 'key');
  v_decimals constant integer := (SELECT f.decimals FROM "F_formulas" f WHERE f.key = p_call ->> 'key');
  v_name text;
BEGIN
  FOR v_name IN SELECT DISTINCT m[1] FROM regexp_matches(v_sql, '\{([A-Za-z]\w*)\}', 'g') m LOOP
    v_sql := replace(v_sql, '{' || v_name || '}', coalesce('(' || (p_call -> 'inputs' ->> v_name) || ')::numeric', 'NULL::numeric'));
  END LOOP;
  RETURN CASE p_call ->> 'use'
    WHEN 'formula' THEN "F_FUNC_rounded_sql"(v_sql, v_decimals)
    WHEN 'formula_raw' THEN format('(%s)', v_sql)
    WHEN 'sum' THEN "F_FUNC_rounded_sql"(format('coalesce(sum(%s), 0)', v_sql), v_decimals)
    WHEN 'sum_raw' THEN "F_FUNC_rounded_sql"(format('sum(%s)', v_sql), v_decimals)
    WHEN 'sum_where' THEN "F_FUNC_rounded_sql"(format('coalesce(sum(%s) FILTER (WHERE %s), 0)', v_sql, p_call ->> 'condition'), v_decimals)
  END;
END $$;

-- Compile un traitement, ou tous ceux dont une formule en vigueur a changé : une fonction planifiée une fois par connexion.
CREATE PROCEDURE "F_PROC_compile_treatments"(p_name text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  t record;
  c record;
  v_body text;
  v_hash text;
BEGIN
  FOR t IN SELECT x.name, x.args, x.returns, x.template, x.calls, x.hash FROM "F_treatments" x WHERE p_name IS NULL OR x.name = p_name ORDER BY x.name LOOP
    v_body := t.template;
    -- Une formule placée dans une autre porte un rang plus grand : l'ordre des rangs les déplie toutes.
    FOR c IN SELECT x.call, x.rank - 1 AS rank FROM jsonb_array_elements(t.calls) WITH ORDINALITY AS x(call, rank) ORDER BY x.rank LOOP
      v_body := replace(v_body, format('@{%s}', c.rank), "F_FUNC_formula_call_sql"(c.call));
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
    UPDATE "F_treatments" SET hash = v_hash WHERE name = t.name;
  END LOOP;
END $$;

CREATE PROCEDURE "F_PROC_declare_treatment"(p_name text, p_args text, p_returns text, p_template text, p_calls jsonb)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "F_treatments" (name, args, returns, template, calls) VALUES (p_name, p_args, p_returns, p_template, p_calls);
  CALL "F_PROC_compile_treatments"(p_name);
END $$;

-- Posé sur les tables d'où viennent les formules réglées : un réglage recompile aussitôt les traitements qui l'emploient.
CREATE FUNCTION "F_FUNC_recompile"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  CALL "F_PROC_compile_treatments"();
  RETURN NULL;
END $$;

-- ===================================================================================================================
-- 2. Ce que lit un traitement, et l'empreinte de ses résultats
-- ===================================================================================================================

-- Tables et traitements atteints depuis des fonctions ou des vues du moteur, en suivant tout ce qu'elles nomment. Une table de l'hôte
-- n'est vue qu'à travers une prise ; son nom porte alors celui de son schéma (`public.payments`).
CREATE FUNCTION "F_FUNC_graph"(p_names text[], OUT tables text[], OUT treatments text[])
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
    CROSS JOIN LATERAL (SELECT DISTINCT m[1] AS word FROM regexp_matches(n.source, '[A-Za-z_]\w*', 'g') m) w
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
              OR c.relname NOT IN ('F_objects', 'F_states', 'F_transitions', 'F_settings', 'F_formulas', 'F_treatments', 'F_procedures', 'F_fingerprints', 'F_versions')
           ORDER BY 1),
         ARRAY(SELECT DISTINCT t.name FROM "F_treatments" t JOIN named n ON n.name = t.name ORDER BY 1) $$;

-- Ce dont dépend une lecture pour un profil : la version de chaque table lue et l'état de chaque traitement employé.
CREATE FUNCTION "F_FUNC_inputs"(p_procedure text, p_profile text) RETURNS TABLE (kind text, name text, value text)
LANGUAGE sql STABLE AS $$
  SELECT 'table', t.name, coalesce(sum(v.ver), 0)::text
  FROM "F_procedures" p
  CROSS JOIN LATERAL unnest(p.tables) AS t(name)
  LEFT JOIN "F_EXT_0_versions" v ON v.table_name = t.name AND v.user_id IN (p_profile, '*')
  WHERE p.name = p_procedure
  GROUP BY t.name
  UNION ALL
  SELECT 'treatment', t.name, t.hash
  FROM "F_procedures" p
  JOIN "F_treatments" t ON t.name = ANY (p.treatments)
  WHERE p.name = p_procedure $$;

CREATE FUNCTION "F_FUNC_fingerprint"(p_procedure text, p_profile text, p_day date, p_shared boolean DEFAULT false) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT md5("F_FUNC_version_code"() || '§' || p_day || '§' || coalesce(p_shared, false)::text || '§'
    || coalesce(string_agg(i.kind || '=' || i.name || ':' || i.value, '|' ORDER BY i.kind, i.name), ''))
  FROM "F_FUNC_inputs"(p_procedure, p_profile) i $$;

CREATE FUNCTION "F_FUNC_is_current"(p_procedure text, p_profile text, p_fingerprint text, p_shared boolean DEFAULT false) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "F_fingerprints" f
    WHERE (f.procedure, f.user_id, f.shared, f.fingerprint) = (p_procedure, p_profile, coalesce(p_shared, false), p_fingerprint)
  ) $$;

-- Oublie les résultats gardés d'un profil (profil supprimé, ou calcul à refaire).
CREATE PROCEDURE "F_PROC_forget_results"(p_profile text)
LANGUAGE plpgsql AS $$
DECLARE
  v_reading text;
BEGIN
  FOR v_reading IN SELECT p.reading FROM "F_procedures" p ORDER BY p.name LOOP
    EXECUTE format('DELETE FROM %I.%I WHERE user_id = $1', @schema, 'F_res_' || v_reading) USING p_profile;
  END LOOP;
  DELETE FROM "F_fingerprints" WHERE user_id = p_profile;
END $$;

-- ===================================================================================================================
-- 3. Procédures de lecture
-- ===================================================================================================================

-- Génère la procédure d'une lecture et la table de ses résultats, d'après les colonnes que rend son traitement.
-- Modes : `inputs` montre ce dont la lecture dépend ; `full` rend les lignes gardées si rien n'a changé, sinon les calcule ;
-- `store` les calcule au besoin et les garde.
CREATE PROCEDURE "F_PROC_declare_reading"(p_reading text, p_treatment text, p_position integer)
LANGUAGE plpgsql AS $$
DECLARE
  v_procedure constant text := 'F_PROC_' || p_reading;
  v_results constant text := 'F_res_' || p_reading;
  v_columns text[];
  v_definition text;
  v_list text;
  v_graph record;
  v_supports_shared boolean := false;
  v_call_args text;
BEGIN
  SELECT array_agg(a.name ORDER BY a.rank), string_agg(format('%I %s', a.name, format_type(a.type, NULL)), ', ' ORDER BY a.rank),
         string_agg(quote_ident(a.name), ', ' ORDER BY a.rank)
    INTO v_columns, v_definition, v_list
  FROM pg_proc p
  CROSS JOIN LATERAL unnest(p.proargmodes, p.proargnames, p.proallargtypes) WITH ORDINALITY AS a(mode, name, type, rank)
  WHERE p.pronamespace = to_regnamespace(quote_ident(@schema)) AND p.proname = p_treatment AND a.mode = 't';
  IF v_columns IS NULL OR 'id' <> ALL (v_columns) THEN
    RAISE EXCEPTION 'Lecture « % » : le piston % doit rendre des lignes avec une colonne id.', p_reading, p_treatment;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_proc p
    CROSS JOIN LATERAL unnest(p.proargmodes, p.proargnames) AS a(mode, name)
    WHERE p.pronamespace = to_regnamespace(quote_ident(@schema))
      AND p.proname = p_treatment
      AND a.mode = 'i'
      AND a.name = 'p_shared'
  ) INTO v_supports_shared;
  v_call_args := CASE WHEN v_supports_shared THEN 'p_profile, p_day, v_shared' ELSE 'p_profile, p_day' END;

  EXECUTE format('CREATE TABLE %I.%I (user_id text NOT NULL, shared boolean NOT NULL DEFAULT false, result_rank bigint NOT NULL, %s, PRIMARY KEY (user_id, shared, id)) WITH (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)',
    @schema, v_results, v_definition);
  SELECT g.tables, g.treatments INTO v_graph FROM "F_FUNC_graph"(ARRAY[p_treatment]) g;
  INSERT INTO "F_procedures" (reading, name, treatment, position, columns, tables, treatments, supports_shared)
  VALUES (p_reading, v_procedure, p_treatment, p_position, v_columns, v_graph.tables, v_graph.treatments, v_supports_shared);

  EXECUTE format($p$
CREATE PROCEDURE %5$I.%1$I(p_profile text, p_day date, p_mode text,
  INOUT p_cursor refcursor DEFAULT NULL, INOUT p_outcome text DEFAULT NULL, INOUT p_fingerprint text DEFAULT NULL,
  p_shared boolean DEFAULT false)
LANGUAGE plpgsql SET jit = off SET plan_cache_mode = force_generic_plan AS $body$
DECLARE
  v_rows integer;
  v_shared constant boolean := CASE WHEN %7$L::boolean THEN coalesce(p_shared, false) ELSE false END;
BEGIN
  IF p_mode = 'store' THEN PERFORM pg_advisory_xact_lock(hashtext(concat_ws(':', %5$L, %1$L, p_profile, v_shared::text))); END IF;
  p_fingerprint := "F_FUNC_fingerprint"(%1$L, p_profile, p_day, v_shared);
  CASE p_mode
  WHEN 'inputs' THEN
    p_outcome := 'inputs';
    OPEN p_cursor FOR SELECT i.kind, i.name, i.value FROM "F_FUNC_inputs"(%1$L, p_profile) i ORDER BY i.kind, i.name;
  WHEN 'full' THEN
    IF "F_FUNC_is_current"(%1$L, p_profile, p_fingerprint, v_shared) THEN
      p_outcome := 'reused';
      OPEN p_cursor FOR SELECT %4$s FROM %5$I.%2$I WHERE user_id = p_profile AND shared = v_shared ORDER BY result_rank;
    ELSE
      p_outcome := 'computed';
      OPEN p_cursor FOR SELECT %4$s FROM %5$I.%3$I(%6$s);
    END IF;
  WHEN 'store' THEN
    IF "F_FUNC_is_current"(%1$L, p_profile, p_fingerprint, v_shared) THEN
      p_outcome := 'already_stored';
    ELSE
      p_outcome := 'stored';
      DELETE FROM %5$I.%2$I WHERE user_id = p_profile AND shared = v_shared;
      INSERT INTO %5$I.%2$I (user_id, shared, result_rank, %4$s) SELECT p_profile, v_shared, row_number() OVER (), %4$s FROM %5$I.%3$I(%6$s);
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      INSERT INTO "F_fingerprints" (procedure, user_id, shared, day, fingerprint, rows) VALUES (%1$L, p_profile, v_shared, p_day, p_fingerprint, v_rows)
      ON CONFLICT (procedure, user_id, shared) DO UPDATE SET day = EXCLUDED.day, fingerprint = EXCLUDED.fingerprint, rows = EXCLUDED.rows, computed_at = now();
    END IF;
    OPEN p_cursor FOR SELECT %4$s FROM %5$I.%2$I WHERE user_id = p_profile AND shared = v_shared ORDER BY result_rank;
  ELSE
    RAISE EXCEPTION 'Mode de lecture inconnu : %%', p_mode;
  END CASE;
END $body$
$p$, v_procedure, v_results, p_treatment, v_list, @schema, v_call_args, v_supports_shared);
END $$;

-- Ouvre plusieurs lectures en un aller-retour, toujours dans le même ordre (deux lots simultanés ne se bloquent pas). Sans liste, toutes.
-- `p_opened` rend une entrée par lecture : { reading, cursor, outcome, fingerprint, ms }. `p_close` ferme les curseurs aussitôt : le lot ne
-- sert alors qu'à garder les résultats. `p_shared` sélectionne les enveloppes partagées (foyer) ou individuelles.
CREATE PROCEDURE "F_PROC_open_batch"(p_profile text, p_day date, p_readings text[] DEFAULT NULL, p_mode text DEFAULT 'full', p_close boolean DEFAULT false,
  INOUT p_opened jsonb DEFAULT NULL, p_shared boolean DEFAULT false)
LANGUAGE plpgsql AS $$
DECLARE
  p record;
  v_cursor refcursor;
  v_outcome text;
  v_fingerprint text;
  v_start timestamptz;
  v_shared constant boolean := coalesce(p_shared, false);
BEGIN
  p_opened := '[]';
  FOR p IN SELECT x.reading, x.name FROM "F_procedures" x WHERE p_readings IS NULL OR x.reading = ANY (p_readings) ORDER BY x.position, x.name LOOP
    v_start := clock_timestamp();
    v_cursor := NULL;
    EXECUTE format('CALL %I.%I($1, $2, $3, $4, $5, $6, $7)', @schema, p.name) INTO v_cursor, v_outcome, v_fingerprint
      USING p_profile, p_day, p_mode, v_cursor, v_outcome, v_fingerprint, v_shared;
    IF p_close THEN CLOSE v_cursor; END IF;
    p_opened := p_opened || jsonb_build_object('reading', p.reading, 'cursor', CASE WHEN NOT p_close THEN v_cursor::text END, 'outcome', v_outcome,
      'fingerprint', v_fingerprint, 'ms', round((extract(epoch FROM clock_timestamp() - v_start) * 1000)::numeric, 3));
  END LOOP;
END $$;

-- ===================================================================================================================
-- 4. Capteurs posés sur ce que lit le moteur
-- ===================================================================================================================

-- Pose les capteurs : un compteur sur chaque table que lisent les lectures, et la recompilation sur celles d'où viennent les formules.
-- `p_host` : sur les tables de l'hôte aussi. Faux, l'hôte branche ses propres compteurs (F_EXT_0_versions) et recompile lui-même.
-- Une table étrangère est refusée : ses changements passeraient inaperçus et une lecture rendrait d'anciens résultats.
CREATE PROCEDURE "F_PROC_watch_tables"(p_host boolean)
LANGUAGE plpgsql AS $$
DECLARE
  t record;
BEGIN
  FOR t IN
    WITH watched AS (
      SELECT DISTINCT unnest(p.tables) AS name, false AS recompiles FROM "F_procedures" p
      UNION ALL
      SELECT unnest(g.tables), true FROM "F_FUNC_graph"(ARRAY['F_EXT_0_formulas']) g
    )
    SELECT w.name, w.recompiles, c.relkind, format('%I.%I', n.nspname, c.relname) AS relation, d.parent,
           EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped) AS own
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN watched w ON w.name = CASE WHEN n.nspname = @schema THEN c.relname::text ELSE n.nspname || '.' || c.relname END
    -- Une table de détail n'a pas de profil : c'est celui de l'objet auquel elle appartient (parent_id).
    LEFT JOIN LATERAL (
      SELECT format('%I.%I', pn.nspname, pc.relname) AS parent
      FROM pg_constraint k
      JOIN pg_attribute a ON (a.attrelid, a.attname) = (c.oid, 'parent_id') AND k.conkey = ARRAY[a.attnum]
      JOIN pg_class pc ON pc.oid = k.confrelid
      JOIN pg_namespace pn ON pn.oid = pc.relnamespace
      WHERE k.conrelid = c.oid AND k.contype = 'f'
    ) d ON true
    WHERE c.relkind IN ('r', 'p', 'f') AND (p_host OR n.nspname = @schema)
    ORDER BY w.name, w.recompiles
  LOOP
    IF t.relkind = 'f' THEN
      RAISE EXCEPTION 'La table étrangère % ne peut pas être suivie : branchez une table de cette base, ou versez ses lignes au moteur.', t.name;
    ELSIF t.recompiles THEN
      EXECUTE format('CREATE OR REPLACE TRIGGER "F_TRIG_recompile" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %s
        FOR EACH STATEMENT EXECUTE FUNCTION "F_FUNC_recompile"()', t.relation);
    ELSE
      EXECUTE format('
        CREATE OR REPLACE TRIGGER "F_TRIG_versions_insert" AFTER INSERT ON %1$s REFERENCING NEW TABLE AS f_new FOR EACH STATEMENT EXECUTE FUNCTION "F_FUNC_bump_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "F_TRIG_versions_update" AFTER UPDATE ON %1$s REFERENCING OLD TABLE AS f_old NEW TABLE AS f_new FOR EACH STATEMENT EXECUTE FUNCTION "F_FUNC_bump_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "F_TRIG_versions_delete" AFTER DELETE ON %1$s REFERENCING OLD TABLE AS f_old FOR EACH STATEMENT EXECUTE FUNCTION "F_FUNC_bump_versions"(%2$s);
        CREATE OR REPLACE TRIGGER "F_TRIG_versions_truncate" AFTER TRUNCATE ON %1$s FOR EACH STATEMENT EXECUTE FUNCTION "F_FUNC_bump_versions"(%2$s);',
        t.relation,
        concat_ws(', ', quote_literal(t.name), quote_literal(CASE WHEN t.own THEN 'own' WHEN t.parent IS NOT NULL THEN 'parent' ELSE 'all' END), quote_literal(t.parent)));
    END IF;
  END LOOP;
END $$;
