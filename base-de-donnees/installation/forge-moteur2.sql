-- ===================================================================================================================
-- MOTEUR #2 ("Program" + "Operations") — Objets SQL haute performance de `ops-2iam` & `Forge Forecast V1`.
--   1. Deux tables de séquences dédiées UNIQUEMENT au type d'objet (`espaceNommage` = `N3` ou `N2` — SANS trigramme !) :
--        • `"Operations"."EP_FID_seq_n3"` : compteur continu unique pour TOUS les objets N3 (`0, 1, 2, ...`) ;
--        • `"Operations"."EP_FID_seq_n2"` : compteur continu unique pour TOUS les objets N2 (`0, 1, 2, ...`) ;
--      Aucun retour à 0 entre trigrammes : on peut retracer la vie chronologique d'un ID de tête dans son espace.
--   2. Encodage auto-délimitant SQL pur `"FUNC_EP_FID_encoder_sequence"` (`0→01..9→91`, `10→102..99→992`, `100→1003`) ;
--   3. Trigger post-INSERT `"TRIG_AFT_EP_FID_forger_id"` sur `"Operations"."EP_FID_ids"` :
--        • alloue atomiquement la séquence dans `EP_FID_seq_n3` (si `N3`) ou `EP_FID_seq_n2` (si `N2`) ;
--        • forge et enregistre l'ID définitif (`<N3|N2><TRIGRAMME><SEQ_CODE><END|AND[ATTRIBUT]>`) en post-INSERT ;
--        • maintient la table de séquence à jour lors d'un catalogage explicite (`GREATEST`) ;
--   4. Fonction `"FUNC_EP_FID_reinitialiser_sequences"` : remet à 0 les 2 tables de séquences (`N3`/`N2`),
--      renumérote continûment tous les IDs en base par espace seul, met à jour les références croisées
--      (`ecranUiId`, `targetUiId`, `backendActionId`), bascule `synchroniseJson = false` (0) et renvoie la map `ancien → nouveau` ;
--   5. Index couvrants et fonctions lecture rapide (`FUNC_EP_FID_lire_id`, `FUNC_EP_FID_lister_ids`,
--      `FUNC_EP_FID_lister_sequences`, `FUNC_EP_FID_ids_stats`, `FUNC_EP_IAM_logs_par_action`, `FUNC_EP_IAM_logs_stats`).
-- ===================================================================================================================

-- Migration idempotente si une ancienne table de séquence portait encore une colonne `trigramme`
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'Operations' AND table_name = 'EP_FID_seq_n3' AND column_name = 'trigramme'
  ) THEN
    DROP TABLE "Operations"."EP_FID_seq_n3";
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'Operations' AND table_name = 'EP_FID_seq_n2' AND column_name = 'trigramme'
  ) THEN
    DROP TABLE "Operations"."EP_FID_seq_n2";
  END IF;
END $$;

