-- monthly
SELECT id,"budgetId","monthlyAverageCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='income') OVER w,0) AS "incomeCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='charge') OVER w,0) AS "chargeCents"
FROM forecast_recurrences
WHERE user_id=$1 AND nullif("cancelledAt",'') IS NULL AND (nullif("endDate",'') IS NULL OR "endDate">=$2)
WINDOW w AS (PARTITION BY "budgetId");

-- projects
SELECT id,"estimatedTaskCount","plannedHundredths","taskCount"
FROM forecast_projets WHERE user_id=$1;

-- wealth
SELECT id,"capitalizedCents" FROM forecast_patrimoine WHERE user_id=$1;

-- running
SELECT id,"cumulativeCents" FROM forecast_capitalisations WHERE user_id=$1;

-- cycles
SELECT "cycleLinkId","cumulativeCents","negativeCount",
       "positiveCount","zeroCount",
       "worstCents","bestCents" FROM forecast_bilans WHERE user_id=$1;

-- allocations
SELECT id,"allocatedCents","allocatedCount","allocatedNames" FROM forecast_clotures WHERE user_id=$1;

-- operations
SELECT id,"displayLabel","displayAmountCents","costCenterLabel","categoryLabel","effectiveAccountingDate",
       "differenceCents","budgetName",role,
       "taskTitle","costCenterRef"
FROM forecast_mouvements WHERE user_id=$1 AND status <> 'cancelled';

-- tasks
SELECT id,"projectId","projectTitle" FROM forecast_taches WHERE user_id=$1;

-- overruns
SELECT "budgetId","pendingOverrunCents" FROM forecast_depassements WHERE user_id=$1;

-- payments
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM forecast_flux_cycle WHERE user_id=$1;

-- postings
SELECT id,"budgetId","effectiveAccountingDate","effectiveFundingSource","projectMoveCents"
FROM forecast_imputations WHERE user_id=$1;
