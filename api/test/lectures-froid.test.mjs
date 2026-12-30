// Non-régression : toutes les routes GET du socle doivent répondre sans erreur `LOTS_ABSENTS` à froid
// (cache de partition vidé avant chaque requête, comme juste après un redémarrage serveur).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { camille, key, makeSocle, operation } from './helpers.mjs';

const chubResolver = createChubClient({ base: 'http://localhost', catalogue: CHUB_CATALOGUE });

function httpGet(handler, userId, url) {
  const { entry, entree, contexte } = chubResolver.resoudreRoute('GET', url);
  const rawBody = JSON.stringify({
    demande: entry.demande,
    ...(Object.keys(entree).length ? { entree } : {}),
    ...(Object.keys(contexte).length ? { contexte } : {}),
  });
  const chunk = Buffer.from(rawBody, 'utf8');
  return new Promise((resolve) => {
    const req = {
      method: 'POST',
      url: '/api/chub/demande',
      headers: {
        host: 'localhost',
        'content-type': 'application/json',
        'content-length': String(chunk.length),
        ...(userId ? { 'x-user-id': userId } : {}),
      },
      [Symbol.asyncIterator]: async function* () { yield chunk; },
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
      const prj = await socle.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key('prj'), title: 'Projet test', amount: 1000 });
      await socle.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key('tsk'), projectId: prj.coreProjectId, title: 'Tâche 1', plannedHours: 5 });
      await socle.modules.patrimoine.createGoal(ctx, { requestKey: key('goal'), label: 'Réserve', type: 'securite', date: '2028-01-01', targetToday: 5000 });
      await socle.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key('clo'), periodKey: '2026-08' });

      // Budget Famille : ses pages demandent un foyer, tenu ici par ce même profil.
      await socle.modules.famille.foyer.creer({ ...ctx, acteurId: ctx.userId }, {
        requestKey: key('foy'), nom: 'Foyer test', demarrage: '2026-10-01', ancrage: 1, cle: 'parts_egales', argentDePoche: false, pilote: { nom: 'Camille', revenuMensuel: 2500 },
      });

      const routes = [];
      for (const mod of socle.registry.modules.values()) {
        for (const [method, path] of socle.routesOf(mod)) {
          if (method !== 'GET' || path.includes(':')) continue;
          if (path === '/api/om/export.zip' || path.includes('/export.') || path === '/api/mon-projet-de-vie/closures/preview' || path === '/api/famille/photos/comparaison' || path === '/api/famille/calendrier') continue;
          routes.push(path);
        }
      }
      routes.push(
        '/api/mon-projet-de-vie/bilans/2026-08',
        '/api/famille/calendrier?debut=2026-11-01&fin=2026-11-30',
        '/api/mon-projet-de-vie/bilans/current',
        '/api/mon-projet-de-vie/dashboard?period=2026-08',
        '/api/mon-projet-de-vie/dashboard?period=2026-11',
        '/api/mon-projet-de-vie/summary?period=2026-08',
        '/api/mon-projet-de-vie/register?period=2026-08',
        '/api/mon-projet-de-vie/register?period=2026-11',
        '/api/mon-projet-de-vie/events?period=2026-08',
        '/api/mon-projet-de-vie/directives?period=2026-08',
        '/api/mon-projet-de-vie/impact?period=2026-08',
        '/api/mon-projet-de-vie/closing?period=2026-09',
        '/api/mon-projet-de-vie/life-management?period=2026-08',
        '/api/mon-projet-de-vie/life-management?period=2026-11',
        '/api/mon-projet-de-vie/figures/bpm.resultatPeriode?period=2026-08',
        '/api/mon-projet-de-vie/centers/std%3Aalimentation?period=2026-11',
        `/api/mon-projet-de-vie/projects/${prj.coreProjectId}`,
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

      // Enchaînement mutation → lecture immédiate à froid sur les pages clés.
      await operation(socle, ctx, { budgetId: bundle.budgetId, direction: 'charge', label: 'Achat post-mutation', amount: 42, date: '2026-11-03', costCenterRef: 'std:alimentation' });
      for (const url of ['/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo']) {
        socle.store.parts.clear();
        const res = await httpGet(handler, bundle.userId, url);
        assert.equal(res.status, 200, `Post-mutation à froid en échec sur ${url} : ${JSON.stringify(res.body)}`);
      }
    } finally {
      await handler.close();
    }
  });

  it('mode strict en test (LOTS_ABSENTS) vs rattrapage défensif en exploitation (SOCLE_LOTS_STRICT=0)', async () => {
    const { socle } = await makeSocle();
    const { ctx, bundle } = await camille(socle);
    const prev = process.env.SOCLE_LOTS_STRICT;
    try {
      // En mode strict (défaut en test) : lire un lot non préparé pour un écran inconnu lève LOTS_ABSENTS.
      process.env.SOCLE_LOTS_STRICT = '1';
      socle.store.parts.clear();
      await assert.rejects(
        () => socle.store.within(bundle.userId, () => socle.lecture(socle.stateOf(ctx), 'tasks'), { screens: '/api/inconnu-strict' }),
        (err) => err?.code === 'LOTS_ABSENTS' && err?.details?.lecture === 'tasks',
      );

      // En mode exploitation (SOCLE_LOTS_STRICT=0) : le lot manquant est rattrapé sans 500.
      process.env.SOCLE_LOTS_STRICT = '0';
      socle.store.parts.clear();
      const lot = await socle.store.within(bundle.userId, () => socle.lecture(socle.stateOf(ctx), 'tasks'), { screens: '/api/inconnu-prod' });
      assert.equal(lot.nom, 'tasks');
    } finally {
      if (prev === undefined) delete process.env.SOCLE_LOTS_STRICT;
      else process.env.SOCLE_LOTS_STRICT = prev;
    }
  });

  it('le flux SSE CHUB /api/chub/flux annonce buildId dans l’évènement ready', async () => {
    const { socle } = await makeSocle();
    const { bundle } = await camille(socle);
    const handler = createHttpHandler(socle, { authMode: 'local', buildId: 'build-test-v3plus' });
    try {
      const readyPayload = await new Promise((resolve, reject) => {
        const listeners = new Map();
        const req = {
          method: 'GET',
          url: `/api/chub/flux?user=${encodeURIComponent(bundle.userId)}`,
          headers: { host: 'localhost', 'x-user-id': bundle.userId },
          on(ev, fn) { listeners.set(ev, fn); },
          once(ev, fn) { listeners.set(ev, fn); },
        };
        const res = {
          setHeader() {},
          writeHead() {},
          write(chunk) {
            const m = /event: ready\ndata: (\{.*\})/.exec(String(chunk));
            if (m) {
              listeners.get('close')?.();
              resolve(JSON.parse(m[1]));
            }
          },
          end() {},
        };
        Promise.resolve(handler(req, res)).catch(reject);
      });
      assert.equal(readyPayload.buildId, 'build-test-v3plus');
      assert.equal(typeof readyPayload.revision, 'number');
    } finally {
      await handler.close();
    }
  });
});