-- 1. Deux tables de séquences dédiées UNIQUEMENT au type d'objet (N3 vs N2) — zéro colonne trigramme
CREATE TABLE IF NOT EXISTS "Operations"."EP_FID_seq_n3" (
  user_id text NOT NULL PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "Operations"."EP_FID_seq_n2" (
  user_id text NOT NULL PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Index composites couvrants
CREATE INDEX IF NOT EXISTS "IDX_EP_IAM_logs_backend_started"
  ON "Operations"."EP_IAM_action_logs" (user_id, "backendActionId", "startedAt" DESC);

CREATE INDEX IF NOT EXISTS "IDX_EP_IAM_logs_trigger_started"
  ON "Operations"."EP_IAM_action_logs" (user_id, "triggerUiId", "startedAt" DESC);

CREATE INDEX IF NOT EXISTS "IDX_EP_IAM_logs_run_id"
  ON "Operations"."EP_IAM_action_logs" (user_id, "runId");

CREATE INDEX IF NOT EXISTS "IDX_EP_FID_ids_espace_seq"
  ON "Operations"."EP_FID_ids" (user_id, "espaceNommage", "sequenceNum" DESC);

CREATE INDEX IF NOT EXISTS "IDX_EP_FID_ids_sync_pending"
  ON "Operations"."EP_FID_ids" (user_id, "synchroniseJson", "appCode");

-- 3. Encodage SQL pur de la séquence auto-délimitante (dernier chiffre = nombre de chiffres de la séquence)
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_encoder_sequence"(p_seq integer)
RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT p_seq::text || char_length(p_seq::text)::text;
$$;

-- 4. Fonction trigger post-INSERT : la séquence dépend UNIQUEMENT de `espaceNommage` (`N3` ou `N2`)
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_trig_forger_id"()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_espace text := upper(trim(NEW."espaceNommage"));
  v_tri text := upper(trim(NEW.trigramme));
  v_attr text := nullif(upper(regexp_replace(trim(coalesce(NEW.attribut, '')), '[^A-Za-z0-9_]', '_', 'g')), '');
  v_seq integer;
  v_seq_code text;
  v_fin text;
  v_id_definitif text;
BEGIN
  IF NEW."id2iam" LIKE '__PENDING__%' THEN
    -- Allocation atomique dans la table du type d'objet UNIQUEMENT (`N3` ou `N2`), sans jamais repartir à 0 par trigramme
    IF v_espace = 'N3' THEN
      INSERT INTO "Operations"."EP_FID_seq_n3" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id)
      DO UPDATE SET last_seq = "Operations"."EP_FID_seq_n3".last_seq + 1, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSIF v_espace = 'N2' THEN
      INSERT INTO "Operations"."EP_FID_seq_n2" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id)
      DO UPDATE SET last_seq = "Operations"."EP_FID_seq_n2".last_seq + 1, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSE
      RAISE EXCEPTION 'Espace de nommage 2IAM non supporté (%) : attendu N3 ou N2.', v_espace;
    END IF;

    v_seq_code := "FUNC_EP_FID_encoder_sequence"(v_seq);
    v_fin := CASE WHEN v_attr IS NOT NULL THEN 'AND' ELSE 'END' END;
    v_id_definitif := v_espace || v_tri || v_seq_code || v_fin || coalesce(v_attr, '');

    UPDATE "Operations"."EP_FID_ids"
    SET "espaceNommage" = v_espace,
        trigramme = v_tri,
        "sequenceNum" = v_seq,
        "sequenceCode" = v_seq_code,
        terminaison = v_fin,
        attribut = v_attr,
        "id2iam" = v_id_definitif
    WHERE user_id = NEW.user_id
      AND id = NEW.id;
  ELSE
    -- Catalogage explicite : aligner la table de séquence de l'espace (`N3` ou `N2`) sans jamais retomber en arrière
    IF v_espace = 'N3' THEN
      INSERT INTO "Operations"."EP_FID_seq_n3" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, greatest(coalesce(NEW."sequenceNum", 0), 0), now())
      ON CONFLICT (user_id)
      DO UPDATE SET last_seq = greatest("Operations"."EP_FID_seq_n3".last_seq, EXCLUDED.last_seq), updated_at = now();
    ELSIF v_espace = 'N2' THEN
      INSERT INTO "Operations"."EP_FID_seq_n2" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, greatest(coalesce(NEW."sequenceNum", 0), 0), now())
      ON CONFLICT (user_id)
      DO UPDATE SET last_seq = greatest("Operations"."EP_FID_seq_n2".last_seq, EXCLUDED.last_seq), updated_at = now();
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS "TRIG_AFT_EP_FID_forger_id" ON "Operations"."EP_FID_ids";
CREATE TRIGGER "TRIG_AFT_EP_FID_forger_id"
  AFTER INSERT ON "Operations"."EP_FID_ids"
  FOR EACH ROW
  EXECUTE FUNCTION "FUNC_EP_FID_trig_forger_id"();

