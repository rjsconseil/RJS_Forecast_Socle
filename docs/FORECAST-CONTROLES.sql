-- DBeaver • choisir le profil avec le paramètre :profil. Exécuter les blocs séparément.
-- Les montants sont des centimes. Une ligne par mouvement, y compris les annulations.
SELECT user_id,id,"budgetId","budgetName",label,"displayLabel",status,direction,
       "amountCents","realizedAmountCents","displayAmountCents","differenceCents",
       date,"realizedDate","accountingDate","effectiveAccountingDate",
       "costCenterRef","costCenterLabel","taskId","projectTaskLabel"
FROM forecast_mouvements WHERE user_id=:profil ORDER BY date DESC,id;

-- Une ligne par récurrence, même terminée. Vérifier l'arrondi avant cumul.
SELECT id,"budgetId",label,direction,cadence,"amountCents","monthlyAverageCents","endDate","cancelledAt"
FROM forecast_recurrences WHERE user_id=:profil ORDER BY "budgetId",id;

-- Une ligne par budget et cycle. Les flux réalisés suivent la date de réalisation.
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM forecast_flux_cycle WHERE user_id=:profil ORDER BY "periodStart" DESC,"budgetId";

-- Du résultat de clôture au patrimoine. Examiner les écarts selon la règle de transfert.
SELECT id,"periodKey","budgetId","patrimoineId","resultCents","capitalizationId",
       transferred_cents,transfer_gap_cents,"allocatedCents","allocatedCount","allocatedNames"
FROM forecast_clotures WHERE user_id=:profil ORDER BY "periodStart" DESC;

-- Rattachements à examiner. Une référence facultative absente n'est pas une anomalie.
SELECT m.id,m."budgetId",m."taskId"
FROM forecast_mouvements m
LEFT JOIN forecast_budgets b ON (b.user_id,b.id)=(m.user_id,m."budgetId")
LEFT JOIN forecast_taches t ON (t.user_id,t.id)=(m.user_id,m."taskId")
WHERE m.user_id=:profil AND ((m."budgetId" IS NOT NULL AND b.id IS NULL)
                         OR (m."taskId" IS NOT NULL AND t.id IS NULL));

-- Dictionnaire des vues actuellement installées.
SELECT table_name,column_name,data_type,ordinal_position
FROM information_schema.columns
WHERE table_schema=current_schema() AND left(table_name,9)='forecast_'
ORDER BY table_name,ordinal_position;
