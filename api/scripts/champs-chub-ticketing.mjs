// Photo des champs CHUB (npm run contrat) : exerce l'intégralité des 13 demandes `CHUB.TCK.*` de Ticketing Forecast.
export async function scenarioTicketing({ parler, cookie, requestKey }) {
  const dire = parler(cookie);

  await dire('GET', '/api/ticketing/tickets');
  await dire('GET', '/api/ticketing/sla');
  await dire('GET', '/api/ticketing/unifies');
  await dire('GET', '/api/ticketing/suggestions-kb?q=integrite&limite=3');

  const cree = await dire('POST', '/api/ticketing/tickets', {
    requestKey: requestKey(),
    ticketType: 'incident',
    severity: 'P2',
    component: 'ticketing-forecast',
    title: 'Anomalie contrat Ticketing',
    description: 'Vérification complète du cycle de vie ticket sur Ticketing Forecast.',
    runbookCode: 'I-04',
    assignee: 'ops@rjs.local',
    watchers: ['pilote@rjs.local'],
    tags: ['ticketing', 'contrat'],
  });

  const mod = await dire('PUT', `/api/ticketing/tickets/${cree.ticketId}`, {
    expectedRevision: cree.ticket.revision,
    severity: 'P1',
    assignee: 'sre@rjs.local',
    watchers: ['pilote@rjs.local', 'lead@rjs.local'],
    tags: ['ticketing', 'contrat', 'prioritaire'],
  });

  const lie = await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/lier-incident`, {
    expectedRevision: mod.ticket.revision,
    incidentId: 'inc_tck_ctr_1',
    incidentCode: 'INC-TCK-1',
    runbookCode: 'I-04',
  });

  const plan = await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/tache`, {
    expectedRevision: lie.ticket.revision,
    startDate: '2026-12-10',
    dueDate: '2026-12-20',
    plannedHours: 4,
  });

  await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/commentaires`, {
    requestKey: requestKey(),
    eventType: 'diagnostic',
    message: 'Diagnostic confirmé sur Ticketing Forecast.',
  });

  const enCours = await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/statut`, {
    expectedRevision: plan.ticket.revision,
    status: 'en_cours',
    comment: 'Prise en charge',
  });

  await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/statut`, {
    expectedRevision: enCours.ticket.revision,
    status: 'resolu',
    rootCause: 'Surcharge du verrou de file',
    resolution: 'Reprise confirmée après réglage',
  });

  await dire('POST', `/api/ticketing/tickets/${cree.ticketId}/capitaliser-kb`, {
    requestKey: requestKey(),
    category: 'incident_resolu',
  });

  await dire('GET', `/api/ticketing/tickets/${cree.ticketId}`);
  await dire('POST', '/api/ticketing/synchroniser-incidents', {});

  await dire('POST', '/api/ticketing/events', {
    requestKey: requestKey(),
    schema: 'rjsf-ops-event/v1',
    sourceOutil: 'ticketing-forecast',
    famille: 'pilotage',
    categorie: 'bug',
    severite: 'P3',
    titre: 'Signalement contrat RJSF-OPS-EVENT',
    description: 'Événement reçu via Ticketing Forecast.',
    composant: 'ticketing-forecast',
    cleDeduplication: 'ticketing:contrat:1',
    acteur: { type: 'outil', nom: 'contrat-ticketing' },
    contexte: { source: 'champs-chub-ticketing' },
  });
}
