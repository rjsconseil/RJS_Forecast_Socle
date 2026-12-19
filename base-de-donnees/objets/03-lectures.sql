-- Lectures nommées : une requête par lecture, sous l'en-tête « -- lecture <nom> ». Le moteur les exécute pour un
-- profil ($1 = user_id, texte) et un jour ($2 = jour de la lecture, date), dans une même photo de la base. Chaque
-- lecture liste ses champs (jamais de SELECT *) et est déclarée (nom, clé, pages) dans le lectures.mjs de son module,
-- sans calcul JavaScript. Les filtres viennent de 00-filtres.sql.

-- lecture monthly
-- Budget type : chaque récurrence active au jour de la lecture, avec sa moyenne mensuelle et les totaux mensuels
-- (entrées, dépenses) de toutes les récurrences actives de son budget.
SELECT id,"budgetId","monthlyAverageCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='income') OVER w,0) AS "incomeCents",
       coalesce(sum("monthlyAverageCents") FILTER (WHERE direction='charge') OVER w,0) AS "chargeCents"
FROM "VIEW_MB_recurrences"
WHERE user_id=$1::text AND "FUNC_MB_recurrence_active"("cancelledAt","endDate",$2::date)
WINDOW w AS (PARTITION BY "budgetId");

-- lecture projects
-- Projets : pour chaque projet, nombre de tâches, tâches estimées et heures prévues.
SELECT id,"estimatedTaskCount","plannedHundredths","taskCount"
FROM "VIEW_MP_projets"
WHERE user_id=$1::text;

-- lecture wealth
-- Patrimoine : total versé à chaque patrimoine.
SELECT id,"capitalizedCents"
FROM "VIEW_PT_patrimoine"
WHERE user_id=$1::text;

-- lecture running
-- Patrimoine : cumul des versements jusqu'à chaque capitalisation.
SELECT id,"cumulativeCents"
FROM "VIEW_PT_capitalisations"
WHERE user_id=$1::text;

-- lecture cycles
-- Bilans : statistiques des clôtures de chaque liaison de cycle.
SELECT "cycleLinkId","cumulativeCents","negativeCount","positiveCount","zeroCount","worstCents","bestCents","averageCents"
FROM "VIEW_CL_bilans"
WHERE user_id=$1::text;

-- lecture allocations
-- Bilans : projets dotés pendant la période de chaque clôture.
SELECT id,"allocatedCents","allocatedCount","allocatedNames"
FROM "VIEW_CL_clotures"
WHERE user_id=$1::text;

-- lecture operations
-- Mouvements : chaque mouvement qui compte, prêt à afficher (libellé, montant, écart, poste, budget, tâche).
SELECT id,"displayLabel","displayAmountCents","costCenterLabel","categoryLabel","effectiveAccountingDate",
       "differenceCents","budgetName",role,"taskTitle","costCenterRef"
FROM "VIEW_MQ_mouvements"
WHERE user_id=$1::text AND "FUNC_MQ_mouvement_compte"(status);

-- lecture tasks
-- Tâches : le projet de chaque tâche et son titre.
SELECT id,"projectId","projectTitle"
FROM "VIEW_MP_taches"
WHERE user_id=$1::text;

-- lecture overruns
-- Projets : dépassements en attente de décision, par budget.
SELECT "budgetId","pendingOverrunCents"
FROM "VIEW_MP_depassements"
WHERE user_id=$1::text;

-- lecture payments
-- Règlements par cycle : reçu, dépensé et solde de chaque budget dans chaque période de cycle.
SELECT "cycleLinkId","budgetId","periodStart","periodEnd","receivedCents","spentCents","netCents"
FROM "VIEW_CL_flux_cycle"
WHERE user_id=$1::text;

-- lecture postings
-- Projets : chaque mouvement validé d'un projet de la vie (date d'imputation, source, coût signé).
SELECT id,"budgetId","effectiveAccountingDate","effectiveFundingSource","projectMoveCents"
FROM "VIEW_MP_imputations"
WHERE user_id=$1::text;

-- lecture echeances
-- Échéances : les occurrences attendues des récurrences, pas encore devenues un mouvement, dans la fenêtre préparée
-- autour du jour de la lecture. Les écrans en tirent les lignes de budget par date prévue (budgetLines).
SELECT id,"recurrenceId","budgetId","occurrenceDate"
FROM "FUNC_MB_echeances"($1::text,"FUNC_MB_fenetre_debut"($2::date),"FUNC_MB_fenetre_fin"($2::date),$2::date)
WHERE kind='occurrence'
ORDER BY "recurrenceId","occurrenceDate";

