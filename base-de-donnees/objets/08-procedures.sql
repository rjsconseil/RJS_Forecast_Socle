-- Procédures de calcul. Tout traitement de calcul en base est une procédure nommée par sa sorte puis sa section
-- (PROC_MQ_, PROC_MP_, PROC_MB_, PROC_PT_, PROC_CL_, PROC_FN_…), appelée toujours de la même façon :
--   CALL "PROC_<SEC>_<traitement>"(profil text, jour date, mode text, input_… typés, resultat, issue, empreinte)
-- Ses fonctions d'appoint s'appellent FUNC_<SEC>_…, celles de la boîte à outils outils."FUNC_…" / outils."PROC_…".
--
-- Cadre unique piloté par catalogue (modèle PARAM_formules étendu aux procédures, Lot S3a) :
--   - "PARAM_familles_entrees" concentre chaque brique d'empreinte mémoïsée (1 seule déclaration par famille) ;
--   - "PARAM_procedures" concentre la déclaration de chaque procédure (section, ordre, familles, tables, colonnes,
--     requêtes SQL pré-compilées et dépendances tables/formules/réglages auto-extraites) ;
--   - outils."PROC_executer_traitement" porte l'unique cadre invariant d'exécution des 3 modes ('entrees', 'total',
--     'enregistrer') ;
--   - outils."PROC_executer_lot" porte l'unique cadre invariant des lots de section (PROC_<SEC>_lot).
-- La version du code SQL entre dans l'empreinte : une procédure corrigée ne sert jamais un ancien résultat.

-- Boîte à outils commune (« package » outils) : ce qui sert à toutes les procédures, écrit une seule fois.
CREATE SCHEMA IF NOT EXISTS outils;

-- Empreinte d'un lancement : version du code, paramètres d'appel et entrées lues.
CREATE OR REPLACE FUNCTION outils."FUNC_empreinte"(parametres text, entrees text) RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT md5(outils."FUNC_version_code"() || '§' || coalesce(parametres, '') || '§' || coalesce(entrees, '')) $$;

