// Preuve PG 17 bout-en-bout de l'application N3 « Ticketing Forecast » (Jambe 2 autonome · CHUB.TCK.*) :
//   1. Autonome sur le Moteur #2 (sans Jambe 1 et sans initialisation de Programme) ;
//   2. Tout ticket s'ouvre comme une tâche commune dans `MP_tasks` (`core`), sans table dupliquée ;
//   3. La tâche est qualifiée par l'extension `taskContext` (`ticketTask`) et suit automatiquement les transitions du ticket ;
//   4. Planification (échéance), SLA SQL (`FUNC_TCK_sla`), vue unifiée, bus OPS-EVENT et capitalisation KB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

test('Ticketing Forecast (N3 autonome) : chaque ticket s’ouvre comme une tâche commune, synchronise son statut et se capitalise en KB', async () => {
  const pgUrl = adresseDesEssais();
  const suffixe = `tck_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const { program: schemaProgram, ...schemasApplications } = schemasExploitationDe(suffixe);
  const schemaFinancement = schemaFinancementDe(schemaProgram);
  const schema2iam = schemaMoteur2iamDe(suffixe);

  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  if (!prevSecret) process.env.SOCLE_AUTH_SECRET = 'test-ticketing-app-secret-hmac-32-chars-min';
  const adminClient = new pg.Client({ connectionString: pgUrl });
  await adminClient.connect();
  let socle = null;
  let server = null;
  let handler = null;

  try {
    await installerMoteurExploitation(pgUrl, { hostSchema: suffixe });

    socle = await createSocle({
      pgUrl,
      schema: schemaProgram,
      modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    });
    handler = createHttpHandler(socle, { authMode: 'required', moteurUnique: 'exploitation' });
    server = createServer(handler);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
    let cookie = '';
    const appeler = async (demande, entree = undefined, contexte = undefined) => {
      const res = await chub.demande(demande, { entree, contexte, cookie: cookie || null });
      if (res.setCookie) {
        const pair = res.setCookie.split(';')[0];
        cookie = pair.endsWith('=') ? '' : pair;
      }
      return res;
    };

    const insc = await appeler('CHUB.SESSION.INSCRIRE', {
      email: 'ops-ticketing@rjs.local',
      password: 'mot de passe tres solide 2026',
      label: 'Opérateur Ticketing',
      userType: 'individuel',
      openingStock: 0,
      anchorDay: 1,
    }, { requestKey: `reg-${suffixe}` });
    assert.equal(insc.status, 201, `Inscription attendue 201, reçu ${insc.status}: ${JSON.stringify(insc.body)}`);

    // 1. Création d'un ticket via CHUB.TCK.TICKETS.CREER : ouvre automatiquement une tâche commune (`MP_tasks`).
    const cree = await appeler('CHUB.TCK.TICKETS.CREER', {
      ticketType: 'incident',
      severity: 'P1',
      component: 'ticketing-forecast',
      title: 'Ralentissement file de traitement',
      description: 'Temps de réponse dégradé en pointe.',
      dueDate: '2026-12-22',
      tags: ['perf', 'p1'],
    }, { requestKey: 'tck-app-c1' });
    assert.equal(cree.status, 201, `Création ticket attendue 201, reçu ${cree.status}: ${JSON.stringify(cree.body)}`);
    const ticket = cree.body.ticket;
    assert.ok(ticket.taskId, 'Un ticket ouvert doit pointer vers une tâche commune (MP_tasks)');

    // 2. La tâche commune existe dans `core` (`CHUB.NOYAU.TACHES.DETAIL.LIRE`), porte son échéance et est qualifiée `ticketTask`.
    const tache = await appeler('CHUB.NOYAU.TACHES.DETAIL.LIRE', { id: ticket.taskId });
    assert.equal(tache.status, 200, `Lecture tâche attendue 200, reçu ${tache.status}: ${JSON.stringify(tache.body)}`);
    assert.equal(tache.body.task.status, 'todo');
    assert.equal(tache.body.task.dueDate, '2026-12-22');
    assert.equal(tache.body.qualification.code, 'ticketTask');
    assert.equal(tache.body.qualification.ticketCode, ticket.code);

    // 3. Planification et qualification depuis Ticketing Forecast.
    const plan = await appeler('CHUB.TCK.TICKETS.PLANIFIER_TACHE', {
      id: ticket.id,
      startDate: '2026-12-12',
      dueDate: '2026-12-24',
      plannedHours: 6,
    }, { expectedRevision: ticket.revision });
    assert.equal(plan.status, 200, `Planification attendue 200, reçu ${plan.status}: ${JSON.stringify(plan.body)}`);
    assert.equal(plan.body.task.dueDate, '2026-12-24');

    // 4. Transition du ticket -> en_cours puis resolu : la tâche commune passe à doing puis done automatiquement.
    const enCours = await appeler('CHUB.TCK.TICKETS.TRANSITIONNER', {
      id: ticket.id,
      status: 'en_cours',
      comment: 'Prise en charge SRE',
    }, { expectedRevision: plan.body.ticket.revision });
    assert.equal(enCours.status, 200);
    const tacheEnCours = await appeler('CHUB.NOYAU.TACHES.DETAIL.LIRE', { id: ticket.taskId });
    assert.equal(tacheEnCours.body.task.status, 'doing');

    const resolu = await appeler('CHUB.TCK.TICKETS.TRANSITIONNER', {
      id: ticket.id,
      status: 'resolu',
      rootCause: 'Pool saturé',
      resolution: 'Pool augmenté',
    }, { expectedRevision: enCours.body.ticket.revision });
    assert.equal(resolu.status, 200);
    const tacheFaite = await appeler('CHUB.NOYAU.TACHES.DETAIL.LIRE', { id: ticket.taskId });
    assert.equal(tacheFaite.body.task.status, 'done');

    // Le ticket et sa tâche s'écrivent ensemble : une tâche refusée laisse le ticket comme il était.
    const avant = (await appeler('CHUB.TCK.TICKETS.DETAIL.LIRE', { id: ticket.id })).body;
    const refusee = await appeler('CHUB.TCK.TICKETS.PLANIFIER_TACHE', { id: ticket.id, startDate: '2026-12-30', dueDate: '2026-12-01' }, { expectedRevision: avant.ticket.revision });
    assert.ok(refusee.status >= 400, JSON.stringify(refusee.body));
    const apres = (await appeler('CHUB.TCK.TICKETS.DETAIL.LIRE', { id: ticket.id })).body;
    assert.equal(apres.ticket.revision, avant.ticket.revision);
    assert.equal(apres.events.length, avant.events.length);

    // Une tâche ne sert qu'à un ticket, et à son propriétaire ; aucun ticket ne s'ouvre sans tâche.
    const autre = (taskId, n, plus = {}) => appeler('CHUB.TCK.TICKETS.CREER', { title: 'Autre', component: 'x', ...(taskId ? { taskId } : {}), ...plus }, { requestKey: `tck-app-autre${n}` });
    assert.equal((await autre(ticket.taskId, 1)).body.error?.code, 'UNIQUENESS_VIOLATION');
    assert.equal((await autre('tsk_inconnue', 2)).body.error?.code, 'NOT_FOUND');
    assert.ok((await autre(null, 3)).body.ticket.taskId);

    // 5. Capitalisation en KB + détail + SLA SQL + Bus OPS-EVENT.
    const kb = await appeler('CHUB.TCK.TICKETS.CAPITALISER_KB', { id: ticket.id }, { requestKey: 'tck-app-kb1' });
    assert.equal(kb.status, 201);
    assert.ok(kb.body.kbArticleId);

    const det = await appeler('CHUB.TCK.TICKETS.DETAIL.LIRE', { id: ticket.id });
    assert.equal(det.status, 200);
    assert.equal(det.body.task.id, ticket.taskId);
    assert.equal(det.body.kbArticle.id, kb.body.kbArticleId);

    const sla = await appeler('CHUB.TCK.SLA.LIRE');
    assert.equal(sla.status, 200);
    assert.equal(sla.body.global.resolus, 1);

    const evt = await appeler('CHUB.TCK.EVENEMENTS.EMETTRE', {
      sourceOutil: 'ticketing-forecast',
      famille: 'pilotage',
      categorie: 'bug',
      severite: 'P2',
      titre: 'Signalement depuis bus OPS',
      cleDeduplication: 'tck-app:dedup:1',
    }, { requestKey: 'tck-app-evt1' });
    assert.equal(evt.status, 201);
    assert.ok(evt.body.ticket.taskId, 'Un ticket ouvert via RJSF-OPS-EVENT ouvre aussi sa tâche commune');
  } finally {
    await handler?.close();
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    await socle?.close();
    for (const s of [schemaFinancement, ...Object.values(schemasApplications), schemaProgram, schema2iam]) {
      await adminClient.query(`DROP SCHEMA IF EXISTS ${q(s)} CASCADE`);
    }
    await adminClient.end();
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  }
});
