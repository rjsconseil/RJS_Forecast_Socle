-- NOYAU SQL UNIFIÉ DU MOTEUR (schéma unique current_schema(), préfixe absolu M_, zéro schéma outils).
-- Regroupe :
--   A. Primitives temporelles, états/transitions (M_states, M_transitions) et métadonnées (M_object_meta)
--   B. Versions O(1) (M_versions) et triggers statement-level (M_TRIG_ver_*)
--   C. Réglages typés (M_settings), formules (M_formulas) et pré-compilateur @formule (M_treatments)
--   D. Cadre unique des procédures auto-générées (M_procedures, M_fingerprints, M_runs, M_FUNC_sql_graph)
--   E. Moteur générique d'instantanés figés (« Live-or-Frozen » : M_snapshots, M_snapshot_items)
--   F. Vues de contrôle moteur (M_VIEW_orphans, M_VIEW_guarantees)

-- ===================================================================================================================
-- A. Primitives temporelles, états/transitions et métadonnées
-- ===================================================================================================================

-- Jour compris dans une période, bornes incluses.
CREATE OR REPLACE FUNCTION "M_FUNC_in_period"(jour date, debut date, fin date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(jour BETWEEN debut AND fin, false) $$;

-- Nombre de mois du calendrier entre deux jours (janvier -> mars = 2), sans tenir compte du jour dans le mois.
CREATE OR REPLACE FUNCTION "M_FUNC_months_between"(depuis date, jusqua date) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ((extract(year FROM jusqua) - extract(year FROM depuis)) * 12
        + extract(month FROM jusqua) - extract(month FROM depuis))::integer $$;

-- Vrai si `p_code` appartient au groupe logique `p_groupe` dans `M_states` pour `(p_table, p_champ)`.
CREATE OR REPLACE FUNCTION "M_FUNC_state_in_group"(p_table text, p_champ text, p_code text, p_groupe text)
RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "M_states" e
    WHERE e."table" = p_table AND e.champ = p_champ AND e.code = p_code AND p_groupe = ANY(e.groupes)
  ) $$;

-- Vrai si la transition `p_depuis -> p_vers` est autorisée dans `M_transitions` (absence de changement = vrai).
CREATE OR REPLACE FUNCTION "M_FUNC_transition_allowed"(p_table text, p_champ text, p_depuis text, p_vers text)
RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT p_depuis IS NOT DISTINCT FROM p_vers OR NOT EXISTS (
    SELECT 1 FROM "M_transitions" t WHERE t."table" = p_table AND t.champ = p_champ
  ) OR EXISTS (
    SELECT 1 FROM "M_transitions" t
    WHERE t."table" = p_table AND t.champ = p_champ AND t.depuis = p_depuis AND t.vers = p_vers
  ) $$;

-- Trigger optionnel de contrôle des transitions d'état directement en base (`M_transitions`).
-- Activé à la demande via `M_PROC_attach_transition_triggers()` (ou `verifierTransitionsSql: true`).
CREATE OR REPLACE FUNCTION "M_FUNC_trig_state_transition"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_champ constant text := TG_ARGV[0];
  v_avant text := to_jsonb(OLD) ->> v_champ;
  v_apres text := to_jsonb(NEW) ->> v_champ;
BEGIN
  IF NOT "M_FUNC_transition_allowed"(TG_TABLE_NAME, v_champ, v_avant, v_apres) THEN
    RAISE EXCEPTION 'M_transitions : passage d''état interdit sur %.% (% -> %).',
      TG_TABLE_NAME, v_champ, coalesce(v_avant, 'NULL'), coalesce(v_apres, 'NULL')
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

-- Attache un trigger AFTER UPDATE sur chaque couple ("table", champ) présent dans `M_transitions`
-- (AFTER laisse les contraintes CHECK de liste fermée s'exécuter en premier, puis contrôle le passage d'état).
-- Supporte les tables déclarées sur un schéma secondaire dans `M_tables.schema_name`.
CREATE OR REPLACE PROCEDURE "M_PROC_attach_transition_triggers"(p_table text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  sch constant text := current_schema();
  trg text;
BEGIN
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_state_transition"() SET search_path = %I, pg_temp', sch, sch);
  FOR r IN
    SELECT DISTINCT coalesce(mt.schema_name, sch) AS tab_sch, t."table" AS tab, t.champ
    FROM "M_transitions" t
    LEFT JOIN "M_tables" mt ON mt.table_name = t."table"
    WHERE (p_table IS NULL OR t."table" = p_table)
      AND to_regclass(format('%I.%I', coalesce(mt.schema_name, sch), t."table")) IS NOT NULL
    ORDER BY 1, 2, 3
  LOOP
    trg := format('M_TRIG_transition_%s', r.champ);
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trg, r.tab_sch, r.tab);
    EXECUTE format(
      'CREATE TRIGGER %I AFTER UPDATE OF %I ON %I.%I FOR EACH ROW WHEN (OLD.%I IS DISTINCT FROM NEW.%I) EXECUTE FUNCTION %I."M_FUNC_trig_state_transition"(%L)',
      trg, r.champ, r.tab_sch, r.tab, r.champ, r.champ, sch, r.champ
    );
  END LOOP;
END $$;

-- Détache les triggers optionnels `M_TRIG_transition_*` (toutes les tables gérées ou une table ciblée, tous schémas).
CREATE OR REPLACE PROCEDURE "M_PROC_detach_transition_triggers"(p_table text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  sch constant text := current_schema();
BEGIN
  FOR r IN
    SELECT n.nspname AS tab_sch, c.relname AS tab, tg.tgname AS trg
    FROM pg_trigger tg
    JOIN pg_class c ON c.oid = tg.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE (
        n.nspname = sch
        OR EXISTS (SELECT 1 FROM "M_tables" mt WHERE mt.schema_name = n.nspname AND mt.table_name = c.relname)
      )
      AND NOT tg.tgisinternal
      AND tg.tgname LIKE 'M\_TRIG\_transition\_%'
      AND (p_table IS NULL OR c.relname = p_table)
    ORDER BY 1, 2, 3
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', r.trg, r.tab_sch, r.tab);
  END LOOP;
END $$;

-- Compile un filtre IMMUTABLE PARALLEL SAFE directement depuis `M_states` : zéro coût à l'exécution.
CREATE OR REPLACE PROCEDURE "M_PROC_sync_state_filter"(
  p_fonction text, p_param text, p_table text, p_champ text, p_groupe text)
LANGUAGE plpgsql AS $$
DECLARE
  codes text[];
  expr text;
BEGIN
  SELECT array_agg(e.code ORDER BY e.ordre) INTO codes
  FROM "M_states" e
  WHERE e."table" = p_table AND e.champ = p_champ AND p_groupe = ANY(e.groupes);
  IF coalesce(array_length(codes, 1), 0) = 0 THEN
    RAISE EXCEPTION 'M_states : aucun état dans le groupe %.%.%', p_table, p_champ, p_groupe;
  END IF;
  IF array_length(codes, 1) = 1 THEN
    expr := format('coalesce(%I = %L, false)', p_param, codes[1]);
  ELSE
    expr := format('coalesce(%I = ANY(%L::text[]), false)', p_param, codes);
  END IF;
  EXECUTE format(
    'CREATE OR REPLACE FUNCTION %I(%I text) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$ SELECT %s $f$',
    p_fonction, p_param, expr
  );
END $$;

-- Vrai si `p_champ` a été explicitement mis à null sur `(p_table, p_id)` dans `M_object_meta`.
CREATE OR REPLACE FUNCTION "M_FUNC_field_cleared"(p_table text, p_id text, p_champ text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "M_object_meta" m
    WHERE m.table_name = p_table AND m.object_id = p_id AND p_champ = ANY(coalesce(m.null_fields, '{}'::text[]))
  ) $$;

-- ===================================================================================================================
-- B. Versions O(1) (M_versions) et triggers statement-level
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_ins"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "M_versions" (user_id, table_name, ver)
  SELECT DISTINCT coalesce(user_id, '*'), TG_TABLE_NAME, 1 FROM _n
  ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_upd"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "M_versions" (user_id, table_name, ver)
  SELECT DISTINCT coalesce(u, '*'), TG_TABLE_NAME, 1
  FROM (SELECT user_id AS u FROM _o UNION ALL SELECT user_id FROM _n) x
  ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_del"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "M_versions" (user_id, table_name, ver)
  SELECT DISTINCT coalesce(user_id, '*'), TG_TABLE_NAME, 1 FROM _o
  ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_global"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "M_versions" (user_id, table_name, ver)
  VALUES ('*', TG_TABLE_NAME, 1)
  ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1;
  RETURN NULL;
END $$;

-- Versionnement par profil pour les tables détail (M_details) liées par parent_id à une table partitionnée par user_id :
-- évite toute contention sérialisable globale sur user_id='*' et préserve le cache M_fingerprints des autres profils.
CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_parent_ins"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format(
    'INSERT INTO "M_versions" (user_id, table_name, ver)
     SELECT DISTINCT coalesce(p.user_id, ''*''), $1, 1
     FROM _n r LEFT JOIN %I p ON p.id = r.parent_id
     ORDER BY 1
     ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1',
    TG_ARGV[0]
  ) USING TG_TABLE_NAME;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_parent_upd"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format(
    'INSERT INTO "M_versions" (user_id, table_name, ver)
     SELECT DISTINCT coalesce(p.user_id, ''*''), $1, 1
     FROM (SELECT parent_id FROM _o UNION ALL SELECT parent_id FROM _n) r
     LEFT JOIN %I p ON p.id = r.parent_id
     ORDER BY 1
     ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1',
    TG_ARGV[0]
  ) USING TG_TABLE_NAME;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_trig_version_parent_del"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE format(
    'INSERT INTO "M_versions" (user_id, table_name, ver)
     SELECT DISTINCT coalesce(p.user_id, ''*''), $1, 1
     FROM _o r LEFT JOIN %I p ON p.id = r.parent_id
     ORDER BY 1
     ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1',
    TG_ARGV[0]
  ) USING TG_TABLE_NAME;
  RETURN NULL;
END $$;

