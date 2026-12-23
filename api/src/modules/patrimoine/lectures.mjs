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
];
