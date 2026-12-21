-- MOTEUR M6 — Temps, Récurrences, Calendrier et Étage 1 `M_EXT_1_flux`.
-- 100 % agnostique des tables métier : consomme exclusivement les bus d'admission `M_EXT_0_mouvements`,
-- `M_EXT_0_series` et `M_EXT_0_evenements` (DAG strict 1 > 0).

CREATE OR REPLACE FUNCTION "M_FUNC_fenetre_debut"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour - interval '3 years')::date $$;

CREATE OR REPLACE FUNCTION "M_FUNC_fenetre_fin"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour + interval '3 years')::date $$;

CREATE OR REPLACE FUNCTION "M_FUNC_moyenne_mensuelle"(montant bigint, cadence text) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN montant IS NULL THEN NULL
              WHEN cadence = 'daily'   THEN floor(montant::numeric * 365 / 12 + 0.5)::bigint
              WHEN cadence = 'weekly'  THEN floor(montant::numeric * 52 / 12 + 0.5)::bigint
              WHEN cadence = 'yearly'  THEN floor(montant::numeric / 12 + 0.5)::bigint
              ELSE montant END $$;

-- Générateur O(1) d'occurrences dans [debut, min(fin, jusqua)] pour cadences daily / weekly / monthly / yearly.
CREATE OR REPLACE FUNCTION "M_FUNC_occurrences"(premiere date, cadence text, fin date, debut date, jusqua date)
RETURNS SETOF date LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT x.jour
  FROM (SELECT CASE WHEN cadence = 'yearly' THEN 12 ELSE 1 END AS pas, least(fin, jusqua) AS borne
        WHERE cadence IN ('daily', 'weekly', 'monthly', 'yearly')) p
  CROSS JOIN LATERAL generate_series(
    CASE WHEN cadence = 'daily'  THEN greatest(0, (debut - premiere) - 1)
         WHEN cadence = 'weekly' THEN greatest(0, (debut - premiere) / 7 - 1)
         ELSE greatest(0, floor("M_FUNC_mois_ecoules"(premiere, debut)::numeric / p.pas)::integer - 1) END,
    CASE WHEN cadence = 'daily'  THEN (p.borne - premiere)
         WHEN cadence = 'weekly' THEN (p.borne - premiere) / 7
         ELSE floor("M_FUNC_mois_ecoules"(premiere, p.borne)::numeric / p.pas)::integer END) AS rang(n)
  CROSS JOIN LATERAL (
    SELECT CASE WHEN cadence = 'daily'  THEN premiere + rang.n
                WHEN cadence = 'weekly' THEN premiere + 7 * rang.n
                ELSE (premiere + make_interval(months => rang.n * p.pas))::date END AS jour) x
  WHERE "M_FUNC_dans_periode"(x.jour, debut, p.borne)
  ORDER BY x.jour $$;

-- Étage 1 DAG (`M_EXT_1_flux`, consomme uniquement `M_EXT_0_mouvements` + `M_EXT_0_series`) :
-- Flux temporel unifié (mouvements effectifs + occurrences projetées non matérialisées) pour un profil et une fenêtre.
CREATE OR REPLACE FUNCTION "M_EXT_1_flux"(profil text, debut date, jusqua date, aujourdhui date)
RETURNS TABLE (
  id text,
  sorte text,
  mouvement_id text,
  serie_id text,
  occurrence_date date,
  conteneur_id text,
  element_id text,
  sens text,
  libelle text,
  date_prevue date,
  montant_prevu bigint,
  date_effective date,
  montant_effectif bigint,
  date_imputation date,
  regle boolean,
  source_financement text,
  poste_ref text,
  gain_independant boolean,
  depassee boolean,
  origin_table text
) LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT m.id, 'mouvement'::text, m.id, m.serie_id, m.occurrence_date, m.conteneur_id, m.element_id,
         m.sens, m.libelle, m.date_prevue, m.montant_prevu, m.date_effective, m.montant,
         m.date_imputation, m.regle, m.source_financement, m.poste_ref, m.gain_independant,
         (NOT coalesce(m.regle, false) AND m.date_prevue < aujourdhui), m.origin_table
  FROM "M_EXT_0_mouvements" m
  WHERE m.user_id = profil AND coalesce(m.compte, false) AND "M_FUNC_dans_periode"(m.date_prevue, debut, jusqua)
  UNION ALL
  SELECT s.id || '@' || to_char(d.jour, 'YYYY-MM-DD'), 'occurrence'::text, NULL::text, s.id, d.jour,
         s.conteneur_id, s.element_id, s.sens, s.libelle, d.jour, s.montant, NULL::date, NULL::bigint,
         NULL::date, false, s.source_financement, s.poste_ref, false, (d.jour < aujourdhui), s.origin_table
  FROM "M_EXT_0_series" s
  CROSS JOIN LATERAL "M_FUNC_occurrences"(s.date_debut, s.cadence, s.date_fin, debut, jusqua) AS d(jour)
  WHERE s.user_id = profil AND s.annulee IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM "M_EXT_0_mouvements" m
      WHERE m.user_id = s.user_id AND m.serie_id = s.id AND m.occurrence_date = d.jour
    ) $$;

-- Vue calendrier moteur pure sur le bus d'admission `M_EXT_0_evenements`.
CREATE OR REPLACE VIEW "M_VIEW_calendrier" AS
SELECT user_id, id, sorte, date_evt, libelle, statut, conteneur_id, element_id, montant
FROM "M_EXT_0_evenements";

-- Primitives pures d'arithmétique de périodes mensuelles ancrées (M6/M7, 100 % IMMUTABLE PARALLEL SAFE).
CREATE OR REPLACE FUNCTION "M_FUNC_periode_rang"(jour date, ancrage integer) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT (extract(year FROM jour) * 12 + extract(month FROM jour) - 1)::integer
       - CASE WHEN extract(day FROM jour) < ancrage THEN 1 ELSE 0 END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_debut"(rang integer, ancrage integer) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT make_date(floor(rang / 12.0)::integer, (rang - floor(rang / 12.0)::integer * 12) + 1, ancrage) $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_fin"(rang integer, ancrage integer) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT "M_FUNC_periode_debut"(rang + 1, ancrage) - 1 $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_cle"(rang integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lpad(floor(rang / 12.0)::integer::text, 4, '0') || '-' || lpad(((rang - floor(rang / 12.0)::integer * 12) + 1)::text, 2, '0') $$;

CREATE OR REPLACE FUNCTION "M_FUNC_cle_rang"(cle text) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT split_part(cle, '-', 1)::integer * 12 + split_part(cle, '-', 2)::integer - 1 $$;

CREATE OR REPLACE FUNCTION "M_FUNC_id_cycle"(rang integer, premier_rang integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN rang - premier_rang + 1 >= 1 THEN
    (ARRAY['JAN','FEV','MAR','AVR','MAI','JUN','JUL','AOU','SEP','OCT','NOV','DEC'])[(rang - floor(rang / 12.0)::integer * 12) + 1]
    || lpad((floor(rang / 12.0)::integer % 100)::text, 2, '0') || '_' || lpad((rang - premier_rang + 1)::text, 5, '0') END $$;
