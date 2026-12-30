-- MOTEUR 2IAM (2M6) — Fonctions SQL, gouvernance par triggers & checksum Σ(seq) (Partie II · Orientée 2IAM minimale).
-- Toutes les fonctions sont compatibles avec `search_path=""` vide et utilisent `pg_catalog.sha256` natif PostgreSQL 17.

-- ===================================================================================================================
-- 1. VALIDATION STRICTE DE LA GRAMMAIRE ID 2IAM AUTO-DÉLIMITÉE (paritaire 100 % avec `2m_codec.mjs`)
-- ===================================================================================================================
CREATE FUNCTION "2M_FUNC_valider_id_2iam"(p_id_2iam text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
  v_m text[];
  v_seq text;
  v_d integer;
  v_corps text;
  v_term text;
  v_attr text;
BEGIN
  IF p_id_2iam IS NULL THEN RETURN false; END IF;
  v_m := regexp_match(p_id_2iam, '^([A-Z0-9]{2})([A-Z0-9]{3})([0-9]{2,10})(END|AND)(.*)$');
  IF v_m IS NULL THEN RETURN false; END IF;

  v_seq := v_m[3];
  v_d := right(v_seq, 1)::integer;
  IF v_d < 1 OR v_d > 9 OR length(v_seq) <> v_d + 1 THEN RETURN false; END IF;

  v_corps := left(v_seq, v_d);
  IF v_d >= 2 AND left(v_corps, 1) = '0' THEN RETURN false; END IF;

  v_term := v_m[4];
  v_attr := v_m[5];
  IF v_term = 'END' THEN
    RETURN v_attr = '';
  END IF;
  RETURN v_attr ~ '^[A-Za-z0-9_]+$';
END $$;

-- ===================================================================================================================
-- 2. TRIGGER DE PROTECTION TOMBSTONE & SENTINELLE `0` SUR `"2M_seq_mapping"`
-- ===================================================================================================================
CREATE FUNCTION "2M_FUNC_trig_proteger_seq"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION '2M_TOMBSTONE : suppression physique interdite dans 2M_seq_mapping (projet %, seq %). Utiliser l''archivage.',
      OLD.id_projet, OLD.seq_code;
  END IF;

  IF OLD.seq_code = 0 THEN
    RAISE EXCEPTION '2M_SENTINELLE : la ligne sentinelle 0 du projet % est strictement immuable.', OLD.id_projet;
  END IF;

  IF NEW.id_projet <> OLD.id_projet OR NEW.seq_code <> OLD.seq_code OR NEW.id_2iam <> OLD.id_2iam THEN
    RAISE EXCEPTION '2M_IMMUABLE : la bijection (projet %, seq % <-> %) ne peut jamais être modifiée.',
      OLD.id_projet, OLD.seq_code, OLD.id_2iam;
  END IF;

  IF OLD.statut = 'archive' AND NEW.statut <> 'archive' THEN
    RAISE EXCEPTION '2M_TOMBSTONE : la séquence archivée % du projet % ne peut jamais être recyclée ni réactivée.',
      OLD.seq_code, OLD.id_projet;
  END IF;

  NEW.modifie_le := now();
  RETURN NEW;
END $$;

CREATE TRIGGER "2M_TRIG_BEF_proteger_seq"
  BEFORE UPDATE OR DELETE ON "2M_seq_mapping"
  FOR EACH ROW
  EXECUTE FUNCTION "2M_FUNC_trig_proteger_seq"();

-- ===================================================================================================================
-- 3. TRIGGER DE GOUVERNANCE & CODAGE PAR EXCEPTION SUR `"2M_elements_detail"`
-- ===================================================================================================================
CREATE FUNCTION "2M_FUNC_trig_valider_detail"()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_espaces_ok text[];
  v_contrat record;
  v_contrat_trouve boolean := false;
  v_cle text;
  v_match text[];
BEGIN
  NEW.espace_2iam := upper(trim(NEW.espace_2iam));
  NEW.trigramme := upper(trim(NEW.trigramme));
  NEW.localisation_archi := trim(NEW.localisation_archi);
  NEW.attribut_attache := trim(coalesce(NEW.attribut_attache, ''));
  NEW.modifie_le := now();

  -- 1. Validation stricte de la grammaire auto-délimitée de `id_2iam` et cohérence avec `attribut_attache`.
  IF NOT "2M_FUNC_valider_id_2iam"(NEW.id_2iam) THEN
    RAISE EXCEPTION '2M_ID_INVALIDE : identifiant "%" non conforme à la grammaire auto-délimitée.', NEW.id_2iam;
  END IF;

  v_match := regexp_match(NEW.id_2iam, '^[A-Z0-9]{5}[0-9]{2,10}(END|AND)(.*)$');
  IF v_match[1] = 'AND' THEN
    IF NEW.attribut_attache = '' THEN
      NEW.attribut_attache := v_match[2];
    ELSIF NEW.attribut_attache <> v_match[2] THEN
      RAISE EXCEPTION '2M_ATTRIBUT_INCOHERENT : l''attribut attaché "%" ne correspond pas au suffixe AND "%" de "%".',
        NEW.attribut_attache, v_match[2], NEW.id_2iam;
    END IF;
  END IF;

  -- 2. Vérifier que `espace_2iam` est autorisé pour `type_element`.
  SELECT t.espaces_autorises INTO v_espaces_ok
  FROM "2M_types_elements" t
  WHERE t.type_element = NEW.type_element;

  IF v_espaces_ok IS NULL THEN
    RAISE EXCEPTION '2M_TYPE_INCONNU : type_element "%" absent de 2M_types_elements.', NEW.type_element;
  END IF;

  IF NOT (NEW.espace_2iam = ANY(v_espaces_ok)) THEN
    RAISE EXCEPTION '2M_ESPACE_INTERDIT : espace_2iam "%" non autorisé pour le type "%" (autorisés : %).',
      NEW.espace_2iam, NEW.type_element, v_espaces_ok;
  END IF;

  -- 3. Résoudre le contrat strict pour (type_element, localisation_archi) ou repli GLOBAL.
  IF NEW.id_contrat IS NOT NULL THEN
    SELECT * INTO v_contrat
    FROM "2M_contrats_proprietes" cp
    WHERE cp.id_contrat = NEW.id_contrat;

    IF NOT FOUND THEN
      RAISE EXCEPTION '2M_CONTRAT_INCONNU : id_contrat "%" introuvable.', NEW.id_contrat;
    END IF;
    IF v_contrat.type_element <> NEW.type_element THEN
      RAISE EXCEPTION '2M_CONTRAT_INCOMPATIBLE : contrat "%" destiné au type "%", incompatible avec "%".',
        NEW.id_contrat, v_contrat.type_element, NEW.type_element;
    END IF;
    v_contrat_trouve := true;
    NEW.schema_proprietes_ver := v_contrat.version_contrat;
  ELSE
    SELECT * INTO v_contrat
    FROM "2M_contrats_proprietes" cp
    WHERE cp.type_element = NEW.type_element
      AND cp.actif
      AND cp.localisation_archi IN (NEW.localisation_archi, 'GLOBAL')
    ORDER BY CASE WHEN cp.localisation_archi = NEW.localisation_archi THEN 0 ELSE 1 END,
             cp.version_contrat DESC
    LIMIT 1;

    IF FOUND THEN
      v_contrat_trouve := true;
      NEW.id_contrat := v_contrat.id_contrat;
      NEW.schema_proprietes_ver := v_contrat.version_contrat;
    END IF;
  END IF;

  -- 4. Interdire toute dérive silencieuse sur une propriété de facto via `proprietes_element`.
  IF v_contrat_trouve AND NEW.proprietes_element <> '{}'::jsonb THEN
    FOR v_cle IN SELECT jsonb_object_keys(NEW.proprietes_element) LOOP
      IF (v_contrat.proprietes_defacto ? v_cle)
         AND ((NEW.proprietes_element -> v_cle) IS DISTINCT FROM (v_contrat.proprietes_defacto -> v_cle)) THEN
        RAISE EXCEPTION '2M_DERIVE : dérive silencieuse interdite sur la propriété de facto "%" de "%" (contrat "%"). Utiliser exceptions_acceptees avec motif_exceptions.',
          v_cle, NEW.id_2iam, v_contrat.id_contrat;
      END IF;
    END LOOP;
  END IF;

  -- 5. Codage par Exception strict sur `exceptions_acceptees`.
  IF NEW.exceptions_acceptees <> '{}'::jsonb THEN
    IF length(trim(coalesce(NEW.motif_exceptions, ''))) < 8 THEN
      RAISE EXCEPTION '2M_EXCEPTION_SANS_MOTIF : codage par exception refusé pour "%" (motif >= 8 caractères obligatoire).',
        NEW.id_2iam;
    END IF;

    IF v_contrat_trouve THEN
      FOR v_cle IN SELECT jsonb_object_keys(NEW.exceptions_acceptees) LOOP
        IF NOT (v_cle = ANY(v_contrat.cles_surchargeables)) THEN
          RAISE EXCEPTION '2M_EXCEPTION_INTERDITE : propriété "%" non surchargeable dans le contrat "%" (surchargeables : %).',
            v_cle, v_contrat.id_contrat, v_contrat.cles_surchargeables;
        END IF;
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER "2M_TRIG_BEF_valider_detail"
  BEFORE INSERT OR UPDATE ON "2M_elements_detail"
  FOR EACH ROW
  EXECUTE FUNCTION "2M_FUNC_trig_valider_detail"();

-- ===================================================================================================================
-- 4. OPÉRATIONS ATOMIQUES : CRÉATION PROJET (+ SENTINELLE 0), ALLOCATION `1..N`, ARCHIVAGE & CHECKSUM `Σ(seq)`
-- ===================================================================================================================

CREATE FUNCTION "2M_FUNC_creer_projet"(
  p_id_projet text,
  p_nom_projet text,
  p_description text DEFAULT '',
  p_mode_attribut text DEFAULT 'sequence'
)
RETURNS TABLE (
  id_projet text,
  nom_projet text,
  mode_attribut text,
  prochain_seq integer,
  statut text,
  cree boolean
) LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_existe boolean;
  v_row record;
BEGIN
  SELECT EXISTS (SELECT 1 FROM "2M_projets_hotes" p WHERE p.id_projet = p_id_projet) INTO v_existe;

  INSERT INTO "2M_projets_hotes" (id_projet, nom_projet, description, mode_attribut)
  VALUES (p_id_projet, trim(p_nom_projet), coalesce(p_description, ''), p_mode_attribut)
  ON CONFLICT (id_projet) DO UPDATE
    SET nom_projet = EXCLUDED.nom_projet,
        description = EXCLUDED.description,
        mode_attribut = EXCLUDED.mode_attribut,
        modifie_le = now()
  RETURNING * INTO v_row;

  -- Pose idempotente de la sentinelle `0` dès la création du projet.
  INSERT INTO "2M_seq_mapping" (id_projet, seq_code, id_2iam, fichier_source, statut)
  VALUES (p_id_projet, 0, 'SENTINELLE_0', NULL, 'sentinelle')
  ON CONFLICT (id_projet, seq_code) DO NOTHING;

  RETURN QUERY SELECT v_row.id_projet, v_row.nom_projet, v_row.mode_attribut, v_row.prochain_seq, v_row.statut, NOT v_existe;
END $$;

CREATE FUNCTION "2M_FUNC_allouer_seq"(
  p_id_projet text,
  p_id_2iam text,
  p_fichier_source text DEFAULT NULL,
  p_seq_impose integer DEFAULT NULL
)
RETURNS TABLE (
  id_projet text,
  seq_code integer,
  id_2iam text,
  fichier_source text,
  statut text,
  cree boolean
) LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_prochain integer;
  v_existant record;
  v_seq integer;
BEGIN
  IF NOT "2M_FUNC_valider_id_2iam"(p_id_2iam) THEN
    RAISE EXCEPTION '2M_ID_INVALIDE : identifiant "%" non conforme à la grammaire auto-délimitée.', p_id_2iam;
  END IF;

  IF p_seq_impose IS NOT NULL AND p_seq_impose < 1 THEN
    RAISE EXCEPTION '2M_SEQ_INVALIDE : un numéro de séquence imposé doit être >= 1 (reçu %).', p_seq_impose;
  END IF;

  -- Verrou de ligne atomique par projet : sérialise strictement les allocations du même projet (0 collision 23505)
  -- tout en laissant des projets distincts allouer en parallèle.
  SELECT p.prochain_seq INTO v_prochain
  FROM "2M_projets_hotes" p
  WHERE p.id_projet = p_id_projet
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '2M_PROJET_INCONNU : projet hôte "%" introuvable.', p_id_projet;
  END IF;

  SELECT s.* INTO v_existant
  FROM "2M_seq_mapping" s
  WHERE s.id_projet = p_id_projet AND s.id_2iam = p_id_2iam;

  IF FOUND THEN
    IF p_seq_impose IS NOT NULL AND v_existant.seq_code <> p_seq_impose THEN
      RAISE EXCEPTION '2M_IMMUABLE : "%" possède déjà la séquence % (impossible d''imposer %).',
        p_id_2iam, v_existant.seq_code, p_seq_impose;
    END IF;
    RETURN QUERY SELECT v_existant.id_projet, v_existant.seq_code, v_existant.id_2iam, v_existant.fichier_source, v_existant.statut, false;
    RETURN;
  END IF;

  v_seq := coalesce(p_seq_impose, v_prochain);

  INSERT INTO "2M_seq_mapping" (id_projet, seq_code, id_2iam, fichier_source, statut)
  VALUES (p_id_projet, v_seq, p_id_2iam, p_fichier_source, 'actif');

  UPDATE "2M_projets_hotes"
  SET prochain_seq = greatest(prochain_seq, v_seq + 1),
      modifie_le = now()
  WHERE "2M_projets_hotes".id_projet = p_id_projet;

  RETURN QUERY SELECT p_id_projet, v_seq, p_id_2iam, p_fichier_source, 'actif'::text, true;
END $$;

CREATE FUNCTION "2M_FUNC_archiver_seq"(
  p_id_projet text,
  p_seq_code integer
)
RETURNS TABLE (
  id_projet text,
  seq_code integer,
  id_2iam text,
  statut text,
  archive_le timestamptz
) LANGUAGE plpgsql AS $$
#variable_conflict use_column
DECLARE
  v_row record;
BEGIN
  IF p_seq_code IS NULL OR p_seq_code < 1 THEN
    RAISE EXCEPTION '2M_SENTINELLE : impossible d''archiver la sentinelle 0 ou une séquence invalide (%).', p_seq_code;
  END IF;

  UPDATE "2M_seq_mapping" s
  SET statut = 'archive',
      archive_le = coalesce(s.archive_le, now()),
      modifie_le = now()
  WHERE s.id_projet = p_id_projet
    AND s.seq_code = p_seq_code
  RETURNING s.id_projet, s.seq_code, s.id_2iam, s.statut, s.archive_le INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION '2M_SEQ_INCONNUE : séquence % introuvable dans le projet "%".', p_seq_code, p_id_projet;
  END IF;

  RETURN QUERY SELECT v_row.id_projet, v_row.seq_code, v_row.id_2iam, v_row.statut, v_row.archive_le;
END $$;

-- Calcul d'invariance `Σ(seq)` + empreinte SHA-256 canonique (100 % paritaire avec `_2m_checksumSeq` JS).
CREATE FUNCTION "2M_FUNC_checksum_seq"(p_id_projet text)
RETURNS TABLE (
  id_projet text,
  nb_actifs integer,
  nb_archives integer,
  somme_seq bigint,
  min_seq integer,
  max_seq integer,
  checksum_sha256 text
) LANGUAGE sql STABLE AS $$
  WITH actifs AS (
    SELECT s.seq_code
    FROM "2M_seq_mapping" s
    WHERE s.id_projet = p_id_projet
      AND s.seq_code >= 1
      AND s.statut = 'actif'
  ),
  archives AS (
    SELECT count(*)::integer AS nb
    FROM "2M_seq_mapping" s
    WHERE s.id_projet = p_id_projet
      AND s.seq_code >= 1
      AND s.statut = 'archive'
  )
  SELECT
    p_id_projet,
    count(a.seq_code)::integer AS nb_actifs,
    (SELECT nb FROM archives) AS nb_archives,
    coalesce(sum(a.seq_code)::bigint, 0::bigint) AS somme_seq,
    min(a.seq_code)::integer AS min_seq,
    max(a.seq_code)::integer AS max_seq,
    encode(
      sha256(convert_to(coalesce(string_agg(a.seq_code::text, ',' ORDER BY a.seq_code), ''), 'UTF8')),
      'hex'
    ) AS checksum_sha256
  FROM actifs a;
$$;
