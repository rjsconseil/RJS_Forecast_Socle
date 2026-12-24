-- Budget Famille (section FB_) : projets et lots, décisions et votes, épargne libre, points d'attention et calendrier.
-- Le cycle, les postes, les comptes entre membres et l'épargne sont calculés par les middlewares (19-budget-partage.sql).
-- Toutes les fonctions lisent la partition du compte qui héberge le foyer (`profil`), à la date `jour`.

CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_role_parent', 'role', 'FB_membres', 'role', 'parent');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_role_contribue', 'role', 'FB_membres', 'role', 'participant');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_projet_libere', 'statut', 'FB_projets', 'statut', 'libere');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_lot_clos', 'statut', 'FB_lots', 'statut', 'clos');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_sujet_ouvert', 'statut', 'FB_sujets', 'statut', 'ouvert');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_option_en_lice', 'statut', 'FB_options', 'statut', 'en_lice');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_option_retenue', 'statut', 'FB_options', 'statut', 'retenue');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_depassement_accorde', 'statut', 'FB_depassements', 'statut', 'accorde');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_depassement_en_attente', 'statut', 'FB_depassements', 'statut', 'en_attente');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_jalon_fait', 'statut', 'FB_jalons', 'statut', 'fait');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_jalon_tache', 'type', 'FB_jalons', 'type', 'tache');

-- Lots d'un projet : le montant prévu, le réglé, l'engagé et ce qu'il reste. Un lot réserve son montant, ou ce qui y est
-- déjà réglé et engagé quand cela le dépasse : l'excédent se prend sur le montant à répartir. Un lot terminé, ou celui d'un projet terminé
-- ou abandonné, ne réserve plus que ce qui a été réglé : le reste retourne au montant à répartir.
CALL "M_PROC_declarer_traitement"('FUNC_FB_lots', 'profil text, jour date',
  $r$TABLE (id text, "projetId" text, nom text, categorie text, ordre integer, clos boolean, "montantCents" bigint,
               "reserveCents" bigint, "regleCents" bigint, "engageCents" bigint, "nonRegleCents" bigint, "libreCents" bigint, "depassementCents" bigint)$r$,
  $q$
  WITH flux AS (
    SELECT f."lotId" AS lot, (@somme_filtre(partage.depensesReglees ; f.etat = 'regle' | montant => f."montantCents"))::bigint AS regle,
           (@somme_filtre(partage.depensesEngagees ; f.etat <> 'regle' | montant => f."montantCents"))::bigint AS engage
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE f."lotId" IS NOT NULL AND "FUNC_MQ_nature_depense"(f.nature)
    GROUP BY f."lotId"
  )
  SELECT l.id, l."projetId", l.nom, l.categorie, l.ordre, x.clos, l."montantCents",
         CASE WHEN x.clos THEN x.regle ELSE (@formule(famille.reserveDuLot | budget => l."montantCents", regle => x.regle, engage => x.engage))::bigint END,
         x.regle, x.engage,
         CASE WHEN x.clos THEN 0 ELSE (@formule(famille.nonRegle | budget => l."montantCents", regle => x.regle))::bigint END,
         CASE WHEN x.clos THEN 0 ELSE (@formule(famille.libreDuLot | budget => l."montantCents", regle => x.regle, engage => x.engage))::bigint END,
         (@formule(budget.depassementPaye | plafond => l."montantCents", paye => x.regle + x.engage))::bigint
  FROM "FB_lots" l
  JOIN "FB_projets" p ON (p.user_id, p.id) = (profil, l."projetId")
  LEFT JOIN flux f ON f.lot = l.id
  CROSS JOIN LATERAL (SELECT "FUNC_FB_lot_clos"(l.statut) OR "FUNC_FB_projet_libere"(p.statut) AS clos, coalesce(f.regle, 0) AS regle, coalesce(f.engage, 0) AS engage) x
  WHERE l.user_id = profil
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'lots', 10, '20-famille.sql', p_lecture => 'familleLots', p_enregistrer => false);

-- Projets du foyer et leurs trois soldes : l'enveloppe non réglée, le disponible à répartir et, par lot, ce qui reste.
-- L'enveloppe réunit le budget des cycles, le patrimoine, les cagnottes et les dépassements accordés. Une estimation, une
-- réservation et un règlement ne s'ajoutent jamais : un lot réserve son montant, le règlement le consomme. Un projet terminé
-- ou abandonné garde ses dépenses réglées et rend le reste. La part consommée rapporte le réglé et l'engagé à l'enveloppe.
-- `resteReserveCents` : ce que les lots réservent encore, sans dépense en face. `…SiAccordCents` : l'enveloppe et le disponible
-- si toutes les demandes de dépassement en attente étaient accordées. Les jours passés se comptent du début à la fin du projet.
CALL "M_PROC_declarer_traitement"('FUNC_FB_projets', 'profil text, jour date',
  $r$TABLE (id text, "enveloppeCents" bigint, "accordeCents" bigint, "demandeCents" bigint, "repartiCents" bigint, "horsLotCents" bigint,
               "regleCents" bigint, "engageCents" bigint, "nonRegleCents" bigint, "disponibleCents" bigint, "depassementCents" bigint,
               "regleCycleCents" bigint, "reglePatrimoineCents" bigint, "regleCagnotteCents" bigint, "resteCycleCents" bigint,
               "restePatrimoineCents" bigint, "cagnotteVerseeCents" bigint, "cagnotteSoldeCents" bigint, "etapesTotal" integer, "etapesFaites" integer,
               avancement integer, "sujetsOuverts" integer, participants integer, "prochaineDate" date, "prochaineCents" bigint, "joursAvantDepart" integer,
               "partConsommee" double precision, niveau text, "resteReserveCents" bigint, "enveloppeSiAccordCents" bigint, "disponibleSiAccordCents" bigint,
               "joursTotal" integer, "joursEcoules" integer, "resteCagnotteCents" bigint)$r$,
  $q$
  WITH flux AS (
    SELECT f."projetId" AS projet, f."lotId" AS lot, f.nature, f.etat, f.source, f."montantCents" AS montant, f."datePrevue" AS du
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE f."projetId" IS NOT NULL
  ),
  depenses AS (
    SELECT f.projet,
           (@somme_filtre(partage.depensesReglees ; f.etat = 'regle' | montant => f.montant))::bigint AS regle,
           (@somme_filtre(partage.depensesEngagees ; f.etat <> 'regle' | montant => f.montant))::bigint AS engage,
           coalesce(sum(f.montant) FILTER (WHERE f.lot IS NULL), 0)::bigint AS hors_lot,
           (@somme_filtre(famille.regleParSource ; f.etat = 'regle' AND "FUNC_MQ_paiement_cycle"(f.source) | montant => f.montant))::bigint AS cycle,
           (@somme_filtre(famille.regleParSource ; f.etat = 'regle' AND "FUNC_MQ_paiement_patrimoine"(f.source) | montant => f.montant))::bigint AS patrimoine,
           (@somme_filtre(famille.regleParSource ; f.etat = 'regle' AND "FUNC_MQ_paiement_cagnotte"(f.source) | montant => f.montant))::bigint AS cagnotte
    FROM flux f WHERE "FUNC_MQ_nature_depense"(f.nature) GROUP BY f.projet
  ),
  cagnottes AS (
    SELECT f.projet, coalesce(sum(f.montant) FILTER (WHERE f.etat = 'regle'), 0)::bigint AS verse
    FROM flux f WHERE "FUNC_MQ_nature_versement"(f.nature) GROUP BY f.projet
  ),
  prochaines AS (
    SELECT DISTINCT ON (f.projet) f.projet, f.du, f.montant
    FROM flux f WHERE "FUNC_MQ_nature_depense"(f.nature) AND f.etat <> 'regle' ORDER BY f.projet, f.du, f.montant DESC
  ),
  lots AS (SELECT l."projetId" AS projet, sum(l."reserveCents")::bigint AS reserve FROM "FUNC_FB_lots"(profil, jour) l GROUP BY l."projetId"),
  accords AS (
    SELECT d."projetId" AS projet, coalesce(sum(d."montantCents") FILTER (WHERE "FUNC_FB_depassement_accorde"(d.statut)), 0)::bigint AS accorde,
           coalesce(sum(d."montantCents") FILTER (WHERE "FUNC_FB_depassement_en_attente"(d.statut)), 0)::bigint AS demande
    FROM "FB_depassements" d WHERE d.user_id = profil GROUP BY d."projetId"
  ),
  etapes AS (
    SELECT j."projetId" AS projet, count(j.id)::integer AS total, (count(j.id) FILTER (WHERE "FUNC_FB_jalon_fait"(j.statut)))::integer AS faites
    FROM "FB_jalons" j WHERE j.user_id = profil GROUP BY j."projetId"
  ),
  chiffres AS (
    SELECT p.id, p.debut, p.fin, "FUNC_FB_projet_libere"(p.statut) AS libere, coalesce(a.accorde, 0) AS accorde, coalesce(a.demande, 0) AS demande,
           p."enveloppeCycleCents" AS env_cycle, p."enveloppePatrimoineCents" AS env_patrimoine, p."enveloppeCagnotteCents" AS env_cagnotte,
           coalesce(l.reserve, 0) AS reserve, coalesce(d.hors_lot, 0) AS hors_lot, coalesce(d.regle, 0) AS regle, coalesce(d.engage, 0) AS engage,
           coalesce(d.cycle, 0) AS cycle, coalesce(d.patrimoine, 0) AS patrimoine, coalesce(d.cagnotte, 0) AS cagnotte,
           coalesce(g.verse, 0) AS verse, coalesce(e.total, 0) AS etapes, coalesce(e.faites, 0) AS faites, n.du, n.montant
    FROM "FB_projets" p
    LEFT JOIN depenses d ON d.projet = p.id
    LEFT JOIN cagnottes g ON g.projet = p.id
    LEFT JOIN prochaines n ON n.projet = p.id
    LEFT JOIN lots l ON l.projet = p.id
    LEFT JOIN accords a ON a.projet = p.id
    LEFT JOIN etapes e ON e.projet = p.id
    WHERE p.user_id = profil
  ),
  soldes AS (
    SELECT c.id, CASE WHEN c.libere THEN c.regle ELSE (@formule(famille.enveloppeDuProjet | cycle => c.env_cycle, patrimoine => c.env_patrimoine, cagnotte => c.env_cagnotte, accorde => c.accorde))::bigint END AS enveloppe
    FROM chiffres c
  )
  SELECT c.id, s.enveloppe, c.accorde, c.demande, c.reserve, c.hors_lot, c.regle, c.engage,
         (@formule(famille.nonRegle | budget => s.enveloppe, regle => c.regle))::bigint,
         CASE WHEN c.libere THEN 0 ELSE (@formule(famille.disponible | enveloppe => s.enveloppe, reserve => c.reserve, horsLot => c.hors_lot))::bigint END,
         d.montant,
         c.cycle, c.patrimoine, c.cagnotte, CASE WHEN c.libere THEN 0 
              ELSE (@formule(famille.resteDeLaSource | prevu => c.env_cycle + c.accorde, regle => c.cycle))::bigint END,
         CASE WHEN c.libere THEN 0 ELSE (@formule(famille.resteDeLaSource | prevu => c.env_patrimoine, regle => c.patrimoine))::bigint END, c.verse, c.verse - c.cagnotte,
         c.etapes, c.faites, (@formule(famille.avancement | faites => c.faites, etapes => c.etapes))::integer,
         (SELECT count(u.id)::integer FROM "FB_sujets" u WHERE (u.user_id, u."projetId") = (profil, c.id) AND "FUNC_FB_sujet_ouvert"(u.statut)),
         (SELECT count(t.id)::integer FROM "FB_participants" t WHERE (t.user_id, t."projetId") = (profil, c.id) AND t.actif IS TRUE),
         c.du, c.montant, c.debut - jour,
         (@formule(budget.consommationPlafond | engage => c.regle + c.engage, plafond => s.enveloppe))::double precision,
         CASE WHEN d.montant > 0 THEN 'over' ELSE "M_FUNC_jauge_niveau"(s.enveloppe, c.regle + c.engage) END,
         CASE WHEN c.libere THEN 0 ELSE (@formule(famille.resteReserve | reserve => c.reserve, horsLot => c.hors_lot, regle => c.regle, engage => c.engage))::bigint END,
         (@formule(famille.siAccord | montant => s.enveloppe, demande => a.demande))::bigint,
         CASE WHEN c.libere THEN 0 ELSE (@formule(famille.siAccord | montant => s.enveloppe - c.reserve - c.hors_lot, demande => a.demande))::bigint END,
         c.fin - c.debut + 1, CASE WHEN c.fin >= c.debut THEN greatest(0, least(c.fin, jour) - c.debut + 1) END,
         CASE WHEN c.libere THEN 0 ELSE (@formule(famille.resteDeLaSource | prevu => c.env_cagnotte, regle => c.cagnotte))::bigint END
  FROM chiffres c
  JOIN soldes s ON s.id = c.id
  CROSS JOIN LATERAL (SELECT CASE WHEN c.libere THEN 0 ELSE c.demande END AS demande) a
  CROSS JOIN LATERAL (
    SELECT CASE WHEN c.libere THEN 0 ELSE (@formule(budget.depassementPaye | plafond => s.enveloppe, paye => greatest(c.reserve + c.hors_lot, c.regle + c.engage)))::bigint END AS montant
  ) d
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'projets', 20, '20-famille.sql', p_lecture => 'familleProjets', p_enregistrer => false);

