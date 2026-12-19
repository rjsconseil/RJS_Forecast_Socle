-- Projets financés par le budget de vie (section Mes projets, MP_) : ce que le site additionnait en JavaScript pour la
-- synthèse des projets de la vie et pour le financement cycle par cycle est calculé par la base.
--   PROC_MP_vie_synthese      une ligne par budget de vie : nombre de projets, enveloppes, réglé, dépassements, parts,
--                             disponible, reste, réglé de la période, facturable, demandes en attente.
--   PROC_MP_vie_financement   une ligne par projet et période (12 dernières périodes du cycle jusqu'à la courante) :
--                             dépenses validées imputées au cycle, et le total de chaque période.
-- Le site lit ces lignes par les lectures `vieSynthese` et `vieFinancement`.
-- Mécanisme commun des procédures : voir 08-procedures.sql et docs/PROCEDURES.md.

-- ===================================================================================================================
-- Fonctions de calcul (appelées par les procédures)
-- ===================================================================================================================

-- Synthèse des projets de la vie : pour chaque budget de vie (composition du profil), ses projets — les budgets de
-- projet rattachés (rôle standard) — avec leurs chiffres de financement ("FUNC_FN_enveloppes"). Les dépassements et
-- les demandes de part sont ceux de leurs enveloppes FN_. Le réglé de la période additionne celui de chaque projet sur la
-- période du cycle qui contient le jour ("FUNC_MB_sommes_periodes"), quand le cycle est actif. Les sommes passent par
-- les formules de Réglages (enveloppes, dépassements, parts, facturable, demandes en attente).
-- Un budget de vie sans projet garde sa ligne (jointures ouvertes) ; un cycle non actif n'a pas de période.
CREATE OR REPLACE FUNCTION "FUNC_MP_vie_synthese"(profil text, jour date)
RETURNS TABLE (id text, "projectCount" integer, "fundedCount" integer, "deficitCount" integer, "allocatedCents" bigint,
               "paidCents" bigint, "approvedOverrunCents" bigint, "billedOverrunCents" bigint, "overrunCents" bigint,
               "sharesCents" bigint, "availableCents" bigint, "remainingCents" bigint, "periodPaidCents" bigint,
               "billableCents" bigint, "lifeSharesCents" bigint, "lifeApprovedOverrunCents" bigint,
               "lifeBilledOverrunCents" bigint, "lifePendingRequestsCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  depassement constant text[] := ARRAY['montant', 'estAccorde', 'estFacture'];
  depassement_sql constant text[] := ARRAY['o."amountCents"', '(o.status = ''approved'')::integer', '(o.status = ''billed'')::integer'];
  demande_sql constant text[] := ARRAY['d."amountCents"', '(d.status = ''approved'')::integer', '(d.status = ''billed'')::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH v AS (
      SELECT DISTINCT m."budgetId" AS vie, l.id AS lien, l.state = 'active' AS actif
      FROM "CL_bpm_compositions" m
      LEFT JOIN "CL_cycle_links" l ON l.user_id = $1 AND l."bpmCompositionId" = m.id
      WHERE m.user_id = $1
    ),
    -- Période du cycle qui contient le jour (cycle actif seulement).
    p AS (
      SELECT v.vie, x."periodStart", x."periodEnd"
      FROM v JOIN "FUNC_CL_periodes"($1, $2) x ON x."cycleLinkId" = v.lien AND x."current"
      WHERE v.actif
    ),
    f AS (
      SELECT v.vie, b.id, p."envelopeId", f.regime, f.deficit, f."allocationCents", f."paidCents", f."approvedOverrunCents",
             f."billedOverrunCents", f."sharesCents", f."availableCents", f."remainingCents"
      FROM v
      JOIN "MB_budgets" b ON b.user_id = $1 AND b.role = 'standard' AND b."parentBudgetId" = v.vie
      JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
      JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = p."envelopeId"
    ),
    s AS (SELECT x."budgetId", x."periodStart", x."projectPaidCents" FROM "FUNC_MB_sommes_periodes"($1, $2) x),
    pf AS (
      SELECT f.vie, coalesce(sum(s."projectPaidCents"), 0)::bigint AS cents
      FROM f JOIN p ON p.vie = f.vie
      LEFT JOIN s ON s."budgetId" = f.id AND s."periodStart" = p."periodStart"
      GROUP BY f.vie
    ),
    t AS (
      SELECT f.vie, count(*)::integer AS projets, count(*) FILTER (WHERE f.regime)::integer AS finances,
             count(*) FILTER (WHERE f.deficit)::integer AS deficits,
             outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint AS enveloppes,
             coalesce(sum(f."paidCents") FILTER (WHERE f.regime), 0)::bigint AS regle,
             outils."FUNC_arrondi"(coalesce(sum(%3$s), 0), %4$s)::bigint AS accordes,
             outils."FUNC_arrondi"(coalesce(sum(%5$s), 0), %6$s)::bigint AS factures,
             outils."FUNC_arrondi"(coalesce(sum(%7$s), 0), %8$s)::bigint AS parts,
             coalesce(sum(f."availableCents"), 0)::bigint AS disponible,
             coalesce(sum(f."remainingCents"), 0)::bigint AS reste,
             outils."FUNC_arrondi"(coalesce(sum(%9$s) FILTER (WHERE f.regime), 0), %10$s)::bigint AS parts_vie
      FROM f GROUP BY f.vie
    ),
    -- Dépassements des projets du budget de vie : accordés, facturés, et à facturer au jour (date atteinte ou absente).
    o AS (
      SELECT f.vie,
             outils."FUNC_arrondi"(coalesce(sum(%11$s), 0), %12$s)::bigint AS accordes,
             outils."FUNC_arrondi"(coalesce(sum(%13$s), 0), %14$s)::bigint AS factures,
             outils."FUNC_arrondi"(coalesce(sum(%15$s) FILTER (WHERE o.status = 'approved'
                                   AND (o."billingDate" IS NULL OR o."billingDate" <= $2)), 0), %16$s)::bigint AS facturable
      FROM f JOIN "FN_envelope_overruns" o ON o.user_id = $1 AND o."envelopeId" = f."envelopeId"
      GROUP BY f.vie
    ),
    -- Demandes de part en attente du budget de vie.
    d AS (
      SELECT f.vie, outils."FUNC_arrondi"(coalesce(sum(%17$s), 0), %18$s)::bigint AS attente
      FROM f JOIN "FN_envelope_requests" d ON d.user_id = $1 AND d."envelopeId" = f."envelopeId" AND d.status = 'awaiting-life'
      GROUP BY f.vie
    )
    SELECT v.vie, coalesce(t.projets, 0), coalesce(t.finances, 0), coalesce(t.deficits, 0), coalesce(t.enveloppes, 0),
           coalesce(t.regle, 0), coalesce(t.accordes, 0), coalesce(t.factures, 0),
           (%19$s)::bigint,
           coalesce(t.parts, 0), coalesce(t.disponible, 0), coalesce(t.reste, 0),
           CASE WHEN p.vie IS NOT NULL THEN coalesce(pf.cents, 0) END,
           coalesce(o.facturable, 0), coalesce(t.parts_vie, 0), coalesce(o.accordes, 0), coalesce(o.factures, 0),
           coalesce(d.attente, 0)
    FROM (SELECT DISTINCT v.vie FROM v) v
    LEFT JOIN t ON t.vie = v.vie
    LEFT JOIN p ON p.vie = v.vie
    LEFT JOIN pf ON pf.vie = v.vie
    LEFT JOIN o ON o.vie = v.vie
    LEFT JOIN d ON d.vie = v.vie
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('financement.sommeDesEnveloppes', ARRAY['montant'], ARRAY['coalesce(f."allocationCents", 0)']),
    coalesce(outils."FUNC_formule_decimales"('financement.sommeDesEnveloppes')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.depassementsDesProjets', ARRAY['montant'], ARRAY['f."approvedOverrunCents"']),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsDesProjets')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.depassementsFacturesDesProjets', ARRAY['montant'], ARRAY['f."billedOverrunCents"']),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsFacturesDesProjets')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.partsDesProjets', ARRAY['montant'], ARRAY['f."sharesCents"']),
    coalesce(outils."FUNC_formule_decimales"('financement.partsDesProjets')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.parts', ARRAY['montant'], ARRAY['f."allocationCents"']),
    coalesce(outils."FUNC_formule_decimales"('financement.parts')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.depassementsAccordes', depassement, depassement_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsAccordes')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.depassementsFactures', depassement, depassement_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsFactures')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.facturable', depassement, depassement_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.facturable')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.demandesEnAttente', depassement, demande_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.demandesEnAttente')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('financement.depassementsDuFinancement', ARRAY['accordes', 'factures'],
                                   ARRAY['coalesce(t.accordes, 0)', 'coalesce(t.factures, 0)']))
  USING profil, jour;