-- Invalidation explicite du cache (pour maintenance ou tests).
CREATE OR REPLACE PROCEDURE "M_PROC_invalidate_cache"(p_profil text DEFAULT NULL, p_table text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  IF p_table IS NOT NULL THEN
    INSERT INTO "M_versions" (user_id, table_name, ver)
    VALUES (coalesce(p_profil, '*'), p_table, 1)
    ON CONFLICT (user_id, table_name) DO UPDATE SET ver = "M_versions".ver + 1;
  ELSIF p_profil IS NOT NULL THEN
    DELETE FROM "M_fingerprints" WHERE user_id = p_profil;
  ELSE
    DELETE FROM "M_fingerprints";
  END IF;
END $$;

-- ===================================================================================================================
-- C. Réglages typés, formules (M_formulas) et pré-compilateur @formule (M_treatments)
-- ===================================================================================================================

-- M_FUNC_setting et M_FUNC_formula_sql_opt s'adaptent au schéma installé (avec ou sans tables REG_*).
DO $$
BEGIN
  IF to_regclass('"REG_parameters"') IS NOT NULL AND to_regclass('"REG_profile_parameters"') IS NOT NULL THEN
    EXECUTE $f$
      CREATE OR REPLACE FUNCTION "M_FUNC_setting"(p_cle text, p_profil text DEFAULT NULL) RETURNS jsonb
      LANGUAGE sql STABLE AS $b$
        SELECT coalesce(
          (SELECT pp.value FROM "REG_profile_parameters" pp
            WHERE pp.id = p_profil || '~' || p_cle AND pp.value IS NOT NULL AND jsonb_typeof(pp.value) <> 'null'),
          (SELECT r.value FROM "REG_parameters" r WHERE r.key = p_cle AND NOT r."isDefault"),
          (SELECT o.origine FROM "M_settings" o WHERE o.cle = p_cle)) $b$;

      CREATE OR REPLACE FUNCTION "M_FUNC_formula_sql_opt"(p_cle text) RETURNS text
      LANGUAGE plpgsql STABLE AS $b$
      DECLARE
        v_reglee text;
        v_sql text;
      BEGIN
        SELECT r.value #>> '{}' INTO v_reglee
        FROM "REG_parameters" r
        WHERE r.key IN ('calcul.' || p_cle, 'metric.' || p_cle) AND NOT r."isDefault"
        LIMIT 1;
        IF v_reglee IS NOT NULL THEN
          SELECT f."sql" INTO v_sql FROM "M_formulas" f WHERE f.cle = p_cle AND f.formule = v_reglee;
        ELSE
          SELECT f."sql" INTO v_sql FROM "M_formulas" f WHERE f.cle = p_cle AND f.origine;
        END IF;
        RETURN v_sql;
      END $b$;
    $f$;
  ELSE
    EXECUTE $f$
      CREATE OR REPLACE FUNCTION "M_FUNC_setting"(p_cle text, p_profil text DEFAULT NULL) RETURNS jsonb
      LANGUAGE sql STABLE AS $b$
        SELECT o.origine FROM "M_settings" o WHERE o.cle = p_cle $b$;

      CREATE OR REPLACE FUNCTION "M_FUNC_formula_sql_opt"(p_cle text) RETURNS text
      LANGUAGE sql STABLE AS $b$
        SELECT f."sql" FROM "M_formulas" f WHERE f.cle = p_cle AND f.origine $b$;
    $f$;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_setting_number"(p_cle text, p_profil text DEFAULT NULL) RETURNS numeric
LANGUAGE sql STABLE AS $$ SELECT ("M_FUNC_setting"(p_cle, p_profil) #>> '{}')::numeric $$;

CREATE OR REPLACE FUNCTION "M_FUNC_setting_integer"(p_cle text, p_profil text DEFAULT NULL) RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT ("M_FUNC_setting"(p_cle, p_profil) #>> '{}')::integer $$;

CREATE OR REPLACE FUNCTION "M_FUNC_setting_text"(p_cle text, p_profil text DEFAULT NULL) RETURNS text
LANGUAGE sql STABLE AS $$ SELECT "M_FUNC_setting"(p_cle, p_profil) #>> '{}' $$;

CREATE OR REPLACE FUNCTION "M_FUNC_setting_boolean"(p_cle text, p_profil text DEFAULT NULL) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT ("M_FUNC_setting"(p_cle, p_profil) #>> '{}')::boolean $$;

-- Formule SQL en vigueur (lève P0002 si aucune traduction SQL).
CREATE OR REPLACE FUNCTION "M_FUNC_formula_sql"(p_cle text) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text := "M_FUNC_formula_sql_opt"(p_cle);
BEGIN
  IF v_sql IS NULL THEN
    RAISE EXCEPTION 'Formule sans traduction SQL : %', p_cle USING ERRCODE = 'P0002';
  END IF;
  RETURN v_sql;
END $$;

-- Arrondi d'un résultat comme JavaScript (Math.round : demi vers le haut).
CREATE OR REPLACE FUNCTION "M_FUNC_rounded"(x numeric, decimales integer) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN decimales IS NULL THEN x
    ELSE round(floor(x * power(10::numeric, decimales) + 0.5) / power(10::numeric, decimales), decimales) END $$;

-- Le même arrondi, écrit en toutes lettres dans un traitement compilé : l'expression n'y est évaluée qu'une fois, sans appel de fonction.
CREATE OR REPLACE FUNCTION "M_FUNC_rounded_sql"(p_expression text, p_decimales integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN p_decimales IS NULL THEN '(' || p_expression || ')::numeric'
              WHEN p_decimales = 0 THEN 'floor((' || p_expression || ')::numeric + 0.5)'
              ELSE format('round(floor((%s)::numeric * %s + 0.5) / %s, %s)', p_expression, (10::numeric ^ p_decimales)::bigint, (10::numeric ^ p_decimales)::bigint, p_decimales) END $$;

-- Décimales d'arrondi d'une formule (0 pour des centimes).
CREATE OR REPLACE FUNCTION "M_FUNC_formula_decimals"(p_cle text) RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT f.decimales FROM "M_formulas" f WHERE f.cle = p_cle AND f.origine $$;

-- Formule en vigueur appliquée à des expressions SQL : chaque repère {nom} devient l'expression de même rang.
CREATE OR REPLACE FUNCTION "M_FUNC_formula_applied"(p_cle text, p_noms text[], p_expressions text[])
RETURNS text LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text := "M_FUNC_formula_sql"(p_cle);
  i integer;
BEGIN
  FOR i IN 1 .. coalesce(array_length(p_noms, 1), 0) LOOP
    v_sql := replace(v_sql, '{' || p_noms[i] || '}', '(' || p_expressions[i] || ')::numeric');
  END LOOP;
  RETURN regexp_replace(v_sql, '\{[^}]+\}', 'NULL::numeric', 'g');
END $$;

-- Évalue un calcul à formule sur des valeurs nommées, résultat arrondi comme le site.
CREATE OR REPLACE FUNCTION "M_FUNC_calculation"(p_cle text, p_noms text[], p_valeurs numeric[]) RETURNS numeric
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_expressions text[];
  v_resultat numeric;
BEGIN
  SELECT coalesce(array_agg('$1[' || n || ']' ORDER BY n), '{}') INTO v_expressions
  FROM generate_subscripts(p_noms, 1) AS n;
  EXECUTE 'SELECT ' || "M_FUNC_formula_applied"(p_cle, p_noms, v_expressions) INTO v_resultat USING p_valeurs;
  RETURN "M_FUNC_rounded"(v_resultat, "M_FUNC_formula_decimals"(p_cle));
END $$;

-- Extrait les clés de formules uniques référencées par les macros @formule/@formule_brute/@somme/@somme_brute/@somme_filtre.
CREATE OR REPLACE FUNCTION "M_FUNC_extract_template_formulas"(p_modele text) RETURNS text[]
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT coalesce(ARRAY(
    SELECT DISTINCT trim(m[1])
    FROM regexp_matches(coalesce(p_modele, ''), '@(?:formule_brute|formule|somme_filtre|somme_brute|somme)\(\s*([A-Za-z0-9_.-]+)', 'g') m
    ORDER BY 1
  ), '{}'::text[]) $$;

-- Résout toutes les macros @formule/@formule_brute/@somme/@somme_brute/@somme_filtre d'un modèle SQL.
-- Syntaxes :
--   @formule(cle | k1 => expr1, k2 => expr2)
--   @formule_brute(cle | k1 => expr1, k2 => expr2)
--   @somme(cle | k1 => expr1, k2 => expr2)
--   @somme_brute(cle | k1 => expr1, k2 => expr2)
--   @somme_filtre(cle ; condition | k1 => expr1, k2 => expr2)
CREATE OR REPLACE FUNCTION "M_FUNC_resolve_formula_macros"(p_modele text) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  len constant integer := length(p_modele);
  i integer := 1;
  out_sql text := '';
  ch text;
  in_sq boolean := false;
  m text[];
  macro text;
  j integer;
  depth integer;
  sub_sq boolean;
  sub_dq boolean;
  inner_txt text;
  pipe_pos integer;
  semi_pos integer;
  header text;
  bindings text;
  cle text;
  cond text;
  k integer;
  seg_start integer;
  part text;
  arrow_pos integer;
  noms text[];
  exprs text[];
  v_brute text;
  v_dec integer;
  v_rempl text;
BEGIN
  WHILE i <= len LOOP
    ch := substr(p_modele, i, 1);
    IF in_sq THEN
      out_sql := out_sql || ch;
      IF ch = '''' THEN
        IF i < len AND substr(p_modele, i + 1, 1) = '''' THEN
          out_sql := out_sql || '''';
          i := i + 2;
          CONTINUE;
        END IF;
        in_sq := false;
      END IF;
      i := i + 1;
      CONTINUE;
    END IF;
    IF ch = '''' THEN
      in_sq := true;
      out_sql := out_sql || ch;
      i := i + 1;
      CONTINUE;
    END IF;
    IF ch = '@' THEN
      m := regexp_match(substr(p_modele, i), '^@(formule_brute|formule|somme_filtre|somme_brute|somme)\(');
      IF m IS NOT NULL THEN
        macro := m[1];
        j := i + length(macro) + 2; -- juste après '('
        depth := 1;
        sub_sq := false;
        sub_dq := false;
        WHILE j <= len AND depth > 0 LOOP
          ch := substr(p_modele, j, 1);
          IF sub_sq THEN
            IF ch = '''' THEN
              IF j < len AND substr(p_modele, j + 1, 1) = '''' THEN j := j + 2; CONTINUE; END IF;
              sub_sq := false;
            END IF;
          ELSIF sub_dq THEN
            IF ch = '"' THEN
              IF j < len AND substr(p_modele, j + 1, 1) = '"' THEN j := j + 2; CONTINUE; END IF;
              sub_dq := false;
            END IF;
          ELSE
            IF ch = '''' THEN sub_sq := true;
            ELSIF ch = '"' THEN sub_dq := true;
            ELSIF ch = '(' THEN depth := depth + 1;
            ELSIF ch = ')' THEN depth := depth - 1;
            END IF;
          END IF;
          j := j + 1;
        END LOOP;
        IF depth <> 0 THEN
          RAISE EXCEPTION 'Macro @% non fermée dans le modèle SQL', macro;
        END IF;
        inner_txt := substr(p_modele, i + length(macro) + 2, j - (i + length(macro) + 2) - 1);

        -- Trouver le premier '|' au niveau 0.
        pipe_pos := 0;
        depth := 0; sub_sq := false; sub_dq := false;
        FOR k IN 1 .. length(inner_txt) LOOP
          ch := substr(inner_txt, k, 1);
          IF sub_sq THEN
            IF ch = '''' THEN sub_sq := false; END IF;
          ELSIF sub_dq THEN
            IF ch = '"' THEN sub_dq := false; END IF;
          ELSIF ch = '''' THEN sub_sq := true;
          ELSIF ch = '"' THEN sub_dq := true;
          ELSIF ch = '(' THEN depth := depth + 1;
          ELSIF ch = ')' THEN depth := depth - 1;
          ELSIF ch = '|' AND depth = 0 AND substr(inner_txt, k, 2) <> '||' AND (k = 1 OR substr(inner_txt, k - 1, 1) <> '|') THEN
            pipe_pos := k;
            EXIT;
          END IF;
        END LOOP;
        IF pipe_pos = 0 THEN
          header := btrim(inner_txt);
          bindings := '';
        ELSE
          header := btrim(substr(inner_txt, 1, pipe_pos - 1));
          bindings := btrim(substr(inner_txt, pipe_pos + 1));
        END IF;

        cond := NULL;
        IF macro = 'somme_filtre' THEN
          semi_pos := strpos(header, ';');
          IF semi_pos = 0 THEN
            RAISE EXCEPTION 'Macro @somme_filtre : condition attendue après « ; » (%).', header;
          END IF;
          cle := btrim(substr(header, 1, semi_pos - 1));
          cond := btrim(substr(header, semi_pos + 1));
        ELSE
          cle := header;
        END IF;

        -- Découper les liaisons `k => expr` sur les virgules au niveau 0.
        noms := '{}'::text[];
        exprs := '{}'::text[];
        IF length(bindings) > 0 THEN
          seg_start := 1;
          depth := 0; sub_sq := false; sub_dq := false;
          FOR k IN 1 .. length(bindings) + 1 LOOP
            ch := CASE WHEN k <= length(bindings) THEN substr(bindings, k, 1) ELSE ',' END;
            IF k <= length(bindings) THEN
              IF sub_sq THEN
                IF ch = '''' THEN sub_sq := false; END IF;
                CONTINUE;
              ELSIF sub_dq THEN
                IF ch = '"' THEN sub_dq := false; END IF;
                CONTINUE;
              ELSIF ch = '''' THEN sub_sq := true; CONTINUE;
              ELSIF ch = '"' THEN sub_dq := true; CONTINUE;
              ELSIF ch = '(' THEN depth := depth + 1; CONTINUE;
              ELSIF ch = ')' THEN depth := depth - 1; CONTINUE;
              END IF;
            END IF;
            IF ch = ',' AND depth = 0 THEN
              part := btrim(substr(bindings, seg_start, k - seg_start));
              seg_start := k + 1;
              IF length(part) > 0 THEN
                arrow_pos := strpos(part, '=>');
                IF arrow_pos = 0 THEN
                  RAISE EXCEPTION 'Macro @%(%) : liaison attendue sous la forme nom => expr (reçu : %)', macro, cle, part;
                END IF;
                noms := array_append(noms, btrim(substr(part, 1, arrow_pos - 1)));
                exprs := array_append(exprs, btrim(substr(part, arrow_pos + 2)));
              END IF;
            END IF;
          END LOOP;
        END IF;

        v_brute := "M_FUNC_formula_applied"(cle, noms, exprs);
        v_dec := "M_FUNC_formula_decimals"(cle);
        IF macro = 'formule_brute' THEN
          v_rempl := '(' || v_brute || ')';
        ELSIF macro = 'formule' THEN
          v_rempl := "M_FUNC_rounded_sql"(v_brute, v_dec);
        ELSIF macro = 'somme' THEN
          v_rempl := "M_FUNC_rounded_sql"('coalesce(sum(' || v_brute || '), 0)', v_dec);
        ELSIF macro = 'somme_brute' THEN
          v_rempl := "M_FUNC_rounded_sql"('sum(' || v_brute || ')', v_dec);
        ELSIF macro = 'somme_filtre' THEN
          v_rempl := "M_FUNC_rounded_sql"('coalesce(sum(' || v_brute || ') FILTER (WHERE ' || cond || '), 0)', v_dec);
        END IF;
        out_sql := out_sql || v_rempl;
        i := j;
        CONTINUE;
      END IF;
    END IF;
    out_sql := out_sql || ch;
    i := i + 1;
  END LOOP;
  RETURN out_sql;
END $$;

-- Pré-compile un traitement (ou tous les traitements dont une formule en vigueur a changé) en fonction LANGUAGE sql STABLE.
CREATE OR REPLACE PROCEDURE "M_PROC_compile_treatments"(
  p_nom text DEFAULT NULL, p_tolerer_manquante boolean DEFAULT false)
LANGUAGE plpgsql AS $$
DECLARE
  t record;
  v_hash text;
  v_manquante boolean;
  v_corps text;
  v_opts text;
BEGIN
  FOR t IN
    SELECT nom, args, retour, modele, formules, options, "compileLe"
    FROM "M_treatments"
    WHERE p_nom IS NULL OR nom = p_nom
    ORDER BY nom
  LOOP
    -- Vérifier si toutes les formules du traitement disposent de leur traduction SQL.
    SELECT bool_or("M_FUNC_formula_sql_opt"(f) IS NULL),
           md5(coalesce(string_agg(f || '=' || coalesce("M_FUNC_formula_sql_opt"(f), '') || ':' || coalesce("M_FUNC_formula_decimals"(f)::text, ''), '|' ORDER BY f), ''))
      INTO v_manquante, v_hash
    FROM unnest(t.formules) AS f;

    IF coalesce(v_manquante, false) THEN
      IF p_tolerer_manquante THEN CONTINUE; END IF;
      -- Déclenche le message d'erreur P0002 standard.
      PERFORM "M_FUNC_formula_sql"(f) FROM unnest(t.formules) AS f WHERE "M_FUNC_formula_sql_opt"(f) IS NULL LIMIT 1;
    END IF;

    IF p_nom IS NULL AND t."compileLe" IS NOT NULL THEN
      -- Ne recompiler que si l'empreinte des formules en vigueur diffère de la fonction actuellement compilée.
      IF EXISTS (
        SELECT 1 FROM pg_proc p
        WHERE p.proname = t.nom::name AND p.pronamespace = quote_ident(current_schema())::regnamespace
          AND p.prosrc LIKE '/* m_hash:' || coalesce(v_hash, '') || ' */%'
      ) THEN
        CONTINUE;
      END IF;
    END IF;

    v_corps := "M_FUNC_resolve_formula_macros"(t.modele);
    v_opts := CASE WHEN length(btrim(coalesce(t.options, ''))) > 0 THEN ' ' || btrim(t.options) ELSE '' END;
    IF position('jit' IN lower(v_opts)) = 0 THEN
      v_opts := v_opts || ' SET jit = off';
    END IF;
    IF position('plan_cache_mode' IN lower(v_opts)) = 0 THEN
      v_opts := v_opts || ' SET plan_cache_mode = force_generic_plan';
    END IF;
    IF upper(ltrim(t.retour)) LIKE 'TABLE%' OR upper(ltrim(t.retour)) LIKE 'SETOF%' THEN
      EXECUTE format(
        'CREATE OR REPLACE FUNCTION %I(%s) RETURNS %s LANGUAGE plpgsql STABLE%s AS $m_c$/* m_hash:%s */' || E'\n'
        || '#variable_conflict use_column' || E'\n'
        || 'BEGIN' || E'\n'
        || '  RETURN QUERY %s;' || E'\n'
        || 'END $m_c$',
        t.nom, t.args, t.retour, v_opts, coalesce(v_hash, ''), v_corps
      );
    ELSE
      EXECUTE format(
        'CREATE OR REPLACE FUNCTION %I(%s) RETURNS %s LANGUAGE plpgsql STABLE%s AS $m_c$/* m_hash:%s */' || E'\n'
        || '#variable_conflict use_column' || E'\n'
        || 'BEGIN' || E'\n'
        || '  RETURN (%s);' || E'\n'
        || 'END $m_c$',
        t.nom, t.args, t.retour, v_opts, coalesce(v_hash, ''), v_corps
      );
    END IF;
    UPDATE "M_treatments" SET "compileLe" = now() WHERE nom = t.nom;
  END LOOP;
END $$;

-- Déclare un traitement paramétré par macros @formule(...) et le compile immédiatement en fonction SQL native.
CREATE OR REPLACE PROCEDURE "M_PROC_declare_treatment"(
  p_nom text, p_args text, p_retour text, p_modele text, p_fichier text, p_options text DEFAULT '')
LANGUAGE plpgsql AS $$
DECLARE
  v_formules text[] := "M_FUNC_extract_template_formulas"(p_modele);
BEGIN
  INSERT INTO "M_treatments" (nom, args, retour, modele, formules, options, fichier, "compileLe")
  VALUES (p_nom, p_args, p_retour, p_modele, v_formules, coalesce(p_options, ''), p_fichier, NULL)
  ON CONFLICT (nom) DO UPDATE SET
    args = EXCLUDED.args,
    retour = EXCLUDED.retour,
    modele = EXCLUDED.modele,
    formules = EXCLUDED.formules,
    options = EXCLUDED.options,
    fichier = EXCLUDED.fichier,
    "compileLe" = NULL;
  CALL "M_PROC_compile_treatments"(p_nom, false);
END $$;

-- Triggers de recompilation automatique dès qu'une formule change (M_formulas ou REG_parameters).
CREATE OR REPLACE FUNCTION "M_FUNC_trig_recompile_formulas"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "M_treatments" LIMIT 1) THEN
    CALL "M_PROC_compile_treatments"(NULL, true);
  END IF;
  RETURN NULL;
END $$;

-- Attache les triggers O(1) de versionnement à toutes les tables gérées (y compris sur schémas secondaires M_tables.schema_name) + recompilation @formule.
CREATE OR REPLACE PROCEDURE "M_PROC_attach_version_triggers"()
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  a_user_id boolean;
  v_parent text;
  v_parent_user_id boolean;
  sch constant text := current_schema();
BEGIN
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_ins"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_upd"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_del"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_global"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_parent_ins"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_parent_upd"() SET search_path = %I, pg_temp', sch, sch);
  EXECUTE format('ALTER FUNCTION %I."M_FUNC_trig_version_parent_del"() SET search_path = %I, pg_temp', sch, sch);

  FOR r IN
    SELECT DISTINCT x.tab_sch, x.nom FROM (
      SELECT coalesce(schema_name, sch) AS tab_sch, table_name AS nom FROM "M_tables"
      UNION
      SELECT sch AS tab_sch, detail_table AS nom FROM "M_details"
      UNION
      SELECT sch AS tab_sch, unnest(ARRAY['M_object_meta', 'M_snapshots', 'M_snapshot_items', 'M_formulas', 'M_settings', 'M_states', 'M_transitions', 'M_lists', 'M_interfaces',
                          'M_app_signatures', 'M_app_groups', 'M_app_group_members', 'M_app_module_params'])
    ) x
    WHERE to_regclass(format('%I.%I', x.tab_sch, x.nom)) IS NOT NULL
    ORDER BY 1, 2
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass(format('%I.%I', r.tab_sch, r.nom))
        AND a.attname = 'user_id' AND NOT a.attisdropped
    ) INTO a_user_id;

    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_ver_ins" ON %I.%I', r.tab_sch, r.nom);
    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_ver_upd" ON %I.%I', r.tab_sch, r.nom);
    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_ver_del" ON %I.%I', r.tab_sch, r.nom);
    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_ver_trunc" ON %I.%I', r.tab_sch, r.nom);
    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_ver_global" ON %I.%I', r.tab_sch, r.nom);

    IF a_user_id THEN
      EXECUTE format('CREATE TRIGGER "M_TRIG_ver_ins" AFTER INSERT ON %I.%I REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_ins"()', r.tab_sch, r.nom, sch);
      EXECUTE format('CREATE TRIGGER "M_TRIG_ver_upd" AFTER UPDATE ON %I.%I REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_upd"()', r.tab_sch, r.nom, sch);
      EXECUTE format('CREATE TRIGGER "M_TRIG_ver_del" AFTER DELETE ON %I.%I REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_del"()', r.tab_sch, r.nom, sch);
      EXECUTE format('CREATE TRIGGER "M_TRIG_ver_trunc" AFTER TRUNCATE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_global"()', r.tab_sch, r.nom, sch);
    ELSE
      SELECT d.table_name INTO v_parent FROM "M_details" d WHERE d.detail_table = r.nom LIMIT 1;
      v_parent_user_id := false;
      IF v_parent IS NOT NULL AND to_regclass(format('%I.%I', sch, v_parent)) IS NOT NULL THEN
        SELECT EXISTS (
          SELECT 1 FROM pg_attribute a
          WHERE a.attrelid = to_regclass(format('%I.%I', sch, v_parent))
            AND a.attname = 'user_id' AND NOT a.attisdropped
        ) INTO v_parent_user_id;
      END IF;
      IF v_parent_user_id THEN
        EXECUTE format('CREATE TRIGGER "M_TRIG_ver_ins" AFTER INSERT ON %I.%I REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_parent_ins"(%L)', r.tab_sch, r.nom, sch, v_parent);
        EXECUTE format('CREATE TRIGGER "M_TRIG_ver_upd" AFTER UPDATE ON %I.%I REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_parent_upd"(%L)', r.tab_sch, r.nom, sch, v_parent);
        EXECUTE format('CREATE TRIGGER "M_TRIG_ver_del" AFTER DELETE ON %I.%I REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_parent_del"(%L)', r.tab_sch, r.nom, sch, v_parent);
        EXECUTE format('CREATE TRIGGER "M_TRIG_ver_trunc" AFTER TRUNCATE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_global"()', r.tab_sch, r.nom, sch);
      ELSE
        EXECUTE format('CREATE TRIGGER "M_TRIG_ver_global" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I.%I FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_version_global"()', r.tab_sch, r.nom, sch);
      END IF;
    END IF;
  END LOOP;

  -- Recompilation automatique des fonctions @formule sur modification de M_formulas ou REG_parameters.
  EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_formulas_recompile" ON %I."M_formulas"', sch);
  EXECUTE format('CREATE TRIGGER "M_TRIG_formulas_recompile" AFTER INSERT OR UPDATE OR DELETE ON %I."M_formulas" FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_recompile_formulas"()', sch, sch);
  IF to_regclass(format('%I."REG_parameters"', sch)) IS NOT NULL THEN
    EXECUTE format('DROP TRIGGER IF EXISTS "M_TRIG_reg_formulas_recompile" ON %I."REG_parameters"', sch);
    EXECUTE format('CREATE TRIGGER "M_TRIG_reg_formulas_recompile" AFTER INSERT OR UPDATE OR DELETE ON %I."REG_parameters" FOR EACH STATEMENT EXECUTE FUNCTION %I."M_FUNC_trig_recompile_formulas"()', sch, sch);
  END IF;
END $$;

-- ===================================================================================================================
-- D. Cadre unique des procédures auto-générées, empreintes O(1) et graphe SQL
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "M_FUNC_fingerprint"(parametres text, entrees text) RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT md5("M_FUNC_version_code"() || '§' || coalesce(parametres, '') || '§' || coalesce(entrees, '')) $$;

CREATE OR REPLACE FUNCTION "M_FUNC_mode_is_valid"(mode text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(mode IN ('entrees', 'total', 'enregistrer'), false) $$;

CREATE OR REPLACE FUNCTION "M_FUNC_can_write"() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT current_setting('transaction_read_only') = 'off' $$;

CREATE OR REPLACE FUNCTION "M_FUNC_memoization_token"() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN NOT "M_FUNC_can_write"() THEN 'ro'
    WHEN coalesce(current_setting('rjs.entrees_figees', true), '') NOT IN ('', 'off')
      THEN current_setting('rjs.entrees_figees', true)
    ELSE NULL
  END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_freeze_inputs"() RETURNS text
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  avant constant text := coalesce(current_setting('rjs.entrees_figees', true), '');
  seq bigint;
BEGIN
  IF avant IN ('', 'off') THEN
    seq := coalesce(nullif(current_setting('rjs.entrees_seq', true), ''), '0')::bigint + 1;
    PERFORM set_config('rjs.entrees_seq', seq::text, true);
    PERFORM set_config('rjs.entrees_figees', 'lot:' || seq::text, true);
  END IF;
  RETURN avant;
END $$;

-- Empreinte O(1) sur M_versions pour une liste de tables (mémoïsée par GUC le temps d'un lot figé ou RO).
CREATE OR REPLACE FUNCTION "M_FUNC_table_fingerprint"(p_profil text, p_tables text[], p_cle_memo text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  jeton constant text := "M_FUNC_memoization_token"();
  guc_cle text;
  entete text;
  memo text;
  valeur text;
BEGIN
  IF jeton IS NOT NULL AND p_cle_memo IS NOT NULL THEN
    guc_cle := 'm_inputs.' || p_cle_memo;
    entete := current_schema() || '|' || coalesce(p_profil, '') || '|' || jeton || '|';
    memo := current_setting(guc_cle, true);
    IF memo IS NOT NULL AND left(memo, length(entete)) = entete THEN
      RETURN substr(memo, length(entete) + 1);
    END IF;
  END IF;
  SELECT md5(coalesce(string_agg(t.nom || '=' || coalesce(v_u.ver, 0) || ':' || coalesce(v_g.ver, 0), '|' ORDER BY t.nom), ''))
    INTO valeur
  FROM unnest(p_tables) AS t(nom)
  LEFT JOIN "M_versions" v_u ON v_u.user_id = p_profil AND v_u.table_name = t.nom
  LEFT JOIN "M_versions" v_g ON v_g.user_id = '*' AND v_g.table_name = t.nom;
  IF jeton IS NOT NULL AND p_cle_memo IS NOT NULL THEN
    PERFORM set_config(guc_cle, entete || valeur, true);
  END IF;
  RETURN valeur;
END $$;

CREATE TABLE IF NOT EXISTS "M_materialization_exclusions" (
  procedure text PRIMARY KEY,
  actif boolean NOT NULL DEFAULT true,
  raison text NOT NULL DEFAULT '',
  "modifieLe" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "M_fingerprints_user" ON "M_fingerprints" (user_id);
CREATE INDEX IF NOT EXISTS "M_runs_started_at" ON "M_runs" ("lanceLe");

-- Vrai par défaut pour toute procédure : devient faux uniquement si la procédure est exclue dans M_materialization_exclusions (actif = true).
CREATE OR REPLACE FUNCTION "M_FUNC_materialization_active"(p_nom text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM "M_materialization_exclusions" e
    WHERE e.procedure = p_nom AND e.actif
  ) $$;

-- Active (p_active = true : retire l'exception) ou désactive (p_active = false : inscrit l'exception) la matérialisation d'une procédure.
-- Si p_purger = true lors d'une désactivation, purge également les lignes de cache devenues inutiles dans <SEC>_res_* et M_fingerprints.
CREATE OR REPLACE PROCEDURE "M_PROC_set_materialization"(
  p_procedure text, p_active boolean, p_raison text DEFAULT NULL, p_purger boolean DEFAULT false)
LANGUAGE plpgsql AS $$
DECLARE
  v_tab text;
BEGIN
  IF p_procedure IS NULL OR trim(p_procedure) = '' THEN
    RAISE EXCEPTION 'M_materialization_exclusions : nom de procédure requis.';
  END IF;
  IF coalesce(p_active, true) THEN
    DELETE FROM "M_materialization_exclusions" WHERE procedure = p_procedure;
  ELSE
    INSERT INTO "M_materialization_exclusions" (procedure, actif, raison, "modifieLe")
    VALUES (p_procedure, true, coalesce(p_raison, ''), now())
    ON CONFLICT (procedure) DO UPDATE
      SET actif = true,
          raison = CASE WHEN p_raison IS NOT NULL THEN p_raison ELSE "M_materialization_exclusions".raison END,
          "modifieLe" = now();
    IF coalesce(p_purger, false) THEN
      DELETE FROM "M_fingerprints" WHERE procedure = p_procedure;
      SELECT "tableResultat" INTO v_tab FROM "M_procedures" WHERE nom = p_procedure;
      IF v_tab IS NOT NULL AND to_regclass(format('%I.%I', current_schema(), v_tab)) IS NOT NULL THEN
        EXECUTE format('TRUNCATE TABLE %I', v_tab);
      END IF;
    END IF;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_result_is_current"(nom text, profil text, empreinte text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM "M_fingerprints" e
                 WHERE e.procedure = nom AND e.user_id = profil AND e."empreinteResultat" = empreinte) $$;

CREATE OR REPLACE FUNCTION "M_FUNC_lock"(nom text, profil text) RETURNS void
LANGUAGE sql AS $$ SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':' || nom || ':' || profil)) $$;

CREATE OR REPLACE PROCEDURE "M_PROC_record_inputs"(nom text, profil text, params text, empreinte text)
LANGUAGE sql AS $$
  INSERT INTO "M_fingerprints" (procedure, user_id, parametres, "empreinteEntrees", "entreesLe")
  VALUES (nom, profil, params, empreinte, now())
  ON CONFLICT (procedure, user_id) DO UPDATE
    SET parametres = EXCLUDED.parametres, "empreinteEntrees" = EXCLUDED."empreinteEntrees", "entreesLe" = EXCLUDED."entreesLe" $$;

CREATE OR REPLACE PROCEDURE "M_PROC_record_result"(nom text, profil text, params text, empreinte text, nb integer)
LANGUAGE sql AS $$
  INSERT INTO "M_fingerprints" (procedure, user_id, parametres, "empreinteEntrees", "entreesLe", "empreinteResultat", "resultatLe", lignes)
  VALUES (nom, profil, params, empreinte, now(), empreinte, now(), nb)
  ON CONFLICT (procedure, user_id) DO UPDATE
    SET parametres = EXCLUDED.parametres, "empreinteEntrees" = EXCLUDED."empreinteEntrees", "entreesLe" = EXCLUDED."entreesLe",
        "empreinteResultat" = EXCLUDED."empreinteResultat", "resultatLe" = EXCLUDED."resultatLe", lignes = EXCLUDED.lignes $$;

-- Nettoyage périodique du cache : journal M_runs (par lots), reçus SY_creation_requests expirés (par lots)
-- et lignes orphelines (profils absents de SY_users, en préservant la sentinelle globale '*').
DROP PROCEDURE IF EXISTS "M_PROC_clean_cache"(integer, bigint, bigint);
CREATE OR REPLACE PROCEDURE "M_PROC_clean_cache"(
  retention_jours integer DEFAULT 30,
  INOUT lancements_supprimes bigint DEFAULT 0,
  INOUT orphelins_supprimes bigint DEFAULT 0,
  receipt_retention_jours integer DEFAULT 7,
  lot integer DEFAULT 50000,
  INOUT recus_supprimes bigint DEFAULT 0
)
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  n bigint;
  v_lot integer := GREATEST(1, coalesce(lot, 50000));
  v_seuil timestamptz;
  v_seuil_recus timestamptz;
BEGIN
  lancements_supprimes := 0;
  orphelins_supprimes := 0;
  recus_supprimes := 0;
  IF retention_jours IS NOT NULL AND retention_jours >= 0 THEN
    v_seuil := now() - make_interval(days => retention_jours);
    LOOP
      DELETE FROM "M_runs"
      WHERE ctid IN (
        SELECT ctid FROM "M_runs"
        WHERE "lanceLe" < v_seuil
        LIMIT v_lot
      );
      GET DIAGNOSTICS n = ROW_COUNT;
      lancements_supprimes := lancements_supprimes + n;
      EXIT WHEN n < v_lot;
    END LOOP;
  END IF;
  IF receipt_retention_jours IS NOT NULL AND receipt_retention_jours > 0
     AND to_regclass(format('%I.%I', current_schema(), 'SY_creation_requests')) IS NOT NULL THEN
    v_seuil_recus := now() - make_interval(days => receipt_retention_jours);
    LOOP
      EXECUTE format(
        'WITH supprimes AS (
           DELETE FROM %I
           WHERE ctid IN (
             SELECT ctid FROM %I
             WHERE "completedAt" IS NOT NULL AND "completedAt" < $1
             LIMIT $2
           )
           RETURNING id
         ), nettoyage AS (
           DELETE FROM "M_object_meta" m
           USING supprimes s
           WHERE m.table_name = ''SY_creation_requests'' AND m.object_id = s.id
         )
         SELECT count(*)::bigint FROM supprimes',
        'SY_creation_requests', 'SY_creation_requests'
      ) INTO n USING v_seuil_recus, v_lot;
      recus_supprimes := recus_supprimes + coalesce(n, 0);
      EXIT WHEN coalesce(n, 0) < v_lot;
    END LOOP;
  END IF;
  IF to_regclass(format('%I.%I', current_schema(), 'SY_users')) IS NOT NULL THEN
    DELETE FROM "M_fingerprints" e
    WHERE e.user_id <> '*' AND NOT EXISTS (SELECT 1 FROM "SY_users" u WHERE u.id = e.user_id);
    GET DIAGNOSTICS n = ROW_COUNT;
    orphelins_supprimes := orphelins_supprimes + n;
    DELETE FROM "M_versions" v
    WHERE v.user_id <> '*' AND NOT EXISTS (SELECT 1 FROM "SY_users" u WHERE u.id = v.user_id);
    FOR r IN
      SELECT tablename FROM pg_tables
      WHERE schemaname = current_schema() AND tablename ~ '^[A-Z]+_(ent|res)_'
      ORDER BY tablename
    LOOP
      EXECUTE format('DELETE FROM %I t WHERE t.user_id <> ''*'' AND NOT EXISTS (SELECT 1 FROM "SY_users" u WHERE u.id = t.user_id)', r.tablename);
      GET DIAGNOSTICS n = ROW_COUNT;
      orphelins_supprimes := orphelins_supprimes + n;
    END LOOP;
  END IF;
END $$;

-- Archivage / purge maîtrisée du journal des commandes M_journal (par lots bornés).
-- retention_jours = 0 (ou NULL) : désactivé (tout garder, 0 suppression) ; sinon exige >= 7 jours.
DROP PROCEDURE IF EXISTS "M_PROC_archive_journal"(integer, boolean, bigint);
CREATE OR REPLACE PROCEDURE "M_PROC_archive_journal"(
  retention_jours integer DEFAULT 365,
  dry_run boolean DEFAULT false,
  INOUT supprimees bigint DEFAULT 0,
  p_lot integer DEFAULT 50000
)
LANGUAGE plpgsql AS $$
DECLARE
  v_seuil timestamptz;
  v_lot integer := GREATEST(1, coalesce(p_lot, 50000));
  n bigint;
BEGIN
  supprimees := 0;
  IF retention_jours IS NULL OR retention_jours = 0 THEN
    RETURN;
  END IF;
  IF retention_jours < 7 THEN
    RAISE EXCEPTION 'M_PROC_archive_journal : retention_jours doit être 0 (désactivé) ou >= 7 (reçu : %).', retention_jours
      USING ERRCODE = '22023';
  END IF;
  v_seuil := now() - make_interval(days => retention_jours);
  IF coalesce(dry_run, false) THEN
    SELECT count(*)::bigint INTO supprimees
    FROM "M_journal"
    WHERE at ~ '^\d{4}-\d{2}-\d{2}' AND at::timestamptz < v_seuil;
    RETURN;
  END IF;
  LOOP
    DELETE FROM "M_journal"
    WHERE ctid IN (
      SELECT ctid FROM "M_journal"
      WHERE at ~ '^\d{4}-\d{2}-\d{2}' AND at::timestamptz < v_seuil
      LIMIT v_lot
    );
    GET DIAGNOSTICS n = ROW_COUNT;
    supprimees := supprimees + n;
    EXIT WHEN n < v_lot;
  END LOOP;
END $$;

-- Graphe transitif des objets SQL du schéma courant et des schémas externes appelés (fonctions compilées, vues M_EXT_* et schémas compagnons).
CREATE OR REPLACE FUNCTION "M_FUNC_sql_graph"(p_sql text,
  OUT tables_lues text[], OUT formules_lues text[], OUT reglages_lus text[])
LANGUAGE plpgsql STABLE AS $$
DECLARE
  corps text;
  noms_visites text[];
  sch_courant constant text := current_schema();
  exclues constant text[] := ARRAY[
    'M_store', 'M_tables', 'M_entities', 'M_relations', 'M_journal', 'M_limits', 'M_partitions',
    'M_columns', 'M_object_meta', 'M_details', 'M_sql_objects', 'M_readings', 'M_formulas',
    'M_settings', 'M_states', 'M_transitions', 'M_diagnostics', 'M_lists', 'M_versions', 'M_interfaces',
    'M_app_signatures', 'M_app_groups', 'M_app_group_members', 'M_app_module_params',
    'M_treatments', 'M_procedures', 'M_materialization_exclusions', 'M_fingerprints', 'M_runs'
  ];
BEGIN
  WITH RECURSIVE objets(sch, nom, rel_oid, source) AS (
    SELECT sch_courant COLLATE "C", ''::text COLLATE "C", NULL::oid, coalesce(p_sql, '') COLLATE "C"
    UNION
    SELECT d.sch, d.nom, d.rel_oid, d.source
    FROM objets o
    CROSS JOIN LATERAL (
      -- Appels dans le schéma de l'objet courant (fonctions, vues, pistons)
      SELECT o.sch AS cible_sch, m[1] AS cible_nom
      FROM regexp_matches(o.source, '"((?:M_)?(?:FUNC|VIEW|EXT)_\w+)"', 'g') m
      UNION
      -- Appels qualifiés inter-schémas ("AutreSchema"."Objet")
      SELECT m[1] AS cible_sch, m[2] AS cible_nom
      FROM regexp_matches(o.source, '"([A-Za-z_]\w*)"\."([A-Za-z_]\w*)"', 'g') m
    ) ref
    CROSS JOIN LATERAL (
      SELECT n.nspname::text AS sch, p.proname::text AS nom, NULL::oid AS rel_oid, p.prosrc AS source
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = ref.cible_sch AND p.proname = ref.cible_nom::name AND p.prokind = 'f'
      UNION ALL
      SELECT n.nspname::text, v.relname::text, v.oid, pg_get_viewdef(v.oid)
      FROM pg_class v
      JOIN pg_namespace n ON n.oid = v.relnamespace
      WHERE n.nspname = ref.cible_sch AND v.relname = ref.cible_nom::name AND v.relkind IN ('v', 'm')
    ) d
  ),
  -- Dépendances SQL natives (pg_rewrite / pg_depend) des vues traversées, tous schémas confondus.
  vues_dep(rel_oid) AS (
    SELECT DISTINCT o.rel_oid FROM objets o WHERE o.rel_oid IS NOT NULL
    UNION
    SELECT d.refobjid
    FROM vues_dep vd
    JOIN pg_rewrite w ON w.ev_class = vd.rel_oid
    JOIN pg_depend d ON (d.classid, d.objid, d.refclassid) = ('pg_rewrite'::regclass, w.oid, 'pg_class'::regclass)
      AND d.refobjid <> vd.rel_oid
  ),
  tables_externes AS (
    SELECT DISTINCT n.nspname::text AS ext_sch, c.relname::text AS ext_tab
    FROM (
      SELECT m[1] AS s, m[2] AS t
      FROM objets o
      CROSS JOIN LATERAL regexp_matches(o.source, '"([A-Za-z_]\w*)"\."([A-Za-z_]\w*)"', 'g') m
      WHERE m[1] <> sch_courant
    ) q
    JOIN pg_namespace n ON n.nspname = q.s
    JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = q.t::name AND c.relkind IN ('r', 'p')
  ),
  tables_trouvees AS (
    -- 1. Tables du schéma courant citées dans les corps SQL du schéma courant
    SELECT DISTINCT t.relname::text AS nom
    FROM objets o
    CROSS JOIN LATERAL regexp_matches(o.source, '"([A-Z]+_\w+)"', 'g') m
    JOIN pg_class t ON t.relname = m[1]::name AND t.relnamespace = quote_ident(current_schema())::regnamespace
    WHERE o.sch = sch_courant AND t.relkind IN ('r', 'p')
    UNION
    -- 2. Tables du schéma courant atteintes via vues inter-schémas (pg_depend)
    SELECT DISTINCT c.relname::text AS nom
    FROM vues_dep vd
    JOIN pg_class c ON c.oid = vd.rel_oid AND c.relnamespace = quote_ident(current_schema())::regnamespace AND c.relkind IN ('r', 'p')
    UNION
    -- 3. Tables du schéma courant alimentant une table externe par déclencheur synchrone
    SELECT DISTINCT tc.relname::text AS nom
    FROM tables_externes te
    JOIN pg_trigger tg ON NOT tg.tgisinternal
    JOIN pg_class tc ON tc.oid = tg.tgrelid AND tc.relnamespace = quote_ident(current_schema())::regnamespace AND tc.relkind IN ('r', 'p')
    JOIN pg_proc tp ON tp.oid = tg.tgfoid
    WHERE tp.prosrc LIKE '%' || quote_ident(te.ext_sch) || '.' || quote_ident(te.ext_tab) || '%'
    UNION
    -- 4. Tables déclarées dans M_tables sur un schéma secondaire piloté par ce moteur
    SELECT DISTINCT te.ext_tab AS nom
    FROM tables_externes te
    JOIN "M_tables" mt ON mt.table_name = te.ext_tab AND mt.schema_name = te.ext_sch
  )
  SELECT string_agg(o.source, E'\n') FILTER (WHERE o.sch = sch_courant),
         ARRAY(SELECT DISTINCT o.nom FROM objets o WHERE o.sch = sch_courant AND o.nom <> ''),
         coalesce(ARRAY(
           SELECT DISTINCT tt.nom
           FROM tables_trouvees tt
           WHERE tt.nom !~ '^[A-Z]+_(ent|res)_' AND tt.nom <> ALL(exclues)
           ORDER BY 1
         ), '{}'::text[])
    INTO corps, noms_visites, tables_lues
  FROM objets o;

  -- Formules (appels M_FUNC_formula/calcul + formules des traitements compilés M_treatments) et réglages.
  WITH cles(sorte, cle) AS (
    SELECT m[1], m[2] FROM regexp_matches(coalesce(corps, ''),
      '"(?:M_)?FUNC_(formula|calculation|setting)\w*"\s*\(\s*''([A-Za-z0-9_.-]+)''', 'g') m
    UNION
    SELECT m[1], k[1] FROM regexp_matches(coalesce(corps, ''),
      '"(?:M_)?FUNC_(formula|setting)\w*"\(\w+\.cle\)(?:::text)?\s+FROM\s+unnest\(ARRAY\[([^\]]+)\]', 'gi') m
    CROSS JOIN LATERAL regexp_matches(m[2], '''([A-Za-z0-9_.-]+)''', 'g') k
    UNION
    SELECT 'formula'::text, unnest(tr.formules)
    FROM "M_treatments" tr
    WHERE tr.nom = ANY(coalesce(noms_visites, '{}'::text[]))
  )
  SELECT coalesce(ARRAY(SELECT DISTINCT cle FROM cles WHERE sorte IN ('formula','calculation') ORDER BY cle), '{}'::text[]),
         coalesce(ARRAY(SELECT DISTINCT cle FROM cles WHERE sorte = 'setting' ORDER BY cle), '{}'::text[])
  INTO formules_lues, reglages_lus;
END $$;

-- Déclare une procédure de calcul dans M_procedures et auto-génère :
--   1. la table de cache <SEC>_res_<traitement> (introspectée depuis pg_proc RETURNS TABLE), sauf p_enregistrer => false :
--      la procédure relit alors ses lignes à chaque appel (issue « direct »), sans rien garder ;
--   2. la procédure enveloppe PROC_<SEC>_<traitement> ;
--   3. le lot complet de section PROC_<SEC>_lot ;
--   4. la lecture nommée dans M_readings (si p_lecture est fourni) ;
--   5. l'inventaire dans M_sql_objects.
CREATE OR REPLACE PROCEDURE "M_PROC_declare_procedure"(
  p_section text, p_traitement text, p_ordre integer, p_fichier text,
  p_lecture text DEFAULT NULL, p_id_expr text DEFAULT NULL, p_ordre_resultat text DEFAULT NULL,
  p_enregistrer boolean DEFAULT true)
LANGUAGE plpgsql AS $$
DECLARE
  p_nom constant text := format('PROC_%s_%s', p_section, p_traitement);
  p_lot constant text := format('PROC_%s_lot', p_section);
  fn_calc constant text := format('FUNC_%s_%s', p_section, p_traitement);
  tab_res constant text := CASE WHEN p_enregistrer THEN format('%s_res_%s', p_section, p_traitement) END;
  fn_oid oid;
  cols_res text[];
  cols_ddl text;
  res_cols_sql text;
  res_sel_sql text;
  calc_sel_sql text;
  calc_ins_sql text;
  ordre_res_sql text;
  ordre_calc_sql text;
  calc_dep record;
  tables_ver text[];
  corps_complet text;
  ver text := "M_FUNC_version_code"();
BEGIN
  -- La fonction de calcul reçoit le profil et le jour ; ses autres paramètres, s'il y en a, ont une valeur par défaut.
  SELECT p.oid INTO fn_oid FROM pg_proc p
  WHERE p.pronamespace = quote_ident(current_schema())::regnamespace AND p.proname = fn_calc AND p.pronargs - p.pronargdefaults = 2
    AND p.proargtypes[0] = 'text'::regtype AND p.proargtypes[1] = 'date'::regtype;
  IF fn_oid IS NULL THEN
    RAISE EXCEPTION 'M_procedures (%) : fonction de calcul %(text, date) introuvable', p_nom, fn_calc;
  END IF;

  -- Introspection des colonnes de sortie (RETURNS TABLE) depuis pg_proc.
  WITH args AS (
    SELECT u.nom, format_type(u.typ, NULL) AS typ, u.ord
    FROM pg_proc p
    CROSS JOIN LATERAL unnest(p.proargmodes, p.proargnames, p.proallargtypes) WITH ORDINALITY AS u(mode, nom, typ, ord)
    WHERE p.oid = fn_oid AND u.mode = 't'
  ),
  colonnes AS (
    SELECT 'id'::text AS nom, 'text'::text AS typ, 0::bigint AS ord
    WHERE p_id_expr IS NOT NULL AND NOT EXISTS (SELECT 1 FROM args WHERE nom = 'id')
    UNION ALL
    SELECT nom, typ, ord FROM args
  )
  SELECT array_agg(nom ORDER BY ord),
         string_agg(quote_ident(nom) || ' ' || typ || CASE WHEN nom = 'id' THEN ' NOT NULL' ELSE '' END, ', ' ORDER BY ord)
    INTO cols_res, cols_ddl
  FROM colonnes;

  IF coalesce(array_length(cols_res, 1), 0) = 0 OR NOT ('id' = ANY(cols_res)) THEN
    RAISE EXCEPTION 'M_procedures (%) : la fonction % doit retourner une table avec une colonne id (ou fournir p_id_expr)', p_nom, fn_calc;
  END IF;

  -- Auto-création de la table de cache <SEC>_res_<traitement> + tuning autovacuum MVCC.
  IF p_enregistrer THEN
    EXECUTE format(
      'CREATE TABLE IF NOT EXISTS %I (user_id text NOT NULL, %s, PRIMARY KEY (user_id, id))',
      tab_res, cols_ddl
    );
    EXECUTE format('ALTER TABLE %I SET (autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20)', tab_res);
  END IF;

  SELECT string_agg(quote_ident(c), ', ' ORDER BY ord),
         string_agg('r.' || quote_ident(c), ', ' ORDER BY ord),
         string_agg(CASE WHEN c = 'id' AND p_id_expr IS NOT NULL THEN p_id_expr || ' AS id' ELSE 'f.' || quote_ident(c) END, ', ' ORDER BY ord),
         string_agg(CASE WHEN c = 'id' AND p_id_expr IS NOT NULL THEN p_id_expr ELSE 'f.' || quote_ident(c) END, ', ' ORDER BY ord)
    INTO res_cols_sql, res_sel_sql, calc_sel_sql, calc_ins_sql
  FROM unnest(cols_res) WITH ORDINALITY AS x(c, ord);

  IF p_ordre_resultat IS NOT NULL AND NOT p_ordre_resultat = ANY(cols_res) THEN
    RAISE EXCEPTION 'M_procedures (%) : colonne de tri inconnue %', p_nom, p_ordre_resultat;
  END IF;
  ordre_res_sql := CASE WHEN p_ordre_resultat IS NOT NULL THEN ' ORDER BY r.' || quote_ident(p_ordre_resultat) ELSE '' END;
  ordre_calc_sql := CASE WHEN p_ordre_resultat IS NOT NULL THEN ' ORDER BY ' || quote_ident(p_ordre_resultat) ELSE '' END;

  -- Extraction automatique du graphe de dépendances et des tables versionnées O(1).
  SELECT tables_lues, formules_lues, reglages_lus INTO calc_dep
  FROM "M_FUNC_sql_graph"(format('SELECT * FROM %I($1, $2)', fn_calc));

  -- Inclure M_object_meta / M_snapshots / M_formulas / M_settings / REG_parameters dans tablesVersionnees si pertinents.
  WITH RECURSIVE obj(source) AS (
    SELECT format('SELECT * FROM %I($1, $2)', fn_calc) COLLATE "C"
    UNION
    SELECT d.source
    FROM obj o
    CROSS JOIN LATERAL regexp_matches(o.source, '"((?:M_)?(?:FUNC|VIEW|EXT)_\w+)"', 'g') m
    CROSS JOIN LATERAL (
      SELECT p.prosrc AS source FROM pg_proc p
      WHERE p.proname = m[1]::name AND p.pronamespace = quote_ident(current_schema())::regnamespace AND p.prokind = 'f'
      UNION ALL
      SELECT pg_get_viewdef(v.oid) FROM pg_class v
      WHERE v.relname = m[1]::name AND v.relnamespace = quote_ident(current_schema())::regnamespace AND v.relkind IN ('v','m')
    ) d
  )
  SELECT string_agg(source, E'\n') INTO corps_complet FROM obj;

  SELECT coalesce(ARRAY(
    SELECT DISTINCT t FROM (
      SELECT unnest(calc_dep.tables_lues) AS t
      UNION ALL
      SELECT 'M_object_meta' WHERE corps_complet LIKE '%"M_object_meta"%'
      UNION ALL
      SELECT 'M_snapshots' WHERE corps_complet LIKE '%"M_snapshots"%'
      UNION ALL
      SELECT 'M_snapshot_items' WHERE corps_complet LIKE '%"M_snapshot_items"%'
      UNION ALL
      SELECT unnest(ARRAY['M_formulas', 'REG_parameters']) WHERE cardinality(calc_dep.formules_lues) > 0 OR 'REG_parameters' = ANY(calc_dep.tables_lues)
      UNION ALL
      SELECT unnest(ARRAY['M_settings', 'REG_parameters', 'REG_profile_parameters']) WHERE cardinality(calc_dep.reglages_lus) > 0
    ) u
    ORDER BY 1
  ), '{}'::text[]) INTO tables_ver;

  INSERT INTO "M_procedures" (
    nom, section, traitement, ordre, "fonctionCalcul", "tableResultat", "colonnesResultat",
    "idExpr", "ordreResultat", lecture, "tablesLues", "formulesLues", "reglagesLus", "tablesVersionnees",
    "sqlResSelect", "sqlCalcSelect", "sqlResDelete", "sqlResInsert", fichier
  ) VALUES (
    p_nom, p_section, p_traitement, p_ordre, fn_calc, tab_res, cols_res,
    p_id_expr, p_ordre_resultat, p_lecture, calc_dep.tables_lues, calc_dep.formules_lues, calc_dep.reglages_lus, tables_ver,
    CASE WHEN p_enregistrer THEN format('SELECT %s FROM %I r WHERE r.user_id = $1%s', res_sel_sql, tab_res, ordre_res_sql) END,
    format('SELECT %s FROM %I($1, $2) f%s', calc_sel_sql, fn_calc, ordre_calc_sql),
    CASE WHEN p_enregistrer THEN format('DELETE FROM %I WHERE user_id = $1', tab_res) END,
    CASE WHEN p_enregistrer THEN format('INSERT INTO %I (user_id, %s) SELECT $1, %s FROM %I($1, $2) f', tab_res, res_cols_sql, calc_ins_sql, fn_calc) END,
    p_fichier
  )
  ON CONFLICT (nom) DO UPDATE SET
    section = EXCLUDED.section, traitement = EXCLUDED.traitement, ordre = EXCLUDED.ordre,
    "fonctionCalcul" = EXCLUDED."fonctionCalcul", "tableResultat" = EXCLUDED."tableResultat",
    "colonnesResultat" = EXCLUDED."colonnesResultat", "idExpr" = EXCLUDED."idExpr",
    "ordreResultat" = EXCLUDED."ordreResultat", lecture = EXCLUDED.lecture,
    "tablesLues" = EXCLUDED."tablesLues", "formulesLues" = EXCLUDED."formulesLues",
    "reglagesLus" = EXCLUDED."reglagesLus", "tablesVersionnees" = EXCLUDED."tablesVersionnees",
    "sqlResSelect" = EXCLUDED."sqlResSelect", "sqlCalcSelect" = EXCLUDED."sqlCalcSelect",
    "sqlResDelete" = EXCLUDED."sqlResDelete", "sqlResInsert" = EXCLUDED."sqlResInsert",
    fichier = EXCLUDED.fichier;

  -- Auto-génération de la procédure enveloppe PROC_<SEC>_<traitement> en SQL statique pré-planifié
  -- (plancache.c + plan_cache_mode = force_generic_plan + jit = off, zéro EXECUTE dynamique ni lecture M_procedures).
  IF p_enregistrer THEN
    EXECUTE format($p$
      CREATE OR REPLACE PROCEDURE %I(profil text, jour date, mode text,
        INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
      LANGUAGE plpgsql SET jit = off SET plan_cache_mode = force_generic_plan AS $b$
      DECLARE
        v_params constant text := format('jour=%%s', jour);
        v_nb integer;
      BEGIN
        IF NOT "M_FUNC_mode_is_valid"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %%', mode; END IF;
        IF mode = 'entrees' THEN
          CALL "M_PROC_run_treatment"(%L, profil, jour, mode, resultat, issue, empreinte);
          RETURN;
        END IF;
        empreinte := "M_FUNC_fingerprint"(v_params, "M_FUNC_table_fingerprint"(profil, %L::text[], %L));
        IF NOT "M_FUNC_materialization_active"(%L) THEN
          OPEN resultat FOR SELECT %s FROM %I(profil, jour) f%s;
          issue := 'direct';
          RETURN;
        END IF;
        IF mode = 'total' THEN
          IF "M_FUNC_result_is_current"(%L, profil, empreinte) THEN
            OPEN resultat FOR SELECT %s FROM %I r WHERE r.user_id = profil%s;
            issue := 'reutilise';
          ELSE
            OPEN resultat FOR SELECT %s FROM %I(profil, jour) f%s;
            issue := 'recalcule';
          END IF;
          RETURN;
        END IF;
        PERFORM "M_FUNC_lock"(%L, profil);
        IF "M_FUNC_result_is_current"(%L, profil, empreinte) THEN
          issue := 'deja_enregistre';
        ELSE
          DELETE FROM %I WHERE user_id = profil;
          INSERT INTO %I (user_id, %s) SELECT profil, %s FROM %I(profil, jour) f;
          GET DIAGNOSTICS v_nb = ROW_COUNT;
          CALL "M_PROC_record_result"(%L, profil, v_params, empreinte, v_nb);
          issue := 'enregistre';
        END IF;
        OPEN resultat FOR SELECT %s FROM %I r WHERE r.user_id = profil%s;
      END $b$
    $p$,
      p_nom, p_nom, tables_ver, p_nom,
      p_nom, calc_sel_sql, fn_calc, ordre_calc_sql,
      p_nom, res_sel_sql, tab_res, ordre_res_sql,
      calc_sel_sql, fn_calc, ordre_calc_sql,
      p_nom, p_nom,
      tab_res, tab_res, res_cols_sql, calc_ins_sql, fn_calc, p_nom,
      res_sel_sql, tab_res, ordre_res_sql
    );
  ELSE
    EXECUTE format($p$
      CREATE OR REPLACE PROCEDURE %I(profil text, jour date, mode text,
        INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
      LANGUAGE plpgsql SET jit = off SET plan_cache_mode = force_generic_plan AS $b$
      BEGIN
        IF NOT "M_FUNC_mode_is_valid"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %%', mode; END IF;
        IF mode = 'entrees' THEN
          CALL "M_PROC_run_treatment"(%L, profil, jour, mode, resultat, issue, empreinte);
          RETURN;
        END IF;
        empreinte := "M_FUNC_fingerprint"(format('jour=%%s', jour), "M_FUNC_table_fingerprint"(profil, %L::text[], %L));
        OPEN resultat FOR SELECT %s FROM %I(profil, jour) f%s;
        issue := 'direct';
      END $b$
    $p$, p_nom, p_nom, tables_ver, p_nom, calc_sel_sql, fn_calc, ordre_calc_sql);
  END IF;

  -- Auto-génération du lot de section PROC_<SEC>_lot.
  EXECUTE format($p$
    CREATE OR REPLACE PROCEDURE %I(profil text, jour date, mode text)
    LANGUAGE plpgsql AS $b$
    BEGIN
      CALL "M_PROC_run_batch"(%L, profil, jour, mode);
    END $b$
  $p$, p_lot, p_section);

  -- Auto-enregistrement de la lecture nommée dans M_readings.
  IF p_lecture IS NOT NULL THEN
    INSERT INTO "M_readings" (nom, procedure, parametres, texte, version, "installeLe")
    VALUES (
      p_lecture, p_nom, 'profil text, jour date, mode text',
      format('CALL %I($1::text,$2::date,$3::text,NULL,NULL,NULL);', p_nom), ver, now()
    )
    ON CONFLICT (nom) DO UPDATE SET
      procedure = EXCLUDED.procedure, parametres = EXCLUDED.parametres,
      texte = EXCLUDED.texte, version = EXCLUDED.version, "installeLe" = EXCLUDED."installeLe";
  END IF;

  -- Inventaire dans M_sql_objects.
  INSERT INTO "M_sql_objects" (nom, sorte, fichier, version, "installeLe")
  SELECT o.nom, o.sorte, p_fichier, ver, now()
  FROM (VALUES (tab_res, 'table'), (p_nom, 'procedure'), (p_lot, 'procedure')) AS o(nom, sorte)
  WHERE o.nom IS NOT NULL
  ON CONFLICT (sorte, nom) DO NOTHING;
END $$;

-- Cadre unique invariant d'exécution des procédures de calcul (piloté par M_procedures et M_versions O(1)).
CREATE OR REPLACE PROCEDURE "M_PROC_run_treatment"(
  p_nom text, profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql SET jit = off AS $$
DECLARE
  p record;
  params constant text := format('jour=%s', jour);
  agr_entrees text;
  nb integer;
BEGIN
  IF NOT "M_FUNC_mode_is_valid"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  SELECT "tablesVersionnees", "formulesLues", "reglagesLus",
         "sqlResSelect", "sqlCalcSelect", "sqlResDelete", "sqlResInsert"
    INTO STRICT p FROM "M_procedures" WHERE nom = p_nom;

  -- Partie 1 : empreinte O(1) via M_versions (mémoïsée en RO ou lot figé).
  agr_entrees := "M_FUNC_table_fingerprint"(profil, p."tablesVersionnees", p_nom);
  empreinte := "M_FUNC_fingerprint"(params, agr_entrees);

  IF mode = 'entrees' THEN
    IF "M_FUNC_can_write"() THEN
      PERFORM "M_FUNC_lock"(p_nom, profil);
      CALL "M_PROC_record_inputs"(p_nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR
      SELECT 'table'::text AS sorte, t.nom AS cle,
             coalesce(v_u.ver, 0)::text || ':' || coalesce(v_g.ver, 0)::text AS valeur
      FROM unnest(p."tablesVersionnees") AS t(nom)
      LEFT JOIN "M_versions" v_u ON v_u.user_id = profil AND v_u.table_name = t.nom
      LEFT JOIN "M_versions" v_g ON v_g.user_id = '*' AND v_g.table_name = t.nom
      UNION ALL
      SELECT 'formule', f.cle, coalesce("M_FUNC_formula_sql_opt"(f.cle), '')
      FROM unnest(p."formulesLues") AS f(cle)
      UNION ALL
      SELECT 'reglage', r.cle, coalesce("M_FUNC_setting"(r.cle, profil)::text, '')
      FROM unnest(p."reglagesLus") AS r(cle)
      ORDER BY 1, 2;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Lecture simple ou procédure exclue par M_materialization_exclusions : rien n'est gardé, les lignes sont relues.
  IF p."sqlResSelect" IS NULL OR NOT "M_FUNC_materialization_active"(p_nom) THEN
    OPEN resultat FOR EXECUTE p."sqlCalcSelect" USING profil, jour;
    issue := 'direct';
    RETURN;
  END IF;

  -- Partie 2 : lecture (réutilisation du cache si versions identiques, sinon calcul SQL natif).
  IF mode = 'total' THEN
    IF "M_FUNC_result_is_current"(p_nom, profil, empreinte) THEN
      OPEN resultat FOR EXECUTE p."sqlResSelect" USING profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR EXECUTE p."sqlCalcSelect" USING profil, jour;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : met à jour <SEC>_res_<traitement> et M_fingerprints sous verrou consultatif.
  PERFORM "M_FUNC_lock"(p_nom, profil);
  IF "M_FUNC_result_is_current"(p_nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    EXECUTE p."sqlResDelete" USING profil;
    EXECUTE p."sqlResInsert" USING profil, jour;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL "M_PROC_record_result"(p_nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR EXECUTE p."sqlResSelect" USING profil;
END $$;

-- Cadre unique invariant d'exécution d'un lot de section (ordre alphabétique anti-deadlock).
CREATE OR REPLACE PROCEDURE "M_PROC_run_batch"(p_section text, profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  proc_nom text;
  fige_avant constant text := "M_FUNC_freeze_inputs"();
BEGIN
  FOR proc_nom IN
    SELECT nom FROM "M_procedures"
    WHERE section = p_section
      AND (mode <> 'enregistrer' OR ("tableResultat" IS NOT NULL AND "M_FUNC_materialization_active"(nom)))
    ORDER BY nom
  LOOP
    r := NULL;
    EXECUTE format('CALL %I($1, $2, $3, $4, $5, $6)', proc_nom)
      INTO r, i, e USING profil, jour, mode, r, i, e;
    CLOSE r;
  END LOOP;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;

-- Ouverture groupée en 1 seul aller-retour (ordre alphabétique canonique anti-deadlock, mémoïsation des entrées
-- figée une seule fois pour tout le lot, mesure serveur précise en ms). Si p_fermer = true, les curseurs sont
-- fermés côté serveur (enregistrement pur / préchauffage) ; sinon ils restent ouverts pour FETCH ALL groupé.
CREATE OR REPLACE PROCEDURE "M_PROC_open_batches"(
  p_profil text, p_jour date, p_procs text[], p_mode text, p_fermer boolean DEFAULT false,
  INOUT procedures text[] DEFAULT NULL,
  INOUT curseurs text[] DEFAULT NULL,
  INOUT issues text[] DEFAULT NULL,
  INOUT empreintes text[] DEFAULT NULL,
  INOUT durees numeric[] DEFAULT NULL)
LANGUAGE plpgsql SET jit = off AS $$
DECLARE
  v_proc text;
  v_cur refcursor;
  v_issue text;
  v_emp text;
  v_t0 timestamptz;
  v_fige_avant text := NULL;
  v_ro boolean := (current_setting('transaction_read_only') = 'on');
BEGIN
  IF NOT "M_FUNC_mode_is_valid"(p_mode) THEN
    RAISE EXCEPTION 'Mode de lancement inconnu : %', p_mode;
  END IF;
  SELECT coalesce(array_agg(DISTINCT x ORDER BY x), '{}'::text[]) INTO procedures FROM unnest(p_procs) AS x;
  curseurs := '{}'::text[];
  issues := '{}'::text[];
  empreintes := '{}'::text[];
  durees := '{}'::numeric[];
  IF coalesce(array_length(procedures, 1), 0) = 0 THEN RETURN; END IF;

  IF NOT v_ro THEN
    v_fige_avant := "M_FUNC_freeze_inputs"();
  END IF;
  BEGIN
    FOREACH v_proc IN ARRAY procedures LOOP
      IF p_fermer AND p_mode = 'enregistrer' AND NOT "M_FUNC_materialization_active"(v_proc) THEN
        curseurs := array_append(curseurs, NULL::text);
        issues := array_append(issues, 'direct'::text);
        empreintes := array_append(empreintes, NULL::text);
        durees := array_append(durees, 0::numeric);
        CONTINUE;
      END IF;
      v_cur := NULL;
      v_t0 := clock_timestamp();
      EXECUTE format('CALL %I($1, $2, $3, $4, $5, $6)', v_proc)
        INTO v_cur, v_issue, v_emp USING p_profil, p_jour, p_mode, v_cur, v_issue, v_emp;
      IF p_fermer THEN
        CLOSE v_cur;
        curseurs := array_append(curseurs, NULL::text);
      ELSE
        curseurs := array_append(curseurs, v_cur::text);
      END IF;
      issues := array_append(issues, v_issue);
      empreintes := array_append(empreintes, v_emp);
      durees := array_append(durees, round((EXTRACT(EPOCH FROM (clock_timestamp() - v_t0)) * 1000)::numeric, 3));
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    IF v_fige_avant IS NOT NULL THEN
      PERFORM set_config('rjs.entrees_figees', v_fige_avant, true);
    END IF;
    RAISE;
  END;
  IF v_fige_avant IS NOT NULL THEN
    PERFORM set_config('rjs.entrees_figees', v_fige_avant, true);
  END IF;
END $$;

-- ===================================================================================================================
-- E. Moteur générique d'instantanés figés (« Live-or-Frozen », A7)
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "M_FUNC_is_frozen"(p_profil text, p_scope text, p_entity_id text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "M_snapshots" s
    WHERE s.user_id = p_profil AND s.scope = p_scope AND s.entity_id = p_entity_id
  ) $$;

CREATE OR REPLACE FUNCTION "M_FUNC_snapshot_rows"(
  p_profil text, p_scope text, p_entity_id text, p_kind text)
RETURNS TABLE (item_key text, rang integer, payload jsonb)
LANGUAGE sql STABLE AS $$
  SELECT i.item_key, i.rang, i.payload
  FROM "M_snapshots" s
  JOIN "M_snapshot_items" i ON i.snapshot_id = s.id AND i.user_id = s.user_id
  WHERE s.user_id = p_profil AND s.scope = p_scope AND s.entity_id = p_entity_id AND i.kind = p_kind
  ORDER BY i.rang, i.item_key $$;

CREATE OR REPLACE PROCEDURE "M_PROC_freeze_snapshot"(
  p_id text, p_profil text, p_scope text, p_entity_id text,
  p_payload jsonb DEFAULT '{}'::jsonb, p_items jsonb DEFAULT '[]'::jsonb,
  p_frozen_at timestamptz DEFAULT now())
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "M_snapshots" (id, user_id, scope, entity_id, frozen_at, payload)
  VALUES (p_id, p_profil, p_scope, p_entity_id, coalesce(p_frozen_at, now()), coalesce(p_payload, '{}'::jsonb))
  ON CONFLICT (user_id, scope, entity_id) DO UPDATE SET
    frozen_at = EXCLUDED.frozen_at,
    payload = EXCLUDED.payload;

  DELETE FROM "M_snapshot_items" WHERE snapshot_id = p_id;
  IF jsonb_typeof(p_items) = 'array' AND jsonb_array_length(p_items) > 0 THEN
    INSERT INTO "M_snapshot_items" (snapshot_id, user_id, kind, item_key, rang, payload)
    SELECT p_id, p_profil, x.kind, x.item_key, coalesce(x.rang, 0), coalesce(x.payload, '{}'::jsonb)
    FROM jsonb_to_recordset(p_items) AS x(kind text, item_key text, rang integer, payload jsonb);
  END IF;
END $$;

-- ===================================================================================================================
-- E bis. Pilotage SQL de l'interface active CHUB (M_interfaces : au plus une ligne actif = true)
-- ===================================================================================================================

-- Renvoie l'interface active (actif = true), sinon l'interface standard (role = 'standard', plus petit id).
CREATE OR REPLACE FUNCTION "M_FUNC_active_interface"()
RETURNS TABLE (
  id integer, code text, libelle text, role text, "basePath" text,
  description text, actif boolean, parametres jsonb
) LANGUAGE sql STABLE AS $$
  SELECT i.id, i.code, i.libelle, i.role, i."basePath", i.description, i.actif, i.parametres
  FROM "M_interfaces" i
  ORDER BY i.actif DESC, (i.role = 'standard') DESC, i.id ASC
  LIMIT 1 $$;

-- Active atomiquement l'interface désignée par son id entier positif (NULL : remet toutes les lignes à actif = false).
CREATE OR REPLACE PROCEDURE "M_PROC_activate_interface"(p_id integer)
LANGUAGE plpgsql AS $$
BEGIN
  IF p_id IS NULL THEN
    UPDATE "M_interfaces" SET actif = false, "updatedAt" = now() WHERE actif;
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "M_interfaces" WHERE id = p_id) THEN
    RAISE EXCEPTION 'M_interfaces : identifiant d''interface inconnu (%).', p_id;
  END IF;
  UPDATE "M_interfaces" SET actif = false, "updatedAt" = now() WHERE actif AND id <> p_id;
  UPDATE "M_interfaces" SET actif = true, "updatedAt" = now() WHERE id = p_id;
END $$;

-- ===================================================================================================================
-- E ter. Profils des applications (M_app_module_params : ce qu'une application attend de chaque service qu'elle appelle)
-- ===================================================================================================================

-- Écrit la valeur d'un comportement pour une application, seulement si sa révision est celle qui précède "p_revision" :
-- une écriture faite entre-temps n'est jamais écrasée (la transaction entière est refusée, puis rejouée).
CREATE OR REPLACE PROCEDURE "M_PROC_set_app_profile"(
  p_app text, p_module text, p_cle text, p_valeur jsonb, p_livree boolean, p_revision bigint, p_note text
) LANGUAGE plpgsql AS $$
BEGIN
  IF p_revision = 1 THEN
    INSERT INTO "M_app_module_params" ("appId", "moduleId", "paramKey", value, "isDefault", revision, note)
    VALUES (p_app, p_module, p_cle, p_valeur, p_livree, 1, p_note)
    ON CONFLICT DO NOTHING;
  ELSE
    UPDATE "M_app_module_params" p
    SET value = p_valeur, "isDefault" = p_livree, revision = p_revision, note = p_note, "updatedAt" = now()
    WHERE (p."appId", p."moduleId", p."paramKey") = (p_app, p_module, p_cle) AND p.revision = p_revision - 1;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'M_app_module_params : % / % / % a changé entre-temps.', p_app, p_module, p_cle USING ERRCODE = 'serialization_failure';
  END IF;
END $$;

-- ===================================================================================================================
-- F. Vues de contrôle du moteur
-- ===================================================================================================================

CREATE OR REPLACE VIEW "M_VIEW_orphans" AS
/* liens du catalogue */;

CREATE OR REPLACE VIEW "M_VIEW_guarantees" AS
SELECT t.relname::text AS "table", c.conname::text AS garantie, c.convalidated AS validee, pg_get_constraintdef(c.oid) AS regle
FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid JOIN pg_namespace n ON n.oid = t.relnamespace
WHERE (
    n.nspname = current_schema()
    OR EXISTS (SELECT 1 FROM "M_tables" mt WHERE mt.schema_name = n.nspname AND mt.table_name = t.relname)
  )
  AND ((c.contype = 'c' AND c.conname LIKE 'g\_%') OR (c.contype = 'f' AND c.conname LIKE 'fk\_%'));
