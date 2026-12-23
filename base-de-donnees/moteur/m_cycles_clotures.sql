-- MOTEUR M7 — Cycles, Clôtures, Décisions de report et Étage 2 `M_EXT_2_points`.
-- 100 % agnostique des domaines consommateurs (`CL_bpm_compositions`, budgets, projets, patrimoine) :
-- opère uniquement sur `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions` et le bus `M_EXT_0_points`.

-- `partage` choisit les liaisons d'une personne (par défaut) ou celles d'un budget tenu à plusieurs : un compte peut avoir les
-- deux, et l'une ne se mêle jamais à l'autre.
-- Périodes d'un cycle actif jusqu'au jour donné (de la date de début à la période courante).
CREATE OR REPLACE FUNCTION "M_FUNC_cycle_periodes"(profil text, jour date, partage boolean DEFAULT false)
RETURNS TABLE ("cycleLinkId" text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               "idCycle" text, "opened" boolean, "current" boolean)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 24 AS $$
  SELECT l.id, "M_FUNC_periode_cle"(p.rang), "M_FUNC_periode_debut"(p.rang, l."anchorDay"),
         "M_FUNC_periode_fin"(p.rang, l."anchorDay"), p.rang - b.premier + 1,
         coalesce(c."idCycle", "M_FUNC_id_cycle"(p.rang, b.premier)), c.id IS NOT NULL, p.rang = b.courant
  FROM "M_cycle_links" l
  CROSS JOIN LATERAL (SELECT "M_FUNC_periode_rang"(l."startDate", l."anchorDay") AS premier,
                             greatest("M_FUNC_periode_rang"(l."startDate", l."anchorDay"),
                                      "M_FUNC_periode_rang"(jour, l."anchorDay")) AS courant) b
  CROSS JOIN LATERAL generate_series(b.premier, b.courant) AS p(rang)
  LEFT JOIN "M_cycles" c
    ON c.user_id = l.user_id AND c."cycleLinkId" = l.id AND c."periodKey" = "M_FUNC_periode_cle"(p.rang)
  WHERE l.user_id = profil AND l.state = 'active' AND (l.shared IS TRUE) = partage $$;

-- Cadre générique des liaisons de cycle actives (bornes, phase running|to_close, rang de clôture, retards, fenêtre ouverte).
CREATE OR REPLACE FUNCTION "M_FUNC_cycle_cadre"(profil text, jour date, partage boolean DEFAULT false)
RETURNS TABLE ("cycleLinkId" text, "budgetId" text, ancrage integer, premier integer, courant integer,
               ouvert integer, phase text, "clotureRang" integer, retard integer, "aCloturer" integer,
               "ouvertDepuis" date, "ouvertJusqua" date)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 2 AS $$
  WITH base AS (
    SELECT l.id AS lien, l."budgetId", l."anchorDay" AS ancrage,
           "M_FUNC_periode_rang"(l."startDate", l."anchorDay") AS premier,
           greatest("M_FUNC_periode_rang"(l."startDate", l."anchorDay"), "M_FUNC_periode_rang"(jour, l."anchorDay")) AS courant
    FROM "M_cycle_links" l
    WHERE l.user_id = profil AND l.state = 'active' AND (l.shared IS TRUE) = partage
  ),
  cl AS (
    SELECT b.*,
           coalesce((SELECT max("M_FUNC_cle_rang"(k."periodKey")) + 1
                     FROM "M_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien),
                    b.premier) AS ouvert,
           coalesce((SELECT max("M_FUNC_cle_rang"(k."periodKey")) + 1
                     FROM "M_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien
                       AND "M_FUNC_cle_rang"(k."periodKey") BETWEEN b.premier AND b.courant),
                    b.premier) AS ouvert_cycle
    FROM base b
  )
  SELECT cl.lien, cl."budgetId", cl.ancrage, cl.premier, cl.courant, cl.ouvert,
         CASE WHEN "M_FUNC_periode_fin"(cl.ouvert, cl.ancrage) < jour THEN 'to_close' ELSE 'running' END,
         CASE WHEN "M_FUNC_periode_fin"(cl.ouvert, cl.ancrage) < jour THEN cl.ouvert ELSE cl.courant END,
         greatest(0, cl.courant - cl.ouvert),
         greatest(0, cl.courant - cl.ouvert_cycle),
         least(coalesce(CASE WHEN cl.ouvert_cycle <= cl.courant
                             THEN "M_FUNC_periode_debut"(cl.ouvert_cycle, cl.ancrage) END, jour), jour),
         jour + 7
  FROM cl $$;

-- Décisions actives de report de clôture valides sur la fenêtre de report réglée (`seuil.report.cycles`).
CREATE OR REPLACE FUNCTION "M_FUNC_cloture_reports"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, "pointId" text, "deferTo" text)
LANGUAGE sql STABLE AS $$
  WITH c AS (
    SELECT x."cycleLinkId" AS lien, x.phase, "M_FUNC_periode_cle"(x."clotureRang") AS cle,
           greatest(x."clotureRang" + 1, x.courant) AS report_debut,
           coalesce("M_FUNC_reglage_entier"('seuil.report.cycles'), 24) AS report_nb
    FROM "M_FUNC_cycle_cadre"(profil, jour) x
  )
  SELECT c.lien, d."pointId", d."targetPeriodKey"
  FROM c
  JOIN "M_closing_decisions" d
    ON (d.user_id, d."cycleLinkId", d."periodKey") = (profil, c.lien, c.cle)
   AND d.state = 'active'
  WHERE c.phase = 'to_close'
    AND d."targetPeriodKey" IN (
      SELECT "M_FUNC_periode_cle"(g.rang)
      FROM generate_series(c.report_debut, c.report_debut + c.report_nb - 1) AS g(rang)
    ) $$;

