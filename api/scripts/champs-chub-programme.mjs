// Photo des champs CHUB (npm run contrat) : exerce l'intégralité des 59 demandes `CHUB.PRG.*`
// sur le Moteur #2 ("Program" + "Operations") derrière l'unique CHUB et le cookie SSO du compte principal.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function scenarioProgramme({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  // Fixture déterministe du manifeste Outils (identique sur Mac et en CI où docs/Documentation_Outils n'est pas suivi).
  const dirOutils = mkdtempSync(join(tmpdir(), 'rjs-manifeste-outils-'));
  const prevOutilsDir = process.env.SOCLE_MANIFESTE_OUTILS_DIR;
  writeFileSync(join(dirOutils, 'a.md'), '# Spec contrat\n', 'utf8');
  writeFileSync(join(dirOutils, 'a.pdf'), '%PDF-1.4\n', 'utf8');
  writeFileSync(join(dirOutils, 'manifeste-outils.json'), JSON.stringify({
    versionPlateforme: 'v1.3',
    commitReference: 'contrat',
    documents: [
      {
        cle: 'out-mnt-01', reference: 'OUT-MNT-01', famille: 'maintenance', dossierOutil: '1_Maintenance/OUT-MNT-01',
        titre: 'Installation, Déploiement & Configuration', routeApp: '/exploitation/installation',
        moteur: 'exploitation', schemaPg: 'Operations', chubPrefix: 'CHUB.EXP.INSTALL.*', statut: 'operationnel',
        source: 'a.md', pdf: 'a.pdf', version: '1.0', pages: 6,
      },
      {
        cle: 'out-ctr-new', reference: 'OUT-CTR-NEW', famille: 'supervision', dossierOutil: '3_Supervision/OUT-CTR-NEW',
        titre: 'Outil manifeste contrat', routeApp: '/exploitation/supervision',
        moteur: 'exploitation', schemaPg: 'Operations', chubPrefix: 'CHUB.EXP.SUPERVISION.*', statut: 'operationnel',
        source: 'a.md', pdf: 'a.pdf', version: '1.0', pages: 3,
      },
    ],
  }), 'utf8');
  process.env.SOCLE_MANIFESTE_OUTILS_DIR = dirOutils;

  try {
  // 1. Cockpit initial + initialisation 1-clic du Programme Exploitation.
  await dire('GET', '/api/programme/cockpit');
  const init = await dire('POST', '/api/programme/initialiser', { requestKey: requestKey() });
  const programId = init.programId;

  // 2. Programmes, feuille de route, synchro corpus disque.
  await dire('GET', '/api/programme/programmes');
  await dire('POST', '/api/programme/programmes', {
    requestKey: requestKey(),
    code: 'PRG-TEST',
    title: 'Programme test contrat',
    vision: 'Vérification contrat',
  });
  const fr = await dire('GET', `/api/programme/feuille-route?programId=${programId}`);
  const streamId = fr.items[0].id;
  await dire('POST', '/api/programme/chantiers', {
    requestKey: requestKey(),
    programId,
    code: 'V6',
    title: 'Vague contrat',
    nature: 'documentation',
    waveOrder: 6,
  });
  await dire('POST', '/api/programme/corpus/synchroniser', { programId });

  // 3. Projets : lister, chemin critique, créer, détail, modifier.
  await dire('GET', `/api/programme/projets?programId=${programId}`);
  await dire('GET', `/api/programme/projets/chemin-critique?programId=${programId}`);
  const prjCree = await dire('POST', '/api/programme/projets', {
    requestKey: requestKey(),
    programId,
    streamId,
    code: 'PRJ-CTR-1',
    title: 'Projet contrat',
    priority: 'P1',
    dependsOn: ['MOTEUR-02'],
  });
  await dire('GET', `/api/programme/projets/${prjCree.projectId}`);
  await dire('PUT', `/api/programme/projets/${prjCree.projectId}`, {
    expectedRevision: prjCree.project.revision,
    status: 'en_cours',
    title: 'Projet contrat maj',
  });

  // 3b. Tâches & Jalons projet : lister, créer, modifier, transitionner, supprimer.
  await dire('GET', `/api/programme/taches?programId=${programId}`);
  const tskCree = await dire('POST', '/api/programme/taches', {
    requestKey: requestKey(),
    projectId: prjCree.projectId,
    title: 'Jalon contrat',
    owner: 'Architecte',
    priority: 'P1',
    dueDate: '2026-12-31',
    weight: 2,
    isMilestone: true,
    notes: 'Notes jalon contrat',
  });
  const tskMaj = await dire('PUT', `/api/programme/taches/${tskCree.taskId}`, {
    expectedRevision: tskCree.task.revision,
    title: 'Jalon contrat maj',
    weight: 3,
  });
  const tskEnCours = await dire('POST', `/api/programme/taches/${tskCree.taskId}/statut`, {
    expectedRevision: tskMaj.task.revision,
    status: 'en_cours',
    notes: 'Démarré en contrat',
  });
  await dire('POST', `/api/programme/taches/${tskCree.taskId}/supprimer`, {
    expectedRevision: tskEnCours.task.revision,
  });

  // 3c. Risques & Matrice 5x5 : lister, matrice, créer, modifier, clore.
  await dire('GET', `/api/programme/risques?programId=${programId}`);
  await dire('GET', `/api/programme/risques/matrice?programId=${programId}`);
  const rskCree = await dire('POST', '/api/programme/risques', {
    requestKey: requestKey(),
    programId,
    projectId: prjCree.projectId,
    title: 'Risque contrat',
    category: 'technique',
    probability: 3,
    impact: 4,
    mitigationPlan: 'Plan mitigation contrat',
    owner: 'SRE',
  });
  const rskMaj = await dire('PUT', `/api/programme/risques/${rskCree.riskId}`, {
    expectedRevision: rskCree.risk.revision,
    probability: 2,
    status: 'attenue',
    mitigationPlan: 'Plan mitigation maj',
  });
  await dire('POST', `/api/programme/risques/${rskCree.riskId}/clore`, {
    expectedRevision: rskMaj.risk.revision,
    mitigationPlan: 'Clos en contrat',
  });

  // 4. Livrables : lister, créer, détail, modifier, preuve, promotion 8/8.
  await dire('GET', `/api/programme/livrables?programId=${programId}`);
  const livCree = await dire('POST', '/api/programme/livrables', {
    requestKey: requestKey(),
    projectId: prjCree.projectId,
    code: 'LIV-CTR-1',
    title: 'Livrable contrat',
    deliverableType: 'document_pdf',
  });
  const detailLiv = await dire('GET', `/api/programme/livrables/${livCree.deliverableId}`);
  const secCree = await dire('POST', `/api/programme/livrables/${livCree.deliverableId}/sections`, {
    requestKey: requestKey(),
    sectionCode: 'S1',
    title: 'Section contrat',
    depthLevel: 'detaille',
    isExtension: true,
    notes: 'Notes contrat',
  });
  await dire('PUT', `/api/programme/sections/${secCree.sectionId}`, {
    expectedRevision: secCree.section.revision,
    depthLevel: 'eprouve',
    notes: 'Éprouvé contrat',
  });
  await dire('PUT', `/api/programme/livrables/${livCree.deliverableId}`, {
    expectedRevision: detailLiv.deliverable.revision,
    maturityStage: 'ebauche_pdf',
    validationStatus: 'soumis_validation',
  });
  await dire('POST', `/api/programme/livrables/${livCree.deliverableId}/preuves`, {
    requestKey: requestKey(),
    evidenceType: 'pr_ci',
    summary: 'Preuve CI contrat',
    commandOrRef: 'npm test',
    result: 'pass',
  });
  const c1 = detailLiv.checks.find((c) => c.criterionCode === 'C1');
  await dire('POST', `/api/programme/livrables/${livCree.deliverableId}/promotion/C1`, {
    expectedRevision: c1.revision,
    passed: true,
    comment: 'Couvert',
  });

  // 5. Lacunes & Décisions.
  await dire('GET', `/api/programme/lacunes?programId=${programId}`);
  await dire('GET', `/api/programme/auto-evolution?programId=${programId}`);
  const gapCree = await dire('POST', '/api/programme/lacunes', {
    requestKey: requestKey(),
    programId,
    deliverableId: livCree.deliverableId,
    category: 'profondeur',
    severity: 'mineur',
    title: 'Lacune contrat',
    description: 'Détail',
  });
  await dire('POST', `/api/programme/lacunes/${gapCree.gapId}/resoudre`, {
    expectedRevision: gapCree.gap.revision,
    description: 'Résolu en contrat',
  });

  await dire('GET', `/api/programme/decisions?programId=${programId}`);
  const decCree = await dire('POST', '/api/programme/decisions', {
    requestKey: requestKey(),
    programId,
    code: 'DEC-CTR-1',
    title: 'Arbitrage contrat',
    proposal: 'Proposition contrat',
  });
  await dire('POST', `/api/programme/decisions/${decCree.decisionId}/arbitrer`, {
    expectedRevision: decCree.decision.revision,
    decisionStatus: 'valide',
    rationale: 'Validé',
  });

  // 6. Tickets & Incidents ("Operations") : créer, détail, commenter, transitionner jusqu'à résolu, capitaliser en KB.
  await dire('GET', '/api/programme/tickets');
  const tckCree = await dire('POST', '/api/programme/tickets', {
    requestKey: requestKey(),
    programId,
    deliverableId: livCree.deliverableId,
    ticketType: 'incident',
    severity: 'P2',
    component: 'postgresql',
    title: 'Latence test contrat',
    description: 'Symptôme contrat',
    runbookCode: 'I-03',
  });
  await dire('GET', `/api/programme/tickets/${tckCree.ticketId}`);
  await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/commentaires`, {
    requestKey: requestKey(),
    eventType: 'diagnostic',
    message: 'Analyse contrat',
  });
  const enCours = await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/statut`, {
    expectedRevision: tckCree.ticket.revision,
    status: 'en_cours',
    comment: 'Prise en charge',
  });
  const resolu = await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/statut`, {
    expectedRevision: enCours.ticket.revision,
    status: 'resolu',
    rootCause: 'Index manquant',
    resolution: 'Index créé',
  });
  await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/capitaliser-kb`, {
    requestKey: requestKey(),
    category: 'incident_resolu',
  });

  // 7. Base de Connaissance vivante (KB) : lister, créer, détail, modifier, exporter JSON.
  await dire('GET', '/api/programme/kb');
  const kbCree = await dire('POST', '/api/programme/kb', {
    requestKey: requestKey(),
    programId,
    title: 'Article contrat KB',
    category: 'procedure',
    summary: 'Résumé contrat',
    content: 'Contenu complet contrat',
    tags: ['contrat', 'kb'],
  });
  await dire('GET', `/api/programme/kb/${kbCree.kbArticleId}`);
  await dire('PUT', `/api/programme/kb/${kbCree.kbArticleId}`, {
    expectedRevision: kbCree.article.revision,
    summary: 'Résumé contrat maj',
    tags: ['contrat', 'kb', 'maj'],
  });
  await dire('GET', '/api/programme/kb-export');

  // 8. Ordonnanceur MCO & Supervision ("Operations").
  await dire('GET', '/api/programme/mco/taches');
  const tacheCree = await dire('POST', '/api/programme/mco/taches', {
    requestKey: requestKey(),
    programId,
    code: 'MCO-CTR-1',
    title: 'Vérification contrat',
    category: 'integrite',
    cadence: 'quotidien',
    commandHint: 'npm run base:verifier',
    autoOpenTicketOnFail: true,
  });
  await dire('PUT', `/api/programme/mco/taches/${tacheCree.taskId}`, {
    expectedRevision: tacheCree.task.revision,
    status: 'pause',
    title: 'Vérification contrat pause',
  });
  await dire('POST', `/api/programme/mco/taches/${tacheCree.taskId}/executer`, {
    requestKey: requestKey(),
    triggerMode: 'manuel',
    outcome: 'ok',
    durationMs: 120,
    summary: 'Contrôle contrat réussi',
  });
  await dire('POST', `/api/programme/mco/taches/${tacheCree.taskId}/executer-reel`, {
    requestKey: requestKey(),
    dryRun: true,
  });
  await dire('GET', '/api/programme/supervision');
  await dire('POST', '/api/programme/supervision/capturer', {
    requestKey: requestKey(),
    source: 'manuel',
    pgConnections: 2,
    summary: 'Capture contrat OK',
  });

  // 9. Portail des outils autonomes & Catalogue 3 Familles ("Operations").
  await dire('GET', '/api/programme/outils');
  await dire('GET', '/api/programme/outils/catalogue-familles');
  await dire('POST', '/api/programme/outils/synchroniser-manifeste', {});
  await dire('POST', '/api/programme/outils', {
    requestKey: requestKey(),
    code: 'OUTIL-CTR-1',
    title: 'Outil contrat',
    categorie: 'exploitation',
    familyCode: 'maintenance',
    moteur: 'exploitation',
    schemaName: 'Operations',
    routePath: '/programme/portail',
    version: '1.0.0',
    protocolVersion: 'CHUB-1.0',
    status: 'operationnel',
    description: 'Outil déclaré en contrat',
    capabilities: ['CHUB.PRG.OUTILS.*'],
  });
  // Relit cockpit final avec toutes les données peuplées (tous les champs remplis).
  await dire('GET', `/api/programme/cockpit?programId=${programId}`);
  // Vérifie aussi que resolu est bien resté joignable.
  await dire('GET', `/api/programme/tickets/${resolu.ticket.id}`);
  } finally {
    if (prevOutilsDir === undefined) delete process.env.SOCLE_MANIFESTE_OUTILS_DIR;
    else process.env.SOCLE_MANIFESTE_OUTILS_DIR = prevOutilsDir;
    rmSync(dirOutils, { recursive: true, force: true });
  }
}
