// Suite Multi-CHUB 1/6 — Topologie, vue commune `chubStacks`, collisions de ports/schémas et mode `jambe2-seule`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { financingMoteurIdFor, financingSchemaFor } from '../../shared/exploitation/chubs.mjs';
import { deriveChubStacks, findChubStack, publicChubStacks } from '../../shared/exploitation/chub-stacks.mjs';
import { chargerTopologie, topologiePublique, validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';

const valider = (brut = {}) => validerTopologie({ mode: 'bi-jambe', ...brut });

test('Vue commune chubStacks · référentiel de nommage principal vs retail (2 répliques)', () => {
  const res = valider({
    moteursAutonomes: { financement: { actif: true, port: 3440 }, '2iam': { actif: true, port: 3430 } },
    chubs: [{
      id: 'retail',
      name: 'Retail',
      port: 3510,
      replicas: 2,
      applications: ['famille'],
      financing: { servicePort: 3540 },
    }],
  });
  assert.deepEqual(res.erreurs, []);
  const stacks = deriveChubStacks(res.topologie);
  assert.equal(stacks.length, 2);

  const [principal, retail] = stacks;
  assert.equal(principal.id, 'principal');
  assert.equal(principal.chubId, 'chub-jambe1');
  assert.equal(principal.cookieName, 'rjs_session');
  assert.equal(principal.schema, 'public');
  assert.equal(principal.keepRoles, true);
  assert.equal(principal.configuredReplicas, 1);
  assert.deepEqual(principal.replicas.map((r) => r.chubId), ['chub-jambe1']);
  assert.equal(principal.financing.schema, 'Financement');
  assert.equal(principal.financing.moteurId, 'moteur-financement');
  assert.equal(principal.financing.active, true);
  assert.equal(principal.financing.mode, 'autonome-http');

  assert.equal(retail.id, 'retail');
  assert.equal(retail.chubId, 'chub-retail');
  assert.equal(retail.cookieName, 'rjs_session_retail');
  assert.equal(retail.schema, 'chub_retail');
  assert.equal(retail.keepRoles, false);
  assert.equal(retail.configuredReplicas, 2);
  assert.deepEqual(retail.replicas.map((r) => [r.port, r.chubId]), [[3510, 'chub-retail#1'], [3511, 'chub-retail#2']]);
  assert.equal(retail.financing.schema, 'Financement_chub_retail');
  assert.equal(retail.financing.moteurId, 'moteur-financement-retail');
  assert.equal(retail.financing.active, true);
  assert.equal(retail.financing.servicePort, 3540);
  assert.deepEqual(retail.resolvedApplications, ['famille']);
  assert.equal(findChubStack(res.topologie, 'retail')?.id, 'retail');
  assert.equal(findChubStack(res.topologie, 'inconnu'), null);

  // Vue publique : aucun secret, IP, port ni variable d'environnement ne fuite.
  const pub = topologiePublique(res.topologie);
  assert.deepEqual(pub.chubStacks, publicChubStacks(res.topologie));
  assert.doesNotMatch(JSON.stringify(pub.chubStacks), /127\.0\.0\.1|3510|3540|SOCLE_PG_URL/);
  assert.equal(pub.chubStacks[1].configuredReplicas, 2);
  assert.deepEqual(pub.chubStacks[1].replicas, ['chub-retail#1', 'chub-retail#2']);
});

test('Compatibilité historique FR/EN · actif/active, financement/financing et idempotence de relecture', () => {
  const res = valider({
    chubs: [
      { id: 'fr_ok', port: 3510, actif: true, financement: { servicePort: 3540 } },
      { id: 'fr_off', port: 3520, actif: false, financement: { servicePort: 3540 } },
    ],
  });
  assert.deepEqual(res.erreurs, []);
  const stacks = deriveChubStacks(res.topologie);
  assert.equal(stacks[1].active, true);
  assert.equal(stacks[1].financing.servicePort, 3540);
  assert.equal(stacks[1].financing.moteurId, 'moteur-financement-fr_ok');
  assert.equal(stacks[2].active, false);
  assert.equal(stacks[2].configuredActive, false);
  assert.deepEqual(stacks[2].replicas, []);
  assert.equal(stacks[2].financing.active, false);

  // Relecture idempotente d'une topologie déjà normalisée.
  const relu = validerTopologie(JSON.parse(JSON.stringify(res.topologie)));
  assert.deepEqual(relu.erreurs, []);
  assert.deepEqual(relu.topologie.chubs, res.topologie.chubs);
});

test('Validation stricte des collisions de ports, schémas M_, schémas F_, schémas réservés et applications', () => {
  const erreursDe = (brut) => valider(brut).erreurs.join('\n');

  assert.match(erreursDe({ chubs: [{ id: 'a', port: 3510 }] }), /id invalide/);
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3420 }] }), /Conflit de port TCP 3420/);
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3510, replicas: 2, financing: { servicePort: 3511 } }] }), /Conflit de port TCP 3511/);
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3510, financing: { servicePort: 3440 } }], moteursAutonomes: { financement: { actif: true, port: 3440 } } }), /Conflit de port TCP 3440/);
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3510, schema: 'public' }] }), /partage la base et le schéma/);
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3510, schema: 'program' }] }), /^$/); // minuscule distinct de "Program"
  assert.match(erreursDe({ chubs: [{ id: 'retail', port: 3510, applications: ['app_inconnue'] }] }), /application inconnue/i);
  assert.equal(financingSchemaFor('public'), 'Financement');
  assert.equal(financingSchemaFor('chub_retail'), 'Financement_chub_retail');
  assert.equal(financingMoteurIdFor('principal'), 'moteur-financement');
  assert.equal(financingMoteurIdFor('retail'), 'moteur-financement-retail');

  // Collision sur schémas F_ (préfixe 63 car. tronqué).
  const longBase = 'a'.repeat(47);
  const resTrunc = valider({
    chubs: [
      { id: 'un', port: 3510, schema: longBase },
      { id: 'deux', port: 3520, schema: `${longBase.slice(0, 46)}b` },
    ],
  });
  assert.equal(resTrunc.ok, true); // 47 + 12 = 59 <= 63 : pas de collision.
});

