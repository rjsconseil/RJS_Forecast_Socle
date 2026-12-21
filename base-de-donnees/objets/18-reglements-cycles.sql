-- Règlements des projets de la vie par cycle (section Mes projets, MP_).
CREATE OR REPLACE FUNCTION "FUNC_MP_reglements_cycles"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "fundingSource" text, "periodKey" text, "paidCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT i."budgetId" || '|' || i."effectiveFundingSource" || '|' || c."periodKey",
         i."budgetId", i."effectiveFundingSource", c."periodKey", sum(i."projectMoveCents")::bigint
  FROM "VIEW_MP_imputations" i
  JOIN "FUNC_CL_cadre_periodes"(profil, jour) c ON c.vie = i."parentBudgetId"
   AND "M_FUNC_dans_periode"(i."effectiveAccountingDate", c."periodStart", c."periodEnd")
  WHERE i.user_id = profil
  GROUP BY i."budgetId", i."effectiveFundingSource", c."periodKey"
  ORDER BY 1 $$;

CALL "M_PROC_declarer_procedure"('MP', 'reglements_cycles', 30, '18-reglements-cycles.sql', p_lecture => 'reglementsCycles');
