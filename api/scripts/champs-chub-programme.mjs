// Photo des champs CHUB (npm run contrat) : exerce l'intégralité des 63 demandes `CHUB.PRG.*`
// et des 39 demandes `CHUB.OPS.*` des 4 middlewares N2 d'exploitation sur le Moteur #2 ("Program" + "Operations").
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function scenarioProgramme({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  // Fixtures déterministes (identiques sur Mac et en CI où les docs non suivies n'existent pas).
  const dirOutils = mkdtempSync(join(tmpdir(), 'rjs-manifeste-outils-'));
  const dirDocs = mkdtempSync(join(tmpdir(), 'rjs-ops-docs-'));
  const dirAttachments = mkdtempSync(join(tmpdir(), 'rjs-ops-att-'));
  const dirSpool = mkdtempSync(join(tmpdir(), 'rjs-ops-spool-'));

  const prevOutilsDir = process.env.SOCLE_MANIFESTE_OUTILS_DIR;
  const prevDocsRoot = process.env.SOCLE_OPS_DOCS_ROOT;
  const prevAttDir = process.env.SOCLE_OPS_ATTACHMENTS_DIR;
  const prevSpoolDir = process.env.SOCLE_OPS_SPOOL_DIR;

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
  writeFileSync(join(dirDocs, 'spec-contrat.md'), '# Spécification contrat\n\nContenu vérifié.\n', 'utf8');

  process.env.SOCLE_MANIFESTE_OUTILS_DIR = dirOutils;
  process.env.SOCLE_OPS_DOCS_ROOT = dirDocs;
  process.env.SOCLE_OPS_ATTACHMENTS_DIR = dirAttachments;
  process.env.SOCLE_OPS_SPOOL_DIR = dirSpool;

  try {
    // 1. Cockpit initial + initialisation 1-clic du Programme Exploitation.
    await dire('GET', '/api/programme/cockpit');
    const init = await dire('POST', '/api/programme/initialiser', { requestKey: requestKey() });
    const programId = init.programId;

    // 2. Programmes, feuille de route, synchro corpus disque.
    await dire('GET', '/api/programme/programmes');
    const progSecondaire = await dire('POST', '/api/programme/programmes', {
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
      priority: 'high',
      dependsOn: ['MOTEUR-02'],
    });
    await dire('GET', `/api/programme/projets/${prjCree.projectId}`);
    await dire('GET', `/api/programme/projets/${prjCree.projectId}/budget`);
    const envCree = await dire('POST', `/api/programme/projets/${prjCree.projectId}/enveloppe`, {
      requestKey: requestKey(),
      amount: 1500,
      fundingSource: 'cycle',
    });
    await dire('GET', `/api/programme/projets/${prjCree.projectId}/budget`);
    await dire('PUT', `/api/programme/projets/${prjCree.projectId}`, {
      expectedRevision: envCree?.project?.revision ?? prjCree.project.revision,
      description: 'Description contrat',
      title: 'Projet contrat maj',
    });

    // 3b. Tâches & Jalons projet : lister, créer, modifier, transitionner, supprimer.
    await dire('GET', `/api/programme/taches?programId=${programId}`);
    const tskCree = await dire('POST', '/api/programme/taches', {
      requestKey: requestKey(),
      projectId: prjCree.projectId,
      title: 'Jalon contrat',
      owner: 'Architecte',
      priority: 'high',
      dueDate: '2026-12-31',
      weight: 2,
      isMilestone: true,
      description: 'Notes jalon contrat',
    });
    const tskReplan = await dire('PUT', `/api/ops/gouvernance/gantt/taches/${tskCree.taskId}`, {
      expectedRevision: tskCree.task.revision,
      startDate: '2026-12-20',
      dueDate: '2026-12-31',
      plannedHours: 16,
      spentHours: 8,
    });
    const tskMaj = await dire('PUT', `/api/programme/taches/${tskCree.taskId}`, {
      expectedRevision: tskReplan.task.revision,
      title: 'Jalon contrat maj',
      weight: 3,
    });
    const tskEnCours = await dire('POST', `/api/programme/taches/${tskCree.taskId}/statut`, {
      expectedRevision: tskMaj.task.revision,
      status: 'doing',
      description: 'Démarré en contrat',
    });
    await dire('POST', `/api/programme/taches/${tskCree.taskId}/supprimer`, {
      expectedRevision: tskEnCours.task.revision,
    });

    // 3c. Risques & Matrice 5x5 + cotation résiduelle : lister, matrice, créer, modifier, escalader, clore.
    await dire('GET', `/api/programme/risques?programId=${programId}`);
    await dire('GET', `/api/programme/risques/matrice?programId=${programId}`);
    const rskCree = await dire('POST', '/api/programme/risques', {
      requestKey: requestKey(),
      programId,
      projectId: prjCree.projectId,
      title: 'Risque contrat',
      category: 'technique',
      probability: 4,
      impact: 4,
      mitigationPlan: 'Plan mitigation contrat',
      owner: 'SRE',
    });
    const rskResiduel = await dire('PUT', `/api/ops/gouvernance/risques/${rskCree.riskId}`, {
      expectedRevision: rskCree.risk.revision,
      residualProbability: 2,
      residualImpact: 2,
    });
    const rskMaj = await dire('PUT', `/api/programme/risques/${rskCree.riskId}`, {
      expectedRevision: rskResiduel.risk.revision,
      probability: 3,
      status: 'attenue',
      mitigationPlan: 'Plan mitigation maj',
    });
    const rskEsc = await dire('POST', `/api/programme/risques/${rskCree.riskId}/escalader`, {
      requestKey: requestKey(),
      severity: 'P2',
      note: 'Escalade contrat vers ops-tickets',
    });
    await dire('POST', `/api/programme/risques/${rskCree.riskId}/clore`, {
      expectedRevision: rskEsc.risk.revision,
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
    const evdCree = await dire('POST', `/api/programme/livrables/${livCree.deliverableId}/preuves`, {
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

    // 5. Lacunes & Décisions (dont remplacement ADR).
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
    const decVal = await dire('POST', `/api/programme/decisions/${decCree.decisionId}/arbitrer`, {
      expectedRevision: decCree.decision.revision,
      decisionStatus: 'valide',
      rationale: 'Validé',
    });
    await dire('GET', `/api/programme/decisions/${decCree.decisionId}/markdown`);
    await dire('POST', `/api/ops/gouvernance/decisions/${decCree.decisionId}/remplacer`, {
      expectedRevision: decVal.decision.revision,
      code: 'DEC-CTR-2',
      title: 'Arbitrage contrat v2',
      proposal: 'Proposition contrat v2',
      rationale: 'Remplacement contrat',
      options: [
        { code: 'A', label: 'Option A', pros: ['Simple'], cons: ['Limitée'], recommended: false },
        { code: 'B', label: 'Option B', pros: ['Complète'], cons: ['Plus longue'], recommended: true },
      ],
      chosenOptionCode: 'B',
    });

    // 6. Tickets & Incidents ("Operations") : créer, modifier, lier incident, unifier, synchroniser, capitaliser en KB.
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
    const tckMod = await dire('PUT', `/api/ops/tickets/${tckCree.ticketId}`, {
      expectedRevision: tckCree.ticket.revision,
      assignee: 'sre@rjs.local',
      watchers: ['lead@rjs.local'],
      tags: ['pg17', 'contrat'],
    });
    const tckLie = await dire('POST', `/api/ops/tickets/${tckCree.ticketId}/lier-incident`, {
      expectedRevision: tckMod.ticket.revision,
      incidentId: 'eit_ctr_1',
      incidentCode: 'INC-CTR-1',
      runbookCode: 'I-03',
    });
    await dire('GET', '/api/ops/tickets/unifies');
    await dire('POST', '/api/ops/tickets/synchroniser-incidents', { programId });

    await dire('GET', `/api/programme/tickets/${tckCree.ticketId}`);
    await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/commentaires`, {
      requestKey: requestKey(),
      eventType: 'diagnostic',
      message: 'Analyse contrat',
    });
    const enCours = await dire('POST', `/api/programme/tickets/${tckCree.ticketId}/statut`, {
      expectedRevision: tckLie.ticket.revision,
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

    // 7. Base de Connaissance vivante (KB) + révisions, diff & restauration.
    await dire('GET', '/api/programme/kb');
    const kbCree = await dire('POST', '/api/programme/kb', {
      requestKey: requestKey(),
      programId,
      title: 'Article contrat KB',
      category: 'procedure',
      summary: 'Résumé contrat',
      content: 'Ligne 1 contrat\nLigne 2 contrat',
      tags: ['contrat', 'kb'],
    });
    await dire('GET', `/api/programme/kb/${kbCree.kbArticleId}`);
    const kbMaj = await dire('PUT', `/api/programme/kb/${kbCree.kbArticleId}`, {
      expectedRevision: kbCree.article.revision,
      summary: 'Résumé contrat maj',
      content: 'Ligne 1 contrat\nLigne 2 modifiée\nLigne 3 ajoutée',
      tags: ['contrat', 'kb', 'maj'],
    });
    const revs = await dire('GET', `/api/ops/savoir/kb/${kbCree.kbArticleId}/revisions`);
    await dire('GET', `/api/ops/savoir/kb/${kbCree.kbArticleId}/diff?from=1&to=current`);
    await dire('POST', `/api/ops/savoir/kb/${kbCree.kbArticleId}/restaurer`, {
      expectedRevision: kbMaj.article.revision,
      revisionId: revs.items[0].id,
    });
    await dire('GET', '/api/programme/kb-export');

    // 8. Ordonnanceur MCO & Supervision ("Operations") + Cron autonome N2.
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
    await dire('GET', '/api/ops/mco/ordonnanceur/statut');
    await dire('POST', '/api/ops/mco/ordonnanceur/tick', { dryRun: true, taskIds: [tacheCree.taskId] });
    await dire('POST', '/api/ops/mco/ordonnanceur/piloter', { action: 'demarrer', intervalleMinutes: 30, dryRun: true });
    await dire('POST', '/api/ops/mco/ordonnanceur/piloter', { action: 'arreter' });

    await dire('GET', '/api/programme/supervision');
    await dire('POST', '/api/programme/supervision/capturer', {
      requestKey: requestKey(),
      source: 'manuel',
      pgConnections: 2,
      summary: 'Capture contrat OK',
    });

    // 9. Portail des outils autonomes & Catalogue 3 Familles + Santé Live ("Operations").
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
    await dire('POST', '/api/ops/savoir/outils/sante-live', {
      toolCode: 'OUTIL-CTR-1',
      healthStatus: 'ok',
      healthSummary: 'Sonde contrat nominale',
      openAlertsCount: 0,
    });
    await dire('GET', '/api/ops/savoir/outils/sante-live');

    // 10. Middlewares Pool N2 #1 (`69` demandes `CHUB.OPS.*` harmonisées et ouvertes aux futurs outils N3)
    await dire('GET', '/api/ops/savoir/pool/capacites');
    await dire('POST', '/api/ops/savoir/pool/outils/enregistrer', {
      requestKey: requestKey(),
      code: 'OUTIL-POOL-CTR',
      title: 'Outil auto-enregistré Pool #1',
      categorie: 'exploitation',
      familyCode: 'maintenance',
      routePath: '/exploitation/installation',
      version: '1.0.0',
      description: 'Auto-inscription contrat Pool N2 #1',
      capabilities: ['CHUB.OPS.*'],
      healthStatus: 'ok',
    });
    await dire('GET', '/api/ops/savoir/outils');
    await dire('GET', '/api/ops/savoir/outils/catalogue-familles');
    await dire('POST', '/api/ops/savoir/outils', {
      requestKey: requestKey(),
      code: 'OUTIL-OPS-CTR-2',
      title: 'Outil direct ops-savoir',
      categorie: 'exploitation',
      familyCode: 'supervision',
      routePath: '/exploitation/supervision',
      version: '1.0.0',
    });

    // CRUD KB autonome via ops-savoir
    await dire('GET', '/api/ops/savoir/kb');
    const opsKb = await dire('POST', '/api/ops/savoir/kb', {
      requestKey: requestKey(),
      programId,
      title: 'Article KB direct Pool #1',
      category: 'procedure',
      summary: 'Résumé direct Pool #1',
      content: 'Contenu direct Pool #1',
      tags: ['pool-n2'],
      sourceToolCode: 'OUTIL-POOL-CTR',
    });
    await dire('GET', `/api/ops/savoir/kb/${opsKb.kbArticleId}`);
    await dire('PUT', `/api/ops/savoir/kb/${opsKb.kbArticleId}`, {
      expectedRevision: opsKb.article.revision,
      summary: 'Résumé direct Pool #1 maj',
    });
    await dire('GET', '/api/ops/savoir/kb-export');

    // Gouvernance ouverte via ops-gouvernance
    await dire('GET', '/api/ops/gouvernance/programmes');
    await dire('GET', `/api/ops/gouvernance/projets?programId=${programId}`);
    await dire('GET', `/api/ops/gouvernance/livrables?programId=${programId}`);
    await dire('POST', `/api/ops/gouvernance/livrables/${livCree.deliverableId}/preuves`, {
      requestKey: requestKey(),
      evidenceType: 'test_terrain',
      summary: 'Preuve directe Pool #1',
      commandOrRef: 'pool-n2-contrat',
      result: 'pass',
    });
    await dire('GET', `/api/ops/gouvernance/lacunes?programId=${programId}`);
    await dire('POST', '/api/ops/gouvernance/lacunes', {
      requestKey: requestKey(),
      programId,
      deliverableId: livCree.deliverableId,
      category: 'evolution_outil_prg',
      severity: 'mineur',
      title: 'Lacune directe Pool #1',
    });
    await dire('GET', `/api/ops/gouvernance/decisions?programId=${programId}`);
    await dire('GET', `/api/ops/gouvernance/gantt?programId=${programId}`);
    await dire('GET', `/api/ops/gouvernance/charge?programId=${programId}`);
    await dire('GET', `/api/ops/gouvernance/projets/${prjCree.projectId}/audit?limite=20`);
    await dire('GET', `/api/ops/gouvernance/risques/analyse?programId=${programId}`);
    await dire('GET', `/api/ops/gouvernance/comite-export?programId=${programId}&format=markdown`);
    const progClot = await dire('POST', `/api/ops/gouvernance/programmes/${progSecondaire.programId}/statut`, {
      expectedRevision: progSecondaire.program.revision,
      status: 'cloture',
      closureSummary: 'Clôture contrat',
    });
    await dire('POST', `/api/ops/gouvernance/programmes/${progSecondaire.programId}/statut`, {
      expectedRevision: progClot.program.revision,
      status: 'archive',
    });

    // Cycle tickets autonome via ops-tickets
    await dire('GET', '/api/ops/tickets');
    const opsTck = await dire('POST', '/api/ops/tickets', {
      requestKey: requestKey(),
      programId,
      ticketType: 'incident',
      severity: 'P3',
      component: 'pool-n2',
      title: 'Ticket direct Pool #1',
      sourceToolCode: 'OUTIL-POOL-CTR',
      instanceId: 'inst_mac_local',
    });
    await dire('POST', `/api/ops/tickets/${opsTck.ticketId}/commentaires`, {
      requestKey: requestKey(),
      message: 'Commentaire direct Pool #1',
    });
    const opsTckDet = await dire('GET', `/api/ops/tickets/${opsTck.ticketId}`);
    const opsTckRun = await dire('POST', `/api/ops/tickets/${opsTck.ticketId}/statut`, {
      expectedRevision: opsTckDet.ticket.revision,
      status: 'en_cours',
    });
    const opsTckRes = await dire('POST', `/api/ops/tickets/${opsTck.ticketId}/statut`, {
      expectedRevision: opsTckRun.ticket.revision,
      status: 'resolu',
      resolution: 'Résolu via Pool #1',
    });
    await dire('POST', `/api/ops/tickets/${opsTck.ticketId}/capitaliser-kb`, {
      requestKey: requestKey(),
    });
    void opsTckRes;

    // Cycle MCO & supervision autonome via ops-mco
    await dire('GET', '/api/ops/mco/taches');
    const opsMco = await dire('POST', '/api/ops/mco/taches', {
      requestKey: requestKey(),
      programId,
      instanceId: 'inst_mac_local',
      sourceToolCode: 'OUTIL-POOL-CTR',
      code: 'MCO-POOL-1',
      title: 'Tâche MCO directe Pool #1',
      category: 'integrite',
      cadence: 'quotidien',
      commandHint: 'npm run base:verifier',
    });
    await dire('PUT', `/api/ops/mco/taches/${opsMco.taskId}`, {
      expectedRevision: opsMco.task.revision,
      title: 'Tâche MCO directe Pool #1 maj',
    });
    await dire('POST', `/api/ops/mco/taches/${opsMco.taskId}/executer`, {
      requestKey: requestKey(),
      outcome: 'ok',
      summary: 'Exécution directe Pool #1',
    });
    await dire('POST', `/api/ops/mco/taches/${opsMco.taskId}/executer-reel`, {
      requestKey: requestKey(),
      dryRun: true,
    });
    await dire('GET', '/api/ops/mco/supervision');
    await dire('POST', '/api/ops/mco/supervision/capturer', {
      requestKey: requestKey(),
      summary: 'Capture directe Pool #1',
    });

    // Pièces jointes SHA-256 & lecture document liste blanche
    const attCree = await dire('POST', '/api/ops/savoir/pieces-jointes', {
      requestKey: requestKey(),
      entityType: 'evidence',
      entityId: evdCree.evidenceId,
      filename: 'preuve-contrat.log',
      contentText: 'OK 100% contrat',
      notes: 'Log contrat',
    });
    await dire('GET', `/api/ops/savoir/pieces-jointes?entityId=${evdCree.evidenceId}`);
    await dire('GET', `/api/ops/savoir/pieces-jointes/${attCree.attachmentId}`);
    await dire('POST', `/api/ops/savoir/pieces-jointes/${attCree.attachmentId}/supprimer`, {
      expectedRevision: attCree.attachment.revision,
    });
    await dire('GET', '/api/ops/savoir/documents/lire?path=spec-contrat.md');

    // RBAC 5 rôles
    await dire('GET', '/api/ops/savoir/rbac/matrice');
    await dire('POST', '/api/ops/savoir/rbac/attributions', {
      requestKey: requestKey(),
      subjectId: 'usr_contrat_obs',
      subjectType: 'utilisateur',
      roleCode: 'observateur',
      notes: 'Attribution contrat',
    });
    await dire('GET', '/api/ops/savoir/rbac/attributions');

    // Alerting externe (canaux, test dryRun, historique)
    const canalCree = await dire('POST', '/api/ops/savoir/notifications/canaux', {
      requestKey: requestKey(),
      code: 'CANAL-CTR-MAIL',
      label: 'Spool contrat',
      channelType: 'email_spool',
      targetUrl: 'ops@rjs.local',
      minSeverity: 'P2',
    });
    await dire('GET', '/api/ops/savoir/notifications/canaux');
    await dire('PUT', `/api/ops/savoir/notifications/canaux/${canalCree.channelId}`, {
      expectedRevision: canalCree.channel.revision,
      label: 'Spool contrat maj',
      minSeverity: 'P1',
    });
    await dire('POST', '/api/ops/savoir/notifications/tester', {
      channelId: canalCree.channelId,
      dryRun: true,
    });
    await dire('GET', '/api/ops/savoir/notifications/historique');

    // Recherche globale, KB plein texte / suggestions, SLA & Bus RJSF-OPS-EVENT v1.0
    await dire('GET', '/api/ops/tickets/sla');
    await dire('GET', '/api/ops/savoir/recherche?q=moteur&limite=10');
    await dire('GET', '/api/ops/savoir/kb/suggerer?q=integrite&limite=3');
    await dire('GET', '/api/ops/savoir/kb/rechercher?q=runbook&category=runbook&status=publie');
    await dire('POST', '/api/ops/events', {
      requestKey: requestKey(),
      schema: 'rjsf-ops-event/v1',
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: 'bug',
      severite: 'P2',
      titre: 'Anomalie contrat RJSF-OPS-EVENT',
      description: 'Événement émis dans le scénario de contrat.',
      composant: 'ops-tickets',
      cleDeduplication: 'contrat:ops-event:1',
      programId,
      acteur: { type: 'outil', nom: 'contrat-socle' },
      contexte: { source: 'champs-chub-programme' },
    });

    // L'arbre de la suite (`ops-genealogie`, 1 demande)
    await dire('GET', '/api/ops/genealogie');

    // Pivot 360° États & Avancement des Outils par Famille (`ops-etats-outils`, 16 demandes)
    await dire('GET', '/api/ops/etats-outils/contrat');
    await dire('POST', '/api/ops/etats-outils/simuler', {
      requestKey: requestKey(),
      scenario: 'montee_v2_en_cours',
      programId,
    });
    await dire('POST', '/api/ops/etats-outils/synchroniser-catalogue', {
      requestKey: requestKey(),
      programId,
    });
    const etatPilote = await dire('POST', '/api/ops/etats-outils/piloter', {
      requestKey: requestKey(),
      toolCode: 'OUT-MNT-CTR',
      toolTitle: 'Outil Maintenance Contrat',
      familyCode: 'maintenance',
      programId,
      projectCode: 'PRJ-CTR-1',
      deliverableCode: 'LIV-CTR-1',
      lifecyclePhase: 'conception',
      progressPct: 40,
      targetVersion: '2.0.0',
      targetMaturity: 'L3_operationnel',
      nextMilestone: 'Prototype N2',
      nextMilestoneDate: '2026-12-30',
      programDirectives: {
        requestedActions: ['brancher_n2_reel'],
        requiredCapabilities: ['inventaire_contrat'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
      },
    });
    await dire('POST', `/api/ops/etats-outils/${etatPilote.toolStateId}/phase`, {
      expectedRevision: etatPilote.toolState.revision,
      lifecyclePhase: 'developpement',
      progressPct: 60,
      comment: 'Passage contrat conception -> developpement',
    });
    await dire('POST', '/api/ops/etats-outils/capacites', {
      requestKey: requestKey(),
      toolCode: 'OUT-MNT-CTR',
      capabilityCode: 'MNT-CTR-CAP-1',
      title: 'Inventaire contrat N2',
      category: 'n2_service',
      expectedN2Module: 'mnt-deploiement',
      status: 'en_cours',
      progressPct: 70,
    });
    await dire('GET', '/api/ops/etats-outils/capacites?toolCode=OUT-MNT-CTR');
    await dire('POST', '/api/ops/etats-outils/communiquer', {
      requestKey: requestKey(),
      toolCode: 'OUT-MNT-CTR',
      familyCode: 'maintenance',
      n2ProviderModuleId: 'mnt-deploiement',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Bascule contrat en mode réel',
      reportedVersion: '1.0.0',
      reportedProgressPct: 75,
      availabilityPct: 99.95,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 94,
      latencyP95Ms: 48,
      familyMetrics: {
        instancesManagedCount: 2,
        instancesHealthyCount: 2,
        deploymentsTotal30d: 4,
        deploymentSuccessRatePct: 100,
        configDriftCount: 0,
        pgSchemasIntegrityOk: true,
      },
    });
    await dire('POST', '/api/ops/etats-outils/OUT-MNT-CTR/battement', {
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      latencyP95Ms: 44,
    });
    await dire('POST', '/api/ops/etats-outils/OUT-MNT-CTR/blocages', {
      requestKey: requestKey(),
      motif: 'Test remontée blocage contrat',
    });
    await dire('GET', '/api/ops/etats-outils/OUT-MNT-CTR/directives');
    await dire('GET', '/api/ops/etats-outils');
    await dire('GET', '/api/ops/etats-outils/vue-360');
    await dire('GET', '/api/ops/etats-outils/familles');
    await dire('GET', '/api/ops/etats-outils/historique?limite=20');
    await dire('GET', '/api/ops/etats-outils/OUT-MNT-CTR');

    // Relit cockpit final & ticket résolu.
    await dire('GET', `/api/programme/cockpit?programId=${programId}`);
    await dire('GET', `/api/programme/tickets/${resolu.ticket.id}`);
  } finally {
    if (prevOutilsDir === undefined) delete process.env.SOCLE_MANIFESTE_OUTILS_DIR;
    else process.env.SOCLE_MANIFESTE_OUTILS_DIR = prevOutilsDir;
    if (prevDocsRoot === undefined) delete process.env.SOCLE_OPS_DOCS_ROOT;
    else process.env.SOCLE_OPS_DOCS_ROOT = prevDocsRoot;
    if (prevAttDir === undefined) delete process.env.SOCLE_OPS_ATTACHMENTS_DIR;
    else process.env.SOCLE_OPS_ATTACHMENTS_DIR = prevAttDir;
    if (prevSpoolDir === undefined) delete process.env.SOCLE_OPS_SPOOL_DIR;
    else process.env.SOCLE_OPS_SPOOL_DIR = prevSpoolDir;

    rmSync(dirOutils, { recursive: true, force: true });
    rmSync(dirDocs, { recursive: true, force: true });
    rmSync(dirAttachments, { recursive: true, force: true });
    rmSync(dirSpool, { recursive: true, force: true });
  }
}
