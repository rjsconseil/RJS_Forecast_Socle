-- Lectures nommées : une requête par lecture, sous l'en-tête « -- lecture <nom> ». Le moteur les exécute pour un
-- profil ($1 = user_id, texte) et un jour ($2 = jour de la lecture, date), dans une même photo de la base. Chaque
-- lecture liste ses champs (jamais de SELECT *) et a son calcul de secours du même nom dans le lectures.mjs de
-- son module. Les filtres viennent de 00-filtres.sql.

-- lecture monthly
-- Budget type : chaque récurrence active au jour de la lecture, avec sa moyenne mensuelle et les totaux mensuels
-- (entrées, dépenses) de toutes les récurrences actives de son budget.
SELECT id,"budgetId","monthlyAverageCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='income') OVER w,0) AS "incomeCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='charge') OVER w,0) AS "chargeCents"
FROM forecast_recurrences
WHERE user_id=$1::text AND forecast_recurrence_active("cancelledAt","endDate",$2::date)
WINDOW w AS (PARTITION BY "budgetId");

-- lecture projects
-- Projets : pour chaque projet, nombre de tâches, tâches estimées et heures prévues.
SELECT id,"estimatedTaskCount","plannedHundredths","taskCount"
FROM forecast_projets
WHERE user_id=$1::text;

-- lecture wealth
-- Patrimoine : total versé à chaque patrimoine.
SELECT id,"capitalizedCents"
FROM forecast_patrimoine
WHERE user_id=$1::text;

-- lecture running
-- Patrimoine : cumul des versements jusqu'à chaque capitalisation.
SELECT id,"cumulativeCents"
FROM forecast_capitalisations
WHERE user_id=$1::text;

-- lecture cycles
-- Bilans : statistiques des clôtures de chaque liaison de cycle.
SELECT "cycleLinkId","cumulativeCents","negativeCount","positiveCount","zeroCount","worstCents","bestCents"
FROM forecast_bilans
WHERE user_id=$1::text;

-- lecture allocations
-- Bilans : projets dotés pendant la période de chaque clôture.
SELECT id,"allocatedCents","allocatedCount","allocatedNames"
FROM forecast_clotures
WHERE user_id=$1::text;

-- lecture operations
-- Mouvements : chaque mouvement qui compte, prêt à afficher (libellé, montant, écart, poste, budget, tâche).
SELECT id,"displayLabel","displayAmountCents","costCenterLabel","categoryLabel","effectiveAccountingDate",
       "differenceCents","budgetName",role,"taskTitle","costCenterRef"
FROM forecast_mouvements
WHERE user_id=$1::text AND forecast_mouvement_compte(status);

-- lecture tasks
-- Tâches : le projet de chaque tâche et son titre.
SELECT id,"projectId","projectTitle"
FROM forecast_taches
WHERE user_id=$1::text;

-- lecture overruns
-- Projets : dépassements en attente de décision, par budget.
SELECT "budgetId","pendingOverrunCents"
FROM forecast_depassements
WHERE user_id=$1::text;

-- lecture payments
-- Règlements par cycle : reçu, dépensé et solde de chaque budget dans chaque période de cycle.
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM forecast_flux_cycle
WHERE user_id=$1::text;

-- lecture postings
-- Projets : chaque mouvement validé d'un projet de la vie (date d'imputation, source, coût signé).
SELECT id,"budgetId","effectiveAccountingDate","effectiveFundingSource","projectMoveCents"
FROM forecast_imputations
WHERE user_id=$1::text;

-- lecture echeances
-- Échéances : les occurrences attendues des récurrences, pas encore devenues un mouvement, dans la fenêtre préparée
-- autour du jour de la lecture. Les écrans en tirent les lignes de budget par date prévue (budgetLines).
SELECT id,"recurrenceId","budgetId","occurrenceDate"
FROM forecast_echeances($1::text,forecast_fenetre_debut($2::date),forecast_fenetre_fin($2::date),$2::date)
WHERE kind='occurrence'
ORDER BY "recurrenceId","occurrenceDate";

-- lecture periodes
-- Périodes des cycles : une ligne par période de chaque cycle actif, de la première à celle du jour de la lecture,
-- avec son identifiant (MMMAA_NNNNN) et si elle est déjà enregistrée (ouverte). Les écrans du cycle en tirent
-- l'identifiant et l'état d'ouverture des périodes au lieu de les recalculer.
SELECT "cycleLinkId" || '@' || "periodKey" AS id,"cycleLinkId","periodKey","periodStart","periodEnd",rank,"idCycle",opened,"current"
FROM forecast_periodes($1::text,$2::date)
ORDER BY "cycleLinkId",rank;
