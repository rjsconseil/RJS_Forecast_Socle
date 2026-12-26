// Photo des champs CHUB (npm run contrat) : ce que l'application Financement demande, sur le compte principal du scénario.
// Elle ouvre une enveloppe par le module Financement, puis lit le moteur, la liste, le détail, simule un abandon et arbitre un dépassement.
export async function scenarioFinancer({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  await dire('GET', '/api/financer/moteur');
  await dire('GET', '/api/financer/regles');
  const { envelope } = await dire('POST', '/api/financement/envelopes', { requestKey: requestKey(), targetType: 'atelier', amount: 120 });
  await dire('GET', '/api/financer/enveloppes');
  await dire('GET', `/api/financer/enveloppes/${envelope.id}`);
  await dire('POST', `/api/financer/enveloppes/${envelope.id}/apercu-abandon`, {});
  const { overrun } = await dire('POST', `/api/financement/envelopes/${envelope.id}/overruns`, { requestKey: requestKey(), amount: 15, reason: 'enveloppe' });
  await dire('POST', `/api/financer/depassements/${overrun.id}/arbitrer`, { decision: 'approve', expectedRevision: overrun.revision });
}
