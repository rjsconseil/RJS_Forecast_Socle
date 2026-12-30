-- Adaptateur mince de la zone Financement (FN_) vers les 6 tables de résultats standardisées du Moteur Autonome
-- de Financement (`"Financement"."F_res_*"`).
-- Zéro calcul ni duplication SQL ici :
--   · tous les calculs vivent exclusivement dans le schéma hermétique `"Financement"` (`f_moteur/`, 0 dépendance hôte) ;
--   · en régime nominal (`PROC_FN_preparer_resultats` exécuté en écriture/lot), les 6 fonctions lisent UNIQUEMENT les
--     tables de résultats matérialisées `"Financement"."F_res_*"` (en O(1) par `(user_id, shared, result_rank)`) ;
--   · en cas de lecture RO sur un jour tout juste changé (minuit) avant rafraîchissement asynchrone, repli sûr sans erreur.

CREATE OR REPLACE FUNCTION "FUNC_FN_soldes_sous_elements"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, couverte boolean, "reservedCents" bigint, "paidCents" bigint, "engagedCents" bigint)
LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
DECLARE
  v_shared constant boolean := coalesce(partagees, false);
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_balances', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_balances', profil, jour, v_shared), v_shared) THEN
    RETURN QUERY
      SELECT b."envelopeId", b."requesterType", b."requesterId", b.covered, b."reservedCents", b."paidCents", b."engagedCents"
      FROM "Financement"."F_res_balances" b
      WHERE b.user_id = profil AND b.shared = v_shared
      ORDER BY b.result_rank;
  ELSE
    RETURN QUERY
      SELECT b."envelopeId", b."requesterType", b."requesterId", b.covered, b."reservedCents", b."paidCents", b."engagedCents"
      FROM "Financement"."F_EXT_4_item_balances"(profil, jour, v_shared) b;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppes"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  id text, "targetType" text, "funderType" text, "funderId" text,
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
  "provisionedCents" bigint, "earmarkedCents" bigint, "periodProvisionCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
DECLARE
  v_shared constant boolean := coalesce(partagees, false);
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_envelopes', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_envelopes', profil, jour, v_shared), v_shared) THEN
    RETURN QUERY
      SELECT e.id, e."targetType", e."funderType", e."funderId",
             e."fundingSource", e."fundingSourceLocked", e.regime, e."allocationCents",
             e."allocationDate", e."initialAllocationCents", e."approvedOverrunCents",
             e."billedOverrunCents", e."ceilingCents", e."sharesCents", e."availableCents",
             e."engagedCents", e."paidCents", e."remainingCents", e."toPayCents",
             e."uncommittedCents", e."pendingRequestsCents", e."paidBeforeAllocationCents",
             e."unsharedChargesCents", e.state, e.deficit, e."nextBillingDate",
             e."sharesOverCeilingCents", e."paidOverCeilingCents", e."minAllocationForSharesCents",
             e."minAllocationForPaidCents", e."allocationAfterBillingCents",
             e."allocationAfterAbandonCents", e."abandonNeedCents", e."releasedByAbandonCents",
             e."gapCents", e."keepCents", e."giveBackCents",
             e."allSubItemsDone", e."returnsCount", e."pendingOverrunCents", e.released,
             e."provisionPeriods", e."provisionPerPeriodCents", e."provisionStartKey",
             e."provisionedCents", e."earmarkedCents", e."periodProvisionCents"
      FROM "Financement"."F_res_envelopes" e
      WHERE e.user_id = profil AND e.shared = v_shared
      ORDER BY e.result_rank;
  ELSE
    RETURN QUERY SELECT * FROM "Financement"."F_EXT_4_envelopes"(profil, jour, v_shared);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_ventilations"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  id text, "envelopeId" text, "requesterType" text, "requesterId" text,
  "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint,
  "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint, "restMode" text, "restCents" bigint,
  "spentCostCents" bigint, "timeRemainingPct" double precision, "timeRemainingCents" bigint,
  "timeConsumptionPercent" double precision, "timeConsumedCents" bigint, "workConsumptionPercent" double precision,
  "purchaseConsumptionPercent" double precision, "purchaseEquivalentHours" double precision,
  "cashRemainingCents" bigint, "remainingCents" bigint, over boolean, "unusedCents" bigint,
  "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
  "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
  "budgetGaugeCents" bigint, "effectiveSpentCents" bigint, "computedGaugeCents" bigint, "reservedCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
