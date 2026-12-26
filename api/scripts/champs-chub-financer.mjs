// Photo des champs CHUB (npm run contrat) : ce que l'application Financement demande, sur le compte principal du scénario.
// Couvre l'intégralité du cycle de vie opérationnel (moteur, règles, enveloppes, aperçu, demandes, dépassements, retours, libérer/reprendre/clôturer).
export async function scenarioFinancer({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  await dire('GET', '/api/financer/moteur');
  await dire('GET', '/api/financer/regles');
  const { envelope } = await dire('POST', '/api/financement/envelopes', { requestKey: requestKey(), targetType: 'atelier', amount: 120 });
  await dire('GET', '/api/financer/enveloppes');
  await dire('GET', `/api/financer/enveloppes/${envelope.id}`);
  await dire('POST', `/api/financer/enveloppes/${envelope.id}/apercu-abandon`, {});

  const { request: fnReq } = await dire('POST', `/api/financement/envelopes/${envelope.id}/requests`, {
    requestKey: requestKey(),
    requesterType: 'lot',
    requesterId: 'lot-financer-1',
    amount: 25,
    reason: 'Allocation initiale',
  });
  await dire('POST', `/api/financer/demandes/${fnReq.id}/arbitrer`, {
    decision: 'approve',
    expectedRevision: fnReq.revision,
    expectedEnvelopeRevision: envelope.revision,
  });

  const { overrun } = await dire('POST', `/api/financement/envelopes/${envelope.id}/overruns`, {
    requestKey: requestKey(),
    amount: 15,
    reason: 'enveloppe',
  });
  const arbitre = await dire('POST', `/api/financer/depassements/${overrun.id}/arbitrer`, {
    decision: 'approve',
    expectedRevision: overrun.revision,
  });
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = arbitre.overrun?.billingDate || `${new Date().getUTCFullYear() + 1}-01-15`;
  try {
    await dire('POST', '/api/financer/depassements/facturer', {
      requestKey: requestKey(),
      envelopeId: envelope.id,
    });
  } finally {
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  }

  const envAvantRetour = await dire('GET', `/api/financer/enveloppes/${envelope.id}`);
  const { returnItem } = await dire('PUT', `/api/financement/envelopes/${envelope.id}/returns`, {
    sourceType: 'lot',
    sourceId: 'lot-financer-1',
    amount: 20,
    label: 'Revente outillage',
    expectedRevision: envAvantRetour.envelope.revision,
  });
  await dire('POST', `/api/financer/retours/${returnItem.id}/declencher`, {
    createdEntryType: 'operation',
    createdEntryId: 'ext-retour-1',
    expectedRevision: returnItem.revision,
  });

  const envAvantCycle = await dire('GET', `/api/financer/enveloppes/${envelope.id}`);
  const liberee = await dire('POST', `/api/financer/enveloppes/${envelope.id}/liberer`, {
    expectedRevision: envAvantCycle.envelope.revision,
  });
  const reprise = await dire('POST', `/api/financer/enveloppes/${envelope.id}/reprendre`, {
    expectedRevision: liberee.envelope.revision,
  });
  await dire('POST', `/api/financer/enveloppes/${envelope.id}/cloturer`, {
    expectedRevision: reprise.envelope.revision,
  });
}
