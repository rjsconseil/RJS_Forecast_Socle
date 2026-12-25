-- MOTEUR M6 — Temps, Récurrences, Calendrier et Étage 1 `M_EXT_1_flux`.
-- 100 % agnostique des tables métier : consomme exclusivement les bus d'admission `M_EXT_0_mouvements`,
-- `M_EXT_0_series` et `M_EXT_0_evenements` (DAG strict 1 > 0).

CREATE OR REPLACE FUNCTION "M_FUNC_fenetre_debut"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour - interval '3 years')::date $$;

CREATE OR REPLACE FUNCTION "M_FUNC_fenetre_fin"(jour date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT (jour + interval '3 years')::date $$;

-- Générateur O(1) d'occurrences dans [debut, min(fin, jusqua)] pour cadences daily / weekly / monthly / quarterly / yearly.
CREATE OR REPLACE FUNCTION "M_FUNC_occurrences"(premiere date, cadence text, fin date, debut date, jusqua date)
RETURNS SETOF date LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT x.jour
  FROM (SELECT CASE cadence WHEN 'yearly' THEN 12 WHEN 'quarterly' THEN 3 ELSE 1 END AS pas, least(fin, jusqua) AS borne
        WHERE cadence IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')) p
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
-- `partages` choisit les lignes d'une personne (par défaut) ou celles d'un budget tenu à plusieurs dans le même compte.
CREATE OR REPLACE FUNCTION "M_EXT_1_flux"(profil text, debut date, jusqua date, aujourdhui date, partages boolean DEFAULT false)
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
  WHERE m.user_id = profil AND (m.partage IS TRUE) = partages AND coalesce(m.compte, false) AND "M_FUNC_dans_periode"(m.date_prevue, debut, jusqua)
  UNION ALL
  SELECT s.id || '@' || to_char(d.jour, 'YYYY-MM-DD'), 'occurrence'::text, NULL::text, s.id, d.jour,
         s.conteneur_id, s.element_id, s.sens, s.libelle, d.jour, s.montant, NULL::date, NULL::bigint,
         NULL::date, false, s.source_financement, s.poste_ref, false, (d.jour < aujourdhui), s.origin_table
  FROM "M_EXT_0_series" s
  CROSS JOIN LATERAL "M_FUNC_occurrences"(s.date_debut, s.cadence, s.date_fin, debut, jusqua) AS d(jour)
  WHERE s.user_id = profil AND (s.partage IS TRUE) = partages AND s.annulee IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM "M_EXT_0_mouvements" m
      WHERE m.user_id = s.user_id AND m.serie_id = s.id AND m.occurrence_date = d.jour
    ) $$;

-- Vue calendrier moteur pure sur le bus d'admission `M_EXT_0_evenements`.
CREATE OR REPLACE VIEW "M_VIEW_calendrier" AS
SELECT user_id, id, sorte, date_evt, libelle, statut, conteneur_id, element_id, montant
FROM "M_EXT_0_evenements";

-- Primitives pures d'arithmétique de périodes ancrées multi-cadences (M6/M7, 100 % IMMUTABLE PARALLEL SAFE).
-- Cadences prises en charge : 'monthly' (défaut, clé AAAA-MM), 'quarterly' (AAAA-Q1..Q4), 'weekly' et 'biweekly' (AAAA-MM-JJ).
CREATE OR REPLACE FUNCTION "M_FUNC_periode_rang"(jour date, ancrage integer, frequence text DEFAULT 'monthly') RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE frequence
    WHEN 'weekly' THEN floor((jour - (DATE '2000-01-03' + (((ancrage - 1) % 7)))) / 7.0)::integer
    WHEN 'biweekly' THEN floor((jour - (DATE '2000-01-03' + (((ancrage - 1) % 7)))) / 14.0)::integer
    WHEN 'quarterly' THEN floor(((extract(year FROM jour) * 12 + extract(month FROM jour) - 1)::integer
      - CASE WHEN extract(day FROM jour) < ancrage THEN 1 ELSE 0 END) / 3.0)::integer
    ELSE (extract(year FROM jour) * 12 + extract(month FROM jour) - 1)::integer
      - CASE WHEN extract(day FROM jour) < ancrage THEN 1 ELSE 0 END
  END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_debut"(rang integer, ancrage integer, frequence text DEFAULT 'monthly') RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE frequence
    WHEN 'weekly' THEN (DATE '2000-01-03' + (((ancrage - 1) % 7)) + rang * 7)
    WHEN 'biweekly' THEN (DATE '2000-01-03' + (((ancrage - 1) % 7)) + rang * 14)
    WHEN 'quarterly' THEN make_date(floor((rang * 3) / 12.0)::integer, ((rang * 3) - floor((rang * 3) / 12.0)::integer * 12) + 1, ancrage)
    ELSE make_date(floor(rang / 12.0)::integer, (rang - floor(rang / 12.0)::integer * 12) + 1, ancrage)
  END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_fin"(rang integer, ancrage integer, frequence text DEFAULT 'monthly') RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT "M_FUNC_periode_debut"(rang + 1, ancrage, frequence) - 1 $$;

CREATE OR REPLACE FUNCTION "M_FUNC_periode_cle"(rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE frequence
    WHEN 'weekly' THEN to_char("M_FUNC_periode_debut"(rang, ancrage, 'weekly'), 'YYYY-MM-DD')
    WHEN 'biweekly' THEN to_char("M_FUNC_periode_debut"(rang, ancrage, 'biweekly'), 'YYYY-MM-DD')
    WHEN 'quarterly' THEN lpad(floor(rang / 4.0)::integer::text, 4, '0') || '-Q' || ((rang - floor(rang / 4.0)::integer * 4) + 1)::text
    ELSE lpad(floor(rang / 12.0)::integer::text, 4, '0') || '-' || lpad(((rang - floor(rang / 12.0)::integer * 12) + 1)::text, 2, '0')
  END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_cle_rang"(cle text, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE frequence
    WHEN 'weekly' THEN "M_FUNC_periode_rang"(cle::date, ancrage, 'weekly')
    WHEN 'biweekly' THEN "M_FUNC_periode_rang"(cle::date, ancrage, 'biweekly')
    WHEN 'quarterly' THEN split_part(cle, '-Q', 1)::integer * 4 + split_part(cle, '-Q', 2)::integer - 1
    ELSE split_part(cle, '-', 1)::integer * 12 + split_part(cle, '-', 2)::integer - 1
  END $$;

CREATE OR REPLACE FUNCTION "M_FUNC_id_cycle"(rang integer, premier_rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN rang - premier_rang + 1 >= 1 THEN
    (ARRAY['JAN','FEV','MAR','AVR','MAI','JUN','JUL','AOU','SEP','OCT','NOV','DEC'])[extract(month FROM "M_FUNC_periode_debut"(rang, ancrage, frequence))::integer]
    || lpad((extract(year FROM "M_FUNC_periode_debut"(rang, ancrage, frequence))::integer % 100)::text, 2, '0')
    || '_' || lpad((rang - premier_rang + 1)::text, 5, '0') END $$;
