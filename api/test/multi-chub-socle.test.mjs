// Suite Multi-CHUB 5/6 — Catalogue complet CHUB (564 demandes J1/J2/2IAM + 6 F_), résolution des applications N3
// (`chub-applications.mjs` & `chub-modules.mjs`), et ancrage documentaire Multi-CHUB.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { CHUB_APPLICATIONS, resolveChubApplications } from '../../scripts/chub-applications.mjs';
import { modulesForChub } from '../../scripts/chub-modules.mjs';
import {
  DEMANDES_MOTEUR_FINANCEMENT_AUTONOME_DEFAUT,
  chargerTopologie,
  resoudreJambeRequete,
} from '../../shared/exploitation/topologie-plateforme.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

test('Catalogue CHUB complet · routage déterministe des 564 demandes (J1, J2, 2IAM) + 6 demandes Financement', () => {
  const topo = chargerTopologie();
  const noms = new Set();
  const routes = new Map();
  let cJ1 = 0;
  let cJ2 = 0;
  let c2iam = 0;

  for (const item of CHUB_CATALOGUE) {
    assert.ok(item.demande && !noms.has(item.demande), `demande en doublon ou vide : ${item.demande}`);
    noms.add(item.demande);
    const dec = resoudreJambeRequete({ url: '/api/chub/demande', demande: item.demande, topologie: topo });
    assert.equal(Boolean(dec.inactive), false, `demande routée vers cible inactive : ${item.demande}`);
    if (dec.cibleType === 'moteur' && dec.moteur === '2iam') c2iam += 1;
    else if (dec.jambe === 'jambe2') cJ2 += 1;
    else if (dec.jambe === 'jambe1') cJ1 += 1;
    else assert.fail(`cible inattendue pour ${item.demande} : ${JSON.stringify(dec)}`);

    if (item.methode && item.route) {
      routes.set(`${item.methode} ${item.route}`, (routes.get(`${item.methode} ${item.route}`) ?? 0) + 1);
    }
  }

  assert.equal(CHUB_CATALOGUE.length, 564);
  assert.equal(cJ1, 320);
  assert.equal(cJ2, 230);
  assert.equal(c2iam, 14);
  assert.ok(routes.size >= 550, `résolutions inverses attendues >= 550 (obtenu ${routes.size})`);

  // 6 demandes autonomes Financement -> moteur:financement
  assert.equal(DEMANDES_MOTEUR_FINANCEMENT_AUTONOME_DEFAUT.length, 6);
  for (const demFin of DEMANDES_MOTEUR_FINANCEMENT_AUTONOME_DEFAUT) {
    const dec = resoudreJambeRequete({ url: '/api/chub/demande', demande: demFin, topologie: topo });
    assert.equal(dec.cibleType, 'moteur');
    assert.equal(dec.moteur, 'financement');
    assert.equal(Boolean(dec.inactive), false);
  }
});

test('Lots d’applications N3 · chub-applications.mjs et chub-modules.mjs (omis, [], nue, sous-ensemble, refus inconnu)', () => {
  assert.deepEqual(CHUB_APPLICATIONS, ['mon-projet-de-vie', 'famille', 'financer']);
  assert.deepEqual(resolveChubApplications({}), ['mon-projet-de-vie', 'famille', 'financer']);
  assert.deepEqual(resolveChubApplications({ delivery: 'nue' }), []);
  assert.deepEqual(resolveChubApplications({ applications: [] }), []);
  assert.deepEqual(resolveChubApplications({ applications: ['famille', 'famille'] }), ['famille']);
  assert.throws(() => resolveChubApplications({ applications: ['inconnue'] }), /Application inconnue/);

  const ids = (mods) => mods.map((m) => m.id);
  const full = ids(modulesForChub({}));
  const nue = ids(modulesForChub({ delivery: 'nue' }));
  const vide = ids(modulesForChub({ applications: [] }));
  const fam = ids(modulesForChub({ applications: ['famille'] }));
  assert.deepEqual(vide, nue, 'applications: [] préserve exactement les services de base N0–N2');
  assert.ok(full.includes('mon-projet-de-vie') && full.includes('famille') && full.includes('financer'));
  assert.ok(fam.includes('famille') && !fam.includes('mon-projet-de-vie') && !fam.includes('financer'));
});

test('Référentiel documentaire Multi-CHUB présent et relié', () => {
  const multiChubDoc = join(ROOT, 'docs/socle/MULTI-CHUB.md');
  assert.equal(existsSync(multiChubDoc), true);
  const contenu = readFileSync(multiChubDoc, 'utf8');
  assert.match(contenu, /chub/i);
  assert.match(contenu, /identity-directory\.mjs/);
});
