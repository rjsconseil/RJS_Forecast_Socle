export default [
  ['VISITES.LISTER', 'GET', '/visites'],
  ['VISITES.CREER', 'POST', '/visites', { idempotence: true }],
];
