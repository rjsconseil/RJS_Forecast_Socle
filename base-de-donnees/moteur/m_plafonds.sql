-- MOTEUR M9b — Taxonomie hybride (`M_EXT_1_taxonomie`) et Moteur de plafonds Live-or-Frozen (`M_EXT_2_plafonds`).
-- 100 % agnostique des domaines consommateurs : consomme exclusivement `M_EXT_0_taxonomie`, `M_reglages`,
-- `M_budget_caps` et `M_snapshot_items` (DAG strict 1 > 0, 2 > 0).

-- Étage 1 DAG (`M_EXT_1_taxonomie`) : fusionne un référentiel standard JSONB réglé (`M_FUNC_reglage`)
-- et les entrées personnalisées admises par `M_EXT_0_taxonomie`.
CREATE OR REPLACE FUNCTION "M_EXT_1_taxonomie"(
  p_profil text, p_cle_reglage text, p_filtre_type text DEFAULT NULL, p_sens_filtre text DEFAULT NULL)
RETURNS TABLE (ref text, cle text, libelle text, sens text, standard boolean, ordre integer)
LANGUAGE sql STABLE ROWS 30 AS $$
  SELECT 'std:' || (s.v ->> 'key'), s.v ->> 'key', s.v ->> 'label', s.v ->> 'direction', true, s.n::integer
  FROM jsonb_array_elements(coalesce("M_FUNC_reglage"(p_cle_reglage), '[]'::jsonb)) WITH ORDINALITY AS s(v, n)
  WHERE (p_sens_filtre IS NULL OR s.v ->> 'direction' = p_sens_filtre)
    AND (s.v -> 'userTypes' IS NULL OR jsonb_typeof(s.v -> 'userTypes') = 'null'
         OR (p_filtre_type IS NOT NULL AND (s.v -> 'userTypes') ? p_filtre_type))
  UNION ALL
  SELECT t.ref, t.cle, t.libelle, t.sens, false, t.ordre
  FROM "M_EXT_0_taxonomie" t
  WHERE t.user_id = p_profil AND (p_sens_filtre IS NULL OR t.sens = p_sens_filtre) $$;

-- Étage 2 DAG (`M_EXT_2_plafonds`) : résolution Live-or-Frozen des plafonds d'un conteneur.
-- Si `p_snapshot_id` est fourni (période figée), lit `M_snapshot_items` (`kind = 'cap'`) ; sinon lit les plafonds actifs `M_budget_caps`.
CREATE OR REPLACE FUNCTION "M_EXT_2_plafonds"(p_profil text, p_conteneur_id text, p_snapshot_id text DEFAULT NULL)
RETURNS TABLE (ref text, "capCents" bigint)
LANGUAGE sql STABLE ROWS 20 AS $$
  SELECT si.item_key, (si.payload ->> 'capCents')::bigint
  FROM "M_snapshot_items" si
  WHERE p_snapshot_id IS NOT NULL
    AND (si.user_id, si.snapshot_id, si.kind) = (p_profil, p_snapshot_id, 'cap')
    AND (si.payload ->> 'capCents') IS NOT NULL
  UNION ALL
  SELECT c."costCenterRef", c."capCents"
  FROM "M_budget_caps" c
  WHERE p_snapshot_id IS NULL
    AND (c.user_id, c."budgetId") = (p_profil, p_conteneur_id)
    AND c.state = 'active'
    AND c."capCents" IS NOT NULL $$;
