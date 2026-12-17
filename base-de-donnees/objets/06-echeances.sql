-- Échéances : les dates à venir calculées par la base. Une récurrence (loyer, salaire…) produit des occurrences
-- attendues ; une occurrence devient un mouvement au moment de son règlement. Les écrans les lisent par la lecture
-- `echeances` ; budget/recurrence.mjs (occurrenceDates) garde les mêmes règles pour une période demandée hors de la
-- fenêtre (test de concordance, date par date).

-- Nombre de mois du calendrier entre deux jours (janvier → mars = 2), sans tenir compte du jour dans le mois.
CREATE OR REPLACE FUNCTION outils."FUNC_mois_ecoules"(depuis date, jusqua date) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ((extract(year FROM jusqua) - extract(year FROM depuis)) * 12
        + extract(month FROM jusqua) - extract(month FROM depuis))::integer $$;

-- Fenêtre des échéances préparées par la base pour un jour de lecture : trois ans avant, trois ans après. Un écran
-- qui demande une période hors de cette fenêtre les calcule lui-même (occurrenceDates, même résultat).
CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_debut"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour - interval '3 years')::date $$;
CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_fin"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour + interval '3 years')::date $$;

-- Occurrences d'une récurrence comprises dans la fenêtre [debut, jusqua] et avant sa fin éventuelle.
-- Hebdomadaire : tous les 7 jours depuis la première date. Mensuelle (et toute autre cadence) et annuelle : le même
-- jour du mois que la première date, ramené au dernier jour du mois quand il n'existe pas (31 → 30, 29 février →
-- 28 février) ; chaque occurrence part de la première date, le jour n'est donc jamais perdu d'un mois à l'autre.
-- Seuls les rangs utiles sont produits : la fenêtre est atteinte directement, sans énumérer depuis la première date.
CREATE OR REPLACE FUNCTION "FUNC_MB_occurrences"(premiere date, cadence text, fin date, debut date, jusqua date)
RETURNS SETOF date LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT x.jour
  FROM (SELECT CASE WHEN cadence = 'yearly' THEN 12 ELSE 1 END AS pas, least(fin, jusqua) AS borne) p
  CROSS JOIN LATERAL generate_series(
    CASE WHEN cadence = 'weekly' THEN greatest(0, (debut - premiere) / 7 - 1)
         ELSE greatest(0, floor(outils."FUNC_mois_ecoules"(premiere, debut)::numeric / p.pas)::integer - 1) END,
    CASE WHEN cadence = 'weekly' THEN (p.borne - premiere) / 7
         ELSE floor(outils."FUNC_mois_ecoules"(premiere, p.borne)::numeric / p.pas)::integer END) AS rang(n)
  CROSS JOIN LATERAL (
    SELECT CASE WHEN cadence = 'weekly' THEN premiere + 7 * rang.n
                ELSE (premiere + make_interval(months => rang.n * p.pas))::date END AS jour) x
  WHERE outils."FUNC_dans_periode"(x.jour, debut, p.borne)
  ORDER BY x.jour $$;

-- Échéances d'un profil sur une fenêtre, par date prévue : les mouvements qui comptent prévus dans la fenêtre,
-- puis les occurrences des récurrences non annulées qui ne sont pas encore devenues un mouvement (quel que soit
-- son statut : une occurrence réglée ou annulée ne figure jamais deux fois). Une occurrence n'a de sens qu'avec
-- sa récurrence ; le mouvement qui la reprend est cherché dans le même profil, pour la même récurrence et la
-- même date prévue. « depassee » : date prévue passée au jour donné, sans règlement.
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
  WHERE o.user_id = profil AND "FUNC_MQ_mouvement_compte"(o.status) AND outils."FUNC_dans_periode"(o.date, debut, jusqua)
  UNION ALL
  SELECT r.id || '@' || to_char(d.jour,'YYYY-MM-DD'),'occurrence',NULL,r.id,d.jour,r."budgetId",r.direction,r.label,d.jour,
         r."amountCents",NULL,NULL,NULL,false,r."costCenterId",r."standardCostCenter",r."categoryId",r."taskId",
         "FUNC_MB_echeance_depassee"(d.jour,aujourdhui)
  FROM "MB_recurrences" r
  CROSS JOIN LATERAL "FUNC_MB_occurrences"(r."firstDate", r.cadence, r."endDate", debut, jusqua) AS d(jour)
  WHERE r.user_id = profil AND NOT "FUNC_MB_recurrence_annulee"(r."cancelledAt")
    AND NOT EXISTS (SELECT 1 FROM "MQ_operations" m
                    WHERE m.user_id = r.user_id AND m."recurrenceId" = r.id AND m."occurrenceDate" = d.jour) $$;