-- Les votants d'un sujet : les participants actifs de son projet, avec leur poids. Dans un vote consultatif, seuls les
-- parents pèsent dans le résultat ; l'avis des autres est compté à part.
CREATE OR REPLACE FUNCTION "FUNC_FB_votants"(profil text)
RETURNS TABLE ("sujetId" text, "membreId" text, poids integer, consulte integer)
LANGUAGE sql STABLE AS $$
  SELECT s.id, m.id,
         CASE WHEN s.consultatif IS TRUE AND NOT "FUNC_FB_role_parent"(f.role) THEN 0 ELSE coalesce(f."poidsVote", 1) END,
         CASE WHEN s.consultatif IS TRUE AND NOT "FUNC_FB_role_parent"(f.role) THEN 1 ELSE 0 END
  FROM "FB_sujets" s
  JOIN "FB_participants" p ON (p.user_id, p."projetId") = (profil, s."projetId") AND p.actif IS TRUE
  JOIN "MB_budget_participants" m ON (m.user_id, m.id) = (profil, p."membreId") AND "FUNC_MB_participant_actif"(m.status)
  JOIN "FB_membres" f ON (f.user_id, f."participantId") = (profil, m.id)
  WHERE s.user_id = profil $$;

-- Options proposées : leur coût par personne, leurs avis, leurs voix et leur rang. Le score est en centièmes : poids des
-- voix (choix unique ou multiple), note moyenne sur 5, ou points de classement (le premier de n options en vaut n).
-- `resteApresCents` : ce qui resterait à répartir dans le projet si l'option remplaçait le budget du lot du sujet.
CALL "M_PROC_declarer_traitement"('FUNC_FB_options', 'profil text, jour date',
  $r$TABLE (id text, "sujetId" text, "parPersonneCents" bigint, voix integer, "scoreCentiemes" bigint, "scoreConsulteCentiemes" bigint,
               rang integer, "coupsDeCoeur" integer, pour integer, neutres integer, reserves integer, vetos integer, "sansAvis" text[],
               "depassementLotCents" bigint, "resteApresCents" bigint)$r$,
  $q$
  WITH options AS (
    SELECT o.id, o."sujetId" AS sujet, o."coutCents" AS cout, "FUNC_FB_option_en_lice"(o.statut) AS en_lice, s.mode, s."projetId" AS projet, s."lotId" AS lot,
           (count(o.id) FILTER (WHERE "FUNC_FB_option_en_lice"(o.statut)) OVER (PARTITION BY o."sujetId"))::integer AS concurrentes
    FROM "FB_options" o
    JOIN "FB_sujets" s ON (s.user_id, s.id) = (profil, o."sujetId")
    WHERE o.user_id = profil
  ),
  voix AS (
    SELECT o.id, count(v.id)::integer AS voix,
           CASE o.mode WHEN 'notes' THEN coalesce(round(100.0 * sum(t.poids * v.valeur) / nullif(sum(t.poids), 0)), 0)
                       WHEN 'classement' THEN coalesce(100 * sum(t.poids * greatest(0, o.concurrentes - v.valeur + 1)), 0)
                       ELSE coalesce(100 * sum(t.poids), 0) END::bigint AS score,
           CASE o.mode WHEN 'notes' THEN coalesce(round(100.0 * sum(t.consulte * v.valeur) / nullif(sum(t.consulte), 0)), 0)
                       WHEN 'classement' THEN coalesce(100 * sum(t.consulte * greatest(0, o.concurrentes - v.valeur + 1)), 0)
                       ELSE coalesce(100 * sum(t.consulte), 0) END::bigint AS consulte
    FROM options o
    JOIN "FB_votes" v ON (v.user_id, v."optionId") = (profil, o.id) AND v.valeur > 0
    JOIN "FUNC_FB_votants"(profil) t ON (t."sujetId", t."membreId") = (o.sujet, v."membreId")
    GROUP BY o.id, o.mode
  ),
  avis AS (
    SELECT a."optionId" AS id,
           (count(a.id) FILTER (WHERE a.position = 'coup_de_coeur'))::integer AS coeurs, (count(a.id) FILTER (WHERE a.position = 'pour'))::integer AS pour,
           (count(a.id) FILTER (WHERE a.position = 'neutre'))::integer AS neutres, (count(a.id) FILTER (WHERE a.position = 'reserve'))::integer AS reserves,
           (count(a.id) FILTER (WHERE a.position = 'veto_motive'))::integer AS vetos
    FROM "FB_avis" a WHERE a.user_id = profil GROUP BY a."optionId"
  )
  SELECT o.id, o.sujet, (@formule(famille.parPersonne | cout => o.cout, participants => p.participants))::bigint, coalesce(v.voix, 0), coalesce(v.score, 0), coalesce(v.consulte, 0),
         CASE WHEN o.en_lice THEN (rank() OVER (PARTITION BY o.sujet, o.en_lice ORDER BY coalesce(v.score, 0) DESC))::integer END,
         coalesce(a.coeurs, 0), coalesce(a.pour, 0), coalesce(a.neutres, 0), coalesce(a.reserves, 0), coalesce(a.vetos, 0),
         ARRAY(SELECT t."membreId" FROM "FUNC_FB_votants"(profil) t
               WHERE t."sujetId" = o.sujet AND NOT EXISTS (SELECT 1 FROM "FB_avis" x WHERE (x.user_id, x."optionId", x."membreId") = (profil, o.id, t."membreId") AND x.position IS NOT NULL)
               ORDER BY t."membreId"),
         (@formule(budget.depassementPaye | plafond => l."montantCents", paye => o.cout))::bigint,
         (@formule(famille.resteApresOption | disponible => p."disponibleCents", reserve => coalesce(l."reserveCents", 0), cout => coalesce(o.cout, 0)))::bigint
  FROM options o
  LEFT JOIN voix v ON v.id = o.id
  LEFT JOIN avis a ON a.id = o.id
  LEFT JOIN "FUNC_FB_lots"(profil, jour) l ON l.id = o.lot
  JOIN "FUNC_FB_projets"(profil, jour) p ON p.id = o.projet
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'options', 30, '20-famille.sql', p_lecture => 'familleOptions', p_enregistrer => false);

-- Sujets de décision : la participation, le quorum et l'option en tête. À égalité de score passent d'abord l'option la mieux
-- accueillie dans les avis, puis la moins chère ; l'égalité reste signalée et la personne qui clôt peut choisir l'autre.
CREATE OR REPLACE FUNCTION "FUNC_FB_sujets"(profil text, jour date)
RETURNS TABLE (id text, votants integer, "ontVote" integer, "quorumAtteint" boolean, "sansVote" text[], "gagnantId" text, "exAequo" boolean,
               "joursRestants" integer, "delaiPasse" boolean, "coutRetenuCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH corps AS (
    SELECT t."sujetId" AS sujet, count(t."membreId")::integer AS votants, (count(t."membreId") FILTER (WHERE x.vote))::integer AS ont_vote,
           coalesce(array_agg(t."membreId" ORDER BY t."membreId") FILTER (WHERE NOT x.vote), '{}'::text[]) AS sans_vote
    FROM "FUNC_FB_votants"(profil) t
    CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM "FB_votes" v
      JOIN "FB_options" o ON (o.user_id, o.id) = (profil, v."optionId") AND "FUNC_FB_option_en_lice"(o.statut)
      WHERE (v.user_id, v."sujetId", v."membreId") = (profil, t."sujetId", t."membreId") AND v.valeur > 0) AS vote) x
    GROUP BY t."sujetId"
  ),
  tete AS (
    SELECT DISTINCT ON (o."sujetId") o."sujetId" AS sujet, o.id,
           (count(o.id) OVER (PARTITION BY o."sujetId") > 1) AS egalite
    FROM "FUNC_FB_options"(profil, jour) o
    JOIN "FB_options" b ON (b.user_id, b.id) = (profil, o.id)
    WHERE o.rang = 1 AND o."scoreCentiemes" > 0
    ORDER BY o."sujetId", (2 * o."coupsDeCoeur" + o.pour - o.reserves - 2 * o.vetos) DESC, b."coutCents" NULLS LAST, o.id
  )
  SELECT s.id, coalesce(c.votants, 0), coalesce(c.ont_vote, 0), coalesce(c.ont_vote, 0) >= greatest(1, coalesce(s.quorum, 0)),
         coalesce(c.sans_vote, '{}'::text[]), t.id, coalesce(t.egalite, false), s."dateLimite" - jour, coalesce(s."dateLimite" < jour, false),
         (SELECT coalesce(sum(r."coutCents"), 0)::bigint FROM "FB_options" r WHERE (r.user_id, r."sujetId") = (profil, s.id) AND "FUNC_FB_option_retenue"(r.statut))
  FROM "FB_sujets" s
  LEFT JOIN corps c ON c.sujet = s.id
  LEFT JOIN tete t ON t.sujet = s.id
  WHERE s.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('FB', 'sujets', 40, '20-famille.sql', p_lecture => 'familleSujets', p_enregistrer => false);