-- Mode de lancement admis.
CREATE OR REPLACE FUNCTION outils."FUNC_mode_valide"(mode text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(mode IN ('entrees', 'total', 'enregistrer'), false) $$;

-- Vrai quand la transaction peut écrire (lancement depuis DBeaver ou en arrière-plan, pas une lecture d'écran).
CREATE OR REPLACE FUNCTION outils."FUNC_peut_ecrire"() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT current_setting('transaction_read_only') = 'off' $$;

-- Jeton de mémoïsation des entrées de famille dans la transaction en cours, ou NULL si la mémoïsation est inactive :
--   - 'ro' dans une transaction en lecture seule (REPEATABLE READ READ ONLY des écrans) ;
--   - le jeton posé par `outils."FUNC_figer_entrees"()` (ou 'on') pendant un lot figé sans écriture métier intercalée
--     (relecture avant COMMIT, PROC_<SEC>_lot, enregistrement groupé en REPEATABLE READ).
-- Chaque nouveau lot figé dans une même transaction reçoit un jeton neuf : un UPDATE intercalé entre deux lots ne
-- lit jamais une empreinte périmée.
CREATE OR REPLACE FUNCTION outils."FUNC_jeton_memoisation"() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN NOT outils."FUNC_peut_ecrire"() THEN 'ro'
    WHEN coalesce(current_setting('rjs.entrees_figees', true), '') NOT IN ('', 'off')
      THEN current_setting('rjs.entrees_figees', true)
    ELSE NULL
  END $$;

-- Ouvre un lot figé (si aucun lot englobant n'est déjà ouvert) en posant un jeton unique dans la transaction ; rend
-- la valeur antérieure de `rjs.entrees_figees` à restaurer en sortie de lot.
CREATE OR REPLACE FUNCTION outils."FUNC_figer_entrees"() RETURNS text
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

-- Agrégat md5 des entrées communes d'une famille, mémoïsé le temps du lot figé (clé locale `rjs_entrees.<famille>`,
-- isolée par schéma courant, profil et jeton de lot). Évite de recalculer 2 à 5 fois les mêmes entrées communes dans
-- une même lecture d'écran ou un même lot.
CREATE OR REPLACE FUNCTION outils."FUNC_entrees_famille"(famille text, profil text, calcul text) RETURNS text
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  cle constant text := 'rjs_entrees.' || famille;
  jeton constant text := outils."FUNC_jeton_memoisation"();
  entete text;
  memo text;
  valeur text;
BEGIN
  IF jeton IS NOT NULL THEN
    entete := current_schema() || '|' || coalesce(profil, '') || '|' || jeton || '|';
    memo := current_setting(cle, true);
    IF memo IS NOT NULL AND left(memo, length(entete)) = entete THEN
      RETURN substr(memo, length(entete) + 1);
    END IF;
  END IF;
  EXECUTE calcul INTO valeur USING profil;
  valeur := coalesce(valeur, '');
  IF jeton IS NOT NULL THEN
    PERFORM set_config(cle, entete || valeur, true);
  END IF;
  RETURN valeur;
END $$;

-- Empreintes enregistrées : celle des dernières entrées enregistrées et celle des entrées du résultat enregistré.
CREATE TABLE IF NOT EXISTS "PARAM_empreintes" (
  procedure text NOT NULL,
  user_id text NOT NULL,
  parametres text,
  "empreinteEntrees" text,
  "entreesLe" timestamptz,
  "empreinteResultat" text,
  "resultatLe" timestamptz,
  lignes integer,
  PRIMARY KEY (procedure, user_id)
);

-- Journal des lancements : procédure, profil, mode, paramètres, empreinte, issue et durée.
CREATE TABLE IF NOT EXISTS "PARAM_lancements" (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  procedure text NOT NULL,
  user_id text NOT NULL,
  mode text NOT NULL,
  parametres text,
  empreinte text,
  issue text NOT NULL,
  "lanceLe" timestamptz NOT NULL DEFAULT now(),
  "dureeMs" numeric(12, 3),
  lignes integer
);
CREATE INDEX IF NOT EXISTS "PARAM_lancements_procedure" ON "PARAM_lancements" (procedure, "lanceLe");

-- Familles d'entrées mémoïsées : source unique de chaque requête d'empreinte et de ses dépendances tables/formules/réglages.
CREATE TABLE IF NOT EXISTS "PARAM_familles_entrees" (
  famille text PRIMARY KEY,
  "sql" text NOT NULL,
  "tablesLues" text[] NOT NULL DEFAULT '{}',
  "formulesLues" text[] NOT NULL DEFAULT '{}',
  "reglagesLus" text[] NOT NULL DEFAULT '{}',
  fichier text NOT NULL
);

-- Registre unique des procédures de calcul (27 procédures) : métadonnées, dépendances et requêtes SQL pré-compilées.
CREATE TABLE IF NOT EXISTS "PARAM_procedures" (
  nom text PRIMARY KEY,
  section text NOT NULL,
  traitement text NOT NULL,
  ordre integer NOT NULL,
  familles text[] NOT NULL,
  "fonctionEntrees" text NOT NULL,
  "fonctionCalcul" text NOT NULL,
  "tableEntrees" text NOT NULL,
  "tableResultat" text NOT NULL,
  "colonnesEntrees" text[] NOT NULL,
  "colonnesResultat" text[] NOT NULL,
  "idExpr" text,
  "ordreResultat" text,
  "tablesLues" text[] NOT NULL DEFAULT '{}',
  "formulesLues" text[] NOT NULL DEFAULT '{}',
  "reglagesLus" text[] NOT NULL DEFAULT '{}',
  "sqlEntDelete" text NOT NULL,
  "sqlEntInsert" text NOT NULL,
  "sqlEntSelect" text NOT NULL,
  "sqlResSelect" text NOT NULL,
  "sqlCalcSelect" text NOT NULL,
  "sqlResDelete" text NOT NULL,
  "sqlResInsert" text NOT NULL,
  fichier text NOT NULL
);

-- Le résultat enregistré d'une procédure pour un profil repose-t-il sur ces entrées ?
CREATE OR REPLACE FUNCTION outils."FUNC_resultat_a_jour"(nom text, profil text, empreinte text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM "PARAM_empreintes" e
                 WHERE e.procedure = nom AND e.user_id = profil AND e."empreinteResultat" = empreinte) $$;

-- Un seul enregistrement à la fois par procédure et par profil (deux écrans arrivés ensemble).
CREATE OR REPLACE FUNCTION outils."FUNC_verrou"(nom text, profil text) RETURNS void
LANGUAGE sql AS $$ SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':' || nom || ':' || profil)) $$;

