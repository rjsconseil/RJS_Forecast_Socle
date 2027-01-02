// Tests unitaires de la brique V2 Maintenance (T2A : OUT-MNT-01 / OUT-MNT-03) de la Suite Exploitation (`exp`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ep_ins_creerServiceMaintenanceV2,
  EP_INS_DEMANDES_V2,
  ep_ins_routesMaintenanceV2,
} from '../src/modules/exp/demandes-maintenance-v2.mjs';

test('EP_INS_DEMANDES_V2 expose CHUB.EXP.CORE.TOPOLOGIE.LIRE en lecture seule sécurisée', () => {
  assert.equal(EP_INS_DEMANDES_V2.length, 1);
  assert.deepEqual(EP_INS_DEMANDES_V2[0], {
    demande: 'CHUB.EXP.CORE.TOPOLOGIE.LIRE',
    domaine: 'exp-core',
    methode: 'GET',
    route: '/core/topologie',
    exigeUtilisateur: true,
  });
});

test('ep_ins_routesMaintenanceV2 câble GET /api/exp/core/topologie vers lireTopologie(ctx)', async () => {
  const appels = [];
  const serviceStub = {
    async lireTopologie(ctx) {
      appels.push(ctx);
      return { pgVersion: 'PostgreSQL 17', ok: true };
    },
  };
  const routes = ep_ins_routesMaintenanceV2(() => serviceStub);
  assert.equal(routes.length, 1);
  assert.equal(routes[0][0], 'GET');
  assert.equal(routes[0][1], '/api/exp/core/topologie');

  const ctx = { userId: 'usr_1' };
  const res = await routes[0][2]({ ctx });
  assert.deepEqual(res, { pgVersion: 'PostgreSQL 17', ok: true });
  assert.deepEqual(appels, [ctx]);
});

test('ep_ins_creerServiceMaintenanceV2.lireTopologie exige un utilisateur autorisé', async () => {
  const service = ep_ins_creerServiceMaintenanceV2({
    om: { list: () => [] },
    stateOf: () => ({}),
    observabilite: null,
    exige: (ctx) => {
      if (!ctx?.userId) throw new Error('CONTEXT_REQUIRED');
    },
  });
  await assert.rejects(() => service.lireTopologie({}), /CONTEXT_REQUIRED/);
});

test('ep_ins_creerServiceMaintenanceV2.lireTopologie compte les tables SQL par schéma et détecte le SBOM sur disque', async () => {
  const dossierTmp = mkdtempSync(join(tmpdir(), 'rjs-exp-v2-mnt-'));
  try {
    mkdirSync(join(dossierTmp, '.livraison'), { recursive: true });
    writeFileSync(join(dossierTmp, '.livraison/sbom-cyclonedx-1.5.json'), '{"bomFormat":"CycloneDX"}', 'utf8');

    const service = ep_ins_creerServiceMaintenanceV2({
      om: {
        list: () => [{ id: 'eci_1', isLocal: true, pgVersion: '17.2' }],
      },
      stateOf: () => ({ ok: true }),
      observabilite: {
        schemasSql: async () => ({
          pgVersion: '17.2',
          schemas: [
            { nom: 'public', tablesCount: 2 }, { nom: 'Financement', tablesCount: 1 },
            { nom: 'Program', tablesCount: 0 }, { nom: 'Operations', tablesCount: 3 }, { nom: 'Ticketing', tablesCount: 2 },
          ],
        }),
      },
      exige: () => {},
      racine: dossierTmp,
    });

    const topo = await service.lireTopologie({ userId: 'usr_admin' });
    assert.equal(topo.pgVersion, 'PostgreSQL 17.2');
    assert.equal(topo.nodeVersion, process.version);
    assert.equal(topo.moteurPrincipalOk, true);
    assert.equal(topo.moteurExploitationOk, false, 'le schéma Program est vide');
    assert.equal(topo.sbomPresent, true);
    assert.equal(topo.sbomPath, '.livraison/sbom-cyclonedx-1.5.json');

    assert.equal(topo.schemas.length, 7);
    assert.deepEqual(
      topo.schemas.map((s) => [s.nom, s.tablesCount, s.status]),
      [
        ['public', 2, 'ok'],
        ['Financement', 1, 'ok'],
        ['Program', 0, 'warning'],
        ['Operations', 3, 'ok'],
        ['Ticketing', 2, 'ok'],
        ['Knowledge', 0, 'missing'],
        ['2IAM', 0, 'missing'],
      ],
    );
    assert.deepEqual(topo.liensAdmin, [
      { code: 'ADMIN', label: 'Administration Modules', route: '/admin' },
      { code: 'REGLAGES', label: 'Réglages Forecast', route: '/reglages' },
      { code: 'PORTAIL', label: 'Portail Programme', route: '/programme/portail' },
    ]);
    assert.equal(/(?<![\w$])[Ff]_\w*/.test(JSON.stringify(topo)), false);
  } finally {
    rmSync(dossierTmp, { recursive: true, force: true });
  }
});

test('ep_ins_creerServiceMaintenanceV2.lireTopologie n’annonce rien en bon état quand la base ne répond pas', async () => {
  const dossierVide = mkdtempSync(join(tmpdir(), 'rjs-exp-v2-mnt-empty-'));
  try {
    for (const observabilite of [undefined, { schemasSql: async () => { throw new Error('PG_INDISPONIBLE'); } }]) {
      const service = ep_ins_creerServiceMaintenanceV2({
        om: { list: () => [{ id: 'eci_1', isLocal: true, pgVersion: '17' }] }, stateOf: () => ({}), observabilite, exige: () => {}, racine: dossierVide,
      });
      const topo = await service.lireTopologie({ userId: 'usr_1' });
      assert.equal(topo.pgVersion, 'PostgreSQL 17');
      assert.equal(topo.sbomPresent, false);
      assert.ok(topo.schemas.every((s) => s.status === 'warning' && !s.present));
      assert.deepEqual([topo.moteurPrincipalOk, topo.moteurExploitationOk], [false, false]);
    }
  } finally {
    rmSync(dossierVide, { recursive: true, force: true });
  }
});
