-- Procédures de calcul. Tout traitement de calcul en base est une procédure nommée par sa sorte puis sa section
-- (PROC_MQ_, PROC_MP_, PROC_MB_, PROC_PT_, PROC_CL_…), appelée toujours de la même façon :
--   CALL "PROC_<SEC>_<traitement>"(profil text, jour date, mode text, input_… typés, resultat, issue, empreinte)
-- Ses fonctions d'appoint s'appellent FUNC_<SEC>_…, celles de la boîte à outils outils."FUNC_…" / outils."PROC_…".
-- Partie 1, récupération des données d'entrée : les entrées lues dans les tables (fonction « …_entrees ») et les
--   paramètres, dont les entrées calculées ailleurs (préfixe input_), donnent une empreinte.
-- Partie 2, traitement, selon le mode :
--   'entrees'     : rend seulement les entrées (et les enregistre si la transaction peut écrire) ;
--   'total'       : si l'empreinte est celle du résultat enregistré, rend la table de résultats ; sinon calcule et
--                   rend la sortie directement (le site lance ensuite 'enregistrer' en arrière-plan) ;
--   'enregistrer' : enregistre les entrées et le résultat avec leur empreinte, puis rend la table de résultats.
-- La version du code SQL entre dans l'empreinte : une procédure corrigée ne sert jamais un ancien résultat.
-- Les petites conversions de présentation restent dans les SELECT.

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

-- Périodes des cycles d'un profil jusqu'au jour donné (calcul : "FUNC_CL_periodes", 07-cycles.sql).
CREATE OR REPLACE PROCEDURE "PROC_CL_periodes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_periodes';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée.
  empreinte := outils."FUNC_empreinte"(params, (SELECT string_agg(e::text, '|' ORDER BY e."cycleLinkId") FROM "FUNC_CL_periodes_entrees"(profil) e));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_periodes" WHERE user_id = profil;
      INSERT INTO "CL_ent_periodes" (user_id, "cycleLinkId", state, "startDate", "anchorDay", "periodesEnregistrees")
      SELECT profil, e."cycleLinkId", e.state, e."startDate", e."anchorDay", e."periodesEnregistrees" FROM "FUNC_CL_periodes_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e."cycleLinkId", e.state, e."startDate", e."anchorDay", e."periodesEnregistrees"
                      FROM "FUNC_CL_periodes_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."periodStart", r."periodEnd", r.rank, r."idCycle", r.opened, r."current"
                        FROM "CL_res_periodes" r WHERE r.user_id = profil ORDER BY r.id;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT p."cycleLinkId" || '@' || p."periodKey" AS id, p."cycleLinkId", p."periodKey", p."periodStart",
                               p."periodEnd", p.rank, p."idCycle", p.opened, p."current"
                        FROM "FUNC_CL_periodes"(profil, jour) p ORDER BY 1;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_periodes" WHERE user_id = profil;
    INSERT INTO "CL_ent_periodes" (user_id, "cycleLinkId", state, "startDate", "anchorDay", "periodesEnregistrees")
    SELECT profil, e."cycleLinkId", e.state, e."startDate", e."anchorDay", e."periodesEnregistrees" FROM "FUNC_CL_periodes_entrees"(profil) e;
    DELETE FROM "CL_res_periodes" WHERE user_id = profil;
    INSERT INTO "CL_res_periodes" (user_id, id, "cycleLinkId", "periodKey", "periodStart", "periodEnd", rank, "idCycle", opened, "current")
    SELECT profil, p."cycleLinkId" || '@' || p."periodKey", p."cycleLinkId", p."periodKey", p."periodStart", p."periodEnd",
           p.rank, p."idCycle", p.opened, p."current"
    FROM "FUNC_CL_periodes"(profil, jour) p;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."periodStart", r."periodEnd", r.rank, r."idCycle", r.opened, r."current"
                    FROM "CL_res_periodes" r WHERE r.user_id = profil ORDER BY r.id;
END $$;

-- Lot complet de la section Cycles : chaque procédure de la section, dans le mode demandé.
CREATE OR REPLACE PROCEDURE "PROC_CL_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE r refcursor; i text; e text;
BEGIN
  CALL "PROC_CL_periodes"(profil, jour, mode, r, i, e); CLOSE r;
  -- Bilans (12-bilans.sql).
  CALL "PROC_CL_bilans"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_bilans_projets"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_bilans_postes"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_bilans_totaux"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_bilans_registre"(profil, jour, mode, r, i, e); CLOSE r;
  -- Clôture du cycle (13-cloture.sql).
  CALL "PROC_CL_cloture_points"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_cloture"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_cloture_impacts"(profil, jour, mode, r, i, e); CLOSE r;
  -- Projet de vie (14-projet-de-vie.sql).
  CALL "PROC_CL_vie_cycle"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_vie_natures"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_vie_a_traiter"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_vie_resultats"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_CL_vie_projets"(profil, jour, mode, r, i, e); CLOSE r;
END $$;
