-- DBeaver • choisir le profil avec le paramètre :profil. Exécuter les blocs séparément.
-- Les montants sont des centimes. Une ligne par mouvement, y compris les annulations.
SELECT user_id,id,"budgetId","budgetName",label,"displayLabel",status,direction,
       "amountCents","realizedAmountCents","displayAmountCents","differenceCents",
       date,"realizedDate","accountingDate","effectiveAccountingDate",
       "costCenterRef","costCenterLabel","taskId","projectTaskLabel"
FROM "VIEW_MQ_mouvements" WHERE user_id=:profil ORDER BY date DESC,id;

-- Une ligne par récurrence, même terminée. Vérifier l'arrondi avant cumul.
SELECT id,"budgetId",label,direction,cadence,"amountCents","monthlyAverageCents","endDate","cancelledAt"
FROM "VIEW_MB_recurrences" WHERE user_id=:profil ORDER BY "budgetId",id;

-- Une ligne par budget et cycle. Les flux réalisés suivent la date de réalisation.
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM "VIEW_CL_flux_cycle" WHERE user_id=:profil ORDER BY "periodStart" DESC,"budgetId";

-- Du résultat de clôture au patrimoine. Examiner les écarts selon la règle de transfert.
SELECT id,"periodKey","budgetId","patrimoineId","resultCents","capitalizationId",
       transferred_cents,transfer_gap_cents,"allocatedCents","allocatedCount","allocatedNames"
FROM "VIEW_CL_clotures" WHERE user_id=:profil ORDER BY "periodStart" DESC;

-- Liens cassés sur tout le modèle : un identifiant renseigné qui ne désigne aucun objet du profil.
-- Une référence facultative vide n'est pas une anomalie : elle n'apparaît pas ici.
SELECT collection,champ,id,cible FROM "VIEW_PARAM_orphelins" WHERE user_id=:profil ORDER BY collection,champ,id;

-- Garanties de la base : validee = false signale des lignes anciennes hors règle (voir la règle à côté).
SELECT "table",garantie,validee,regle FROM "VIEW_PARAM_garanties" ORDER BY validee,"table",garantie;

-- Catalogue des procédures de calcul pilotées par PARAM_procedures et matrice de dépendances.
SELECT nom,section,ordre,familles,"tablesLues","formulesLues",fichier
FROM "PARAM_procedures"
ORDER BY section,ordre,nom;

-- Dictionnaire des vues actuellement installées.
SELECT table_name,column_name,data_type,ordinal_position
FROM information_schema.columns
WHERE table_schema=current_schema() AND left(table_name,5)='VIEW_'
ORDER BY table_name,ordinal_position;
