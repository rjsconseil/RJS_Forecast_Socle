// Photo des champs CHUB (npm run contrat) : ce que l'application Financement demande, sur le compte principal du scénario.
// Elle ouvre une enveloppe par le module Financement, puis lit le moteur, la liste et le détail par ses propres demandes.
export async function scenarioFinancer({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  await dire('GET', '/api/financer/moteur');
  await dire('GET', '/api/financer/regles');
  const { envelope } = await dire('POST', '/api/financement/envelopes', { requestKey: requestKey(), targetType: 'atelier', amount: 120 });
  await dire('GET', '/api/financer/enveloppes');
  await dire('GET', `/api/financer/enveloppes/${envelope.id}`);
  await dire('POST', `/api/financer/enveloppes/${envelope.id}/apercu-abandon`, {});
}
