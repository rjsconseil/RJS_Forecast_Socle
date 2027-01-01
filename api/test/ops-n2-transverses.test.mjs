// Preuve PG 17 complète des 4 middlewares N2 transverses & métier de la Jambe 2
// (`ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) et de leur orchestration par `programme` (N3).
// Vérifie :
//   1. Isolation P1/P2/P6 : `ops-savoir` transverse, 3 middlewares métier indépendants (LAYER_VIOLATION entre eux),
//      `programme` N3 mince (0 nature propre, 5 services N2 appelés sous signature `sig:app:programme`).
//   2. Bus universel `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`) : acteur `agent_ia`, déduplication déterministe par
//      `cleDeduplication`, suggestions KB SQL (`ts_rank_cd`), réaction P6 `onOpsEvent` (`evolution` → `PRG_gaps`),
//      et gouvernance par paramètre `opsTickets.autoriserEmetteurIA`.
//   3. SQL PostgreSQL 17 : `FUNC_EP_SAV_recherche_globale` (Cmd+K), `FUNC_KB_rechercher` (tsvector),
//      `FUNC_PRG_projets_gantt` (chronogramme + détection SQL récursive d'un cycle A → B → A),
//      `FUNC_TCK_sla` (conformité SLA, MTTR, compteurs IA/outil/humain).
//   4. Orchestrations N3 : escalade Risque → Ticket dédupliqué, export ADR Markdown, et enveloppe projet
//      rattachée au moteur de Financement unique sur le Moteur #2 (`j2::`).
//   5. Fonctionnement strictement autonome en mode `SOCLE_MODE=jambe2-seule` (zéro Jambe 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import {
  MOTEURS_SECONDAIRES_MODULES,
  SOCLE_MODULES,
  SOCLE_MODULES_JAMBE2_AUTONOME,
} from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
  verifierMoteurExploitation,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Middlewares N2 Jambe 2 (ops-savoir, ops-gouvernance, ops-tickets, ops-mco) : P6, OPS-EVENT, SQL Gantt/SLA/Cmd+K & Financement', async () => {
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

  try {
    // 1. Vérification P6 & architecture N2/N3 sur le Moteur #2.
    const desc = Object.fromEntries(expSocle.registry.describe().map((m) => [m.id, m]));
    assert.equal(desc['ops-savoir'].level, 2);
    assert.equal(desc['ops-savoir'].role, 'transverse');
    assert.deepEqual(desc['ops-savoir'].kinds.sort(), [
      'ep_ntf_channel',
      'ep_ntf_log',
      'ep_out_tool',
      'kbArticle',
      'kbRevision',
      'kbSpace',
      'opsAttachment',
      'opsRoleAssignment',
    ]);

    for (const id of ['ops-gouvernance', 'ops-tickets', 'ops-mco']) {
      assert.equal(desc[id].level, 2);
      assert.equal(desc[id].role, 'metier');
    }
    assert.equal(desc.programme.level, 3);
    assert.deepEqual(desc.programme.kinds, [], 'programme (N3) ne porte plus aucune nature directe : 100 % délégué aux 4 N2');
    for (const svc of ['ops-savoir', 'ops-gouvernance', 'ops-tickets', 'ops-mco']) {
      assert.ok(desc.programme.servicesAppeles.includes(svc), `programme doit déclarer le service N2 ${svc}`);
    }
    assert.ok(desc.programme.servicesAppeles.includes('financement'), 'programme appelle le Financement de la Jambe 2');
    // Cloisonnement P6 : aucun N2 métier ne voit un autre N2 métier dans sa portée.
    assert.throws(() => expSocle.scopeOf('ops-gouvernance').modules['ops-tickets'], (e) => e.code === 'LAYER_VIOLATION');
    assert.throws(() => expSocle.scopeOf('ops-tickets').modules['ops-gouvernance'], (e) => e.code === 'LAYER_VIOLATION');
    assert.throws(() => expSocle.scopeOf('ops-mco').modules['ops-tickets'], (e) => e.code === 'LAYER_VIOLATION');
    assert.ok(expSocle.scopeOf('ops-tickets').modules['ops-savoir'], 'ops-tickets voit ops-savoir (transverse)');

    let seq = 0;
    const rk = () => `ops-n2-${++seq}`;
    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Architecte Jambe 2', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const call = (demande, entree = {}) => client.demande(demande, { entree, userId });

    // Initialiser le programme de référence sur les 3 N2.
    const init = await call('CHUB.PRG.EXPLOITATION.INITIALISER', { requestKey: rk() });
    assert.equal(init.status, 201);
    const programId = init.body.programId;

    // 2. Recherche globale Cmd+K & KB plein texte PostgreSQL 17 (`ops-savoir`).
    const cmdK = await call('CHUB.OPS.RECHERCHE.LIRE', { q: 'integrite', limite: '15' });
    assert.equal(cmdK.status, 200);
    assert.ok(cmdK.body.total >= 1, 'Cmd+K SQL doit retourner au moins 1 résultat pour "integrite"');
    assert.ok(cmdK.body.items.some((i) => i.entityType === 'kb' && i.code === 'KB-002'));

    const kbSql = await call('CHUB.OPS.KB.RECHERCHER', { q: 'runbook', category: 'runbook', status: 'publie' });
    assert.equal(kbSql.status, 200);
    assert.equal(kbSql.body.mode, 'sql_tsvector');
    assert.ok(kbSql.body.items.some((a) => a.code === 'KB-002'));

    // 3. Bus universel `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`) : agent_ia + déduplication + suggestions KB + P6 onOpsEvent.
    const ev1 = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      schema: 'rjsf-ops-event/v1',
      sourceOutil: 'OUT-MCO-01',
      famille: 'mco',
      categorie: 'bug',
      severite: 'P1',
      titre: 'Anomalie intégrité base détectée par agent IA',
      description: 'base:verifier signale un écart sur le schéma Operations.',
      composant: 'postgresql',
      cleDeduplication: 'ia:integrite:mco-01',
      programId,
      acteur: { type: 'agent_ia', nom: 'antigravity-coder' },
      contexte: { script: 'base:verifier' },
    });
    assert.equal(ev1.status, 201, `ev1: ${JSON.stringify(ev1.body)}`);
    assert.equal(ev1.body.deduplique, false);
    assert.ok(ev1.body.ticketId);
    assert.ok(ev1.body.suggestionsKb.length >= 1, 'Doit suggérer automatiquement des articles KB pertinents (ex. KB-002)');

    // Rejeu avec même `cleDeduplication` : doit enrichir le ticket existant sans doublon !
    const ev2 = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      schema: 'rjsf-ops-event/v1',
      sourceOutil: 'OUT-MCO-01',
      famille: 'mco',
      categorie: 'bug',
      severite: 'P1',
      titre: 'Anomalie intégrité base détectée par agent IA (2e occurrence)',
      description: 'Confirmation après seconde exécution.',
      composant: 'postgresql',
      cleDeduplication: 'ia:integrite:mco-01',
      programId,
      acteur: { type: 'agent_ia', nom: 'antigravity-coder' },
    });
    assert.equal(ev2.status, 200);
    assert.equal(ev2.body.deduplique, true);
    assert.equal(ev2.body.ticketId, ev1.body.ticketId, 'La déduplication doit réutiliser le ticket ouvert');

    const detTk = await call('CHUB.PRG.TICKETS.DETAIL.LIRE', { id: ev1.body.ticketId });
    assert.equal(detTk.status, 200);
    assert.ok(detTk.body.events.length >= 2, 'Le journal du ticket doit tracer les 2 occurrences dédupliquées');

    // Événement catégorie `evolution` → réaction P6 découplée dans `ops-gouvernance.onOpsEvent` créant une entrée dans PRG_gaps !
    const evoAvant = await call('CHUB.PRG.AUTO_EVOLUTION.LIRE', { programId });
    const evEvo = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      schema: 'rjsf-ops-event/v1',
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: 'evolution',
      severite: 'P2',
      titre: 'Ajouter un export CSV sur le Gantt SQL',
      description: 'Proposition détectée automatiquement.',
      composant: 'ops-gouvernance',
      programId,
      acteur: { type: 'outil', nom: 'audit-ux' },
    });
    assert.equal(evEvo.status, 201);
    assert.ok(evEvo.body.reactions.some((r) => r.action === 'gap_created'), 'onOpsEvent doit avoir créé une lacune d’auto-évolution en P6');
    const evoApres = await call('CHUB.PRG.AUTO_EVOLUTION.LIRE', { programId });
    assert.equal(evoApres.body.stats.total, evoAvant.body.stats.total + 1);

    // Statistiques SLA SQL (`FUNC_TCK_sla`) : doit refléter les compteurs IA / outil / humain !
    const sla = await call('CHUB.OPS.TICKETS.SLA.LIRE');
    assert.equal(sla.status, 200);
    assert.equal(sla.body.severites.length, 4);
    assert.ok(sla.body.global.evenementsOpsTotal >= 3);
    assert.ok(sla.body.global.evenementsIa >= 2);
    assert.ok(sla.body.global.evenementsOutil >= 1);

    // Contrôle du levier `opsTickets.autoriserEmetteurIA` : une fois désactivé, `agent_ia` est refusé (422) mais `humain` passe !
    const modTicketsAdmin = await call('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'ops-tickets' });
    assert.equal(modTicketsAdmin.status, 200);
    const paramIa = modTicketsAdmin.body.parametres.find((p) => p.key === 'opsTickets.autoriserEmetteurIA');
    assert.ok(paramIa);
    const setOff = await call('CHUB.ADMIN.PARAMETRE.MODIFIER', {
      key: 'opsTickets.autoriserEmetteurIA',
      value: false,
      expectedRevision: paramIa.revision,
    });
    assert.equal(setOff.status, 200);

    const iaBloque = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: 'bug',
      severite: 'P3',
      titre: 'Tentative IA bloquée',
      acteur: { type: 'agent_ia', nom: 'bot' },
    });
    assert.equal(iaBloque.status, 422);

    const humainOk = await call('CHUB.OPS.EMETTRE', {
      requestKey: rk(),
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: 'bug',
      severite: 'P3',
      titre: 'Signalement humain autorisé',
      acteur: { type: 'humain', nom: 'roosevelt' },
    });
    assert.equal(humainOk.status, 201);

    // 4. Gantt SQL (`FUNC_PRG_projets_gantt`) + détection SQL récursive d'un cycle de tâches (A → B → A) !
    const projets = await call('CHUB.PRG.PROJETS.LISTER', { programId });
    const prj = projets.body.items[0];
    const ganttInitial = await call('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', { programId });
    assert.equal(ganttInitial.status, 200);
    assert.ok(ganttInitial.body.total >= 6);
    assert.equal(ganttInitial.body.hasAnyCycle, false);

    const tA = await call('CHUB.PRG.TACHES.CREER', {
      requestKey: rk(),
      projectId: prj.id,
      title: 'Tâche cycle A',
      dueDate: '2026-12-28',
      weight: 2,
    });
    const tB = await call('CHUB.PRG.TACHES.CREER', {
      requestKey: rk(),
      projectId: prj.id,
      title: 'Tâche cycle B',
      dependsOnTaskId: tA.body.taskId,
      dueDate: '2026-12-30',
      weight: 2,
    });
    const cyclePut = await call('CHUB.PRG.TACHES.MODIFIER', {
      id: tA.body.taskId,
      expectedRevision: tA.body.task.revision,
      dependsOnTaskId: tB.body.taskId,
    });
    assert.equal(cyclePut.status, 200);

    const ganttCycle = await call('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', { programId, projectId: prj.id });
    assert.equal(ganttCycle.status, 200);
    assert.equal(ganttCycle.body.hasAnyCycle, true, 'FUNC_PRG_projets_gantt doit détecter le cycle A → B → A en SQL');
    assert.ok(ganttCycle.body.items.some((r) => r.id === tA.body.taskId && r.hasCycle === true));

    // 5. Orchestrations N3 : Escalade Risque → Ticket dédupliqué, Export ADR Markdown, Enveloppe Projet sur Financement unique.
    const risques = await call('CHUB.PRG.RISQUES.LISTER', { programId });
    const rsk01 = risques.body.items[0];
    const esc1 = await call('CHUB.PRG.RISQUES.ESCALADER', { id: rsk01.id, requestKey: rk(), severity: 'P1' });
    assert.equal(esc1.status, 201);
    assert.equal(esc1.body.deduplique, false);
    assert.equal(esc1.body.risk.status, 'materialise');
    assert.ok(esc1.body.risk.mitigationPlan.includes(esc1.body.ticket.code));

    const esc2 = await call('CHUB.PRG.RISQUES.ESCALADER', { id: rsk01.id, requestKey: rk(), severity: 'P1' });
    assert.equal(esc2.status, 200);
    assert.equal(esc2.body.deduplique, true);
    assert.equal(esc2.body.ticketId, esc1.body.ticketId);

    const decisions = await call('CHUB.PRG.DECISIONS.LISTER', { programId });
    const adr = await call('CHUB.PRG.DECISIONS.MARKDOWN', { id: decisions.body.items[0].id });
    assert.equal(adr.status, 200);
    assert.ok(adr.body.markdown.includes(`# ADR ${decisions.body.items[0].code}`));

    const bAvant = await call('CHUB.PRG.PROJETS.BUDGET.LIRE', { id: prj.id });
    assert.equal(bAvant.status, 200);
    assert.equal(bAvant.body.hasEnvelope, false);

    const envCree = await call('CHUB.PRG.PROJETS.ENVELOPPE.CREER', {
      id: prj.id,
      requestKey: rk(),
      amount: 1500,
      fundingSource: 'cycle',
    });
    assert.equal(envCree.status, 201, JSON.stringify(envCree.body));
    assert.equal(envCree.body.envelope.amountCents, 150_000);
    const bApres = await call('CHUB.PRG.PROJETS.BUDGET.LIRE', { id: prj.id });
    assert.equal(bApres.body.hasEnvelope, true);
    assert.equal(bApres.body.target.projectId, prj.id, 'L’enveloppe désigne le projet du programme');

    // 6. Vérification intégrité finale Moteur #2 = 0 anomalie, copie du moteur de Financement comprise.
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.anomalies, 0);
      assert.equal(verif.garantiesNonValidees, 0);
      assert.equal(verif.liensCasses, 0);
      assert.equal(verif.financement.installe, true);
    } finally {
      await c.end();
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

test('Middlewares N2 Jambe 2 en mode autonome pur (`SOCLE_MODE=jambe2-seule`, zéro Jambe 1)', async () => {
  const urlEnv = process.env.SOCLE_PG_URL_ESSAIS;
  assert.ok(urlEnv, 'SOCLE_PG_URL_ESSAIS requis');
  const hostTag = `j2ops_${Date.now().toString(36)}`;
  const { program: schemaProgram, ...applications } = schemasExploitationDe(hostTag);
  const schemaFin = `Financement_${hostTag}`;
  const racine = new URL(urlEnv);
  racine.searchParams.delete('options');

  await installerMoteurExploitation(racine.href, { hostSchema: hostTag });
  const socleAutonome = await createSocle({
    modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'secret-test-ops-n2-autonome-2026-long';
  const handler = createHttpHandler(socleAutonome, {
    authMode: 'required',
    chubRateLimit: 0,
    moteurUnique: 'exploitation',
  });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });

  try {
    let cookie = '';
    const appeler = async (demande, entree = undefined, contexte = undefined) => {
      const res = await client.demande(demande, { entree, contexte, cookie: cookie || null });
      if (res.setCookie) {
        const pair = res.setCookie.split(';')[0];
        cookie = pair.endsWith('=') ? '' : pair;
      }
      return res;
    };

    const u = await appeler('CHUB.SESSION.INSCRIRE', {
      email: 'ops-seul@rjs.local',
      password: 'mot de passe tres solide 2026',
      label: 'Exploitant Seul',
      userType: 'individuel',
      openingStock: 0,
      anchorDay: 1,
    }, { requestKey: 'j2s-user-0001' });
    assert.equal(u.status, 201, `Inscription autonome: ${JSON.stringify(u.body)}`);

    const init = await appeler('CHUB.PRG.EXPLOITATION.INITIALISER', {}, { requestKey: 'j2s-init-0001' });
    assert.equal(init.status, 201);

    const ops = await appeler('CHUB.OPS.EMETTRE', {
      sourceOutil: 'pilotage-programme',
      famille: 'pilotage',
      categorie: 'incident',
      severite: 'P2',
      titre: 'Incident émis sans Jambe 1',
      acteur: { type: 'agent_ia', nom: 'autonome' },
    }, { requestKey: 'j2s-ops-0001' });
    assert.equal(ops.status, 201);

    const gantt = await appeler('CHUB.OPS.GOUVERNANCE.GANTT.LIRE', { programId: init.body.programId });
    assert.equal(gantt.status, 200);
    assert.ok(gantt.body.total >= 6);

    const cmdK = await appeler('CHUB.OPS.RECHERCHE.LIRE', { q: 'Incident' });
    assert.equal(cmdK.status, 200);
    assert.ok(cmdK.body.total >= 1);
  } finally {
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socleAutonome.close();
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      for (const s of Object.values(applications)) await c.query(`DROP SCHEMA IF EXISTS "${s}" CASCADE`);
      await c.query(`DROP SCHEMA IF EXISTS "${schemaProgram}" CASCADE`);
      await c.query(`DROP SCHEMA IF EXISTS "${schemaFin}" CASCADE`);
    } finally {
      await c.end();
    }
  }
});
