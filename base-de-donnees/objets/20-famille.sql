-- Budget Famille (section FB_) : filtres d'état, cadre du foyer, échéances et répartition entre les membres.
-- Toutes les fonctions lisent la partition du compte qui héberge le foyer (`profil`). `jour` est la date de lecture : un
-- règlement daté après elle compte encore comme une prévision, ce qui donne le récapitulatif à une date passée.

CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_membre_actif', 'statut', 'FB_membres', 'statut', 'actif');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_role_parent', 'role', 'FB_membres', 'role', 'parent');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_mouvement_compte', 'statut', 'FB_mouvements', 'statut', 'compte');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_mouvement_regle', 'statut', 'FB_mouvements', 'statut', 'regle');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_nature_depense', 'nature', 'FB_mouvements', 'nature', 'depense');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_nature_revenu', 'nature', 'FB_mouvements', 'nature', 'revenu');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_nature_versement', 'nature', 'FB_mouvements', 'nature', 'versement');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_nature_remboursement', 'nature', 'FB_mouvements', 'nature', 'remboursement');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_source_cycle', 'source', 'FB_mouvements', 'source', 'cycle');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_source_patrimoine', 'source', 'FB_mouvements', 'source', 'patrimoine');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_source_cagnotte', 'source', 'FB_mouvements', 'source', 'cagnotte');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_projet_libere', 'statut', 'FB_projets', 'statut', 'libere');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_lot_clos', 'statut', 'FB_lots', 'statut', 'clos');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_sujet_ouvert', 'statut', 'FB_sujets', 'statut', 'ouvert');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_option_en_lice', 'statut', 'FB_options', 'statut', 'en_lice');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_option_retenue', 'statut', 'FB_options', 'statut', 'retenue');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_depassement_accorde', 'statut', 'FB_depassements', 'statut', 'accorde');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_depassement_en_attente', 'statut', 'FB_depassements', 'statut', 'en_attente');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_jalon_fait', 'statut', 'FB_jalons', 'statut', 'fait');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_objectif_actif', 'statut', 'FB_objectifs', 'statut', 'actif');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_origine_depart', 'origine', 'FB_ecritures_patrimoine', 'origine', 'depart');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_photo_cloture', 'type', 'FB_photos', 'type', 'cloture');

-- Le cadre du foyer : son ancrage, la clé commune, et les rangs du premier cycle, du cycle de la date lue et du dernier
-- cycle regardé (douze mois plus loin), et celui du premier cycle encore ouvert : les cycles se ferment dans l'ordre, et
-- plus rien n'est attendu dans un cycle clos. Aucune ligne tant que le compte n'a pas de foyer.
CREATE OR REPLACE FUNCTION "FUNC_FB_cadre"(profil text, jour date)
RETURNS TABLE (ancrage integer, cle text, premier integer, courant integer, dernier integer, ouvert integer)
LANGUAGE sql STABLE ROWS 1 AS $$
  SELECT f.ancrage, f.cle, c.premier, greatest(c.premier, c.courant), greatest(c.premier, c.courant) + 12,
         coalesce((SELECT max("M_FUNC_periode_rang"(h."cycleDebut", f.ancrage)) + 1 FROM "FB_photos" h
                   WHERE h.user_id = profil AND "FUNC_FB_photo_cloture"(h.type)), c.premier)
  FROM "FB_foyers" f
  CROSS JOIN LATERAL (SELECT "M_FUNC_periode_rang"(f.demarrage, f.ancrage) AS premier,
                             "M_FUNC_periode_rang"(jour, f.ancrage) AS courant) c
  WHERE f.user_id = profil $$;

