// Photo des champs CHUB (npm run contrat) : exerce l'intégralité des 26 demandes `CHUB.EXP.*`
// sur le Moteur #2 ("Program" + "Operations") avec des entrées 100 % déterministes (Mac et CI).

const MANIFESTE_STAGING = `apiVersion: forecast.rjs/v1
kind: Instance
metadata:
  name: forecast-staging-ctr
  environment: staging
target:
  mode: docker-compose
  host: staging.forecast.exemple.fr
  tls: caddy-letsencrypt
release:
  source: github-release
  version: v1.3.0
  verifySha256: true
database:
  engine: postgresql-17
  name: rjs_forecast_staging
  backup:
    schedule: "03:30"
    retentionDays: 30
    verifyRestore: true
`;

export async function scenarioExp({ parler, cookie, requestKey }) {
  const dire = parler(cookie);

  // 1. Synthèse avant init (initialise: false) + initialisation idempotente 1-clic.
  await dire('GET', '/api/exp/core/synthese');
  const init = await dire('POST', '/api/exp/initialiser', { requestKey: requestKey() });
  const localId = init.instanceId;

  // 2. EP_EXP_ : Instances, Topologie 4 schémas & Manifestes.
  await dire('GET', '/api/exp/core/instances');
  await dire('GET', '/api/exp/core/topologie');
  const instCree = await dire('POST', '/api/exp/core/instances', {
    requestKey: requestKey(),
    code: 'STG-CTR-01',
    label: 'Staging contrat',
    environment: 'staging',
    installMode: 'M4',
    baseUrl: 'https://staging.forecast.exemple.fr',
    pgVersion: '17',
    appVersion: '1.3.0',
    notes: 'Instance de recette contrat',
  });
  await dire('PUT', `/api/exp/core/instances/${instCree.instanceId}`, {
    expectedRevision: instCree.instance.revision,
    label: 'Staging contrat maj',
    status: 'maintenance',
    notes: 'Maintenance planifiée contrat',
  });

  await dire('GET', `/api/exp/core/manifestes?instanceId=${localId}`);
  const manCree = await dire('POST', '/api/exp/core/manifestes', {
    requestKey: requestKey(),
    instanceId: instCree.instanceId,
    versionLabel: 'v1.3.0-staging',
    yamlContent: MANIFESTE_STAGING,
  });
  await dire('POST', `/api/exp/core/manifestes/${manCree.manifestId}/valider`, {
    expectedRevision: manCree.manifest.revision,
    yamlContent: MANIFESTE_STAGING,
  });

  // 3. EP_INS_ : Déploiements & Contrôles de réception.
  await dire('GET', `/api/exp/install/deploiements?instanceId=${localId}`);
  await dire('POST', '/api/exp/install/deploiements', {
    requestKey: requestKey(),
    instanceId: localId,
    source: 'github',
    targetRef: 'v1.3.0',
    commitSha: 'db6dcb58',
    dryRun: false,
    dbMigrated: true,
    status: 'reussi',
    summary: 'Déploiement contrat v1.3.0 réussi',
  });
  await dire('GET', `/api/exp/install/controles?instanceId=${localId}`);
  await dire('POST', '/api/exp/install/controles/executer-local', {
    requestKey: requestKey(),
    instanceId: localId,
    checkType: 'controle_local',
  });

  // 4. EP_MCO_ : MCO, Nuits, Sauvegardes 3-2-1, Rituels & Rotations de secrets.
  await dire('GET', `/api/exp/mco/etat?instanceId=${localId}`);
  await dire('POST', '/api/exp/mco/nuits/synchroniser', {
    requestKey: requestKey(),
    instanceId: localId,
  });
  await dire('GET', `/api/exp/mco/sauvegardes?instanceId=${localId}`);
  await dire('POST', '/api/exp/mco/sauvegardes', {
    requestKey: requestKey(),
    instanceId: localId,
    location: 'local',
    encrypted: false,
    fileName: 'base-nuit-20261210_023000.dump',
    sizeBytes: 1432749,
    sha256: 'a1b2c3d4e5f60718',
    verifiedRestore: true,
    notes: 'Sauvegarde locale restaurée',
  });
  await dire('POST', '/api/exp/mco/sauvegardes', {
    requestKey: requestKey(),
    instanceId: localId,
    location: 'external_disk',
    encrypted: true,
    fileName: 'base-nuit-20261210_023000.dump.age',
    sizeBytes: 1432900,
    sha256: 'f6e5d4c3b2a10987',
    verifiedRestore: true,
    notes: 'Copie hors-site chiffrée',
  });
  const rituels = await dire('GET', `/api/exp/mco/rituels?instanceId=${localId}`);
  await dire('POST', `/api/exp/mco/rituels/${rituels.items[0].id}/acquitter`, {
    expectedRevision: rituels.items[0].revision,
    note: 'Rituel acquitté en contrat',
  });
  await dire('GET', `/api/exp/mco/secrets?instanceId=${localId}`);
  await dire('POST', '/api/exp/mco/secrets/rotations', {
    requestKey: requestKey(),
    instanceId: localId,
    secretCategory: 'SOCLE_AUTH_SECRET',
    previousRemovedAt: '2026-12-10T10:00:00.000Z',
    owner: 'admin',
    notes: 'Rotation trimestrielle sans déconnexion',
  });
  const rotDouble = await dire('POST', '/api/exp/mco/secrets/rotations', {
    requestKey: requestKey(),
    instanceId: localId,
    secretCategory: 'SOCLE_METRICS_TOKEN',
    owner: 'admin',
    notes: 'Fenêtre double-secret ouverte',
  });
  await dire('POST', `/api/exp/mco/secrets/rotations/${rotDouble.rotationId}/clore`, {
    expectedRevision: rotDouble.rotation.revision,
    notes: 'Ancien jeton métriques retiré',
  });
  // Relit l'état MCO une fois peuplé (rpoEffectifHeures + nuits remplis).
  await dire('GET', `/api/exp/mco/etat?instanceId=${localId}`);

  // 5. EP_INC_ : 12 Runbooks, Incidents, Avancement étape par étape, Clôture & Post-mortem.
  await dire('GET', '/api/exp/incidents/runbooks');
  await dire('GET', `/api/exp/incidents/tickets?instanceId=${localId}`);
  const incCree = await dire('POST', '/api/exp/incidents/tickets', {
    requestKey: requestKey(),
    instanceId: localId,
    runbookCode: 'I-01',
    isDrill: true,
    severity: 'P1',
    title: 'Exercice Game Day I-01 contrat',
    symptom: 'Simulation BASE_NON_INSTALLEE',
  });
  const etape1 = await dire('POST', `/api/exp/incidents/tickets/${incCree.incidentId}/etapes`, {
    expectedRevision: incCree.incident.revision,
    stepIndex: 1,
    label: 'Arrêter proprement les instances API actives.',
    note: 'Vérifié en exercice',
  });
  const resolu = await dire('POST', `/api/exp/incidents/tickets/${incCree.incidentId}/cloturer`, {
    expectedRevision: etape1.incident.revision,
    status: 'resolu',
    postmortem: 'Exercice I-01 validé sans perte de données.',
  });
  await dire('POST', `/api/exp/incidents/tickets/${incCree.incidentId}/cloturer`, {
    expectedRevision: resolu.incident.revision,
    status: 'clos',
    postmortem: 'Exercice I-01 clôturé et archivé.',
  });
  await dire('GET', `/api/exp/incidents/tickets/${incCree.incidentId}/postmortem`);
  await dire('POST', `/api/exp/incidents/tickets/${incCree.incidentId}/capitaliser-kb`, {
    requestKey: requestKey(),
    category: 'postmortem',
  });
  await dire('POST', `/api/exp/incidents/tickets/${incCree.incidentId}/preuve-programme`, {
    requestKey: requestKey(),
    deliverableCode: 'RJSF-ME-02',
  });
  await dire('GET', `/api/exp/incidents/tickets?instanceId=${localId}`);

  // 6. EP_SUP_ : Supervision 23+ métriques, Seuils, Capture, Alertes SQL, Config OBS-01, 5 Sondes & SLO.
  const cat = await dire('GET', `/api/exp/supervision/catalogue?instanceId=${localId}`);
  const metP95 = cat.items.find((m) => m.metricName === 'rjs_http_request_duration_ms_p95') ?? cat.items[0];
  await dire('PUT', `/api/exp/supervision/catalogue/${metP95.id}`, {
    expectedRevision: metP95.revision,
    warnThreshold: 250,
    critThreshold: 1000,
    enabled: true,
  });
  await dire('POST', '/api/exp/supervision/capturer', {
    requestKey: requestKey(),
    instanceId: localId,
    httpReqTotal: 120,
    http5xxTotal: 0,
    p50Ms: 12,
    p95Ms: 320,
    p99Ms: 410,
    chubDemandes: 110,
    chubErreurs: 1,
    chub429: 0,
    horsChub404: 0,
    sseActive: 2,
    draining: false,
    rssMb: 180,
    lruLoaded: 4,
    lruMax: 64,
    lruEvictions: 0,
    pgPoolTotal: 4,
    pgPoolWaiting: 0,
    pgListenOk: true,
    sqlDeadTuples: 25,
  });
  await dire('GET', `/api/exp/supervision/snapshots?instanceId=${localId}`);
  const alertes = await dire('GET', `/api/exp/supervision/alertes?instanceId=${localId}`);
  if (alertes.items[0]) {
    await dire('POST', `/api/exp/supervision/alertes/${alertes.items[0].id}/acquitter`, {
      expectedRevision: alertes.items[0].revision,
      status: 'acknowledged',
    });
    await dire('POST', `/api/exp/supervision/alertes/${alertes.items[0].id}/escalader`, {
      requestKey: requestKey(),
      severity: 'P2',
    });
  }
  await dire('GET', `/api/exp/supervision/config-export?instanceId=${localId}`);
  await dire('POST', '/api/exp/supervision/sondes/executer', {
    requestKey: requestKey(),
    instanceId: localId,
    mode: 'simule',
    probedAt: '2026-12-10T10:00:00.000Z',
  });
  await dire('GET', `/api/exp/supervision/sondes?instanceId=${localId}`);
  await dire('GET', `/api/exp/supervision/slo?instanceId=${localId}`);
  await dire('GET', `/api/exp/supervision/slo/parc?instanceId=${localId}`);
  await dire('PUT', '/api/exp/supervision/slo', {
    instanceId: localId,
    availabilityPctX100: 9990,
    readP95Ms: 100,
    writeP95Ms: 250,
    maxNightAgeH: 26,
  });

  // 7. EP_PRF_ : Baselines officielles, Bancs comparés SQL, Santé PG 17, x-request-id & Simulateur T1–T4 SQL.
  const baselines = await dire('GET', '/api/exp/perf/baselines');
  if (baselines.items[0]) {
    await dire('PUT', `/api/exp/perf/baselines/${baselines.items[0].id}`, {
      expectedRevision: baselines.items[0].revision,
      referenceVal: baselines.items[0].referenceVal,
      regressionPctLimit: baselines.items[0].regressionPctLimit,
    });
  }
  await dire('POST', '/api/exp/perf/bancs/importer', {
    requestKey: requestKey(),
    instanceId: localId,
    benchKind: 'volumetrie_10k',
    commitSha: 'db6dcb58',
    ranAt: '2026-12-10T10:05:00.000Z',
    measuredVal: 920,
    metrics: { ecritureP50CentiemesMs: 920, ecritureP95CentiemesMs: 1050 },
    notes: 'Banc 10k contrat nominal',
  });
  await dire('GET', `/api/exp/perf/bancs?instanceId=${localId}`);
  await dire('GET', `/api/exp/perf/sql-sante?instanceId=${localId}`);
  await dire('GET', `/api/exp/perf/reqid?instanceId=${localId}&reqId=contrat-001`);
  await dire('POST', '/api/exp/perf/simuler-capacite', {
    users: 25,
    opsTotal: 200000,
    replicas: 2,
  });

  // 8. EP_DST_ : Catalogue & Distribution N3, Compatibilité SQL, Matrice Flotte & Plans install/uninstall (EXP-P3 / Lot D).
  await dire('GET', `/api/exp/distrib/catalogue?instanceId=${localId}`);
  const pkgCree = await dire('POST', '/api/exp/distrib/paquets', {
    requestKey: requestKey(),
    appId: 'atelier-contrat',
    label: 'Atelier Contrat N3',
    categorie: 'metier',
    description: 'Application N3 de recette contrat',
    sqlSchema: 'public',
    sqlPrefix: 'ATC',
    chubPrefix: 'CHUB.ATELIER_CONTRAT.',
    basePath: '/atelier-contrat',
    latestVersion: '1.0.0',
    servicesN2: ['budget'],
  });
  const relCree = await dire('POST', '/api/exp/distrib/releases', {
    requestKey: requestKey(),
    packageId: pkgCree.packageId,
    version: '1.0.0',
    archiveName: 'atelier-contrat-1.0.0.tgz',
    sizeBytes: 32768,
    sha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    manifest: {
      requires: {
        socle: '>=1.3.0 <2.0.0',
        moteurSite: '>=3.0.0 <4.0.0',
        moteurFinancement: '>=1.0.0 <2.0.0',
        chubProtocol: '1.0.0',
        servicesN2: ['budget'],
      },
      database: { schema: 'public', prefix: 'ATC' },
      chubPrefix: 'CHUB.ATELIER_CONTRAT.',
      basePath: '/atelier-contrat',
    },
    releaseNotes: 'Publication initiale contrat',
  });
  await dire('POST', '/api/exp/distrib/compatibilite', {
    instanceId: instCree.instanceId,
    releaseId: relCree.releaseId,
  });
  await dire('POST', '/api/exp/distrib/installations/planifier', {
    instanceId: instCree.instanceId,
    releaseId: relCree.releaseId,
    cible: '/opt/forecast-staging',
  });
  await dire('POST', '/api/exp/distrib/installations', {
    requestKey: requestKey(),
    instanceId: instCree.instanceId,
    releaseId: relCree.releaseId,
    packageId: pkgCree.packageId,
    status: 'installe',
    backupRef: 'base-nuit-20261210_023000.dump',
  });
  await dire('GET', '/api/exp/distrib/matrice');
  await dire('POST', '/api/exp/distrib/desinstallations/planifier', {
    instanceId: instCree.instanceId,
    packageId: pkgCree.packageId,
    cible: '/opt/forecast-staging',
    tables: ['ATC_items'],
  });

  // 9. Relit synthèse finale avec toutes les données peuplées (ageDerniereNuitHeures, règle 3-2-1, etc.).
  await dire('GET', `/api/exp/core/synthese?instanceId=${localId}`);
}
