-- Filtres standard : chaque condition métier qui choisit des lignes est écrite UNE fois ici, sous un nom.
-- Les vues, les lectures nommées et les fonctions l'appellent par ce nom : changer un filtre ici change
-- toutes les requêtes qui l'emploient. Ils ne sont écrits qu'ici : aucun filtre jumeau en JavaScript.
-- Fonctions SQL IMMUTABLE d'une seule expression : PostgreSQL les recopie dans la requête (aucun coût d'appel,
-- les index restent utilisables). Chaque filtre répond vrai ou faux, jamais null : une valeur absente ne passe pas.
-- Types : un jour est une date, un statut ou un sens un texte.

-- Mouvement qui compte : tout mouvement sauf ceux annulés.
CREATE OR REPLACE FUNCTION "FUNC_MQ_mouvement_compte"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut <> 'cancelled', false) $$;

-- Mouvement réglé : le paiement a eu lieu (montant et date réels connus).
CREATE OR REPLACE FUNCTION "FUNC_MQ_mouvement_regle"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'realized', false) $$;

-- Budget d'un projet de la vie (rôle « standard »), par opposition au budget de vie.
CREATE OR REPLACE FUNCTION "FUNC_MB_budget_de_projet"(role text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(role = 'standard', false) $$;

-- Jour compris dans une période, bornes incluses.
CREATE OR REPLACE FUNCTION outils."FUNC_dans_periode"(jour date, debut date, fin date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(jour BETWEEN debut AND fin, false) $$;

-- Récurrence annulée : elle ne produit plus aucune échéance.
CREATE OR REPLACE FUNCTION "FUNC_MB_recurrence_annulee"(annulee date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT annulee IS NOT NULL $$;

-- Récurrence active au jour donné : ni annulée, ni terminée avant ce jour.
CREATE OR REPLACE FUNCTION "FUNC_MB_recurrence_active"(annulee date, fin date, jour date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT NOT "FUNC_MB_recurrence_annulee"(annulee) AND (fin IS NULL OR coalesce(fin >= jour, false)) $$;

-- Échéance dépassée : sa date est passée au jour donné.
CREATE OR REPLACE FUNCTION "FUNC_MB_echeance_depassee"(echeance date, jour date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(echeance < jour, false) $$;

-- Mouvement validé d'un projet de la vie : réglé sur le budget du projet, imputé à partir de l'attribution
-- de son enveloppe ; un gain marqué « indépendant » compte même avant l'enveloppe.
CREATE OR REPLACE FUNCTION "FUNC_MP_mouvement_valide"(statut text, role text, sens text, comptable date, realisee date,
                                                            enveloppe bigint, attribution date, gain_independant boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT "FUNC_MB_budget_de_projet"(role) AND "FUNC_MQ_mouvement_regle"(statut)
     AND (coalesce(sens IN ('charge', 'income') AND enveloppe IS NOT NULL AND coalesce(comptable, realisee) >= attribution, false)
          OR (coalesce(sens = 'income', false) AND gain_independant IS TRUE)) $$;

-- Tâche terminée.
CREATE OR REPLACE FUNCTION "FUNC_MP_tache_terminee"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'done', false) $$;

-- Objectif daté visible : pas retiré par l'utilisateur.
CREATE OR REPLACE FUNCTION "FUNC_PT_objectif_visible"(retire boolean) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT retire IS NOT TRUE $$;

-- Filtres génériques de la zone Financement (FN_) : enveloppes, demandes et dépassements.
CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppe_active"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'active', false) $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppe_en_regime"(montant bigint, attribution date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT montant IS NOT NULL AND attribution IS NOT NULL $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_demande_ouverte"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut IN ('pending', 'awaiting-life'), false) $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_depassement_en_attente"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'pending', false) $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_depassement_accorde"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'approved', false) $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_depassement_facture"(statut text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(statut = 'billed', false) $$;

-- ===================================================================================================================
-- Intégration PARAM_etats & PARAM_transitions (boîte à outils commune, Lot S3c)
-- ===================================================================================================================

-- Vrai si `p_code` appartient au groupe logique `p_groupe` dans `PARAM_etats` pour `(p_table, p_champ)`.
CREATE OR REPLACE FUNCTION outils."FUNC_etat_dans_groupe"(p_table text, p_champ text, p_code text, p_groupe text)
RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT EXISTS (
    SELECT 1 FROM "PARAM_etats" e
    WHERE e."table" = p_table AND e.champ = p_champ AND e.code = p_code AND p_groupe = ANY(e.groupes)
  ) $$;

-- Vrai si la transition `p_depuis → p_vers` est autorisée dans `PARAM_transitions` (une absence de changement vaut vrai).
CREATE OR REPLACE FUNCTION outils."FUNC_transition_permise"(p_table text, p_champ text, p_depuis text, p_vers text)
RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT p_depuis IS NOT DISTINCT FROM p_vers OR EXISTS (
    SELECT 1 FROM "PARAM_transitions" t
    WHERE t."table" = p_table AND t.champ = p_champ AND t.depuis = p_depuis AND t.vers = p_vers
  ) $$;

-- Compile un filtre IMMUTABLE PARALLEL SAFE directement depuis `PARAM_etats` : zéro coût à l'exécution (inlining SQL
-- et usage d'index conservés), tout en garantissant l'alignement strict avec la source unique `PARAM_etats`.
CREATE OR REPLACE PROCEDURE outils."PROC_synchroniser_filtre_etat"(
  p_fonction text, p_param text, p_table text, p_champ text, p_groupe text)
LANGUAGE plpgsql AS $$
DECLARE
  codes text[];
  expr text;
BEGIN
  SELECT array_agg(e.code ORDER BY e.ordre) INTO codes
  FROM "PARAM_etats" e
  WHERE e."table" = p_table AND e.champ = p_champ AND p_groupe = ANY(e.groupes);
  IF coalesce(array_length(codes, 1), 0) = 0 THEN
    RAISE EXCEPTION 'PARAM_etats : aucun état dans le groupe %.%.%', p_table, p_champ, p_groupe;
  END IF;
  IF array_length(codes, 1) = 1 THEN
    expr := format('coalesce(%I = %L, false)', p_param, codes[1]);
  ELSE
    expr := format('coalesce(%I = ANY(%L::text[]), false)', p_param, codes);
  END IF;
  EXECUTE format(
    'CREATE OR REPLACE FUNCTION %I(%I text) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$ SELECT %s $f$',
    p_fonction, p_param, expr
  );
END $$;

CALL outils."PROC_synchroniser_filtre_etat"('FUNC_MQ_mouvement_compte', 'statut', 'MQ_operations', 'status', 'compte');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_MQ_mouvement_regle', 'statut', 'MQ_operations', 'status', 'regle');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_MB_budget_de_projet', 'role', 'MB_budgets', 'role', 'projet');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_MP_tache_terminee', 'statut', 'MP_tasks', 'status', 'terminee');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_FN_enveloppe_active', 'statut', 'FN_envelopes', 'status', 'active');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_FN_demande_ouverte', 'statut', 'FN_envelope_requests', 'status', 'ouverte');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_en_attente', 'statut', 'FN_envelope_overruns', 'status', 'en_attente');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_accorde', 'statut', 'FN_envelope_overruns', 'status', 'accorde');
CALL outils."PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_facture', 'statut', 'FN_envelope_overruns', 'status', 'facture');
