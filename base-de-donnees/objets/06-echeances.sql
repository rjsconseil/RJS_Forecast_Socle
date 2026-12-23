-- Échéances : délègue les fenêtres et occurrences au moteur M6 (base-de-donnees/moteur/m_temps.sql).

CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_debut"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_fenetre_debut"(jour) $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_fenetre_fin"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_fenetre_fin"(jour) $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_occurrences"(premiere date, cadence text, fin date, debut date, jusqua date)
RETURNS SETOF date LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT "M_FUNC_occurrences"(premiere, cadence, fin, debut, jusqua) $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_echeances"(profil text, debut date, jusqua date, aujourdhui date)
RETURNS TABLE (id text, kind text, "operationId" text, "recurrenceId" text, "occurrenceDate" date, "budgetId" text,
               direction text, label text, "plannedDate" date, "plannedCents" bigint, "realizedDate" date,
               "realizedCents" bigint, "accountingDate" date, settled boolean, "costCenterId" text,
               "standardCostCenter" text, "categoryId" text, "taskId" text, "depassee" boolean)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT f.id, CASE WHEN f.sorte = 'mouvement' THEN 'operation'::text ELSE 'occurrence'::text END,
         f.mouvement_id, f.serie_id, f.occurrence_date, f.conteneur_id, f.sens, f.libelle,
         f.date_prevue, f.montant_prevu, f.date_effective, f.montant_effectif, f.date_imputation,
         f.regle,
         coalesce(o."costCenterId", r."costCenterId"),
         coalesce(o."standardCostCenter", r."standardCostCenter"),
         coalesce(o."categoryId", r."categoryId"),
         f.element_id, f.depassee
  FROM "M_EXT_1_flux"(profil, debut, jusqua, aujourdhui) f
  LEFT JOIN "MQ_operations" o ON f.sorte = 'mouvement' AND o.user_id = profil AND o.id = f.mouvement_id
  LEFT JOIN "MB_recurrences" r ON f.sorte = 'occurrence' AND r.user_id = profil AND r.id = f.serie_id $$;

-- Échéances attendues : les occurrences des récurrences pas encore devenues un mouvement, autour du jour lu.
CREATE OR REPLACE FUNCTION "FUNC_MB_echeances_attendues"(profil text, jour date)
RETURNS TABLE (id text, "recurrenceId" text, "budgetId" text, "occurrenceDate" date)
LANGUAGE sql STABLE AS $$
  SELECT e.id, e."recurrenceId", e."budgetId", e."occurrenceDate"
  FROM "FUNC_MB_echeances"(profil, "FUNC_MB_fenetre_debut"(jour), "FUNC_MB_fenetre_fin"(jour), jour) e
  WHERE e.kind = 'occurrence'
  ORDER BY e."recurrenceId", e."occurrenceDate" $$;

CALL "M_PROC_declarer_procedure"('MB', 'echeances_attendues', 90, '06-echeances.sql', p_lecture => 'echeances',
  p_enregistrer => false);