-- Note l'empreinte des entrées enregistrées.
CREATE OR REPLACE PROCEDURE outils."PROC_noter_entrees"(nom text, profil text, params text, empreinte text)
LANGUAGE sql AS $$
  INSERT INTO "PARAM_empreintes" (procedure, user_id, parametres, "empreinteEntrees", "entreesLe")
  VALUES (nom, profil, params, empreinte, now())
  ON CONFLICT (procedure, user_id) DO UPDATE
    SET parametres = EXCLUDED.parametres, "empreinteEntrees" = EXCLUDED."empreinteEntrees", "entreesLe" = EXCLUDED."entreesLe" $$;

-- Note l'empreinte des entrées du résultat enregistré.
CREATE OR REPLACE PROCEDURE outils."PROC_noter_resultat"(nom text, profil text, params text, empreinte text, nb integer)
LANGUAGE sql AS $$
  INSERT INTO "PARAM_empreintes" (procedure, user_id, parametres, "empreinteEntrees", "entreesLe", "empreinteResultat", "resultatLe", lignes)
  VALUES (nom, profil, params, empreinte, now(), empreinte, now(), nb)
  ON CONFLICT (procedure, user_id) DO UPDATE
    SET parametres = EXCLUDED.parametres, "empreinteEntrees" = EXCLUDED."empreinteEntrees", "entreesLe" = EXCLUDED."entreesLe",
        "empreinteResultat" = EXCLUDED."empreinteResultat", "resultatLe" = EXCLUDED."resultatLe", lignes = EXCLUDED.lignes $$;

-- Trace un lancement dans le journal.
CREATE OR REPLACE PROCEDURE outils."PROC_journaliser"(nom text, profil text, mode text, params text, empreinte text, issue text,
                                               duree numeric, nb integer)
LANGUAGE sql AS $$
  INSERT INTO "PARAM_lancements" (procedure, user_id, mode, parametres, empreinte, issue, "dureeMs", lignes)
  VALUES (nom, profil, mode, params, empreinte, issue, duree, nb) $$;

-- Nettoyage périodique du cache des procédures : supprime les entrées du journal `PARAM_lancements` plus anciennes que
-- `retention_jours` (si >= 0) ainsi que les lignes orphelines (profils disparus de `SY_users`) dans `PARAM_empreintes`
-- et dans toutes les tables `<SEC>_ent_*` et `<SEC>_res_*` du schéma courant.
CREATE OR REPLACE PROCEDURE outils."PROC_nettoyer_cache"(retention_jours integer DEFAULT 30,
  INOUT lancements_supprimes bigint DEFAULT 0, INOUT orphelins_supprimes bigint DEFAULT 0)
LANGUAGE plpgsql AS $$
DECLARE
  r record;
  n bigint;