-- Ce que chaque membre a encore à faire dans les votes ouverts : voter, ou donner son avis sur une option.
CREATE OR REPLACE FUNCTION "FUNC_FB_attentes"(profil text, jour date)
RETURNS TABLE (id text, "membreId" text, type text, "sujetId" text, "projetId" text, nombre integer, "dateLimite" date, relance boolean)
LANGUAGE sql STABLE AS $$
  WITH attendus AS (
    SELECT x.membre, 'vote'::text AS type, s.id AS sujet, 1 AS nombre
    FROM "FUNC_FB_sujets"(profil, jour) s
    CROSS JOIN LATERAL unnest(s."sansVote") AS x(membre)
    WHERE EXISTS (SELECT 1 FROM "FB_options" o WHERE (o.user_id, o."sujetId") = (profil, s.id) AND "FUNC_FB_option_en_lice"(o.statut))
    UNION ALL
    SELECT x.membre, 'avis', o."sujetId", count(o.id)::integer
    FROM "FUNC_FB_options"(profil, jour) o
    CROSS JOIN LATERAL unnest(o."sansAvis") AS x(membre)
    WHERE o.rang IS NOT NULL
    GROUP BY x.membre, o."sujetId"
  )
  SELECT a.sujet || '|' || a.membre || '|' || a.type, a.membre, a.type, a.sujet, s."projetId", a.nombre, s."dateLimite", s."relanceLe" IS NOT NULL
  FROM attendus a
  JOIN "FB_sujets" s ON (s.user_id, s.id) = (profil, a.sujet) AND "FUNC_FB_sujet_ouvert"(s.statut) $$;

CALL "M_PROC_declarer_procedure"('FB', 'attentes', 50, '20-famille.sql', p_lecture => 'familleAttentes', p_enregistrer => false);

-- Ce que chacun porte en ce moment, dans les projets ouverts : ses tâches encore à faire, celles en retard, la première à faire
-- (les retards d'abord, puis la plus proche, puis celles sans date), les questions où sa voix est attendue et ses projets. Une
-- étape ou une activité compte quand quelqu'un en est responsable. La ligne `foyer` réunit tout le monde : une question ou un
-- projet n'y compte qu'une fois, même s'il concerne plusieurs personnes.
CREATE OR REPLACE FUNCTION "FUNC_FB_charge"(profil text, jour date)
RETURNS TABLE (id text, "membreId" text, taches integer, "tachesEnRetard" integer, "tachesFaites" integer, "premiereTacheId" text,
               questions integer, "prochaineLimite" date, projets integer)
LANGUAGE sql STABLE AS $$
  WITH ouverts AS (
    SELECT p.id FROM "FB_projets" p WHERE p.user_id = profil AND NOT "FUNC_FB_projet_libere"(p.statut)
  ),
  taches AS (
    SELECT j."responsableId" AS membre, grouping(j."responsableId") = 1 AS foyer,
           (count(j.id) FILTER (WHERE NOT x.faite))::integer AS ouvertes, (count(j.id) FILTER (WHERE NOT x.faite AND j.jour < x.le))::integer AS retard,
           (count(j.id) FILTER (WHERE x.faite))::integer AS faites, (array_agg(j.id ORDER BY j.jour NULLS LAST, j.id) FILTER (WHERE NOT x.faite))[1] AS premiere
    FROM "FB_jalons" j
    JOIN ouverts p ON p.id = j."projetId"
    CROSS JOIN LATERAL (SELECT "FUNC_FB_jalon_fait"(j.statut) AS faite, "FUNC_FB_charge".jour AS le) x
    WHERE j.user_id = profil AND ("FUNC_FB_jalon_tache"(j.type) OR j."responsableId" IS NOT NULL)
    GROUP BY GROUPING SETS ((j."responsableId"), ())
  ),
  questions AS (
    SELECT a."membreId" AS membre, grouping(a."membreId") = 1 AS foyer, count(DISTINCT a."sujetId")::integer AS nombre, min(a."dateLimite") AS limite
    FROM "FUNC_FB_attentes"(profil, jour) a
    GROUP BY GROUPING SETS ((a."membreId"), ())
  ),
  inscrits AS (
    SELECT t."membreId" AS membre, count(t."projetId")::integer AS projets
    FROM "FB_participants" t
    JOIN ouverts p ON p.id = t."projetId"
    WHERE t.user_id = profil AND t.actif IS TRUE
    GROUP BY t."membreId"
  ),
  qui AS (
    SELECT m.id, false AS foyer
    FROM "MB_budget_participants" m
    JOIN "FB_membres" f ON (f.user_id, f."participantId") = (profil, m.id)
    WHERE m.user_id = profil AND "FUNC_MB_participant_actif"(m.status)
    UNION ALL
    SELECT 'foyer', true
  )
  SELECT q.id, CASE WHEN NOT q.foyer THEN q.id END, coalesce(t.ouvertes, 0), coalesce(t.retard, 0), coalesce(t.faites, 0), t.premiere,
         coalesce(a.nombre, 0), a.limite, CASE WHEN q.foyer THEN (SELECT count(o.id)::integer FROM ouverts o) ELSE coalesce(i.projets, 0) END
  FROM qui q
  LEFT JOIN taches t ON t.foyer = q.foyer AND (q.foyer OR t.membre = q.id)
  LEFT JOIN questions a ON a.foyer = q.foyer AND (q.foyer OR a.membre = q.id)
  LEFT JOIN inscrits i ON i.membre = q.id $$;

CALL "M_PROC_declarer_procedure"('FB', 'charge', 51, '20-famille.sql', p_lecture => 'familleCharge', p_enregistrer => false);

-- Épargne du foyer à la fin de chaque cycle, du premier au cycle lu : celle du middleware Patrimoine, moins ce que les
-- projets en cours peuvent encore y prendre. Cette réserve ne vaut que pour le cycle lu.
CALL "M_PROC_declarer_traitement"('FUNC_FB_patrimoine', 'profil text, jour date',
  $r$TABLE (id text, courant boolean, "stockCents" bigint, "variationCents" bigint, "epargneCents" bigint, "projetsCents" bigint,
               "reserveCents" bigint, "affecteCents" bigint, "libreCents" bigint)$r$,
  $q$
  WITH reserve AS (SELECT coalesce(sum(p."restePatrimoineCents"), 0)::bigint AS montant FROM "FUNC_FB_projets"(profil, jour) p)
  SELECT e.id, e.courant, e."stockCents", e."variationCents", e."epargneCents", e."projetsCents", x.reserve, e."affecteCents",
         (@formule(famille.epargneLibre | nonPlacee => e."libreCents", reserve => x.reserve))::bigint
  FROM "FUNC_PT_partage_epargne"(profil, jour) e
  CROSS JOIN reserve r
  CROSS JOIN LATERAL (SELECT CASE WHEN e.courant THEN r.montant ELSE 0 END AS reserve) x
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'patrimoine', 60, '20-famille.sql', p_lecture => 'famillePatrimoine', p_enregistrer => false);

-- ---------- Objectifs, clôture et bilans (61 à 67) ----------

CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_objectif_atteint', 'statut', 'PT_life_goals', 'status', 'atteint');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FB_objectif_abandonne', 'statut', 'PT_life_goals', 'status', 'abandonne');

-- Où en est chaque objectif d'épargne : son état et sa raison, le rythme tenu à côté de celui qu'il faut (calculé par le
-- middleware Patrimoine), ce qu'il manque par cycle et la date où il serait atteint. Le rythme est la moyenne mise de côté sur les
-- trois derniers cycles terminés ; le cycle en cours s'y ajoute dès qu'il a reçu un versement. Le cycle du premier versement ne compte
-- jamais : une mise de départ ne dit rien du rythme. En retard : la date est passée, ou le rythme tient moins de la moitié du voulu.
CALL "M_PROC_declarer_traitement"('FUNC_FB_objectifs', 'profil text, jour date',
  $r$TABLE (id text, etat text, raison text, "rythmeCents" bigint, tenue integer, "manqueCents" bigint, cycles integer, "atteintLe" date,
               "moisDeRetard" integer, "joursRestants" integer, "dernierLe" date)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.courant FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  versements AS (
    SELECT v.objectif, v.rang, sum(v.montant) AS montant, max(v.date) AS dernier, min(v.rang) OVER (PARTITION BY v.objectif) AS premier
    FROM (SELECT e."goalId" AS objectif, "M_FUNC_periode_rang"(e.date, c.ancrage) AS rang, e."amountCents" AS montant, e.date
          FROM "PT_capitalizations" e
          CROSS JOIN c
          WHERE e.user_id = profil AND e.shared AND e."goalId" IS NOT NULL AND e.date <= $2) v
    GROUP BY v.objectif, v.rang
  ),
  rythmes AS (
    SELECT v.objectif, max(v.dernier) AS dernier, coalesce(sum(v.montant) FILTER (WHERE v.rang > v.premier AND v.rang >= c.courant - 3), 0) AS place,
           greatest(0, c.courant - greatest(v.premier + 1, c.courant - 3)) + count(v.rang) FILTER (WHERE v.rang = c.courant AND v.rang > v.premier AND v.montant > 0) AS cycles
    FROM versements v
    CROSS JOIN c
    GROUP BY v.objectif, v.premier, c.courant
  ),
  suivis AS (
    SELECT o.id, o.status AS statut, o.date AS echeance, p."placeCents" AS place, p."resteCents" AS reste, greatest(1, p."moisRestants") AS mois,
           p."effortMensuelCents" AS effort, p."delaiPasse" AS passe, r.dernier, (@formule(famille.rythmeTenu | place => r.place, cycles => r.cycles))::bigint AS rythme
    FROM "PT_life_goals" o
    JOIN "FUNC_PT_partage_objectifs"(profil, jour) p ON p.id = o.id
    LEFT JOIN rythmes r ON r.objectif = o.id
    WHERE o.user_id = profil AND o.shared
  ),
  mesures AS (
    SELECT s.id, s.statut, s.echeance, s.place, s.reste, s.mois, s.effort, s.passe, s.dernier, s.rythme,
           (@formule(famille.tenueDuRythme | rythme => s.rythme, effort => s.effort))::integer AS tenue,
           (@formule(famille.manqueParCycle | effort => s.effort, rythme => s.rythme))::bigint AS manque,
           (@formule(famille.cyclesPourFinir | reste => s.reste, rythme => s.rythme))::bigint AS cycles
    FROM suivis s
  ),
  raisons AS (
    SELECT m.id, CASE WHEN "FUNC_FB_objectif_abandonne"(m.statut) THEN 'abandonne'
                      WHEN "FUNC_FB_objectif_atteint"(m.statut) THEN 'atteint'
                      WHEN m.reste = 0 THEN 'reuni'
                      WHEN m.passe THEN 'date_passee'
                      WHEN m.place <= 0 THEN 'rien'
                      WHEN m.rythme IS NULL AND m.echeance IS NOT NULL AND m.mois = 1 THEN 'proche'
                      WHEN m.rythme IS NULL THEN 'demarre'
                      WHEN m.rythme = 0 THEN 'arret'
                      WHEN m.effort IS NULL THEN 'avance'
                      WHEN m.tenue >= 100 THEN 'tient'
                      WHEN m.tenue >= 50 THEN 'court'
                      ELSE 'trop_court' END AS raison
    FROM mesures m
  )
  SELECT m.id,
         CASE WHEN r.raison = 'abandonne' THEN 'abandonne'
              WHEN r.raison IN ('atteint', 'reuni') THEN 'atteint'
              WHEN r.raison IN ('date_passee', 'trop_court') OR (r.raison = 'arret' AND m.effort IS NOT NULL) THEN 'en_retard'
              WHEN r.raison IN ('rien', 'proche', 'arret', 'court') THEN 'a_surveiller'
              ELSE 'en_bonne_voie' END,
         r.raison, m.rythme, m.tenue, m.manque, x.cycles, CASE WHEN x.cycles <= m.mois THEN least(m.echeance, x.arrivee) ELSE x.arrivee END,
         CASE WHEN m.echeance IS NOT NULL THEN greatest(0, x.cycles - m.mois) END, m.echeance - jour, m.dernier
  FROM mesures m
  JOIN raisons r ON r.id = m.id
  LEFT JOIN LATERAL (SELECT m.cycles::integer AS cycles, (jour + make_interval(months => m.cycles::integer))::date AS arrivee
                     WHERE m.reste > 0 AND m.cycles <= 600 AND "FUNC_PT_objectif_partage_actif"(m.statut)) x ON true
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'objectifs', 61, '20-famille.sql', p_lecture => 'familleObjectifs', p_enregistrer => false);

