-- Budget partagé (sections MB_ et PT_) : le budget d'un groupe, dans les mêmes tables que ceux d'une personne (`shared` à vrai).
-- Filtres d'état, cadre, échéances, répartition entre les participants, puis l'épargne partagée. Toutes les fonctions lisent
-- la partition du compte qui héberge le budget (`profil`). `jour` est la date de lecture : un règlement daté après elle compte
-- encore comme une prévision, ce qui donne le récapitulatif à une date passée.

CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MB_participant_actif', 'statut', 'MB_budget_participants', 'status', 'actif');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MB_participant_invite', 'statut', 'MB_budget_participants', 'status', 'invite');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_nature_depense', 'nature', 'MQ_operations', 'nature', 'depense');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_nature_revenu', 'nature', 'MQ_operations', 'nature', 'revenu');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_nature_versement', 'nature', 'MQ_operations', 'nature', 'versement');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_nature_remboursement', 'nature', 'MQ_operations', 'nature', 'remboursement');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_paiement_cycle', 'source', 'MQ_operations', 'fundingSource', 'cycle');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_paiement_patrimoine', 'source', 'MQ_operations', 'fundingSource', 'patrimoine');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_paiement_cagnotte', 'source', 'MQ_operations', 'fundingSource', 'cagnotte');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_PT_origine_depart', 'origine', 'PT_capitalizations', 'origin', 'depart');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_PT_objectif_partage_actif', 'statut', 'PT_life_goals', 'status', 'actif');

-- Le sens d'un poste ou d'une échéance, dans les mots du contrat du budget partagé.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_sens"(direction text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN direction = 'income' THEN 'recette' ELSE 'depense' END $$;

-- Le cadre du budget partagé : celui que le moteur calcule pour tout budget (ancrage, rangs du premier cycle, du cycle de la
-- date lue et du premier cycle encore ouvert), avec la clé commune et le dernier cycle regardé (douze mois plus loin). Les
-- cycles se ferment dans l'ordre, et plus rien n'est attendu dans un cycle clos. Aucune ligne sans budget partagé.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_cadre"(profil text, jour date)
RETURNS TABLE (lien text, ancrage integer, frequence text, cle text, premier integer, courant integer, dernier integer, ouvert integer)
LANGUAGE sql STABLE ROWS 1 AS $$
  SELECT c."cycleLinkId", c.ancrage, c.frequence, b."sharingRule", c.premier, c.courant, c.courant + 12, c.ouvert
  FROM "M_FUNC_cycle_cadre"(profil, jour, true) c
  JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, c."budgetId") $$;

