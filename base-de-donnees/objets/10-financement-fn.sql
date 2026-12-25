-- Moteur SQL générique de la zone Financement (FN_) : calculs d'enveloppes, ventilations des sous-éléments,
-- plan d'abandon et gardes de règlement. Pré-compilé via M_PROC_declarer_traitement (@formule) et
-- auto-enregistré via M_PROC_declarer_procedure (M_versions O(1)).
-- Chaque calcul porte soit sur les enveloppes d'une personne (`partagees` faux, valeur par défaut), soit sur celles qu'une
-- application tient pour un groupe : une écriture de l'un ne fait pas recalculer l'autre.

-- ===================================================================================================================
-- 1. Délégation vers les pistons moteur M8 (`M_FUNC_enveloppe_flux` + `M_EXT_0_elements`) — zéro table MP_/MB_/MQ_ !
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "FUNC_FN_flux_enveloppes"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, cents bigint, paid boolean,
               before boolean, unbounded boolean, "operationId" text, is_charge boolean)
LANGUAGE sql STABLE AS $$
  SELECT "envelopeId", "requesterType", "requesterId", cents, paid, before, unbounded, "operationId", is_charge
  FROM "M_FUNC_enveloppe_flux"(profil, jour, partagees)
  WHERE sorte_flux = 'courant' $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_ventilations_enveloppes"(profil text)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, "shareCents" bigint,
               "plannedHours" numeric, "spentHours" numeric, done boolean,
               "budgetGaugeCents" bigint, "effectiveSpentCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT el.enveloppe_id, el.element_type, el.element_id, el.part_allouee,
         el.unite_prevue, el.unite_passee, el.termine, el.jauge_stockee, el.depense_stockee
  FROM "M_EXT_0_elements" el
  WHERE el.user_id = profil $$;

-- Les comportements de chaque enveloppe (`FN_envelope_rules`, reçus à sa création de l'application qui l'ouvre) ; une enveloppe
-- sans règle suit ceux du module. `arretee` : l'enveloppe est libérée ou abandonnée et rend ce qui n'est pas dépensé.
CREATE OR REPLACE FUNCTION "FUNC_FN_regles_enveloppes"(profil text, partagees boolean DEFAULT false)
RETURNS TABLE ("envelopeId" text, couverte boolean, facturee boolean, arretee boolean, source text, "multiSources" boolean, "sourceDepassement" text)
LANGUAGE sql STABLE AS $$
  SELECT e.id, coalesce(r."subItemReservationMode" = 'covered', false), coalesce(r."overrunBillingMode" <> 'none', true),
         coalesce(r."releaseOnInactive", false) AND "FUNC_FN_enveloppe_arretee"(e.status),
         CASE WHEN e."fundingSource" = 'patrimoine' OR "FUNC_FN_source_multiple"(e."fundingSource") THEN e."fundingSource" ELSE 'cycle' END,
         "FUNC_FN_source_multiple"(e."fundingSource"),
         CASE WHEN "FUNC_FN_source_multiple"(e."fundingSource") THEN coalesce(r."overrunFundingSource", 'cycle')
              WHEN e."fundingSource" = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END
  FROM "M_envelopes" e
  LEFT JOIN "FN_envelope_rules" r ON r.parent_id = e.id
  WHERE e.user_id = profil AND coalesce(e.shared, false) = partagees $$;