-- 4 bis. Trigger post-UPDATE : remise à 0 des 2 tables de séquences (`N3` / `N2` seul) et renumérotation par PostgreSQL
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_trig_reinit_seq"()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_espace text := upper(trim(NEW."espaceNommage"));
  v_tri text := upper(trim(NEW.trigramme));
  v_attr text := nullif(upper(regexp_replace(trim(coalesce(NEW.attribut, '')), '[^A-Za-z0-9_]', '_', 'g')), '');
  v_seq integer;
  v_seq_code text;
  v_fin text;
  v_id_definitif text;
BEGIN
  IF NEW."id2iam" LIKE '__REINIT_ZERO__%' THEN
    -- Remise à 0 atomique de la table de séquence de cet espace (`N3` ou `N2` uniquement)
    IF v_espace = 'N3' THEN
      INSERT INTO "Operations"."EP_FID_seq_n3" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id) DO UPDATE SET last_seq = 0, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSIF v_espace = 'N2' THEN
      INSERT INTO "Operations"."EP_FID_seq_n2" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id) DO UPDATE SET last_seq = 0, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSE
      RAISE EXCEPTION 'Espace de nommage 2IAM non supporté (%) : attendu N3 ou N2.', v_espace;
    END IF;
  ELSIF NEW."id2iam" LIKE '__REINIT_NEXT__%' THEN
    -- Incrément continu dans la table de séquence de cet espace (`N3` ou `N2` uniquement, zéro trigramme)
    IF v_espace = 'N3' THEN
      INSERT INTO "Operations"."EP_FID_seq_n3" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id) DO UPDATE SET last_seq = "Operations"."EP_FID_seq_n3".last_seq + 1, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSIF v_espace = 'N2' THEN
      INSERT INTO "Operations"."EP_FID_seq_n2" (user_id, last_seq, updated_at)
      VALUES (NEW.user_id, 0, now())
      ON CONFLICT (user_id) DO UPDATE SET last_seq = "Operations"."EP_FID_seq_n2".last_seq + 1, updated_at = now()
      RETURNING last_seq INTO v_seq;
    ELSE
      RAISE EXCEPTION 'Espace de nommage 2IAM non supporté (%) : attendu N3 ou N2.', v_espace;
    END IF;
  ELSE
    RETURN NULL;
  END IF;

  v_seq_code := "FUNC_EP_FID_encoder_sequence"(v_seq);
  v_fin := CASE WHEN v_attr IS NOT NULL THEN 'AND' ELSE 'END' END;
  v_id_definitif := v_espace || v_tri || v_seq_code || v_fin || coalesce(v_attr, '');

  UPDATE "Operations"."EP_FID_ids"
  SET "espaceNommage" = v_espace,
      trigramme = v_tri,
      "sequenceNum" = v_seq,
      "sequenceCode" = v_seq_code,
      terminaison = v_fin,
      attribut = v_attr,
      "id2iam" = v_id_definitif,
      "synchroniseJson" = false,
      "synchroniseLe" = NULL
  WHERE user_id = NEW.user_id
    AND id = NEW.id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS "TRIG_AFT_EP_FID_reset_seq_si_vide" ON "Operations"."EP_FID_ids";
DROP TRIGGER IF EXISTS "TRIG_AFT_EP_FID_reinit_seq" ON "Operations"."EP_FID_ids";
CREATE TRIGGER "TRIG_AFT_EP_FID_reinit_seq"
  AFTER UPDATE ON "Operations"."EP_FID_ids"
  FOR EACH ROW
  WHEN (NEW."id2iam" LIKE '__REINIT_%')
  EXECUTE FUNCTION "FUNC_EP_FID_trig_reinit_seq"();

-- 5. Réinitialisation des séquences à 0 et renumérotation continue par espace seul (`N3` / `N2`)
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_reinitialiser_sequences"(profil text)
RETURNS TABLE (
  id text,
  "ancienId" text,
  "nouvelId" text,
  "espaceNommage" text,
  trigramme text,
  "ancienSeq" integer,
  "nouvelleSeq" integer,
  "nouveauCode" text,
  terminaison text,
  attribut text,
  "fichierCode" text
) LANGUAGE plpgsql AS $$
DECLARE
  v_max_n3 integer;
  v_max_n2 integer;
