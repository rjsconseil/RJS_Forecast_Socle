-- Règles de gestion partagées par les vues. Une règle = une fonction SQL, écrite une seule fois.
-- Fonctions SQL IMMUTABLE d'une seule expression : PostgreSQL les recopie dans la requête (aucun coût d'appel).
-- Le calcul de secours (SQLite) applique les mêmes règles en JS ; le test de concordance vérifie l'égalité.

-- Date d'imputation d'un mouvement : la date comptable figée, sinon la date réelle du paiement.
CREATE OR REPLACE FUNCTION forecast_date_imputation(comptable text, realisee text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(comptable, realisee) $$;

-- Montant affiché : le montant réel une fois le mouvement réglé, sinon le montant prévu.
CREATE OR REPLACE FUNCTION forecast_montant_affiche(statut text, reel numeric, prevu numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN statut = 'realized' THEN coalesce(reel, prevu) ELSE prevu END $$;

-- Écart d'un mouvement réglé : réel moins prévu (rien tant qu'il n'est pas réglé).
CREATE OR REPLACE FUNCTION forecast_ecart(statut text, reel numeric, prevu numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN statut = 'realized' THEN reel - prevu END $$;

-- Effet sur la trésorerie d'un mouvement réglé : entrée positive, dépense négative.
CREATE OR REPLACE FUNCTION forecast_tresorerie(statut text, sens text, reel numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN statut = 'realized' THEN CASE sens WHEN 'income' THEN reel WHEN 'charge' THEN -reel END END $$;

-- Coût pour un projet : une dépense compte en positif, un remboursement (entrée) en négatif.
CREATE OR REPLACE FUNCTION forecast_cout_projet(sens text, reel numeric) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN sens = 'income' THEN -reel ELSE reel END $$;

-- Moyenne mensuelle d'une récurrence : montant × occurrences par an ÷ 12, arrondi au centime.
CREATE OR REPLACE FUNCTION forecast_moyenne_mensuelle(montant numeric, cadence text) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT round(montant * CASE cadence WHEN 'monthly' THEN 12 WHEN 'weekly' THEN 52 WHEN 'yearly' THEN 1 END / 12) $$;

-- Source de financement d'une dépense de projet : celle figée sur le mouvement (réelle, sinon prévue),
-- sinon celle du budget du projet ; « cycle » par défaut.
CREATE OR REPLACE FUNCTION forecast_source_financement(source text, prevue text, source_budget text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN coalesce(source, prevue) IN ('cycle', 'patrimoine') THEN coalesce(source, prevue)
              WHEN source_budget = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END $$;

-- Référence d'un poste : la fiche personnelle, sinon le poste standard préfixé « std: ».
CREATE OR REPLACE FUNCTION forecast_ref_poste(poste text, standard text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(poste, 'std:' || standard) $$;