test('Mode jambe2-seule · suspend toutes les piles et F_, garde 2IAM actif si déclaré et restaure au retour', () => {
  const baseConfig = {
    jambe1: { actif: true, port: 3410 },
    jambe2: { actif: true, port: 3420 },
    moteursAutonomes: {
      '2iam': { actif: true, port: 3430 },
      financement: { actif: true, port: 3440 },
    },
    chubs: [{ id: 'retail', port: 3510, replicas: 2, financing: { servicePort: 3540 } }],
  };

  const j2Seule = validerTopologie({ ...baseConfig, mode: 'jambe2-seule' });
  assert.deepEqual(j2Seule.erreurs, []);
  assert.equal(j2Seule.topologie.jambe1.actif, false);
  assert.equal(j2Seule.topologie.jambe2.actif, true);
  assert.equal(j2Seule.topologie.moteursAutonomes['2iam'].actif, true);
  assert.equal(j2Seule.topologie.moteursAutonomes.financement.actif, false);
  assert.equal(j2Seule.topologie.moteursAutonomes.financement.configuredActive, true);

  const stacksJ2 = deriveChubStacks(j2Seule.topologie);
  assert.equal(stacksJ2.every((s) => s.active === false && s.replicas.length === 0), true);
  assert.equal(stacksJ2.every((s) => s.financing.active === false), true);
  assert.equal(stacksJ2[0].configuredActive, true);
  assert.equal(stacksJ2[1].configuredActive, true);
  assert.equal(stacksJ2[1].configuredReplicas, 2);

  // Retour en bi-jambe depuis l'objet normalisé : tout le paramétrage est restauré.
  const retour = validerTopologie({ ...JSON.parse(JSON.stringify(j2Seule.topologie)), mode: 'bi-jambe' });
  assert.deepEqual(retour.erreurs, []);
  const stacksRetour = deriveChubStacks(retour.topologie);
  assert.equal(stacksRetour[0].active, true);
  assert.equal(stacksRetour[0].financing.active, true);
  assert.equal(stacksRetour[1].active, true);
  assert.equal(stacksRetour[1].replicas.length, 2);
  assert.equal(stacksRetour[1].financing.active, true);
});

test('CLI topologie:verifier -- --json · alignement exact avec topologiePublique() sur la topologie versionnée', () => {
  const stdout = execFileSync(process.execPath, ['scripts/verifier-topologie.mjs', '--json'], { encoding: 'utf8' });
  const cliJson = JSON.parse(stdout);
  const direct = topologiePublique(chargerTopologie());
  assert.deepEqual(cliJson, direct);
  assert.equal(cliJson.chubStacks.length, 1);
  assert.equal(cliJson.chubStacks[0].id, 'principal');
  assert.equal(cliJson.chubStacks[0].configuredReplicas, 1);
  assert.deepEqual(cliJson.chubStacks[0].replicas, ['chub-jambe1']);
});
