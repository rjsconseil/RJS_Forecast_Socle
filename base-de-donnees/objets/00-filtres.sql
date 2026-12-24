-- Filtres métier standard : chaque condition qui choisit des lignes est écrite UNE fois ici.
-- Les filtres d'état sont compilés depuis M_etats par "M_PROC_synchroniser_filtre_etat" (m_noyau.sql).

CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_mouvement_compte', 'statut', 'MQ_operations', 'status', 'compte');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_mouvement_regle', 'statut', 'MQ_operations', 'status', 'regle');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MB_budget_de_projet', 'role', 'MB_budgets', 'role', 'projet');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MP_tache_terminee', 'statut', 'MP_tasks', 'status', 'terminee');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_enveloppe_active', 'statut', 'M_envelopes', 'status', 'active');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_enveloppe_arretee', 'statut', 'M_envelopes', 'status', 'arretee');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_source_multiple', 'source', 'M_envelopes', 'fundingSource', 'multiple');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_demande_ouverte', 'statut', 'M_envelope_requests', 'status', 'ouverte');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_en_attente', 'statut', 'M_envelope_overruns', 'status', 'en_attente');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_accorde', 'statut', 'M_envelope_overruns', 'status', 'accorde');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_facture', 'statut', 'M_envelope_overruns', 'status', 'facture');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MQ_mouvement_annule', 'statut', 'MQ_operations', 'status', 'annule');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_MB_plafond_actif', 'etat', 'M_budget_caps', 'state', 'actif');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_CL_decision_active', 'etat', 'M_closing_decisions', 'state', 'actif');
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_FN_depassement_engage', 'statut', 'M_envelope_overruns', 'status', 'engage');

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

-- Objectif daté visible : pas retiré par l'utilisateur.
CREATE OR REPLACE FUNCTION "FUNC_PT_objectif_visible"(retire boolean) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT retire IS NOT TRUE $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppe_en_regime"(montant bigint, attribution date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT montant IS NOT NULL AND attribution IS NOT NULL $$;
