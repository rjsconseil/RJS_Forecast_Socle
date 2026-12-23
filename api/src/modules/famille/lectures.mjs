// Lectures nommées de Budget Famille : une procédure `PROC_FB_*` par lecture (base-de-donnees/objets/20 et 21).
// Tous les montants, soldes, parts et résultats de vote viennent de là ; le module choisit les lignes et les droits.
const PAGES = ['/api/famille'];

export const familleLectures = [
  'familleEcheances', 'familleCycles', 'famillePostes', 'familleMembres', 'familleEquilibre', 'familleAnnees', 'familleLots', 'familleProjets',
  'familleOptions', 'familleSujets', 'familleAttentes', 'famillePatrimoine', 'familleObjectifs', 'familleAlertes', 'familleCalendrier',
].map((nom) => ({ nom, cle: 'id', pages: PAGES }));