-- « Et si on mettait 50 € de plus par cycle ? » Pour chaque objectif à atteindre, quelques versements de plus : la date où il serait
-- atteint, les mois gagnés, et si la date voulue est tenue. Un essai porte aussi le montant exact qui manque pour la tenir. Le point
-- de départ est le rythme tenu, ou celui qu'il faut quand l'objectif démarre.
CALL "M_PROC_declarer_traitement"('FUNC_FB_essais', 'profil text, jour date',
  $r$TABLE (id text, "objectifId" text, "plusCents" bigint, juste boolean, "parCycleCents" bigint, cycles integer, "atteintLe" date, "moisGagnes" integer, tenu boolean)$r$,
  $q$
  SELECT o.id || '|' || p.plus, o.id, p.plus, coalesce(p.plus = o."manqueCents", false), x.par_cycle, x.cycles, (jour + make_interval(months => x.cycles))::date,
         (z.cycles - x.cycles)::integer, CASE WHEN g.date IS NOT NULL THEN x.cycles <= greatest(1, s."moisRestants") END
  FROM "FUNC_FB_objectifs"(profil, jour) o
  JOIN "FUNC_PT_partage_objectifs"(profil, jour) s ON s.id = o.id AND s."resteCents" > 0
  JOIN "PT_life_goals" g ON (g.user_id, g.id) = (profil, o.id) AND "FUNC_PT_objectif_partage_actif"(g.status)
  CROSS JOIN LATERAL (SELECT v.plus FROM (VALUES (2000::bigint), (5000), (10000), (20000)) AS v(plus)
                      UNION SELECT o."manqueCents" WHERE o."manqueCents" > 0) p
  CROSS JOIN LATERAL (SELECT coalesce(o."rythmeCents", s."effortMensuelCents", 0) AS rythme) d
  CROSS JOIN LATERAL (SELECT (@formule(famille.cyclesPourFinir | reste => s."resteCents", rythme => d.rythme))::bigint AS cycles) z
  CROSS JOIN LATERAL (SELECT y.par_cycle, (@formule(famille.cyclesPourFinir | reste => s."resteCents", rythme => y.par_cycle))::integer AS cycles
                      FROM (SELECT (@formule(famille.rythmeEssaye | rythme => d.rythme, plus => p.plus))::bigint AS par_cycle) y) x
  WHERE x.cycles <= 600
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'essais', 62, '20-famille.sql', p_lecture => 'familleEssais', p_enregistrer => false);

-- Épargne visée dans chaque cycle encore ouvert : une ligne par objectif daté (`cycle|objectif`) et une ligne d'ensemble (`cycle`). Le
-- visé est ce qu'il fallait mettre de côté pendant ce cycle pour tenir la date, d'après ce qui était placé à son ouverture ; un
-- objectif sans date ne vise rien. Ce qui manque est ce qu'il reste à placer avant la fin du cycle. La clôture fige ces lignes dans
-- sa photo : un cycle clos se juge sur elles, jamais sur un recalcul.
CALL "M_PROC_declarer_traitement"('FUNC_FB_efforts', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "objectifId" text, "viseeCents" bigint, "placeCents" bigint, "manqueCents" bigint, tenu boolean)$r$,
  $q$
  WITH cycles AS (
    SELECT r.rang, "M_FUNC_periode_debut"(r.rang, k.ancrage) AS debut, "M_FUNC_periode_fin"(r.rang, k.ancrage) AS fin
    FROM "FUNC_MB_partage_cadre"(profil, jour) k
    CROSS JOIN LATERAL generate_series(k.ouvert, k.courant) AS r(rang)
  ),
  lignes AS (
    SELECT y.rang, o.id AS objectif, v.place,
           CASE WHEN o.date IS NULL THEN 0
                ELSE (@formule(famille.effortDuCycle | reste => o."targetTodayCents" - v.avant, cycles => "M_FUNC_mois_ecoules"(y.debut, o.date)))::bigint END AS visee
    FROM cycles y
    JOIN "PT_life_goals" o ON o.user_id = profil AND o.shared AND "FUNC_PT_objectif_partage_actif"(o.status)
    CROSS JOIN LATERAL (SELECT (@somme_filtre(partage.place ; e.date < y.debut | montant => e."amountCents"))::bigint AS avant,
                               (@somme_filtre(partage.place ; e.date >= y.debut | montant => e."amountCents"))::bigint AS place
                        FROM "PT_capitalizations" e
                        WHERE (e.user_id, e."goalId") = (profil, o.id) AND e.shared AND e.date <= least($2, y.fin)) v
  ),
  manques AS (SELECT l.rang, l.objectif, l.visee, l.place, (@formule(famille.manqueParCycle | effort => l.visee, rythme => l.place))::bigint AS manque FROM lignes l)
  SELECT concat_ws('|', "M_FUNC_periode_cle"(m.rang), m.objectif), "M_FUNC_periode_cle"(m.rang), m.objectif, sum(m.visee)::bigint, sum(m.place)::bigint, sum(m.manque)::bigint, sum(m.manque) = 0
  FROM manques m
  GROUP BY GROUPING SETS ((m.rang, m.objectif), (m.rang))
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'efforts', 63, '20-famille.sql', p_lecture => 'familleEfforts', p_enregistrer => false);

-- Synthèse des objectifs du foyer, en une ligne : combien sont en bonne voie, à surveiller, en retard ou atteints ; ce qui est visé, déjà
-- mis de côté et ce qui reste pour ceux qui sont en cours ; le rythme voulu et le rythme tenu ; le prochain qui sera atteint.
CALL "M_PROC_declarer_traitement"('FUNC_FB_visees', 'profil text, jour date',
  $r$TABLE (id text, "enCours" integer, "enBonneVoie" integer, "aSurveiller" integer, "enRetard" integer, atteints integer, abandonnes integer,
               "viseCents" bigint, "placeCents" bigint, "resteCents" bigint, avancement integer, "effortMensuelCents" bigint, "rythmeCents" bigint,
               "prochainId" text, "prochainLe" date)$r$,
  $q$
  WITH suivis AS (
    SELECT o.id, o.etat, o.etat IN ('en_bonne_voie', 'a_surveiller', 'en_retard') AS actif, g."targetTodayCents" AS vise, g.date AS echeance,
           s."placeCents" AS place, s."resteCents" AS reste, s."effortMensuelCents" AS effort, o."rythmeCents" AS rythme, o."atteintLe" AS arrivee
    FROM "FUNC_FB_objectifs"(profil, jour) o
    JOIN "FUNC_PT_partage_objectifs"(profil, jour) s ON s.id = o.id
    JOIN "PT_life_goals" g ON (g.user_id, g.id) = (profil, o.id)
  ),
  ensemble AS (
    SELECT (count(s.id) FILTER (WHERE s.actif))::integer AS en_cours, (count(s.id) FILTER (WHERE s.etat = 'en_bonne_voie'))::integer AS bonne_voie,
           (count(s.id) FILTER (WHERE s.etat = 'a_surveiller'))::integer AS surveiller, (count(s.id) FILTER (WHERE s.etat = 'en_retard'))::integer AS retard,
           (count(s.id) FILTER (WHERE s.etat = 'atteint'))::integer AS atteints, (count(s.id) FILTER (WHERE s.etat = 'abandonne'))::integer AS abandonnes,
           coalesce(sum(s.vise) FILTER (WHERE s.actif), 0)::bigint AS vise, coalesce(sum(s.place) FILTER (WHERE s.actif), 0)::bigint AS place,
           coalesce(sum(s.reste) FILTER (WHERE s.actif), 0)::bigint AS reste, coalesce(sum(s.effort) FILTER (WHERE s.actif), 0)::bigint AS effort,
           coalesce(sum(s.rythme) FILTER (WHERE s.actif), 0)::bigint AS rythme
    FROM suivis s
  )
  SELECT 'objectifs'::text, e.en_cours, e.bonne_voie, e.surveiller, e.retard, e.atteints, e.abandonnes, e.vise, e.place, e.reste,
         (@formule(famille.partReunie | place => e.place, vise => e.vise))::integer, e.effort, e.rythme, p.id, p.arrivee
  FROM ensemble e
  LEFT JOIN LATERAL (SELECT s.id, s.arrivee FROM suivis s WHERE s.actif ORDER BY s.arrivee NULLS LAST, s.echeance NULLS LAST, s.id LIMIT 1) p ON true
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'visees', 64, '20-famille.sql', p_lecture => 'familleVisees', p_enregistrer => false);

