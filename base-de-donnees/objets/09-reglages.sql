-- Réglages lus en base, typés. Les procédures lisent les réglages du site (seuils, horizons, formules…) ici, au lieu
-- de les recevoir du JavaScript : la valeur réglée par le profil (portée profil), sinon celle du site
-- (REG_parameters hors défaut), sinon celle d'origine du code, que le site écrit à l'ouverture dans PARAM_reglages.
-- Le type est forcé à la lecture (FUNC_reglage_nombre, _entier, _texte, _booleen) : aucun contrôle de type en
-- JavaScript sur une valeur lue par la base.

-- Valeur en vigueur d'un réglage (jsonb), pour un profil ou pour le site (p_profil NULL).
CREATE OR REPLACE FUNCTION outils."FUNC_reglage"(p_cle text, p_profil text DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT pp.value FROM "REG_profile_parameters" pp
      WHERE pp.id = p_profil || '~' || p_cle AND pp.value IS NOT NULL AND jsonb_typeof(pp.value) <> 'null'),
    (SELECT r.value FROM "REG_parameters" r WHERE r.key = p_cle AND NOT r."isDefault"),
    (SELECT o.origine FROM "PARAM_reglages" o WHERE o.cle = p_cle)) $$;

CREATE OR REPLACE FUNCTION outils."FUNC_reglage_nombre"(p_cle text, p_profil text DEFAULT NULL) RETURNS numeric
LANGUAGE sql STABLE AS $$ SELECT (outils."FUNC_reglage"(p_cle, p_profil) #>> '{}')::numeric $$;

CREATE OR REPLACE FUNCTION outils."FUNC_reglage_entier"(p_cle text, p_profil text DEFAULT NULL) RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT (outils."FUNC_reglage"(p_cle, p_profil) #>> '{}')::integer $$;

CREATE OR REPLACE FUNCTION outils."FUNC_reglage_texte"(p_cle text, p_profil text DEFAULT NULL) RETURNS text
LANGUAGE sql STABLE AS $$ SELECT outils."FUNC_reglage"(p_cle, p_profil) #>> '{}' $$;

CREATE OR REPLACE FUNCTION outils."FUNC_reglage_booleen"(p_cle text, p_profil text DEFAULT NULL) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT (outils."FUNC_reglage"(p_cle, p_profil) #>> '{}')::boolean $$;

-- Formules de Réglages en base. Chaque calcul du serveur (Réglages › Calculs de base) a une formule réglable ; les
-- procédures de calcul l'appliquent en SQL avec les mêmes règles que le moteur JavaScript (shared/calc/formula.mjs) :
-- une valeur inconnue se propage, une division par zéro est inconnue, arrondi comme Math.round.
-- Le catalogue PARAM_formules (table de base) garde, pour chaque calcul, la traduction SQL de chaque texte de formule
-- rencontré : celle d'origine (code du site) et celles réglées par l'administrateur, écrites par le site dans la
-- transaction qui enregistre le réglage. Une traduction est une expression numeric avec des repères {nom}.

-- Formule en vigueur d'un calcul ou d'une métrique, traduite : la formule réglée dans REG_parameters (paramètre
-- calcul.<clé> ou metric.<clé> hors défaut) si elle existe, sinon celle d'origine. Le réglage et le catalogue se
-- relient par le texte de la formule.
CREATE OR REPLACE FUNCTION outils."FUNC_formule_sql"(p_cle text) RETURNS text
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_reglee text;
  v_sql text;
BEGIN
  SELECT r.value #>> '{}' INTO v_reglee
  FROM "REG_parameters" r
  WHERE r.key IN ('calcul.' || p_cle, 'metric.' || p_cle) AND NOT r."isDefault"
  LIMIT 1;
  IF v_reglee IS NOT NULL THEN
    SELECT f."sql" INTO v_sql FROM "PARAM_formules" f WHERE f.cle = p_cle AND f.formule = v_reglee;
  ELSE
    SELECT f."sql" INTO v_sql FROM "PARAM_formules" f WHERE f.cle = p_cle AND f.origine;
  END IF;
  IF v_sql IS NULL THEN
    RAISE EXCEPTION 'Formule sans traduction SQL : %', p_cle USING ERRCODE = 'P0002';
  END IF;
  RETURN v_sql;
END $$;

-- Arrondi d'un résultat comme le site (Math.round : une moitié vers le haut), écrit avec ses seules décimales ;
-- décimales inconnues : pas d'arrondi.
CREATE OR REPLACE FUNCTION outils."FUNC_arrondi"(x numeric, decimales integer) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN decimales IS NULL THEN x
    ELSE round(floor(x * power(10::numeric, decimales) + 0.5) / power(10::numeric, decimales), decimales) END $$;

-- Formule en vigueur appliquée à des expressions SQL : chaque repère {nom} devient l'expression de même rang dans
-- p_expressions (une colonne, un paramètre $n…) ; un nom sans expression vaut une valeur inconnue (NULL).
-- Sert aux procédures : une seule requête applique la formule à toutes les lignes lues.
CREATE OR REPLACE FUNCTION outils."FUNC_formule_appliquee"(p_cle text, p_noms text[], p_expressions text[])
RETURNS text LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_sql text := outils."FUNC_formule_sql"(p_cle);
  i integer;
BEGIN
  FOR i IN 1 .. coalesce(array_length(p_noms, 1), 0) LOOP
    v_sql := replace(v_sql, '{' || p_noms[i] || '}', '(' || p_expressions[i] || ')::numeric');
  END LOOP;
  RETURN regexp_replace(v_sql, '\{[^}]+\}', 'NULL::numeric', 'g');
END $$;

-- Un calcul à formule sur des valeurs nommées, résultat arrondi comme le site (calcul() de calculs-serveur.mjs).
CREATE OR REPLACE FUNCTION outils."FUNC_calcul"(p_cle text, p_noms text[], p_valeurs numeric[]) RETURNS numeric
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_expressions text[];
  v_resultat numeric;
BEGIN
  SELECT coalesce(array_agg('$1[' || n || ']' ORDER BY n), '{}') INTO v_expressions
  FROM generate_subscripts(p_noms, 1) AS n;
  EXECUTE 'SELECT ' || outils."FUNC_formule_appliquee"(p_cle, p_noms, v_expressions) INTO v_resultat USING p_valeurs;
  RETURN outils."FUNC_arrondi"(v_resultat,
    (SELECT f.decimales FROM "PARAM_formules" f WHERE f.cle = p_cle AND f.origine));
END $$;

-- Décimales d'arrondi d'un calcul (celles de son origine : 0 pour des centimes).
CREATE OR REPLACE FUNCTION outils."FUNC_formule_decimales"(p_cle text) RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT f.decimales FROM "PARAM_formules" f WHERE f.cle = p_cle AND f.origine $$;

-- Formule en vigueur appliquée à des expressions SQL puis arrondie comme le site : le texte SQL d'un calcul() à placer
-- dans une requête (procédures). Un agrégat s'écrit outils."FUNC_arrondi"(coalesce(sum(<formule appliquée>), 0), décimales).
CREATE OR REPLACE FUNCTION outils."FUNC_formule_arrondie"(p_cle text, p_noms text[], p_expressions text[])
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT 'outils."FUNC_arrondi"(' || outils."FUNC_formule_appliquee"(p_cle, p_noms, p_expressions) || ', '
         || coalesce(outils."FUNC_formule_decimales"(p_cle)::text, 'NULL') || ')' $$;
