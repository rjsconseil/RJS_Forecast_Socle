// Preuve bout-en-bout PostgreSQL 17 du Middleware N2 Pivot 360° `ops-etats-outils` :
//   1. Contrat canonique auto-documenté `RJSF-TOOL-EXCHANGE-1.0` & validation stricte par famille ;
//   2. Mode Conception / Simulateur 5 familles (11 outils + capacités) + protection absolue des données réelles
//      + bascule transparente `simule` → `reel` quand un futur module N2 prend le relais ;
//   3. Volet descendant `DIRECTIVES.LIRE` (ce que le Programme attend de chaque futur N2) ;
//   4. Cycle de vie verrouillé en base par trigger SQL (`M_transitions` · SQLSTATE 23514) ;
//   5. Maillage bidirectionnel 360° avec les 4 autres middlewares N2 (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`),
//      matrice croisée SQL (`FUNC_EP_OUT_matrice_croisee_n2`), Cmd+K, Portail et RBAC 5 rôles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { POOL_N2_IDS, POOL_N2_VERSION } from '../../shared/produit/pool-n2-exploitation.mjs';
import { CONTRAT_ECHANGE_OUTILS_VERSION } from '../../shared/produit/contrat-echange-outils.mjs';

test('Pivot N2 360° `ops-etats-outils` : contrat 5 familles, simulation, bascule simulé→réel, M_transitions & maillage multi-N2 sur PG 17', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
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

  let seq = 0;
  const rk = (prefix = 'piv360') => `${prefix}-${++seq}-${Date.now().toString(36)}`;

  try {
    // 0. Introspection Pool N2 #1 : 5 middlewares (dont `ops-etats-outils` transverse) et version 1.1.0
    assert.equal(POOL_N2_VERSION, '1.1.0');
    assert.ok(POOL_N2_IDS.includes('ops-etats-outils'));

    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Pilote Pivot 360', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk('usr') },
    });
    assert.equal(uRes.status, 201, JSON.stringify(uRes.body));
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const call = (demande, entree = {}) => client.demande(demande, { entree, userId });

    const capRes = await call('CHUB.OPS.POOL.CAPACITES.LIRE');
    assert.equal(capRes.status, 200);
    assert.equal(capRes.body.poolActif.length, 5);
    assert.ok(capRes.body.poolActif.some((m) => m.id === 'ops-etats-outils' && m.role === 'transverse'));

    // 1. Initialisation du Programme (gouvernance + MCO + savoir + amorçage pivot)
    const initRes = await call('CHUB.PRG.EXPLOITATION.INITIALISER', { requestKey: rk('init') });
    assert.equal(initRes.status, 201);
    const { programId } = initRes.body;

    // 2. Auto-documentation du contrat canonique `RJSF-TOOL-EXCHANGE-1.0`
    const contratGlobal = await call('CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE');
    assert.equal(contratGlobal.status, 200);
    assert.equal(contratGlobal.body.version, CONTRAT_ECHANGE_OUTILS_VERSION);
    assert.deepEqual(
      Object.keys(contratGlobal.body.familles).sort(),
      ['maintenance', 'mco', 'metier', 'pilotage_programme', 'supervision'],
    );
    const contratMco = await call('CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE', { familyCode: 'mco' });
    assert.equal(contratMco.status, 200);
    assert.ok(contratMco.body.famille.champsMetriques.backup321Compliant);
    assert.ok(contratMco.body.famille.n2FournisseursAttendus.includes('mco-sauvegardes-rituels'));

    // 3. Validation stricte des types `familyMetrics` : une donnée incohérente est refusée immédiatement (400)
    const badMetrics = await call('CHUB.OPS.ETATS_OUTILS.COMMUNIQUER', {
      requestKey: rk('bad-metrics'),
      toolCode: 'OUT-MCO-01',
      familyCode: 'mco',
      familyMetrics: { backup321Compliant: 'oui-texte-invalide', rpoMinutes: -5 },
    });
    assert.equal(badMetrics.status, 400);

    // 4. Simulation complète des 5 familles (`montee_v2_en_cours`) + vues SQL 360° (`epOutPivot` & `epOutAvancementFamilles`)
    const sim1 = await call('CHUB.OPS.ETATS_OUTILS.SIMULER', {
      requestKey: rk('sim1'),
      scenario: 'montee_v2_en_cours',
      programId,
    });
    assert.equal(sim1.status, 201);
    assert.equal(sim1.body.totalTraites, 11);
    assert.ok(sim1.body.capacitesCreees >= 20);

    const famRes = await call('CHUB.OPS.ETATS_OUTILS.FAMILLES.LIRE');
    assert.equal(famRes.status, 200);
    assert.ok(famRes.body.global.toolsTotal >= 11);
    assert.equal(famRes.body.global.toolsReal, 0);
    assert.equal(famRes.body.global.toolsProviderConnected, 0);
    assert.ok(famRes.body.global.avgAvailabilityPct >= 99);
    assert.equal(famRes.body.familles.length, 5);

    const vue360Res = await call('CHUB.OPS.ETATS_OUTILS.VUE_360', { familyCode: 'mco' });
    assert.equal(vue360Res.status, 200);
    assert.equal(vue360Res.body.total, 3);
    const mco01Sim = vue360Res.body.items.find((i) => i.toolCode === 'OUT-MCO-01');
    assert.equal(mco01Sim.dataOrigin, 'simule');
    assert.equal(mco01Sim.n2ProviderModuleId, 'mco-sauvegardes-rituels');
    assert.equal(mco01Sim.n2ProviderConnected, false);
    assert.equal(mco01Sim.contractCompletenessPct, 100);
    assert.ok(mco01Sim.capabilitiesTotal >= 2);

    // 5. Volet descendant lu par le futur N2 `mco-sauvegardes-rituels` avant sa mise en service réelle
    const directivesRes = await call('CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE', { toolCode: 'OUT-MCO-01' });
    assert.equal(directivesRes.status, 200);
    assert.equal(directivesRes.body.toolCode, 'OUT-MCO-01');
    assert.equal(directivesRes.body.dataOrigin, 'simule');
    assert.ok(Array.isArray(directivesRes.body.directives.requestedActions));
    assert.ok(directivesRes.body.capacitesAttendues.length >= 1);
    assert.ok(directivesRes.body.contratMetriquesFamille.champsAttendus.backup321Compliant);

    // 6. Bascule transparente `simule` → `reel` quand le vrai N2 `mco-sauvegardes-rituels` alimente la zone d'échange
    const basculeRes = await call('CHUB.OPS.ETATS_OUTILS.COMMUNIQUER', {
      requestKey: rk('real-mco01'),
      toolCode: 'OUT-MCO-01',
      familyCode: 'mco',
      n2ProviderModuleId: 'mco-sauvegardes-rituels',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Alimentation réelle par N2 mco-sauvegardes-rituels (3-2-1 prouvée).',
      reportedVersion: '1.0.0',
      reportedProgressPct: 95,
      availabilityPct: 99.98,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 97.5,
      latencyP95Ms: 39,
      familyMetrics: {
        backup321Compliant: true,
        lastBackupAgeHours: 2.5,
        lastRestoreTestOk: true,
        rpoMinutes: 10,
        rtoMinutes: 8,
        ritualsOverdueCount: 0,
        secretsExpiringSoonCount: 0,
        runbooksTestedCount: 10,
        runbooksTotalCount: 12,
        gameDaysCompletedCount: 2,
        mttaMinutes: 7,
        mttrMinutes: 22,
        lastNightStatus: 'ok',
      },
    });
    assert.equal(basculeRes.status, 201);
    assert.equal(basculeRes.body.basculeVersReel, true);
    assert.equal(basculeRes.body.toolState.dataOrigin, 'reel');
    assert.equal(basculeRes.body.toolState.n2ProviderConnected, true);
    assert.equal(basculeRes.body.contractCompletenessPct, 100);

    // Met à jour la capacité attendue en mode réel
    const capUpd = await call('CHUB.OPS.ETATS_OUTILS.CAPACITES.ENREGISTRER', {
      requestKey: rk('cap-real'),
      toolCode: 'OUT-MCO-01',
      capabilityCode: 'MCO01-CAP-02',
      actorSide: 'outil',
      status: 'operationnel',
      progressPct: 100,
      dataOrigin: 'reel',
      verifiedByEvidence: true,
    });
    assert.equal(capUpd.status, 201);
    assert.equal(capUpd.body.capability.dataOrigin, 'reel');
    assert.equal(capUpd.body.capability.status, 'operationnel');

    // Rejouer une simulation ne doit JAMAIS écraser `OUT-MCO-01` désormais en `dataOrigin = 'reel'` !
    const sim2 = await call('CHUB.OPS.ETATS_OUTILS.SIMULER', {
      requestKey: rk('sim2'),
      scenario: 'tension_exploitation',
      programId,
    });
    assert.equal(sim2.status, 201);
    assert.ok(sim2.body.ignoresReels.includes('OUT-MCO-01'));
    const famApresBascule = await call('CHUB.OPS.ETATS_OUTILS.FAMILLES.LIRE');
    assert.equal(famApresBascule.body.global.toolsReal, 1);
    assert.equal(famApresBascule.body.global.toolsProviderConnected, 1);

    // 7. Cycle de vie verrouillé en base par trigger SQL (`M_transitions` · SQLSTATE 23514)
    const pilotNew = await call('CHUB.OPS.ETATS_OUTILS.PILOTER', {
      requestKey: rk('pilot-new'),
      toolCode: 'OUT-SUP-04',
      toolTitle: 'Corrélation Traces Distribuées Loki/OpenTelemetry',
      familyCode: 'supervision',
      programId,
      lifecyclePhase: 'non_demarre',
      progressPct: 0,
      targetVersion: '1.0.0',
      targetMaturity: 'L3_operationnel',
    });
    assert.equal(pilotNew.status, 201);

    // Saut illégal non_demarre -> operationnel : refusé par trigger SQL M_transitions (23514)
    const badJump = await call('CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER', {
      idOuCode: pilotNew.body.toolStateId,
      expectedRevision: pilotNew.body.toolState.revision,
      lifecyclePhase: 'operationnel',
    });
    assert.notEqual(badJump.status, 200);
    assert.notEqual(badJump.status, 201);

    // Transitions légales non_demarre -> conception -> developpement
    const tr1 = await call('CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER', {
      idOuCode: pilotNew.body.toolStateId,
      expectedRevision: pilotNew.body.toolState.revision,
      lifecyclePhase: 'conception',
      progressPct: 20,
    });
    assert.equal(tr1.status, 200);
    assert.equal(tr1.body.toolState.lifecyclePhase, 'conception');
    const tr2 = await call('CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER', {
      idOuCode: pilotNew.body.toolStateId,
      expectedRevision: tr1.body.toolState.revision,
      lifecyclePhase: 'developpement',
      progressPct: 45,
    });
    assert.equal(tr2.status, 200);
    assert.equal(tr2.body.toolState.lifecyclePhase, 'developpement');

    // 8. Maillage bidirectionnel 360° avec les 4 autres middlewares N2 (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`)
    // 8a. Pivot -> 4 N2 : remontée d'un blocage réel sur `OUT-MNT-01`
    const bloc1 = await call('CHUB.OPS.ETATS_OUTILS.BLOCAGES.DECLARER', {
      toolCode: 'OUT-MNT-01',
      requestKey: rk('blk1'),
      motif: 'Échec déploiement Ansible sur nœud préprod Debian 12',
    });
    assert.equal(bloc1.status, 201);
    const domainsReacted = bloc1.body.propagation.reactions.map((r) => r.domain);
    assert.ok(domainsReacted.includes('ops-savoir'), 'ops-savoir doit réagir');
    assert.ok(domainsReacted.includes('ops-gouvernance'), 'ops-gouvernance doit réagir');
    assert.ok(domainsReacted.includes('ops-tickets'), 'ops-tickets doit réagir');
    assert.ok(domainsReacted.includes('ops-mco'), 'ops-mco doit réagir');

    const gouvReaction = bloc1.body.propagation.reactions.find((r) => r.domain === 'ops-gouvernance');
    assert.equal(gouvReaction.action, 'gap_created');
    const ticketReaction = bloc1.body.propagation.reactions.find((r) => r.domain === 'ops-tickets');
    assert.equal(ticketReaction.action, 'ticket_created');

    // Vérifier la déduplication sur un second signal identique
    const bloc2 = await call('CHUB.OPS.ETATS_OUTILS.BLOCAGES.DECLARER', {
      toolCode: 'OUT-MNT-01',
      requestKey: rk('blk2'),
      motif: 'Échec déploiement Ansible sur nœud préprod Debian 12',
    });
    assert.equal(bloc2.status, 201, `bloc2 attendu 201, reçu ${bloc2.status} : ${JSON.stringify(bloc2.body)}`);
    assert.equal(bloc2.body.propagation.reactions.find((r) => r.domain === 'ops-tickets').action, 'ticket_deduplicated');
    assert.equal(bloc2.body.propagation.reactions.find((r) => r.domain === 'ops-gouvernance').action, 'gap_already_open');

    // 8b. `ops-tickets` detailTicket enrichi par le pivot (`toolState`)
    const detTicket = await call('CHUB.OPS.TICKETS.DETAIL.LIRE', { id: ticketReaction.ticketId });
    assert.equal(detTicket.status, 200);
    assert.equal(detTicket.body.toolState?.toolCode, 'OUT-MNT-01');
    assert.equal(detTicket.body.toolState?.operationalStatus, 'bloque');

    // 8c. `ops-mco` -> Pivot : création + exécution d'une tâche MCO sur `OUT-MNT-01`
    const mcoTask = await call('CHUB.OPS.MCO.TACHES.CREER', {
      requestKey: rk('mco-t'),
      programId,
      sourceToolCode: 'OUT-MNT-01',
      code: 'MCO-MNT-01',
      title: 'Contrôle intégrité inventaire OUT-MNT-01',
      category: 'integrite',
      cadence: 'quotidien',
    });
    assert.equal(mcoTask.status, 201);
    const mcoExec = await call('CHUB.OPS.MCO.EXECUTER', {
      id: mcoTask.body.taskId,
      requestKey: rk('mco-run'),
      outcome: 'ok',
      summary: 'Inventaire OUT-MNT-01 vérifié OK',
    });
    assert.equal(mcoExec.status, 201);
    assert.equal(mcoExec.body.pivotSync?.toolCode, 'OUT-MNT-01');

    const mcoList = await call('CHUB.OPS.MCO.TACHES.LISTER');
    assert.equal(mcoList.status, 200);
    assert.ok(mcoList.body.etatsOutils.totalOutils >= 12);

    // 8d. `ops-gouvernance` -> Pivot : preuve terrain sur `RJSF-ME-01` + export comité 360°
    const livs = await call('CHUB.OPS.GOUVERNANCE.LIVRABLES.LISTER', { programId });
    const livMe01 = livs.body.items.find((d) => d.code === 'RJSF-ME-01');
    assert.ok(livMe01);
    const evRes = await call('CHUB.OPS.GOUVERNANCE.PREUVES.AJOUTER', {
      id: livMe01.id,
      requestKey: rk('ev-me01'),
      evidenceType: 'test_terrain',
      summary: 'Test installation multi-OS validé pour OUT-MNT-01',
      result: 'pass',
    });
    assert.equal(evRes.status, 201);

    const comiteMd = await call('CHUB.OPS.GOUVERNANCE.COMITE.EXPORTER', {
      programId,
      format: 'markdown',
    });
    assert.equal(comiteMd.status, 200);
    assert.ok(comiteMd.body.donnees.avancementOutilsFamilles.totalOutils >= 12);
    assert.ok(comiteMd.body.content.includes('Avancement 360° des Outils par Famille'));

    // 8e. `ops-savoir` : recherche globale Cmd+K & santé live Portail enrichis par le pivot
    const cmdK = await call('CHUB.OPS.RECHERCHE.LIRE', { q: 'OUT-MCO-01', limite: 20 });
    assert.equal(cmdK.status, 200);
    assert.ok(cmdK.body.items.some((it) => it.entityType === 'tool_state' && it.code === 'OUT-MCO-01'));

    const santeLive = await call('CHUB.OPS.OUTILS.SANTE_LIVE.LIRE');
    assert.equal(santeLive.status, 200);
    const cardMco01 = santeLive.body.items.find((i) => i.code === 'OUT-MCO-01');
    assert.equal(cardMco01.extraMetrics?.dataOrigin, 'reel');
    assert.equal(cardMco01.extraMetrics?.contractCompletenessPct, 100);

    // 8f. Fiche détail 360° consolidée (`DETAIL_360`) : liens SQL multi-N2 sur les 4 domaines + historique complet
    const det360 = await call('CHUB.OPS.ETATS_OUTILS.DETAIL_360', { idOuCode: 'OUT-MNT-01' });
    assert.equal(det360.status, 200);
    assert.ok(det360.body.parDomaineN2.gouvernance.length >= 2, 'liens gouvernance (projet/livrable/lacune)');
    assert.ok(det360.body.parDomaineN2.tickets.length >= 1, 'liens tickets');
    assert.ok(det360.body.parDomaineN2.mco.length >= 1, 'liens mco');
    assert.ok(det360.body.parDomaineN2.savoir.length >= 1, 'liens savoir (portail)');
    assert.ok(det360.body.historique.some((h) => h.actorSide === 'n2_mco'));
    assert.ok(det360.body.historique.some((h) => h.actorSide === 'n2_gouvernance'));
    assert.ok(det360.body.historique.some((h) => h.eventType === 'blocage'));

    // 9. RBAC 5 rôles sur le pivot (via extension P6 `opsRbacVerifier` d'`ops-savoir`)
    const ctxAgentIa = { userId, actorType: 'agent_ia', identity: { email: 'ia@rjs.local', role: 'user' } };
    const ctxObs = { userId, opsRole: 'observateur', identity: { email: 'obs@rjs.local', role: 'user' } };

    const iaOk = await expSocle.modules['ops-etats-outils'].communiquerEtatOutil(ctxAgentIa, {
      requestKey: rk('ia-push'),
      toolCode: 'OUT-SUP-04',
      familyCode: 'supervision',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      reportedProgressPct: 50,
    });
    assert.equal(iaOk.toolState.dataOrigin, 'reel');
    await assert.rejects(
      () => expSocle.modules['ops-etats-outils'].piloterEtatOutil(ctxAgentIa, { toolCode: 'OUT-SUP-04', progressPct: 90 }),
      (err) => err.code === 'FORBIDDEN',
    );
    await assert.rejects(
      () => expSocle.modules['ops-etats-outils'].communiquerEtatOutil(ctxObs, { toolCode: 'OUT-SUP-04', healthStatus: 'ok' }),
      (err) => err.code === 'FORBIDDEN',
    );
  } finally {
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
