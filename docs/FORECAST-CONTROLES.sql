-- DBeaver • choisir le profil avec le paramètre :profil. Exécuter les blocs séparément.
-- Remplacer aussi :jour par une date ('2026-12-23') : c'est le jour de lecture des calculs de la base.
-- Les montants sont des centimes. Une ligne par mouvement, y compris les annulations (libellés et écarts vides pour elles).
SELECT o.id,o."budgetId",m."budgetName",o.label,m."displayLabel",o.status,o.direction,
       o."amountCents",o."realizedAmountCents",m."displayAmountCents",m."differenceCents",
       o.date,o."realizedDate",o."accountingDate",m."effectiveAccountingDate",
       m."costCenterRef",m."costCenterLabel",o."taskId",m."taskTitle"
FROM "MQ_operations" o
LEFT JOIN "FUNC_MQ_mouvements"(:profil,:jour) m ON m.id=o.id
WHERE o.user_id=:profil ORDER BY o.date DESC,o.id;

-- Une ligne par récurrence, même terminée (moyenne vide si elle n'est plus active). Vérifier l'arrondi avant cumul.
SELECT r.id,r."budgetId",r.label,r.direction,r.cadence,r."amountCents",a."monthlyAverageCents",r."endDate",r."cancelledAt"
FROM "MB_recurrences" r
LEFT JOIN "FUNC_MB_recurrences"(:profil,:jour) a ON a.id=r.id
WHERE r.user_id=:profil ORDER BY r."budgetId",r.id;

-- Une ligne par budget et cycle. Les flux réalisés suivent la date de réalisation.
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM "FUNC_CL_flux_cycle"(:profil,:jour) ORDER BY "periodStart" DESC,"budgetId";

-- Du résultat de clôture au patrimoine. Examiner les écarts selon la règle de transfert.
SELECT c.id,c."periodKey",c."budgetId",f."patrimoineId",f."resultCents",f."capitalizationId",
       f."transferredCents",f."transferGapCents",f."allocatedCents",f."allocatedCount",f."allocatedNames"
FROM "M_closures" c
JOIN "FUNC_CL_clotures"(:profil,:jour) f ON f.id=c.id
WHERE c.user_id=:profil ORDER BY c."periodStart" DESC;

-- Liens cassés sur tout le modèle : un identifiant renseigné qui ne désigne aucun objet du profil.
-- Une référence facultative vide n'est pas une anomalie : elle n'apparaît pas ici.
SELECT collection,champ,id,cible FROM "M_VIEW_orphelins" WHERE user_id=:profil ORDER BY collection,champ,id;

-- Garanties de la base : validee = false signale des lignes anciennes hors règle (voir la règle à côté).
SELECT "table",garantie,validee,regle FROM "M_VIEW_garanties" ORDER BY validee,"table",garantie;

-- Catalogue des procédures de calcul pilotées par M_procedures et matrice de dépendances O(1).
SELECT nom,section,ordre,"tablesLues","formulesLues","tablesVersionnees",fichier
FROM "M_procedures"
ORDER BY section,ordre,nom;

-- Dictionnaire des vues actuellement installées (vues du moteur M_VIEW_* et M_EXT_* ; les sections n'ont aucune vue).
SELECT table_name,column_name,data_type,ordinal_position
FROM information_schema.columns
WHERE table_schema=current_schema() AND (left(table_name,7)='M_VIEW_' OR left(table_name,6)='M_EXT_')
ORDER BY table_name,ordinal_position;