-- Les flux du budget, du premier au dernier cycle regardé : les mouvements saisis (ni écartés, ni annulés) et les
-- occurrences des échéances régulières qui n'ont pas encore de mouvement, calculées par le moteur comme pour tout budget. Trois états, jamais deux à la fois :
-- « regle » (payé à la date lue), « engage » (saisi, pas encore payé), « prevu » (attendu d'une échéance régulière).
-- Le cycle d'un flux réglé est celui de son imputation ; sinon, celui de sa date prévue.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_flux"(profil text, jour date)
RETURNS TABLE (id text, "mouvementId" text, "serieId" text, nature text, libelle text, etat text, "montantCents" bigint,
               "montantPrevuCents" bigint, "datePrevue" date, "datePaiement" date, "dateCompte" date, rang integer,
               "posteId" text, "payeurId" text, "beneficiaireId" text, "membreId" text, regle text, prive boolean,
               "projetId" text, "lotId" text, source text, retard boolean)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT k.ancrage, k.frequence, k.ouvert, k.dernier FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  saisis AS (
    SELECT o.id, o."recurrenceId" AS serie, o.nature, o.label AS libelle, o."amountCents" AS prevu, o."realizedAmountCents" AS regle_cents,
           o.date AS du, o."realizedDate" AS paiement, o."accountingDate" AS imputation, o."costCenterId" AS poste, o."payerId" AS payeur,
           o."beneficiaryId" AS beneficiaire, o."participantId" AS membre, o."sharingRule" AS regle, coalesce(o.private, false) AS prive,
           o."projectRef" AS projet, o."lineRef" AS lot, coalesce(o."fundingSource", o."plannedFundingSource", 'cycle') AS source,
           ("FUNC_MQ_mouvement_regle"(o.status) AND coalesce(o."realizedDate" <= jour, false)) AS paye
    FROM "MQ_operations" o
    WHERE o.user_id = profil AND o.shared AND "FUNC_MQ_mouvement_compte"(o.status)
  ),
  flux AS (
    SELECT s.id, s.id AS mouvement, s.serie, s.nature, s.libelle, CASE WHEN s.paye THEN 'regle' ELSE 'engage' END AS etat,
           CASE WHEN s.paye THEN s.regle_cents ELSE s.prevu END AS montant, s.prevu, s.du, CASE WHEN s.paye THEN s.paiement END AS paiement,
           CASE WHEN s.paye THEN s.imputation ELSE s.du END AS compte, s.poste, s.payeur, s.beneficiaire, s.membre, s.regle, s.prive,
           s.projet, s.lot, s.source
    FROM saisis s
    UNION ALL
    SELECT e.id, NULL, e.serie_id, "FUNC_MB_partage_sens"(e.sens), e.libelle, 'prevu', e.montant_prevu, e.montant_prevu, e.date_prevue, NULL,
           e.date_prevue, r."costCenterId", r."payerId", CASE WHEN e.sens = 'income' THEN r."participantId" END, r."participantId", NULL,
           false, NULL, NULL, 'cycle'
    FROM c
    CROSS JOIN LATERAL "M_EXT_1_flux"(profil, "M_FUNC_periode_debut"(c.ouvert, c.ancrage, c.frequence), "M_FUNC_periode_fin"(c.dernier, c.ancrage, c.frequence), jour, true) e
    JOIN "MB_recurrences" r ON (r.user_id, r.id) = (profil, e.serie_id)
    WHERE e.sorte = 'occurrence'
  )
  SELECT f.id, f.mouvement, f.serie, f.nature, f.libelle, f.etat, f.montant, f.prevu, f.du, f.paiement, f.compte,
         "M_FUNC_periode_rang"(f.compte, c.ancrage, c.frequence), f.poste, f.payeur, f.beneficiaire, f.membre, f.regle, f.prive, f.projet, f.lot, f.source, (f.etat <> 'regle' AND "FUNC_MB_echeance_depassee"(f.du, jour))
  FROM flux f
  CROSS JOIN c $$;

-- Les quotes-parts de chaque membre qui contribue, par règle. Une règle est celle d'un poste (`poste:<id>`), du budget
-- (`foyer`), un choix fait sur un mouvement (`cle:<règle>`) ou la charge d'un seul membre (`membre:<id>`). Une clé sans
-- donnée exploitable (aucun revenu déclaré, aucun pourcentage) partage à parts égales. Au montant fixe, les dépenses ne
-- se partagent pas : chacun doit son montant du mois.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_quotas"(profil text)
RETURNS TABLE (cle text, "membreId" text, quota numeric)
LANGUAGE sql STABLE AS $$
  WITH m AS (
    SELECT p.id, coalesce(p."monthlyIncomeCents", 0)::numeric AS revenu
    FROM "MB_budget_participants" p
    WHERE p.user_id = profil AND "FUNC_MB_participant_actif"(p.status) AND p.contributes IS TRUE
  ),
  regles AS (
    SELECT 'foyer'::text AS cle, b."sharingRule" AS regle, NULL::text AS poste FROM "MB_budgets" b WHERE b.user_id = profil AND b.shared
    UNION ALL
    SELECT 'poste:' || c.id, coalesce(c."sharingRule", b."sharingRule"), CASE WHEN c."sharingRule" IS NOT NULL THEN c.id END
    FROM "MB_cost_centers" c
    JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, c."budgetId")
    WHERE c.user_id = profil AND c.shared
    UNION ALL
    SELECT 'cle:' || x.regle, x.regle, NULL FROM (VALUES ('parts_egales'), ('prorata'), ('pourcentages')) AS x(regle)
  ),
  poids AS (
    SELECT r.cle, r.regle, m.id AS membre,
           CASE r.regle WHEN 'prorata' THEN m.revenu
                        WHEN 'pourcentages' THEN coalesce(propre.pct, commune.pct, 0)
                        ELSE 1 END AS poids
    FROM regles r
    CROSS JOIN m
    LEFT JOIN "MB_budget_shares" propre ON (propre.user_id, propre."costCenterId", propre."participantId") = (profil, r.poste, m.id)
    LEFT JOIN "MB_budget_shares" commune ON (commune.user_id, commune."participantId") = (profil, m.id) AND commune."costCenterId" IS NULL AND r.poste IS NULL
  ),
  totaux AS (
    SELECT p.cle, p.regle, p.membre, p.poids, sum(p.poids) OVER w AS total, count(p.membre) OVER w AS membres
    FROM poids p
    WINDOW w AS (PARTITION BY p.cle)
  )
  SELECT t.cle, t.membre,
         CASE WHEN t.regle = 'montant_fixe' THEN 0 WHEN t.total > 0 THEN t.poids / t.total ELSE 1::numeric / t.membres END
  FROM totaux t
  UNION ALL
  SELECT 'membre:' || p.id, p.id, 1::numeric FROM "MB_budget_participants" p WHERE p.user_id = profil $$;

