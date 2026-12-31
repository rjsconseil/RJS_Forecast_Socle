// Les clefs persistent dans les personnalisations. Accepter les anciens noms à la lecture
// sans réécrire le journal des réglages ni dupliquer les phrases du catalogue.
const domaines = new Map(Object.entries({
  "bpm.act-guidance": "parcours.aide",
  "bpm.bilans": "cycles.bilans",
  "bpm.bilans-page": "cycles.lecture",
  "bpm.bpm.screens": "navigation.ecrans",
  "bpm.cap-dialog": "budget.plafond",
  "bpm.caps": "budget.plafonds",
  "bpm.center": "budget.poste",
  "bpm.closing": "cycles.cloture",
  "bpm.closing-boxes": "cycles.synthese",
  "bpm.closing-journal": "cycles.journal",
  "bpm.closing-page": "cycles.validation",
  "bpm.expenses": "budget.mouvements",
  "bpm.life-funding": "budget.financement",
  "bpm.life-management": "quotidien.gestion",
  "bpm.life-volets": "quotidien.vues",
  "bpm.line-detail": "budget.operation",
  "bpm.meteo": "quotidien.indicateurs",
  "bpm.objectives": "patrimoine.objectifs",
  "bpm.onboarding": "parcours.demarrage",
  "bpm.project": "projets.fiche",
  "bpm.project-flows": "projets.flux",
  "bpm.project-focus": "projets.priorite",
  "bpm.project-parts": "projets.enveloppes",
  "bpm.project-task-panel": "projets.suivi",
  "bpm.projects": "projets.liste",
  "bpm.settings": "budget.parametres",
  "bpm.tasks": "calendrier.taches",
  "astra.astra-goal": "patrimoine.projection",
  "astra.astra-overview": "quotidien.apercu",
  "astra.astra-part": "navigation.cadre",
  "astra.astra-profile": "navigation.profil",
  "astra.astra-reglements": "projets.reglements",
  "astra.astra-wealth": "patrimoine.situation"
}));

export function cleFonctionnelle(cle) {
  // Cette valeur littérale fait partie du contrat public des enveloppes.
  if (cle === 'libelle.bpm.bilans.enveloppe-attribuee') return cle;
  const ancien = /^libelle\.((?:bpm|astra)\.(?:bpm\.screens|[a-z-]+))\.(.+)$/.exec(cle);
  const domaine = ancien && domaines.get(ancien[1]);
  return domaine ? 'libelle.' + domaine + '.' + ancien[2] : cle;
}

export function relireLibelles(liste) {
  return liste.map(ligne => {
    const cle = cleFonctionnelle(ligne.cle);
    return cle === ligne.cle ? ligne : { ...ligne, cle };
  });
}