-- Étage 2 DAG (`M_EXT_2_points`, DAG 2 > 0) : checklist générique des points de clôture issus de `M_EXT_0_points`,
-- résolus sur la période de clôture active (points horodatés, datés ou glissants de décision) et croisés avec
-- les décisions actives de report (`M_FUNC_cloture_reports`).
CREATE OR REPLACE FUNCTION "M_EXT_2_points"(profil text, jour date)
RETURNS TABLE (
  "cycleLinkId" text,
  "periodKey" text,
  "pointId" text,
  sorte text,
  groupe text,
  statut text,
  etat text,
  "deferTo" text,
  montant bigint,
  "datePrevue" date,
  "decisionId" text,
  herite boolean,
  payload jsonb
) LANGUAGE sql STABLE AS $$
  WITH c AS (
    SELECT x."cycleLinkId" AS lien,
           "M_FUNC_periode_cle"(x."clotureRang") AS cle,
           "M_FUNC_periode_debut"(x."clotureRang", x.ancrage) AS debut,
           "M_FUNC_periode_fin"(x."clotureRang", x.ancrage) AS fin
    FROM "M_FUNC_cycle_cadre"(profil, jour) x
  ),
  cible AS (
    SELECT t."cycleLinkId" AS lien, t."pointId", t."deferTo" AS cible_cle
    FROM "M_FUNC_cloture_reports"(profil, jour) t
  )
  SELECT pt.lien_id, c.cle, pt.point_id, pt.sorte, pt.groupe, pt.statut,
         CASE WHEN pt.statut NOT IN ('awaiting', 'pending', 'open') THEN 'closed'
              WHEN t.cible_cle IS NOT NULL THEN 'deferred'
              ELSE 'open' END,
         CASE WHEN pt.statut IN ('awaiting', 'pending', 'open') THEN t.cible_cle END,
         pt.montant, pt.date_prevue, pt.decision_id,
         CASE WHEN pt.sorte = 'decision' THEN (pt.date_prevue < c.debut)
              ELSE coalesce((pt.payload ->> 'herite')::boolean, false) END,
         pt.payload
  FROM "M_EXT_0_points" pt
  JOIN c ON c.lien = pt.lien_id
  LEFT JOIN cible t ON (t.lien, t."pointId") = (pt.lien_id, pt.point_id)
  WHERE pt.user_id = profil
    AND (
      pt.periode_cle = c.cle
      OR (pt.periode_cle IS NULL AND pt.sorte = 'decision'
          AND pt.date_prevue IS NOT NULL AND pt.date_prevue <= c.fin
          AND (pt.statut IN ('awaiting', 'pending', 'open')
               OR "M_FUNC_dans_periode"((pt.payload ->> 'decidedAt')::date, c.debut, c.fin)))
      OR (pt.periode_cle IS NULL AND pt.sorte <> 'decision'
          AND "M_FUNC_dans_periode"(pt.date_prevue, c.debut, c.fin))
    ) $$;
