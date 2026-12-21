// Non-régression : toutes les routes GET du socle doivent répondre sans erreur `LOTS_ABSENTS` à froid
// (cache de partition vidé avant chaque requête, comme juste après un redémarrage serveur).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { camille, key, makeSocle, operation } from './helpers.mjs';

function httpGet(handler, userId, url) {
  return new Promise((resolve) => {
    const req = {
      method: 'GET',
      url,
      headers: { host: 'localhost', ...(userId ? { 'x-user-id': userId } : {}) },
      [Symbol.asyncIterator]: async function* () {},
      on() {},
    };
    let status = 200;
    const res = {
      setHeader() {},
      writeHead(code) { status = code; },
      end(data = '') {
        let body = null;
        try { body = data ? JSON.parse(data) : null; } catch { body = data; }
        resolve({ status, body });
      },
    };
    handler(req, res);
  });
}

describe('Lectures nommées à froid (zéro LOTS_ABSENTS sur cache partition vide)', () => {
  it('chaque route GET BPM, calendrier et socle réussit sur un profil peuplé avec cache vidé avant chaque appel', async () => {
    const { socle } = await makeSocle();
    const handler = createHttpHandler(socle, { authMode: 'local' });
    try {
      // Profil complet : cycle mensuel depuis 2026-08, période close (2026-08), cycle courant (2026-11),
      // opérations réalisées et prévues, récurrence, plafond, projet financé avec tâche, objectif patrimoine.
      const { ctx, bundle } = await camille(socle);
      await socle.modules.budget.setCaps(ctx, bundle.budgetId, { caps: { 'std:alimentation': 400 }, expectedRevision: 1 });
      await operation(socle, ctx, { budgetId: bundle.budgetId, direction: 'income', label: 'Salaire août', amount: 2500, date: '2026-08-05', costCenterRef: 'std:salaires' });
      await operation(socle, ctx, { budgetId: bundle.budgetId, direction: 'charge', label: 'Courses août', amount: 300, date: '2026-08-10', costCenterRef: 'std:alimentation' });
      await operation(socle, ctx, { budgetId: bundle.budgetId, direction: 'charge', label: 'Courses nov', amount: 200, date: '2026-11-02', costCenterRef: 'std:alimentation' });
      await socle.modules.budget.createRecurrence(ctx, {
        requestKey: key('rec'), budgetId: bundle.budgetId, direction: 'charge', label: 'Loyer', amount: 800, cadence: 'monthly', firstDate: '2026-11-01', costCenterRef: 'std:logement',
      });
      const prj = await socle.modules.bpm.projects.createProject(ctx, { requestKey: key('prj'), title: 'Projet test', amount: 1000 });
      await socle.modules.bpm.projects.createTask(ctx, { requestKey: key('tsk'), projectId: prj.coreProjectId, title: 'Tâche 1', plannedHours: 5 });
      await socle.modules.patrimoine.createGoal(ctx, { requestKey: key('goal'), label: 'Réserve', type: 'securite', date: '2028-01-01', targetToday: 5000 });
      await socle.modules.bpm.closePeriod(ctx, { requestKey: key('clo'), periodKey: '2026-08' });

      const routes = [];
      for (const mod of socle.registry.modules.values()) {
        for (const [method, path] of socle.routesOf(mod)) {
          if (method !== 'GET' || path.includes(':')) continue;
          if (path === '/api/om/export.zip' || path === '/api/bpm/closures/preview') continue;
          routes.push(path);
        }
      }
      routes.push(
        '/api/bpm/bilans/2026-08',
        '/api/bpm/bilans/current',
        `/api/bpm/projects/${prj.coreProjectId}`,
        '/api/calendar/budgetPatrimoine?from=2026-08-01&to=2026-11-30',
        '/api/calendar/noyau?from=2026-08-01&to=2026-11-30',
        '/api/calendar/patrimoine?from=2026-08-01&to=2026-11-30',
      );

      const echecs = [];
      for (const url of routes) {
        socle.store.parts.clear();
        const res = await httpGet(handler, bundle.userId, url);
        if (res.status >= 400) echecs.push(`${res.status} ${url} -> ${JSON.stringify(res.body)}`);
      }
      assert.deepEqual(echecs, [], `Routes en échec à froid :\n${echecs.join('\n')}`);
    } finally {
      await handler.close();
    }
  });
});
