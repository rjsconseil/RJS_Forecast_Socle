// Tests de la Famille 2_MCO V2 (`OUT-MCO-01`, `OUT-MCO-02`, `OUT-MCO-03`) :
//   1. Contrats déclaratifs `EP_MCO_DEMANDES_V2` & `ep_mco_routesMcoV2(s, LOTS_APRES)` ;
//   2. Tests unitaires complets de `ep_mco_creerServiceMcoV2` (autonomes sous `node --test`) :
//      - `cloreRotationSecret` (retrait fenêtre double-secret, révision, rejet secret en clair) ;
//      - `capitaliserIncidentEnKb` (garde statut résolu/clos, schéma `SCHEMAS_PROGRAMME.kbArticles`, incident & drill) ;
//      - `enregistrerPreuveProgramme` (garde NOT_FOUND avant init Programme, cible RJSF-ME-02, pass/partial, game_day/test_terrain) ;
//      - Compatibilité mode OM direct (`{ om, exige }`) ET mode délégué P1/P2 (`{ om, stateOf, modules, exige }`).
//   3. Test bout-en-bout PostgreSQL 17 Moteur #2 (exécuté sous `npm test` quand `SOCLE_PG_URL_ESSAIS` est défini).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { fail } from '../../m_moteur/api/m_errors.mjs';
import { MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { SCHEMAS_PROGRAMME } from '../src/modules/programme/schemas.mjs';
import {
  EP_MCO_DEMANDES_V2,
  ep_mco_creerServiceMcoV2,
  ep_mco_routesMcoV2,
} from '../src/modules/exp/demandes-mco-v2.mjs';
import {
  schemasExploitationDe,
  verifierMoteurExploitation,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const ROLES_AUTORISES = new Set(['admin', 'exploitant', 'operator']);
const exigeAdmin = (ctx) => {
  if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Un utilisateur actif est requis pour la Suite Exploitation.');
  if (ctx.identity?.role && !ROLES_AUTORISES.has(ctx.identity.role)) {
    fail('FORBIDDEN', 'Accès réservé aux rôles administrateur ou exploitant.');
  }
  return ctx;
};

/** Mini-harnais OM mémoire fidèle aux collections Moteur #2 pour les essais unitaires sans base externe. */
function creerOmMemoire(initial = {}) {
  const COLLECTIONS = {
    ep_exp_instance: 'ep_exp_instances',
    ep_inc_runbook: 'ep_inc_runbooks',
    ep_inc_ticket: 'ep_inc_tickets',
    ep_mco_secret_rotation: 'ep_mco_secret_rotations',
    program: 'programs',
    deliverable: 'deliverables',
    kbArticle: 'kbArticles',
    evidence: 'evidences',
  };
  const PREFIXES = {
    ep_exp_instance: 'eci',
    ep_inc_runbook: 'eir',
    ep_inc_ticket: 'eit',
    ep_mco_secret_rotation: 'ems',
    program: 'prg',
    deliverable: 'dlv',
    kbArticle: 'kba',
    evidence: 'evd',
  };
  const state = Object.fromEntries(Object.values(COLLECTIONS).map((c) => [c, {}]));
  for (const [kind, rows] of Object.entries(initial)) {
    const col = COLLECTIONS[kind];
    for (const row of rows) state[col][row.id] = { ...row };
  }
  let seq = 0;

  const om = {
    state,
    get(draft, kind, id) {
      return draft[COLLECTIONS[kind]]?.[id] ?? null;
    },
    owned(draft, kind, id, userId) {
      const obj = this.get(draft, kind, id);
      if (!obj || obj.userId !== userId) fail('NOT_FOUND', 'Objet introuvable dans ce périmètre.', { id, kind });
      return obj;
    },
    list(draft, kind) {
      return Object.values(draft[COLLECTIONS[kind]] ?? {});
    },
    create(tx, kind, fields) {
      const id = `${PREFIXES[kind]}_${++seq}`;
      const obj = { id, kind, userId: tx.userId, revision: 1, ...fields };
      tx.draft[COLLECTIONS[kind]][id] = obj;
      return obj;
    },
    async command(_action, ctx, input, fn) {
      const tx = { draft: state, now: '2026-12-27T15:30:00.000Z', userId: ctx.userId, input };
      return fn(tx);
    },
    async M_EXT_L_mutate(_action, ctx, input, spec) {
      const tx = { draft: state, now: '2026-12-27T15:30:00.000Z', userId: ctx.userId, input };
      const cur = this.owned(tx.draft, spec.kind, spec.id, tx.userId);
      if (spec.expectedRevision && input.expectedRevision !== cur.revision) {
        fail('STALE_VERSION', 'Révision obsolète.', { expected: input.expectedRevision, actual: cur.revision });
      }
      const patch = typeof spec.fields === 'function' ? spec.fields(tx, cur) : spec.fields;
      const updated = { ...cur, ...patch, revision: cur.revision + 1 };
      tx.draft[COLLECTIONS[spec.kind]][cur.id] = updated;
      return spec.apres ? spec.apres(tx, updated) : updated;
    },
  };
  return om;
}

test('EP_MCO_DEMANDES_V2 et ep_mco_routesMcoV2 exposent les 3 contrats POST attendus', () => {
  assert.deepEqual(EP_MCO_DEMANDES_V2, [
    {
      demande: 'CHUB.EXP.MCO.SECRETS.CLORE_ROTATION',
      domaine: 'exp-mco',
      methode: 'POST',
      route: '/mco/secrets/rotations/:id/clore',
      revision: true,
      exigeUtilisateur: true,
    },
    {
      demande: 'CHUB.EXP.INCIDENTS.CAPITALISER_KB',
      domaine: 'exp-incidents',
      methode: 'POST',
      route: '/incidents/tickets/:id/capitaliser-kb',
      idempotence: true,
      exigeUtilisateur: true,
    },
    {
      demande: 'CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME',
      domaine: 'exp-incidents',
      methode: 'POST',
      route: '/incidents/tickets/:id/preuve-programme',
      idempotence: true,
      exigeUtilisateur: true,
    },
  ]);

  const appels = [];
  const fauxService = {
    cloreRotationSecret: (ctx, id, body) => { appels.push(['clore', ctx, id, body]); return { rotation: { id } }; },
    capitaliserIncidentEnKb: (ctx, id, body) => { appels.push(['kb', ctx, id, body]); return { kbArticleId: 'kba_1' }; },
    enregistrerPreuveProgramme: (ctx, id, body) => { appels.push(['preuve', ctx, id, body]); return { evidenceId: 'evd_1' }; },
  };
  const lots = { lotsApres: ['epMcoEtat', 'epIncStatistiques'] };
  const routes = ep_mco_routesMcoV2(() => fauxService, lots);

  assert.equal(routes.length, 3);
  assert.deepEqual(
    routes.map(([m, p, , opts]) => [m, p, opts]),
    [
      ['POST', '/api/exp/mco/secrets/rotations/:id/clore', lots],
      ['POST', '/api/exp/incidents/tickets/:id/capitaliser-kb', lots],
      ['POST', '/api/exp/incidents/tickets/:id/preuve-programme', lots],
    ],
  );

  const ctx = { userId: 'usr_demo' };
  assert.deepEqual(routes[0][2]({ ctx, params: { id: 'ems_1' }, body: { expectedRevision: 1 } }), { rotation: { id: 'ems_1' } });
  assert.deepEqual(routes[1][2]({ ctx, params: { id: 'eit_1' }, body: { title: 'KB' } }), { kbArticleId: 'kba_1' });
  assert.deepEqual(routes[2][2]({ ctx, params: { id: 'eit_1' }, body: { deliverableCode: 'RJSF-ME-02' } }), { evidenceId: 'evd_1' });
  assert.deepEqual(appels.map((a) => a[0]), ['clore', 'kb', 'preuve']);
});

test('ep_mco_creerServiceMcoV2 (unitaire) : cloreRotationSecret, capitaliserIncidentEnKb et enregistrerPreuveProgramme', async () => {
  const userId = 'usr_1';
  const ctx = { userId, identity: { userId, role: 'admin', email: 'ops@rjs.local' } };
  const om = creerOmMemoire({
    ep_exp_instance: [{ id: 'eci_1', userId, code: 'MAC-LOCAL', label: 'Poste Mac local' }],
    ep_inc_runbook: [{
      id: 'eir_11', userId, code: 'I-11', severity: 'P2', category: 'Travail de nuit',
      symptom: 'Travail de nuit en échec', probableCause: 'Disque plein', diagnosticCmd: 'npm run nuit',
    }],
    ep_mco_secret_rotation: [{
      id: 'ems_1', userId, instanceId: 'eci_1', secretCategory: 'SOCLE_AUTH_SECRET',
      rotatedAt: '2026-12-10T10:00:00.000Z', previousRemovedAt: null, nextDueAt: '2027-03-10',
      owner: 'admin', notes: 'Double secret actif', revision: 1,
    }],
    ep_inc_ticket: [
      {
        id: 'eit_open', userId, instanceId: 'eci_1', runbookCode: 'I-11', isDrill: false,
        code: 'INC-001', severity: 'P2', title: 'Nuit en échec', symptom: 'Disque saturé',
        status: 'diagnostic', openedAt: '2026-12-27T08:00:00.000Z', resolvedAt: null, closedAt: null,
        completedSteps: [], postmortem: '', revision: 1,
      },
      {
        id: 'eit_resolu', userId, instanceId: 'eci_1', runbookCode: 'I-11', isDrill: false,
        code: 'INC-002', severity: 'P2', title: 'Nuit corrigée', symptom: 'Disque saturé',
        status: 'resolu', openedAt: '2026-12-27T08:00:00.000Z', resolvedAt: '2026-12-27T09:00:00.000Z', closedAt: null,
        completedSteps: [{ stepIndex: 1, label: 'Libérer disque', note: 'OK', at: '2026-12-27T08:30:00.000Z', by: 'ops' }],
        postmortem: 'Espace libéré et nuit relancée avec succès.', revision: 2,
      },
      {
        id: 'eit_drill', userId, instanceId: 'eci_1', runbookCode: 'I-12', isDrill: true,
        code: 'INC-003', severity: 'P1', title: 'Game Day PRA', symptom: 'Exercice restauration',
        status: 'clos', openedAt: '2026-12-27T10:00:00.000Z', resolvedAt: '2026-12-27T10:20:00.000Z', closedAt: '2026-12-27T10:25:00.000Z',
        completedSteps: [], postmortem: 'Restauration témoin validée en 12 min.', revision: 3,
      },
    ],
  });

  const svc = ep_mco_creerServiceMcoV2({ om, exige: exigeAdmin });

  // 1. Contrôles d'accès
  assert.throws(() => svc.cloreRotationSecret({}, 'ems_1', {}), (err) => err.code === 'CONTEXT_REQUIRED');
  assert.throws(
    () => svc.cloreRotationSecret({ userId, identity: { userId, role: 'user' } }, 'ems_1', {}),
    (err) => err.code === 'FORBIDDEN',
  );

  // 2. cloreRotationSecret : rejet secret en clair + conflit révision + clôture nominale
  assert.throws(
    () => svc.cloreRotationSecret(ctx, 'ems_1', { expectedRevision: 1, secretValue: 'interdit' }),
    (err) => err.code === 'VALIDATION',
  );
  await assert.rejects(
    () => svc.cloreRotationSecret(ctx, 'ems_1', { expectedRevision: 99 }),
    (err) => err.code === 'STALE_VERSION',
  );
  const clos = await svc.cloreRotationSecret(ctx, 'ems_1', { expectedRevision: 1, notes: 'Retrait confirmé' });
  assert.equal(clos.rotation.previousRemovedAt, '2026-12-27T15:30:00.000Z');
  assert.equal(clos.rotation.notes, 'Retrait confirmé');
  assert.equal(clos.rotation.revision, 2);

  // 3. capitaliserIncidentEnKb : refus sur incident non résolu, succès sur résolu & drill
  await assert.rejects(
    () => svc.capitaliserIncidentEnKb(ctx, 'eit_open'),
    (err) => err.code === 'FORBIDDEN_BY_RULE',
  );

  // Vérification alignement strict avec SCHEMAS_PROGRAMME.kbArticles
  const kbChampsAttendus = Object.keys(SCHEMAS_PROGRAMME.kbArticles.champs).sort();
  const kb1 = await svc.capitaliserIncidentEnKb(ctx, 'eit_resolu');
  assert.equal(kb1.articleCode, 'KB-001');
  assert.equal(kb1.incidentId, 'eit_resolu');
  const art1 = om.state.kbArticles[kb1.kbArticleId];
  assert.equal(art1.category, 'incident_resolu');
  assert.equal(art1.status, 'publie');
  assert.equal(art1.sourceTicketId, null);
  assert.equal(art1.sourceTicketCode, 'INC-002');
  assert.match(art1.content, /# Post-mortem INC-002/);
  assert.match(art1.content, /Espace libéré/);
  for (const champ of kbChampsAttendus) {
    assert.ok(Object.hasOwn(art1, champ), `Champ KB manquant : ${champ}`);
  }

  const kb2 = await svc.capitaliserIncidentEnKb(ctx, 'eit_drill');
  assert.equal(kb2.articleCode, 'KB-002');
  assert.equal(om.state.kbArticles[kb2.kbArticleId].category, 'postmortem');

  // 4. enregistrerPreuveProgramme : NOT_FOUND si aucun livrable Programme
  await assert.rejects(
    () => svc.enregistrerPreuveProgramme(ctx, 'eit_resolu'),
    (err) => err.code === 'NOT_FOUND',
  );

  // Ajout des livrables Programme et vérification cible RJSF-ME-02 + enum SCHEMAS_PROGRAMME.evidences
  om.state.programs.prg_1 = { id: 'prg_1', userId, code: 'PRG-EXP', title: 'Programme' };
  om.state.deliverables.dlv_1 = { id: 'dlv_1', userId, programId: 'prg_1', code: 'RJSF-ME-01', title: 'Autre' };
  om.state.deliverables.dlv_2 = { id: 'dlv_2', userId, programId: 'prg_1', code: 'RJSF-ME-02', title: 'MCO' };

  const prResolu = await svc.enregistrerPreuveProgramme(ctx, 'eit_resolu');
  assert.equal(prResolu.deliverableCode, 'RJSF-ME-02');
  assert.equal(om.state.evidences[prResolu.evidenceId].evidenceType, 'test_terrain');
  assert.equal(om.state.evidences[prResolu.evidenceId].result, 'pass');
  assert.equal(om.state.evidences[prResolu.evidenceId].commandOrRef, 'I-11');

  const prDrill = await svc.enregistrerPreuveProgramme(ctx, 'eit_drill');
  assert.equal(om.state.evidences[prDrill.evidenceId].evidenceType, 'game_day');
  assert.equal(om.state.evidences[prDrill.evidenceId].result, 'pass');

  const prOpen = await svc.enregistrerPreuveProgramme(ctx, 'eit_open');
  assert.equal(om.state.evidences[prOpen.evidenceId].result, 'partial');

  // 5. Mode délégué P1/P2 via `modules.programme`
  const appelsProgramme = [];
  const svcDelegue = ep_mco_creerServiceMcoV2({
    om,
    stateOf: () => om.state,
    exige: exigeAdmin,
    modules: {
      programme: {
        listerProgrammes: () => ({ items: [{ id: 'prg_1' }] }),
        listerLivrables: () => ({ items: [{ id: 'dlv_2', code: 'RJSF-ME-02' }] }),
        creerKb: async (_ctx, payload) => {
          appelsProgramme.push(['creerKb', payload]);
          return { kbArticleId: 'kba_del_1', article: { id: 'kba_del_1', code: 'KB-099', title: payload.title } };
        },
        ajouterPreuve: async (_ctx, dlvId, payload) => {
          appelsProgramme.push(['ajouterPreuve', dlvId, payload]);
          return { evidenceId: 'evd_del_1', evidence: { id: 'evd_del_1', summary: payload.summary } };
        },
      },
    },
  });
  const kbDel = await svcDelegue.capitaliserIncidentEnKb(ctx, 'eit_resolu', { requestKey: 'rk-kb' });
  assert.deepEqual(kbDel, { kbArticleId: 'kba_del_1', articleCode: 'KB-099', title: 'INC-002 — Nuit corrigée', incidentId: 'eit_resolu' });
  const prDel = await svcDelegue.enregistrerPreuveProgramme(ctx, 'eit_drill', { requestKey: 'rk-pr' });
  assert.equal(prDel.evidenceId, 'evd_del_1');
  assert.equal(prDel.deliverableCode, 'RJSF-ME-02');
  assert.equal(appelsProgramme.length, 2);
});

const HAS_PG_TEST = Boolean(process.env.SOCLE_PG_URL_ESSAIS || process.env.SOCLE_PG_URL);

test('ep_mco_creerServiceMcoV2 sur PostgreSQL 17 Moteur #2 (bout-en-bout réel)', { skip: !HAS_PG_TEST }, async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });

  const svcDirect = ep_mco_creerServiceMcoV2({ om: expSocle.om, exige: exigeAdmin });
  const svcDelegue = ep_mco_creerServiceMcoV2({
    om: expSocle.scopeOf('exp').om,
    stateOf: expSocle.stateOf,
    modules: { programme: expSocle.modules.programme },
    exige: exigeAdmin,
  });

  const userId = 'usr_mco_v2_pg';
  const ctx = { userId, identity: { userId, role: 'admin', email: 'ops@rjs.local' } };
  await expSocle.modules.users.assurerProfilSso({ id: userId, label: 'MCO V2 PG' });
  let seq = 0;
  const rk = () => `exp-mco-v2-pg-${++seq}`;

  try {
    const initExp = await expSocle.store.within(userId, () =>
      expSocle.modules.exp.initialiser(ctx, { requestKey: rk() }),
    );
    const instanceId = initExp.instanceId;

    const rotCree = await expSocle.store.within(userId, () =>
      expSocle.modules.exp.noterRotationSecret(ctx, {
        requestKey: rk(),
        instanceId,
        secretCategory: 'SOCLE_AUTH_SECRET',
        notes: 'Double secret actif 14 jours',
      }),
    );
    const rotClose = await expSocle.store.within(userId, () =>
      svcDirect.cloreRotationSecret(ctx, rotCree.rotationId, {
        expectedRevision: rotCree.rotation.revision,
        notes: 'Ancien secret retiré',
      }),
    );
    assert.ok(rotClose.rotation.previousRemovedAt);

    const inc = await expSocle.store.within(userId, () =>
      expSocle.modules.exp.creerTicket(ctx, {
        requestKey: rk(),
        instanceId,
        runbookCode: 'I-11',
        isDrill: false,
        severity: 'P2',
        title: 'Nuit en échec disque saturé',
      }),
    );
    const incResolu = await expSocle.store.within(userId, () =>
      expSocle.modules.exp.cloturerTicket(ctx, inc.incidentId, {
        expectedRevision: inc.incident.revision,
        status: 'resolu',
        postmortem: 'Disque libéré et nuit revalidée.',
      }),
    );

    await expSocle.store.within(userId, () =>
      expSocle.modules.programme.initialiserExploitation(ctx, { requestKey: rk() }),
    );

    // Le chemin du site : l'article est écrit par son propriétaire, `ops-savoir`.
    const kb1 = await expSocle.store.within(userId, () =>
      svcDelegue.capitaliserIncidentEnKb(ctx, incResolu.incident.id, { requestKey: rk() }),
    );
    assert.ok(kb1.kbArticleId.startsWith('kba_'));

    const pr1 = await expSocle.store.within(userId, () =>
      svcDelegue.enregistrerPreuveProgramme(ctx, incResolu.incident.id, { requestKey: rk() }),
    );
    assert.equal(pr1.deliverableCode, 'RJSF-ME-02');

    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.anomalies, 0);
      assert.equal(verif.garantiesNonValidees, 0);
      assert.equal(verif.liensCasses, 0);
    } finally {
      await c.end();
    }
  } finally {
    await expSocle.close();
    await base.supprimer();
  }
});
