/**
 * Couleurs par défaut des réglages de navigation. Ce sont des valeurs de champ couleur (`<input type="color">`,
 * préréglages enregistrés dans les réglages de navigation) : elles restent en hexadécimal, rangées ici comme jetons
 * (contrôle des couleurs : fichier de jetons).
 */
export const NAVIGATION_COULEURS = {
  bordure: '#dbe2ec',
  texte: '#24344b',
  fond: '#ffffff',
  texteActif: '#ffffff',
  fondActif: '#364cc5',
  fondSurvol: '#edf0fc',
} as const;

/** Préréglage « contrasté » : couleurs enregistrées telles quelles dans le style d'un niveau. */
export const NAVIGATION_COULEURS_CONTRASTE = {
  color: '#182b45', background: '#ffffff', activeColor: '#ffffff', activeBackground: '#183b63',
  hoverColor: '#183b63', hoverBackground: '#e6eff9',
} as const;
