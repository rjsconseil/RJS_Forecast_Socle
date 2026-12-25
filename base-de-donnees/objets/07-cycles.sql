-- Cycles : façades produit adossées aux organes moteur M6/M7 (`m_temps.sql`, `m_cycles.sql`, `m_cycles_clotures.sql`).

CREATE OR REPLACE FUNCTION "FUNC_CL_periode_rang"(jour date, ancrage integer, frequence text DEFAULT 'monthly') RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_periode_rang"(jour, ancrage, frequence) $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_periode_debut"(rang integer, ancrage integer, frequence text DEFAULT 'monthly') RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_periode_debut"(rang, ancrage, frequence) $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_periode_fin"(rang integer, ancrage integer, frequence text DEFAULT 'monthly') RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_periode_fin"(rang, ancrage, frequence) $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_periode_cle"(rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_periode_cle"(rang, ancrage, frequence) $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_cle_rang"(cle text, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_cle_rang"(cle, ancrage, frequence) $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_id_cycle"(rang integer, premier_rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT "M_FUNC_id_cycle"(rang, premier_rang, ancrage, frequence) $$;

-- Cycle actif : seul un lien de cycle à l'état « active » a des périodes (synchronisé depuis M_etats).
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_CL_cycle_actif', 'etat', 'M_cycle_links', 'state', 'actif');

-- Périodes d'un cycle jusqu'au jour donné : délègue au moteur M7 (`M_FUNC_cycle_periodes`).
CREATE OR REPLACE FUNCTION "FUNC_CL_periodes"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               "idCycle" text, "opened" boolean, "current" boolean)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT * FROM "M_FUNC_cycle_periodes"(profil, jour) $$;

-- Cadre unique des liaisons de cycle actives : relie le cadre moteur M7 (`M_FUNC_cycle_cadre`) à la composition BPM.
CREATE OR REPLACE FUNCTION "FUNC_CL_liaisons_cadre"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, vie text, "patrimoineId" text, ancrage integer, frequence text, premier integer, courant integer,
               ouvert integer, phase text, "clotureRang" integer, retard integer, "aCloturer" integer,
               "ouvertDepuis" date, "ouvertJusqua" date)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 2 AS $$
  SELECT c."cycleLinkId", c."budgetId", m."patrimoineId", c.ancrage, c.frequence, c.premier, c.courant, c.ouvert,
         c.phase, c."clotureRang", c.retard, c."aCloturer", c."ouvertDepuis", c."ouvertJusqua"
  FROM "M_FUNC_cycle_cadre"(profil, jour) c
  JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (profil, c."budgetId") $$;

-- Cadre unique des périodes lisibles du cycle actif (joint aux clôtures `M_closures`).
CREATE OR REPLACE FUNCTION "FUNC_CL_cadre_periodes"(profil text, jour date, limite integer DEFAULT NULL)
RETURNS TABLE ("cycleLinkId" text, vie text, "patrimoineId" text, "periodKey" text, "periodStart" date, "periodEnd" date,
               rank integer, courante boolean, status text, "ouvertDepuis" date, "ouvertJusqua" date, "aCloturer" integer,
               "closureId" text, "closureResultCents" bigint, "capsFrozen" boolean, "bilanRecorded" boolean,
               "capitalizedCents" bigint, "projectsCents" bigint, "withdrawnCents" bigint, "receivedCents" bigint,
               "spentCents" bigint)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 24 AS $$
  SELECT c."cycleLinkId", c.vie, c."patrimoineId", "M_FUNC_periode_cle"(p.rang, c.ancrage, c.frequence),
         "M_FUNC_periode_debut"(p.rang, c.ancrage, c.frequence), "M_FUNC_periode_fin"(p.rang, c.ancrage, c.frequence),
         p.rang - c.premier + 1, p.rang = c.courant,
         CASE WHEN k.id IS NOT NULL THEN 'closed'
              WHEN "M_FUNC_periode_fin"(p.rang, c.ancrage, c.frequence) < jour THEN 'ended'
              ELSE 'current' END,
         c."ouvertDepuis", c."ouvertJusqua", c."aCloturer",
         k.id, k."resultCents", coalesce(k."capsFrozen", false), coalesce(k."bilanRecorded", false),
         k."capitalizedCents", (s.payload ->> 'projectsCents')::bigint, (s.payload ->> 'withdrawnCents')::bigint,
         k."receivedCents", k."spentCents"
  FROM "FUNC_CL_liaisons_cadre"(profil, jour) c
  CROSS JOIN LATERAL generate_series(
    greatest(c.premier, CASE WHEN limite IS NULL THEN c.premier ELSE c.courant - limite + 1 END),
    c.courant) AS p(rang)
  LEFT JOIN "M_closures" k
    ON (k.user_id, k."cycleLinkId", k."periodKey") = (profil, c."cycleLinkId", "M_FUNC_periode_cle"(p.rang, c.ancrage, c.frequence))
  LEFT JOIN "M_snapshots" s
    ON (s.user_id, s.scope, s.entity_id) = (profil, 'closure', k.id) $$;

CALL "M_PROC_declarer_procedure"('CL', 'periodes', 10, '07-cycles.sql',
  p_lecture => 'periodes', p_id_expr => 'f."cycleLinkId" || ''@'' || f."periodKey"', p_ordre_resultat => 'id');
