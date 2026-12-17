-- Filtres standard : chaque condition métier qui choisit des lignes est écrite UNE fois ici, sous un nom.
-- Les vues, les lectures nommées et les fonctions l'appellent par ce nom : changer un filtre ici change
-- toutes les requêtes qui l'emploient. Le calcul de secours (SQLite) a les mêmes filtres, sous les mêmes noms,
-- dans socle/data/filtres.mjs ; le test de concordance vérifie qu'ils répondent pareil.
-- Fonctions SQL IMMUTABLE d'une seule expression : PostgreSQL les recopie dans la requête (aucun coût d'appel,
-- les index restent utilisables). Chaque filtre répond vrai ou faux, jamais null : une valeur absente ne passe pas.
-- Types : un jour est une date, un statut ou un sens un texte.

-- Mouvement qui compte : tout mouvement sauf ceux annulés.
CREATE OR REPLACE FUNCTION forecast_mouvement_compte(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut <> 'cancelled', false) $$;

-- Mouvement réglé : le paiement a eu lieu (montant et date réels connus).
CREATE OR REPLACE FUNCTION forecast_mouvement_regle(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'realized', false) $$;

-- Budget d'un projet de la vie (rôle « standard »), par opposition au budget de vie.
CREATE OR REPLACE FUNCTION forecast_budget_de_projet(role text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(role = 'standard', false) $$;

-- Jour compris dans une période, bornes incluses.
CREATE OR REPLACE FUNCTION forecast_dans_periode(jour date, debut date, fin date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(jour BETWEEN debut AND fin, false) $$;

-- Récurrence annulée : elle ne produit plus aucune échéance.
CREATE OR REPLACE FUNCTION forecast_recurrence_annulee(annulee date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT annulee IS NOT NULL $$;

-- Récurrence active au jour donné : ni annulée, ni terminée avant ce jour.
CREATE OR REPLACE FUNCTION forecast_recurrence_active(annulee date, fin date, jour date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT NOT forecast_recurrence_annulee(annulee) AND (fin IS NULL OR coalesce(fin >= jour, false)) $$;

-- Échéance dépassée : sa date est passée au jour donné.
CREATE OR REPLACE FUNCTION forecast_echeance_depassee(echeance date, jour date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(echeance < jour, false) $$;

-- Mouvement validé d'un projet de la vie : réglé sur le budget du projet, imputé à partir de l'attribution
-- de son enveloppe ; un gain marqué « indépendant » compte même avant l'enveloppe.
CREATE OR REPLACE FUNCTION forecast_mouvement_valide_projet(statut text, role text, sens text, comptable date, realisee date,
                                                            enveloppe bigint, attribution date, gain_independant boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT forecast_budget_de_projet(role) AND forecast_mouvement_regle(statut)
     AND (coalesce(sens IN ('charge', 'income') AND enveloppe IS NOT NULL AND coalesce(comptable, realisee) >= attribution, false)
          OR (coalesce(sens = 'income', false) AND gain_independant IS TRUE)) $$;

-- Tâche terminée.
CREATE OR REPLACE FUNCTION forecast_tache_terminee(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'done', false) $$;

-- Dépassement de budget selon son avancement : en attente de décision, accordé (pas encore facturé), facturé.
CREATE OR REPLACE FUNCTION forecast_depassement_en_attente(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'pending', false) $$;
CREATE OR REPLACE FUNCTION forecast_depassement_accorde(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'approved', false) $$;
CREATE OR REPLACE FUNCTION forecast_depassement_facture(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'billed', false) $$;

-- Objectif daté visible : pas retiré par l'utilisateur.
CREATE OR REPLACE FUNCTION forecast_objectif_visible(retire boolean) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT retire IS NOT TRUE $$;
