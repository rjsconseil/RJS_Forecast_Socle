-- Cycles : périodes et identifiants calculés par la base. Une période commence le jour d'ancrage (1 à 28) d'un mois
-- et finit la veille du même jour le mois suivant ; son rang est le nombre de mois depuis l'an 0 du mois où elle
-- commence, sa clé ce mois (AAAA-MM). Les écrans lisent les périodes par la lecture `periodes` ; cycle/periods.mjs garde
-- les mêmes règles pour les services qui calculent une période hors de cette lecture (test de concordance).

-- Rang de la période qui contient un jour.
CREATE OR REPLACE FUNCTION "FUNC_CL_periode_rang"(jour date, ancrage integer) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT (extract(year FROM jour) * 12 + extract(month FROM jour) - 1)::integer
       - CASE WHEN extract(day FROM jour) < ancrage THEN 1 ELSE 0 END $$;

-- Premier jour d'une période.
CREATE OR REPLACE FUNCTION "FUNC_CL_periode_debut"(rang integer, ancrage integer) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT make_date(floor(rang / 12.0)::integer, (rang - floor(rang / 12.0)::integer * 12) + 1, ancrage) $$;

-- Dernier jour d'une période : la veille du début de la suivante.
CREATE OR REPLACE FUNCTION "FUNC_CL_periode_fin"(rang integer, ancrage integer) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "FUNC_CL_periode_debut"(rang + 1, ancrage) - 1 $$;

-- Clé d'une période : le mois où elle commence (AAAA-MM).
CREATE OR REPLACE FUNCTION "FUNC_CL_periode_cle"(rang integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lpad(floor(rang / 12.0)::integer::text, 4, '0') || '-' || lpad(((rang - floor(rang / 12.0)::integer * 12) + 1)::text, 2, '0') $$;

-- Identifiant d'un cycle (MMMAA_NNNNN) : code du mois où il commence, année sur deux chiffres, puis son rang depuis
-- le premier cycle, sur cinq chiffres au moins (NOV26_00001, DEC26_00002). Rien avant le premier cycle.
CREATE OR REPLACE FUNCTION "FUNC_CL_id_cycle"(rang integer, premier_rang integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN rang - premier_rang + 1 >= 1 THEN
    (ARRAY['JAN','FEV','MAR','AVR','MAI','JUN','JUL','AOU','SEP','OCT','NOV','DEC'])[(rang - floor(rang / 12.0)::integer * 12) + 1]
    || lpad((floor(rang / 12.0)::integer % 100)::text, 2, '0') || '_' || lpad((rang - premier_rang + 1)::text, 5, '0') END $$;

-- Cycle actif : seul un lien de cycle à l'état « active » a des périodes (même règle que cycleBounds).
CREATE OR REPLACE FUNCTION "FUNC_CL_cycle_actif"(etat text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(etat = 'active', false) $$;

-- Périodes d'un cycle jusqu'au jour donné : de la première (celle de la date de début) à la courante (celle du jour,
-- ou la première si le cycle commence plus tard). Une période enregistrée (ouverte) garde son identifiant ; une
-- période pas encore enregistrée reçoit celui qu'elle aura à son ouverture.
CREATE OR REPLACE FUNCTION "FUNC_CL_periodes"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               "idCycle" text, "opened" boolean, "current" boolean)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT l.id, "FUNC_CL_periode_cle"(p.rang), "FUNC_CL_periode_debut"(p.rang, l."anchorDay"),
         "FUNC_CL_periode_fin"(p.rang, l."anchorDay"), p.rang - b.premier + 1,
         coalesce(c."idCycle", "FUNC_CL_id_cycle"(p.rang, b.premier)), c.id IS NOT NULL, p.rang = b.courant
  FROM "CL_cycle_links" l
  CROSS JOIN LATERAL (SELECT "FUNC_CL_periode_rang"(l."startDate", l."anchorDay") AS premier,
                             greatest("FUNC_CL_periode_rang"(l."startDate", l."anchorDay"),
                                      "FUNC_CL_periode_rang"(jour, l."anchorDay")) AS courant) b
  CROSS JOIN LATERAL generate_series(b.premier, b.courant) AS p(rang)
  LEFT JOIN "CL_cycles" c
    ON c.user_id = l.user_id AND c."cycleLinkId" = l.id AND c."periodKey" = "FUNC_CL_periode_cle"(p.rang)
  WHERE l.user_id = profil AND "FUNC_CL_cycle_actif"(l.state) $$;
