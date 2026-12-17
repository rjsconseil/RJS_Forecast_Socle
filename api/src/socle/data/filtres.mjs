// Filtres standard du calcul sur brouillon : les mêmes que engines/sql/00-filtres.sql, sous les mêmes noms, pour que
// les lectures nommées choisissent les mêmes lignes avec ou sans PostgreSQL. Changer un filtre, c'est changer les
// deux écritures ; le test de concordance (sgbd.test.mjs) les compare sur toutes les combinaisons utiles.
// Comme en SQL, chaque filtre répond vrai ou faux et une valeur absente ne passe pas. Un jour est une chaîne
// « AAAA-MM-JJ » : l'ordre des chaînes est celui des dates.

const present = (v) => v !== null && v !== undefined;

/** Mouvement qui compte : tout mouvement sauf ceux annulés. */
export const forecast_mouvement_compte = (statut) => present(statut) && statut !== 'cancelled';

/** Mouvement réglé : le paiement a eu lieu. */
export const forecast_mouvement_regle = (statut) => statut === 'realized';

/** Budget d'un projet de la vie (rôle « standard »). */
export const forecast_budget_de_projet = (role) => role === 'standard';

/** Jour compris dans une période, bornes incluses. */
export const forecast_dans_periode = (jour, debut, fin) => present(jour) && present(debut) && present(fin) && jour >= debut && jour <= fin;

/** Récurrence annulée : elle ne produit plus aucune échéance. */
export const forecast_recurrence_annulee = (annulee) => present(annulee);

/** Récurrence active au jour donné : ni annulée, ni terminée avant ce jour. */
export const forecast_recurrence_active = (annulee, fin, jour) =>
  !forecast_recurrence_annulee(annulee) && (!present(fin) || (present(jour) && fin >= jour));

/** Échéance dépassée : sa date est passée au jour donné. */
export const forecast_echeance_depassee = (echeance, jour) => present(echeance) && present(jour) && echeance < jour;

/**
 * Mouvement validé d'un projet de la vie : réglé sur le budget du projet, imputé à partir de l'attribution de son
 * enveloppe ; un gain marqué « indépendant » compte même avant l'enveloppe.
 */
export function forecast_mouvement_valide_projet(statut, role, sens, comptable, realisee, enveloppe, attribution, gainIndependant) {
  if (!forecast_budget_de_projet(role) || !forecast_mouvement_regle(statut)) return false;
  const imputation = comptable ?? realisee;
  const dansLEnveloppe = (sens === 'charge' || sens === 'income') && present(enveloppe) && present(imputation)
    && present(attribution) && imputation >= attribution;
  return dansLEnveloppe || (sens === 'income' && gainIndependant === true);
}

/** Tâche terminée. */
export const forecast_tache_terminee = (statut) => statut === 'done';

/** Dépassement en attente de décision, accordé (pas encore facturé), facturé. */
export const forecast_depassement_en_attente = (statut) => statut === 'pending';
export const forecast_depassement_accorde = (statut) => statut === 'approved';
export const forecast_depassement_facture = (statut) => statut === 'billed';

/** Objectif daté visible : pas retiré par l'utilisateur. */
export const forecast_objectif_visible = (retire) => retire !== true;