-- La part de chaque membre dans chaque dépense commune du cycle. Un revenu commun (sans bénéficiaire) réduit d'autant les
-- parts à verser. L'arrondi au centime suit les plus forts restes : la somme des parts est exactement le montant.
-- Les quotes-parts sont calculées une seule fois, et non pour chaque dépense.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_parts_dues"(profil text, jour date)
RETURNS TABLE ("fluxId" text, rang integer, etat text, "membreId" text, "partCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH communs AS (
    SELECT f.id, f.rang, f.etat, f."montantCents" AS montant, CASE WHEN "FUNC_MQ_nature_depense"(f.nature) THEN 1 ELSE -1 END AS signe,
           CASE WHEN f.regle = 'personnel' THEN 'membre:' || f."membreId"
                WHEN f.regle IS NOT NULL THEN 'cle:' || f.regle
                WHEN f."posteId" IS NOT NULL THEN 'poste:' || f."posteId"
                ELSE 'foyer' END AS cle
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_MQ_paiement_cycle"(f.source)
      AND ("FUNC_MQ_nature_depense"(f.nature) OR ("FUNC_MQ_nature_revenu"(f.nature) AND f."beneficiaireId" IS NULL))
  ),
  quotas AS MATERIALIZED (SELECT k.cle, k."membreId", k.quota FROM "FUNC_MB_partage_quotas"(profil) k),
  parts AS (
    SELECT c.id, c.rang, c.etat, c.signe, q."membreId", c.montant, q.quota, floor(c.montant * q.quota)::bigint AS plancher,
           c.montant * q.quota - floor(c.montant * q.quota) AS reste, (sum(q.quota) OVER (PARTITION BY c.id) > 0) AS partage
    FROM communs c
    JOIN quotas q ON q.cle = c.cle
  ),
  rangees AS (
    SELECT p.id, p.rang, p.etat, p.signe, p."membreId", p.plancher, p.partage,
           row_number() OVER (PARTITION BY p.id ORDER BY p.reste DESC, p."membreId") AS place,
           p.montant - sum(p.plancher) OVER (PARTITION BY p.id) AS centimes
    FROM parts p
  )
  SELECT r.id, r.rang, r.etat, r."membreId", (r.signe * (r.plancher + CASE WHEN r.partage AND r.place <= r.centimes THEN 1 ELSE 0 END))::bigint
  FROM rangees r $$;

-- Échéances du budget : chaque flux prêt à afficher, avec le nom de son poste. Ce lien est facultatif : le flux reste listé
-- sans lui. L'application y ajoute ce qu'elle sait de ses projets.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_echeances"(profil text, jour date)
RETURNS TABLE (id text, "mouvementId" text, "serieId" text, nature text, libelle text, etat text, "montantCents" bigint,
               "montantPrevuCents" bigint, "datePrevue" date, "datePaiement" date, "dateCompte" date, cycle text,
               "posteId" text, "posteNom" text, "payeurId" text, "beneficiaireId" text, "membreId" text, prive boolean,
               "projetId" text, "lotId" text, source text, retard boolean)
LANGUAGE sql STABLE AS $$
  SELECT f.id, f."mouvementId", f."serieId", f.nature, f.libelle, f.etat, f."montantCents", f."montantPrevuCents", f."datePrevue",
         f."datePaiement", f."dateCompte", "M_FUNC_periode_cle"(f.rang, k.ancrage, k.frequence), f."posteId", c.label, f."payeurId", f."beneficiaireId",
         f."membreId", f.prive, f."projetId", f."lotId", f.source, f.retard
  FROM "FUNC_MB_partage_flux"(profil, jour) f
  CROSS JOIN "FUNC_MB_partage_cadre"(profil, jour) k
  LEFT JOIN "MB_cost_centers" c ON (c.user_id, c.id) = (profil, f."posteId") $$;

CALL "M_PROC_declarer_procedure"('MB', 'partage_echeances', 110, '19-budget-partage.sql', p_lecture => 'partageEcheances', p_enregistrer => false);