-- L'argent de chaque sous-élément : ce qui y est payé, ce qui y est engagé en tout, et ce qu'il retire du disponible de son enveloppe.
-- Dans une enveloppe « couverte », il retire le plus grand entre sa part et ce qui y est payé ou engagé ; terminé, ou dans une
-- enveloppe arrêtée, seulement ce qui est payé. Dans les autres enveloppes, il retire sa part déclarée.
CALL "M_PROC_declarer_traitement"('FUNC_FN_soldes_sous_elements', 'profil text, jour date, partagees boolean DEFAULT false',
  $$TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, couverte boolean, "reservedCents" bigint, "paidCents" bigint, "engagedCents" bigint)$$,
  $q$
  WITH flux AS (
    SELECT l."envelopeId", l."requesterType", l."requesterId", sum(l.cents) AS engage, coalesce(sum(l.cents) FILTER (WHERE l.paid), 0) AS paye
    FROM "FUNC_FN_flux_enveloppes"(profil, jour, partagees) l
    WHERE NOT l.before AND l."requesterId" IS NOT NULL
    GROUP BY l."envelopeId", l."requesterType", l."requesterId"
  ),
  parts AS (
    SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents", v.done
    FROM "FUNC_FN_ventilations_enveloppes"(profil) v
  )
  SELECT r."envelopeId", coalesce(p."requesterType", f."requesterType"), coalesce(p."requesterId", f."requesterId"), r.couverte,
         (CASE WHEN NOT r.couverte THEN coalesce(p."shareCents", 0)
               WHEN r.arretee OR coalesce(p.done, false) THEN coalesce(f.paye, 0)
               ELSE @formule(financement.reserveDuSousElement | budget => coalesce(p."shareCents", 0), regle => coalesce(f.paye, 0), engage => coalesce(f.engage - f.paye, 0)) END)::bigint,
         coalesce(f.paye, 0)::bigint, coalesce(f.engage, 0)::bigint
  FROM parts p
  FULL JOIN flux f ON (f."envelopeId", f."requesterType", f."requesterId") = (p."envelopeId", p."requesterType", p."requesterId")
  JOIN "FUNC_FN_regles_enveloppes"(profil, partagees) r ON r."envelopeId" = coalesce(p."envelopeId", f."envelopeId")
  $q$, '10-financement-fn.sql');

-- Les réserves des seules enveloppes « couvertes ». Sans aucune enveloppe couverte, les flux ne sont pas relus.
CREATE OR REPLACE FUNCTION "FUNC_FN_reserves_enveloppes"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, "reservedCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT s."envelopeId", s."requesterType", s."requesterId", s."reservedCents"
  FROM (SELECT count(r."envelopeId") AS nombre FROM "FUNC_FN_regles_enveloppes"(profil, partagees) r WHERE r.couverte HAVING count(r."envelopeId") > 0) x
  CROSS JOIN LATERAL "FUNC_FN_soldes_sous_elements"(profil, jour, partagees) s
  WHERE s.couverte $$;

-- ===================================================================================================================
-- 2. Traitements pré-compilés FN_ (LANGUAGE sql STABLE natif)
-- ===================================================================================================================

