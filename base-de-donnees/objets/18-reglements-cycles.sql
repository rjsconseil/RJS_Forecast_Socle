-- Règlements des projets de la vie par cycle (page « Règlements par cycle » de Mes projets) : pour chaque projet,
-- chaque source de financement et chaque période du cycle, la somme des règlements validés imputés à la période.
-- Section MP (Mes projets). Voir docs/PROCEDURES.md.

-- Règlements par projet, source et période. Les imputations (mouvements validés des projets, date d'imputation et
-- source de financement en vigueur) sont reliées aux périodes du cycle du budget de vie qui porte le projet, d'où la
-- jointure interne : un règlement hors de toute période du cycle n'est pas lu. Une ligne par projet, source et
-- période où le projet a réglé quelque chose (les colonnes absentes valent 0).
CREATE OR REPLACE FUNCTION "FUNC_MP_reglements_cycles"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "fundingSource" text, "periodKey" text, "paidCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT i."budgetId" || '|' || i."effectiveFundingSource" || '|' || c."periodKey",
         i."budgetId", i."effectiveFundingSource", c."periodKey", sum(i."projectMoveCents")::bigint
  FROM "VIEW_MP_imputations" i
  JOIN "FUNC_CL_vie_cadre"(profil, jour) c ON c.vie = i."parentBudgetId"
   AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", c."periodStart", c."periodEnd")
  WHERE i.user_id = profil
  GROUP BY i."budgetId", i."effectiveFundingSource", c."periodKey"
  ORDER BY 1 $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées : les imputations des mouvements de projet (budget, budget de vie, source, date, coût), puis celles des
-- périodes du cycle (compositions, liaisons, cycles, clôtures).
CREATE OR REPLACE FUNCTION "FUNC_MP_reglements_cycles_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'imputation' AS sorte, i.id, row(i."budgetId", i."parentBudgetId", i."effectiveFundingSource",
                                          i."effectiveAccountingDate", i."projectMoveCents")::text AS valeurs
    FROM "VIEW_MP_imputations" i WHERE i.user_id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."bpmCompositionId", l."anchorDay", l."startDate", l.state)::text
    FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'cycle', c.id, row(c."cycleLinkId", c."periodKey", c."idCycle")::text FROM "CL_cycles" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey")::text FROM "CL_closures" k WHERE k.user_id = profil
  ) x
  ORDER BY x.sorte, x.id $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que la fonction de calcul).
CREATE TABLE IF NOT EXISTS "MP_ent_reglements_cycles" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_res_reglements_cycles" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "fundingSource" text, "periodKey" text, "paidCents" bigint,
  PRIMARY KEY (user_id, id));

-- Règlements des projets par source et par période du cycle (calcul : "FUNC_MP_reglements_cycles").
CREATE OR REPLACE PROCEDURE "PROC_MP_reglements_cycles"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_reglements_cycles';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée.
  empreinte := outils."FUNC_empreinte"(params, (SELECT string_agg(e::text, '|' ORDER BY e.sorte, e.id) FROM "FUNC_MP_reglements_cycles_entrees"(profil) e));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_reglements_cycles" WHERE user_id = profil;
      INSERT INTO "MP_ent_reglements_cycles" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_reglements_cycles_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_reglements_cycles_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."fundingSource", r."periodKey", r."paidCents"
        FROM "MP_res_reglements_cycles" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."fundingSource", f."periodKey", f."paidCents"
        FROM "FUNC_MP_reglements_cycles"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_reglements_cycles" WHERE user_id = profil;
    INSERT INTO "MP_ent_reglements_cycles" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_reglements_cycles_entrees"(profil) e;
    DELETE FROM "MP_res_reglements_cycles" WHERE user_id = profil;
    INSERT INTO "MP_res_reglements_cycles" (user_id, id, "budgetId", "fundingSource", "periodKey", "paidCents")
    SELECT profil, f.id, f."budgetId", f."fundingSource", f."periodKey", f."paidCents"
    FROM "FUNC_MP_reglements_cycles"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."fundingSource", r."periodKey", r."paidCents"
    FROM "MP_res_reglements_cycles" r WHERE r.user_id = profil;
END $$;

-- Lot complet de la section Projets (MP_) : chaque procédure de la section, dans le mode demandé.
CREATE OR REPLACE PROCEDURE "PROC_MP_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  fige_avant constant text := outils."FUNC_figer_entrees"();
BEGIN
  CALL "PROC_MP_vie_synthese"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_vie_financement"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_reglements_cycles"(profil, jour, mode, r, i, e); CLOSE r;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;
