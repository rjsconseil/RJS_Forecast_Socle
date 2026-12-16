// Garde-fou CI PostgreSQL (DEC-05 / Palier 2) : garantit que toutes les collections produites par le site
// ont leurs colonnes déclarées dans `api/src/socle/data/engines/pg-schema.mjs` (zéro ALTER TABLE à chaud).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createHttpHandler } from '../src/http.mjs';
import { declaredColumnsOf } from '../src/socle/data/engines/pg-schema.mjs';
import { needsColumns, requiredFields } from '../src/socle/data/engines/pg-payload.mjs';

test('pg-schema : zéro colonne manquante ou type incompatible sur les collections créées par les flux critiques', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pg-schema-sync-'));
  const dataFile = join(dir, 'sync.sqlite');
  const socle = await createSocle({ dataFile, modules: SOCLE_MODULES, engine: 'sqlite' });
  const handler = createHttpHandler(socle, { dataFile, authMode: 'required' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, cookie) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: base,
        ...(cookie ? { cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null, body: await res.json().catch(() => null) };
  };

  try {
    // 1. Inscription + promotion admin
    const reg = await call('POST', '/api/auth/register', {
      requestKey: 'pg-sync-reg-1', label: 'Schema Sync', userType: 'individuel',
      openingStock: 100000, email: 'pgsync@example.test', password: 'PasswordSync123!',
    });
    assert.equal(reg.status, 201);
    const cookie = reg.cookie;
    const [cred] = await socle.store.findBy('credentials', 'login', 'pgsync@example.test', { unique: true });
    await socle.store.mutate((d) => { d.credentials[cred.id].role = 'admin'; d.credentials[cred.id].revision += 1; return { value: null }; }, { partition: reg.body.userId });

    // 2. Exercer chaque famille de collection (préférences, calendrier, budget, opérations, récurrences, projets, tâches, patrimoine, admin)
    await call('PUT', '/api/reglages/preferences/format.separateur.decimal', { value: '.', expectedRevision: 0 }, cookie);
    await call('PUT', '/api/calendar/preferences', { calendar: 'noyau', display: { weekStartsOn: 1 } }, cookie);
    await call('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 1, expectedRevision: 0 }, cookie);
    await call('POST', '/api/admin/reglages/points', { label: 'Point sync' }, cookie);
    await call('PUT', `/api/admin/reglages/droits/${reg.body.userId}`, { expectedRevision: 0, familles: { formats: 'voir' } }, cookie);

    const summary = await call('GET', '/api/bpm/summary', undefined, cookie);
    const budgetId = summary.body?.composition?.budgetId ?? summary.body?.budget?.id;
    const patId = summary.body?.composition?.patrimoineId ?? summary.body?.patrimoine?.id;
    if (budgetId) {
      const cc = await call('POST', '/api/budget/cost-centers', { requestKey: 'sync-cc-1', label: 'Poste Sync', direction: 'expense' }, cookie);
      const ccId = cc.body?.costCenterId ?? null;
      const cat = ccId ? await call('POST', '/api/budget/categories', { requestKey: 'sync-cat-1', label: 'Cat Sync', costCenterRef: ccId }, cookie) : null;
      await call('POST', '/api/budget/operations', {
        requestKey: 'sync-op-1', budgetId, label: 'Op Sync', direction: 'expense', amountCents: 1500,
        date: new Date().toISOString().slice(0, 10), ...(ccId ? { costCenterId: ccId } : {}), ...(cat?.body?.category?.id ? { categoryId: cat.body.category.id } : {}),
      }, cookie);
      await call('POST', '/api/budget/recurrences', {
        requestKey: 'sync-rec-1', budgetId, label: 'Rec Sync', direction: 'expense', amountCents: 2000,
        frequency: 'monthly', firstDate: new Date().toISOString().slice(0, 10), ...(ccId ? { costCenterId: ccId } : {}),
      }, cookie);
    }
    const proj = await call('POST', '/api/projects', { requestKey: 'sync-proj-1', title: 'Projet Sync', description: 'Test' }, cookie);
    if (proj.body?.project?.id) {
      await call('POST', `/api/projects/${proj.body.project.id}/tasks`, { requestKey: 'sync-task-1', title: 'Tâche Sync' }, cookie);
    }
    if (patId) {
      await call('POST', `/api/patrimoine/${patId}/capitalizations`, { requestKey: 'sync-cap-1', amountCents: 5000, date: new Date().toISOString().slice(0, 10), label: 'Cap Sync' }, cookie);
      await call('POST', `/api/patrimoine/${patId}/goals`, { requestKey: 'sync-goal-1', title: 'Objectif Sync', targetCents: 200000, targetDate: '2027-12-31' }, cookie);
    }

    // 3. Vérifier chaque collection populée contre pg-schema.mjs
    const state = socle.state;
    const drifts = [];
    for (const collection of socle.store.collections) {
      const objects = Object.values(state[collection] ?? {});
      if (!objects.length) continue;
      const declared = declaredColumnsOf(collection);
      const schema = {
        names: new Set(declared.keys()),
        fields: new Map([...declared].map(([k, type]) => [k, { col: k, type }])),
      };
      const req = requiredFields(objects);
      if (needsColumns(schema, req)) {
        const missing = [...req.entries()].filter(([k, t]) => {
          const cur = declared.get(k);
          return !cur || (t && cur !== 'jsonb' && cur !== t);
        });
        drifts.push(`${collection}: ${missing.map(([k, t]) => `${k}(obs=${t ?? 'jsonb'}, decl=${declared.get(k) ?? 'ABSENT'})`).join(', ')}`);
      }
    }
    assert.deepEqual(drifts, [], `Dérive pg-schema.mjs détectée (déclencherait ALTER TABLE en prod) :\n${drifts.join('\n')}`);
  } finally {
    await handler.close();
    server.close();
    await socle.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
