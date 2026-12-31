// Suite Multi-CHUB 6/6 — Pivot HTTP autonome (`pivot-serveur-http.mjs`) et pont 2IAM multi-CHUB
// (`pont-moteur-2iam.mjs`) : conservation de l'origine logique au rappel, `x-rjs-moteur-id`, isolation `scope_id` et anti-boucle.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import {
  creerClientChubAmontHttp,
  filtreJournalPourChub2iam,
  resoudreCibleChub2iam,
  scopeJournalPourChub2iam,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { demarrerServiceMoteurAutonome, lireContextePivotHttp } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';

test('Pivot HTTP générique · propage x-rjs-chub dans AsyncLocalStorage et expose un moteurId par pile (ex. moteur-financement-retail)', async (t) => {
  const descripteur = {
    id: 'financement',
    moteurId: 'moteur-financement',
    nom: 'Moteur Financement Simulé',
    version: '1.0.0',
    schemaDefaut: 'Financement_chub_retail',
    portDefaut: 3540,
    domaine: 'moteur-financement',
    demandes: {
      'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE': { effet: 'lecture' },
      'CHUB.2IAM.PROTOCOLE.EXECUTER': { effet: 'mutation', maxHops: 1 },
    },
    async monter() {
      return {
        version: '1.0.0',
        schema: 'Financement_chub_retail',
        async verifierSante() { return { ok: true }; },
        async executerDemande(demande, _entree, ctx) {
          const als = lireContextePivotHttp();
          return { donnees: { demande, chubId: ctx.chubId, alsChubId: als?.chubId ?? null } };
        },
      };
    },
  };

  const srv = await demarrerServiceMoteurAutonome({
    descripteur,
    moteurId: 'moteur-financement-retail',
    port: 0,
    authMode: 'local',
    silencieux: true,
  });
  t.after(() => srv.close());

  const res = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rjs-chub': 'retail' },
    body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE' }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-rjs-moteur'), 'financement');
  assert.equal(res.headers.get('x-rjs-moteur-id'), 'moteur-financement-retail');
  assert.equal(res.headers.get('x-rjs-chub'), 'retail');
  const body = await res.json();
  assert.equal(body.donnees.chubId, 'retail');
  assert.equal(body.donnees.alsChubId, 'retail');

  // Anti-boucle 422 quand hop >= maxHops.
  const loop = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rjs-chub': 'retail', 'x-rjs-2iam-hop': '1' },
    body: JSON.stringify({ demande: 'CHUB.2IAM.PROTOCOLE.EXECUTER' }),
  });
  assert.equal(loop.status, 422);
});

test('Pont 2IAM multi-CHUB · résolution de cible, 404/503, isolation scope_id et rappel amont conservant l’origine', async (t) => {
  const { topologie } = validerTopologie({
    mode: 'bi-jambe',
    chubs: [
      { id: 'retail', port: 3510 },
      { id: 'dormant', port: 3520, active: false },
    ],
  });

  // Priorité : entree > header non-principal > projet > principal.
  assert.equal(resoudreCibleChub2iam({ entreeChubId: 'principal', headerChubId: 'retail', projectDefaultChubId: 'retail', topologie }).chubId, 'principal');
  assert.equal(resoudreCibleChub2iam({ headerChubId: 'retail', projectDefaultChubId: 'principal', topologie }).chubId, 'retail');
  assert.equal(resoudreCibleChub2iam({ headerChubId: 'principal', projectDefaultChubId: 'retail', topologie }).chubId, 'retail');
  assert.equal(resoudreCibleChub2iam({ topologie }).chubId, 'principal');
  assert.throws(() => resoudreCibleChub2iam({ entreeChubId: 'inconnu', topologie }), { code: 'CHUB_INCONNU', status: 404 });
  assert.throws(() => resoudreCibleChub2iam({ entreeChubId: 'dormant', topologie }), { code: 'CHUB_INACTIF', status: 503 });

  // Isolation des journaux par scope_id.
  assert.equal(scopeJournalPourChub2iam('principal', 'forecast-bpm'), 'forecast-bpm');
  assert.equal(scopeJournalPourChub2iam('retail', 'forecast-bpm'), 'retail::forecast-bpm');
  assert.deepEqual(filtreJournalPourChub2iam('principal'), { scopeExcludeDelimiter: '::' });
  assert.deepEqual(filtreJournalPourChub2iam('retail'), { scopePrefix: 'retail::' });

  // Client CHUB amont : rappelle /api/c/retail/chub/demande avec x-rjs-chub=retail, et /api/chub/demande avec x-rjs-chub=principal.
  const vus = [];
  const gw = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      vus.push({ url: req.url, chub: req.headers['x-rjs-chub'] ?? null, cookie: req.headers.cookie ?? null });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  const gwUrl = await new Promise((resolve) => gw.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${gw.address().port}`)));
  t.after(() => { gw.close(); gw.closeAllConnections(); });

  const client = creerClientChubAmontHttp({ gatewayUrl: gwUrl });
  t.after(() => client.close());
  await client.demande('CHUB.CYCLE.ACTIF.LIRE', { chubId: 'retail', cookie: 'rjs_session_retail=tok' });
  await client.demande('CHUB.CYCLE.ACTIF.LIRE', { chubId: 'principal', cookie: 'rjs_session=tok_p' });

  assert.deepEqual(vus, [
    { url: '/api/c/retail/chub/demande', chub: 'retail', cookie: 'rjs_session_retail=tok' },
    { url: '/api/chub/demande', chub: 'principal', cookie: 'rjs_session=tok_p' },
  ]);
});