BEGIN
  -- 1. Remise à 0 atomique des deux tables de séquences dédiées (`N3` et `N2`)
  DELETE FROM "Operations"."EP_FID_seq_n3" WHERE user_id = profil;
  DELETE FROM "Operations"."EP_FID_seq_n2" WHERE user_id = profil;

  -- 2. Calcul déterministe des nouvelles séquences continues par espace seul (0..k sur N3, 0..m sur N2)
  CREATE TEMP TABLE IF NOT EXISTS _tmp_remap_2iam (
    id text PRIMARY KEY,
    ancien_id text NOT NULL,
    nouvel_id text NOT NULL,
    espace text NOT NULL,
    trigramme text NOT NULL,
    ancien_seq integer NOT NULL,
    nouvelle_seq integer NOT NULL,
    nouveau_code text NOT NULL,
    terminaison text NOT NULL,
    attribut text,
    fichier_code text NOT NULL
  ) ON COMMIT DROP;
  TRUNCATE _tmp_remap_2iam;

  INSERT INTO _tmp_remap_2iam (
    id, ancien_id, nouvel_id, espace, trigramme, ancien_seq, nouvelle_seq, nouveau_code, terminaison, attribut, fichier_code
  )
  SELECT
    calc.id,
    calc.ancien_id,
    calc.espace || calc.trigramme || "FUNC_EP_FID_encoder_sequence"(calc.nouvelle_seq) || calc.fin || coalesce(calc.attr, '') AS nouvel_id,
    calc.espace,
    calc.trigramme,
    calc.ancien_seq,
    calc.nouvelle_seq,
    "FUNC_EP_FID_encoder_sequence"(calc.nouvelle_seq) AS nouveau_code,
    calc.fin,
    calc.attr,
    calc.fichier_code
  FROM (
    SELECT
      i.id,
      i."id2iam" AS ancien_id,
      upper(trim(i."espaceNommage")) AS espace,
      upper(trim(i.trigramme)) AS trigramme,
      coalesce(i."sequenceNum", 0) AS ancien_seq,
      (row_number() OVER (
        PARTITION BY upper(trim(i."espaceNommage"))
        ORDER BY
          CASE WHEN i.couche = 'front' THEN 0 ELSE 1 END ASC,
          upper(trim(i.trigramme)) ASC,
          coalesce(i."sequenceNum", 0) ASC,
          coalesce(i.attribut, '') ASC,
          i.id ASC
      ) - 1)::integer AS nouvelle_seq,
      CASE WHEN nullif(trim(coalesce(i.attribut, '')), '') IS NOT NULL THEN 'AND' ELSE 'END' END AS fin,
      nullif(upper(trim(coalesce(i.attribut, ''))), '') AS attr,
      coalesce(i."fichierCode", '') AS fichier_code
    FROM "Operations"."EP_FID_ids" i
    WHERE i.user_id = profil
  ) calc;

  -- 3. Mise à jour des IDs et des références croisées (`ecranUiId`, `targetUiId`, `backendActionId`) + reset `synchroniseJson = false` (0)
  UPDATE "Operations"."EP_FID_ids" i
  SET "id2iam" = m.nouvel_id,
      "sequenceNum" = m.nouvelle_seq,
      "sequenceCode" = m.nouveau_code,
      terminaison = m.terminaison,
      attribut = m.attribut,
      "ecranUiId" = coalesce((SELECT r.nouvel_id FROM _tmp_remap_2iam r WHERE r.ancien_id = i."ecranUiId" LIMIT 1), i."ecranUiId"),
      "targetUiId" = coalesce((SELECT r.nouvel_id FROM _tmp_remap_2iam r WHERE r.ancien_id = i."targetUiId" LIMIT 1), i."targetUiId"),
      "backendActionId" = coalesce((SELECT r.nouvel_id FROM _tmp_remap_2iam r WHERE r.ancien_id = i."backendActionId" LIMIT 1), i."backendActionId"),
      "synchroniseJson" = false,
      "synchroniseLe" = NULL
  FROM _tmp_remap_2iam m
  WHERE i.user_id = profil
    AND i.id = m.id;

  -- 4. Réinscription du sommet exact de chaque séquence dans `EP_FID_seq_n3` et `EP_FID_seq_n2` (sans trigramme !)
  SELECT max(nouvelle_seq) INTO v_max_n3 FROM _tmp_remap_2iam WHERE espace = 'N3';
  IF v_max_n3 IS NOT NULL THEN
    INSERT INTO "Operations"."EP_FID_seq_n3" (user_id, last_seq, updated_at)
    VALUES (profil, v_max_n3, now());
  END IF;

  SELECT max(nouvelle_seq) INTO v_max_n2 FROM _tmp_remap_2iam WHERE espace = 'N2';
  IF v_max_n2 IS NOT NULL THEN
    INSERT INTO "Operations"."EP_FID_seq_n2" (user_id, last_seq, updated_at)
    VALUES (profil, v_max_n2, now());
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.ancien_id,
    m.nouvel_id,
    m.espace,
    m.trigramme,
    m.ancien_seq,
    m.nouvelle_seq,
    m.nouveau_code,
    m.terminaison,
    m.attribut,
    m.fichier_code
  FROM _tmp_remap_2iam m
  ORDER BY m.espace ASC, m.nouvelle_seq ASC;
