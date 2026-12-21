-- Échéances : les dates à venir calculées par la base (M_FUNC_mois_ecoules / M_FUNC_dans_periode de m_noyau.sql).

CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_debut"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour - interval '3 years')::date $$;
CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_fin"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour + interval '3 years')::date $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_occurrences"(premiere date, cadence text, fin date, debut date, jusqua date)
RETURNS SETOF date LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT x.jour
  FROM (SELECT CASE WHEN cadence = 'yearly' THEN 12 ELSE 1 END AS pas, least(fin, jusqua) AS borne) p
  CROSS JOIN LATERAL generate_series(
    CASE WHEN cadence = 'weekly' THEN greatest(0, (debut - premiere) / 7 - 1)
         ELSE greatest(0, floor("M_FUNC_mois_ecoules"(premiere, debut)::numeric / p.pas)::integer - 1) END,
    CASE WHEN cadence = 'weekly' THEN (p.borne - premiere) / 7
         ELSE floor("M_FUNC_mois_ecoules"(premiere, p.borne)::numeric / p.pas)::integer END) AS rang(n)
  CROSS JOIN LATERAL (
    SELECT CASE WHEN cadence = 'weekly' THEN premiere + 7 * rang.n
                ELSE (premiere + make_interval(months => rang.n * p.pas))::date END AS jour) x
  WHERE "M_FUNC_dans_periode"(x.jour, debut, p.borne)
  ORDER BY x.jour $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_echeances"(profil text, debut date, jusqua date, aujourdhui date)
RETURNS TABLE (id text, kind text, "operationId" text, "recurrenceId" text, "occurrenceDate" date, "budgetId" text,
               direction text, label text, "plannedDate" date, "plannedCents" bigint, "realizedDate" date,
               "realizedCents" bigint, "accountingDate" date, settled boolean, "costCenterId" text,
               "standardCostCenter" text, "categoryId" text, "taskId" text, "depassee" boolean)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT o.id,'operation'::text,o.id,o."recurrenceId",o."occurrenceDate",o."budgetId",o.direction,o.label,o.date,
         o."amountCents",o."realizedDate",o."realizedAmountCents","FUNC_MQ_date_imputation"(o."accountingDate",o."realizedDate"),
         "FUNC_MQ_mouvement_regle"(o.status),o."costCenterId",o."standardCostCenter",o."categoryId",o."taskId",
         NOT "FUNC_MQ_mouvement_regle"(o.status) AND "FUNC_MB_echeance_depassee"(o.date,aujourdhui)
  FROM "MQ_operations" o
  WHERE o.user_id = profil AND "FUNC_MQ_mouvement_compte"(o.status) AND "M_FUNC_dans_periode"(o.date, debut, jusqua)
  UNION ALL
  SELECT r.id || '@' || to_char(d.jour,'YYYY-MM-DD'),'occurrence',NULL,r.id,d.jour,r."budgetId",r.direction,r.label,d.jour,
         r."amountCents",NULL,NULL,NULL,false,r."costCenterId",r."standardCostCenter",r."categoryId",r."taskId",
         "FUNC_MB_echeance_depassee"(d.jour,aujourdhui)
  FROM "MB_recurrences" r
  CROSS JOIN LATERAL "FUNC_MB_occurrences"(r."firstDate", r.cadence, r."endDate", debut, jusqua) AS d(jour)
  WHERE r.user_id = profil AND NOT "FUNC_MB_recurrence_annulee"(r."cancelledAt")
    AND NOT EXISTS (SELECT 1 FROM "MQ_operations" m
                    WHERE m.user_id = r.user_id AND m."recurrenceId" = r.id AND m."occurrenceDate" = d.jour) $$;