-- Synthèse de chaque cycle, pour trois périmètres : tout le budget, hors projets, et sans un projet donné. Seul compte ce
-- que le cycle finance : ni les dépenses privées, ni celles payées par le patrimoine ou une cagnotte, ni les mouvements
-- internes (versements et remboursements). Un cycle sans flux reste listé avec des zéros. L'ordre des périmètres est fixé : une
-- photo garde ses lignes dans cet ordre.
CALL "M_PROC_declarer_traitement"('FUNC_MB_partage_cycles', 'profil text, jour date',
  $r$TABLE (id text, cle text, perimetre text, "projetId" text, debut date, fin date, phase text, "joursTotal" integer,
               "joursEcoules" integer, "joursRestants" integer, clos boolean, "revenusRecusCents" bigint,
               "revenusAttendusCents" bigint, "depensesRegleesCents" bigint, "depensesEngageesCents" bigint,
               "depensesPrevuesCents" bigint, "depensesTotalCents" bigint, "soldeRealiseCents" bigint, "soldeProjeteCents" bigint,
               retards integer, "retardsCents" bigint, "projetsReglesCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.lien, k.ancrage, k.frequence, k.premier, k.courant, k.dernier FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  clos AS (SELECT h."periodKey" AS cle FROM c JOIN "M_closures" h ON (h.user_id, h."cycleLinkId") = (profil, c.lien)),
  rangs AS (
    SELECT r.rang, "M_FUNC_periode_cle"(r.rang, c.ancrage, c.frequence) AS cle,
           "M_FUNC_periode_debut"(r.rang, c.ancrage, c.frequence) AS debut, "M_FUNC_periode_fin"(r.rang, c.ancrage, c.frequence) AS fin,
           CASE WHEN r.rang < c.courant THEN 'passe' WHEN r.rang = c.courant THEN 'courant' ELSE 'futur' END AS phase
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.dernier) AS r(rang)
  ),
  flux AS (
    SELECT f.rang, f.nature, f.etat, f."montantCents" AS montant, f."projetId" AS projet, f.retard
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_MQ_paiement_cycle"(f.source) AND ("FUNC_MQ_nature_depense"(f.nature) OR "FUNC_MQ_nature_revenu"(f.nature))
  ),
  perimetres AS (
    SELECT 'tout'::text AS code, NULL::text AS projet
    UNION ALL SELECT 'hors_projets', NULL
    UNION ALL SELECT DISTINCT 'sans:' || f.projet, f.projet FROM flux f WHERE f.projet IS NOT NULL
  ),
  sommes AS (
    SELECT p.code, p.projet, r.rang, r.cle, r.debut, r.fin, r.phase,
           (@somme_filtre(partage.revenusRecus ; "FUNC_MQ_nature_revenu"(f.nature) AND f.etat = 'regle' | montant => f.montant))::bigint AS recus,
           (@somme_filtre(partage.revenusAttendus ; "FUNC_MQ_nature_revenu"(f.nature) | montant => f.montant))::bigint AS attendus,
           (@somme_filtre(partage.depensesReglees ; "FUNC_MQ_nature_depense"(f.nature) AND f.etat = 'regle' | montant => f.montant))::bigint AS reglees,
           (@somme_filtre(partage.depensesEngagees ; "FUNC_MQ_nature_depense"(f.nature) AND f.etat = 'engage' | montant => f.montant))::bigint AS engagees,
           (@somme_filtre(partage.depensesPrevues ; "FUNC_MQ_nature_depense"(f.nature) AND f.etat = 'prevu' | montant => f.montant))::bigint AS prevues,
           (count(f.rang) FILTER (WHERE f.retard))::integer AS retards,
           coalesce(sum(f.montant) FILTER (WHERE f.retard), 0)::bigint AS en_retard,
           (@somme_filtre(partage.projetsRegles ; f.projet IS NOT NULL AND f.etat = 'regle' AND "FUNC_MQ_nature_depense"(f.nature) | montant => f.montant))::bigint AS projets
    FROM perimetres p
    CROSS JOIN rangs r
    LEFT JOIN flux f ON f.rang = r.rang
      AND (p.code = 'tout' OR (p.code = 'hors_projets' AND f.projet IS NULL) OR (p.projet IS NOT NULL AND f.projet IS DISTINCT FROM p.projet))
    GROUP BY p.code, p.projet, r.rang, r.cle, r.debut, r.fin, r.phase
  )
  SELECT s.cle || '|' || s.code, s.cle, s.code, s.projet, s.debut, s.fin, s.phase,
         s.fin - s.debut + 1, greatest(0, least(jour, s.fin) - s.debut + 1), greatest(0, s.fin - greatest(jour, s.debut - 1)),
         EXISTS (SELECT 1 FROM clos WHERE clos.cle = s.cle),
         s.recus, s.attendus, s.reglees, s.engagees, s.prevues, t.depenses,
         (@formule(budget.solde | entrees => s.recus, charges => s.reglees))::bigint,
         (@formule(budget.solde | entrees => s.attendus, charges => t.depenses))::bigint, s.retards, s.en_retard, s.projets
  FROM sommes s
  CROSS JOIN LATERAL (SELECT (@formule(budget.engage | paye => s.reglees, aPayer => s.engagees + s.prevues))::bigint AS depenses) t
  ORDER BY s.code, s.rang
  $q$, '19-budget-partage.sql');

CALL "M_PROC_declarer_procedure"('MB', 'partage_cycles', 120, '19-budget-partage.sql', p_lecture => 'partageCycles', p_enregistrer => false);

