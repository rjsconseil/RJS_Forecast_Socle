// Photo exécutable des contrats d'écriture (POST/PUT) de l'API :
// exécute les 10 routes d'écriture critiques contre un socle éphémère afin de vérifier qu'aucun champ
// accepté en entrée (`requestFields`) ni aucun champ renvoyé (`responseFields`) n'est retiré ou renommé.
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createHttpHandler } from '../src/http.mjs';
import { cheminsDesChamps } from './contrat-additif.mjs';

const sorted = (set) => [...set].sort();

async function call(base, method, path, body, cookie) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return {
    status: res.status,
    cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null,
    body: text ? JSON.parse(text) : null,
  };
}

/** Exécute les routes POST/PUT critiques et capture `{ status, requestFields, responseFields }`. */
export async function apiWriteContracts() {
  const dir = await mkdtemp(join(tmpdir(), 'socle-ecritures-'));
  const dataFile = join(dir, 'store.sqlite');
  const socle = await createSocle({ dataFile, modules: SOCLE_MODULES, dataEngine: 'sqlite' });
  const handler = createHttpHandler(socle, { dataFile, authMode: 'required' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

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
    // 1. POST /api/auth/register
    const regBody = {
      requestKey: 'contrat-reg-1',
      label: 'Contrat Admin',
      userType: 'individuel',
      openingStock: 1000,
      email: 'contrat@example.test',
      password: 'PasswordContrat123!',
    };
    const reg = record('POST /api/auth/register', regBody, await call(base, 'POST', '/api/auth/register', regBody));
    const userId = reg.body.userId;

    // Promouvoir en admin pour couvrir aussi PUT /api/navigation/settings et PUT /api/admin/parameters/:key.
    const [cred] = await socle.store.findBy('credentials', 'login', 'contrat@example.test', { unique: true });
    await socle.store.mutate((draft) => {
      draft.credentials[cred.id].role = 'admin';
      draft.credentials[cred.id].revision += 1;
      return { value: null };
    }, { partition: userId });

    // 2. POST /api/auth/login
    const loginBody = { email: 'contrat@example.test', password: 'PasswordContrat123!' };
    const login = record('POST /api/auth/login', loginBody, await call(base, 'POST', '/api/auth/login', loginBody));
    const cookie = login.cookie;

    // 3. POST /api/projects
    const createPrjBody = { requestKey: 'contrat-prj-1', title: 'Projet Contrat', description: 'Vérification', priority: 'medium', startDate: '2026-11-01', dueDate: '2026-12-01' };
    const createdPrj = record('POST /api/projects', createPrjBody, await call(base, 'POST', '/api/projects', createPrjBody, cookie));
    const projectId = createdPrj.body.project.id;

    // 4. PUT /api/projects/:id
    const updatePrjBody = { expectedRevision: createdPrj.body.project.revision, title: 'Projet Contrat Maj', priority: 'high' };
    record('PUT /api/projects/:id', updatePrjBody, await call(base, 'PUT', `/api/projects/${projectId}`, updatePrjBody, cookie));

    // 5. POST /api/tasks
    const createTaskBody = { requestKey: 'contrat-tsk-1', projectId, title: 'Tâche Contrat', status: 'todo', startDate: '2026-11-05', dueDate: '2026-11-15', plannedHours: 2 };
    const createdTask = record('POST /api/tasks', createTaskBody, await call(base, 'POST', '/api/tasks', createTaskBody, cookie));
    const taskId = createdTask.body.task.id;

    // 6. PUT /api/tasks/:id
    const updateTaskBody = { expectedRevision: createdTask.body.task.revision, status: 'doing', spentHours: 1 };
    record('PUT /api/tasks/:id', updateTaskBody, await call(base, 'PUT', `/api/tasks/${taskId}`, updateTaskBody, cookie));

    // 7. POST /api/bpm/operations
    const createOpBody = { requestKey: 'contrat-op-1', direction: 'charge', label: 'Courses contrat', amount: 42.5, date: '2026-11-10', costCenterRef: 'std:alimentation', settled: false };
    const createdOp = record('POST /api/bpm/operations', createOpBody, await call(base, 'POST', '/api/bpm/operations', createOpBody, cookie));
    const opId = createdOp.body.operation.id;

    // 8. PUT /api/bpm/operations/:id
    const updateOpBody = { expectedRevision: createdOp.body.operation.revision, label: 'Courses contrat maj', amount: 45, settled: true, realizedDate: '2026-11-10' };
    record('PUT /api/bpm/operations/:id', updateOpBody, await call(base, 'PUT', `/api/bpm/operations/${opId}`, updateOpBody, cookie));

    // 9. PUT /api/navigation/settings
    const navBody = { expectedRevision: 0, value: { version: 1, scopes: {} } };
    record('PUT /api/navigation/settings', navBody, await call(base, 'PUT', '/api/navigation/settings', navBody, cookie));

    // 10. PUT /api/admin/parameters/:key
    const paramBody = { expectedRevision: 0, value: 1, note: 'Contrat additif' };
    record('PUT /api/admin/parameters/:key', paramBody, await call(base, 'PUT', '/api/admin/parameters/format.pourcentage.decimales', paramBody, cookie));

    return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  } finally {
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await rm(dir, { recursive: true, force: true });
  }
}
