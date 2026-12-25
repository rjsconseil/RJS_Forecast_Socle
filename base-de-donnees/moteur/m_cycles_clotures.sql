-- MOTEUR M7 — Clôtures : décisions de report et Étage 2 `M_EXT_2_points`, au-dessus du cadre des cycles (`m_cycles.sql`).
-- 100 % agnostique des domaines consommateurs (`CL_bpm_compositions`, budgets, projets, patrimoine) :
-- opère uniquement sur `M_closing_decisions`, `M_FUNC_cycle_cadre` et le bus `M_EXT_0_points`.

-- Décisions actives de report de clôture valides sur la fenêtre de report réglée (`seuil.report.cycles`).
CREATE OR REPLACE FUNCTION "M_FUNC_cloture_reports"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, "pointId" text, "deferTo" text)
LANGUAGE sql STABLE AS $$
  WITH c AS (
    SELECT x."cycleLinkId" AS lien, x.phase, x.ancrage, x.frequence,
           "M_FUNC_periode_cle"(x."clotureRang", x.ancrage, x.frequence) AS cle,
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
      SELECT "M_FUNC_periode_cle"(g.rang, c.ancrage, c.frequence)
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
           "M_FUNC_periode_cle"(x."clotureRang", x.ancrage, x.frequence) AS cle,
           "M_FUNC_periode_debut"(x."clotureRang", x.ancrage, x.frequence) AS debut,
           "M_FUNC_periode_fin"(x."clotureRang", x.ancrage, x.frequence) AS fin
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
