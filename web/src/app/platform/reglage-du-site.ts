// Réglage du site : le point de contrôle du site entier. Adresse et onglets déclarés une fois, pour le cadre commun
// (lien du bas du menu latéral) et pour la page servie par BPM-Astra.

export const REGLAGE_DU_SITE_URL = '/bpm-astra/reglage-du-site';
export const REGLAGE_DU_SITE_LABEL = 'Réglage du site';

export interface OngletReglage {
  /** Adresse sous la page ('' : vue d'ensemble). */
  slug: string;
  label: string;
  /** Ce que l'onglet réunit, en une phrase. */
  role: string;
  /** Faux tant que son contenu n'est pas construit : l'onglet est visible mais inactif. */
  pret: boolean;
}

export const REGLAGE_DU_SITE_ONGLETS: OngletReglage[] = [
  { slug: '', label: 'Vue d’ensemble', role: 'Ce que réunit le réglage du site.', pret: true },
  { slug: 'calculs', label: 'Calculs de base', role: 'Les calculs repris plus d’une fois dans le site : leur nom, leur formule, les données sources et les pages qui les affichent.', pret: true },
  { slug: 'formats', label: 'Formats', role: 'Comment tout le site écrit ses montants (tableaux et saisies, grandes cartes et projections) et ses pourcentages.', pret: true },
  { slug: 'parametres', label: 'Paramètres du site', role: 'Les autres réglages du grand noyau : types de profil, verrou du cycle suivant, sections du tableau de bord et calendriers.', pret: true },
  { slug: 'chiffres', label: 'Chiffres clés', role: 'Chaque chiffre du site, nommé, avec sa source (champ de la base ou calcul), sa formule et les pages qui l’affichent.', pret: false },
  { slug: 'listes', label: 'Listes standard', role: 'Les postes standard proposés à tous les profils et les postes dont les dépenses sont indispensables, tenus ici pour tout le site.', pret: true },
];
