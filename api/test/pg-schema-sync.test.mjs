// Garde-fou CI PostgreSQL (DEC-05 / Palier 2) : garantit que toutes les collections produites par le site
// ont leurs colonnes déclarées dans `base-de-donnees/schema/declarations.mjs` (le site ne crée jamais de colonne :
// un champ non déclaré serait refusé à l'écriture).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { socleEssai } from './helpers.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { planDInstallation } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { missingColumns, requiredFields } from '../../m_moteur/api/m_storage/m_payload.mjs';

test('pg-schema : zéro colonne manquante ou type incompatible sur les collections créées par les flux critiques', async () => {
  const socle = await socleEssai();
  const handler = createHttpHandler(socle, { authMode: 'required' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  const call = async (method, path, body, cookie) => {
    const r = await chub.appelerRoute(method, path, { body, cookie });
    return { status: r.status, cookie: r.cookie, body: r.body };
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
    await call('PUT', '/api/calendar/noyau/preferences', { display: { weekStartsOn: 1 } }, cookie);
    await call('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 1, expectedRevision: 0 }, cookie);
    await call('POST', '/api/admin/reglages/points', { label: 'Point sync' }, cookie);
    await call('PUT', `/api/admin/reglages/droits/${reg.body.userId}`, { expectedRevision: 0, familles: { formats: 'voir' } }, cookie);

    const summary = await call('GET', '/api/mon-projet-de-vie/summary', undefined, cookie);
    const budgetId = summary.body?.composition?.budgetId ?? summary.body?.budget?.id;
    const patId = summary.body?.composition?.patrimoineId ?? summary.body?.patrimoine?.id;
    if (budgetId) {
      const cc = await call('POST', '/api/mon-projet-de-vie/cost-centers', { requestKey: 'sync-cc-1', label: 'Poste Sync', direction: 'charge' }, cookie);
      const ccRef = cc.body?.costCenter?.ref ?? 'std:divers';
      await call('POST', '/api/budget/operations', {
        requestKey: 'sync-op-1', budgetId, label: 'Op Sync', direction: 'charge', amount: 15,
        date: new Date().toISOString().slice(0, 10), costCenterRef: ccRef, status: 'planned',
      }, cookie);
      await call('POST', '/api/budget/recurrences', {
        requestKey: 'sync-rec-1', budgetId, label: 'Rec Sync', direction: 'charge', amount: 20,
        cadence: 'monthly', firstDate: new Date().toISOString().slice(0, 10), costCenterRef: ccRef,
      }, cookie);
    }
    const proj = await call('POST', '/api/projects', { requestKey: 'sync-proj-1', title: 'Projet Sync', description: 'Test' }, cookie);
    if (proj.body?.project?.id) {
      await call('POST', '/api/tasks', { requestKey: 'sync-task-1', projectId: proj.body.project.id, title: 'Tâche Sync' }, cookie);
    }
    if (patId) {
      await call('POST', '/api/mon-projet-de-vie/goals', { requestKey: 'sync-goal-1', label: 'Objectif Sync', type: 'achat', targetToday: 2000, date: '2027-12-31' }, cookie);
    }

    // 3. Vérifier chaque collection populée contre le plan installé (colonnes métier + métadonnées + détails normalisés)
    const planParCollection = new Map((await planDInstallation()).map((t) => [t.collection, t]));
    const state = await socle.store.within(null, () => socle.stateOf(null));
    const drifts = [];
    for (const collection of socle.store.collections) {
      const objects = Object.values(state[collection] ?? {});
      if (!objects.length) continue;
      const champs = planParCollection.get(collection)?.champs ?? new Map();
      const schema = {
        names: new Set([...champs.values()].map((c) => c.col)),
        fields: champs,
      };
      const req = requiredFields(objects);
      const manq = missingColumns(schema, req);
      if (manq.length) {
        drifts.push(`${collection}: ${manq.map((m) => `${m.champ}(obs=${m.type}, decl=${m.colonne ?? 'ABSENT'})`).join(', ')}`);
      }
    }
    assert.deepEqual(drifts, [], `Dérive de la déclaration du schéma (écriture refusée en production) :\n${drifts.join('\n')}`);
  } finally {
    await handler.close();
    server.close();
    await socle.close();
  }
});
