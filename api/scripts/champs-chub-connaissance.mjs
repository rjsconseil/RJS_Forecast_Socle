// Photo des champs CHUB (npm run contrat) : exerce les 13 demandes `CHUB.CON.*` de Connaissance Forecast
// ainsi que les 4 demandes N2 `CHUB.OPS.KB.ESPACES.*` du middleware transverse `ops-savoir`.
export async function scenarioConnaissance({ parler, cookie, requestKey }) {
  const dire = parler(cookie);

  // 1. Espaces wiki (petits sites) via Connaissance Forecast (N3)
  await dire('GET', '/api/connaissance/espaces');
  const esp = await dire('POST', '/api/connaissance/espaces', {
    requestKey: requestKey(),
    title: 'Exploitation & Runbooks',
    slug: 'exploitation-runbooks',
    description: 'Procédures opérationnelles, runbooks et bonnes pratiques de la plateforme.',
    tone: 'quotidien',
    icon: 'listes',
    tags: ['exploitation', 'runbooks'],
  });
  const espMaj = await dire('PUT', `/api/connaissance/espaces/${esp.spaceId}`, {
    expectedRevision: esp.space.revision,
    description: 'Procédures opérationnelles, runbooks validés et guides de reprise.',
    tags: ['exploitation', 'runbooks', 'reprise'],
  });

  // 2. Articles, révisions, diff, restauration, recherche SQL et export
  await dire('GET', `/api/connaissance/articles?spaceId=${esp.spaceId}`);
  const art = await dire('POST', '/api/connaissance/articles', {
    requestKey: requestKey(),
    spaceId: esp.spaceId,
    title: 'Procédure de reprise PostgreSQL 17',
    category: 'runbook',
    status: 'publie',
    summary: 'Étapes vérifiées de bascule et de contrôle d’intégrité après incident.',
    content: '# Reprise PG17\n\n1. Vérifier les verrous.\n2. Contrôler les réplicas.',
    tags: ['pg17', 'reprise'],
  });
  await dire('PUT', `/api/connaissance/espaces/${esp.spaceId}`, {
    expectedRevision: espMaj.space.revision,
    homeArticleId: art.kbArticleId,
  });
  await dire('GET', `/api/connaissance/espaces/${esp.spaceId}`);

  const artMaj = await dire('PUT', `/api/connaissance/articles/${art.kbArticleId}`, {
    expectedRevision: art.article.revision,
    content: '# Reprise PG17\n\n1. Vérifier les verrous.\n2. Contrôler les réplicas.\n3. Valider la sonde santé.',
    changeNote: 'Ajout de la vérification sonde santé',
  });
  const revs = await dire('GET', `/api/connaissance/articles/${art.kbArticleId}/revisions`);
  await dire('GET', `/api/connaissance/articles/${art.kbArticleId}/diff?from=1&to=current`);
  if (revs.items?.[0]?.id) {
    await dire('POST', `/api/connaissance/articles/${art.kbArticleId}/restaurer`, {
      expectedRevision: artMaj.article.revision,
      revisionId: revs.items[0].id,
    });
  }
  await dire('GET', `/api/connaissance/articles/${art.kbArticleId}`);
  await dire('GET', `/api/connaissance/recherche?q=reprise&spaceId=${esp.spaceId}`);
  await dire('GET', `/api/connaissance/export?spaceId=${esp.spaceId}`);

  // 3. Couverture N2 directe `CHUB.OPS.KB.ESPACES.*`
  await dire('GET', '/api/ops/savoir/espaces');
  const espN2 = await dire('POST', '/api/ops/savoir/espaces', {
    requestKey: requestKey(),
    title: 'Architecture & Décisions',
    slug: 'architecture-decisions',
    description: 'Décisions d’architecture, standards et schémas de référence.',
    tone: 'projets',
    icon: 'projets',
  });
  await dire('GET', `/api/ops/savoir/espaces/${espN2.spaceId}`);
  await dire('PUT', `/api/ops/savoir/espaces/${espN2.spaceId}`, {
    expectedRevision: espN2.space.revision,
    status: 'actif',
    tags: ['architecture'],
  });
}
