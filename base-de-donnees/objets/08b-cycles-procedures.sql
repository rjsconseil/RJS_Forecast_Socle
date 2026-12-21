-- Procédures de la section Cycles (CL_) : séparées du cadre technique pur (08-procedures.sql) afin que le socle
-- technique `outils.*` puisse s'installer de manière autonome sans dépendre des tables de la section Cycles.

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
  '08b-cycles-procedures.sql');

CALL outils."PROC_declarer_procedure"(
  'PROC_CL_periodes', 'CL', 'periodes', 10, ARRAY['periodes'], '08b-cycles-procedures.sql',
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
