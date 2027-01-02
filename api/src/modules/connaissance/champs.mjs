// Saisies propres à l'application N3 « Connaissance Forecast » (espaces wiki et articles KB).
// `champs` reste vide afin de ne pas altérer les projections Jambe 1 scellées (`noms-des-chiffres.ts`).
const s = (label, aide) => ({ label, aide });

export const champs = {};

export const saisies = {
  spaceId: s('Espace wiki', 'Identifiant de l’espace (petit site) auquel rattacher l’article de connaissance.'),
  slug: s('Adresse courte', 'Identifiant lisible de l’espace wiki (ex. exploitation-runbooks).'),
  tone: s('Teinte de l’espace', 'Couleur d’identification du petit site dans Connaissance Forecast.'),
  icon: s('Pictogramme', 'Pictogramme affiché dans l’en-tête de l’espace wiki.'),
  homeArticleId: s('Article d’accueil', 'Article affiché en ouverture du petit site wiki.'),
  changeNote: s('Note de version', 'Raison courte de la modification enregistrée dans l’historique des révisions.'),
};
