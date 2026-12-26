-- Adaptateur mince de la zone Financement (FN_) vers le moteur de Financement autonome (`"Financement"."F_EXT_*"`).
-- Zéro calcul ni duplication SQL ici : les 11 pistons compilés vivent intégralement dans le schéma `"Financement"`
-- (`f_moteur/`, installé par `base-de-donnees/installation/financement.mjs`). Ce fichier expose uniquement les
-- signatures `FUNC_FN_*` attendues par les sections consommatrices (`11-budget.sql`, `14-projet-de-vie.sql`,
-- `15-projets-finances.sql`, `20-famille.sql`) et les 5 procédures `PROC_FN_*` / `PROC_FN_lot`.

CREATE OR REPLACE FUNCTION "FUNC_FN_soldes_sous_elements"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, couverte boolean, "reservedCents" bigint, "paidCents" bigint, "engagedCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT b.envelope_id, b.item_type, b.item_id, r.covered, b.reserved_cents, b.paid_cents, b.engaged_cents
  FROM "Financement"."F_EXT_3_balances"(profil, jour, partagees) b
  JOIN "Financement"."F_EXT_1_rules"(profil, partagees) r ON r.envelope_id = b.envelope_id
  WHERE b.item_id IS NOT NULL $$;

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
BEGIN
  RETURN QUERY SELECT * FROM "Financement"."F_EXT_4_envelopes"(profil, jour, partagees);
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
BEGIN
  RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_items"(profil, jour, partagees);
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_sources"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  id text, "envelopeId" text, source text, "allocatedCents" bigint, "approvedOverrunCents" bigint, "paidCents" bigint,
  "engagedCents" bigint, "fundedInflowCents" bigint, "remainingCents" bigint, "poolBalanceCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
BEGIN
  RETURN QUERY SELECT * FROM "Financement"."F_EXT_4_sources"(profil, jour, partagees);
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_abandon"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint)
LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
BEGIN
  RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_abandonment"(profil, jour);
END $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_reglements"(profil text, jour date)
RETURNS TABLE (
  id text, "envelopeId" text, "requesterType" text, "requesterId" text, "amountCents" bigint,
  "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
  "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
  "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint
) LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan AS $$
BEGIN
  RETURN QUERY SELECT * FROM "Financement"."F_EXT_5_settlements"(profil, jour);
END $$;

-- Déclaration des procédures FN_ (tables *_res_*, PROC_FN_*, PROC_FN_lot et M_lectures auto-générés).
CALL "M_PROC_declarer_procedure"('FN', 'enveloppes', 10, '10-financement-fn.sql', p_lecture => 'fnEnveloppes');
CALL "M_PROC_declarer_procedure"('FN', 'ventilations', 20, '10-financement-fn.sql', p_lecture => 'fnVentilations');
CALL "M_PROC_declarer_procedure"('FN', 'abandon', 30, '10-financement-fn.sql', p_lecture => 'fnAbandon');
CALL "M_PROC_declarer_procedure"('FN', 'reglements', 40, '10-financement-fn.sql', p_lecture => 'fnReglements');
CALL "M_PROC_declarer_procedure"('FN', 'sources', 50, '10-financement-fn.sql', p_lecture => 'fnSources');
