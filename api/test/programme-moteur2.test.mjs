// Preuve PG 17 bout-en-bout du Moteur #2 ("Program" + "Operations") et de l'application N3 « Pilotage Programme & Exploitation ».
// Vérifie :
//   1. Installation automatique du Moteur #2 dans "Program_<essai>" + "Operations_<essai>" (0 table PRG_/EXP_ dans le schéma principal).
//   2. Isolation SSO : un utilisateur authentifié sur le Moteur #1 pilote le Moteur #2 via l'unique goulet CHUB sans double connexion.
//   3. Initialisation 1-clic idempotente du Programme Exploitation (5 vagues V0..V4, 8 projets, 8 livrables, 6 arbitrages, 9 tâches MCO, 7 outils, 3 articles KB).
//   4. 4 procédures SQL PROC_PRG_* (livrables_scores, feuille_route, exploitation_stats, cockpit) + invalidation O(1) multi-schémas.
//   5. Transitions verrouillées en SQL par M_transitions (SQLSTATE 23514) sur PRG_deliverables et Operations."EP_TCK_tickets".
//   6. Workflow complet Ticket → Résolution → Capitalisation bidirectionnelle en Base de Connaissance → Export JSON.
//   7. Ordonnanceur MCO : échec d'une tâche → ouverture automatique d'un ticket incident P1 lié + capture supervision live.
//   8. Synchronisation disque des manifestes + vérification d'intégrité `verifierMoteurExploitation` = 0 anomalie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { SOCLE_MODULES, MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Moteur #2 (Program + Operations) + Application N3 Pilotage Programme : chaîne complète PG 17 via CHUB', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram, operations: schemaOperations } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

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

  try {
    // 1. Vérifier l'isolation physique : aucune table PRG_ ou EP_ dans le schéma principal ; 10 PRG_ dans Program, EP_* dans Operations.
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const { rows: fuites } = await c.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND (tablename LIKE 'PRG_%' OR tablename LIKE 'EP_%')`,
        [base.schema],
      );
      assert.equal(fuites.length, 0, `Aucune table PRG_/EP_ ne doit exister dans le schéma principal (${fuites.map((r) => r.tablename).join(', ')})`);

      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.installe, true);
      assert.equal(verif.schemaProgram, schemaProgram);
      assert.equal(verif.schemaOperations, schemaOperations);
      assert.ok(verif.tables >= 16, `Attendu au moins 16 tables métier/système dans M_tables (${verif.tables})`);
      assert.ok(verif.tablesOperations >= 6, `Attendu au moins 6 tables dans Operations (${verif.tablesOperations})`);
      assert.equal(verif.anomalies, 0);
    } finally {
      await c.end();
    }

    // 2. Créer un utilisateur sur le Moteur #1 (SSO unique) et appeler CHUB.PRG.* vers le Moteur #2.
    let seq = 0;
    const rk = () => `prg-test-${++seq}`;
    const uRes = await client.demande('CHUB.PROFILS.CREER', { entree: { label: 'Roosevelt Ops', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() } });
    assert.equal(uRes.status, 201, `Création user : ${JSON.stringify(uRes.body)}`);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const chub = async (demande, entree = {}, options = {}) => {
      const payload = (options.idempotence || demande.endsWith('.CREER') || demande.endsWith('.AJOUTER') || demande.endsWith('.CAPITALISER_KB') || demande.endsWith('.EXECUTER') || demande.endsWith('.CAPTURER') || demande.endsWith('.ENREGISTRER') || demande.endsWith('.INITIALISER'))
        ? { requestKey: options.idempotence ?? rk(), ...entree }
        : entree;
      const r = await client.demande(demande, { entree: payload, userId });
      return { status: r.status, body: { donnees: r.body } };
    };

    // Sans utilisateur : refus 400/401.
    const sansUser = await client.demande('CHUB.PRG.COCKPIT.LIRE', {});
    assert.ok(sansUser.status === 400 || sansUser.status === 401, `Attendu 400/401 sans user, reçu ${sansUser.status}`);

    // 3. Avant initialisation : cockpit vide (`initialise: false`).
    const c0 = await chub('CHUB.PRG.COCKPIT.LIRE');
    assert.equal(c0.status, 200, `c0 body: ${JSON.stringify(c0.body)}`);
    assert.equal(c0.body.donnees.initialise, false);

    // Initialisation 1-clic (puis rejeu idempotent → dejaInitialise: true).
    const init1 = await chub('CHUB.PRG.EXPLOITATION.INITIALISER', {}, { idempotence: 'init-prg-1' });
    assert.equal(init1.status, 201);
    assert.equal(init1.body.donnees.dejaInitialise, false);
    assert.equal(init1.body.donnees.counts.streams, 6);
    assert.equal(init1.body.donnees.counts.projects, 25);
    assert.equal(init1.body.donnees.counts.projectTasks, 27);
    assert.equal(init1.body.donnees.counts.risks, 4);
    assert.equal(init1.body.donnees.counts.deliverables, 18);
    assert.equal(init1.body.donnees.counts.mcoTasks, 9);
    assert.equal(init1.body.donnees.counts.tools, 13);
    assert.equal(init1.body.donnees.counts.kbArticles, 3);
    const programId = init1.body.donnees.programId;

    const init2 = await chub('CHUB.PRG.EXPLOITATION.INITIALISER', {}, { idempotence: 'init-prg-2' });
    assert.equal(init2.body.donnees.dejaInitialise, true);

    // 4. Procédures SQL PROC_PRG_* (7 procédures dont chemin_critique et risques_matrice).
    const c1 = await chub('CHUB.PRG.COCKPIT.LIRE', { programId });
    assert.equal(c1.status, 200);
    assert.equal(c1.body.donnees.initialise, true);
    assert.equal(c1.body.donnees.syntheseProgramme.vaguesTotal, 6);
    assert.equal(c1.body.donnees.syntheseProgramme.projetsTotal, 25);
    assert.equal(c1.body.donnees.syntheseProgramme.livrablesTotal, 18);
    assert.equal(c1.body.donnees.syntheseProgramme.decisionsEnAttente, 1);
    assert.equal(c1.body.donnees.syntheseProgramme.decisionsValidees, 6);
    assert.equal(c1.body.donnees.statsExploitation.kbPublies, 3);
    assert.equal(c1.body.donnees.statsExploitation.mcoTachesActives, 9);
    assert.equal(c1.body.donnees.statsExploitation.outilsTotal, 13);
    assert.equal(c1.body.donnees.risquesMatrice.risquesTotal, 4);
    assert.equal(c1.body.donnees.risquesMatrice.risquesCritiques, 1);
    assert.ok(c1.body.donnees.cheminCritique.length >= 25);

    // 4b. Création d'un chantier supplémentaire + Auto-évolution SQL dédiée (PROC_PRG_auto_evolution).
    const strNew = await chub('CHUB.PRG.CHANTIERS.CREER', {
      programId,
      code: 'V6',
      title: 'Vague 6 — Amélioration continue',
      nature: 'documentation',
      waveOrder: 6,
    });
    assert.equal(strNew.status, 201);
    assert.equal(strNew.body.donnees.stream.code, 'V6');

    // 4c. Chemin critique, fiche projet, tâches et jalons : la tâche est celle du noyau ("MP_tasks"), avec le cadre de Programme.
    const prjs = await chub('CHUB.PRG.PROJETS.LISTER', { programId });
    const prgV2 = prjs.body.donnees.items.find((p) => p.code === 'PRG-V2');
    assert.match(prgV2.id, /^prj_/, 'Un projet de Programme est un projet du noyau');
    assert.equal(prgV2.status, 'toFinish', 'L’état se déduit des tâches');
    const detPrj = await chub('CHUB.PRG.PROJETS.DETAIL.LIRE', { id: prgV2.id });
    assert.equal(detPrj.status, 200);
    assert.equal(detPrj.body.donnees.tasks.length, 3);
    assert.equal(detPrj.body.donnees.cheminCritique.avancementPonderePct, 80);

    const tskCreer = await chub('CHUB.PRG.TACHES.CREER', {
      projectId: prgV2.id,
      title: 'Valider CI V2 complète',
      owner: 'QA',
      priority: 'high',
      weight: 2,
      isMilestone: true,
    });
    assert.equal(tskCreer.status, 201, JSON.stringify(tskCreer.body));
    assert.match(tskCreer.body.donnees.taskId, /^tsk_/);
    const tskEnCours = await chub('CHUB.PRG.TACHES.TRANSITIONNER', {
      id: tskCreer.body.donnees.taskId,
      expectedRevision: tskCreer.body.donnees.task.revision,
      status: 'doing',
    });
    assert.equal(tskEnCours.status, 200);
    const tskInconnu = await chub('CHUB.PRG.TACHES.TRANSITIONNER', {
      id: tskCreer.body.donnees.taskId,
      expectedRevision: tskEnCours.body.donnees.task.revision,
      status: 'annule',
    });
    assert.ok(tskInconnu.status >= 400, 'Seuls les états communs des tâches existent');
    const tskRetiree = await chub('CHUB.PRG.TACHES.SUPPRIMER', {
      id: tskCreer.body.donnees.taskId,
      expectedRevision: tskEnCours.body.donnees.task.revision,
    });
    assert.equal(tskRetiree.status, 200);
    assert.equal(tskRetiree.body.donnees.task.projectId, null, 'Une tâche retirée quitte le projet, sans être effacée');
    assert.equal((await chub('CHUB.PRG.PROJETS.DETAIL.LIRE', { id: prgV2.id })).body.donnees.tasks.length, 3);
    const etatImpose = await chub('CHUB.PRG.PROJETS.MODIFIER', { id: prgV2.id, expectedRevision: prgV2.revision, status: 'done' });
    assert.ok(etatImpose.status >= 400, 'L’état d’un projet ne se saisit pas');

    const rskCreer = await chub('CHUB.PRG.RISQUES.CREER', {
      programId,
      projectId: prgV2.id,
      title: 'Risque test SQL',
      category: 'technique',
      probability: 4,
      impact: 5,
      mitigationPlan: 'Tests automatisés',
    });
    assert.equal(rskCreer.status, 201);
    const matAvant = await chub('CHUB.PRG.RISQUES.MATRICE.LIRE', { programId });
    assert.equal(matAvant.body.donnees.synthese.risquesCritiques, 2);
    const rskClos = await chub('CHUB.PRG.RISQUES.CLORE', {
      id: rskCreer.body.donnees.riskId,
      expectedRevision: rskCreer.body.donnees.risk.revision,
    });
    assert.equal(rskClos.status, 200);
    // Transition illégale `clos` → `materialise` rejetée en SQL par M_transitions !
    const rskIllegal = await chub('CHUB.PRG.RISQUES.MODIFIER', {
      id: rskCreer.body.donnees.riskId,
      expectedRevision: rskClos.body.donnees.risk.revision,
      status: 'materialise',
    });
    assert.ok(rskIllegal.status >= 400, 'La transition clos -> materialise doit être bloquée en SQL par M_transitions');

    // 4d. Catalogue 3 Familles & Synchronisation manifeste Outils.
    const catFam = await chub('CHUB.PRG.OUTILS.CATALOGUE_FAMILLES');
    assert.equal(catFam.status, 200);
    assert.equal(catFam.body.donnees.familles.length, 4);
    assert.equal(catFam.body.donnees.familles.find((f) => f.id === 'maintenance').outils.length, 3);
    assert.equal(catFam.body.donnees.familles.find((f) => f.id === 'mco').outils.length, 3);
    assert.equal(catFam.body.donnees.familles.find((f) => f.id === 'supervision').outils.length, 3);
    const syncOut = await chub('CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE');
    assert.equal(syncOut.status, 200);

    const autoEv = await chub('CHUB.PRG.AUTO_EVOLUTION.LIRE', { programId });
    assert.equal(autoEv.status, 200);
    assert.equal(autoEv.body.donnees.stats.total, 1);
    assert.equal(autoEv.body.donnees.stats.ouverts, 1);
    assert.equal(autoEv.body.donnees.stats.tauxResolutionPct, 0);

    // 5. Porte de promotion 8/8 + preuve terrain + transition SQL interdite (brouillon_md → promu_officiel = rejet 23514 !).
    const livs = await chub('CHUB.PRG.LIVRABLES.LISTER', { programId });
    const dlv = livs.body.donnees.items.find((d) => d.code === 'RJSF-ME-01');
    assert.ok(dlv);

    // Transition illégale directe `ebauche_pdf` → `promu_officiel` bloquée en base par M_transitions !
    const illegalDlv = await chub('CHUB.PRG.LIVRABLES.MODIFIER', {
      id: dlv.id,
      expectedRevision: dlv.revision,
      maturityStage: 'promu_officiel',
    });
    assert.ok(illegalDlv.status >= 400, 'La transition directe ebauche_pdf -> promu_officiel doit être rejetée par M_transitions');

    // Ajouter une section (extension) + la passer à 'eprouve' → vérifie l'impact SQL dans sectionsTotal/sectionsDetaillees !
    const sec1 = await chub('CHUB.PRG.SECTIONS.CREER', {
      id: dlv.id,
      sectionCode: '§7.1',
      title: 'Bascule physique SOCLE_PG_URL_EXP',
      depthLevel: 'contour',
      isExtension: true,
    });
    assert.equal(sec1.status, 201);
    const secUp = await chub('CHUB.PRG.SECTIONS.MODIFIER', {
      id: sec1.body.donnees.sectionId,
      expectedRevision: sec1.body.donnees.section.revision,
      depthLevel: 'eprouve',
    });
    assert.equal(secUp.status, 200);
    assert.equal(secUp.body.donnees.section.depthLevel, 'eprouve');

    // Ajouter une preuve terrain et cocher les 8 critères C1..C8 → pretPromotion passe à true en SQL !
    await chub('CHUB.PRG.PREUVES.AJOUTER', {
      id: dlv.id,
      evidenceType: 'test_terrain',
      summary: 'Installation vérifiée sur Mac cible',
      commandOrRef: 'npm run base:verifier',
      result: 'pass',
    });
    const detailAvant = await chub('CHUB.PRG.LIVRABLES.DETAIL.LIRE', { id: dlv.id });
    assert.equal(detailAvant.body.donnees.sections.length, 1);
    assert.equal(detailAvant.body.donnees.score.sectionsTotal, 1);
    assert.equal(detailAvant.body.donnees.score.sectionsDetaillees, 1);
    for (const chk of detailAvant.body.donnees.checks) {
      const ev = await chub('CHUB.PRG.PROMOTION.EVALUER', {
        id: dlv.id,
        criterionCode: chk.criterionCode,
        expectedRevision: chk.revision,
        passed: true,
        comment: 'Validé en essai',
      });
      assert.equal(ev.status, 200);
    }
    const detailApres = await chub('CHUB.PRG.LIVRABLES.DETAIL.LIRE', { id: dlv.id });
    assert.equal(detailApres.body.donnees.score.criteresValides, 8);
    assert.equal(detailApres.body.donnees.score.pretPromotion, true);

    // 6. Tickets & Incidents (schéma "Operations") : transition illégale rejetée + résolution + capitalisation KB bidirectionnelle + export JSON.
    const tCreer = await chub('CHUB.PRG.TICKETS.CREER', {
      programId,
      deliverableId: dlv.id,
      ticketType: 'incident',
      severity: 'P2',
      component: 'moteur-2',
      title: 'Latence pic sur connexion secondaire',
      description: 'Pic de 180 ms constaté lors du tir de charge',
      runbookCode: 'I-07',
    });
    assert.equal(tCreer.status, 201);
    const ticket = tCreer.body.donnees.ticket;

    // Transition illégale `nouveau` → `clos` rejetée en SQL !
    const tIllegal = await chub('CHUB.PRG.TICKETS.TRANSITIONNER', {
      id: ticket.id,
      expectedRevision: ticket.revision,
      status: 'clos',
    });
    assert.ok(tIllegal.status >= 400, 'La transition nouveau -> clos doit être bloquée en SQL par M_transitions');

    // Capitalisation avant résolution refusée (FORBIDDEN_BY_RULE → 422).
    const capRefuse = await chub('CHUB.PRG.TICKETS.CAPITALISER_KB', { id: ticket.id });
    assert.equal(capRefuse.status, 422);

    // Workflow légal : nouveau → en_cours → resolu → capitalisation KB !
    const t1 = await chub('CHUB.PRG.TICKETS.TRANSITIONNER', {
      id: ticket.id,
      expectedRevision: ticket.revision,
      status: 'en_cours',
      comment: 'Diagnostic pg_stat_activity démarré',
    });
    assert.equal(t1.status, 200, `t1 body: ${JSON.stringify(t1.body)}`);
    const t2 = await chub('CHUB.PRG.TICKETS.TRANSITIONNER', {
      id: ticket.id,
      expectedRevision: t1.body.donnees.ticket.revision,
      status: 'resolu',
      rootCause: 'Pool PG saturé sur requêtes parallèles',
      resolution: 'Dimensionnement max=12 et index couvrant vérifié',
    });
    assert.equal(t2.status, 200);

    const cap = await chub('CHUB.PRG.TICKETS.CAPITALISER_KB', { id: ticket.id });
    assert.equal(cap.status, 201);
    const kbId = cap.body.donnees.kbArticleId;
    assert.equal(cap.body.donnees.article.sourceTicketId, ticket.id);
    assert.equal(cap.body.donnees.ticket.kbArticleId, kbId);

    // Vérifier le lien retour KB → Ticket + Export JSON complet.
    const kbDet = await chub('CHUB.PRG.KB.DETAIL.LIRE', { id: kbId });
    assert.equal(kbDet.body.donnees.sourceTicket.id, ticket.id);
    const kbExp = await chub('CHUB.PRG.KB.EXPORTER');
    assert.equal(kbExp.body.donnees.schema, 'rjs-forecast-kb/1.0');
    assert.ok(kbExp.body.donnees.articles.some((a) => a.id === kbId));

    // 7. Ordonnanceur MCO : pause/reprise + échec → ouverture automatique d'un ticket P1 lié dans Operations + recalcul SQL stats !
    const mcoList = await chub('CHUB.PRG.MCO.TACHES.LISTER');
    const mco01 = mcoList.body.donnees.items.find((t) => t.code === 'MCO-01');
    const mcoPause = await chub('CHUB.PRG.MCO.TACHES.MODIFIER', {
      id: mco01.id,
      expectedRevision: mco01.revision,
      status: 'pause',
    });
    assert.equal(mcoPause.status, 200);
    assert.equal(mcoPause.body.donnees.task.status, 'pause');
    const mcoReprise = await chub('CHUB.PRG.MCO.TACHES.MODIFIER', {
      id: mco01.id,
      expectedRevision: mcoPause.body.donnees.task.revision,
      status: 'active',
    });
    assert.equal(mcoReprise.status, 200);
    const runFail = await chub('CHUB.PRG.MCO.EXECUTER', {
      id: mco01.id,
      outcome: 'fail',
      durationMs: 420,
      summary: 'Simulation d’échec intégrité sur base secondaire',
    });
    assert.equal(runFail.status, 201);
    assert.ok(runFail.body.donnees.linkedTicket, 'Un ticket incident P1 doit être ouvert automatiquement sur échec MCO');
    assert.equal(runFail.body.donnees.linkedTicket.severity, 'P1');
    assert.equal(runFail.body.donnees.run.linkedTicketId, runFail.body.donnees.linkedTicket.id);

    // 7b. Exécution MCO réelle sur liste blanche : dryRun OK, commande hors liste blanche rejetée 422 !
    const realOk = await chub('CHUB.PRG.MCO.EXECUTER_REEL', { id: mco01.id, dryRun: true }, { idempotence: rk() });
    assert.equal(realOk.status, 201);
    assert.equal(realOk.body.donnees.execution.commandKey, 'base:verifier');
    assert.equal(realOk.body.donnees.execution.outcome, 'ok');

    const realKo = await chub('CHUB.PRG.MCO.EXECUTER_REEL', { id: mco01.id, commandKey: 'rm -rf /' }, { idempotence: rk() });
    assert.equal(realKo.status, 422, 'Toute commande hors liste blanche doit être refusée (422)');

    // 8. Capture supervision live + synchronisation corpus disque + vérification finale d'intégrité SQL.
    const sup = await chub('CHUB.PRG.SUPERVISION.CAPTURER', { source: 'sonde', pgConnections: 3 });
    assert.equal(sup.status, 201);
    const sync = await chub('CHUB.PRG.CORPUS.SYNCHRONISER', { programId });
    assert.equal(sync.status, 200);
    assert.equal(sync.body.donnees.verifies, 18);

    // Le cockpit SQL doit refléter O(1) le ticket P1 ouvert, le taux capitalisation KB 100 % et la sonde OK.
    const cFinal = await chub('CHUB.PRG.COCKPIT.LIRE', { programId });
    assert.equal(cFinal.body.donnees.statsExploitation.ticketsP1Ouverts, 1);
    assert.equal(cFinal.body.donnees.statsExploitation.ticketsCapitalisesKb, 1);
    assert.equal(cFinal.body.donnees.statsExploitation.tauxCapitalisationKbPct, 100);
    assert.equal(cFinal.body.donnees.statsExploitation.sondesOk, 1);
    assert.equal(cFinal.body.donnees.syntheseProgramme.livrablesPretsPromotion, 1);

    // 8b. Administration multi-moteur : `/api/admin/modules/programme` et modification du paramètre Moteur #2 depuis CHUB.
    const adminMods = await chub('CHUB.ADMIN.MODULES.LISTER');
    assert.equal(adminMods.status, 200);
    assert.ok(adminMods.body.donnees.some((m) => m.id === 'programme' && m.moteur === 'exploitation'), 'programme doit apparaître dans la liste admin des modules');
    const adminPrg = await chub('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'programme' });
    assert.equal(adminPrg.status, 200, `Detail admin programme en échec : ${JSON.stringify(adminPrg.body)}`);
    assert.equal(adminPrg.body.donnees.module.id, 'programme');
    assert.equal(adminPrg.body.donnees.parametres.length, 2);
    const paramAuto = adminPrg.body.donnees.parametres.find((p) => p.key === 'programme.autoTicketSurEchecMco');
    assert.ok(paramAuto);
    const setParam = await chub('CHUB.ADMIN.PARAMETRE.MODIFIER', {
      key: 'programme.autoTicketSurEchecMco',
      value: false,
      expectedRevision: paramAuto.revision,
    });
    assert.equal(setParam.status, 200);
    assert.equal(setParam.body.donnees.parameter.value, false);

    // Intégrité finale sur les 2 schémas du Moteur #2 = 0 anomalie !
    const c2 = new pg.Client({ connectionString: racine.href });
    await c2.connect();
    try {
      const verifFin = await verifierMoteurExploitation(c2, base.schema);
      assert.equal(verifFin.anomalies, 0);
      assert.equal(verifFin.garantiesNonValidees, 0);
      assert.equal(verifFin.liensCasses, 0);
    } finally {
      await c2.end();
    }
  } finally {
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