CALL "M_PROC_declarer_traitement"(
  'FUNC_FN_enveloppes',
  'profil text, jour date, partagees boolean DEFAULT false',
  $$TABLE (id text, "targetType" text, "funderType" text, "funderId" text,
           "fundingSource" text, "fundingSourceLocked" boolean, regime boolean, "allocationCents" bigint,
           "allocationDate" date, "initialAllocationCents" bigint, "approvedOverrunCents" bigint,
           "billedOverrunCents" bigint, "ceilingCents" bigint, "sharesCents" bigint, "availableCents" bigint,
           "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint, "toPayCents" bigint,
           "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
           "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date,
           "sharesOverCeilingCents" bigint, "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint,
           "minAllocationForPaidCents" bigint, "allocationAfterBillingCents" bigint,
           "allocationAfterAbandonCents" bigint, "abandonNeedCents" bigint, "releasedByAbandonCents" bigint,
           "gapCents" bigint, "keepCents" bigint, "giveBackCents" bigint,
           "allSubItemsDone" boolean, "returnsCount" integer, "pendingOverrunCents" bigint, released boolean,
           "provisionPeriods" integer, "provisionPerPeriodCents" bigint, "provisionStartKey" text,
           "provisionedCents" bigint, "earmarkedCents" bigint, "periodProvisionCents" bigint)$$,
  $q$
    WITH m AS (
      SELECT x.* FROM "M_EXT_2_enveloppes"($1, $2, $3) x
    ),
    d AS (
      SELECT o."envelopeId",
             @somme_filtre(financement.depassementsAccordes ; "FUNC_FN_depassement_accorde"(o.status) | montant => o."amountCents", estAccorde => "FUNC_FN_depassement_accorde"(o.status)::integer, estFacture => "FUNC_FN_depassement_facture"(o.status)::integer) AS accordes,
             @somme(financement.depassementsFactures | montant => o."amountCents", estAccorde => "FUNC_FN_depassement_accorde"(o.status)::integer, estFacture => "FUNC_FN_depassement_facture"(o.status)::integer) AS factures
      FROM "M_envelope_overruns" o
      WHERE o.user_id = $1
      GROUP BY o."envelopeId"
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents"
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    c AS (
      SELECT x."envelopeId", x.couverte, x.facturee, x.arretee, x.source FROM "FUNC_FN_regles_enveloppes"($1, $3) x
    ),
    p AS (
      SELECT x."envelopeId", @somme(financement.parts | montant => x.part) AS parts
      FROM (
        SELECT v."envelopeId", v."shareCents" AS part FROM v JOIN c ON c."envelopeId" = v."envelopeId" AND NOT c.couverte
        WHERE v."shareCents" IS NOT NULL
        UNION ALL
        SELECT w."envelopeId", w."reservedCents" FROM "FUNC_FN_reserves_enveloppes"($1, $2, $3) w
      ) x
      GROUP BY x."envelopeId"
    ),
    r AS (
      SELECT x."envelopeId", coalesce(sum(@formule(financement.complementDemande | demande => x."amountCents", part => v."shareCents")), 0) AS demandes
      FROM "M_envelope_requests" x
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (x."envelopeId", x."requesterType", x."requesterId")
      WHERE x.user_id = $1 AND "FUNC_FN_demande_ouverte"(x.status)
      GROUP BY x."envelopeId"
    ),
    f AS (
      SELECT m.id, m."targetType", m."funderType", m."funderId", m.regime, m."rawAmountCents" AS enveloppe_brute,
             c.source, c.couverte, c.facturee, c.arretee, m."pendingOverrunCents" AS attente,
             m."allocationCents" AS enveloppe, m."allocationDate" AS attribution,
             coalesce(d.accordes, 0)::bigint AS accordes, coalesce(d.factures, 0)::bigint AS factures,
             m."approvedOverrunCents" AS accordes_bruts, CASE WHEN c.facturee THEN m."billableOverrunCents" ELSE 0 END AS facturable,
             m."nextBillingDate" AS prochaine, coalesce(p.parts, 0)::bigint AS parts, coalesce(r.demandes, 0)::bigint AS demandes,
             m."paidCents" AS paye, m."engagedCents" AS engage,
             m."paidBeforeAllocationCents" AS avant, m."unsharedChargesCents" AS hors_parts,
             m."hasPaid" AS regle, m."allSubItemsDone" AS finies, m."returnsCount" AS nb_retours,
             ev."provisionPeriods", ev."provisionPerPeriodCents", ev."provisionStartKey", ev."provisionedCents"
      FROM m
      JOIN "M_envelopes" ev ON (ev.user_id, ev.id) = ($1, m.id)
      JOIN c ON c."envelopeId" = m.id
      LEFT JOIN d ON d."envelopeId" = m.id
      LEFT JOIN p ON p."envelopeId" = m.id
      LEFT JOIN r ON r."envelopeId" = m.id
    ),
    g AS (
      SELECT f.id, f."targetType", f."funderType", f."funderId", f.regime, f.source, f.enveloppe, f.enveloppe_brute,
             f.attribution, f.accordes, f.factures, f.accordes_bruts, f.facturable, f.prochaine, f.parts, f.demandes,
             f.paye, f.engage, f.avant, f.hors_parts, f.regle, f.finies, f.nb_retours, f.couverte, f.facturee, f.arretee, f.attente,
             f."provisionPeriods", f."provisionPerPeriodCents", f."provisionStartKey", f."provisionedCents",
             CASE WHEN f.regime AND f.arretee THEN f.paye
                  WHEN f.regime THEN (@formule(financement.plafond | enveloppe => f.enveloppe, accordes => f.accordes))::bigint END AS plafond,
             CASE WHEN f.regime THEN (@formule(financement.enveloppeApresAbandon | enveloppe => f.enveloppe, paye => f.paye, facture => f.factures))::bigint END AS apres_abandon
      FROM f
    ),
    h AS (
      SELECT g.id, g."targetType", g."funderType", g."funderId", g.regime, g.source, g.enveloppe, g.enveloppe_brute,
             g.attribution, g.accordes, g.factures, g.facturable, g.prochaine, g.parts, g.demandes, g.paye, g.engage,
             g.avant, g.hors_parts, g.regle, g.finies, g.nb_retours, g.plafond, g.apres_abandon, g.facturee, g.arretee, g.attente,
             g."provisionPeriods", g."provisionPerPeriodCents", g."provisionStartKey", g."provisionedCents",
             CASE WHEN g.regime AND g.arretee THEN 0
                  WHEN g.regime THEN (@formule(financement.disponible | enveloppe => g.plafond, reserve => g.parts, horsLot => CASE WHEN g.couverte THEN g.hors_parts ELSE 0 END))::bigint END AS disponible,
             greatest(0, g.paye - g.apres_abandon) AS besoin,
             CASE WHEN g.regime THEN g.plafond ELSE 0 END AS plafond_avant,
             CASE WHEN g.regime THEN g.apres_abandon + least(greatest(0, g.paye - g.apres_abandon), g.accordes_bruts) ELSE 0 END AS plafond_apres,
             (CASE WHEN g.regime AND NOT g.arretee AND g."provisionPeriods" IS NOT NULL
                   THEN @formule(financement.epargneAffectee | provisionne => coalesce(g."provisionedCents", 0), plafond => g.plafond, paye => g.paye)
                   ELSE 0 END)::bigint AS epargne_affectee
      FROM g
    )
    SELECT h.id, h."targetType", h."funderType", h."funderId",
           h.source, h.regime AND h.regle, h.regime, h.enveloppe, h.attribution,
           CASE WHEN h.regime THEN h.enveloppe - h.factures END, h.accordes, h.factures, h.plafond, h.parts,
           h.disponible, h.engage, h.paye,
           CASE WHEN h.regime THEN h.plafond - h.paye END, h.engage - h.paye,
           CASE WHEN h.regime THEN h.plafond - h.engage END, h.demandes, h.avant, h.hors_parts,
           CASE WHEN NOT h.regime THEN 'unallocated' WHEN h.accordes > 0 AND h.facturee THEN 'deficit'
                WHEN h.engage > h.plafond THEN 'at-risk' ELSE 'ok' END,
           h.regime AND h.accordes > 0 AND h.facturee, h.prochaine,
           CASE WHEN h.regime THEN h.parts - h.plafond END, CASE WHEN h.regime THEN h.paye - h.plafond END,
           h.parts - h.accordes, h.paye - h.accordes, h.enveloppe_brute + h.facturable,
           h.apres_abandon, CASE WHEN h.regime THEN h.besoin END,
           (@formule(financement.libereParAbandon | plafondAvant => h.plafond_avant, plafondApres => h.plafond_apres))::bigint,
           h.disponible,
           greatest(h.paye - h.accordes, h.parts - h.accordes, h.factures, 0)::bigint,
           coalesce(h.enveloppe_brute - greatest(h.paye - h.accordes, h.parts - h.accordes, h.factures, 0), 0)::bigint,
           h.finies, h.nb_retours, h.attente, h.arretee,
           h."provisionPeriods", h."provisionPerPeriodCents", h."provisionStartKey", h."provisionedCents",
           h.epargne_affectee,
           (CASE WHEN h.regime AND NOT h.arretee AND h."provisionPeriods" IS NOT NULL
                 THEN @formule(financement.dotationDeLaPeriode | parPeriode => coalesce(h."provisionPerPeriodCents", 0), plafond => h.plafond, paye => h.paye, affecte => h.epargne_affectee)
                 ELSE 0 END)::bigint
    FROM h
    ORDER BY h.id
  $q$,
  '10-financement-fn.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_FN_ventilations',
  'profil text, jour date, partagees boolean DEFAULT false',
  $$TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text,
           "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint,
           "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint, "restMode" text, "restCents" bigint,
           "spentCostCents" bigint, "timeRemainingPct" double precision, "timeRemainingCents" bigint,
           "timeConsumptionPercent" double precision, "timeConsumedCents" bigint, "workConsumptionPercent" double precision,
           "purchaseConsumptionPercent" double precision, "purchaseEquivalentHours" double precision,
           "cashRemainingCents" bigint, "remainingCents" bigint, over boolean, "unusedCents" bigint,
           "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
           "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
           "budgetGaugeCents" bigint, "effectiveSpentCents" bigint, "computedGaugeCents" bigint, "reservedCents" bigint)$$,
  $q$
    WITH e AS (
      SELECT e.id, er."hourlyRateCents",
             CASE WHEN er."taskCostMode" IN ('time-left', 'time-spent') THEN er."taskCostMode" ELSE 'time-left' END AS mode
      FROM "M_envelopes" e
      LEFT JOIN "FN_envelope_rules" er ON er.parent_id = e.id
      WHERE e.user_id = $1
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents",
             v."plannedHours", v."spentHours", v.done, v."budgetGaugeCents", v."effectiveSpentCents"
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    l AS (
      SELECT l."envelopeId", l."requesterType", l."requesterId",
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before), 0)::bigint AS engage,
             coalesce(sum(l.cents) FILTER (WHERE l.paid AND NOT l.before), 0)::bigint AS paye,
             coalesce(bool_or(l.unbounded) FILTER (WHERE NOT l.before), false) AS sans_fin,
             coalesce(sum(l.cents) FILTER (WHERE l.before), 0)::bigint AS avant,
             bool_or(NOT l.before) AS avec_charges, bool_or(l.before) AS avec_avant
      FROM "FUNC_FN_flux_enveloppes"($1, $2, $3) l
      WHERE l."requesterId" IS NOT NULL
      GROUP BY l."envelopeId", l."requesterType", l."requesterId"
    ),
    q AS (
      SELECT x."envelopeId", x."requesterType", x."requesterId", max(x."amountCents") AS demande
      FROM "M_envelope_requests" x
      WHERE x.user_id = $1 AND "FUNC_FN_demande_ouverte"(x.status) AND x."requesterId" IS NOT NULL
      GROUP BY x."envelopeId", x."requesterType", x."requesterId"
    ),
    t AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId" FROM v
      UNION SELECT l."envelopeId", l."requesterType", l."requesterId" FROM l
      UNION SELECT q."envelopeId", q."requesterType", q."requesterId" FROM q
    ),
    x AS (
      SELECT t."envelopeId", t."requesterType", t."requesterId", e.mode, e."hourlyRateCents" AS taux,
             v."shareCents" AS part,
             coalesce(l.engage, 0) AS engage, coalesce(l.paye, 0) AS paye, coalesce(l.sans_fin, false) AS sans_fin,
             coalesce(l.avant, 0) AS avant, coalesce(l.avec_charges, false) AS avec_charges,
             coalesce(l.avec_avant, false) AS avec_avant,
             v."plannedHours" AS prevues, coalesce(v."spentHours", 0) AS passees,
             coalesce(v.done, false) AS terminee, q.demande,
             f."sharesCents" AS parts, f."ceilingCents" AS plafond,
             v."budgetGaugeCents" AS jauge, v."effectiveSpentCents" AS depense_effective,
             coalesce(w."reservedCents", v."shareCents", 0) AS reserve
      FROM t
      JOIN e ON e.id = t."envelopeId"
      JOIN "FUNC_FN_enveloppes"($1, $2, $3) f ON f.id = t."envelopeId"
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
      LEFT JOIN l ON (l."envelopeId", l."requesterType", l."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
      LEFT JOIN q ON (q."envelopeId", q."requesterType", q."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
      LEFT JOIN "FUNC_FN_reserves_enveloppes"($1, $2, $3) w ON (w."envelopeId", w."requesterType", w."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
    ),
    y AS (
      SELECT x."envelopeId", x."requesterType", x."requesterId", x.mode, x.part, x.engage, x.paye, x.sans_fin,
             x.avant, x.prevues, x.terminee, x.demande, x.parts, x.plafond, x.avec_charges, x.avec_avant,
             x.jauge, x.depense_effective, x.reserve,
             (@formule(financement.resteSelonLeTemps | part => x.part, heuresPrevues => x.prevues, heuresPassees => x.passees))::bigint AS reste,
             (@formule(financement.coutDuTempsPasse | tauxHoraire => x.taux, heuresPassees => x.passees))::bigint AS cout_temps,
             (@formule(financement.tempsRestant | heuresPrevues => x.prevues, heuresPassees => x.passees))::double precision AS temps_restant,
             (@formule(financement.tempsConsomme | heuresPrevues => x.prevues, heuresPassees => x.passees))::double precision AS temps_consomme,
             (@formule(financement.consommationAchats | paye => x.paye, part => x.part))::double precision AS achats,
             (@formule(financement.tresorerieRestante | part => x.part, paye => x.paye))::bigint AS tresorerie,
             (@formule(financement.partInutilisee | terminee => x.terminee::integer, ouvert => x.engage - x.paye, part => x.part, paye => x.paye))::bigint AS inutilise
      FROM x
    )
    SELECT y."envelopeId" || '|' || y."requesterId", y."envelopeId", y."requesterType", y."requesterId",
           y.part, y.engage::bigint, y.paye::bigint, (y.engage - y.paye)::bigint, y.sans_fin, y.avant::bigint, y.mode,
           CASE WHEN y.mode = 'time-spent' THEN y.cout_temps ELSE y.reste END, y.cout_temps, y.temps_restant, y.reste,
           y.temps_consomme, (@formule(financement.valeurDuTempsConsomme | part => y.part, reste => y.reste))::bigint, y.temps_consomme, y.achats,
           CASE WHEN y.prevues > 0 AND y.part > 0 THEN y.prevues::double precision * (y.paye::double precision / y.part::double precision) END,
           y.tresorerie, y.reste, coalesce(y.reste < 0, false) OR coalesce(y.paye > y.part, false), y.inutilise,
           y.demande, y.parts - coalesce(y.part, 0) + y.demande - y.plafond,
           CASE WHEN y.demande IS NOT NULL THEN y.parts + greatest(0, y.demande - coalesce(y.part, 0)) - y.plafond END,
           y.avec_charges, y.avec_avant, (y.part - y.engage)::bigint,
           y.jauge, y.depense_effective, (coalesce(y.part, 0) - y.paye)::bigint, y.reserve::bigint
    FROM y
    ORDER BY 1
  $q$,
  '10-financement-fn.sql'
);

-- Ce que chaque source apporte à une enveloppe et ce qu'il en reste. Une enveloppe à une seule source n'a qu'une ligne. Un
-- dépassement accordé s'ajoute à la source que l'enveloppe désigne. `poolBalanceCents` est le solde d'une réserve dédiée, comme une
-- cagnotte : ce qui y a été versé, moins ce qu'elle a déjà payé. Une enveloppe arrêtée qui rend l'argent non dépensé n'a plus rien à prendre nulle part.
CALL "M_PROC_declarer_traitement"('FUNC_FN_sources', 'profil text, jour date, partagees boolean DEFAULT false',
  $$TABLE (id text, "envelopeId" text, source text, "allocatedCents" bigint, "approvedOverrunCents" bigint, "paidCents" bigint,
               "engagedCents" bigint, "fundedInflowCents" bigint, "remainingCents" bigint, "poolBalanceCents" bigint)$$,
  $q$
  WITH c AS (
    SELECT r."envelopeId", r.arretee, r.source, r."multiSources" AS multi, r."sourceDepassement" AS repli FROM "FUNC_FN_regles_enveloppes"(profil, partagees) r
  ),
  apports AS (
    SELECT c."envelopeId", s.source, s."amountCents" AS montant
    FROM c JOIN "M_envelope_sources" s ON s.parent_id = c."envelopeId"
    UNION ALL
    SELECT c."envelopeId", c.source, coalesce(e."amountCents", 0)
    FROM c JOIN "M_envelopes" e ON (e.user_id, e.id) = (profil, c."envelopeId")
    WHERE NOT c.multi
  ),
  accords AS (
    SELECT o."envelopeId", c.repli AS source, sum(o."amountCents") AS montant
    FROM "M_envelope_overruns" o JOIN c ON c."envelopeId" = o."envelopeId"
    WHERE o.user_id = profil AND "FUNC_FN_depassement_accorde"(o.status)
    GROUP BY o."envelopeId", c.repli
  ),
  flux AS (
    SELECT f."envelopeId", CASE WHEN c.multi THEN coalesce(f.source_financement, 'cycle') ELSE coalesce(f.source_financement, c.source) END AS source,
           coalesce(sum(f.cents) FILTER (WHERE f.sorte_flux = 'courant' AND f.paid), 0) AS paye,
           coalesce(sum(f.cents) FILTER (WHERE f.sorte_flux = 'courant'), 0) AS engage,
           coalesce(sum(f.cents) FILTER (WHERE f.sorte_flux = 'alimentation' AND f.paid), 0) AS verse
    FROM "M_FUNC_enveloppe_flux"(profil, jour, partagees) f
    JOIN c ON c."envelopeId" = f."envelopeId"
    WHERE NOT f.before
    GROUP BY 1, 2
  ),
  lignes AS (
    SELECT a."envelopeId", a.source FROM apports a
    UNION SELECT d."envelopeId", d.source FROM accords d
    UNION SELECT f."envelopeId", f.source FROM flux f
  )
  SELECT l."envelopeId" || '|' || l.source, l."envelopeId", l.source, coalesce(a.montant, 0)::bigint, coalesce(d.montant, 0)::bigint, coalesce(f.paye, 0)::bigint,
         coalesce(f.engage, 0)::bigint, coalesce(f.verse, 0)::bigint,
         (CASE WHEN c.arretee THEN 0 ELSE @formule(financement.resteDeLaSource | prevu => coalesce(a.montant, 0) + coalesce(d.montant, 0), regle => coalesce(f.paye, 0)) END)::bigint,
         (coalesce(f.verse, 0) - coalesce(f.paye, 0))::bigint
  FROM lignes l
  JOIN c ON c."envelopeId" = l."envelopeId"
  LEFT JOIN apports a ON (a."envelopeId", a.source) = (l."envelopeId", l.source)
  LEFT JOIN accords d ON (d."envelopeId", d.source) = (l."envelopeId", l.source)
  LEFT JOIN flux f ON (f."envelopeId", f.source) = (l."envelopeId", l.source)
  $q$, '10-financement-fn.sql');

CREATE OR REPLACE FUNCTION "FUNC_FN_abandon"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT z.id, z."envelopeId", z.reste > 0, z.reste > 0 AND z.montant > z.reste, z.reste <= 0,
         CASE WHEN z.reste > 0 THEN least(z.montant, z.reste) ELSE 0 END::bigint
  FROM (
    SELECT o.id, o."envelopeId", o."amountCents" AS montant,
           f."abandonNeedCents" - coalesce(sum(o."amountCents") OVER (
             PARTITION BY o."envelopeId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt"
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS reste,
           row_number() OVER (PARTITION BY o."envelopeId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt") AS rang
    FROM "M_envelope_overruns" o
    JOIN "FUNC_FN_enveloppes"(profil, jour) f ON f.id = o."envelopeId" AND f.regime
    WHERE o.user_id = profil AND o.shared IS NOT TRUE AND "FUNC_FN_depassement_accorde"(o.status)
  ) z
  ORDER BY z."envelopeId", z.rang $$;

CALL "M_PROC_declarer_traitement"(
  'FUNC_FN_reglements',
  'profil text, jour date',
  $$TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text, "amountCents" bigint,
           "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
           "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
           "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint)$$,
  $q$
    WITH l AS (
      SELECT l."operationId", l."envelopeId", l."requesterType", l."requesterId", l.cents, l.is_charge,
             sum(l.cents) OVER (PARTITION BY l."envelopeId", l."requesterType", l."requesterId") AS sous_element
      FROM "FUNC_FN_flux_enveloppes"($1, $2) l
      WHERE l.paid AND NOT l.before AND l."operationId" IS NOT NULL
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents"
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    x AS (
      SELECT l."operationId" AS id, l."envelopeId", l."requesterType", l."requesterId",
             l.cents AS montant, l.sous_element::bigint AS sous_element,
             v."shareCents" AS part, f."availableCents" AS disponible,
             f."paidCents" AS paye, f."ceilingCents" AS plafond
      FROM l
      JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = l."envelopeId" AND f.regime
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (l."envelopeId", l."requesterType", l."requesterId")
      WHERE l.is_charge
    )
    SELECT x.id, x."envelopeId", x."requesterType", x."requesterId", x.montant, x.sous_element,
           (x.sous_element - x.montant)::bigint, greatest(x.montant, x.sous_element)::bigint,
           x.part, (x.sous_element - x.part)::bigint,
           (@formule(financement.depassementDeLAccord | besoin => x.sous_element, part => x.part, disponible => x.disponible))::bigint,
           x.disponible, x.paye, (x.paye - x.montant)::bigint, x.plafond, (x.paye - x.plafond)::bigint
    FROM x
    ORDER BY x.id
  $q$,
  '10-financement-fn.sql'
);

-- ===================================================================================================================
-- 3. Déclaration des procédures FN_ (tables *_res_*, PROC_FN_*, PROC_FN_lot et M_lectures auto-générés)
-- ===================================================================================================================

CALL "M_PROC_declarer_procedure"('FN', 'enveloppes', 10, '10-financement-fn.sql', p_lecture => 'fnEnveloppes');
CALL "M_PROC_declarer_procedure"('FN', 'ventilations', 20, '10-financement-fn.sql', p_lecture => 'fnVentilations');
CALL "M_PROC_declarer_procedure"('FN', 'abandon', 30, '10-financement-fn.sql', p_lecture => 'fnAbandon');
CALL "M_PROC_declarer_procedure"('FN', 'reglements', 40, '10-financement-fn.sql', p_lecture => 'fnReglements');
CALL "M_PROC_declarer_procedure"('FN', 'sources', 50, '10-financement-fn.sql', p_lecture => 'fnSources');