-- Chaque poste dans chaque cycle, du premier au suivant du cycle lu : prévu, engagé, réglé, plafond du mois, marge, et le
-- montant du cycle d'avant pour expliquer un dépassement. Un poste sans plafond reste listé (lien facultatif). Les flux sans poste sont réunis sous « sans-poste ».
CALL "M_PROC_declarer_traitement"('FUNC_MB_partage_postes', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "posteId" text, nom text, sens text, groupe text, ordre integer, "prevuCents" bigint, "engageCents" bigint,
               "regleCents" bigint, "totalCents" bigint, "plafondCents" bigint, "margeCents" bigint, "depassementCents" bigint,
               niveau text, nombre integer, "precedentCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.frequence, k.premier, k.courant FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  postes AS (
    SELECT k.id, k.label AS nom, "FUNC_MB_partage_sens"(k.direction) AS sens, k."group" AS groupe, k."order" AS ordre, p."capCents" AS plafond
    FROM "MB_cost_centers" k
    LEFT JOIN LATERAL "M_EXT_2_plafonds"(profil, k."budgetId") p ON p.ref = k.id
    WHERE k.user_id = profil AND k.shared
    UNION ALL SELECT 'sans-poste', NULL, 'depense', NULL, 999, NULL
  ),
  flux AS (
    SELECT f.rang, coalesce(f."posteId", 'sans-poste') AS poste, f.etat, sum(f."montantCents")::bigint AS montant, count(f.id)::integer AS nombre
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_MQ_paiement_cycle"(f.source) AND ("FUNC_MQ_nature_depense"(f.nature) OR (f."posteId" IS NOT NULL AND "FUNC_MQ_nature_revenu"(f.nature)))
    GROUP BY f.rang, coalesce(f."posteId", 'sans-poste'), f.etat
  ),
  sommes AS (
    SELECT r.rang, p.id, p.nom, p.sens, p.groupe, p.ordre, p.plafond,
           (@somme_filtre(partage.depensesPrevues ; f.etat = 'prevu' | montant => f.montant))::bigint AS prevu,
           (@somme_filtre(partage.depensesEngagees ; f.etat = 'engage' | montant => f.montant))::bigint AS engage,
           (@somme_filtre(partage.depensesReglees ; f.etat = 'regle' | montant => f.montant))::bigint AS regle,
           coalesce(sum(f.nombre), 0)::integer AS nombre
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.courant + 1) AS r(rang)
    CROSS JOIN postes p
    LEFT JOIN flux f ON (f.rang, f.poste) = (r.rang, p.id)
    GROUP BY r.rang, p.id, p.nom, p.sens, p.groupe, p.ordre, p.plafond
  ),
  suivis AS (
    SELECT s.rang, s.id, s.nom, s.sens, s.groupe, s.ordre, s.plafond, s.prevu, s.engage, s.regle, t.total, s.nombre,
           lag(t.total) OVER (PARTITION BY s.id ORDER BY s.rang) AS precedent
    FROM sommes s
    CROSS JOIN LATERAL (SELECT (@formule(budget.engage | paye => s.regle, aPayer => s.engage + s.prevu))::bigint AS total) t
  )
  SELECT "M_FUNC_periode_cle"(s.rang, c.ancrage, c.frequence) || '|' || s.id, "M_FUNC_periode_cle"(s.rang, c.ancrage, c.frequence), nullif(s.id, 'sans-poste'), s.nom, s.sens, s.groupe, s.ordre,
         s.prevu, s.engage, s.regle, s.total, s.plafond,
         (@formule(budget.marge | plafond => s.plafond, paye => s.regle, aPayer => s.engage + s.prevu))::bigint,
         (@formule(budget.depassementPaye | plafond => s.plafond, paye => s.total))::bigint,
         "M_FUNC_jauge_niveau"(s.plafond, s.total,
           coalesce((jg.j ->> 'mid')::integer, 50),
           coalesce((jg.j ->> 'high')::integer, 75),
           coalesce((jg.j ->> 'near')::integer, 90)),
         s.nombre, s.precedent
  FROM suivis s
  CROSS JOIN c
  CROSS JOIN LATERAL (SELECT "M_FUNC_reglage"('seuil.jauges', profil) AS j) jg
  WHERE s.total > 0 OR coalesce(s.precedent, 0) > 0 OR s.plafond IS NOT NULL
  $q$, '19-budget-partage.sql');

CALL "M_PROC_declarer_procedure"('MB', 'partage_postes', 130, '19-budget-partage.sql', p_lecture => 'partagePostes', p_enregistrer => false);

