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

-- Rang de période inverse d'une clé AAAA-MM.
CREATE OR REPLACE FUNCTION "FUNC_CL_cle_rang"(cle text) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT split_part(cle, '-', 1)::integer * 12 + split_part(cle, '-', 2)::integer - 1 $$;

-- Identifiant d'un cycle (MMMAA_NNNNN) : code du mois où il commence, année sur deux chiffres, puis son rang depuis
-- le premier cycle, sur cinq chiffres au moins (NOV26_00001, DEC26_00002). Rien avant le premier cycle.
CREATE OR REPLACE FUNCTION "FUNC_CL_id_cycle"(rang integer, premier_rang integer) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN rang - premier_rang + 1 >= 1 THEN
    (ARRAY['JAN','FEV','MAR','AVR','MAI','JUN','JUL','AOU','SEP','OCT','NOV','DEC'])[(rang - floor(rang / 12.0)::integer * 12) + 1]
    || lpad((floor(rang / 12.0)::integer % 100)::text, 2, '0') || '_' || lpad((rang - premier_rang + 1)::text, 5, '0') END $$;

-- Cycle actif : seul un lien de cycle à l'état « active » a des périodes (synchronisé depuis M_etats).
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_CL_cycle_actif', 'etat', 'CL_cycle_links', 'state', 'actif');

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

-- Cadre unique des liaisons de cycle actives (source unique partagée par bilans, clôture, projet de vie, postes,
-- perspectives et règlements par cycle) : relie chaque liaison active à sa composition (budget de vie, patrimoine),
-- calcule les bornes premier/courant, la première période non close (sens clôture et sens fenêtre du cycle), la phase
-- de clôture (to_close | running), les retards et la fenêtre des échéances à traiter (ouvertDepuis .. jour + 7).
CREATE OR REPLACE FUNCTION "FUNC_CL_liaisons_cadre"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, vie text, "patrimoineId" text, ancrage integer, premier integer, courant integer,
               ouvert integer, phase text, "clotureRang" integer, retard integer, "aCloturer" integer,
               "ouvertDepuis" date, "ouvertJusqua" date)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 2 AS $$
  WITH base AS (
    SELECT l.id AS lien, m."budgetId" AS vie, m."patrimoineId", l."anchorDay" AS ancrage,
           "FUNC_CL_periode_rang"(l."startDate", l."anchorDay") AS premier,
           greatest("FUNC_CL_periode_rang"(l."startDate", l."anchorDay"), "FUNC_CL_periode_rang"(jour, l."anchorDay")) AS courant
    FROM "CL_cycle_links" l
    JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = (l.user_id, l."bpmCompositionId")
    WHERE l.user_id = profil AND "FUNC_CL_cycle_actif"(l.state)
  ),
  cl AS (
    SELECT b.*,
           coalesce((SELECT max("FUNC_CL_cle_rang"(k."periodKey")) + 1
                     FROM "CL_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien),
                    b.premier) AS ouvert,
           coalesce((SELECT max("FUNC_CL_cle_rang"(k."periodKey")) + 1
                     FROM "CL_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien
                       AND "FUNC_CL_cle_rang"(k."periodKey") BETWEEN b.premier AND b.courant),
                    b.premier) AS ouvert_cycle
    FROM base b
  )
  SELECT cl.lien, cl.vie, cl."patrimoineId", cl.ancrage, cl.premier, cl.courant, cl.ouvert,
         CASE WHEN "FUNC_CL_periode_fin"(cl.ouvert, cl.ancrage) < jour THEN 'to_close' ELSE 'running' END,
         CASE WHEN "FUNC_CL_periode_fin"(cl.ouvert, cl.ancrage) < jour THEN cl.ouvert ELSE cl.courant END,
         greatest(0, cl.courant - cl.ouvert),
         greatest(0, cl.courant - cl.ouvert_cycle),
         least(coalesce(CASE WHEN cl.ouvert_cycle <= cl.courant
                             THEN "FUNC_CL_periode_debut"(cl.ouvert_cycle, cl.ancrage) END, jour), jour),
         jour + 7
  FROM cl $$;

-- Cadre unique des périodes lisibles du cycle actif (paramétré par `limite` : NULL pour toutes les périodes depuis le
-- début, 36 pour les bilans, 12 pour le financement cycle par cycle). Joint chaque période à sa clôture éventuelle
-- (résultat, plafonds figés, bilan enregistré) et porte le budget de vie, le patrimoine et les bornes d'ouverture.
CREATE OR REPLACE FUNCTION "FUNC_CL_cadre_periodes"(profil text, jour date, limite integer DEFAULT NULL)
RETURNS TABLE ("cycleLinkId" text, vie text, "patrimoineId" text, "periodKey" text, "periodStart" date, "periodEnd" date,
               rank integer, courante boolean, status text, "ouvertDepuis" date, "ouvertJusqua" date, "aCloturer" integer,
               "closureId" text, "closureResultCents" bigint, "capsFrozen" boolean, "bilanRecorded" boolean,
               "capitalizedCents" bigint, "projectsCents" bigint, "withdrawnCents" bigint, "receivedCents" bigint,
               "spentCents" bigint)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 24 AS $$
  SELECT c."cycleLinkId", c.vie, c."patrimoineId", "FUNC_CL_periode_cle"(p.rang),
         "FUNC_CL_periode_debut"(p.rang, c.ancrage), "FUNC_CL_periode_fin"(p.rang, c.ancrage),
         p.rang - c.premier + 1, p.rang = c.courant,
         CASE WHEN k.id IS NOT NULL THEN 'closed'
              WHEN "FUNC_CL_periode_fin"(p.rang, c.ancrage) < jour THEN 'ended'
              ELSE 'current' END,
         c."ouvertDepuis", c."ouvertJusqua", c."aCloturer",
         k.id, k."resultCents", coalesce(k."capsFrozen", false), coalesce(k."bilanRecorded", false),
         k."capitalizedCents", k."projectsCents", k."withdrawnCents", k."receivedCents", k."spentCents"
  FROM "FUNC_CL_liaisons_cadre"(profil, jour) c
  CROSS JOIN LATERAL generate_series(
    greatest(c.premier, CASE WHEN limite IS NULL THEN c.premier ELSE c.courant - limite + 1 END),
    c.courant) AS p(rang)
  LEFT JOIN "CL_closures" k
    ON (k.user_id, k."cycleLinkId", k."periodKey") = (profil, c."cycleLinkId", "FUNC_CL_periode_cle"(p.rang)) $$;

CALL "M_PROC_declarer_procedure"('CL', 'periodes', 10, '07-cycles.sql',
  p_lecture => 'periodes', p_id_expr => 'f."cycleLinkId" || ''@'' || f."periodKey"', p_ordre_resultat => 'id');
