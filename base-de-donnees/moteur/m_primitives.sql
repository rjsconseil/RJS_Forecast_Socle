-- MOTEUR M9a — Primitives pures grand-livre, écarts, jauges et tendances glissantes (100 % IMMUTABLE PARALLEL SAFE).
-- Zéro dépendance table : disponible partout, y compris sur un moteur nu sans module métier.

-- Flux signé : entrée positive, sortie négative (NULL si montant absent ou sens inconnu).
CREATE OR REPLACE FUNCTION "M_FUNC_flux_signe"(sens text, montant bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE sens WHEN 'income' THEN montant WHEN 'charge' THEN -montant END $$;

-- Écart signé entre réalisé et prévu (NULL tant que le flux n'est pas réglé).
CREATE OR REPLACE FUNCTION "M_FUNC_ecart_prevu_realise"(regle boolean, montant_effectif bigint, montant_prevu bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN coalesce(regle, false) THEN montant_effectif - montant_prevu END $$;

-- Niveau de consommation d'un plafond : none, low, mid, high, near, over.
CREATE OR REPLACE FUNCTION "M_FUNC_jauge_niveau"(
  plafond bigint, engage bigint, mid integer DEFAULT 50, high integer DEFAULT 75, near integer DEFAULT 90)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN plafond IS NULL OR plafond <= 0 THEN 'none'
              WHEN engage > plafond THEN 'over'
              WHEN engage * 100.0 / plafond >= near THEN 'near'
              WHEN engage * 100.0 / plafond >= high THEN 'high'
              WHEN engage * 100.0 / plafond >= mid THEN 'mid'
              ELSE 'low' END $$;

-- Tendance glissante entre deux moyennes de fenêtres consécutives : hausse, baisse, stable ou NULL.
CREATE OR REPLACE FUNCTION "M_FUNC_tendance_glissante"(recent numeric, precedent numeric) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN recent IS NULL OR precedent IS NULL THEN NULL
              WHEN recent > precedent THEN 'hausse'
              WHEN recent < precedent THEN 'baisse'
              ELSE 'stable' END $$;