-- Chaque membre dans chaque cycle, du premier au cycle lu : ce qu'il doit au budget (sur tout le cycle, et sur le seul
-- réglé), ce qu'il a versé au pot, payé de sa poche ou remboursé. Le solde ne regarde que l'argent réellement sorti ; son
-- cumul depuis le premier cycle dit qui est en avance et qui doit encore. L'argent de poche reste à part.
-- Dans un cycle clos, la part due est celle de sa clôture : changer une clé ou un revenu ensuite ne la modifie pas.
CALL "M_PROC_declarer_traitement"('FUNC_MB_partage_membres', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "membreId" text, "attenduCents" bigint, "attenduRegleCents" bigint, "verseCents" bigint,
               "payeCents" bigint, "rembourseCents" bigint, "apporteCents" bigint, "ecartCents" bigint, "soldeCents" bigint,
               "cumulCents" bigint, "revenusCents" bigint, "pocheCents" bigint, "pocheDepenseCents" bigint, "pocheResteCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.lien, k.ancrage, k.frequence, k.premier, k.courant, k.cle FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  base AS (
    SELECT r.rang, b.id, coalesce(b."pocketMoneyCents", 0) AS poche,
           CASE WHEN c.cle = 'montant_fixe' AND b.contributes IS TRUE AND "FUNC_MB_participant_actif"(b.status) THEN coalesce(b."fixedShareCents", 0) ELSE 0 END AS fixe
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.courant) AS r(rang)
    JOIN "MB_budget_participants" b ON b.user_id = profil AND NOT "FUNC_MB_participant_invite"(b.status)
  ),
  dus AS (
    SELECT p.rang, p."membreId" AS membre, sum(p."partCents")::bigint AS tout,
           coalesce(sum(p."partCents") FILTER (WHERE p.etat = 'regle'), 0)::bigint AS regle
    FROM "FUNC_MB_partage_parts_dues"(profil, jour) p
    GROUP BY p.rang, p."membreId"
  ),
  apports AS (
    SELECT f.rang, x.membre,
           (@somme(partage.verse | montant => x.verse))::bigint AS verse, sum(x.paye)::bigint AS paye, sum(x.rembourse)::bigint AS rembourse,
           sum(x.revenu)::bigint AS revenu, sum(x.poche)::bigint AS poche
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    CROSS JOIN LATERAL (
      SELECT f."payeurId" AS membre, f."montantCents" AS verse, 0::bigint AS paye, 0::bigint AS rembourse, 0::bigint AS revenu, 0::bigint AS poche
      WHERE "FUNC_MQ_nature_versement"(f.nature) AND f."projetId" IS NULL
      UNION ALL SELECT f."payeurId", 0, f."montantCents", 0, 0, 0
      WHERE "FUNC_MQ_nature_depense"(f.nature) AND NOT f.prive AND "FUNC_MQ_paiement_cycle"(f.source)
      UNION ALL SELECT f."payeurId", 0, 0, f."montantCents", 0, 0 WHERE "FUNC_MQ_nature_remboursement"(f.nature)
      UNION ALL SELECT f."beneficiaireId", 0, 0, -f."montantCents", 0, 0 WHERE "FUNC_MQ_nature_remboursement"(f.nature)
      UNION ALL SELECT f."beneficiaireId", 0, 0, 0, f."montantCents", 0 WHERE "FUNC_MQ_nature_revenu"(f.nature)
      UNION ALL SELECT f."membreId", 0, 0, 0, 0, f."montantCents" WHERE f.prive AND "FUNC_MQ_nature_depense"(f.nature)
    ) x
    WHERE f.etat = 'regle' AND x.membre IS NOT NULL
    GROUP BY f.rang, x.membre
  ),
  figes AS (
    SELECT "M_FUNC_cle_rang"(h."periodKey", c.ancrage, c.frequence) AS rang, l."participantId" AS membre, l."dueCents" AS attendu, l."dueRealizedCents" AS attendu_regle
    FROM c
    JOIN "M_closures" h ON (h.user_id, h."cycleLinkId") = (profil, c.lien)
    JOIN "MB_budget_closure_dues" l ON (l.user_id, l."closureId") = (profil, h.id)
  ),
  lignes AS (
    SELECT b.rang, b.id, b.poche, coalesce(g.attendu, (@formule(partage.partAttendue | fixe => b.fixe, parts => coalesce(d.tout, 0)))::bigint) AS attendu,
           coalesce(g.attendu_regle, (@formule(partage.partAttendue | fixe => b.fixe, parts => coalesce(d.regle, 0)))::bigint) AS attendu_regle,
           coalesce(a.verse, 0) AS verse, coalesce(a.paye, 0) AS paye, coalesce(a.rembourse, 0) AS rembourse,
           coalesce(a.revenu, 0) AS revenu, coalesce(a.poche, 0) AS poche_depense
    FROM base b
    LEFT JOIN dus d ON (d.rang, d.membre) = (b.rang, b.id)
    LEFT JOIN apports a ON (a.rang, a.membre) = (b.rang, b.id)
    LEFT JOIN figes g ON (g.rang, g.membre) = (b.rang, b.id)
  )
  SELECT "M_FUNC_periode_cle"(l.rang, c.ancrage, c.frequence) || '|' || l.id, "M_FUNC_periode_cle"(l.rang, c.ancrage, c.frequence), l.id, l.attendu, l.attendu_regle, l.verse, l.paye, l.rembourse,
         t.apporte, (@formule(partage.ecartDuMembre | apporte => t.apporte, attendu => l.attendu))::bigint, t.solde,
         (sum(t.solde) OVER (PARTITION BY l.id ORDER BY l.rang))::bigint, l.revenu, l.poche, l.poche_depense,
         (@formule(partage.pocheReste | poche => l.poche, depense => l.poche_depense))::bigint
  FROM lignes l
  CROSS JOIN c
  CROSS JOIN LATERAL (SELECT (@formule(partage.apporte | verse => l.verse, paye => l.paye, rembourse => l.rembourse))::bigint AS apporte) a
  CROSS JOIN LATERAL (SELECT a.apporte, (@formule(partage.ecartDuMembre | apporte => a.apporte, attendu => l.attendu_regle))::bigint AS solde) t
  $q$, '19-budget-partage.sql');

CALL "M_PROC_declarer_procedure"('MB', 'partage_membres', 140, '19-budget-partage.sql', p_lecture => 'partageMembres', p_enregistrer => false);