-- Les flux du foyer, du premier au dernier cycle regardé : les mouvements saisis (ni écartés, ni annulés) et les
-- occurrences des échéances régulières qui n'ont pas encore de mouvement. Trois états, jamais deux à la fois :
-- « regle » (payé à la date lue), « engage » (saisi, pas encore payé), « prevu » (attendu d'une échéance régulière).
-- Le cycle d'un flux réglé est celui de son imputation ; sinon, celui de sa date prévue.
CREATE OR REPLACE FUNCTION "FUNC_FB_flux"(profil text, jour date)
RETURNS TABLE (id text, "mouvementId" text, "serieId" text, nature text, libelle text, etat text, "montantCents" bigint,
               "montantPrevuCents" bigint, "datePrevue" date, "datePaiement" date, "dateCompte" date, rang integer,
               "posteId" text, "payeurId" text, "beneficiaireId" text, "membreId" text, regle text, prive boolean,
               "projetId" text, "lotId" text, source text, retard boolean)
LANGUAGE sql STABLE AS $$
  WITH saisis AS (
    SELECT m.id, m."serieId", m.nature, m.libelle, m."montantCents", m."montantRegleCents", m."datePrevue", m."datePaiement",
           m."dateImputation", m."posteId", m."payeurId", m."beneficiaireId", m."membreId", m.regle,
           coalesce(m.prive, false) AS prive, m."projetId", m."lotId", m.source,
           ("FUNC_FB_mouvement_regle"(m.statut) AND coalesce(m."datePaiement" <= jour, false)) AS paye
    FROM "FB_mouvements" m
    WHERE m.user_id = profil AND "FUNC_FB_mouvement_compte"(m.statut)
  ),
  flux AS (
    SELECT s.id, s.id AS mouvement, s."serieId" AS serie, s.nature, s.libelle, CASE WHEN s.paye THEN 'regle' ELSE 'engage' END AS etat,
           CASE WHEN s.paye THEN s."montantRegleCents" ELSE s."montantCents" END AS montant, s."montantCents" AS prevu,
           s."datePrevue" AS du, CASE WHEN s.paye THEN s."datePaiement" END AS paiement,
           CASE WHEN s.paye THEN s."dateImputation" ELSE s."datePrevue" END AS compte,
           s."posteId", s."payeurId", s."beneficiaireId", s."membreId", s.regle, s.prive, s."projetId", s."lotId", s.source
    FROM saisis s
    UNION ALL
    SELECT r.id || '@' || to_char(o.du, 'YYYY-MM-DD'), NULL, r.id, r.sens, r.libelle, 'prevu', r."montantCents", r."montantCents",
           o.du, NULL, o.du, r."posteId", r."payeurId", CASE WHEN r.sens = 'recette' THEN r."membreId" END, r."membreId", NULL,
           false, NULL, NULL, 'cycle'
    FROM "FB_series" r
    CROSS JOIN "FUNC_FB_cadre"(profil, jour) c
    CROSS JOIN LATERAL "M_FUNC_occurrences"(r.debut, r.cadence, r.fin, "M_FUNC_periode_debut"(c.ouvert, c.ancrage),
                                            "M_FUNC_periode_fin"(c.dernier, c.ancrage)) AS o(du)
    WHERE r.user_id = profil AND r.arretee IS NOT TRUE
      AND NOT EXISTS (SELECT 1 FROM "FB_mouvements" m WHERE (m.user_id, m."serieId", m.occurrence) = (profil, r.id, o.du))
  )
  SELECT f.id, f.mouvement, f.serie, f.nature, f.libelle, f.etat, f.montant, f.prevu, f.du, f.paiement, f.compte,
         "M_FUNC_periode_rang"(f.compte, c.ancrage), f."posteId", f."payeurId", f."beneficiaireId", f."membreId", f.regle,
         f.prive, f."projetId", f."lotId", f.source, (f.etat <> 'regle' AND f.du < jour)
  FROM flux f
  CROSS JOIN "FUNC_FB_cadre"(profil, jour) c $$;

-- Les quotes-parts de chaque membre qui contribue, par règle. Une règle est celle d'un poste (`poste:<id>`), du foyer
-- (`foyer`), un choix fait sur un mouvement (`cle:<règle>`) ou la charge d'un seul membre (`membre:<id>`). Une clé sans
-- donnée exploitable (aucun revenu déclaré, aucun pourcentage) partage à parts égales. Au montant fixe, les dépenses ne
-- se partagent pas : chacun doit son montant du mois.
CREATE OR REPLACE FUNCTION "FUNC_FB_quotas"(profil text)
RETURNS TABLE (cle text, "membreId" text, quota numeric)
LANGUAGE sql STABLE AS $$
  WITH m AS (
    SELECT b.id, coalesce(b."revenuMensuelCents", 0)::numeric AS revenu
    FROM "FB_membres" b
    WHERE b.user_id = profil AND "FUNC_FB_membre_actif"(b.statut) AND b.contribue IS TRUE
  ),
  regles AS (
    SELECT 'foyer'::text AS cle, f.cle AS regle, NULL::text AS poste FROM "FB_foyers" f WHERE f.user_id = profil
    UNION ALL
    SELECT 'poste:' || p.id, coalesce(p.regle, f.cle), CASE WHEN p.regle IS NOT NULL THEN p.id END
    FROM "FB_postes" p
    JOIN "FB_foyers" f ON f.user_id = profil
    WHERE p.user_id = profil
    UNION ALL
    SELECT 'cle:' || x.regle, x.regle, NULL FROM (VALUES ('parts_egales'), ('prorata'), ('pourcentages')) AS x(regle)
  ),
  poids AS (
    SELECT r.cle, r.regle, m.id AS membre,
           CASE r.regle WHEN 'prorata' THEN m.revenu
                        WHEN 'pourcentages' THEN coalesce(propre.part, commune.part, 0)
                        ELSE 1 END AS poids
    FROM regles r
    CROSS JOIN m
    LEFT JOIN "FB_parts" propre ON (propre.user_id, propre."posteId", propre."membreId") = (profil, r.poste, m.id)
    LEFT JOIN "FB_parts" commune ON (commune.user_id, commune."membreId") = (profil, m.id) AND commune."posteId" IS NULL AND r.poste IS NULL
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
  SELECT 'membre:' || b.id, b.id, 1::numeric FROM "FB_membres" b WHERE b.user_id = profil $$;

-- La part de chaque membre dans chaque dépense commune du cycle. Un revenu commun (sans bénéficiaire) réduit d'autant les
-- parts à verser. L'arrondi au centime suit les plus forts restes : la somme des parts est exactement le montant.
CREATE OR REPLACE FUNCTION "FUNC_FB_parts_dues"(profil text, jour date)
RETURNS TABLE ("fluxId" text, rang integer, etat text, "membreId" text, "partCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH communs AS (
    SELECT f.id, f.rang, f.etat, f."montantCents" AS montant, CASE WHEN "FUNC_FB_nature_depense"(f.nature) THEN 1 ELSE -1 END AS signe,
           CASE WHEN f.regle = 'personnel' THEN 'membre:' || f."membreId"
                WHEN f.regle IS NOT NULL THEN 'cle:' || f.regle
                WHEN f."posteId" IS NOT NULL THEN 'poste:' || f."posteId"
                ELSE 'foyer' END AS cle
    FROM "FUNC_FB_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_FB_source_cycle"(f.source)
      AND ("FUNC_FB_nature_depense"(f.nature) OR ("FUNC_FB_nature_revenu"(f.nature) AND f."beneficiaireId" IS NULL))
  ),
  parts AS (
    SELECT c.id, c.rang, c.etat, c.signe, q."membreId", c.montant, q.quota, floor(c.montant * q.quota)::bigint AS plancher,
           c.montant * q.quota - floor(c.montant * q.quota) AS reste, (sum(q.quota) OVER (PARTITION BY c.id) > 0) AS partage
    FROM communs c
    JOIN "FUNC_FB_quotas"(profil) q ON q.cle = c.cle
  ),
  rangees AS (
    SELECT p.id, p.rang, p.etat, p.signe, p."membreId", p.plancher, p.partage,
           row_number() OVER (PARTITION BY p.id ORDER BY p.reste DESC, p."membreId") AS place,
           p.montant - sum(p.plancher) OVER (PARTITION BY p.id) AS centimes
    FROM parts p
  )
  SELECT r.id, r.rang, r.etat, r."membreId", (r.signe * (r.plancher + CASE WHEN r.partage AND r.place <= r.centimes THEN 1 ELSE 0 END))::bigint
  FROM rangees r $$;

-- Échéances du foyer : chaque flux prêt à afficher, avec le nom de son poste, de son projet et de son lot. Ces liens sont
-- facultatifs : le flux reste listé sans eux.
CREATE OR REPLACE FUNCTION "FUNC_FB_echeances"(profil text, jour date)
RETURNS TABLE (id text, "mouvementId" text, "serieId" text, nature text, libelle text, etat text, "montantCents" bigint,
               "montantPrevuCents" bigint, "datePrevue" date, "datePaiement" date, "dateCompte" date, cycle text,
               "posteId" text, "posteNom" text, "payeurId" text, "beneficiaireId" text, "membreId" text, prive boolean,
               "projetId" text, "projetTitre" text, "lotId" text, "lotNom" text, source text, retard boolean)
LANGUAGE sql STABLE AS $$
  SELECT f.id, f."mouvementId", f."serieId", f.nature, f.libelle, f.etat, f."montantCents", f."montantPrevuCents", f."datePrevue",
         f."datePaiement", f."dateCompte", "M_FUNC_periode_cle"(f.rang), f."posteId", p.nom, f."payeurId", f."beneficiaireId",
         f."membreId", f.prive, f."projetId", j.titre, f."lotId", l.nom, f.source, f.retard
  FROM "FUNC_FB_flux"(profil, jour) f
  LEFT JOIN "FB_postes" p ON (p.user_id, p.id) = (profil, f."posteId")
  LEFT JOIN "FB_projets" j ON (j.user_id, j.id) = (profil, f."projetId")
  LEFT JOIN "FB_lots" l ON (l.user_id, l.id) = (profil, f."lotId") $$;

CALL "M_PROC_declarer_procedure"('FB', 'echeances', 10, '20-famille.sql', p_lecture => 'familleEcheances', p_enregistrer => false);

-- Synthèse de chaque cycle, pour trois périmètres : tout le foyer, hors projets, et sans un projet donné. Seul compte ce
-- que le cycle finance : ni les dépenses privées, ni celles payées par le patrimoine ou une cagnotte, ni les mouvements
-- internes (versements et remboursements). Un cycle sans flux reste listé avec des zéros.
CALL "M_PROC_declarer_traitement"('FUNC_FB_cycles', 'profil text, jour date',
  $r$TABLE (id text, cle text, perimetre text, "projetId" text, debut date, fin date, phase text, "joursTotal" integer,
               "joursEcoules" integer, "joursRestants" integer, clos boolean, "revenusRecusCents" bigint,
               "revenusAttendusCents" bigint, "depensesRegleesCents" bigint, "depensesEngageesCents" bigint,
               "depensesPrevuesCents" bigint, "depensesTotalCents" bigint, "soldeRealiseCents" bigint, "soldeProjeteCents" bigint,
               retards integer, "retardsCents" bigint, "projetsReglesCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.premier, k.courant, k.dernier FROM "FUNC_FB_cadre"(profil, jour) k),
  rangs AS (
    SELECT r.rang, "M_FUNC_periode_debut"(r.rang, c.ancrage) AS debut, "M_FUNC_periode_fin"(r.rang, c.ancrage) AS fin,
           CASE WHEN r.rang < c.courant THEN 'passe' WHEN r.rang = c.courant THEN 'courant' ELSE 'futur' END AS phase
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.dernier) AS r(rang)
  ),
  flux AS (
    SELECT f.rang, f.nature, f.etat, f."montantCents" AS montant, f."projetId" AS projet, f.retard
    FROM "FUNC_FB_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_FB_source_cycle"(f.source) AND ("FUNC_FB_nature_depense"(f.nature) OR "FUNC_FB_nature_revenu"(f.nature))
  ),
  perimetres AS (
    SELECT 'tout'::text AS code, NULL::text AS projet
    UNION ALL SELECT 'hors_projets', NULL
    UNION ALL SELECT DISTINCT 'sans:' || f.projet, f.projet FROM flux f WHERE f.projet IS NOT NULL
  ),
  sommes AS (
    SELECT p.code, p.projet, r.rang, r.debut, r.fin, r.phase,
           (@somme_filtre(famille.revenusRecus ; "FUNC_FB_nature_revenu"(f.nature) AND f.etat = 'regle' | montant => f.montant))::bigint AS recus,
           (@somme_filtre(famille.revenusAttendus ; "FUNC_FB_nature_revenu"(f.nature) | montant => f.montant))::bigint AS attendus,
           (@somme_filtre(famille.depensesReglees ; "FUNC_FB_nature_depense"(f.nature) AND f.etat = 'regle' | montant => f.montant))::bigint AS reglees,
           (@somme_filtre(famille.depensesEngagees ; "FUNC_FB_nature_depense"(f.nature) AND f.etat = 'engage' | montant => f.montant))::bigint AS engagees,
           (@somme_filtre(famille.depensesPrevues ; "FUNC_FB_nature_depense"(f.nature) AND f.etat = 'prevu' | montant => f.montant))::bigint AS prevues,
           (count(f.rang) FILTER (WHERE f.retard))::integer AS retards,
           coalesce(sum(f.montant) FILTER (WHERE f.retard), 0)::bigint AS en_retard,
           (@somme_filtre(famille.projetsRegles ; f.projet IS NOT NULL AND f.etat = 'regle' AND "FUNC_FB_nature_depense"(f.nature) | montant => f.montant))::bigint AS projets
    FROM perimetres p
    CROSS JOIN rangs r
    LEFT JOIN flux f ON f.rang = r.rang
      AND (p.code = 'tout' OR (p.code = 'hors_projets' AND f.projet IS NULL) OR (p.projet IS NOT NULL AND f.projet IS DISTINCT FROM p.projet))
    GROUP BY p.code, p.projet, r.rang, r.debut, r.fin, r.phase
  )
  SELECT "M_FUNC_periode_cle"(s.rang) || '|' || s.code, "M_FUNC_periode_cle"(s.rang), s.code, s.projet, s.debut, s.fin, s.phase,
         s.fin - s.debut + 1, greatest(0, least(jour, s.fin) - s.debut + 1), greatest(0, s.fin - greatest(jour, s.debut - 1)),
         EXISTS (SELECT 1 FROM "FB_photos" h WHERE h.user_id = profil AND "FUNC_FB_photo_cloture"(h.type) AND h."cycleCle" = "M_FUNC_periode_cle"(s.rang)),
         s.recus, s.attendus, s.reglees, s.engagees, s.prevues, t.depenses,
         (@formule(famille.soldeRealise | recus => s.recus, reglees => s.reglees))::bigint,
         (@formule(famille.soldeProjete | attendus => s.attendus, depenses => t.depenses))::bigint, s.retards, s.en_retard, s.projets
  FROM sommes s
  CROSS JOIN LATERAL (SELECT (@formule(famille.depensesTotal | reglees => s.reglees, engagees => s.engagees, prevues => s.prevues))::bigint AS depenses) t
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'cycles', 20, '20-famille.sql', p_lecture => 'familleCycles', p_enregistrer => false);

-- Chaque poste dans chaque cycle, du premier au suivant du cycle lu : prévu, engagé, réglé, plafond du mois, marge, et le
-- montant du cycle d'avant pour expliquer un dépassement. Les flux sans poste sont réunis sous « sans-poste ».
CALL "M_PROC_declarer_traitement"('FUNC_FB_postes_cycle', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "posteId" text, nom text, sens text, groupe text, ordre integer, "prevuCents" bigint, "engageCents" bigint,
               "regleCents" bigint, "totalCents" bigint, "plafondCents" bigint, "margeCents" bigint, "depassementCents" bigint,
               niveau text, nombre integer, "precedentCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.premier, k.courant FROM "FUNC_FB_cadre"(profil, jour) k),
  postes AS (
    SELECT p.id, p.nom, p.sens, p.groupe, p.ordre, p."plafondCents" AS plafond FROM "FB_postes" p WHERE p.user_id = profil
    UNION ALL SELECT 'sans-poste', NULL, 'depense', NULL, 999, NULL
  ),
  flux AS (
    SELECT f.rang, coalesce(f."posteId", 'sans-poste') AS poste, f.etat, sum(f."montantCents")::bigint AS montant, count(f.id)::integer AS nombre
    FROM "FUNC_FB_flux"(profil, jour) f
    WHERE NOT f.prive AND "FUNC_FB_source_cycle"(f.source) AND ("FUNC_FB_nature_depense"(f.nature) OR (f."posteId" IS NOT NULL AND "FUNC_FB_nature_revenu"(f.nature)))
    GROUP BY f.rang, coalesce(f."posteId", 'sans-poste'), f.etat
  ),
  sommes AS (
    SELECT r.rang, p.id, p.nom, p.sens, p.groupe, p.ordre, p.plafond,
           (@somme_filtre(famille.depensesPrevues ; f.etat = 'prevu' | montant => f.montant))::bigint AS prevu,
           (@somme_filtre(famille.depensesEngagees ; f.etat = 'engage' | montant => f.montant))::bigint AS engage,
           (@somme_filtre(famille.depensesReglees ; f.etat = 'regle' | montant => f.montant))::bigint AS regle,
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
    CROSS JOIN LATERAL (SELECT (@formule(famille.depensesTotal | reglees => s.regle, engagees => s.engage, prevues => s.prevu))::bigint AS total) t
  )
  SELECT "M_FUNC_periode_cle"(s.rang) || '|' || s.id, "M_FUNC_periode_cle"(s.rang), nullif(s.id, 'sans-poste'), s.nom, s.sens, s.groupe, s.ordre,
         s.prevu, s.engage, s.regle, s.total, s.plafond,
         (@formule(famille.margeDuPoste | plafond => s.plafond, total => s.total))::bigint,
         (@formule(famille.depassement | limite => s.plafond, total => s.total))::bigint,
         "M_FUNC_jauge_niveau"(s.plafond, s.total), s.nombre, s.precedent
  FROM suivis s
  WHERE s.total > 0 OR coalesce(s.precedent, 0) > 0 OR s.plafond IS NOT NULL
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'postes_cycle', 30, '20-famille.sql', p_lecture => 'famillePostes', p_enregistrer => false);

-- Chaque membre dans chaque cycle, du premier au cycle lu : ce qu'il doit au foyer (sur tout le cycle, et sur le seul
-- réglé), ce qu'il a versé au pot, payé de sa poche ou remboursé. Le solde ne regarde que l'argent réellement sorti ; son
-- cumul depuis le premier cycle dit qui est en avance et qui doit encore. L'argent de poche reste à part.
-- Dans un cycle clos, la part due est celle de sa clôture : changer une clé ou un revenu ensuite ne la modifie pas.
CALL "M_PROC_declarer_traitement"('FUNC_FB_membres_cycle', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "membreId" text, "attenduCents" bigint, "attenduRegleCents" bigint, "verseCents" bigint,
               "payeCents" bigint, "rembourseCents" bigint, "apporteCents" bigint, "ecartCents" bigint, "soldeCents" bigint,
               "cumulCents" bigint, "revenusCents" bigint, "pocheCents" bigint, "pocheDepenseCents" bigint, "pocheResteCents" bigint)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.premier, k.courant, k.cle FROM "FUNC_FB_cadre"(profil, jour) k),
  base AS (
    SELECT r.rang, b.id, b.contribue, coalesce(b."argentDePocheCents", 0) AS poche,
           CASE WHEN c.cle = 'montant_fixe' AND b.contribue IS TRUE AND "FUNC_FB_membre_actif"(b.statut) THEN coalesce(b."contributionFixeCents", 0) ELSE 0 END AS fixe
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.courant) AS r(rang)
    JOIN "FB_membres" b ON b.user_id = profil AND b.statut <> 'invite'
  ),
  dus AS (
    SELECT p.rang, p."membreId" AS membre, sum(p."partCents")::bigint AS tout,
           coalesce(sum(p."partCents") FILTER (WHERE p.etat = 'regle'), 0)::bigint AS regle
    FROM "FUNC_FB_parts_dues"(profil, jour) p
    GROUP BY p.rang, p."membreId"
  ),
  apports AS (
    SELECT f.rang, x.membre,
           (@somme(famille.verse | montant => x.verse))::bigint AS verse, sum(x.paye)::bigint AS paye, sum(x.rembourse)::bigint AS rembourse,
           sum(x.revenu)::bigint AS revenu, sum(x.poche)::bigint AS poche
    FROM "FUNC_FB_flux"(profil, jour) f
    CROSS JOIN LATERAL (
      SELECT f."payeurId" AS membre, f."montantCents" AS verse, 0::bigint AS paye, 0::bigint AS rembourse, 0::bigint AS revenu, 0::bigint AS poche
      WHERE "FUNC_FB_nature_versement"(f.nature) AND f."projetId" IS NULL
      UNION ALL SELECT f."payeurId", 0, f."montantCents", 0, 0, 0
      WHERE "FUNC_FB_nature_depense"(f.nature) AND NOT f.prive AND "FUNC_FB_source_cycle"(f.source)
      UNION ALL SELECT f."payeurId", 0, 0, f."montantCents", 0, 0 WHERE "FUNC_FB_nature_remboursement"(f.nature)
      UNION ALL SELECT f."beneficiaireId", 0, 0, -f."montantCents", 0, 0 WHERE "FUNC_FB_nature_remboursement"(f.nature)
      UNION ALL SELECT f."beneficiaireId", 0, 0, 0, f."montantCents", 0 WHERE "FUNC_FB_nature_revenu"(f.nature)
      UNION ALL SELECT f."membreId", 0, 0, 0, 0, f."montantCents" WHERE f.prive AND "FUNC_FB_nature_depense"(f.nature)
    ) x
    WHERE f.etat = 'regle' AND x.membre IS NOT NULL
    GROUP BY f.rang, x.membre
  ),
  figes AS (
    SELECT "M_FUNC_periode_rang"(h."cycleDebut", c.ancrage) AS rang, l.cle AS membre, l."prevuCents" AS attendu, l."engageCents" AS attendu_regle
    FROM "FB_photos" h
    CROSS JOIN c
    JOIN "FB_photo_lignes" l ON (l.user_id, l."photoId", l.bloc) = (profil, h.id, 'membre')
    WHERE h.user_id = profil AND "FUNC_FB_photo_cloture"(h.type)
  ),
  lignes AS (
    SELECT b.rang, b.id, b.poche, coalesce(g.attendu, (@formule(famille.partAttendue | fixe => b.fixe, parts => coalesce(d.tout, 0)))::bigint) AS attendu,
           coalesce(g.attendu_regle, (@formule(famille.partAttendue | fixe => b.fixe, parts => coalesce(d.regle, 0)))::bigint) AS attendu_regle,
           coalesce(a.verse, 0) AS verse, coalesce(a.paye, 0) AS paye, coalesce(a.rembourse, 0) AS rembourse,
           coalesce(a.revenu, 0) AS revenu, coalesce(a.poche, 0) AS poche_depense
    FROM base b
    LEFT JOIN dus d ON (d.rang, d.membre) = (b.rang, b.id)
    LEFT JOIN apports a ON (a.rang, a.membre) = (b.rang, b.id)
    LEFT JOIN figes g ON (g.rang, g.membre) = (b.rang, b.id)
  )
  SELECT "M_FUNC_periode_cle"(l.rang) || '|' || l.id, "M_FUNC_periode_cle"(l.rang), l.id, l.attendu, l.attendu_regle, l.verse, l.paye, l.rembourse,
         t.apporte, (@formule(famille.ecartDuMembre | apporte => t.apporte, attendu => l.attendu))::bigint, t.solde,
         (sum(t.solde) OVER (PARTITION BY l.id ORDER BY l.rang))::bigint, l.revenu, l.poche, l.poche_depense,
         (@formule(famille.pocheReste | poche => l.poche, depense => l.poche_depense))::bigint
  FROM lignes l
  CROSS JOIN LATERAL (SELECT (@formule(famille.apporte | verse => l.verse, paye => l.paye, rembourse => l.rembourse))::bigint AS apporte) a
  CROSS JOIN LATERAL (SELECT a.apporte, (@formule(famille.ecartDuMembre | apporte => a.apporte, attendu => l.attendu_regle))::bigint AS solde) t
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'membres_cycle', 40, '20-famille.sql', p_lecture => 'familleMembres', p_enregistrer => false);

