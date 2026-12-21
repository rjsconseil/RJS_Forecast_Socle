-- Lectures nommées directes (SELECT) : exécutées pour un profil ($1 = user_id) et un jour ($2 = date).
-- Les 27 lectures de procédures sont auto-enregistrées dans M_lectures par "M_PROC_declarer_procedure".

-- lecture monthly
SELECT id,"budgetId","monthlyAverageCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='income') OVER w,0) AS "incomeCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='charge') OVER w,0) AS "chargeCents"
FROM "VIEW_MB_recurrences"
WHERE user_id=$1::text AND "FUNC_MB_recurrence_active"("cancelledAt","endDate",$2::date)
WINDOW w AS (PARTITION BY "budgetId");

-- lecture projects
SELECT id,"estimatedTaskCount","plannedHundredths","taskCount"
FROM "VIEW_MP_projets"
WHERE user_id=$1::text;

-- lecture wealth
SELECT id,"capitalizedCents"
FROM "VIEW_PT_patrimoine"
WHERE user_id=$1::text;

-- lecture running
SELECT id,"cumulativeCents"
FROM "VIEW_PT_capitalisations"
WHERE user_id=$1::text;

-- lecture cycles
SELECT "cycleLinkId","cumulativeCents","negativeCount","positiveCount","zeroCount","worstCents","bestCents","averageCents"
FROM "VIEW_CL_bilans"
WHERE user_id=$1::text;

-- lecture allocations
SELECT id,"allocatedCents","allocatedCount","allocatedNames"
FROM "VIEW_CL_clotures"
WHERE user_id=$1::text;

-- lecture operations
SELECT id,"displayLabel","displayAmountCents","costCenterLabel","categoryLabel","effectiveAccountingDate",
       "differenceCents","budgetName",role,"taskTitle","costCenterRef"
FROM "VIEW_MQ_mouvements"
WHERE user_id=$1::text AND "FUNC_MQ_mouvement_compte"(status);

-- lecture tasks
SELECT id,"projectId","projectTitle"
FROM "VIEW_MP_taches"
WHERE user_id=$1::text;

-- lecture overruns
SELECT "budgetId","pendingOverrunCents"
FROM "VIEW_MP_depassements"
WHERE user_id=$1::text;

-- lecture payments
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM "VIEW_CL_flux_cycle"
WHERE user_id=$1::text;

-- lecture postings
SELECT id,"budgetId","effectiveAccountingDate","effectiveFundingSource","projectMoveCents"
FROM "VIEW_MP_imputations"
WHERE user_id=$1::text;

-- lecture echeances
SELECT id,"recurrenceId","budgetId","occurrenceDate"
FROM "FUNC_MB_echeances"($1::text,"FUNC_MB_fenetre_debut"($2::date),"FUNC_MB_fenetre_fin"($2::date),$2::date)
WHERE kind='occurrence'
ORDER BY "recurrenceId","occurrenceDate";
