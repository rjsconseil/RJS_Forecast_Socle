// Photo exécutable des contrats d'écriture (POST/PUT) de l'API :
// exécute les routes d'écriture critiques de tous les modules contre un socle éphémère afin de vérifier
// qu'aucun champ accepté en entrée (`requestFields`) ni aucun champ renvoyé (`responseFields`) n'est retiré ou renommé.
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import {
  executerDansContexteHttp2iam,
  fermerPontsLive2iam,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { cheminsDesChamps } from './contrat-additif.mjs';

const sorted = (set) => [...set].sort();

async function appeler(base, method, path, body, cookie) {
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  const r = await chub.appelerRoute(method, path, { body, cookie });
  return { status: r.status, cookie: r.cookie, body: r.body };
}

/**
 * Exécute les routes POST/PUT critiques de l'API et capture `{ status, requestFields, responseFields }`.
 * `crochets` (facultatif) laisse la photo des 218 demandes (champs-chub.mjs) suivre et prolonger ce scénario :
 * `socle(socle)` avant l'ouverture du serveur, `avant(route, entrée, essayer)` avant chaque appel, `appel(route, entrée, réponse)` après chaque appel,
 * `suite(outils)` avant la fin de session, `fin(outils)` après elle.
 */
export async function apiWriteContracts(crochets = {}) {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES, faultInjection: Boolean(crochets.avant) });
  const moteurs = {};
  const modulesExp = filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation ?? []);
  let pool2iam = null;
  let schema2iam = null;
  let base = '';
  if (modulesExp.length) {
    const { program: schemaProgram } = schemasExploitationDe(essai.schema);
    const racine = new URL(essai.url);
    racine.searchParams.delete('options');
    moteurs.exploitation = await createSocle({
      pgUrl: racine.href,
      schema: schemaProgram,
      modules: modulesExp,
      faultInjection: Boolean(crochets.avant),
    });
    schema2iam = schemaMoteur2iamDe(essai.schema);
    pool2iam = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });
    const pontInit = monterMoteur2iamForecast({ pool: pool2iam, schema: schema2iam });
    await pontInit.installer();
    await installerContratsForecastDans2iam({ engine: pontInit.engine });
    await importerCatalogueForgeDans2iam({ engine: pontInit.engine });
    moteurs.exploitation.config = {
      ...moteurs.exploitation.config,
      moteur2iam: { pool: pool2iam, schema: schema2iam, getGatewayUrl: () => base },
    };
  }
  // Connexion exigée : un secret de jetons propre à cette photo s'il n'y en a pas.
  process.env.SOCLE_AUTH_SECRET ??= 'secret-de-la-photo-des-ecritures-'.padEnd(48, 'x');
  crochets.socle?.(socle);
  for (const s of Object.values(moteurs)) crochets.socle?.(s);
  const handler = createHttpHandler(socle, { authMode: 'required', chubRateLimit: 0, moteurs });
  const server = createServer((req, res) => executerDansContexteHttp2iam({
    cookie: req.headers.cookie,
    authorization: req.headers.authorization,
    hop: req.headers['x-rjs-2iam-hop'],
  }, () => handler(req, res)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;

  const call = async (adresse, method, path, body, cookie) => {
    await crochets.avant?.(method, path, body, (corps) => appeler(adresse, method, path, corps, cookie));
    const r = await appeler(adresse, method, path, body, cookie);
    crochets.appel?.(method, path, body, r);
    return r;
  };

  const out = {};
  const record = (route, requestBody, response) => {
    if (response.status >= 400) {
      throw new Error(`Contrat d'écriture ${route} en échec (HTTP ${response.status}) : ${JSON.stringify(response.body)}`);
    }
    out[route] = {
      status: response.status,
      requestFields: sorted(cheminsDesChamps(requestBody)),
      responseFields: sorted(cheminsDesChamps(response.body)),
    };
    return response;
  };

  try {
    // --- 1. Auth & Users ---
    const regBody = {
      requestKey: 'contrat-reg-1',
      label: 'Contrat Admin',
      userType: 'individuel',
      openingStock: 10000,
      anchorDay: 1,
      cycleStartDate: '2026-10-01',
      email: 'contrat@example.test',
      password: 'PasswordContrat123!',
    };
    const reg = record('POST /api/auth/register', regBody, await call(base, 'POST', '/api/auth/register', regBody));
    const userId = reg.body.userId;

    // Membre secondaire (pour tester les droits de réglages par famille).
    const memberReg = await call(base, 'POST', '/api/auth/register', {
      requestKey: 'contrat-reg-2',
      label: 'Contrat Membre',
      userType: 'individuel',
      openingStock: 0,
      email: 'membre@example.test',
      password: 'PasswordMembre123!',
    });
    const memberId = memberReg.body.userId;

    // Promouvoir en admin pour couvrir aussi les routes d'administration & navigation.
    const [cred] = await socle.store.findBy('credentials', 'login', 'contrat@example.test', { unique: true });
    await socle.store.mutate((draft) => {
      draft.credentials[cred.id].role = 'admin';
      draft.credentials[cred.id].revision += 1;
      return { value: null };
    }, { partition: userId });

    const loginBody = { email: 'contrat@example.test', password: 'PasswordContrat123!' };
    const login = record('POST /api/auth/login', loginBody, await call(base, 'POST', '/api/auth/login', loginBody));
    let cookie = login.cookie;

    // Mise à jour utilisateur
    const userBefore = await socle.store.within(userId, () => socle.stateOf({ userId }).users[userId]);
    const updateUserBody = { expectedRevision: userBefore.revision, label: 'Contrat Admin Maj' };
    record('PUT /api/users/:id', updateUserBody, await call(base, 'PUT', `/api/users/${userId}`, updateUserBody, cookie));

    // --- 2. Core (projets & tâches) ---
    const createPrjBody = { requestKey: 'contrat-prj-1', title: 'Projet Contrat', description: 'Vérification', priority: 'medium', startDate: '2026-11-01', dueDate: '2026-12-01' };
    const createdPrj = record('POST /api/projects', createPrjBody, await call(base, 'POST', '/api/projects', createPrjBody, cookie));
    const projectId = createdPrj.body.project.id;

    const updatePrjBody = { expectedRevision: createdPrj.body.project.revision, title: 'Projet Contrat Maj', priority: 'high' };
    record('PUT /api/projects/:id', updatePrjBody, await call(base, 'PUT', `/api/projects/${projectId}`, updatePrjBody, cookie));

    const createTaskBody = { requestKey: 'contrat-tsk-1', projectId, title: 'Tâche Contrat', status: 'todo', startDate: '2026-11-05', dueDate: '2026-11-15', plannedHours: 2 };
    const createdTask = record('POST /api/tasks', createTaskBody, await call(base, 'POST', '/api/tasks', createTaskBody, cookie));
    const taskId = createdTask.body.task.id;

    const updateTaskBody = { expectedRevision: createdTask.body.task.revision, status: 'doing', spentHours: 1 };
    const updatedTask = record('PUT /api/tasks/:id', updateTaskBody, await call(base, 'PUT', `/api/tasks/${taskId}`, updateTaskBody, cookie));

    const statusTaskBody = { expectedRevision: updatedTask.body.task.revision, status: 'done' };
    const statusTask = record('POST /api/tasks/:id/status', statusTaskBody, await call(base, 'POST', `/api/tasks/${taskId}/status`, statusTaskBody, cookie));

    const timeTaskBody = { expectedRevision: statusTask.body.task.revision, plannedHours: 3, spentHours: 2.5 };
    const timeTask = record('POST /api/tasks/:id/time', timeTaskBody, await call(base, 'POST', `/api/tasks/${taskId}/time`, timeTaskBody, cookie));

    const detachBody = { expectedRevision: timeTask.body.task.revision };
    const detached = record('POST /api/tasks/:id/detach', detachBody, await call(base, 'POST', `/api/tasks/${taskId}/detach`, detachBody, cookie));

    const attachBody = { expectedRevision: detached.body.task.revision, projectId };
    record('POST /api/tasks/:id/attach', attachBody, await call(base, 'POST', `/api/tasks/${taskId}/attach`, attachBody, cookie));

    // --- 3. BPM (cycle, opérations, postes, plafonds, patrimoine, cap combiné, objectifs, projets de la vie, clôture) ---
    const comp = await socle.store.within(userId, () => Object.values(socle.stateOf({ userId }).bpmCompositions).find((c) => c.userId === userId));
    const cycleLink = await socle.store.within(userId, () => Object.values(socle.stateOf({ userId }).cycleLinks).find((c) => c.budgetId === comp.budgetId));
    const cycleBody = { expectedRevision: cycleLink.revision, anchorDay: 1, startDate: '2026-10-01' };
    record('PUT /api/mon-projet-de-vie/cycle', cycleBody, await call(base, 'PUT', '/api/mon-projet-de-vie/cycle', cycleBody, cookie));

    // Désactiver temporairement le verrou du cycle suivant pour tester les opérations sur la période courante.
    const lockParam = (await call(base, 'GET', '/api/admin/parameters/bpm.verrouCycleSuivant', undefined, cookie)).body;
    await call(base, 'PUT', '/api/admin/parameters/bpm.verrouCycleSuivant', { expectedRevision: lockParam.revision, value: false, note: 'Contrat' }, cookie);

    const previewOpBody = { direction: 'charge', label: 'Aperçu', amount: 30, date: '2026-10-12', costCenterRef: 'std:alimentation', settled: false };
    record('POST /api/mon-projet-de-vie/operations/preview', previewOpBody, await call(base, 'POST', '/api/mon-projet-de-vie/operations/preview', previewOpBody, cookie));

    const createOpBody = { requestKey: 'contrat-op-1', direction: 'charge', label: 'Courses contrat', amount: 42.5, date: '2026-10-10', costCenterRef: 'std:alimentation', settled: false };
    const createdOp = record('POST /api/mon-projet-de-vie/operations', createOpBody, await call(base, 'POST', '/api/mon-projet-de-vie/operations', createOpBody, cookie));
    const opId = createdOp.body.operation.id;

    const updateOpBody = { expectedRevision: createdOp.body.operation.revision, label: 'Courses contrat maj', amount: 45, settled: true, realizedDate: '2026-10-10' };
    const updatedOp = record('PUT /api/mon-projet-de-vie/operations/:id', updateOpBody, await call(base, 'PUT', `/api/mon-projet-de-vie/operations/${opId}`, updateOpBody, cookie));

    const realizeBody = { expectedRevision: updatedOp.body.operation.revision, realizedAmount: 45, realizedDate: '2026-10-10' };
    const realized = record('POST /api/mon-projet-de-vie/operations/:id/realize', realizeBody, await call(base, 'POST', `/api/mon-projet-de-vie/operations/${opId}/realize`, realizeBody, cookie));

    const cancelRealizeBody = { expectedRevision: realized.body.operation.revision };
    const unRealized = record('POST /api/mon-projet-de-vie/operations/:id/cancel-realization', cancelRealizeBody, await call(base, 'POST', `/api/mon-projet-de-vie/operations/${opId}/cancel-realization`, cancelRealizeBody, cookie));

    await call(base, 'POST', `/api/mon-projet-de-vie/operations/${opId}/realize`, { expectedRevision: unRealized.body.operation.revision, realizedAmount: 45, realizedDate: '2026-10-10' }, cookie);

    // Poste personnalisé + plafonds
    const ccBody = { requestKey: 'contrat-cc-1', label: 'Poste contrat', direction: 'charge' };
    record('POST /api/mon-projet-de-vie/cost-centers', ccBody, await call(base, 'POST', '/api/mon-projet-de-vie/cost-centers', ccBody, cookie));

    const capsPreviewBody = { direction: 'charge', cadence: 'once', amount: 50, date: '2026-10-12', costCenterRef: 'std:alimentation' };
    record('POST /api/mon-projet-de-vie/caps/preview', capsPreviewBody, await call(base, 'POST', '/api/mon-projet-de-vie/caps/preview', capsPreviewBody, cookie));

    const budgetBefore = await socle.store.within(userId, () => socle.stateOf({ userId }).budgets[comp.budgetId]);
    const capsBody = { expectedRevision: budgetBefore.revision, caps: { 'std:alimentation': 600 } };
    record('PUT /api/mon-projet-de-vie/caps', capsBody, await call(base, 'PUT', '/api/mon-projet-de-vie/caps', capsBody, cookie));

    // Patrimoine & cap combiné (vision)
    const patBefore = await socle.store.within(userId, () => socle.stateOf({ userId }).patrimoines[comp.patrimoineId]);
    const patBody = { expectedRevision: patBefore.revision, objective: 25000 };
    record('PUT /api/mon-projet-de-vie/patrimoine', patBody, await call(base, 'PUT', '/api/mon-projet-de-vie/patrimoine', patBody, cookie));

    const visionBody = { expectedRevision: comp.revision, savingsTargetPerCycle: 500 };
    record('PUT /api/mon-projet-de-vie/vision', visionBody, await call(base, 'PUT', '/api/mon-projet-de-vie/vision', visionBody, cookie));

    // Objectifs datés
    const createGoalBody = { requestKey: 'contrat-goal-1', label: 'Objectif contrat', type: 'achat', date: '2030-06-01', targetToday: 5000 };
    const createdGoal = record('POST /api/mon-projet-de-vie/goals', createGoalBody, await call(base, 'POST', '/api/mon-projet-de-vie/goals', createGoalBody, cookie));
    const goalId = createdGoal.body.goal.id;
    const updateGoalBody = { expectedRevision: createdGoal.body.goal.revision, label: 'Objectif contrat maj', targetToday: 5500 };
    record('PUT /api/mon-projet-de-vie/goals/:id', updateGoalBody, await call(base, 'PUT', `/api/mon-projet-de-vie/goals/${goalId}`, updateGoalBody, cookie));

    // Projet de la vie + enveloppe
    const lpBody = { requestKey: 'contrat-lp-1', name: 'Voyage contrat', tasks: [{ title: 'Billets' }] };
    const createdLp = record('POST /api/mon-projet-de-vie/life-projects', lpBody, await call(base, 'POST', '/api/mon-projet-de-vie/life-projects', lpBody, cookie));
    const lpBudgetId = createdLp.body.budgetId ?? createdLp.body.budget?.id;
    const lpBudget = await socle.store.within(userId, () => socle.stateOf({ userId }).budgets[lpBudgetId]);
    const allocBody = { expectedRevision: lpBudget.revision, amount: 1500, date: '2026-10-05' };
    record('PUT /api/mon-projet-de-vie/project-budgets/:id/allocation', allocBody, await call(base, 'PUT', `/api/mon-projet-de-vie/project-budgets/${lpBudgetId}/allocation`, allocBody, cookie));

    // Clôture de la période 2026-10
    const closingBody = { periodKey: '2026-10', requestKey: 'contrat-close-2026-10' };
    record('POST /api/mon-projet-de-vie/closing/finalize', closingBody, await call(base, 'POST', '/api/mon-projet-de-vie/closing/finalize', closingBody, cookie));

    // --- 4. Calendar ---
    const calPrefBody = { display: { view: 'month', perCell: 3 } };
    record('PUT /api/calendar/:id/preferences', calPrefBody, await call(base, 'PUT', '/api/calendar/noyau/preferences', calPrefBody, cookie));

    const calFmtBody = { formats: [{ id: 'perso-compact', label: 'Compact', layout: 'pastille', fields: ['status'], perCell: 2 }] };
    record('PUT /api/calendar/formats', calFmtBody, await call(base, 'PUT', '/api/calendar/formats', calFmtBody, cookie));

    // --- 5. Navigation ---
    const navBody = { expectedRevision: 0, value: { version: 1, scopes: {} } };
    record('PUT /api/navigation/settings', navBody, await call(base, 'PUT', '/api/navigation/settings', navBody, cookie));

    // --- 6. Administration & Réglages ---
    const paramBody = { expectedRevision: 0, value: 1, note: 'Contrat additif' };
    const paramRes = record('PUT /api/admin/parameters/:key', paramBody, await call(base, 'PUT', '/api/admin/parameters/format.pourcentage.decimales', paramBody, cookie));

    const paramResetBody = { expectedRevision: paramRes.body.parameter.revision, note: 'Retour origine' };
    record('POST /api/admin/parameters/:key/reset', paramResetBody, await call(base, 'POST', '/api/admin/parameters/format.pourcentage.decimales/reset', paramResetBody, cookie));

    const snapBody = { label: 'Point contrat' };
    record('POST /api/admin/reglages/points', snapBody, await call(base, 'POST', '/api/admin/reglages/points', snapBody, cookie));

    const rightsBody = { expectedRevision: 0, familles: { formats: 'voir' } };
    record('PUT /api/admin/reglages/droits/:userId', rightsBody, await call(base, 'PUT', `/api/admin/reglages/droits/${memberId}`, rightsBody, cookie));

    const prefBody = { value: '.', expectedRevision: 0 };
    record('PUT /api/reglages/preferences/:key', prefBody, await call(base, 'PUT', '/api/reglages/preferences/format.separateur.decimal', prefBody, cookie));

    const prefResetBody = { at: new Date().toISOString() };
    record('POST /api/reglages/preferences/restaurer', prefResetBody, await call(base, 'POST', '/api/reglages/preferences/restaurer', prefResetBody, cookie));

    // --- 7. Applications autonomes (PRINCE2) ---
    const aaList = socle.registry.modules.get('applications')?.applications ?? [];
    const aaApp = aaList.find((a) => a.regles)?.application ?? aaList[0]?.application;
    if (aaApp) {
      const aaInstBody = { declencheur: 'creation_projet', coreProjectId: projectId };
      record('POST /api/aa/:app/instanciation', aaInstBody, await call(base, 'POST', `/api/aa/${aaApp}/instanciation`, aaInstBody, cookie));
    }

    // --- 7b. Financement transverse (zone FN_ · 12 routes d'écriture) ---
    const fnCreateBody = { requestKey: 'contrat-fn-env-1', targetType: 'generic', amount: 1000, fundingSource: 'cycle' };
    const fnCreated = record('POST /api/financement/envelopes', fnCreateBody, await call(base, 'POST', '/api/financement/envelopes', fnCreateBody, cookie));
    const fnEnvId = fnCreated.body.envelope.id;

    const fnUpdateBody = { expectedRevision: fnCreated.body.envelope.revision, amount: 1200, fundingSource: 'cycle' };
    const fnUpdated = record('PUT /api/financement/envelopes/:id', fnUpdateBody, await call(base, 'PUT', `/api/financement/envelopes/${fnEnvId}`, fnUpdateBody, cookie));

    const fnReqBody = { requestKey: 'contrat-fn-req-1', requesterType: 'part', requesterId: 'p_contrat', amount: 1500 };
    const fnReq = record('POST /api/financement/envelopes/:id/requests', fnReqBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/requests`, fnReqBody, cookie));

    const fnDecReqBody = { expectedRevision: fnReq.body.request.revision, decision: 'approve' };
    const fnDecReq = record('POST /api/financement/requests/:id/decide', fnDecReqBody, await call(base, 'POST', `/api/financement/requests/${fnReq.body.request.id}/decide`, fnDecReqBody, cookie));

    // Refuser le dépassement lié à la demande pour libérer la création d'un dépassement direct, puis l'approuver et le facturer.
    await call(base, 'POST', `/api/financement/overruns/${fnDecReq.body.overrun.id}/decide`, { expectedRevision: fnDecReq.body.overrun.revision, decision: 'refuse' }, cookie);

    const fnOvrBody = { requestKey: 'contrat-fn-ovr-1', reason: 'reglement', amount: 150, note: 'Contrat' };
    const fnOvr = record('POST /api/financement/envelopes/:id/overruns', fnOvrBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/overruns`, fnOvrBody, cookie));

    const fnDecOvrBody = { expectedRevision: fnOvr.body.overrun.revision, decision: 'approve' };
    record('POST /api/financement/overruns/:id/decide', fnDecOvrBody, await call(base, 'POST', `/api/financement/overruns/${fnOvr.body.overrun.id}/decide`, fnDecOvrBody, cookie));

    const fnBillBody = { envelopeId: fnEnvId, requestKey: 'contrat-fn-bill-1' };
    const prevToday = process.env.SOCLE_TODAY;
    process.env.SOCLE_TODAY = '2099-01-15';
    try {
      record('POST /api/financement/overruns/bill', fnBillBody, await call(base, 'POST', '/api/financement/overruns/bill', fnBillBody, cookie));
    } finally {
      if (prevToday === undefined) delete process.env.SOCLE_TODAY;
      else process.env.SOCLE_TODAY = prevToday;
    }

    const fnAfterBill = (await call(base, 'GET', `/api/financement/envelopes/${fnEnvId}`, undefined, cookie)).body.envelope;

    const fnRetBody = { expectedRevision: fnAfterBill.revision, sourceType: 'part', sourceId: 'p_contrat', label: 'Retour contrat', amount: 80, cadence: 'once' };
    const fnRet = record('PUT /api/financement/envelopes/:id/returns', fnRetBody, await call(base, 'PUT', `/api/financement/envelopes/${fnEnvId}/returns`, fnRetBody, cookie));

    const fnTrigBody = { expectedRevision: fnRet.body.returnItem.revision, createdEntryType: 'externalIncome', createdEntryId: 'ext_contrat_1' };
    record('POST /api/financement/returns/:id/trigger', fnTrigBody, await call(base, 'POST', `/api/financement/returns/${fnRet.body.returnItem.id}/trigger`, fnTrigBody, cookie));

    const fnAbandonBody = { expectedRevision: fnAfterBill.revision, reason: 'Contrat abandon' };
    const fnAbandoned = record('POST /api/financement/envelopes/:id/abandon', fnAbandonBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/abandon`, fnAbandonBody, cookie));

    const fnResumeBody = { expectedRevision: fnAbandoned.body.envelope.revision };
    const fnResumed = record('POST /api/financement/envelopes/:id/resume', fnResumeBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/resume`, fnResumeBody, cookie));

    const fnReleaseBody = { expectedRevision: fnResumed.body.envelope.revision };
    const fnReleased = record('POST /api/financement/envelopes/:id/release', fnReleaseBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/release`, fnReleaseBody, cookie));

    const fnCloseBody = { expectedRevision: fnReleased.body.envelope.revision };
    record('POST /api/financement/envelopes/:id/close', fnCloseBody, await call(base, 'POST', `/api/financement/envelopes/${fnEnvId}/close`, fnCloseBody, cookie));

    await crochets.suite?.({ socle, base, cookie, userId, memberId, projectId, taskId, fnEnvId, aaApp, call });

    // --- 8. Auth credentials & logout (sur session dédiée) ---
    const credsBody = { email: 'contrat@example.test', currentPassword: 'PasswordContrat123!', password: 'PasswordContrat456!' };
    const credsRes = record('POST /api/auth/credentials', credsBody, await call(base, 'POST', '/api/auth/credentials', credsBody, cookie));
    cookie = credsRes.cookie ?? cookie;

    const logoutBody = {};
    record('POST /api/auth/logout', logoutBody, await call(base, 'POST', '/api/auth/logout', logoutBody, cookie));

    await crochets.fin?.({ socle, base, userId, call, identifiants: { email: credsBody.email, password: credsBody.password } });

    return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  } finally {
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await fermerPontsLive2iam();
    if (pool2iam && schema2iam) {
      await pool2iam.query(`DROP SCHEMA IF EXISTS "${schema2iam}" CASCADE`).catch(() => {});
      await pool2iam.end().catch(() => {});
    }
    for (const s of Object.values(moteurs)) await s.close();
    await socle.close();
    await essai.supprimer();
  }
}