-- Équilibrage à la fin de chaque cycle : qui doit combien, et à qui. Un membre en retard rend à un membre en avance ; ce
-- qui reste va au pot commun ou en vient (`deId` ou `versId` vide). Chaque file est rangée de bout en bout et les
-- tranches qui se recouvrent donnent les paiements : au plus un de moins que le nombre de participants.
CREATE OR REPLACE FUNCTION "FUNC_FB_equilibre"(profil text, jour date)
RETURNS TABLE (id text, cycle text, "deId" text, "versId" text, "montantCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH soldes AS (SELECT m.cycle, m."membreId" AS qui, m."cumulCents" AS solde FROM "FUNC_FB_membres_cycle"(profil, jour) m),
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

CALL "M_PROC_declarer_procedure"('FB', 'equilibre', 50, '20-famille.sql', p_lecture => 'familleEquilibre', p_enregistrer => false);

-- Bilan de chaque année civile, d'après le début des cycles : ce qui a été reçu, dépensé et consacré aux projets, le
-- résultat, et combien de cycles sont clos. Un cycle à venir ne compte pas.
CREATE OR REPLACE FUNCTION "FUNC_FB_annees"(profil text, jour date)
RETURNS TABLE (id text, cycles integer, "cyclesClos" integer, "revenusCents" bigint, "depensesCents" bigint, "projetsCents" bigint, "soldeCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT to_char(c.debut, 'YYYY'), count(c.cle)::integer, (count(c.cle) FILTER (WHERE c.clos))::integer, sum(c."revenusRecusCents")::bigint,
         sum(c."depensesRegleesCents")::bigint, sum(c."projetsReglesCents")::bigint, sum(c."soldeRealiseCents")::bigint
  FROM "FUNC_FB_cycles"(profil, jour) c
  WHERE c.perimetre = 'tout' AND c.phase <> 'futur'
  GROUP BY to_char(c.debut, 'YYYY') $$;

CALL "M_PROC_declarer_procedure"('FB', 'annees', 55, '20-famille.sql', p_lecture => 'familleAnnees', p_enregistrer => false);
