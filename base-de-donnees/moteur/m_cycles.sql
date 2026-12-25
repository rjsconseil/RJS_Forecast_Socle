-- MOTEUR M7 — Cycles ancrés : périodes et cadre d'une liaison de cycle.
-- Opère uniquement sur `M_cycle_links`, `M_cycles` et `M_closures` : un module qui tient des cycles sans décisions de report
-- (`M_closing_decisions`) dispose déjà de tout ce fichier. Les reports et les points à clore sont dans `m_cycles_clotures.sql`.

-- `partage` choisit les liaisons d'une personne (par défaut) ou celles d'un budget tenu à plusieurs : un compte peut avoir les
-- deux, et l'une ne se mêle jamais à l'autre.
-- Périodes d'un cycle actif jusqu'au jour donné (de la date de début à la période courante).
CREATE OR REPLACE FUNCTION "M_FUNC_cycle_periodes"(profil text, jour date, partage boolean DEFAULT false)
RETURNS TABLE ("cycleLinkId" text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               "idCycle" text, "opened" boolean, "current" boolean)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 24 AS $$
  SELECT l.id, "M_FUNC_periode_cle"(p.rang, l."anchorDay", coalesce(l.frequency, 'monthly')),
         "M_FUNC_periode_debut"(p.rang, l."anchorDay", coalesce(l.frequency, 'monthly')),
         "M_FUNC_periode_fin"(p.rang, l."anchorDay", coalesce(l.frequency, 'monthly')), p.rang - b.premier + 1,
         coalesce(c."idCycle", "M_FUNC_id_cycle"(p.rang, b.premier, l."anchorDay", coalesce(l.frequency, 'monthly'))),
         c.id IS NOT NULL, p.rang = b.courant
  FROM "M_cycle_links" l
  CROSS JOIN LATERAL (SELECT "M_FUNC_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')) AS premier,
                             greatest("M_FUNC_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')),
                                      "M_FUNC_periode_rang"(jour, l."anchorDay", coalesce(l.frequency, 'monthly'))) AS courant) b
  CROSS JOIN LATERAL generate_series(b.premier, b.courant) AS p(rang)
  LEFT JOIN "M_cycles" c
    ON c.user_id = l.user_id AND c."cycleLinkId" = l.id AND c."periodKey" = "M_FUNC_periode_cle"(p.rang, l."anchorDay", coalesce(l.frequency, 'monthly'))
  WHERE l.user_id = profil AND l.state = 'active' AND (l.shared IS TRUE) = partage $$;

-- Cadre générique des liaisons de cycle actives (bornes, phase running|to_close, rang de clôture, retards, fenêtre ouverte).
CREATE OR REPLACE FUNCTION "M_FUNC_cycle_cadre"(profil text, jour date, partage boolean DEFAULT false)
RETURNS TABLE ("cycleLinkId" text, "budgetId" text, ancrage integer, frequence text, premier integer, courant integer,
               ouvert integer, phase text, "clotureRang" integer, retard integer, "aCloturer" integer,
               "ouvertDepuis" date, "ouvertJusqua" date)
LANGUAGE sql STABLE PARALLEL SAFE ROWS 2 AS $$
  WITH base AS (
    SELECT l.id AS lien, l."budgetId", l."anchorDay" AS ancrage, coalesce(l.frequency, 'monthly') AS frequence,
           "M_FUNC_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')) AS premier,
           greatest("M_FUNC_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')),
                    "M_FUNC_periode_rang"(jour, l."anchorDay", coalesce(l.frequency, 'monthly'))) AS courant
    FROM "M_cycle_links" l
    WHERE l.user_id = profil AND l.state = 'active' AND (l.shared IS TRUE) = partage
  ),
  cl AS (
    SELECT b.*,
           coalesce((SELECT max("M_FUNC_cle_rang"(k."periodKey", b.ancrage, b.frequence)) + 1
                     FROM "M_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien),
                    b.premier) AS ouvert,
           coalesce((SELECT max("M_FUNC_cle_rang"(k."periodKey", b.ancrage, b.frequence)) + 1
                     FROM "M_closures" k WHERE k.user_id = profil AND k."cycleLinkId" = b.lien
                       AND "M_FUNC_cle_rang"(k."periodKey", b.ancrage, b.frequence) BETWEEN b.premier AND b.courant),
                    b.premier) AS ouvert_cycle
    FROM base b
  )
  SELECT cl.lien, cl."budgetId", cl.ancrage, cl.frequence, cl.premier, cl.courant, cl.ouvert,
         CASE WHEN "M_FUNC_periode_fin"(cl.ouvert, cl.ancrage, cl.frequence) < jour THEN 'to_close' ELSE 'running' END,
         CASE WHEN "M_FUNC_periode_fin"(cl.ouvert, cl.ancrage, cl.frequence) < jour THEN cl.ouvert ELSE cl.courant END,
         greatest(0, cl.courant - cl.ouvert),
         greatest(0, cl.courant - cl.ouvert_cycle),
         least(coalesce(CASE WHEN cl.ouvert_cycle <= cl.courant
                             THEN "M_FUNC_periode_debut"(cl.ouvert_cycle, cl.ancrage, cl.frequence) END, jour), jour),
         jour + 7
  FROM cl $$;
