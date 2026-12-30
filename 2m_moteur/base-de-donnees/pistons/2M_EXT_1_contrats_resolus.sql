-- PISTON NATIF ÉTAGE 1 (2M6) — Résolution des contrats stricts de facto et fusion avec les exceptions acceptées.
-- Lit uniquement les prises d'étage 0 (`2M_EXT_0_elements`, `2M_EXT_0_contrats`).
CREATE VIEW "2M_EXT_1_contrats_resolus" AS
SELECT
  e.id_projet,
  e.id_2iam,
  e.seq_code,
  e.espace_2iam,
  e.trigramme,
  e.type_element,
  e.localisation_archi,
  e.attribut_attache,
  coalesce(e.id_contrat, c.id_contrat) AS id_contrat,
  coalesce(c.version_contrat, '1.0') AS version_contrat,
  coalesce(c.proprietes_defacto, '{}'::jsonb) AS proprietes_defacto,
  e.proprietes_element,
  e.exceptions_acceptees,
  (coalesce(c.proprietes_defacto, '{}'::jsonb) || e.proprietes_element || e.exceptions_acceptees) AS proprietes_effectives,
  (e.exceptions_acceptees <> '{}'::jsonb) AS est_exception,
  coalesce(e.motif_exceptions, '') AS motif_exceptions,
  coalesce(
    ARRAY(
      SELECT cle
      FROM unnest(coalesce(c.cles_obligatoires, ARRAY[]::text[])) AS cle
      WHERE NOT ((coalesce(c.proprietes_defacto, '{}'::jsonb) || e.proprietes_element || e.exceptions_acceptees) ? cle)
    ),
    ARRAY[]::text[]
  ) AS cles_obligatoires_manquantes,
  NOT EXISTS (
    SELECT 1
    FROM unnest(coalesce(c.cles_obligatoires, ARRAY[]::text[])) AS cle
    WHERE NOT ((coalesce(c.proprietes_defacto, '{}'::jsonb) || e.proprietes_element || e.exceptions_acceptees) ? cle)
  ) AS est_conforme_contrat,
  e.statut_element
FROM "2M_EXT_0_elements" e
LEFT JOIN LATERAL (
  SELECT cp.*
  FROM "2M_EXT_0_contrats" cp
  WHERE (e.id_contrat IS NOT NULL AND cp.id_contrat = e.id_contrat)
     OR (e.id_contrat IS NULL AND cp.type_element = e.type_element AND cp.actif AND cp.localisation_archi IN (e.localisation_archi, 'GLOBAL'))
  ORDER BY CASE WHEN cp.id_contrat = e.id_contrat THEN 0 WHEN cp.localisation_archi = e.localisation_archi THEN 1 ELSE 2 END,
           cp.version_contrat DESC
  LIMIT 1
) c ON true;
