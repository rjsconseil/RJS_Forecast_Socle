// Preuve PG 17 exhaustive des 14 manquants V1 Indispensables (+ 3 finitions) de la couche N2 Jambe 2
// (`ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) :
//   1. FP-01.A04 : Clôture & archivage formels programme (`M_transitions` SQLSTATE 23514 + gel mutations) ;
//   2. FP-01.A01 : Export Flash Comité de Pilotage 100 % SQL (`json`, `markdown`, `csv`) ;
//   3. FP-02.A01 : Dates `startDate` explicites + replanification Gantt SQL ;
//   4. FP-02.A02 : Suivi Charge & Budget temps SQL (`FUNC_PRG_projets_charge`, burnRatioPct, overloaded) ;
//   5. FP-02.A06 : Journal d'audit chronologique par projet SQL (`FUNC_PRG_projet_audit` sur `M_object_meta`) ;
//   6. FP-04.A01 : Double cotation Risque Brut vs Risque Résiduel SQL (`FUNC_PRG_risques_analyse`) ;
//   7. FP-05.A01 + A03 : Comparateur options ADR A/B/C + remplacement atomique `supersededById` + SQLSTATE 23514 ;
//   8. FP-03.A01 + FP-07.A03 : Pièces jointes SHA-256 confinées (ajout, vérification empreinte, refus .sh, suppression) ;
//   9. FP-03.A04 : Lecture sécurisée PDF & Markdown liste blanche (refus `../` et extension interdite) ;
//  10. FP-08.A02 + A01 : Historique révisions KB, Diff LCS, restauration 1-clic et `ts_headline` SQL ;
//  11. FP-09.A02 : Santé live outils (`FUNC_EP_OUT_sante_live`, `PortalCardContract`) ;
//  12. FP-07.A02 : Unification & synchronisation bidirectionnelle `EP_TCK_tickets` ↔ `EP_INC_tickets` ;
//  13. FP-07.A03 : Assignation nominative, observateurs, tags & `firstResponseAt` (MTTA SQL) ;
//  14. Bus `RJSF-OPS-EVENT v1.0` : routage complet des 7 natures canoniques (`statut_sante`, `preuve_terrain`, `connaissance` sans pollution tickets) ;
//  15. FP-06.A01 : Ordonnanceur Cron serveur autonome + verrou distribué PostgreSQL RÉEL `pg_try_advisory_lock` ;
//  16. FP-06.A02 : Alerting externe proactif (webhook HTTP réel + signature HMAC-SHA256 + email_spool + anti-SSRF) ;
//  17. FP-09.A03 : RBAC 5 rôles (`admin_programme`, `chef_projet`, `exploitant_mco`, `observateur`, `agent_ia`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Couche N2 Jambe 2 — Couverture complète des 14 manquants V1 Indispensables (+ 3 finitions) sur PG 17', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const dirDocs = mkdtempSync(join(tmpdir(), 'rjs-n2-docs-'));
  const dirAtt = mkdtempSync(join(tmpdir(), 'rjs-n2-att-'));
  const dirSpool = mkdtempSync(join(tmpdir(), 'rjs-n2-spool-'));
  writeFileSync(join(dirDocs, 'RJSF-DE-01.md'), '# Architecture Jambe 2\n\nSection vérifiée.\n', 'utf8');
  writeFileSync(join(dirDocs, 'RJSF-DE-01.pdf'), '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');
  writeFileSync(join(dirDocs, 'secret.txt'), 'interdit', 'utf8');

  const prevEnv = {
    SOCLE_OPS_DOCS_ROOT: process.env.SOCLE_OPS_DOCS_ROOT,
    SOCLE_OPS_ATTACHMENTS_DIR: process.env.SOCLE_OPS_ATTACHMENTS_DIR,
    SOCLE_OPS_SPOOL_DIR: process.env.SOCLE_OPS_SPOOL_DIR,
    TEST_WEBHOOK_SECRET: process.env.TEST_WEBHOOK_SECRET,
  };
  process.env.SOCLE_OPS_DOCS_ROOT = dirDocs;
  process.env.SOCLE_OPS_ATTACHMENTS_DIR = dirAtt;
  process.env.SOCLE_OPS_SPOOL_DIR = dirSpool;
  process.env.TEST_WEBHOOK_SECRET = 'cle-hmac-test-n2-2026';

  // Serveur webhook local pour prouver l'envoi live + signature HMAC-SHA256 (`FP-06.A02`).
  const webhooksRecus = [];
  const webhookServer = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      webhooksRecus.push({ headers: req.headers, body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise((r) => webhookServer.listen(0, '127.0.0.1', r));
  const webhookUrl = `http://127.0.0.1:${webhookServer.address().port}/hook`;

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });

  let seq = 0;
  const rk = () => `ops-n2-v1-${++seq}`;

  try {
    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Admin N2 V1', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const call = (demande, entree = {}) => client.demande(demande, { entree, userId });

    // Initialiser le programme de référence
    const init = await call('CHUB.PRG.EXPLOITATION.INITIALISER', { requestKey: rk() });
    assert.equal(init.status, 201);
    const programId = init.body.programId;

    // -----------------------------------------------------------------------
    // 1. FP-02.A01 (startDate + replanification Gantt) & FP-02.A02 (Charge SQL)
    // -----------------------------------------------------------------------
    const projets = await call('CHUB.PRG.PROJETS.LISTER', { programId });
    const prj = projets.body.items[0];
    const tCree = await call('CHUB.PRG.TACHES.CREER', {
      requestKey: rk(),
      projectId: prj.id,
      title: 'Tâche charge & Gantt',
      dueDate: '2026-12-30',
      weight: 3,
    });
    assert.equal(tCree.status, 201);

    // Date début > date fin doit être refusée (400).
    const badDates = await call('CHUB.OPS.GOUVERNANCE.GANTT.REPLANIFIER', {
      id: tCree.body.taskId,
      expectedRevision: tCree.body.task.revision,
      startDate: '2027-01-10',
      dueDate: '2026-12-30',
    });
    assert.equal(badDates.status, 400);

    const replan = await call('CHUB.OPS.GOUVERNANCE.GANTT.REPLANIFIER', {
      id: tCree.body.taskId,
      expectedRevision: tCree.body.task.revision,
      startDate: '2026-12-10',
      dueDate: '2026-12-28',
      plannedHours: 20,
      spentHours: 25,
    });
    assert.equal(replan.status, 200);
    assert.equal(replan.body.task.startDate, '2026-12-10');
    assert.equal(Number(replan.body.task.plannedHours), 20);
    assert.equal(Number(replan.body.task.spentHours), 25);

    const gantt = await call('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', { programId, projectId: prj.id });
    assert.equal(gantt.status, 200);
    const ligneGantt = gantt.body.items.find((r) => r.id === tCree.body.taskId);
    assert.equal(String(ligneGantt.startDate).slice(0, 10), '2026-12-10');
    assert.equal(ligneGantt.durationDays, 18);

    const charge = await call('CHUB.OPS.GOUVERNANCE.CHARGE.LIRE', { programId, projectId: prj.id });
    assert.equal(charge.status, 200);
    assert.equal(charge.body.items.length, 1);
    assert.equal(Number(charge.body.items[0].effectivePlannedHours), 20);
    assert.equal(Number(charge.body.items[0].effectiveSpentHours), 25);
    assert.equal(charge.body.items[0].burnRatioPct, 125);
    assert.equal(charge.body.items[0].overloaded, true);

    // -----------------------------------------------------------------------
    // 2. FP-02.A06 : Journal d'audit chronologique par projet SQL (`M_object_meta`)
    // -----------------------------------------------------------------------
    const audit = await call('CHUB.OPS.GOUVERNANCE.PROJETS.AUDIT.LIRE', { id: prj.id, limite: '20' });
    assert.equal(audit.status, 200);
    assert.ok(audit.body.total >= 2, 'Le journal d’audit doit contenir la création et la replanification');
    assert.ok(audit.body.items.some((e) => e.objectId === tCree.body.taskId && e.command === 'ops-gouvernance.gantt.replanifier'));

    // -----------------------------------------------------------------------
    // 3. FP-04.A01 : Double cotation Risque Brut vs Risque Résiduel SQL
    // -----------------------------------------------------------------------
    const risques = await call('CHUB.PRG.RISQUES.LISTER', { programId });
    const rsk = risques.body.items[0];
    const rskMaj = await call('CHUB.OPS.GOUVERNANCE.RISQUES.MODIFIER', {
      id: rsk.id,
      expectedRevision: rsk.revision,
      probability: 5,
      impact: 4,
      residualProbability: 2,
      residualImpact: 2,
    });
    assert.equal(rskMaj.status, 200);
    assert.equal(rskMaj.body.risk.residualProbability, 2);
    assert.equal(rskMaj.body.risk.residualImpact, 2);

    const analyseRsk = await call('CHUB.OPS.GOUVERNANCE.RISQUES.ANALYSE.LIRE', { programId });
    assert.equal(analyseRsk.status, 200);
    assert.ok(analyseRsk.body.analyse.risquesAvecCotationResiduelle >= 1);
    assert.ok(analyseRsk.body.analyse.scoreBrutMax >= 20);
    assert.ok(analyseRsk.body.analyse.reductionExpositionPct > 0);

    // -----------------------------------------------------------------------
    // 4. FP-05.A01 + FP-05.A03 : Options ADR A/B/C + Remplacement `supersededById` + M_transitions
    // -----------------------------------------------------------------------
    const dec1 = await call('CHUB.PRG.DECISIONS.CREER', {
      requestKey: rk(),
      programId,
      code: 'ADR-100',
      title: 'Stratégie de verrouillage Cron MCO',
      proposal: 'Choisir entre verrou mémoire et pg_try_advisory_lock.',
    });
    assert.equal(dec1.status, 201);
    const rep = await call('CHUB.OPS.GOUVERNANCE.DECISIONS.REMPLACER', {
      id: dec1.body.decisionId,
      expectedRevision: dec1.body.decision.revision,
      code: 'ADR-101',
      title: 'Verrou distribué pg_try_advisory_lock obligatoire',
      proposal: 'Utiliser pg_try_advisory_lock sur session PG dédiée.',
      rationale: 'Garantit zéro chevauchement multi-instances.',
      options: [
        { code: 'A', label: 'Set en mémoire', pros: ['Simple'], cons: ['Mono-instance'], recommended: false },
        { code: 'B', label: 'pg_try_advisory_lock', pros: ['Multi-instances', 'Libération auto'], cons: ['1 connexion PG'], recommended: true },
      ],
      chosenOptionCode: 'B',
    });
    assert.equal(rep.status, 200);
    assert.equal(rep.body.replacedDecision.decisionStatus, 'remplacee');
    assert.equal(rep.body.replacedDecision.supersededById, rep.body.replacementDecision.id);

    // Vérification SQL `M_transitions` (SQLSTATE 23514) : impossible de ré-arbitrer une décision `remplacee`.
    const illegalDec = await call('CHUB.PRG.DECISIONS.ARBITRER', {
      id: dec1.body.decisionId,
      expectedRevision: rep.body.replacedDecision.revision,
      decisionStatus: 'valide',
      rationale: 'Tentative interdite',
    });
    assert.ok(illegalDec.status >= 400, 'Une décision remplacée ne peut plus repasser en valide');

    const mdOld = await call('CHUB.PRG.DECISIONS.MARKDOWN', { id: dec1.body.decisionId });
    assert.ok(mdOld.body.markdown.includes('ADR-101'), 'Le Markdown de l’ancienne ADR doit citer la remplaçante');
    const mdNew = await call('CHUB.PRG.DECISIONS.MARKDOWN', { id: rep.body.replacementDecision.id });
    assert.ok(mdNew.body.markdown.includes('## Options comparées'));
    assert.ok(mdNew.body.markdown.includes('Oui (retenue)'));

    // -----------------------------------------------------------------------
    // 5. FP-01.A01 : Export Flash Comité de Pilotage SQL (`json`, `markdown`, `csv`)
    // -----------------------------------------------------------------------
    const comJson = await call('CHUB.OPS.GOUVERNANCE.COMITE.EXPORTER', { programId, format: 'json' });
    assert.equal(comJson.status, 200);
    assert.equal(comJson.body.donnees.schema, 'rjsf-comite-pilotage/v1');
    assert.ok(['vert', 'ambre', 'rouge'].includes(comJson.body.donnees.synthese.meteoGlobale));

    const comMd = await call('CHUB.OPS.GOUVERNANCE.COMITE.EXPORTER', { programId, format: 'markdown' });
    assert.equal(comMd.status, 200);
    assert.ok(comMd.body.content.includes('# Rapport Comité de Pilotage'));

    const comCsv = await call('CHUB.OPS.GOUVERNANCE.COMITE.EXPORTER', { programId, format: 'csv' });
    assert.equal(comCsv.status, 200);
    assert.ok(comCsv.body.content.includes('burnRatioPct;budgetCents'));

    // -----------------------------------------------------------------------
    // 6. FP-01.A04 : Clôture & archivage programme (`M_transitions` + verrou lecture seule)
    // -----------------------------------------------------------------------
    const prog2 = await call('CHUB.PRG.PROGRAMMES.CREER', {
      requestKey: rk(),
      code: 'PRG-CLOTURE',
      title: 'Programme à clôturer',
    });
    assert.equal(prog2.status, 201);

    // Saut illégal actif → archive directement : rejeté par trigger PG `M_transitions` !
    const sautIllegal = await call('CHUB.OPS.GOUVERNANCE.PROGRAMMES.STATUT', {
      id: prog2.body.programId,
      expectedRevision: prog2.body.program.revision,
      status: 'archive',
    });
    assert.ok(sautIllegal.status >= 400, 'actif → archive direct doit être refusé par M_transitions');

    const clot = await call('CHUB.OPS.GOUVERNANCE.PROGRAMMES.STATUT', {
      id: prog2.body.programId,
      expectedRevision: prog2.body.program.revision,
      status: 'cloture',
      closureSummary: 'Tous les livrables ont été promus.',
    });
    assert.equal(clot.status, 200);
    assert.equal(clot.body.program.status, 'cloture');
    assert.ok(clot.body.program.closedAt);

    // Gel lecture seule sur programme clôturé : impossible d'ajouter un chantier !
    const gelRefus = await call('CHUB.PRG.CHANTIERS.CREER', {
      requestKey: rk(),
      programId: prog2.body.programId,
      code: 'V99',
      title: 'Interdit après clôture',
    });
    assert.equal(gelRefus.status, 422);

    const arch = await call('CHUB.OPS.GOUVERNANCE.PROGRAMMES.STATUT', {
      id: prog2.body.programId,
      expectedRevision: clot.body.program.revision,
      status: 'archive',
    });
    assert.equal(arch.status, 200);
    assert.equal(arch.body.program.status, 'archive');
    assert.ok(arch.body.program.archivedAt);

    // Retour arrière archive → actif interdit par M_transitions
    const retourIllegal = await call('CHUB.OPS.GOUVERNANCE.PROGRAMMES.STATUT', {
      id: prog2.body.programId,
      expectedRevision: arch.body.program.revision,
      status: 'actif',
    });
    assert.ok(retourIllegal.status >= 400);

    // -----------------------------------------------------------------------
    // 7. FP-03.A01 + FP-07.A03 : Pièces jointes SHA-256 & FP-03.A04 : Lecture PDF/MD sécurisée
    // -----------------------------------------------------------------------
    const livs = await call('CHUB.PRG.LIVRABLES.LISTER', { programId });
    const liv = livs.body.items[0];
    const attBadExt = await call('CHUB.OPS.PIECES_JOINTES.AJOUTER', {
      requestKey: rk(),
      entityType: 'deliverable',
      entityId: liv.id,
      filename: 'malicieux.sh',
      contentText: '#!/bin/sh\necho nope',
    });
    assert.equal(attBadExt.status, 422);

    const attOk = await call('CHUB.OPS.PIECES_JOINTES.AJOUTER', {
      requestKey: rk(),
      entityType: 'deliverable',
      entityId: liv.id,
      filename: 'rapport-ci.log',
      contentText: 'CI GREEN 100%',
      notes: 'Preuve CI signée',
    });
    assert.equal(attOk.status, 201);
    assert.equal(attOk.body.attachment.sha256.length, 64);

    const attLu = await call('CHUB.OPS.PIECES_JOINTES.LIRE', { id: attOk.body.attachmentId });
    assert.equal(attLu.status, 200);
    assert.equal(attLu.body.integriteOk, true);
    assert.equal(Buffer.from(attLu.body.contentBase64, 'base64').toString('utf8'), 'CI GREEN 100%');

    const attSup = await call('CHUB.OPS.PIECES_JOINTES.SUPPRIMER', {
      id: attOk.body.attachmentId,
      expectedRevision: attOk.body.attachment.revision,
    });
    assert.equal(attSup.status, 200);
    assert.equal(attSup.body.fichierSupprime, true);

    // Lecture sécurisée PDF / MD
    const docMd = await call('CHUB.OPS.DOCUMENTS.LIRE', { path: 'RJSF-DE-01.md' });
    assert.equal(docMd.status, 200);
    assert.equal(docMd.body.document.encoding, 'utf8');
    assert.ok(docMd.body.document.content.includes('Architecture Jambe 2'));

    const docPdf = await call('CHUB.OPS.DOCUMENTS.LIRE', { path: 'RJSF-DE-01.pdf' });
    assert.equal(docPdf.status, 200);
    assert.equal(docPdf.body.document.encoding, 'base64');
    assert.ok(Buffer.from(docPdf.body.document.content, 'base64').toString('utf8').startsWith('%PDF-1.7'));

    const docTraversal = await call('CHUB.OPS.DOCUMENTS.LIRE', { path: '../package.json' });
    assert.equal(docTraversal.status, 400);
    const docBadExt = await call('CHUB.OPS.DOCUMENTS.LIRE', { path: 'secret.txt' });
    assert.equal(docBadExt.status, 422);

    // -----------------------------------------------------------------------
    // 8. FP-08.A02 + FP-08.A01 : Révisions KB, Diff LCS, Restauration & `ts_headline`
    // -----------------------------------------------------------------------
    const kb = await call('CHUB.PRG.KB.CREER', {
      requestKey: rk(),
      programId,
      title: 'Runbook sauvegarde postgresql',
      category: 'runbook',
      summary: 'Procédure officielle de sauvegarde PostgreSQL 17',
      content: 'Etape 1 : pg_dump\nEtape 2 : verifier sha256',
      tags: ['pg17', 'sauvegarde'],
    });
    assert.equal(kb.status, 201);

    const kbV2 = await call('CHUB.PRG.KB.MODIFIER', {
      id: kb.body.kbArticleId,
      expectedRevision: kb.body.article.revision,
      content: 'Etape 1 : pg_dump --format=custom\nEtape 2 : verifier sha256\nEtape 3 : restaurer sur base test',
    });
    assert.equal(kbV2.status, 200);

    const revs = await call('CHUB.OPS.KB.REVISIONS.LISTER', { id: kb.body.kbArticleId });
    assert.equal(revs.status, 200);
    assert.equal(revs.body.total, 1);

    const diff = await call('CHUB.OPS.KB.REVISIONS.DIFF', { id: kb.body.kbArticleId, from: '1', to: 'current' });
    assert.equal(diff.status, 200);
    assert.ok(diff.body.stats.ajoutes >= 2);
    assert.ok(diff.body.stats.supprimes >= 1);
    assert.ok(diff.body.unified.includes('+Etape 3'));

    const restore = await call('CHUB.OPS.KB.REVISIONS.RESTAURER', {
      id: kb.body.kbArticleId,
      expectedRevision: kbV2.body.article.revision,
      revisionId: revs.body.items[0].id,
    });
    assert.equal(restore.status, 200);
    assert.equal(restore.body.article.content, 'Etape 1 : pg_dump\nEtape 2 : verifier sha256');

    const kbSearch = await call('CHUB.OPS.KB.RECHERCHER', { q: 'sauvegarde', category: 'runbook' });
    assert.equal(kbSearch.status, 200);
    const matchKb = kbSearch.body.items.find((a) => a.id === kb.body.kbArticleId);
    assert.ok(matchKb?.headline && matchKb.headline.includes('[['), `ts_headline attendu : ${matchKb?.headline}`);

    // -----------------------------------------------------------------------
    // 9. FP-07.A03 (assignation, tags, firstResponseAt MTTA) & FP-07.A02 (Unification EP_INC_tickets)
    // -----------------------------------------------------------------------
    const tck = await call('CHUB.PRG.TICKETS.CREER', {
      requestKey: rk(),
      programId,
      ticketType: 'incident',
      severity: 'P2',
      component: 'ops-mco',
      title: 'Dérive lenteur requête',
    });
    assert.equal(tck.status, 201);
    assert.equal(tck.body.ticket.firstResponseAt, null);

    const tckMod = await call('CHUB.OPS.TICKETS.MODIFIER', {
      id: tck.body.ticketId,
      expectedRevision: tck.body.ticket.revision,
      assignee: 'sre.principal@rjs.local',
      watchers: ['chef@rjs.local'],
      tags: ['perf', 'pg17'],
    });
    assert.equal(tckMod.status, 200);
    assert.equal(tckMod.body.ticket.assignee, 'sre.principal@rjs.local');
    assert.deepEqual(tckMod.body.ticket.tags, ['perf', 'pg17']);
    assert.ok(tckMod.body.ticket.firstResponseAt, 'Assignation doit horodater firstResponseAt');

    const sla = await call('CHUB.OPS.TICKETS.SLA.LIRE');
    assert.equal(sla.status, 200);
    assert.equal(typeof sla.body.global.mttaMinutes, 'number');

    // Création d'un vrai incident dans `EP_INC_tickets` (via suite `exp`) puis synchronisation bidirectionnelle !
    const expInit = await call('CHUB.EXP.INITIALISER', { requestKey: rk() });
    assert.equal(expInit.status, 201);
    const incCree = await call('CHUB.EXP.INCIDENTS.TICKETS.CREER', {
      requestKey: rk(),
      instanceId: expInit.body.instanceId,
      severity: 'P1',
      title: 'Coupure simulée pour test unification N2',
      symptom: 'HTTP 503 sur /api/health',
      runbookCode: 'I-01',
    });
    assert.equal(incCree.status, 201);

    const unifAvant = await call('CHUB.OPS.TICKETS.UNIFIES.LIRE');
    assert.equal(unifAvant.status, 200);
    assert.ok(unifAvant.body.unsyncedIncidentsCount >= 1);

    const sync1 = await call('CHUB.OPS.TICKETS.SYNCHRONISER_INCIDENTS', { programId });
    assert.equal(sync1.status, 200);
    assert.ok(sync1.body.createdCount >= 1);

    // Deuxième sync doit être 100 % idempotente (0 nouveau ticket créé).
    const sync2 = await call('CHUB.OPS.TICKETS.SYNCHRONISER_INCIDENTS', { programId });
    assert.equal(sync2.status, 200);
    assert.equal(sync2.body.createdCount, 0);

    // -----------------------------------------------------------------------
    // 10. 7 natures `RJSF-OPS-EVENT v1.0` + FP-09.A02 (Santé Live Portail)
    // -----------------------------------------------------------------------
    const tcksAvant = (await call('CHUB.PRG.TICKETS.LISTER')).body.items.length;

    // 10a. Nature `statut_sante` : met à jour EP_OUT_tools sans créer de ticket parasite !
    const evSante = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'OUT-MCO-01',
      outilCible: 'OUT-MCO-01',
      famille: 'mco',
      categorie: 'statut_sante',
      severite: 'P2',
      statutSante: 'warn',
      titre: 'Nuit terminée avec 1 avertissement',
      description: '1 table à nettoyer (MVCC).',
      acteur: { type: 'outil', nom: 'nuit-mjs' },
    });
    assert.equal(evSante.status, 201);
    assert.equal(evSante.body.ticketId, null);
    assert.ok(evSante.body.reactions.some((r) => r.action === 'tool_health_updated'));

    const santeOutils = await call('CHUB.OPS.OUTILS.SANTE_LIVE.LIRE');
    assert.equal(santeOutils.status, 200);
    const carteMco = santeOutils.body.items.find((t) => t.code === 'OUT-MCO-01');
    assert.ok(carteMco && carteMco.healthStatus === 'warn');

    // 10b. Nature `preuve_terrain` : attache une preuve dans `PRG_evidences` sans créer de ticket !
    const evPreuve = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'OUT-MCO-02',
      famille: 'mco',
      categorie: 'preuve_terrain',
      severite: 'INFO',
      deliverableId: liv.id,
      titre: 'Game Day I-01 validé par agent IA',
      acteur: { type: 'agent_ia', nom: 'game-day-bot' },
      contexte: { evidenceType: 'game_day', result: 'pass', commandOrRef: 'gameday-I01' },
    });
    assert.equal(evPreuve.status, 201);
    assert.equal(evPreuve.body.ticketId, null);
    assert.ok(evPreuve.body.reactions.some((r) => r.action === 'evidence_added' && r.deliverableId === liv.id));

    // 10c. Nature `connaissance` : crée un brouillon KB sans créer de ticket !
    const evKb = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'OUT-SUP-03',
      famille: 'supervision',
      categorie: 'connaissance',
      severite: 'INFO',
      programId,
      titre: 'Astuce index GIN français',
      description: 'Utiliser plainto_tsquery pour les recherches utilisateurs.',
      acteur: { type: 'agent_ia', nom: 'kb-bot' },
    });
    assert.equal(evKb.status, 201);
    assert.equal(evKb.body.ticketId, null);
    assert.ok(evKb.body.reactions.some((r) => r.action === 'kb_draft_created'));

    assert.equal((await call('CHUB.PRG.TICKETS.LISTER')).body.items.length, tcksAvant, 'statut_sante / preuve_terrain / connaissance ne doivent pas polluer EP_TCK_tickets');

    // -----------------------------------------------------------------------
    // 11. FP-06.A02 : Alerting externe (anti-SSRF, webhook HTTP live + HMAC, email_spool)
    // -----------------------------------------------------------------------
    const ssrf = await call('CHUB.OPS.NOTIFICATIONS.CANAUX.CREER', {
      requestKey: rk(),
      code: 'SSRF-BAD',
      label: 'Interdit',
      channelType: 'webhook',
      targetUrl: 'http://169.254.169.254/latest/meta-data',
    });
    assert.equal(ssrf.status, 400);

    const cWebhook = await call('CHUB.OPS.NOTIFICATIONS.CANAUX.CREER', {
      requestKey: rk(),
      code: 'HOOK-LOCAL',
      label: 'Webhook local test',
      channelType: 'webhook',
      targetUrl: webhookUrl,
      minSeverity: 'P1',
      secretRef: 'TEST_WEBHOOK_SECRET',
    });
    assert.equal(cWebhook.status, 201);

    const cSpool = await call('CHUB.OPS.NOTIFICATIONS.CANAUX.CREER', {
      requestKey: rk(),
      code: 'MAIL-SPOOL',
      label: 'Spool email test',
      channelType: 'email_spool',
      targetUrl: 'astreinte@rjs.local',
      minSeverity: 'P1',
    });
    assert.equal(cSpool.status, 201);

    // Test LIVE du webhook + spool
    const testNotif = await call('CHUB.OPS.NOTIFICATIONS.TESTER', { dryRun: false });
    assert.equal(testNotif.status, 200);
    assert.equal(testNotif.body.sent, 2);
    assert.equal(webhooksRecus.length, 1);
    const attenduHmac = `sha256=${createHmac('sha256', 'cle-hmac-test-n2-2026').update(webhooksRecus[0].body).digest('hex')}`;
    assert.equal(webhooksRecus[0].headers['x-rjs-signature-256'], attenduHmac, 'Signature HMAC-SHA256 du webhook invalide');
    assert.ok(readdirSync(dirSpool).length >= 1, 'Le fichier email_spool doit avoir été écrit');

    // -----------------------------------------------------------------------
    // 12. FP-06.A01 : Ordonnanceur Cron serveur autonome + verrou PG RÉEL `pg_try_advisory_lock`
    // -----------------------------------------------------------------------
    const mcoTache = await call('CHUB.PRG.MCO.TACHES.CREER', {
      requestKey: rk(),
      programId,
      code: 'MCO-CRON-LOCK',
      title: 'Test verrou consultatif PG',
      category: 'integrite',
      cadence: 'quotidien',
      commandHint: 'npm run base:verifier',
      nextDueAt: '2026-01-01',
    });
    assert.equal(mcoTache.status, 201);

    // Démarrage & arrêt propres de la boucle autonome
    const startRes = await call('CHUB.OPS.MCO.ORDONNANCEUR.PILOTER', { action: 'demarrer', intervalleMinutes: 60, dryRun: true });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.statut.actif, true);
    const stopRes = await call('CHUB.OPS.MCO.ORDONNANCEUR.PILOTER', { action: 'arreter' });
    assert.equal(stopRes.status, 200);
    assert.equal(stopRes.body.statut.actif, false);

    // Simulation d'une 2e instance concurrente détenant le verrou PostgreSQL sur cette tâche !
    const lockKey = `ops-mco:${schemaProgram}:${mcoTache.body.taskId}`;
    const lockHolder = new pg.Client({ connectionString: racine.href });
    await lockHolder.connect();
    try {
      const { rows: [lk] } = await lockHolder.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [lockKey]);
      assert.equal(lk.ok, true);

      const tickLocked = await call('CHUB.OPS.MCO.ORDONNANCEUR.TICK', {
        dryRun: true,
        taskIds: [mcoTache.body.taskId],
      });
      assert.equal(tickLocked.status, 200);
      assert.equal(tickLocked.body.skippedLockedCount, 1, 'Le verrou PG doit empêcher le chevauchement');
      assert.equal(tickLocked.body.executedCount, 0);

      await lockHolder.query('SELECT pg_advisory_unlock(hashtext($1))', [lockKey]);
    } finally {
      await lockHolder.end();
    }

    // Une fois le verrou PG libéré, le tick exécute la tâche (et si `forceOutcome: 'fail'`, notifie via ops-savoir !).
    const tickFail = await call('CHUB.OPS.MCO.ORDONNANCEUR.TICK', {
      dryRun: true,
      dryRunNotifications: true,
      forceOutcome: 'fail',
      taskIds: [mcoTache.body.taskId],
    });
    assert.equal(tickFail.status, 200);
    assert.equal(tickFail.body.executedCount, 1);
    assert.equal(tickFail.body.failedCount, 1);
    assert.ok(tickFail.body.items[0].notified >= 1, 'Un échec MCO doit notifier les canaux actifs');
    assert.equal(tickFail.body.items[0].modeVerrou, 'pg_advisory_lock');

    // -----------------------------------------------------------------------
    // 13. FP-09.A03 : Contrôle d'accès RBAC 5 rôles (`observateur`, `agent_ia`, `exploitant_mco`, `chef_projet`)
    // -----------------------------------------------------------------------
    const matrice = await call('CHUB.OPS.RBAC.MATRICE.LIRE');
    assert.equal(matrice.status, 200);
    assert.equal(matrice.body.roles.length, 5);

    // Créer un 2e profil qui se verra attribuer successivement `observateur`, `agent_ia`, `exploitant_mco`, `chef_projet`.
    const u2Res = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Acteur RBAC', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    const user2 = u2Res.body.user?.id ?? u2Res.body.userId ?? u2Res.body.id;
    const call2 = (demande, entree = {}) => client.demande(demande, { entree, userId: user2 });
    const init2 = await call2('CHUB.PRG.EXPLOITATION.INITIALISER', { requestKey: rk() });
    const prog2Id = init2.body.programId;
    const dec2 = (await call2('CHUB.PRG.DECISIONS.LISTER', { programId: prog2Id })).body.items[0];
    const mco2 = (await call2('CHUB.PRG.MCO.TACHES.LISTER')).body.items[0];
    const liv2 = (await call2('CHUB.PRG.LIVRABLES.LISTER', { programId: prog2Id })).body.items[0];

    // 13a. Rôle `agent_ia` : peut émettre RJSF-OPS-EVENT + brouillon KB + preuve terrain,
    // MAIS bloqué (403) sur arbitrage ADR, clôture programme, exécution MCO réelle et gestion RBAC !
    const setIa = await call2('CHUB.OPS.RBAC.ATTRIBUTIONS.DEFINIR', {
      requestKey: rk(),
      subjectId: user2,
      subjectType: 'agent_ia',
      roleCode: 'agent_ia',
    });
    assert.equal(setIa.status, 201);

    const iaOpsOk = await call2('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'agent-coder',
      famille: 'pilotage',
      categorie: 'preuve_terrain',
      severite: 'INFO',
      deliverableId: liv2.id,
      titre: 'Preuve IA autorisée sous RBAC',
      acteur: { type: 'agent_ia', nom: 'coder' },
    });
    assert.equal(iaOpsOk.status, 201);

    const iaArbRefuse = await call2('CHUB.PRG.DECISIONS.ARBITRER', {
      id: dec2.id,
      expectedRevision: dec2.revision,
      decisionStatus: 'valide',
      rationale: 'IA ne peut pas arbitrer',
    });
    assert.equal(iaArbRefuse.status, 403);

    const iaMcoRefuse = await call2('CHUB.OPS.MCO.ORDONNANCEUR.TICK', { dryRun: true, taskIds: [mco2.id] });
    assert.equal(iaMcoRefuse.status, 403);

    const iaRbacRefuse = await call2('CHUB.OPS.RBAC.ATTRIBUTIONS.DEFINIR', {
      requestKey: rk(),
      subjectId: user2,
      roleCode: 'admin_programme',
    });
    assert.equal(iaRbacRefuse.status, 403, 'Un agent_ia ne peut pas s’auto-élever admin_programme');

    // 13b. Rôle `observateur` & séparation `chef_projet` ↔ `exploitant_mco` (dans `within` Moteur #2).
    await expSocle.store.within(user2, () => {
      const obsCtx = { userId: user2, opsRole: 'observateur' };
      assert.ok(expSocle.modules['ops-gouvernance'].listerProjets(obsCtx, { programId: prog2Id }).items.length >= 1);
      assert.throws(
        () => expSocle.modules['ops-gouvernance'].creerProgramme(obsCtx, { requestKey: rk(), code: 'NOPE', title: 'Refus' }),
        (e) => e.code === 'FORBIDDEN' && e.details?.role === 'observateur',
      );
      assert.throws(
        () => expSocle.modules['ops-mco'].piloterOrdonnanceur(obsCtx, { action: 'demarrer' }),
        (e) => e.code === 'FORBIDDEN' && e.details?.role === 'observateur',
      );

      // 13c. `chef_projet` vs `exploitant_mco` : séparation stricte gouvernance ↔ MCO.
      const chefCtx = { userId: user2, opsRole: 'chef_projet' };
      const mcoCtx = { userId: user2, opsRole: 'exploitant_mco' };
      assert.throws(
        () => expSocle.modules['ops-mco'].piloterOrdonnanceur(chefCtx, { action: 'demarrer' }),
        (e) => e.code === 'FORBIDDEN' && e.details?.role === 'chef_projet',
      );
      assert.throws(
        () => expSocle.modules['ops-gouvernance'].arbitrerDecision(mcoCtx, dec2.id, { expectedRevision: dec2.revision, decisionStatus: 'valide' }),
        (e) => e.code === 'FORBIDDEN' && e.details?.role === 'exploitant_mco',
      );
    }, { screens: '/api/ops/gouvernance' });

    // -----------------------------------------------------------------------
    // 14. Intégrité finale PostgreSQL 17 du Moteur #2 = 0 anomalie
    // -----------------------------------------------------------------------
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.anomalies, 0);
      assert.equal(verif.garantiesNonValidees, 0);
      assert.equal(verif.liensCasses, 0);
      assert.equal(verif.financementBranche, false);
      assert.equal(verif.financementDetache, true);
    } finally {
      await c.end();
    }
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    webhookServer.closeIdleConnections?.();
    webhookServer.closeAllConnections?.();
    await new Promise((r) => webhookServer.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
    if (existsSync(dirDocs)) rmSync(dirDocs, { recursive: true, force: true });
    if (existsSync(dirAtt)) rmSync(dirAtt, { recursive: true, force: true });
    if (existsSync(dirSpool)) rmSync(dirSpool, { recursive: true, force: true });
  }
});