-- lecture periodes
-- Périodes des cycles : une ligne par période de chaque cycle actif, de la première à celle du jour de la lecture,
-- avec son identifiant (MMMAA_NNNNN) et si elle est déjà enregistrée (ouverte). Procédure CL_periodes (08-procedures.sql) :
-- résultat enregistré si les entrées n'ont pas changé, sinon calcul direct puis enregistrement en arrière-plan.
CALL "PROC_CL_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture financement
-- Financement des projets de la vie : une ligne par projet standard (enveloppe, dépassements, parts, engagé, réglé,
-- reste, état), plus ce qu'il faut aux gardes des commandes et à l'aperçu d'un abandon. Procédure MP_financement
-- (10-financement.sql).
CALL "PROC_MP_financement"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture financementTaches
-- Financement des tâches : une ligne par tâche d'un projet standard (part, engagé, réglé, budget restant, temps).
-- Procédure MP_financement_taches (10-financement.sql).
CALL "PROC_MP_financement_taches"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture financementAbandon
-- Abandon d'un projet : pour chaque dépassement accordé, gardé, réduit ou annulé. Procédure MP_financement_abandon
-- (10-financement.sql).
CALL "PROC_MP_financement_abandon"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture financementReglements
-- Règlements validés des projets : pour chaque charge réglée sur une enveloppe, son poids sur sa tâche et son projet
-- (gardes d'un règlement, lues juste après son écriture). Procédure MP_financement_reglements (10-financement.sql).
CALL "PROC_MP_financement_reglements"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture sommesPeriodes
-- Sommes des budgets par période de cycle (et jusqu'au jour) : réglé, prévu, restant, d'avance, flux des projets,
-- prélevé sur le patrimoine, réglé d'un projet. Procédure MB_sommes_periodes (11-budget.sql).
CALL "PROC_MB_sommes_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture progressionExcedent
-- Objectif d'excédent d'un budget de vie, par cycle : cumul des résultats clos, provision par période, progression,
-- plan (objectif à date, écart, reste à constituer, requis par période, période de fin).
-- Procédure MB_progression_excedent (11-budget.sql).
CALL "PROC_MB_progression_excedent"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture postes
-- Postes du budget de vie de chaque période lisible du cycle (payé, reste à payer, non réalisé, prévu, plafonds,
-- marges, part du poste), postes retirés compris. Procédure MB_postes (16-postes.sql).
CALL "PROC_MB_postes"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture postesTotaux
-- Totaux des postes de chaque période lisible : base des parts, reste, sommes par sens, postes plafonnés.
-- Procédure MB_postes_totaux (16-postes.sql).
CALL "PROC_MB_postes_totaux"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture impactBudgets
-- Impact de chaque budget du profil dans chaque période lisible du cycle actif : reçu, dépensé, solde, à recevoir,
-- à payer, solde attendu. Procédure MB_impact (17-perspectives.sql).
CALL "PROC_MB_impact"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture perspectives
-- Perspectives du budget de vie : postes plafonnés et somme des plafonds, échéances à régler (solde, non réalisées).
-- Procédure MB_perspectives (17-perspectives.sql).
CALL "PROC_MB_perspectives"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture bilans
-- Bilans des cycles : une ligne par période dont le bilan est calculé (flux, natures, échéances, décisions, plus grosse
-- dépense, plafonds dépassés, projets dotés, autres cycles clos). Procédure CL_bilans (12-bilans.sql).
CALL "PROC_CL_bilans"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture bilansProjets
-- Projets de la vie de chaque bilan, par source de financement. Procédure CL_bilans_projets (12-bilans.sql).
CALL "PROC_CL_bilans_projets"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture bilansPostes
-- Postes de chaque bilan : plus dépensés, postes des projets, dépassements. Procédure CL_bilans_postes (12-bilans.sql).
CALL "PROC_CL_bilans_postes"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture bilansTotaux
-- Totaux des bilans d'un cycle et tendance des résultats des cycles clos. Procédure CL_bilans_totaux (12-bilans.sql).
CALL "PROC_CL_bilans_totaux"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture bilansRegistre
-- Réglé de chaque projet sur les cycles clos et ouverts des bilans. Procédure CL_bilans_registre (12-bilans.sql).
CALL "PROC_CL_bilans_registre"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture cloturePoints
-- Points du cycle à clore (échéances prévues du budget de vie et des projets financés par le cycle, échéances
-- écartées, décisions de financement), leur état et leur report. Procédure CL_cloture_points (13-cloture.sql).
CALL "PROC_CL_cloture_points"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture cloture
-- Comptes de la clôture par cycle : phase, points par état et par groupe, part traitée, écarts, mouvements sans
-- poste, jours de la période, cycles de report. Procédure CL_cloture (13-cloture.sql).
CALL "PROC_CL_cloture"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture clotureImpacts
-- Ce que la clôture laisse au cycle suivant : échéances, points reportés, total et solde. Procédure
-- CL_cloture_impacts (13-cloture.sql).
CALL "PROC_CL_cloture_impacts"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture vieCycle
-- Cycle en cours de la page projet de vie, par période lisible : entrées prévues, reçues, reçues d'avance, écart des
-- reçues, échéances non réalisées, entrées en retard, périodes à clore. Procédure CL_vie_cycle (14-projet-de-vie.sql).
CALL "PROC_CL_vie_cycle"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture vieNatures
-- Charges indispensables et courantes par période, nature et poste, avec le total de chaque nature. Procédure
-- CL_vie_natures (14-projet-de-vie.sql).
CALL "PROC_CL_vie_natures"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture vieATraiter
-- Échéances à traiter du budget de vie et des projets qu'il finance. Procédure CL_vie_a_traiter (14-projet-de-vie.sql).
CALL "PROC_CL_vie_a_traiter"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture vieResultats
-- Résultats des cycles : épargne visée et atteinte de chaque clôture, nombre, total et moyenne par liaison de cycle.
-- Procédure CL_vie_resultats (14-projet-de-vie.sql).
CALL "PROC_CL_vie_resultats"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture vieProjets
-- Projets financés par le budget de vie : réglé par période et par projet, pris sur le patrimoine.
-- Procédure CL_vie_projets (14-projet-de-vie.sql).
CALL "PROC_CL_vie_projets"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture vieSynthese
-- Synthèse des projets de la vie de chaque budget de vie : enveloppes, réglé, dépassements, parts, disponible, reste,
-- réglé de la période, facturable, demandes en attente. Procédure MP_vie_synthese (15-projets-finances.sql).
CALL "PROC_MP_vie_synthese"($1::text,$2::date,$3::text,NULL,NULL,NULL);
-- lecture vieFinancement
-- Financement des projets de la vie par période du cycle, et total de chaque période.
-- Procédure MP_vie_financement (15-projets-finances.sql).
CALL "PROC_MP_vie_financement"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture reglementsCycles
-- Règlements des projets de la vie par source de financement et par période du cycle (« budget|source|période »).
-- Procédure MP_reglements_cycles (18-reglements-cycles.sql).
CALL "PROC_MP_reglements_cycles"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture fnEnveloppes
-- Enveloppes génériques de la zone Financement (FN_) : montants, plafond, parts, engagé, réglé, reste, état,
-- gardes et plan d'abandon. Procédure FN_enveloppes (10-financement-fn.sql).
CALL "PROC_FN_enveloppes"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture fnVentilations
-- Ventilations par sous-élément d'une enveloppe (FN_) : part, engagé, réglé, jauge, demande ouverte et écarts au plafond.
-- Procédure FN_ventilations (10-financement-fn.sql).
CALL "PROC_FN_ventilations"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture fnAbandon
-- Plan d'abandon générique d'une enveloppe (FN_) : sort de chaque dépassement accordé (gardé, réduit ou annulé).
-- Procédure FN_abandon (10-financement-fn.sql).
CALL "PROC_FN_abandon"($1::text,$2::date,$3::text,NULL,NULL,NULL);

-- lecture fnReglements
-- Règlements validés sur enveloppes (FN_) : poids de chaque charge validée sur son sous-élément et sur son enveloppe
-- (gardes d'un règlement, lues juste après son écriture). Procédure FN_reglements (10-financement-fn.sql).
CALL "PROC_FN_reglements"($1::text,$2::date,$3::text,NULL,NULL,NULL);
