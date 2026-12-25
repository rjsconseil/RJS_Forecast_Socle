// Ce que le site peut demander à l'application Financement : `[code, méthode, route, options]`. Le catalogue CHUB en fait
// `CHUB.FINANCER.<code>` sur `/api/financer<route>` ; chaque route est servie par `index.mjs`.
export default [
  ['MOTEUR.LIRE', 'GET', '/moteur'],
  ['ENVELOPPES.LISTER', 'GET', '/enveloppes', { exigeUtilisateur: true }],
  ['ENVELOPPES.LIRE', 'GET', '/enveloppes/:id', { exigeUtilisateur: true }],
];
