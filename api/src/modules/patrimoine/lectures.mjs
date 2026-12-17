// Lectures nommées de Patrimoine (voir socle/data/lectures.mjs) : lots SQL `wealth` et `running`
// (socle/data/engines/sql/03-lectures.sql). Les lignes sont calculées par la base, jamais en JavaScript.

const PAGES = ['/api/patrimoine', '/api/bpm/bilans', '/api/bpm/projection', '/api/bpm/history', '/api/bpm/financial-outlook',
  '/api/bpm/summary', '/api/bpm/closing', '/api/bpm/closures', '/api/bpm/dashboard', '/api/bpm/figures', '/api/bpm/life-management'];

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
    pages: PAGES,
  },
];
