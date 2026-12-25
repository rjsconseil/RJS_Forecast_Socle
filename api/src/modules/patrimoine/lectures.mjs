// Lectures nommées de Patrimoine (voir socle/data/lectures.mjs) : lots SQL `wealth` et `running`
// (base-de-donnees/objets/, une procédure par lecture). Les lignes sont calculées par la base, jamais en JavaScript.
// P1 : Patrimoine ne déclare que sa propre route ; les consommateurs (ex. BPM N3) déclarent leurs pages
// dans `consommationsLectures`.

export const patrimoineLectures = [
  {
    // Un patrimoine : la somme de ses capitalisations.
    nom: 'wealth',
    cle: 'id',
    pages: ['/api/patrimoine'],
  },
  {
    // Une capitalisation : le cumul de son patrimoine jusqu'à elle.
    nom: 'running',
    cle: 'id',
    pages: ['/api/patrimoine'],
  },
  {
    // Actifs patrimoniaux valorisés à la date lue (appréciation/dépréciation signée par type).
    nom: 'assets',
    cle: 'id',
    pages: ['/api/patrimoine'],
  },
  {
    // Détail du patrimoine : liquidités, valeur actuelle des actifs et patrimoine total.
    nom: 'wealthDetail',
    cle: 'id',
    pages: ['/api/patrimoine'],
  },
  // Épargne partagée (partage.mjs) : son stock à la fin de chaque cycle, ses objectifs et son détail liquidités + actifs.
  { nom: 'partageEpargne', cle: 'id', pages: [], reserve: 'seules' },
  { nom: 'partageObjectifs', cle: 'id', pages: [], reserve: 'seules' },
  { nom: 'partageDetail', cle: 'id', pages: [], reserve: 'seules' },
];
