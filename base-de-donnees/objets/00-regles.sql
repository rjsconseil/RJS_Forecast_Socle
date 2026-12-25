-- Règles de gestion partagées par les vues. Une règle = une fonction SQL, écrite une seule fois.
-- Elles s'appuient sur les filtres standard (00-filtres.sql).
-- Fonctions SQL IMMUTABLE d'une seule expression : PostgreSQL les recopie dans la requête (aucun coût d'appel).
-- Elles ne sont écrites qu'ici : aucun calcul jumeau en JavaScript.
-- Types : un jour est une date, un montant en centimes un bigint.

-- Anciennes signatures (jours en texte, montants en numeric), remplacées par les versions typées.
DROP FUNCTION IF EXISTS "FUNC_MQ_date_imputation"(text, text);
DROP FUNCTION IF EXISTS "FUNC_MQ_montant_affiche"(text, numeric, numeric);
DROP FUNCTION IF EXISTS "FUNC_MQ_ecart"(text, numeric, numeric);
DROP FUNCTION IF EXISTS "FUNC_MQ_tresorerie"(text, text, numeric);
DROP FUNCTION IF EXISTS "FUNC_MP_cout_projet"(text, numeric);
DROP FUNCTION IF EXISTS "FUNC_MB_moyenne_mensuelle"(numeric, text);

-- Date d'imputation d'un mouvement : la date comptable figée, sinon la date réelle du paiement.
CREATE OR REPLACE FUNCTION "FUNC_MQ_date_imputation"(comptable date, realisee date) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(comptable, realisee) $$;

-- Montant affiché : le montant réel une fois le mouvement réglé, sinon le montant prévu.
CREATE OR REPLACE FUNCTION "FUNC_MQ_montant_affiche"(statut text, reel bigint, prevu bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN "FUNC_MQ_mouvement_regle"(statut) THEN coalesce(reel, prevu) ELSE prevu END $$;

-- Écart d'un mouvement réglé : réel moins prévu (délègue à M9 `M_FUNC_ecart_prevu_realise`).
CREATE OR REPLACE FUNCTION "FUNC_MQ_ecart"(statut text, reel bigint, prevu bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT "M_FUNC_ecart_prevu_realise"("FUNC_MQ_mouvement_regle"(statut), reel, prevu) $$;

-- Effet sur la trésorerie d'un mouvement réglé : entrée positive, dépense négative (délègue à M9 `M_FUNC_flux_signe`).
CREATE OR REPLACE FUNCTION "FUNC_MQ_tresorerie"(statut text, sens text, reel bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN "FUNC_MQ_mouvement_regle"(statut) THEN "M_FUNC_flux_signe"(sens, reel) END $$;

-- Coût pour un projet : une dépense compte en positif, un remboursement (entrée) en négatif.
CREATE OR REPLACE FUNCTION "FUNC_MP_cout_projet"(sens text, reel bigint) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN coalesce(sens = 'income', false) THEN -reel ELSE reel END $$;

-- Moyenne mensuelle d'une récurrence : montant × occurrences par an ÷ 12, arrondi au centime.
CREATE OR REPLACE FUNCTION "FUNC_MB_moyenne_mensuelle"(montant bigint, cadence text) RETURNS bigint
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT round(montant * CASE cadence WHEN 'monthly' THEN 12 WHEN 'quarterly' THEN 4 WHEN 'weekly' THEN 52 WHEN 'yearly' THEN 1 END / 12.0)::bigint $$;

-- Source de financement d'une dépense de projet : celle figée sur le mouvement (réelle, sinon prévue),
-- sinon celle du budget du projet ; « cycle » par défaut.
CREATE OR REPLACE FUNCTION "FUNC_MP_source_financement"(source text, prevue text, source_budget text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN coalesce(source, prevue) IN ('cycle', 'patrimoine') THEN coalesce(source, prevue)
              WHEN source_budget = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END $$;

-- Référence d'un poste : la fiche personnelle, sinon le poste standard préfixé « std: ».
CREATE OR REPLACE FUNCTION "FUNC_MB_ref_poste"(poste text, standard text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(poste, 'std:' || standard) $$;

-- Source de financement d'une imputation sur enveloppe (zone FN_) : celle figée sur le flux (réelle, sinon prévue),
-- sinon celle de l'enveloppe ; « cycle » par défaut.
CREATE OR REPLACE FUNCTION "FUNC_FN_source_financement"(source text, prevue text, source_enveloppe text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN coalesce(source, prevue) IN ('cycle', 'patrimoine') THEN coalesce(source, prevue)
              WHEN source_enveloppe = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END $$;
