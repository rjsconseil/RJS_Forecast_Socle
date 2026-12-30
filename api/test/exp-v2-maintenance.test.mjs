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
        async pgSante() {
          return {
            pgVersion: 'PostgreSQL 17.2',
            topBloat: [
              { schemaname: 'public', relname: 'M_users' },
              { schemaname: 'public', relname: 'MQ_operations' },
              { schemaname: 'Financement', relname: 'envelopes' },
              { schemaname: 'Program', relname: 'PRG_lots' },
              { schemaname: 'Operations', relname: 'EP_EXP_instances' },
              { schemaname: 'Operations', relname: 'EP_EXP_manifests' },
              { schemaname: 'Operations', relname: 'EP_MCO_nights' },
            ],
          };
        },
      },
      exige: () => {},
      racine: dossierTmp,
    });

    const topo = await service.lireTopologie({ userId: 'usr_admin' });
    assert.equal(topo.pgVersion, 'PostgreSQL 17.2');
    assert.equal(topo.nodeVersion, process.version);
    assert.equal(topo.moteurPrincipalOk, true);
    assert.equal(topo.moteurExploitationOk, true);
    assert.equal(topo.sbomPresent, true);
    assert.equal(topo.sbomPath, '.livraison/sbom-cyclonedx-1.5.json');

    assert.equal(topo.schemas.length, 4);
    assert.deepEqual(
      topo.schemas.map((s) => [s.nom, s.tablesCount, s.status]),
      [
        ['public', 2, 'ok'],
        ['Financement', 1, 'ok'],
        ['Program', 1, 'ok'],
        ['Operations', 3, 'ok'],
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

test('ep_ins_creerServiceMaintenanceV2.lireTopologie supporte lireSanteSql avec schemas explicites et le repli sans observabilite', async () => {
  const dossierVide = mkdtempSync(join(tmpdir(), 'rjs-exp-v2-mnt-empty-'));
  try {
    const serviceAvecLireSante = ep_ins_creerServiceMaintenanceV2({
      om: { list: () => [] },
      stateOf: () => ({}),
      observabilite: {
        async lireSanteSql() {
          return {
            schemas: [
              { nom: 'public', present: true, tablesCount: 42, status: 'ok' },
              { nom: 'Financement', present: true, tablesCount: 8, status: 'ok' },
              { nom: 'Program', present: false, tablesCount: 0, status: 'missing' },
              { nom: 'Operations', present: true, tablesCount: 22, status: 'ok' },
            ],
          };
        },
      },
      exige: () => {},
      racine: dossierVide,
    });

    const topo1 = await serviceAvecLireSante.lireTopologie({ userId: 'usr_1' });
    assert.equal(topo1.sbomPresent, false);
    assert.equal(topo1.sbomPath, '.livraison/sbom-cyclonedx-1.5.json');
    assert.equal(topo1.schemas.find((s) => s.nom === 'public')?.tablesCount, 42);
    assert.equal(topo1.schemas.find((s) => s.nom === 'Program')?.status, 'missing');

    // Repli sans erreur si observabilite jette une exception
    const serviceRepli = ep_ins_creerServiceMaintenanceV2({
      om: { list: () => [{ id: 'eci_1', isLocal: true, pgVersion: '17' }] },
      stateOf: () => ({}),
      observabilite: {
        async pgSante() {
          throw new Error('PG_INDISPONIBLE');
        },
      },
      exige: () => {},
      racine: dossierVide,
    });

    const topo2 = await serviceRepli.lireTopologie({ userId: 'usr_1' });
    assert.equal(topo2.pgVersion, 'PostgreSQL 17');
    assert.equal(topo2.schemas.length, 4);
    assert.equal(topo2.schemas.find((s) => s.nom === 'Operations')?.status, 'ok');
    assert.ok((topo2.schemas.find((s) => s.nom === 'Operations')?.tablesCount ?? 0) > 0);
  } finally {
    rmSync(dossierVide, { recursive: true, force: true });
  }
});
