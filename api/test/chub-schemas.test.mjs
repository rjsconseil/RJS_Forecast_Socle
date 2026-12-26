// Tests de l'auto-publication JSON Schema (Draft 2020-12), OpenAPI 3.1.0 et validation déclarative CHUB.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { CHUB_CONTEXTE_CLES_AUTORISEES, createChubBus } from '../src/moteur/m_services/m_chub_bus.mjs';
import {
  CHUB_JSON_SCHEMA_DIALECT,
  CHUB_OPENAPI_VERSION,
  construireSchemaContexte,
  construireSchemaDepuisChamps,
  validerEntreeSchema,
} from '../src/moteur/m_services/m_chub_schemas.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { construireArtefactsSchemas, verifierArtefactsSchemas } from '../../scripts/generer-schemas-chub.mjs';

test('m_chub_schemas · reconstruit un JSON Schema Draft 2020-12 complet depuis champs-chub', () => {
  const schema = construireSchemaDepuisChamps({
    nom: 'texte',
    jour: 'date | vide',
    actif: 'oui-non',
    total: 'nombre',
    lignes: 'liste',
    'lignes[]': 'objet',
    'lignes[].label': 'texte',
    'lignes[].montant': 'nombre',
    parCle: 'objet',
    'parCle.{cle}': 'nombre',
    optionnel: 'facultatif',
  }, { required: ['id'] });

  assert.equal(schema.type, 'object');
  assert.deepEqual(schema.required, ['id']);
  assert.equal(schema.properties.id.type, 'string');
  assert.equal(schema.properties.nom.type, 'string');
  assert.deepEqual(schema.properties.jour, { type: ['string', 'null'], format: 'date' });
  assert.equal(schema.properties.actif.type, 'boolean');
  assert.equal(schema.properties.lignes.type, 'array');
  assert.equal(schema.properties.lignes.items.properties.montant.type, 'number');
  assert.deepEqual(schema.properties.parCle.additionalProperties, { type: 'number' });
  assert.ok(schema.properties.optionnel.description);
});

test('m_chub_schemas · schema contexte Classe 3 fermé + exigences idempotence/révision', () => {
  const s = construireSchemaContexte({ exigerCleChub: true, exigerRevisionChub: true }, CHUB_CONTEXTE_CLES_AUTORISEES);
  assert.equal(s.additionalProperties, false);
  assert.deepEqual(s.required, ['requestKey']);
  assert.equal(s.anyOf.length, 2);
});

test('m_chub_schemas · validation déclarative opt-in intégrée dans createChubBus.resoudre()', () => {
  const routes = [{ method: 'POST', pattern: '/api/demo/items', module: 'demo', handler: () => ({}) }];
  const catalogue = [{
    demande: 'CHUB.DEMO.CREER',
    domaine: 'demo',
    acteur: 'demo',
    methode: 'POST',
    route: '/api/demo/items',
    exposition: 'demo',
    effet: 'mutation',
    paramsChemin: [],
    schema: {
      entree: {
        type: 'object',
        required: ['label', 'amount'],
        additionalProperties: false,
        properties: {
          label: { type: 'string', minLength: 2, maxLength: 50 },
          amount: { type: 'number', minimum: 0.01 },
          date: { type: 'string', format: 'date' },
          mode: { type: 'string', enum: ['a', 'b'] },
        },
      },
    },
  }];
  const bus = createChubBus(routes, catalogue);

  // Entrée valide : acceptée.
  const ok = bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 3.5, date: '2026-12-10', mode: 'a' } });
  assert.equal(ok.body.label, 'Café');

  // Rejets ciblés : champ manquant, type invalide, date invalide, champ inconnu, enum invalide, minimum.
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café' } }), /Champ requis manquant.*amount/);
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 'dix' } }), /Type invalide.*amount/);
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 5, date: '10/12/2026' } }), /Format de date ISO/);
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 5, inconnu: true } }), /Champ non autorisé.*inconnu/);
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 5, mode: 'z' } }), /Valeur non autorisée.*mode/);
  assert.throws(() => bus.resoudre({ demande: 'CHUB.DEMO.CREER', entree: { label: 'Café', amount: 0 } }), /doit être >= 0\.01/);
  assert.doesNotThrow(() => validerEntreeSchema({ label: 'OK', amount: 1 }, catalogue[0].schema.entree, 'CHUB.DEMO.CREER'));
});

test('chub:schemas · génère un bundle JSON Schema 2020-12 et un OpenAPI 3.1.0 sans anomalie pour 100 % du catalogue', () => {
  const artefacts = construireArtefactsSchemas();
  const anomalies = verifierArtefactsSchemas(artefacts);
  assert.deepEqual(anomalies, []);
  assert.equal(artefacts.bundle.$schema, CHUB_JSON_SCHEMA_DIALECT);
  assert.equal(artefacts.bundle.total, CHUB_CATALOGUE.length);
  assert.equal(artefacts.openapi.openapi, CHUB_OPENAPI_VERSION);
  assert.ok(artefacts.openapi.paths['/api/chub/demande'].post);
  assert.ok(artefacts.openapi.paths['/api/chub/telecharger'].post);
  assert.ok(artefacts.openapi.paths['/api/chub/flux'].get);
  assert.ok(artefacts.openapi.components.schemas.ChubEnveloppe);
  assert.ok(artefacts.openapi.components.schemas.ChubContexte);
});

test('CHUB Bus · CHUB.CATALOGUE.SCHEMAS.LIRE et CHUB.CATALOGUE.OPENAPI.LIRE en direct via POST /api/chub/demande', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });

  const call = (payload) => fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  // 1. Schémas complets
  const rAll = await call({ demande: 'CHUB.CATALOGUE.SCHEMAS.LIRE' });
  assert.equal(rAll.status, 200);
  const bAll = (await rAll.json()).donnees;
  assert.equal(bAll.dialecte, CHUB_JSON_SCHEMA_DIALECT);
  assert.equal(bAll.total, CHUB_CATALOGUE.length);
  assert.ok(bAll.schemas['CHUB.INTERFACE.RESOUDRE'].sortie.properties.activeId);

  // 2. Schéma filtré par demande
  const rOne = await call({ demande: 'CHUB.CATALOGUE.SCHEMAS.LIRE', entree: { demande: 'CHUB.FINANCER.MOTEUR.LIRE' } });
  assert.equal(rOne.status, 200);
  const bOne = (await rOne.json()).donnees;
  assert.equal(bOne.total, 1);
  assert.deepEqual(Object.keys(bOne.schemas), ['CHUB.FINANCER.MOTEUR.LIRE']);

  // 3. OpenAPI 3.1.0 complet et filtré par acteur
  const rApi = await call({ demande: 'CHUB.CATALOGUE.OPENAPI.LIRE', entree: { acteur: 'financer' } });
  assert.equal(rApi.status, 200);
  const bApi = (await rApi.json()).donnees;
  assert.equal(bApi.openapi, '3.1.0');
  assert.ok(bApi['x-chub-total'] >= 3);
  assert.ok(bApi['x-chub-demandes']['CHUB.FINANCER.MOTEUR.LIRE']);
});
