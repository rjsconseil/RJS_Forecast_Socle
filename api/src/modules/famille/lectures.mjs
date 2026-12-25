// Lectures nommées de Budget Famille : une procédure `PROC_FB_*` par lecture (base-de-donnees/objets/20-famille.sql) pour ce
// qui lui est propre (projets, votes, alertes, calendrier, suivi des objectifs et des cycles) ; le cycle, les comptes et l'épargne viennent des middlewares.
const PAGES = ['/api/famille'];

export const familleLectures = [
  'familleLots', 'familleProjets', 'familleOptions', 'familleSujets', 'familleAttentes', 'familleCharge', 'famillePatrimoine', 'familleAlertes', 'familleCalendrier',
  'famillePeriodes', 'famillePlafonds', 'familleSynthese', 'familleRegroupements', 'familleRegulier', 'familleTaches', 'familleGroupes', 'familleActions',
  'familleObjectifs', 'familleEssais', 'familleEfforts', 'familleVisees', 'familleCycles', 'familleRepartition', 'familleAnnees',
].map((nom) => ({ nom, cle: 'id', pages: PAGES, reserve: 'seules' }));

export const familleConsommationsLectures = [
  'partageEcheances', 'partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'partageAnnees', 'partageEpargne', 'partageObjectifs', 'assets', 'partageDetail',
].map((nom) => ({ nom, pages: PAGES }));
