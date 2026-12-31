// Suite Multi-CHUB 4/6 — Plan des processus (`scripts/chub-processes.mjs`), redémarrage isolé réel de J1 et F_
// sans interrompre J2 ni les piles voisines, arrêt coordonné des services partagés, et URL de retour SOCLE_BI_CHUB_URL.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  RESTART_DELAY_MS,
  creerSuperviseurProcessus,
  gatewayReturnUrlOf,
  planifierProcessusPlateforme,
} from '../../scripts/chub-processes.mjs';
import { deriveChubSessionSecret } from '../../shared/exploitation/chubs.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

test('Plan des processus · J1 et F_ indépendants (5 s), J2 et 2IAM partagent SOCLE_BI_CHUB_URL, secrets isolés par CHUB', () => {
  const master = randomBytes(32).toString('hex');
  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    moteursAutonomes: {
      '2iam': { actif: true, port: 3430 },
      financement: { actif: true, port: 3440 },
    },
    chubs: [{ id: 'retail', port: 3510, replicas: 2, financing: { servicePort: 3540 } }],
  });
  assert.deepEqual(erreurs, []);
  assert.equal(ok, true);

  const planProd = planifierProcessusPlateforme(topologie, {
    production: true,
    root: ROOT,
    env: { SOCLE_PG_URL: 'postgres://rjs:rjs@localhost:5432/test', SOCLE_AUTH_SECRET: master, SOCLE_AUTH: 'required' },
  });
  assert.equal(planProd.gatewayUrl, gatewayReturnUrlOf(topologie, { production: true }));
  assert.equal(planProd.gatewayUrl, 'http://127.0.0.1:4300');

  const byName = new Map(planProd.processes.map((p) => [p.name, p]));
  assert.equal(byName.get('chub-j1')?.independant, true);
  assert.equal(byName.get('chub-j1')?.restartDelayMs, RESTART_DELAY_MS);
  assert.equal(byName.get('moteur-financement')?.independant, true);
  assert.equal(byName.get('chub-retail#1')?.independant, true);
  assert.equal(byName.get('chub-retail#2')?.independant, true);
  assert.equal(byName.get('financement-retail')?.independant, true);

  // Services partagés critiques : arrêt coordonné + même URL de retour vers la façade pour J2 et 2IAM.
  assert.equal(byName.get('chub-j2')?.independant, false);
  assert.equal(byName.get('moteur-2iam')?.independant, false);
  assert.equal(byName.get('site')?.independant, false);
  assert.equal(byName.get('chub-j2')?.env.SOCLE_BI_CHUB_URL, planProd.gatewayUrl);
  assert.equal(byName.get('moteur-2iam')?.env.SOCLE_BI_CHUB_URL, planProd.gatewayUrl);

  // Isolation cryptographique : les processus secondaires reçoivent uniquement leur secret dérivé HKDF, jamais le maître.
  assert.equal(byName.get('chub-j1')?.env.SOCLE_AUTH_SECRET, master);
  assert.equal(byName.get('chub-retail#1')?.env.SOCLE_AUTH_SECRET, deriveChubSessionSecret(master, 'retail'));
  assert.equal(byName.get('chub-retail#1')?.env.SOCLE_CHUB_SECRET_RESOLVED, 'retail');
  assert.notEqual(byName.get('chub-retail#1')?.env.SOCLE_AUTH_SECRET, master);
});

test('Supervision réelle · arrêt de processus témoins J1 et F_ -> reprise isolée sans couper J2 ; arrêt de J2 -> arrêt coordonné', async (t) => {
  const waiterCode = 'setInterval(() => {}, 10000); console.log("READY:" + process.pid);';
  const makeSpec = (name, independant) => ({
    name,
    independant,
    restartDelayMs: 120,
    command: process.execPath,
    args: ['-e', waiterCode],
    cwd: ROOT,
    env: process.env,
  });

  const restarted = [];
  let coordinated = null;
  const sup = creerSuperviseurProcessus(
    [makeSpec('chub-j1', true), makeSpec('moteur-financement', true), makeSpec('chub-retail', true), makeSpec('chub-j2', false)],
    {
      restartDelayMs: 120,
      stdout: { write() {} },
      stderr: { write() {} },
      onRestarted: (spec, child, count) => restarted.push({ name: spec.name, pid: child.pid, count }),
      onCoordinatedStop: (code, meta) => { coordinated = { code, meta }; },
    },
  );
  t.after(() => sup.stopAll(0));

  const pidJ2 = sup.getChild('chub-j2').pid;
  const pidRetail = sup.getChild('chub-retail').pid;
  const pidJ1Initial = sup.getChild('chub-j1').pid;
  const pidFInitial = sup.getChild('moteur-financement').pid;

  // Tuer J1 et F_ : tous deux doivent redémarrer isolément tandis que J2 et retail gardent leurs PID inchangés.
  sup.getChild('chub-j1').kill('SIGKILL');
  sup.getChild('moteur-financement').kill('SIGKILL');

  const deadline = Date.now() + 3000;
  while (restarted.length < 2 && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 40));
  }
  assert.equal(sup.isStopping(), false);
  assert.equal(coordinated, null);
  assert.equal(sup.getChild('chub-j2')?.pid, pidJ2, 'J2 ne doit pas être interrompue');
  assert.equal(sup.getChild('chub-retail')?.pid, pidRetail, 'la pile voisine retail ne doit pas être interrompue');
  assert.notEqual(sup.getChild('chub-j1')?.pid, pidJ1Initial, 'J1 doit être relancé avec un nouveau PID');
  assert.notEqual(sup.getChild('moteur-financement')?.pid, pidFInitial, 'F_ doit être relancé avec un nouveau PID');

  // Tuer le service partagé critique J2 -> arrêt coordonné déclenché.
  sup.getChild('chub-j2').kill('SIGKILL');
  const stopDeadline = Date.now() + 3000;
  while (!coordinated && Date.now() < stopDeadline) {
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.equal(sup.isStopping(), true);
  assert.equal(coordinated?.meta?.reason, 'chub-j2');
});