-- Le suivi de chaque cycle, du premier au cycle lu : ses points (tout ce qui devait être reçu, payé, versé ou remboursé, sauf les
-- dépenses privées), ceux qui sont réglés et l'avancement de sa clôture ; la part gardée et l'écart avec le cycle d'avant ; ce
-- qu'il met de côté, résultat compris ; les mois de dépenses que l'épargne couvre, d'après les six cycles d'avant ; la hauteur de sa barre.
CALL "M_PROC_declarer_traitement"('FUNC_FB_cycles', 'profil text, jour date',
  $r$TABLE (id text, points integer, traites integer, restants integer, retards integer, "avancementCloture" integer, recettes integer, "recettesFaites" integer,
               depenses integer, "depensesFaites" integer, internes integer, "internesFaits" integer, "sansPoste" integer, "partConservee" integer,
               "ecartRevenusCents" bigint, "ecartDepensesCents" bigint, "ecartSoldeCents" bigint, "miseDeCoteCents" bigint, "apresClotureCents" bigint,
               "depensesMoyennesCents" bigint, "epargneMoyenneCents" bigint, "moisCouverts" double precision, palier text, hauteur integer, meilleur boolean,
               taches integer, votes integer)$r$,
  $q$
  WITH c AS (SELECT k.ancrage, k.premier, k.courant, k.ouvert FROM "FUNC_MB_partage_cadre"(profil, jour) k),
  flux AS (
    SELECT f.rang, f.etat = 'regle' AS fait, f.retard, f."montantCents" AS montant, f."posteId" IS NULL AND f."projetId" IS NULL AS sans_poste,
           "FUNC_MQ_paiement_cycle"(f.source) AS du_cycle, "FUNC_MQ_nature_revenu"(f.nature) AS revenu, "FUNC_MQ_nature_depense"(f.nature) AS depense
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    CROSS JOIN c
    WHERE NOT f.prive AND f.rang <= c.courant
  ),
  sommes AS (
    SELECT r.rang, "M_FUNC_periode_debut"(r.rang, c.ancrage) AS debut, "M_FUNC_periode_fin"(r.rang, c.ancrage) AS fin, r.rang < c.ouvert AS clos, r.rang = c.courant AS courant,
           count(f.rang)::integer AS points, (count(f.rang) FILTER (WHERE f.fait))::integer AS traites, (count(f.rang) FILTER (WHERE f.retard))::integer AS retards,
           (count(f.rang) FILTER (WHERE f.revenu))::integer AS recettes, (count(f.rang) FILTER (WHERE f.revenu AND f.fait))::integer AS recettes_faites,
           (count(f.rang) FILTER (WHERE f.depense))::integer AS depenses, (count(f.rang) FILTER (WHERE f.depense AND f.fait))::integer AS depenses_faites,
           (count(f.rang) FILTER (WHERE f.depense AND f.sans_poste))::integer AS sans_poste,
           (@somme_filtre(partage.revenusRecus ; f.revenu AND f.fait AND f.du_cycle | montant => f.montant))::bigint AS recu,
           (@somme_filtre(partage.depensesReglees ; f.depense AND f.fait AND f.du_cycle | montant => f.montant))::bigint AS paye
    FROM c
    CROSS JOIN LATERAL generate_series(c.premier, c.courant) AS r(rang)
    LEFT JOIN flux f ON f.rang = r.rang
    GROUP BY r.rang, c.ancrage, c.ouvert, c.courant
  ),
  suivis AS (
    SELECT s.rang, s.debut, s.fin, s.clos, s.courant, s.points, s.traites, s.retards, s.recettes, s.recettes_faites, s.depenses, s.depenses_faites, s.sans_poste, s.recu, s.paye,
           x.solde, e."stockCents" AS stock, (@formule(famille.miseDeCoteDuCycle | epargne => e."epargneCents", resultat => CASE WHEN s.clos THEN 0 ELSE x.solde END))::bigint AS mise
    FROM sommes s
    CROSS JOIN LATERAL (SELECT (@formule(budget.solde | entrees => s.recu, charges => s.paye))::bigint AS solde) x
    JOIN "FUNC_PT_partage_epargne"(profil, jour) e ON e.id = "M_FUNC_periode_cle"(s.rang)
  ),
  compares AS (
    SELECT s.rang, s.debut, s.fin, s.clos, s.courant, s.points, s.traites, s.retards, s.recettes, s.recettes_faites, s.depenses, s.depenses_faites, s.sans_poste, s.recu, s.paye, s.solde,
           s.stock, s.mise, lag(s.recu) OVER w AS recu_avant, lag(s.paye) OVER w AS paye_avant, lag(s.solde) OVER w AS solde_avant,
           round(avg(s.paye) OVER avant)::bigint AS paye_moyen, round(avg(s.mise) OVER avant)::bigint AS mise_moyenne, max(s.stock) OVER () AS plus_haut,
           max(s.stock) FILTER (WHERE s.courant) OVER () AS stock_du_jour, max(s.mise) FILTER (WHERE NOT s.courant) OVER () AS meilleure, count(s.rang) OVER () AS cycles
    FROM suivis s
    WINDOW w AS (ORDER BY s.rang), avant AS (ORDER BY s.rang ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING)
  )
  SELECT "M_FUNC_periode_cle"(s.rang), s.points, s.traites, s.points - s.traites, s.retards, (@formule(famille.avancementDeLaCloture | traites => s.traites, points => s.points))::integer,
         s.recettes, s.recettes_faites, s.depenses, s.depenses_faites, s.points - s.recettes - s.depenses, s.traites - s.recettes_faites - s.depenses_faites, s.sans_poste,
         (@formule(famille.partConservee | resultat => s.solde, recu => s.recu))::integer, (@formule(famille.ecart | avant => s.recu_avant, apres => s.recu))::bigint,
         (@formule(famille.ecart | avant => s.paye_avant, apres => s.paye))::bigint, (@formule(famille.ecart | avant => s.solde_avant, apres => s.solde))::bigint, s.mise,
         CASE WHEN NOT s.clos THEN (@formule(famille.epargneApresCloture | stock => s.stock_du_jour, resultat => s.solde))::bigint END, s.paye_moyen, s.mise_moyenne, m.mois::double precision,
         CASE WHEN m.mois < 1 THEN 'fragile' WHEN m.mois < 3 THEN 'a_renforcer' WHEN m.mois >= 3 THEN 'solide' END, (@formule(famille.hauteurDeBarre | montant => s.stock, plusHaut => s.plus_haut))::integer,
         NOT s.courant AND s.cycles > 2 AND s.mise > 0 AND s.mise = s.meilleure,
         (SELECT count(j.id)::integer FROM "FB_jalons" j WHERE j.user_id = profil AND "FUNC_FB_jalon_fait"(j.statut) AND "M_FUNC_dans_periode"(j.jour, s.debut, s.fin)),
         (SELECT count(v.id)::integer FROM "FB_sujets" v WHERE v.user_id = profil AND "M_FUNC_dans_periode"(v."closLe", s.debut, s.fin))
  FROM compares s
  CROSS JOIN LATERAL (SELECT @formule(famille.moisCouverts | epargne => s.stock, depenses => s.paye_moyen) AS mois) m
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'cycles', 65, '20-famille.sql', p_lecture => 'familleCycles', p_enregistrer => false);

-- De quoi sont faites les dépenses réglées de chaque cycle : une ligne par nature de poste (`cycle|nature|code`), avec sa part et le
-- montant du cycle d'avant, et une ligne par projet (`cycle|projet|id`), avec ce que chaque source a payé. Une nature ne compte que ce
-- que le cycle finance ; une dépense de projet sans poste est réunie sous « projets ». Rien de privé n'y entre.
CALL "M_PROC_declarer_traitement"('FUNC_FB_repartition', 'profil text, jour date',
  $r$TABLE (id text, cycle text, sorte text, cle text, "montantCents" bigint, "partDesDepenses" integer, "precedentCents" bigint, "regleCycleCents" bigint,
               "reglePatrimoineCents" bigint, "regleCagnotteCents" bigint)$r$,
  $q$
  WITH flux AS (
    SELECT f.rang, f."projetId" AS projet, f.source, f."montantCents" AS montant,
           CASE WHEN f."posteId" IS NULL AND f."projetId" IS NOT NULL THEN 'projets' ELSE coalesce(k."group", 'autre') END AS nature
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    LEFT JOIN "MB_cost_centers" k ON (k.user_id, k.id) = (profil, f."posteId")
    WHERE f.etat = 'regle' AND NOT f.prive AND "FUNC_MQ_nature_depense"(f.nature)
  ),
  natures AS (
    SELECT f.rang, f.nature, (@somme(partage.depensesReglees | montant => f.montant))::bigint AS montant, sum(sum(f.montant)) OVER (PARTITION BY f.rang) AS total
    FROM flux f
    WHERE "FUNC_MQ_paiement_cycle"(f.source)
    GROUP BY f.rang, f.nature
  ),
  projets AS (
    SELECT f.rang, f.projet, (@somme(partage.depensesReglees | montant => f.montant))::bigint AS montant,
           (@somme_filtre(famille.regleParSource ; "FUNC_MQ_paiement_cycle"(f.source) | montant => f.montant))::bigint AS du_cycle,
           (@somme_filtre(famille.regleParSource ; "FUNC_MQ_paiement_patrimoine"(f.source) | montant => f.montant))::bigint AS du_patrimoine,
           (@somme_filtre(famille.regleParSource ; "FUNC_MQ_paiement_cagnotte"(f.source) | montant => f.montant))::bigint AS de_la_cagnotte
    FROM flux f
    WHERE f.projet IS NOT NULL
    GROUP BY f.rang, f.projet
  )
  SELECT "M_FUNC_periode_cle"(n.rang) || '|nature|' || n.nature, "M_FUNC_periode_cle"(n.rang), 'nature', n.nature, n.montant,
         (@formule(famille.partDesDepenses | montant => n.montant, total => n.total))::integer, coalesce(a.montant, 0), NULL::bigint, NULL::bigint, NULL::bigint
  FROM natures n
  LEFT JOIN natures a ON (a.rang, a.nature) = (n.rang - 1, n.nature)
  UNION ALL
  SELECT "M_FUNC_periode_cle"(p.rang) || '|projet|' || p.projet, "M_FUNC_periode_cle"(p.rang), 'projet', p.projet, p.montant, NULL::integer, NULL::bigint, p.du_cycle, p.du_patrimoine, p.de_la_cagnotte
  FROM projets p
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'repartition', 66, '20-famille.sql', p_lecture => 'familleRepartition', p_enregistrer => false);