BEGIN
  lancements_supprimes := 0;
  orphelins_supprimes := 0;
  IF retention_jours IS NOT NULL AND retention_jours >= 0 THEN
    DELETE FROM "PARAM_lancements" WHERE "lanceLe" < now() - make_interval(days => retention_jours);
    GET DIAGNOSTICS lancements_supprimes = ROW_COUNT;
  END IF;
  DELETE FROM "PARAM_empreintes" e WHERE NOT EXISTS (SELECT 1 FROM "SY_users" u WHERE u.id = e.user_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  orphelins_supprimes := orphelins_supprimes + n;
  FOR r IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = current_schema() AND tablename ~ '^[A-Z]+_(ent|res)_'
    ORDER BY tablename
  LOOP
    EXECUTE format('DELETE FROM %I t WHERE NOT EXISTS (SELECT 1 FROM "SY_users" u WHERE u.id = t.user_id)', r.tablename);
    GET DIAGNOSTICS n = ROW_COUNT;
    orphelins_supprimes := orphelins_supprimes + n;
  END LOOP;
END $$;

-- Graphe transitif des objets SQL de ce schéma et de la boîte à outils. UNION parcourt chaque définition
-- une seule fois, même en présence d'une récursion ou de plusieurs surcharges. Les références SQL dans les
-- modèles formatés restent visibles dans prosrc. L'analyse s'effectue à l'installation, jamais sur l'écran.
CREATE OR REPLACE FUNCTION outils."FUNC_graphe_sql"(p_sql text,
  OUT tables_lues text[], OUT formules_lues text[], OUT reglages_lus text[])
LANGUAGE plpgsql STABLE AS $$
DECLARE
  corps text;
BEGIN
  WITH RECURSIVE objets(source) AS (
    SELECT coalesce(p_sql, '') COLLATE "C"
    UNION
    SELECT d.source
    FROM objets o
    CROSS JOIN LATERAL regexp_matches(o.source, '"((?:FUNC|VIEW)_\w+)"', 'g') m
    CROSS JOIN LATERAL (
      SELECT p.prosrc AS source FROM pg_proc p
      WHERE p.proname = m[1]::name AND p.pronamespace IN (current_schema()::regnamespace, 'outils'::regnamespace)
        AND p.prokind = 'f'
      UNION ALL
      SELECT pg_get_viewdef(v.oid) FROM pg_class v
      WHERE v.relname = m[1]::name AND v.relnamespace = current_schema()::regnamespace AND v.relkind IN ('v','m')
    ) d
  )
  SELECT string_agg(source, E'\n') INTO corps FROM objets;

  -- Seules les vraies tables métier comptent, y compris celles des nouvelles sections. Ni les alias, ni les
  -- tables de cache, ni les catalogues techniques ne sont des sources d'événements de l'utilisateur.
  SELECT ARRAY(
    SELECT DISTINCT m[1]
    FROM regexp_matches(corps, '"([A-Z]+_\w+)"', 'g') m
    JOIN pg_class t ON t.relname = m[1]::name AND t.relnamespace = current_schema()::regnamespace
    WHERE t.relkind IN ('r','p') AND m[1] !~ '^(PARAM_|[A-Z]+_(ent|res)_)' ORDER BY 1
  ) INTO tables_lues;

  -- Distinguer les appels littéraux des listes d'entrées parcourues avec unnest. Le préfixe d'une clé ne
  -- suffit pas à la classer (budget.centresStandards est un réglage, budget.solde est une formule).
  WITH cles(sorte, cle) AS (
    SELECT m[1], m[2] FROM regexp_matches(corps,
      '"FUNC_(formule|calcul|reglage)\w*"\s*\(\s*''([A-Za-z0-9_.-]+)''', 'g') m
    UNION
    SELECT m[1], k[1] FROM regexp_matches(corps,
      '"FUNC_(formule|reglage)\w*"\(\w+\.cle\)(?:::text)?\s+FROM\s+unnest\(ARRAY\[([^\]]+)\]', 'gi') m
    CROSS JOIN LATERAL regexp_matches(m[2], '''([A-Za-z0-9_.-]+)''', 'g') k
  )
  SELECT ARRAY(SELECT DISTINCT cle FROM cles WHERE sorte IN ('formule','calcul') ORDER BY cle),
         ARRAY(SELECT DISTINCT cle FROM cles WHERE sorte = 'reglage' ORDER BY cle)
  INTO formules_lues, reglages_lus;
END $$;

-- Compatibilité de signature pour les schémas déjà installés qui partagent la boîte à outils.
CREATE OR REPLACE FUNCTION outils."FUNC_dependances_sql"(p_sql text, OUT tables_lues text[], OUT formules_lues text[])
LANGUAGE sql STABLE AS $$
  SELECT g.tables_lues, g.formules_lues FROM outils."FUNC_graphe_sql"(p_sql) g $$;

-- Déclare (ou met à jour) une famille d'entrées mémoïsée dans PARAM_familles_entrees avec ses dépendances auto-calculées.
CREATE OR REPLACE PROCEDURE outils."PROC_declarer_famille"(p_famille text, p_sql text, p_fichier text)
LANGUAGE plpgsql AS $$
DECLARE
  dep record;
BEGIN
  SELECT tables_lues, formules_lues, reglages_lus INTO dep FROM outils."FUNC_graphe_sql"(p_sql);
  INSERT INTO "PARAM_familles_entrees" (famille, "sql", "tablesLues", "formulesLues", "reglagesLus", fichier)
  VALUES (p_famille, p_sql, dep.tables_lues, dep.formules_lues, dep.reglages_lus, p_fichier)
  ON CONFLICT (famille) DO UPDATE
    SET "sql" = EXCLUDED."sql",
        "tablesLues" = EXCLUDED."tablesLues",
        "formulesLues" = EXCLUDED."formulesLues",
        "reglagesLus" = EXCLUDED."reglagesLus",
        fichier = EXCLUDED.fichier;
END $$;

-- Déclare (ou met à jour) une procédure de calcul dans PARAM_procedures :
-- vérifie ses objets, introspecte ses colonnes depuis pg_attribute, pré-compile les 7 requêtes SQL du cadre unique
-- et agrège ses dépendances tables/formules/réglages.
CREATE OR REPLACE PROCEDURE outils."PROC_declarer_procedure"(
  p_nom text, p_section text, p_traitement text, p_ordre integer, p_familles text[], p_fichier text,
  p_id_expr text DEFAULT NULL, p_ordre_resultat text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  fn_ent constant text := format('FUNC_%s_%s_entrees', p_section, p_traitement);
  fn_calc constant text := format('FUNC_%s_%s', p_section, p_traitement);
  tab_ent constant text := format('%s_ent_%s', p_section, p_traitement);
  tab_res constant text := format('%s_res_%s', p_section, p_traitement);
  cols_ent text[];
  cols_res text[];
  ent_cols_sql text;
  ent_sel_sql text;
  res_cols_sql text;
  res_sel_sql text;
  calc_sel_sql text;
  calc_ins_sql text;
  ordre_res_sql text;
  ordre_calc_sql text;
  f_manquantes text[];
  tables_dep text[];
  formules_dep text[];
  reglages_dep text[];
  calc_dep record;
BEGIN
  IF p_nom IS DISTINCT FROM format('PROC_%s_%s', p_section, p_traitement) THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : section ou traitement incohérent', p_nom;
  END IF;
  IF coalesce(cardinality(p_familles), 0) = 0 OR cardinality(p_familles) <> (SELECT count(DISTINCT f) FROM unnest(p_familles) f) THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : liste des familles vide ou dupliquée', p_nom;
  END IF;
  SELECT array_agg(f) INTO f_manquantes
  FROM unnest(p_familles) AS f
  WHERE NOT EXISTS (SELECT 1 FROM "PARAM_familles_entrees" pf WHERE pf.famille = f);
  IF coalesce(array_length(f_manquantes, 1), 0) > 0 THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : famille(s) d’entrées inconnue(s) : %', p_nom, array_to_string(f_manquantes, ', ');
  END IF;

  SELECT array_agg(a.attname ORDER BY a.attnum) INTO cols_ent
  FROM pg_attribute a
  WHERE a.attrelid = to_regclass(format('%I.%I', current_schema(), tab_ent))
    AND a.attnum > 0 AND NOT a.attisdropped AND a.attname <> 'user_id';
  IF coalesce(array_length(cols_ent, 1), 0) = 0 THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : table d’entrées % introuvable', p_nom, tab_ent;
  END IF;

  SELECT array_agg(a.attname ORDER BY a.attnum) INTO cols_res
  FROM pg_attribute a
  WHERE a.attrelid = to_regclass(format('%I.%I', current_schema(), tab_res))
    AND a.attnum > 0 AND NOT a.attisdropped AND a.attname <> 'user_id';
  IF coalesce(array_length(cols_res, 1), 0) = 0 THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : table de résultat % introuvable', p_nom, tab_res;
  END IF;

  SELECT string_agg(quote_ident(c), ', ' ORDER BY ord),
         string_agg('e.' || quote_ident(c), ', ' ORDER BY ord)
    INTO ent_cols_sql, ent_sel_sql
  FROM unnest(cols_ent) WITH ORDINALITY AS x(c, ord);

  SELECT string_agg(quote_ident(c), ', ' ORDER BY ord),
         string_agg('r.' || quote_ident(c), ', ' ORDER BY ord),
         string_agg(CASE WHEN c = 'id' AND p_id_expr IS NOT NULL THEN p_id_expr || ' AS id' ELSE 'f.' || quote_ident(c) END, ', ' ORDER BY ord),
         string_agg(CASE WHEN c = 'id' AND p_id_expr IS NOT NULL THEN p_id_expr ELSE 'f.' || quote_ident(c) END, ', ' ORDER BY ord)
    INTO res_cols_sql, res_sel_sql, calc_sel_sql, calc_ins_sql
  FROM unnest(cols_res) WITH ORDINALITY AS x(c, ord);

  IF p_ordre_resultat IS NOT NULL AND NOT p_ordre_resultat = ANY(cols_res) THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : colonne de tri inconnue %', p_nom, p_ordre_resultat;
  END IF;
  ordre_res_sql := CASE WHEN p_ordre_resultat IS NOT NULL THEN ' ORDER BY r.' || quote_ident(p_ordre_resultat) ELSE '' END;
  ordre_calc_sql := CASE WHEN p_ordre_resultat IS NOT NULL THEN ' ORDER BY ' || quote_ident(p_ordre_resultat) ELSE '' END;

  IF to_regprocedure(format('%I.%I(text)', current_schema(), fn_ent)) IS NULL
     OR to_regprocedure(format('%I.%I(text,date)', current_schema(), fn_calc)) IS NULL THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : signature des entrées ou du calcul introuvable', p_nom;
  END IF;
  SELECT tables_lues, formules_lues, reglages_lus INTO calc_dep
  FROM outils."FUNC_graphe_sql"(format('%I($1), %I($1,$2)', fn_ent, fn_calc));

  WITH deps(t, f, r) AS (
    SELECT "tablesLues", "formulesLues", "reglagesLus" FROM "PARAM_familles_entrees" WHERE famille = ANY(p_familles)
  )
  SELECT ARRAY(SELECT DISTINCT unnest(t) FROM deps ORDER BY 1),
         ARRAY(SELECT DISTINCT unnest(f) FROM deps ORDER BY 1),
         ARRAY(SELECT DISTINCT unnest(r) FROM deps ORDER BY 1)
  INTO tables_dep, formules_dep, reglages_dep;

  -- Un calcul doit être invalidé par tout ce qu'il lit. Une union silencieuse masquerait les oublis
  -- dans l'empreinte et laisserait servir des résultats périmés en mode total.
  IF NOT (calc_dep.tables_lues <@ tables_dep AND calc_dep.formules_lues <@ formules_dep AND calc_dep.reglages_lus <@ reglages_dep) THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : empreinte incomplète, tables %, formules %, réglages %', p_nom,
      ARRAY(SELECT unnest(calc_dep.tables_lues) EXCEPT SELECT unnest(tables_dep)),
      ARRAY(SELECT unnest(calc_dep.formules_lues) EXCEPT SELECT unnest(formules_dep)),
      ARRAY(SELECT unnest(calc_dep.reglages_lus) EXCEPT SELECT unnest(reglages_dep));
  END IF;

  INSERT INTO "PARAM_procedures" (
    nom, section, traitement, ordre, familles, "fonctionEntrees", "fonctionCalcul", "tableEntrees", "tableResultat",
    "colonnesEntrees", "colonnesResultat", "idExpr", "ordreResultat", "tablesLues", "formulesLues", "reglagesLus",
    "sqlEntDelete", "sqlEntInsert", "sqlEntSelect", "sqlResSelect", "sqlCalcSelect", "sqlResDelete", "sqlResInsert", fichier
  ) VALUES (
    p_nom, p_section, p_traitement, p_ordre, p_familles, fn_ent, fn_calc, tab_ent, tab_res,
    cols_ent, cols_res, p_id_expr, p_ordre_resultat, tables_dep, formules_dep, reglages_dep,
    format('DELETE FROM %I WHERE user_id = $1', tab_ent),
    format('INSERT INTO %I (user_id, %s) SELECT $1, %s FROM %I($1) e', tab_ent, ent_cols_sql, ent_sel_sql, fn_ent),
    format('SELECT %s FROM %I($1) e', ent_sel_sql, fn_ent),
    format('SELECT %s FROM %I r WHERE r.user_id = $1%s', res_sel_sql, tab_res, ordre_res_sql),
    format('SELECT %s FROM %I($1, $2) f%s', calc_sel_sql, fn_calc, ordre_calc_sql),
    format('DELETE FROM %I WHERE user_id = $1', tab_res),
    format('INSERT INTO %I (user_id, %s) SELECT $1, %s FROM %I($1, $2) f', tab_res, res_cols_sql, calc_ins_sql, fn_calc),
    p_fichier
  )
  ON CONFLICT (nom) DO UPDATE SET
    section = EXCLUDED.section, traitement = EXCLUDED.traitement, ordre = EXCLUDED.ordre, familles = EXCLUDED.familles,
    "fonctionEntrees" = EXCLUDED."fonctionEntrees", "fonctionCalcul" = EXCLUDED."fonctionCalcul",
    "tableEntrees" = EXCLUDED."tableEntrees", "tableResultat" = EXCLUDED."tableResultat",
    "colonnesEntrees" = EXCLUDED."colonnesEntrees", "colonnesResultat" = EXCLUDED."colonnesResultat",
    "idExpr" = EXCLUDED."idExpr", "ordreResultat" = EXCLUDED."ordreResultat",
    "tablesLues" = EXCLUDED."tablesLues", "formulesLues" = EXCLUDED."formulesLues", "reglagesLus" = EXCLUDED."reglagesLus",
    "sqlEntDelete" = EXCLUDED."sqlEntDelete", "sqlEntInsert" = EXCLUDED."sqlEntInsert",
    "sqlEntSelect" = EXCLUDED."sqlEntSelect", "sqlResSelect" = EXCLUDED."sqlResSelect",
    "sqlCalcSelect" = EXCLUDED."sqlCalcSelect", "sqlResDelete" = EXCLUDED."sqlResDelete",
    "sqlResInsert" = EXCLUDED."sqlResInsert", fichier = EXCLUDED.fichier;
END $$;

-- Cadre unique invariant d'exécution des procédures de calcul (27 procédures pilotées par PARAM_procedures).
-- `SET jit = off` évite la compilation LLVM (~100–250 ms) sur des requêtes analytiques courtes (~1–10 ms).
CREATE OR REPLACE PROCEDURE outils."PROC_executer_traitement"(
  p_nom text, profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql SET jit = off AS $$
DECLARE
  p record;
  params constant text := format('jour=%s', jour);
  agr_entrees text;
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  SELECT familles, "sqlEntDelete", "sqlEntInsert", "sqlEntSelect", "sqlResSelect", "sqlCalcSelect", "sqlResDelete", "sqlResInsert"
    INTO STRICT p FROM "PARAM_procedures" WHERE nom = p_nom;

  -- Partie 1 : empreinte des entrées via les familles mémoïsées de la procédure.
  SELECT string_agg(outils."FUNC_entrees_famille"(f.famille, profil, f."sql"), '|' ORDER BY u.ord), count(*)
    INTO agr_entrees, nb
  FROM unnest(p.familles) WITH ORDINALITY AS u(famille, ord)
  JOIN "PARAM_familles_entrees" f ON f.famille = u.famille;
  IF nb = 0 OR nb <> cardinality(p.familles) THEN
    RAISE EXCEPTION 'PARAM_procedures (%) : famille(s) d’entrées manquante(s)', p_nom;
  END IF;
  empreinte := outils."FUNC_empreinte"(params, agr_entrees);

  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(p_nom, profil);
      EXECUTE p."sqlEntDelete" USING profil;
      EXECUTE p."sqlEntInsert" USING profil;
      CALL outils."PROC_noter_entrees"(p_nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR EXECUTE p."sqlEntSelect" USING profil;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on sert la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(p_nom, profil, empreinte) THEN
      OPEN resultat FOR EXECUTE p."sqlResSelect" USING profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR EXECUTE p."sqlCalcSelect" USING profil, jour;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(p_nom, profil);
  IF outils."FUNC_resultat_a_jour"(p_nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    EXECUTE p."sqlEntDelete" USING profil;
    EXECUTE p."sqlEntInsert" USING profil;
    EXECUTE p."sqlResDelete" USING profil;
    EXECUTE p."sqlResInsert" USING profil, jour;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(p_nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR EXECUTE p."sqlResSelect" USING profil;
END $$;

-- Cadre unique invariant d'exécution d'un lot de section (pilote PROC_CL_lot, PROC_FN_lot, PROC_MB_lot, PROC_MP_lot).
CREATE OR REPLACE PROCEDURE outils."PROC_executer_lot"(p_section text, profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  proc_nom text;
  fige_avant constant text := outils."FUNC_figer_entrees"();
BEGIN
  -- Ordre alphabétique canonique des verrous `FUNC_verrou(nom, profil)` (identique à `enregistrerLot` dans
  -- `pg-screens.mjs`) : élimine tout risque d'interblocage si `base:preparer` tourne en parallèle d'écrans actifs.
  FOR proc_nom IN
    SELECT nom FROM "PARAM_procedures" WHERE section = p_section ORDER BY nom
  LOOP
    CALL outils."PROC_executer_traitement"(proc_nom, profil, jour, mode, r, i, e);
    CLOSE r;
  END LOOP;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;

-- ===================================================================================================================
-- Section Cycles (CL_)
-- ===================================================================================================================

-- Entrées de CL_periodes : chaque lien de cycle du profil (état, date de début, jour d'ancrage) et les périodes déjà
-- enregistrées avec leur identifiant, qui priment sur l'identifiant calculé.
CREATE TABLE IF NOT EXISTS "CL_ent_periodes" (
  user_id text NOT NULL,
  "cycleLinkId" text NOT NULL,
  state text,
  "startDate" date,
  "anchorDay" integer,
  "periodesEnregistrees" text,
  PRIMARY KEY (user_id, "cycleLinkId")
);

-- Résultat de CL_periodes : une ligne par période, mêmes colonnes que "FUNC_CL_periodes".
CREATE TABLE IF NOT EXISTS "CL_res_periodes" (
  user_id text NOT NULL,
  id text NOT NULL,
  "cycleLinkId" text,
  "periodKey" text,
  "periodStart" date,
  "periodEnd" date,
  rank integer,
  "idCycle" text,
  opened boolean,
  "current" boolean,
  PRIMARY KEY (user_id, id)
);

-- Lecture des entrées de PROC_CL_periodes dans les tables : les liens de cycle du profil, et pour chacun ses périodes
-- enregistrées (clé = identifiant), dans un ordre fixe pour que l'empreinte ne dépende que des valeurs.
CREATE OR REPLACE FUNCTION "FUNC_CL_periodes_entrees"(profil text)
RETURNS TABLE ("cycleLinkId" text, state text, "startDate" date, "anchorDay" integer, "periodesEnregistrees" text)
LANGUAGE sql STABLE AS $$
  SELECT l.id, l.state, l."startDate", l."anchorDay",
         (SELECT string_agg(c."periodKey" || '=' || coalesce(c."idCycle", ''), ',' ORDER BY c."periodKey")
          FROM "CL_cycles" c WHERE c.user_id = l.user_id AND c."cycleLinkId" = l.id)
  FROM "CL_cycle_links" l
  WHERE l.user_id = profil
  ORDER BY l.id $$;

CALL outils."PROC_declarer_famille"('periodes',
  $e$SELECT coalesce(string_agg(e::text, '|' ORDER BY e."cycleLinkId"), '') FROM "FUNC_CL_periodes_entrees"($1) e$e$,
  '08-procedures.sql');

CALL outils."PROC_declarer_procedure"(
  'PROC_CL_periodes', 'CL', 'periodes', 10, ARRAY['periodes'], '08-procedures.sql',
  'f."cycleLinkId" || ''@'' || f."periodKey"', 'id');

-- Périodes des cycles d'un profil jusqu'au jour donné (calcul : "FUNC_CL_periodes", 07-cycles.sql).
CREATE OR REPLACE PROCEDURE "PROC_CL_periodes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_CL_periodes', profil, jour, mode, resultat, issue, empreinte);
END $$;

-- Lot complet de la section Cycles : exécute dans l'ordre toutes les procédures CL déclarées dans PARAM_procedures.
CREATE OR REPLACE PROCEDURE "PROC_CL_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_lot"('CL', profil, jour, mode);
END $$;