END $$;

-- Financement des projets cycle par cycle : pour chaque projet du budget de vie et chacune des 12 dernières périodes du
-- cycle jusqu'à la courante ("FUNC_CL_vie_cadre"), les dépenses validées du projet imputées au cycle dont la date
-- d'imputation tombe dans la période ("VIEW_MP_imputations", coût signé), puis le total de chaque période. Un projet
-- sans dépense dans une période garde sa ligne à zéro (jointure ouverte).
CREATE OR REPLACE FUNCTION "FUNC_MP_vie_financement"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "periodKey" text, cents bigint)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x.vie, x."periodKey", x."periodStart", x."periodEnd", x.rank FROM "FUNC_CL_vie_cadre"(profil, jour) x),
  p AS (SELECT c.vie, c."periodKey", c."periodStart", c."periodEnd" FROM c
        WHERE c.rank > (SELECT max(q.rank) FROM c q WHERE q.vie = c.vie) - 12),
  b AS (SELECT p.vie, p."periodKey", p."periodStart", p."periodEnd", x.id
        FROM p JOIN "MB_budgets" x ON x.user_id = profil AND x.role = 'standard' AND x."parentBudgetId" = p.vie),
  r AS (
    SELECT b.id, b."periodKey", coalesce(sum(i."projectMoveCents"), 0)::bigint AS cents
    FROM b
    LEFT JOIN "VIEW_MP_imputations" i ON i.user_id = profil AND i."budgetId" = b.id AND i."effectiveFundingSource" = 'cycle'
     AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", b."periodStart", b."periodEnd")
    GROUP BY b.id, b."periodKey"
  )
  SELECT r.id || '|' || r."periodKey", r.id, r."periodKey", r.cents FROM r
  UNION ALL
  SELECT 'total|' || p."periodKey", NULL, p."periodKey",
         coalesce((SELECT sum(r.cents) FROM r WHERE r."periodKey" = p."periodKey"), 0)::bigint
  FROM p
  ORDER BY 1 $$;