END;
$$;

-- 6. Fonctions SQL de lecture de la vérité forgée par le trigger + état des 2 tables de séquences (N3 / N2 seul)
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_lire_id"(profil text, p_id text)
RETURNS TABLE (
  id text,
  "id2iam" text,
  "espaceNommage" text,
  trigramme text,
  "sequenceNum" integer,
  "sequenceCode" text,
  terminaison text,
  attribut text,
  "appCode" text,
  "moduleId" text,
  couche text,
  categorie text,
  libelle text,
  description text,
  "ecranUiId" text,
  "targetUiId" text,
  "routeUi" text,
  "backendActionId" text,
  "chubDemande" text,
  "fichierCode" text,
  "elementCode" text,
  "statutId" text,
  "synchroniseJson" boolean,
  "fichierJsonCible" text,
  "synchroniseLe" timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    i.id, i."id2iam", i."espaceNommage", i.trigramme, i."sequenceNum", i."sequenceCode",
    i.terminaison, i.attribut, i."appCode", i."moduleId", i.couche, i.categorie,
    i.libelle, i.description, i."ecranUiId", i."targetUiId", i."routeUi", i."backendActionId",
    i."chubDemande", i."fichierCode", i."elementCode", i."statutId",
    coalesce(i."synchroniseJson", false) AS "synchroniseJson",
    i."fichierJsonCible", i."synchroniseLe"
  FROM "Operations"."EP_FID_ids" i
  WHERE i.user_id = profil
    AND (i.id = p_id OR i."id2iam" = p_id)
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION "FUNC_EP_FID_lister_ids"(
  profil text,
  p_app_code text DEFAULT NULL,
  p_espace text DEFAULT NULL,
  p_trigramme text DEFAULT NULL,
  p_couche text DEFAULT NULL,
  p_statut text DEFAULT NULL,
  p_sync boolean DEFAULT NULL
)
RETURNS TABLE (
  id text,
  "id2iam" text,
  "espaceNommage" text,
  trigramme text,
  "sequenceNum" integer,
  "sequenceCode" text,
  terminaison text,
  attribut text,
  "appCode" text,
  "moduleId" text,
  couche text,
  categorie text,
  libelle text,
  description text,
  "ecranUiId" text,
  "targetUiId" text,
  "routeUi" text,
  "backendActionId" text,
  "chubDemande" text,
  "fichierCode" text,
  "elementCode" text,
  "statutId" text,
  "synchroniseJson" boolean,
  "fichierJsonCible" text,
  "synchroniseLe" timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    i.id, i."id2iam", i."espaceNommage", i.trigramme, i."sequenceNum", i."sequenceCode",
    i.terminaison, i.attribut, i."appCode", i."moduleId", i.couche, i.categorie,
    i.libelle, i.description, i."ecranUiId", i."targetUiId", i."routeUi", i."backendActionId",
    i."chubDemande", i."fichierCode", i."elementCode", i."statutId",
    coalesce(i."synchroniseJson", false) AS "synchroniseJson",
    i."fichierJsonCible", i."synchroniseLe"
  FROM "Operations"."EP_FID_ids" i
  WHERE i.user_id = profil
    AND (p_app_code IS NULL OR i."appCode" = p_app_code)
    AND (p_espace IS NULL OR i."espaceNommage" = p_espace)
    AND (p_trigramme IS NULL OR i.trigramme = p_trigramme)
    AND (p_couche IS NULL OR i.couche = p_couche)
    AND (p_statut IS NULL OR i."statutId" = p_statut)
    AND (p_sync IS NULL OR coalesce(i."synchroniseJson", false) = p_sync)
  ORDER BY i."espaceNommage" ASC, i."sequenceNum" ASC, i.id ASC;
$$;

DROP FUNCTION IF EXISTS "FUNC_EP_FID_lister_sequences"(text);
CREATE OR REPLACE FUNCTION "FUNC_EP_FID_lister_sequences"(profil text)
RETURNS TABLE (
  "tableSequence" text,
  "espaceNommage" text,
  "dernierNumero" integer,
  "dernierCode" text,
  "prochainNumero" integer,
  "prochainCode" text,
  "updatedAt" timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    'EP_FID_seq_n3'::text AS "tableSequence",
    'N3'::text AS "espaceNommage",
    s.last_seq AS "dernierNumero",
    "FUNC_EP_FID_encoder_sequence"(s.last_seq) AS "dernierCode",
    (s.last_seq + 1)::integer AS "prochainNumero",
    "FUNC_EP_FID_encoder_sequence"(s.last_seq + 1) AS "prochainCode",
    s.updated_at AS "updatedAt"
  FROM "Operations"."EP_FID_seq_n3" s
  WHERE s.user_id = profil
  UNION ALL
  SELECT
    'EP_FID_seq_n2'::text AS "tableSequence",
    'N2'::text AS "espaceNommage",
    s.last_seq AS "dernierNumero",
    "FUNC_EP_FID_encoder_sequence"(s.last_seq) AS "dernierCode",
    (s.last_seq + 1)::integer AS "prochainNumero",
    "FUNC_EP_FID_encoder_sequence"(s.last_seq + 1) AS "prochainCode",
    s.updated_at AS "updatedAt"
  FROM "Operations"."EP_FID_seq_n2" s
  WHERE s.user_id = profil
  ORDER BY 2 ASC;
$$;

CREATE OR REPLACE FUNCTION "FUNC_EP_FID_ids_stats"(profil text)
RETURNS TABLE (
  total integer,
  "synchronisesJson" integer,
  "enAttenteJson" integer,
  "nbN3" integer,
  "nbN2" integer,
  "nbEnd" integer,
  "nbAnd" integer,
  "nbFront" integer,
  "nbBack" integer
) LANGUAGE sql STABLE AS $$
  SELECT
    count(*)::integer AS total,
    count(*) FILTER (WHERE i."synchroniseJson" IS TRUE)::integer AS "synchronisesJson",
    count(*) FILTER (WHERE coalesce(i."synchroniseJson", false) IS FALSE)::integer AS "enAttenteJson",
    count(*) FILTER (WHERE i."espaceNommage" = 'N3')::integer AS "nbN3",
    count(*) FILTER (WHERE i."espaceNommage" = 'N2')::integer AS "nbN2",
    count(*) FILTER (WHERE i.terminaison = 'END')::integer AS "nbEnd",
    count(*) FILTER (WHERE i.terminaison = 'AND')::integer AS "nbAnd",
    count(*) FILTER (WHERE i.couche = 'front')::integer AS "nbFront",
    count(*) FILTER (WHERE i.couche = 'back')::integer AS "nbBack"
  FROM "Operations"."EP_FID_ids" i
  WHERE i.user_id = profil;
$$;

-- 7. Journal horodaté Back-Office 2IAM (`ops-2iam`)
CREATE OR REPLACE FUNCTION "FUNC_EP_IAM_logs_par_action"(
  profil text,
  p_backend_action_id text DEFAULT NULL,
  p_trigger_ui_id text DEFAULT NULL,
  p_run_id text DEFAULT NULL,
  p_app_code text DEFAULT NULL,
  p_limite integer DEFAULT 50
)
RETURNS TABLE (
  id text,
  "runId" text,
  "appCode" text,
  "triggerUiId" text,
  "backendActionId" text,
  "chubDemande" text,
  "targetUiId" text,
  "actorType" text,
  "actorId" text,
  status text,
  "resultCode" text,
  summary text,
  "startedAt" timestamptz,
  "finishedAt" timestamptz,
  "durationMs" bigint,
  "stepsJson" jsonb,
  "contextJson" jsonb
) LANGUAGE sql STABLE AS $$
  SELECT
    l.id,
    l."runId",
    l."appCode",
    l."triggerUiId",
    l."backendActionId",
    l."chubDemande",
    l."targetUiId",
    l."actorType",
    l."actorId",
    l.status,
    l."resultCode",
    l.summary,
    l."startedAt",
    l."finishedAt",
    coalesce(
      l."durationMs",
      CASE
        WHEN l."startedAt" IS NOT NULL AND l."finishedAt" IS NOT NULL
        THEN greatest(0, round(extract(epoch FROM (l."finishedAt" - l."startedAt")) * 1000))::bigint
        ELSE 0::bigint
      END
    ) AS "durationMs",
    coalesce(l."stepsJson", '[]'::jsonb) AS "stepsJson",
    coalesce(l."contextJson", '{}'::jsonb) AS "contextJson"
  FROM "Operations"."EP_IAM_action_logs" l
  WHERE l.user_id = profil
    AND (p_backend_action_id IS NULL OR l."backendActionId" = p_backend_action_id)
    AND (p_trigger_ui_id IS NULL OR l."triggerUiId" = p_trigger_ui_id)
    AND (p_run_id IS NULL OR l."runId" = p_run_id)
    AND (p_app_code IS NULL OR l."appCode" = p_app_code)
  ORDER BY l."startedAt" DESC NULLS LAST, l.id DESC
  LIMIT greatest(1, least(coalesce(p_limite, 50), 200));
$$;

CREATE OR REPLACE FUNCTION "FUNC_EP_IAM_logs_stats"(profil text)
RETURNS TABLE (
  "backendActionId" text,
  total integer,
  ok integer,
  erreurs integer,
  "moyenneMs" numeric,
  "p95Ms" numeric,
  "derniereExecution" timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    l."backendActionId",
    count(*)::integer AS total,
    count(*) FILTER (WHERE l.status = 'ok')::integer AS ok,
    count(*) FILTER (WHERE l.status <> 'ok')::integer AS erreurs,
    round(avg(coalesce(l."durationMs", 0))::numeric, 2) AS "moyenneMs",
    round((percentile_cont(0.95) WITHIN GROUP (ORDER BY coalesce(l."durationMs", 0)))::numeric, 2) AS "p95Ms",
    max(l."startedAt") AS "derniereExecution"
  FROM "Operations"."EP_IAM_action_logs" l
  WHERE l.user_id = profil
  GROUP BY l."backendActionId"
  ORDER BY count(*) DESC, l."backendActionId" ASC;
$$;