DECLARE
  v_shared constant boolean := coalesce(partagees, false);
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_items', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_items', profil, jour, v_shared), v_shared) THEN
    RETURN QUERY
      SELECT v.id, v."envelopeId", v."requesterType", v."requesterId",
             v."shareCents", v."engagedCents", v."paidCents",
             v."openCents", v.unbounded, v."paidBeforeCents", v."restMode", v."restCents",
             v."spentCostCents", v."timeRemainingPct", v."timeRemainingCents",
             v."timeConsumptionPercent", v."timeConsumedCents", v."workConsumptionPercent",
             v."purchaseConsumptionPercent", v."purchaseEquivalentHours",
             v."cashRemainingCents", v."remainingCents", v.over, v."unusedCents",
             v."requestCents", v."requestOverCeilingCents", v."requestTopUpOverCeilingCents",
             v."hasCharges", v."hasPaidBefore", v."notPlannedCents",
             v."budgetGaugeCents", v."effectiveSpentCents", v."computedGaugeCents", v."reservedCents"
      FROM "Financement"."F_res_items" v
      WHERE v.user_id = profil AND v.shared = v_shared
      ORDER BY v.result_rank;
  ELSE
    RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_items"(profil, jour, v_shared);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_sources"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  id text, "envelopeId" text, source text, "allocatedCents" bigint, "approvedOverrunCents" bigint, "paidCents" bigint,
  "engagedCents" bigint, "fundedInflowCents" bigint, "remainingCents" bigint, "poolBalanceCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
DECLARE
  v_shared constant boolean := coalesce(partagees, false);
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_sources', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_sources', profil, jour, v_shared), v_shared) THEN
    RETURN QUERY
      SELECT s.id, s."envelopeId", s.source, s."allocatedCents", s."approvedOverrunCents", s."paidCents",
             s."engagedCents", s."fundedInflowCents", s."remainingCents", s."poolBalanceCents"
      FROM "Financement"."F_res_sources" s
      WHERE s.user_id = profil AND s.shared = v_shared
      ORDER BY s.result_rank;
  ELSE
    RETURN QUERY SELECT * FROM "Financement"."F_EXT_4_sources"(profil, jour, v_shared);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_abandon"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint)
LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_abandonment', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_abandonment', profil, jour, false), false) THEN
    RETURN QUERY
      SELECT a.id, a."envelopeId", a.kept, a.trimmed, a.cancelled, a."keptCents"
      FROM "Financement"."F_res_abandonment" a
      WHERE a.user_id = profil AND a.shared = false
      ORDER BY a.result_rank;
  ELSE
    RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_abandonment"(profil, jour);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_reglements"(profil text, jour date)
RETURNS TABLE (
  id text, "envelopeId" text, "requesterType" text, "requesterId" text, "amountCents" bigint,
  "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
  "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
  "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
BEGIN
  IF "Financement"."F_FUNC_is_current"('F_PROC_settlements', profil, "Financement"."F_FUNC_fingerprint"('F_PROC_settlements', profil, jour, false), false) THEN
    RETURN QUERY
      SELECT r.id, r."envelopeId", r."requesterType", r."requesterId", r."amountCents",
             r."itemPaidCents", r."itemPaidOthersCents", r."neededShareCents", r."shareCents",
             r."overShareCents", r."grantOverrunCents", r."availableCents",
             r."envelopePaidCents", r."envelopePaidOthersCents", r."ceilingCents", r."overCeilingCents"
      FROM "Financement"."F_res_settlements" r
      WHERE r.user_id = profil AND r.shared = false
      ORDER BY r.result_rank;
  ELSE
    RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_settlements"(profil, jour);
  END IF;
END $$;

-- Déclaration des procédures FN_ (tables *_res_*, PROC_FN_*, PROC_FN_lot et M_lectures auto-générés).
CALL "M_PROC_declarer_procedure"('FN', 'enveloppes', 10, '10-financement-fn.sql', p_lecture => 'fnEnveloppes');
CALL "M_PROC_declarer_procedure"('FN', 'ventilations', 20, '10-financement-fn.sql', p_lecture => 'fnVentilations');
CALL "M_PROC_declarer_procedure"('FN', 'abandon', 30, '10-financement-fn.sql', p_lecture => 'fnAbandon');
CALL "M_PROC_declarer_procedure"('FN', 'reglements', 40, '10-financement-fn.sql', p_lecture => 'fnReglements');
CALL "M_PROC_declarer_procedure"('FN', 'sources', 50, '10-financement-fn.sql', p_lecture => 'fnSources');