-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes des projets financés : celles du financement des projets et des sommes du budget (budgets,
-- mouvements, récurrences, tâches, dépassements, demandes, liaisons, cycles, clôtures), les compositions, les
-- imputations des mouvements de projet, puis les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_MP_vie_entrees_communes"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'financement:' || e.sorte AS sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e
    UNION ALL
    SELECT 'sommes:' || e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_entrees"(profil) e
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'imputation', i.id, row(i."budgetId", i."effectiveFundingSource", i."effectiveAccountingDate",
                                   i."projectMoveCents")::text
    FROM "VIEW_MP_imputations" i WHERE i.user_id = profil
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['financement.sommeDesEnveloppes', 'financement.depassementsDesProjets', 'financement.depassementsFacturesDesProjets',
                      'financement.partsDesProjets', 'financement.parts', 'financement.depassementsAccordes', 'financement.depassementsFactures',
                      'financement.facturable', 'financement.demandesEnAttente', 'financement.depassementsDuFinancement']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_MP_vie_synthese_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MP_vie_financement_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_entrees_communes"(profil) e $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "MP_ent_vie_synthese" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_res_vie_synthese" (
  user_id text NOT NULL, id text NOT NULL, "projectCount" integer, "fundedCount" integer, "deficitCount" integer, "allocatedCents" bigint, "paidCents" bigint, "approvedOverrunCents" bigint, "billedOverrunCents" bigint, "overrunCents" bigint, "sharesCents" bigint, "availableCents" bigint, "remainingCents" bigint, "periodPaidCents" bigint, "billableCents" bigint, "lifeSharesCents" bigint, "lifeApprovedOverrunCents" bigint, "lifeBilledOverrunCents" bigint, "lifePendingRequestsCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MP_ent_vie_financement" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_res_vie_financement" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "periodKey" text, cents bigint,
  PRIMARY KEY (user_id, id));