-- L'épargne de chaque année civile, d'après le début des cycles : ce qui a été mis de côté, ce que les projets y ont pris, et l'épargne à
-- la fin du dernier cycle lu. Le reste du bilan d'une année (reçu, dépensé, résultat) vient du middleware Budget.
CREATE OR REPLACE FUNCTION "FUNC_FB_annees"(profil text, jour date)
RETURNS TABLE (id text, "epargneCents" bigint, "epargneProjetsCents" bigint, "stockCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT left(e.id, 4), sum(e."epargneCents")::bigint, sum(e."projetsCents")::bigint, (array_agg(e."stockCents" ORDER BY e.id DESC))[1]
  FROM "FUNC_PT_partage_epargne"(profil, jour) e
  GROUP BY left(e.id, 4) $$;

CALL "M_PROC_declarer_procedure"('FB', 'annees', 67, '20-famille.sql', p_lecture => 'familleAnnees', p_enregistrer => false);

-- Points d'attention, du plus pressant au moins pressant : retards, échéances des 7 et 30 prochains jours, votes qui
-- finissent, plafonds approchés ou dépassés, enveloppes dépassées, dépassements à arbitrer, cycles à clôturer.
CREATE OR REPLACE FUNCTION "FUNC_FB_alertes"(profil text, jour date)
RETURNS TABLE (id text, type text, niveau text, priorite integer, date date, "montantCents" bigint, libelle text, "cibleType" text, "cibleId" text, "projetId" text)
LANGUAGE sql STABLE AS $$
  SELECT 'retard:' || f.id, 'retard', 'rouge', 1, f."datePrevue", f."montantCents", f.libelle, 'mouvement', f.id, f."projetId"
  FROM "FUNC_MB_partage_flux"(profil, jour) f WHERE f.retard AND NOT f.prive
  UNION ALL
  SELECT 'echeance:' || f.id, CASE WHEN f."datePrevue" <= jour + 7 THEN 'echeance7' ELSE 'echeance30' END, 'info', CASE WHEN f."datePrevue" <= jour + 7 THEN 5 ELSE 7 END,
         f."datePrevue", f."montantCents", f.libelle, 'mouvement', f.id, f."projetId"
  FROM "FUNC_MB_partage_flux"(profil, jour) f
  WHERE f.etat <> 'regle' AND NOT f.prive AND "FUNC_MQ_nature_depense"(f.nature) AND "M_FUNC_dans_periode"(f."datePrevue", jour, jour + 30)
  UNION ALL
  SELECT 'vote:' || s.id, 'vote', CASE WHEN s."dateLimite" <= jour + 2 THEN 'orange' ELSE 'jaune' END, 3, s."dateLimite", NULL, s.titre, 'sujet', s.id, s."projetId"
  FROM "FB_sujets" s WHERE s.user_id = profil AND "FUNC_FB_sujet_ouvert"(s.statut) AND s."dateLimite" <= jour + 7
  UNION ALL
  SELECT 'plafond:' || p.id, 'plafond', CASE WHEN p."depassementCents" > 0 THEN 'rouge' ELSE 'orange' END, CASE WHEN p."depassementCents" > 0 THEN 2 ELSE 4 END,
         NULL, CASE WHEN p."depassementCents" > 0 THEN p."depassementCents" ELSE p."margeCents" END, p.nom, 'poste', p."posteId", NULL
  FROM "FUNC_MB_partage_postes"(profil, jour) p
  JOIN "FUNC_MB_partage_cadre"(profil, jour) c ON p.cycle = "M_FUNC_periode_cle"(c.courant)
  WHERE p.sens = 'depense' AND p.niveau IN ('near', 'over')
  UNION ALL
  SELECT 'projet:' || p.id, 'projet', 'rouge', 2, NULL, p."depassementCents", b.titre, 'projet', p.id, p.id
  FROM "FUNC_FB_projets"(profil, jour) p JOIN "FB_projets" b ON (b.user_id, b.id) = (profil, p.id) WHERE p."depassementCents" > 0
  UNION ALL
  SELECT 'depassement:' || d.id, 'depassement', 'orange', 3, NULL, d."montantCents", b.titre, 'projet', b.id, b.id
  FROM "FB_depassements" d JOIN "FB_projets" b ON (b.user_id, b.id) = (profil, d."projetId") WHERE d.user_id = profil AND "FUNC_FB_depassement_en_attente"(d.statut)
  UNION ALL
  SELECT 'cloture:' || y.cle, 'cloture', 'jaune', 4, y.fin, y."soldeRealiseCents", y.cle, 'cycle', y.cle, NULL
  FROM "FUNC_MB_partage_cycles"(profil, jour) y WHERE y.perimetre = 'tout' AND y.phase = 'passe' AND NOT y.clos $$;

CALL "M_PROC_declarer_procedure"('FB', 'alertes', 70, '20-famille.sql', p_lecture => 'familleAlertes', p_enregistrer => false);

-- Calendrier du foyer : échéances et règlements, fins de cycle, étapes et activités des projets, dates limites des votes,
-- objectifs d'épargne. Une dépense privée garde son propriétaire, pour que lui seul la voie.
CREATE OR REPLACE FUNCTION "FUNC_FB_calendrier"(profil text, jour date)
RETURNS TABLE (id text, type text, date date, heure text, libelle text, "montantCents" bigint, etat text, "cibleId" text, "projetId" text, "membreId" text, prive boolean)
LANGUAGE sql STABLE AS $$
  SELECT f.id, f.nature, coalesce(f."datePaiement", f."datePrevue"), NULL::text, f.libelle, f."montantCents", CASE WHEN f.retard THEN 'retard' ELSE f.etat END,
         f.id, f."projetId", f."membreId", f.prive
  FROM "FUNC_MB_partage_flux"(profil, jour) f
  UNION ALL
  SELECT 'cycle:' || y.cle, 'fin_cycle', y.fin, NULL, y.cle, y."soldeProjeteCents", CASE WHEN y.clos THEN 'clos' ELSE y.phase END, y.cle, NULL, NULL, false
  FROM "FUNC_MB_partage_cycles"(profil, jour) y WHERE y.perimetre = 'tout'
  UNION ALL
  SELECT j.id, j.type, j.jour, j.heure, j.titre, NULL, j.statut, j.id, j."projetId", j."responsableId", false
  FROM "FB_jalons" j WHERE j.user_id = profil AND j.jour IS NOT NULL
  UNION ALL
  SELECT s.id, 'vote', s."dateLimite", NULL, s.titre, NULL, s.statut, s.id, s."projetId", NULL, false
  FROM "FB_sujets" s WHERE s.user_id = profil AND s."dateLimite" IS NOT NULL AND s.statut <> 'annule'
  UNION ALL
  SELECT o.id, 'objectif', o.date, NULL, o.label, o."targetTodayCents", o.status, o.id, o."projectRef", NULL, false
  FROM "PT_life_goals" o WHERE o.user_id = profil AND o.shared AND "FUNC_PT_objectif_partage_actif"(o.status) AND o.date IS NOT NULL $$;

CALL "M_PROC_declarer_procedure"('FB', 'calendrier', 80, '20-famille.sql', p_lecture => 'familleCalendrier', p_enregistrer => false);

-- Ce qui entre et ce qui sort au calendrier, par jour, semaine, mois et année : la date du paiement, sinon la date prévue. Un
-- versement au pot commun et un remboursement restent dans la famille : ils ne comptent pas. Une dépense privée n'y entre jamais.
CALL "M_PROC_declarer_traitement"('FUNC_FB_periodes', 'profil text, jour date',
  $r$TABLE (id text, periode text, debut date, fin date, "entreesCents" bigint, "sortiesCents" bigint, "soldeCents" bigint, nombre integer, "aRegler" integer)$r$,
  $q$
  WITH flux AS (
    SELECT x.le, date_trunc('week', x.le)::date AS semaine, date_trunc('month', x.le)::date AS mois, date_trunc('year', x.le)::date AS annee,
           "FUNC_MQ_nature_revenu"(f.nature) AS entree, f."montantCents" AS montant, f.etat <> 'regle' AS a_regler
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    CROSS JOIN LATERAL (SELECT coalesce(f."datePaiement", f."datePrevue") AS le) x
    WHERE NOT f.prive AND ("FUNC_MQ_nature_revenu"(f.nature) OR "FUNC_MQ_nature_depense"(f.nature))
  ),
  totaux AS (
    SELECT CASE WHEN grouping(x.le) = 0 THEN 'jour' WHEN grouping(x.semaine) = 0 THEN 'semaine' WHEN grouping(x.mois) = 0 THEN 'mois' ELSE 'annee' END AS periode,
           coalesce(x.le, x.semaine, x.mois, x.annee) AS debut, coalesce(sum(x.montant) FILTER (WHERE x.entree), 0)::bigint AS entrees,
           coalesce(sum(x.montant) FILTER (WHERE NOT x.entree), 0)::bigint AS sorties, count(x.le)::integer AS nombre, (count(x.le) FILTER (WHERE x.a_regler))::integer AS a_regler
    FROM flux x
    GROUP BY GROUPING SETS ((x.le), (x.semaine), (x.mois), (x.annee))
  )
  SELECT t.periode || '|' || t.debut, t.periode, t.debut, (t.debut + CASE t.periode WHEN 'jour' THEN interval '1 day' WHEN 'semaine' THEN interval '1 week' WHEN 'mois' THEN interval '1 month' ELSE interval '1 year' END)::date - 1,
         t.entrees, t.sorties, (@formule(budget.solde | entrees => t.entrees, charges => t.sorties))::bigint, t.nombre, t.a_regler
  FROM totaux t
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'periodes', 81, '20-famille.sql', p_lecture => 'famillePeriodes', p_enregistrer => false);

-- Plafonds du foyer, cycle par cycle : une ligne par poste plafonné (`cycle|poste`), et une ligne d'ensemble (`cycle`) avec le
-- nombre de postes plafonnés et dépassés, le total des plafonds, ce que ces postes consomment et la part consommée.
CALL "M_PROC_declarer_traitement"('FUNC_FB_plafonds', 'profil text, jour date',
  $r$TABLE (id text, cycle text, "posteId" text, plafonnes integer, depasses integer, "plafondCents" bigint, "consommeCents" bigint,
               "resteCents" bigint, "depassementCents" bigint, "partConsommee" double precision, niveau text, "aSurveiller" integer,
               "regleCents" bigint, "aReglerCents" bigint, "precedentCents" bigint, "ecartCents" bigint)$r$,
  $q$
  WITH suivis AS (
    SELECT p.cycle, p."posteId" AS poste, count(p.id)::integer AS plafonnes, (count(p.id) FILTER (WHERE p."depassementCents" > 0))::integer AS depasses,
           (count(p.id) FILTER (WHERE p.niveau IN ('high', 'near')))::integer AS a_surveiller,
           sum(p."plafondCents")::bigint AS plafond, sum(p."totalCents")::bigint AS consomme, sum(p."margeCents")::bigint AS reste, sum(p."depassementCents")::bigint AS depassement,
           (@somme(partage.depensesReglees | montant => p."regleCents"))::bigint AS regle,
           (@somme(famille.aRegler | montant => p."engageCents" + p."prevuCents"))::bigint AS a_regler, sum(p."precedentCents")::bigint AS precedent
    FROM "FUNC_MB_partage_postes"(profil, jour) p
    JOIN "MB_cost_centers" k ON (k.user_id, k.id) = (profil, p."posteId") AND k.archived IS NOT TRUE
    WHERE p.sens = 'depense' AND p."plafondCents" IS NOT NULL
    GROUP BY GROUPING SETS ((p.cycle, p."posteId"), (p.cycle))
  )
  SELECT concat_ws('|', s.cycle, s.poste), s.cycle, s.poste, s.plafonnes, s.depasses, s.plafond, s.consomme, s.reste, s.depassement,
         (@formule(budget.consommationPlafond | engage => s.consomme, plafond => s.plafond))::double precision, "M_FUNC_jauge_niveau"(s.plafond, s.consomme),
         s.a_surveiller, s.regle, s.a_regler, s.precedent, (@formule(famille.ecartAvecAvant | depenses => s.consomme, precedent => s.precedent))::bigint
  FROM suivis s
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'plafonds', 90, '20-famille.sql', p_lecture => 'famillePlafonds', p_enregistrer => false);

-- Regroupements d'un cycle : ses mouvements réunis par jour (`date`), poste, famille de postes (`groupe`), personne ou projet, et
-- tous ensemble (`cycle`). La personne est celle qui paie, ou celle qui reçoit un revenu ; sans personne, c'est le pot commun.
-- `poste_personne` dit qui a payé dans un poste. Chaque regroupement s'additionne aux chiffres du cycle : reçu, à recevoir, réglé,
-- à régler. Ce que l'épargne ou une cagnotte paie (`horsCycleCents`) et ce qui circule entre les membres (`internesCents`) se
-- lisent à part. Une dépense privée n'entre dans aucun de ces totaux : elle a sa ligne à elle (`prive`), au nom de son propriétaire.
-- Une dépense compte aussi comme montant « d'avant » du cycle suivant, pour comparer. Le périmètre `hors_projets` reprend les
-- dépenses sans celles des projets ; il n'est donné que pour un cycle où un projet a payé, sinon il serait le même.
CALL "M_PROC_declarer_traitement"('FUNC_FB_regroupements', 'profil text, jour date',
  $r$TABLE (id text, cycle text, perimetre text, axe text, cle text, "personneId" text, nombre integer, "aReglerNombre" integer, retards integer,
               "revenusRecusCents" bigint, "aRecevoirCents" bigint, "depensesRegleesCents" bigint, "aReglerCents" bigint, "retardsCents" bigint,
               "horsCycleCents" bigint, "internesCents" bigint, "soldeProjeteCents" bigint, "depensesTotalCents" bigint, "precedentCents" bigint,
               "ecartCents" bigint, part double precision)$r$,
  $q$
  WITH cycles AS MATERIALIZED (
    SELECT g.rang, "M_FUNC_periode_cle"(g.rang) AS cle, g.rang > k.premier AS suit
    FROM "FUNC_MB_partage_cadre"(profil, jour) k CROSS JOIN LATERAL generate_series(k.premier, k.courant + 1) AS g(rang)
  ),
  flux AS MATERIALIZED (
    SELECT f.rang, f.prive, f.retard, f.etat = 'regle' AS fait, f."montantCents" AS montant, to_char(f."dateCompte", 'YYYY-MM-DD') AS du,
           f."posteId" AS poste, k."group" AS groupe, f."projetId" AS projet,
           CASE WHEN f.prive THEN f."membreId" WHEN "FUNC_MQ_nature_revenu"(f.nature) THEN f."beneficiaireId" ELSE f."payeurId" END AS personne,
           "FUNC_MQ_nature_revenu"(f.nature) AS revenu, "FUNC_MQ_nature_depense"(f.nature) AND "FUNC_MQ_paiement_cycle"(f.source) AS depense,
           "FUNC_MQ_nature_depense"(f.nature) AND NOT "FUNC_MQ_paiement_cycle"(f.source) AS hors_cycle,
           NOT "FUNC_MQ_nature_revenu"(f.nature) AND NOT "FUNC_MQ_nature_depense"(f.nature) AS interne
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    LEFT JOIN "MB_cost_centers" k ON (k.user_id, k.id) = (profil, f."posteId")
    WHERE f.rang <= (SELECT max(c.rang) FROM cycles c)
  ),
  ranges AS (
    SELECT f.rang + d.apres AS rang, d.apres = 0 AS ici, x.axe, x.cle, x.personne, f.retard, f.fait, f.montant, f.projet, f.revenu, f.depense, f.hors_cycle, f.interne
    FROM flux f
    CROSS JOIN (VALUES (0), (1)) AS d(apres)
    JOIN LATERAL (VALUES ('cycle', NULL, NULL), ('date', f.du, NULL), ('poste', f.poste, NULL), ('groupe', f.groupe, NULL), ('personne', f.personne, NULL),
                         ('projet', f.projet, NULL), ('poste_personne', f.poste, f.personne), ('prive', f.personne, NULL)) AS x(axe, cle, personne)
      ON (x.axe = 'prive') = f.prive AND (d.apres = 0 OR (f.depense AND x.axe NOT IN ('date', 'poste_personne', 'prive')))
  ),
  sommes AS (
    SELECT r.rang, r.axe, r.cle, r.personne, (count(r.rang) FILTER (WHERE r.ici))::integer AS nombre,
           (count(r.rang) FILTER (WHERE r.ici AND NOT r.fait AND (r.depense OR r.hors_cycle)))::integer AS a_regler_nombre, (count(r.rang) FILTER (WHERE r.ici AND r.retard))::integer AS retards,
           (@somme_filtre(partage.revenusRecus ; r.ici AND r.revenu AND r.fait | montant => r.montant))::bigint AS recus,
           (@somme_filtre(famille.aRecevoir ; r.ici AND r.revenu AND NOT r.fait | montant => r.montant))::bigint AS a_recevoir,
           (@somme_filtre(partage.depensesReglees ; r.ici AND r.depense AND r.fait | montant => r.montant))::bigint AS reglees,
           (@somme_filtre(famille.aRegler ; r.ici AND r.depense AND NOT r.fait | montant => r.montant))::bigint AS a_regler,
           coalesce(sum(r.montant) FILTER (WHERE r.ici AND r.retard AND (r.revenu OR r.depense)), 0)::bigint AS en_retard,
           (@somme_filtre(famille.horsCycle ; r.ici AND r.hors_cycle | montant => r.montant))::bigint AS hors_cycle,
           (@somme_filtre(famille.interne ; r.ici AND r.interne | montant => r.montant))::bigint AS internes,
           coalesce(sum(r.montant) FILTER (WHERE NOT r.ici), 0)::bigint AS avant,
           coalesce(sum(r.montant) FILTER (WHERE r.ici AND r.depense AND r.projet IS NULL), 0)::bigint AS hors_projets,
           coalesce(sum(r.montant) FILTER (WHERE NOT r.ici AND r.projet IS NULL), 0)::bigint AS avant_hors_projets
    FROM ranges r
    GROUP BY r.rang, r.axe, r.cle, r.personne
  ),
  perimetres AS (
    SELECT s.rang, 'tout'::text AS perimetre, s.axe, s.cle, s.personne, (@formule(budget.engage | paye => s.reglees, aPayer => s.a_regler))::bigint AS depenses, s.avant,
           s.nombre, s.a_regler_nombre, s.retards, s.recus, s.a_recevoir, s.reglees, s.a_regler, s.en_retard, s.hors_cycle, s.internes
    FROM sommes s
    UNION ALL
    SELECT s.rang, 'hors_projets', s.axe, s.cle, s.personne, s.hors_projets, s.avant_hors_projets, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
    FROM sommes s
    WHERE s.axe IN ('cycle', 'poste', 'groupe', 'personne') AND s.rang = ANY (ARRAY(SELECT p.rang FROM sommes p WHERE p.axe = 'projet' AND p.cle IS NOT NULL AND p.reglees + p.a_regler + p.avant > 0))
  ),
  mesures AS (
    SELECT c.cle AS cycle, p.perimetre, p.axe, p.cle, p.personne, p.nombre, p.a_regler_nombre, p.retards, p.recus, p.a_recevoir, p.reglees, p.a_regler, p.en_retard, p.hors_cycle, p.internes,
           p.depenses, CASE WHEN c.suit AND p.axe NOT IN ('date', 'poste_personne', 'prive') THEN p.avant END AS precedent,
           CASE WHEN p.axe <> 'date' THEN sum(p.depenses) OVER (PARTITION BY p.rang, p.perimetre, p.axe, CASE WHEN p.axe = 'poste_personne' THEN p.cle END) END AS ensemble
    FROM perimetres p
    JOIN cycles c ON c.rang = p.rang
  )
  SELECT concat_ws('|', m.cycle, m.perimetre, m.axe, coalesce(m.cle, '-'), m.personne), m.cycle, m.perimetre, m.axe, m.cle, m.personne, m.nombre, m.a_regler_nombre, m.retards,
         m.recus, m.a_recevoir, m.reglees, m.a_regler, m.en_retard, m.hors_cycle, m.internes, (@formule(budget.solde | entrees => m.recus + m.a_recevoir, charges => m.depenses))::bigint,
         m.depenses, m.precedent, (@formule(famille.ecartAvecAvant | depenses => m.depenses, precedent => m.precedent))::bigint,
         (@formule(budget.partDuPoste | paye => m.depenses, base => m.ensemble))::double precision
  FROM mesures m
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'regroupements', 91, '20-famille.sql', p_lecture => 'familleRegroupements', p_enregistrer => false);

-- Budget type du foyer : ce que chaque échéance régulière en cours pèse par mois, qu'elle revienne chaque semaine, chaque mois,
-- chaque trimestre ou chaque année. La ligne `total` réunit les entrées, les charges et ce qu'il en reste ; elle existe même sans
-- échéance. La part des charges dans les entrées dit d'un coup d'œil ce qui est déjà pris chaque mois.
CALL "M_PROC_declarer_traitement"('FUNC_FB_regulier', 'profil text, jour date',
  $r$TABLE (id text, sens text, nombre integer, "moyenneCents" bigint, "entreesCents" bigint, "chargesCents" bigint, "soldeCents" bigint, "partCharges" double precision)$r$,
  $q$
  WITH series AS (
    SELECT r.id, "FUNC_MB_partage_sens"(r.direction) AS sens,
           (@formule(famille.moyenneParMois | montant => r."amountCents", parAn => f.par_an))::bigint AS moyenne
    FROM "MB_recurrences" r
    JOIN (VALUES ('weekly', 52), ('monthly', 12), ('quarterly', 4), ('yearly', 1)) AS f(cadence, par_an) ON f.cadence = r.cadence
    WHERE r.user_id = profil AND r.shared AND "FUNC_MB_recurrence_active"(r."cancelledAt", r."endDate", jour)
  ),
  total AS (
    SELECT count(s.id)::integer AS nombre, (@somme_filtre(famille.entreesTypes ; s.sens = 'recette' | montant => s.moyenne))::bigint AS entrees,
           (@somme_filtre(famille.chargesTypes ; s.sens = 'depense' | montant => s.moyenne))::bigint AS charges
    FROM series s
  )
  SELECT s.id, s.sens, NULL::integer, s.moyenne, NULL::bigint, NULL::bigint, NULL::bigint, NULL::double precision FROM series s
  UNION ALL
  SELECT 'total', NULL, t.nombre, NULL, t.entrees, t.charges, (@formule(budget.solde | entrees => t.entrees, charges => t.charges))::bigint,
         (@formule(famille.poidsDesCharges | charges => t.charges, entrees => t.entrees))::double precision
  FROM total t
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'regulier', 92, '20-famille.sql', p_lecture => 'familleRegulier', p_enregistrer => false);

-- Synthèse des projets ouverts du foyer, en une ligne : leurs enveloppes, le réglé, le reste, ce qu'il reste à répartir, et
-- l'avancement de toutes leurs tâches et étapes. Un projet terminé ou abandonné n'y compte plus.
CALL "M_PROC_declarer_traitement"('FUNC_FB_synthese', 'profil text, jour date',
  $r$TABLE (id text, projets integer, "enveloppeCents" bigint, "regleCents" bigint, "engageCents" bigint, "nonRegleCents" bigint,
               "disponibleCents" bigint, "etapesTotal" integer, "etapesFaites" integer, avancement integer, "partConsommee" double precision)$r$,
  $q$
  WITH ensemble AS (
    SELECT count(p.id)::integer AS projets, coalesce(sum(p."enveloppeCents"), 0)::bigint AS enveloppe, coalesce(sum(p."regleCents"), 0)::bigint AS regle,
           coalesce(sum(p."engageCents"), 0)::bigint AS engage, coalesce(sum(p."nonRegleCents"), 0)::bigint AS non_regle, coalesce(sum(p."disponibleCents"), 0)::bigint AS disponible,
           coalesce(sum(p."etapesTotal"), 0)::integer AS etapes, coalesce(sum(p."etapesFaites"), 0)::integer AS faites
    FROM "FUNC_FB_projets"(profil, jour) p
    JOIN "FB_projets" b ON (b.user_id, b.id) = (profil, p.id) AND NOT "FUNC_FB_projet_libere"(b.statut)
  )
  SELECT 'projets'::text, x.projets, x.enveloppe, x.regle, x.engage, x.non_regle, x.disponible, x.etapes, x.faites,
         (@formule(famille.avancement | faites => x.faites, etapes => x.etapes))::integer,
         (@formule(budget.consommationPlafond | engage => x.regle + x.engage, plafond => x.enveloppe))::double precision
  FROM ensemble x
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'synthese', 95, '20-famille.sql', p_lecture => 'familleSynthese', p_enregistrer => false);

-- Qui peut ouvrir quel projet : un parent les ouvre tous, un autre membre ceux auxquels il participe.
CREATE OR REPLACE FUNCTION "FUNC_FB_acces"(profil text)
RETURNS TABLE ("membreId" text, "projetId" text, parent boolean, contribue boolean, statut text, ouvert boolean)
LANGUAGE sql STABLE AS $$
  SELECT m.id, p.id, "FUNC_FB_role_parent"(f.role), "FUNC_FB_role_contribue"(f.role), p.statut, NOT "FUNC_FB_projet_libere"(p.statut)
  FROM "MB_budget_participants" m
  JOIN "FB_membres" f ON (f.user_id, f."participantId") = (profil, m.id)
  JOIN "FB_projets" p ON p.user_id = profil
  WHERE m.user_id = profil AND "FUNC_MB_participant_actif"(m.status)
    AND ("FUNC_FB_role_parent"(f.role)
      OR EXISTS (SELECT 1 FROM "FB_participants" t WHERE (t.user_id, t."projetId", t."membreId") = (profil, p.id, m.id) AND t.actif IS TRUE)) $$;

-- Tâches, étapes et activités : leur échéance vue du jour (faite, en retard, aujourd'hui, d'ici 7 jours, plus tard, sans date),
-- le prix de la proposition retenue dont elles viennent, et si ce prix reste à réserver : rien n'est réglé ni engagé dans leur
-- lot. Le lot et la proposition sont facultatifs : sans eux, la tâche reste listée.
CREATE OR REPLACE FUNCTION "FUNC_FB_taches"(profil text, jour date)
RETURNS TABLE (id text, "projetId" text, "responsableId" text, "lotId" text, statut text, date date, echeance text, "joursRestants" integer, "coutCents" bigint, "aReserver" boolean)
LANGUAGE sql STABLE AS $$
  WITH aujourdhui AS (SELECT jour AS le),
  lots AS (SELECT l.id, l."regleCents" + l."engageCents" AS depense FROM "FUNC_FB_lots"(profil, jour) l)
  SELECT j.id, j."projetId", j."responsableId", j."lotId", j.statut, j.jour,
         CASE WHEN "FUNC_FB_jalon_fait"(j.statut) THEN 'faite' WHEN j.jour IS NULL THEN 'sans_date' WHEN j.jour < a.le THEN 'retard'
              WHEN j.jour = a.le THEN 'aujourdhui' WHEN j.jour <= a.le + 7 THEN 'semaine' ELSE 'plus_tard' END,
         j.jour - a.le, o."coutCents",
         NOT "FUNC_FB_jalon_fait"(j.statut) AND coalesce(o."coutCents", 0) > 0 AND coalesce(l.depense, 0) = 0
  FROM "FB_jalons" j
  CROSS JOIN aujourdhui a
  LEFT JOIN "FB_options" o ON (o.user_id, o.id) = (profil, j."optionId")
  LEFT JOIN lots l ON l.id = j."lotId"
  WHERE j.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('FB', 'taches', 96, '20-famille.sql', p_lecture => 'familleTaches', p_enregistrer => false);

-- Sous-totaux des tâches, sur deux périmètres : un projet, ou tous les projets ouverts qu'un membre peut ouvrir. Une ligne par
-- groupe (`axe` et `cle`) : l'ensemble, le statut, l'échéance, la personne, le lot, le projet ou le jour. Le jour d'un projet
-- réunit aussi ses dépenses, réglées ou engagées ce jour-là. Le lot et le jour ne valent que pour un projet, le projet que pour
-- un membre. L'axe `projets` compte les projets d'un membre par statut.
CALL "M_PROC_declarer_traitement"('FUNC_FB_groupes', 'profil text, jour date',
  $r$TABLE (id text, perimetre text, axe text, cle text, nombre integer, ouvertes integer, faites integer, "enRetard" integer, "aReserver" integer,
               avancement integer, "coutCents" bigint, "engageCents" bigint, "regleCents" bigint)$r$,
  $q$
  WITH ouvertures AS (SELECT a."membreId" AS membre, a."projetId" AS projet, a.statut, a.ouvert FROM "FUNC_FB_acces"(profil) a),
  perimetres AS (
    SELECT p.id AS perimetre, p.id AS projet, false AS plusieurs FROM "FB_projets" p WHERE p.user_id = profil
    UNION ALL
    SELECT o.membre, o.projet, true FROM ouvertures o WHERE o.ouvert
  ),
  lignes AS (
    SELECT p.perimetre, p.plusieurs, t."projetId" AS projet, coalesce(t."responsableId", 'personne') AS personne, coalesce(t."lotId", 'aucun') AS lot, t.statut, t.echeance,
           coalesce(t.date::text, 'sans_date') AS le, 1 AS etape, t."aReserver" AS a_reserver, coalesce(t."coutCents", 0) AS cout, 0::bigint AS engage, 0::bigint AS regle
    FROM "FUNC_FB_taches"(profil, jour) t
    JOIN perimetres p ON p.projet = t."projetId"
    UNION ALL
    SELECT f."projetId", false, f."projetId", NULL, NULL, NULL, NULL, coalesce(f."datePaiement", f."datePrevue")::text, 0, false, 0,
           CASE WHEN f.etat = 'regle' THEN 0 ELSE f."montantCents" END, CASE WHEN f.etat = 'regle' THEN f."montantCents" ELSE 0 END
    FROM "FUNC_MB_partage_flux"(profil, jour) f
    WHERE f."projetId" IS NOT NULL AND "FUNC_MQ_nature_depense"(f.nature)
  ),
  groupes AS (
    SELECT l.perimetre,
           CASE WHEN grouping(l.statut) = 0 THEN 'statut' WHEN grouping(l.echeance) = 0 THEN 'echeance' WHEN grouping(l.personne) = 0 THEN 'personne'
                WHEN grouping(l.lot) = 0 THEN 'lot' WHEN grouping(l.projet) = 0 THEN 'projet' WHEN grouping(l.le) = 0 THEN 'jour' ELSE 'ensemble' END AS axe,
           coalesce(l.statut, l.echeance, l.personne, l.lot, l.projet, l.le, 'tout') AS cle, sum(l.etape)::integer AS nombre,
           (count(l.echeance) FILTER (WHERE l.echeance <> 'faite'))::integer AS ouvertes, (count(l.echeance) FILTER (WHERE l.echeance = 'faite'))::integer AS faites,
           (count(l.echeance) FILTER (WHERE l.echeance = 'retard'))::integer AS retard, (count(l.echeance) FILTER (WHERE l.a_reserver))::integer AS a_reserver,
           sum(l.cout)::bigint AS cout, sum(l.engage)::bigint AS engage, sum(l.regle)::bigint AS regle
    FROM lignes l
    GROUP BY l.perimetre, l.plusieurs, GROUPING SETS ((), (l.statut), (l.echeance), (l.personne), (l.lot), (l.projet), (l.le))
    HAVING CASE WHEN l.plusieurs THEN grouping(l.lot) = 1 AND grouping(l.le) = 1 ELSE grouping(l.projet) = 1 AND (sum(l.etape) > 0 OR grouping(l.le) = 0) END
  )
  SELECT concat_ws('|', g.perimetre, g.axe, g.cle), g.perimetre, g.axe, g.cle, g.nombre, g.ouvertes, g.faites, g.retard, g.a_reserver,
         (@formule(famille.avancement | faites => g.faites, etapes => g.nombre))::integer, g.cout, g.engage, g.regle
  FROM groupes g
  UNION ALL
  SELECT concat_ws('|', o.membre, 'projets', o.statut), o.membre, 'projets', o.statut, count(o.projet)::integer, (count(o.projet) FILTER (WHERE o.ouvert))::integer, 0, 0, 0, 0, 0, 0, 0
  FROM ouvertures o GROUP BY o.membre, o.statut
  $q$, '20-famille.sql');

CALL "M_PROC_declarer_procedure"('FB', 'groupes', 97, '20-famille.sql', p_lecture => 'familleGroupes', p_enregistrer => false);

-- La prochaine chose à faire dans chaque projet ouvert, pour chaque membre qui peut l'ouvrir, de la plus pressante à la moins
-- pressante : voter, rattraper une tâche en retard, répondre à une demande de dépassement, décider d'un vote prêt, revoir un
-- budget dépassé, donner une enveloppe, ajouter la première tâche, payer d'ici 7 jours, avancer la prochaine tâche, donner un
-- avis, terminer le projet. Une ligne par sorte d'action : combien il y en a, puis la première, avec sa date et son montant.
-- Hors parents, chacun n'a que les siennes, et aucune ne porte de montant.
CREATE OR REPLACE FUNCTION "FUNC_FB_actions"(profil text, jour date)
RETURNS TABLE (id text, "projetId" text, "membreId" text, rang integer, action text, nombre integer, "cibleId" text, libelle text, date date, "montantCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH acces AS (SELECT a."projetId" AS projet, a."membreId" AS membre, a.parent, a.contribue FROM "FUNC_FB_acces"(profil) a WHERE a.ouvert),
  projets AS (
    SELECT p.id, b.titre, b.statut, b.fin, p."enveloppeCents" AS enveloppe, p."depassementCents" AS depassement, p."engageCents" AS engage,
           p."etapesTotal" AS etapes, p."etapesFaites" AS faites, p."sujetsOuverts" AS sujets
    FROM "FUNC_FB_projets"(profil, jour) p
    JOIN "FB_projets" b ON (b.user_id, b.id) = (profil, p.id)
  ),
  taches AS (
    SELECT t.id, t."projetId" AS projet, t."responsableId" AS personne, t.echeance, t.statut, t.date AS le, j.titre
    FROM "FUNC_FB_taches"(profil, jour) t
    JOIN "FB_jalons" j ON (j.user_id, j.id) = (profil, t.id)
    WHERE t.echeance <> 'faite'
  ),
  candidates AS (
    SELECT w."projetId" AS projet, w."membreId" AS membre, CASE w.type WHEN 'vote' THEN 1 ELSE 10 END AS rang, CASE w.type WHEN 'vote' THEN 'voter' ELSE 'avis' END AS action,
           w."sujetId" AS cible, s.titre, w."dateLimite" AS le, 0 AS ordre, NULL::bigint AS montant
    FROM "FUNC_FB_attentes"(profil, jour) w
    JOIN acces a ON (a.projet, a.membre) = (w."projetId", w."membreId")
    JOIN "FB_sujets" s ON (s.user_id, s.id) = (profil, w."sujetId")
    UNION ALL
    SELECT a.projet, a.membre, CASE t.echeance WHEN 'retard' THEN 2 ELSE 9 END, CASE t.echeance WHEN 'retard' THEN 'retard' ELSE 'tache' END, t.id, t.titre, t.le,
           CASE WHEN t.personne = a.membre THEN 0 ELSE 2 END + CASE t.statut WHEN 'en_cours' THEN 0 ELSE 1 END, NULL
    FROM acces a
    JOIN taches t ON t.projet = a.projet AND (a.parent OR t.personne = a.membre)
    UNION ALL
    SELECT a.projet, a.membre, 3, 'arbitrer', d.id, d.motif, NULL, 0, d."montantCents"
    FROM acces a
    JOIN "FB_depassements" d ON (d.user_id, d."projetId") = (profil, a.projet) AND "FUNC_FB_depassement_en_attente"(d.statut)
    WHERE a.parent
    UNION ALL
    SELECT a.projet, a.membre, 4, 'decider', s.id, b.titre, b."dateLimite", 0, NULL
    FROM acces a
    JOIN "FB_sujets" b ON (b.user_id, b."projetId") = (profil, a.projet) AND "FUNC_FB_sujet_ouvert"(b.statut)
    JOIN "FUNC_FB_sujets"(profil, jour) s ON s.id = b.id AND (s."delaiPasse" OR (s.votants > 0 AND s."ontVote" = s.votants))
    WHERE a.parent
    UNION ALL
    SELECT a.projet, a.membre, x.rang, x.action, p.id, p.titre, p.fin, 0, x.montant
    FROM acces a
    JOIN projets p ON p.id = a.projet
    CROSS JOIN LATERAL (VALUES
      (5, 'revoir', p.depassement, a.parent AND p.depassement > 0),
      (6, 'enveloppe', NULL, a.parent AND p.enveloppe = 0),
      (7, 'premiere_tache', NULL, a.contribue AND p.etapes = 0),
      (11, 'terminer', NULL, a.parent AND p.statut = 'en_cours' AND p.etapes > 0 AND p.faites = p.etapes AND p.sujets = 0 AND p.engage = 0)
    ) AS x(rang, action, montant, voulu)
    WHERE x.voulu
    UNION ALL
    SELECT a.projet, a.membre, 8, 'payer', f.id, f.libelle, f."datePrevue", 0, f."montantCents"
    FROM acces a
    JOIN "FUNC_MB_partage_flux"(profil, jour) f ON f."projetId" = a.projet AND f.etat <> 'regle' AND "FUNC_MQ_nature_depense"(f.nature) AND f."datePrevue" <= jour + 7
    WHERE a.parent
  )
  SELECT DISTINCT ON (c.projet, c.membre, c.rang) concat_ws('|', c.projet, c.membre, c.action), c.projet, c.membre, c.rang, c.action,
         (count(c.cible) OVER (PARTITION BY c.projet, c.membre, c.rang))::integer, c.cible, c.titre, c.le, c.montant
  FROM candidates c
  ORDER BY c.projet, c.membre, c.rang, c.ordre, c.le NULLS LAST, c.cible $$;

CALL "M_PROC_declarer_procedure"('FB', 'actions', 98, '20-famille.sql', p_lecture => 'familleActions', p_enregistrer => false);