-- Équilibrage à la fin de chaque cycle : qui doit combien, et à qui. Un membre en retard rend à un membre en avance ; ce
-- qui reste va au pot commun ou en vient (`deId` ou `versId` vide). Chaque file est rangée de bout en bout et les
-- tranches qui se recouvrent donnent les paiements : au plus un de moins que le nombre de participants.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_equilibre"(profil text, jour date)
RETURNS TABLE (id text, cycle text, "deId" text, "versId" text, "montantCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH soldes AS (SELECT m.cycle, m."membreId" AS qui, m."cumulCents" AS solde FROM "FUNC_MB_partage_membres"(profil, jour) m),
  positions AS (
    SELECT s.cycle, s.qui, s.solde, 1 AS ordre FROM soldes s
    UNION ALL SELECT s.cycle, NULL, -sum(s.solde)::bigint, 2 FROM soldes s GROUP BY s.cycle
  ),
  files AS (
    SELECT p.cycle, p.qui, (p.solde > 0) AS avance, abs(p.solde) AS montant,
           sum(abs(p.solde)) OVER (PARTITION BY p.cycle, p.solde > 0 ORDER BY p.ordre, abs(p.solde) DESC, p.qui) AS jusqua
    FROM positions p
    WHERE p.solde <> 0
  )
  SELECT d.cycle || '|' || coalesce(d.qui, 'pot') || '>' || coalesce(a.qui, 'pot'), d.cycle, d.qui, a.qui,
         (least(d.jusqua, a.jusqua) - greatest(d.jusqua - d.montant, a.jusqua - a.montant))::bigint
  FROM files d
  JOIN files a ON a.cycle = d.cycle AND a.avance AND a.jusqua > d.jusqua - d.montant AND a.jusqua - a.montant < d.jusqua
  WHERE NOT d.avance $$;

CALL "M_PROC_declarer_procedure"('MB', 'partage_equilibre', 150, '19-budget-partage.sql', p_lecture => 'partageEquilibre', p_enregistrer => false);

-- Bilan de chaque année civile, d'après le début des cycles : ce qui a été reçu, dépensé et consacré aux projets, le
-- résultat, et combien de cycles sont clos. Un cycle à venir ne compte pas.
CREATE OR REPLACE FUNCTION "FUNC_MB_partage_annees"(profil text, jour date)
RETURNS TABLE (id text, cycles integer, "cyclesClos" integer, "revenusCents" bigint, "depensesCents" bigint, "projetsCents" bigint, "soldeCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT to_char(c.debut, 'YYYY'), count(c.cle)::integer, (count(c.cle) FILTER (WHERE c.clos))::integer, sum(c."revenusRecusCents")::bigint,
         sum(c."depensesRegleesCents")::bigint, sum(c."projetsReglesCents")::bigint, sum(c."soldeRealiseCents")::bigint
  FROM "FUNC_MB_partage_cycles"(profil, jour) c
  WHERE c.perimetre = 'tout' AND c.phase <> 'futur'
  GROUP BY to_char(c.debut, 'YYYY') $$;

CALL "M_PROC_declarer_procedure"('MB', 'partage_annees', 160, '19-budget-partage.sql', p_lecture => 'partageAnnees', p_enregistrer => false);

-- Épargne partagée à la fin de chaque cycle, du premier au cycle lu : les écritures, moins les dépenses de projets payées
-- par elle. Une telle dépense n'est écrite qu'une fois, dans les mouvements. Le libre est ce qui reste après les sommes
-- placées sur un objectif ; une application qui réserve de l'épargne pour ses projets la retire encore. L'épargne de départ
-- compte dans le stock, pas dans ce qui a été mis de côté pendant le cycle.
CALL "M_PROC_declarer_traitement"('FUNC_PT_partage_epargne', 'profil text, jour date',
  $r$TABLE (id text, courant boolean, "stockCents" bigint, "variationCents" bigint, "epargneCents" bigint, "projetsCents" bigint,
               "affecteCents" bigint, "libreCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.frequence, k.premier, k.courant FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  entrees AS (
    SELECT greatest(c.premier, "M_FUNC_periode_rang"(e.date, c.ancrage, c.frequence)) AS rang, e."amountCents" AS epargne,
           0::bigint AS projet, e."goalId" AS objectif, "FUNC_PT_origine_depart"(e.origin) AS depart
    FROM "PT_capitalizations" e CROSS JOIN c
    WHERE e.user_id = profil AND e.shared AND e.date <= $2
    UNION ALL
    SELECT greatest(c.premier, f.rang), 0, f."montantCents", NULL, false
    FROM "FUNC_MB_partage_flux"(profil, jour) f CROSS JOIN c
    WHERE "FUNC_MQ_nature_depense"(f.nature) AND "FUNC_MQ_paiement_patrimoine"(f.source) AND f.etat = 'regle'
  ),
  cycles AS (
    SELECT r.rang, r.rang = c.courant AS courant, coalesce(sum(e.epargne), 0)::bigint AS epargne, coalesce(sum(e.projet), 0)::bigint AS projet,
           (@somme_filtre(partage.place ; e.objectif IS NOT NULL | montant => e.epargne))::bigint AS affecte,
           coalesce(sum(e.epargne) FILTER (WHERE e.depart), 0)::bigint AS depart
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.courant) AS r(rang)
    LEFT JOIN entrees e ON e.rang = r.rang
    GROUP BY r.rang, c.courant
  ),
  cumuls AS (
    SELECT y.rang, y.courant, y.epargne, y.depart, y.projet, (sum(y.epargne - y.projet) OVER w)::bigint AS stock, (sum(y.affecte) OVER w)::bigint AS affecte
    FROM cycles y
    WINDOW w AS (ORDER BY y.rang)
  )
  SELECT "M_FUNC_periode_cle"(u.rang, c.ancrage, c.frequence), u.courant, u.stock,
         (@formule(partage.variation | epargne => u.epargne, projets => u.projet))::bigint, u.epargne - u.depart, u.projet, u.affecte,
         (@formule(partage.epargneLibre | stock => u.stock, place => u.affecte))::bigint
  FROM cumuls u
  CROSS JOIN c
  $q$, '19-budget-partage.sql');

CALL "M_PROC_declarer_procedure"('PT', 'partage_epargne', 40, '19-budget-partage.sql', p_lecture => 'partageEpargne', p_enregistrer => false);

-- Objectifs d'épargne : ce qui est déjà placé, ce qu'il reste, et l'effort par mois pour tenir la date.
CALL "M_PROC_declarer_traitement"('FUNC_PT_partage_objectifs', 'profil text, jour date',
  $r$TABLE (id text, "placeCents" bigint, "resteCents" bigint, avancement integer, "moisRestants" integer, "effortMensuelCents" bigint, "delaiPasse" boolean)$r$,
  $q$
  SELECT o.id, x.place, greatest(0, o."targetTodayCents" - x.place), least(100, greatest(0, floor(100.0 * x.place / o."targetTodayCents")))::integer, m.mois,
         CASE WHEN o.date IS NOT NULL THEN ceil(greatest(0, o."targetTodayCents" - x.place)::numeric / greatest(1, m.mois))::bigint END,
         coalesce(o.date < jour AND x.place < o."targetTodayCents", false)
  FROM "PT_life_goals" o
  CROSS JOIN LATERAL (SELECT (@somme(partage.place | montant => e."amountCents"))::bigint AS place FROM "PT_capitalizations" e
                      WHERE (e.user_id, e."goalId") = (profil, o.id) AND e.shared AND e.date <= $2) x
  CROSS JOIN LATERAL (SELECT greatest(0, "M_FUNC_mois_ecoules"(jour, o.date)) AS mois) m
  WHERE o.user_id = profil AND o.shared
  $q$, '19-budget-partage.sql');

CALL "M_PROC_declarer_procedure"('PT', 'partage_objectifs', 50, '19-budget-partage.sql', p_lecture => 'partageObjectifs', p_enregistrer => false);

-- Détail du patrimoine partagé (Évolution A) : sépare liquidités partagées (stock courant de l'épargne partagée)
-- et valeur actuelle des actifs patrimoniaux rattachés à ce patrimoine partagé. Autonome vis-à-vis de 02-lectures.sql
-- pour permettre une installation modulaire N1+N2 sans application N3.
CREATE OR REPLACE FUNCTION "FUNC_PT_partage_detail"(profil text, jour date)
RETURNS TABLE (id text, "liquiditesCents" bigint, "activeAssetCount" integer, "disposedAssetCount" integer,
               "actifsAcquisitionCents" bigint, "actifsValeurActuelleCents" bigint, "actifsEcartValeurCents" bigint,
               "actifsPartPatrimoineCents" bigint, "actifsPartBudgetCents" bigint, "patrimoineTotalCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH last_val AS (
    SELECT DISTINCT ON (v."assetId") v."assetId", v."valuationDate", v."valueCents"
    FROM "PT_asset_valuations" v
    WHERE v.user_id = profil AND v."valuationDate" <= jour
    ORDER BY v."assetId", v."valuationDate" DESC, v.ord DESC, v.id DESC
  ),
  evalue AS (
    SELECT a."patrimoineId", a.status, a."acquisitionValueCents",
           coalesce(a."patrimoineContributionCents", 0)::bigint AS part_pat,
           coalesce(a."budgetContributionCents", 0)::bigint AS part_bud,
           CASE WHEN a.status = 'disposed' THEN 0::bigint
                ELSE "M_FUNC_valeur_actif"(
                  coalesce(lv."valueCents", a."acquisitionValueCents"),
                  coalesce(lv."valuationDate", a."acquisitionDate"),
                  jour,
                  coalesce(a."annualRateBps", round("M_FUNC_reglage_nombre"('patrimoine.tauxActif.' || a."assetType") * 100)::integer, 0),
                  coalesce(a."valuationMethod", "M_FUNC_reglage"('patrimoine.methodeValorisationActifs') #>> '{}', 'compound'),
                  coalesce(a."residualValueCents", 0)::bigint
                ) END AS valeur_courante
    FROM "PT_assets" a
    LEFT JOIN last_val lv ON lv."assetId" = a.id
    WHERE a.user_id = profil
  ),
  a AS (
    SELECT x."patrimoineId",
           count(*) FILTER (WHERE x.status = 'active')::integer AS nb_actifs,
           count(*) FILTER (WHERE x.status = 'disposed')::integer AS nb_cedes,
           coalesce(sum(x."acquisitionValueCents") FILTER (WHERE x.status = 'active'), 0)::bigint AS acq,
           coalesce(sum(x.valeur_courante) FILTER (WHERE x.status = 'active'), 0)::bigint AS val_act,
           coalesce(sum(x.part_pat) FILTER (WHERE x.status = 'active'), 0)::bigint AS part_pat,
           coalesce(sum(x.part_bud) FILTER (WHERE x.status = 'active'), 0)::bigint AS part_bud
    FROM evalue x
    GROUP BY x."patrimoineId"
  ),
  liq AS (
    SELECT e."stockCents" AS stock
    FROM "FUNC_PT_partage_epargne"(profil, jour) e
    WHERE e.courant
    LIMIT 1
  )
  SELECT p.id, coalesce(l.stock, 0)::bigint,
         coalesce(a.nb_actifs, 0)::integer,
         coalesce(a.nb_cedes, 0)::integer,
         coalesce(a.acq, 0)::bigint,
         coalesce(a.val_act, 0)::bigint,
         (coalesce(a.val_act, 0) - coalesce(a.acq, 0))::bigint,
         coalesce(a.part_pat, 0)::bigint,
         coalesce(a.part_bud, 0)::bigint,
         (coalesce(l.stock, 0) + coalesce(a.val_act, 0))::bigint
  FROM "PT_patrimoines" p
  LEFT JOIN liq l ON true
  LEFT JOIN a ON a."patrimoineId" = p.id
  WHERE p.user_id = profil AND p.shared IS TRUE $$;

CALL "M_PROC_declarer_procedure"('PT', 'partage_detail', 60, '19-budget-partage.sql', p_lecture => 'partageDetail', p_enregistrer => false);