-- Synthèse des projets de la vie de chaque budget de vie, au jour donné (calcul : "FUNC_MP_vie_synthese").
CREATE OR REPLACE PROCEDURE "PROC_MP_vie_synthese"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_vie_synthese';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (réutilise `financement` + `sommes` + delta commun `vie_projets` mémoïsés).
  empreinte := outils."FUNC_empreinte"(params,
    outils."FUNC_entrees_famille"('financement_fn', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('sommes', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('vie_projets', profil,
      $e$SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x.sorte, x.id), '')) FROM (
        SELECT 'composition' AS sorte, m.id, row(m."budgetId")::text AS valeurs FROM "CL_bpm_compositions" m WHERE m.user_id = $1
        UNION ALL
        SELECT 'imputation', i.id, row(i."budgetId", i."effectiveFundingSource", i."effectiveAccountingDate", i."projectMoveCents")::text
        FROM "VIEW_MP_imputations" i WHERE i.user_id = $1
        UNION ALL
        SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
        FROM unnest(ARRAY['financement.sommeDesEnveloppes', 'financement.depassementsDesProjets', 'financement.depassementsFacturesDesProjets',
                          'financement.partsDesProjets', 'financement.parts', 'financement.depassementsAccordes', 'financement.depassementsFactures',
                          'financement.facturable', 'financement.demandesEnAttente', 'financement.depassementsDuFinancement']) AS f(cle)
      ) x$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_vie_synthese" WHERE user_id = profil;
      INSERT INTO "MP_ent_vie_synthese" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_synthese_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_synthese_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."projectCount", r."fundedCount", r."deficitCount", r."allocatedCents", r."paidCents",
        r."approvedOverrunCents", r."billedOverrunCents", r."overrunCents", r."sharesCents",
        r."availableCents", r."remainingCents", r."periodPaidCents", r."billableCents", r."lifeSharesCents",
        r."lifeApprovedOverrunCents", r."lifeBilledOverrunCents", r."lifePendingRequestsCents"
        FROM "MP_res_vie_synthese" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."projectCount", f."fundedCount", f."deficitCount", f."allocatedCents", f."paidCents",
        f."approvedOverrunCents", f."billedOverrunCents", f."overrunCents", f."sharesCents",
        f."availableCents", f."remainingCents", f."periodPaidCents", f."billableCents", f."lifeSharesCents",
        f."lifeApprovedOverrunCents", f."lifeBilledOverrunCents", f."lifePendingRequestsCents"
        FROM "FUNC_MP_vie_synthese"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_vie_synthese" WHERE user_id = profil;
    INSERT INTO "MP_ent_vie_synthese" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_synthese_entrees"(profil) e;
    DELETE FROM "MP_res_vie_synthese" WHERE user_id = profil;
    INSERT INTO "MP_res_vie_synthese" (user_id, id, "projectCount", "fundedCount", "deficitCount", "allocatedCents", "paidCents", "approvedOverrunCents",
      "billedOverrunCents", "overrunCents", "sharesCents", "availableCents", "remainingCents",
      "periodPaidCents", "billableCents", "lifeSharesCents", "lifeApprovedOverrunCents",
      "lifeBilledOverrunCents", "lifePendingRequestsCents")
    SELECT profil, f.id, f."projectCount", f."fundedCount", f."deficitCount", f."allocatedCents", f."paidCents",
      f."approvedOverrunCents", f."billedOverrunCents", f."overrunCents", f."sharesCents", f."availableCents",
      f."remainingCents", f."periodPaidCents", f."billableCents", f."lifeSharesCents",
      f."lifeApprovedOverrunCents", f."lifeBilledOverrunCents", f."lifePendingRequestsCents"
    FROM "FUNC_MP_vie_synthese"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."projectCount", r."fundedCount", r."deficitCount", r."allocatedCents", r."paidCents",
    r."approvedOverrunCents", r."billedOverrunCents", r."overrunCents", r."sharesCents", r."availableCents",
    r."remainingCents", r."periodPaidCents", r."billableCents", r."lifeSharesCents",
    r."lifeApprovedOverrunCents", r."lifeBilledOverrunCents", r."lifePendingRequestsCents"
    FROM "MP_res_vie_synthese" r WHERE r.user_id = profil;
END $$;

-- Financement des projets de la vie par période du cycle (calcul : "FUNC_MP_vie_financement").
CREATE OR REPLACE PROCEDURE "PROC_MP_vie_financement"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_vie_financement';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (réutilise `financement` + `sommes` + delta commun `vie_projets` mémoïsés).
  empreinte := outils."FUNC_empreinte"(params,
    outils."FUNC_entrees_famille"('financement_fn', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('sommes', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('vie_projets', profil,
      $e$SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x.sorte, x.id), '')) FROM (
        SELECT 'composition' AS sorte, m.id, row(m."budgetId")::text AS valeurs FROM "CL_bpm_compositions" m WHERE m.user_id = $1
        UNION ALL
        SELECT 'imputation', i.id, row(i."budgetId", i."effectiveFundingSource", i."effectiveAccountingDate", i."projectMoveCents")::text
        FROM "VIEW_MP_imputations" i WHERE i.user_id = $1
        UNION ALL
        SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
        FROM unnest(ARRAY['financement.sommeDesEnveloppes', 'financement.depassementsDesProjets', 'financement.depassementsFacturesDesProjets',
                          'financement.partsDesProjets', 'financement.parts', 'financement.depassementsAccordes', 'financement.depassementsFactures',
                          'financement.facturable', 'financement.demandesEnAttente', 'financement.depassementsDuFinancement']) AS f(cle)
      ) x$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_vie_financement" WHERE user_id = profil;
      INSERT INTO "MP_ent_vie_financement" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_financement_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_financement_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."periodKey", r.cents
        FROM "MP_res_vie_financement" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."periodKey", f.cents
        FROM "FUNC_MP_vie_financement"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_vie_financement" WHERE user_id = profil;
    INSERT INTO "MP_ent_vie_financement" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_vie_financement_entrees"(profil) e;
    DELETE FROM "MP_res_vie_financement" WHERE user_id = profil;
    INSERT INTO "MP_res_vie_financement" (user_id, id, "budgetId", "periodKey", cents)
    SELECT profil, f.id, f."budgetId", f."periodKey", f.cents
    FROM "FUNC_MP_vie_financement"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."periodKey", r.cents
    FROM "MP_res_vie_financement" r WHERE r.user_id = profil;
END $$;
