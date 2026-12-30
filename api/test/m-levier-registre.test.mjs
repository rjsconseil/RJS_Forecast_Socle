// Tests unitaires S04 — Assemblage JS M1→M5 :
//   1. Garde runtime A1 (M_Registry refuse M_/m_ hors moteur, valide la grammaire M_EXT_*).
//   2. Cache réactif unifié `m_settingCache` (isolation par instance runtime + invalidation par signature).
//   3. Levier unifié `M_EXT_L_mutate` (validation M_EXT_C_schema, gardes M_EXT_G_*, hooks M_EXT_H_* atomiques).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { M_Registry } from '../../m_moteur/api/m_registry.mjs';
import { createRuntimeContext, m_settingCache, runIsolated } from '../../m_moteur/api/m_context.mjs';
import { m_createEngine } from '../../m_moteur/api/m_index.mjs';
import { fail } from '../../m_moteur/api/m_errors.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';

describe('S04 · M1→M5 : garde runtime A1, m_settingCache et levier M_EXT_L_mutate', () => {
  it('M_Registry interdit le préfixe M_/m_ sur module, nature, collection et préfixe hors moteur', () => {
    const reg = new M_Registry();
    assert.throws(() => reg.register({ id: 'M_interdit', label: 'X', level: 1 }), /Préfixe réservé au moteur/);
    assert.throws(() => reg.register({ id: 'm_interdit', label: 'X', level: 1 }), /Préfixe réservé au moteur/);
    assert.throws(
      () => reg.register({ id: 'okmod', label: 'Ok', level: 1, kinds: { M_item: { collection: 'items', prefix: 'it', label: 'Item' } } }),
      /Préfixe réservé au moteur/,
    );
    assert.throws(
      () => reg.register({ id: 'okmod2', label: 'Ok', level: 1, kinds: { item: { collection: 'm_items', prefix: 'it', label: 'Item' } } }),
      /Préfixe réservé au moteur/,
    );
    assert.throws(
      () => reg.register({ id: 'okmod3', label: 'Ok', level: 1, kinds: { item: { collection: 'items', prefix: 'M_it', label: 'Item' } } }),
      /Préfixe réservé au moteur/,
    );
    // Un module explicitement moteur (`moteur: true`) reste autorisé
    assert.doesNotThrow(() => reg.register({ id: 'm_organe_test', label: 'Moteur', level: 0, moteur: true }));
  });

  it('M_Registry valide la grammaire M_EXT_* et collecte gardes/hooks/schémas', () => {
    const reg = new M_Registry();
    assert.throws(
      () => reg.register({ id: 'mauvais', label: 'Bad', level: 1, M_EXT_Z_Invalide: () => {} }),
      /grammaire M_EXT_/,
    );
    reg.register({
      id: 'demo',
      label: 'Demo',
      level: 1,
      M_EXT_C_schema: { demoCol: { champs: { nom: 'text!' } } },
      M_EXT_G_Control: { kind: 'demoKind', mode: 'create', verifier: () => {} },
      M_EXT_H_After: { kind: 'demoKind', mode: '*', apres: () => {} },
    });
    assert.ok(reg.m_schemas().demoCol);
    assert.equal(reg.m_guards('demoKind', 'create').length, 1);
    assert.equal(reg.m_guards('demoKind', 'update').length, 0);
    assert.equal(reg.m_hooks('demoKind', 'create').length, 1);
    assert.equal(reg.m_hooks('demoKind', 'update').length, 1);
  });

  it('m_settingCache isole totalement deux instances runtime et évite les recalculs inutiles', () => {
    let appels = 0;
    const cache = m_settingCache('test_s04_cache', { creer: () => ({ valeur: 0 }) });
    const rtA = createRuntimeContext();
    const rtB = createRuntimeContext();

    runIsolated(rtA, () => {
      cache.synchroniser('v1', () => { appels += 1; return { valeur: 42 }; });
      cache.synchroniser('v1', () => { appels += 1; return { valeur: 99 }; });
      assert.equal(cache.get().valeur, 42);
    });
    assert.equal(appels, 1);

    runIsolated(rtB, () => {
      assert.equal(cache.get().valeur, 0);
      cache.synchroniser('v1', () => { appels += 1; return { valeur: 77 }; });
      assert.equal(cache.get().valeur, 77);
    });
    assert.equal(appels, 2);

    // rtA n'a pas été pollué par rtB
    runIsolated(rtA, () => {
      assert.equal(cache.get().valeur, 42);
      cache.reinitialiser();
      assert.equal(cache.get().valeur, 0);
    });
  });

  it('M_EXT_L_mutate exécute validation micro-DSL, gardes M_EXT_G_* et hooks M_EXT_H_* dans la même transaction', async () => {
    const base = await ouvrirBaseEssai();
    const trace = [];
    const moduleHook = {
      id: 'test-ext-s04',
      label: 'Test M_EXT_L_mutate',
      level: 3,
      dependsOn: ['core'],
      M_EXT_G_ForbiddenName: {
        kind: 'coreProject',
        mode: 'create',
        verifier: (_tx, donnees) => {
          trace.push(`garde:${donnees.title}`);
          if (donnees.title === 'INTERDIT') fail('FORBIDDEN_BY_RULE', 'Nom interdit par garde M_EXT_G_.');
        },
      },
      M_EXT_H_Audit: {
        kind: 'coreProject',
        mode: '*',
        apres: (_tx, obj) => {
          trace.push(`hook:${obj.id}:${obj.revision}`);
        },
      },
    };
    const socle = await m_createEngine({ pgUrl: base.url, modules: [...SOCLE_MODULES, moduleHook] });
    try {
      const u = await socle.modules.users.createUser({
        requestKey: 's04-user-levier-1',
        label: 'Test Levier',
        userType: 'individuel',
        openingStock: 1000,
        objective: 5000,
        anchorDay: 1,
        cycleStartDate: '2026-01-01',
      });
      const ctx = { userId: u.userId };
      const schemaProjet = {
        champs: {
          title: 'text!',
          status: 'text!',
          startDate: 'date?',
          dueDate: 'date?',
          description: 'text?',
        },
      };

      // 1. Garde M_EXT_G_ bloque atomiquement la création
      await assert.rejects(
        () => socle.om.M_EXT_L_mutate('test.creer.projet', ctx, { requestKey: 's04-proj-ko-1' }, {
          kind: 'coreProject',
          mode: 'create',
          schema: schemaProjet,
          fields: { title: 'INTERDIT', status: 'active' },
        }),
        /Nom interdit par garde M_EXT_G_/,
      );
      assert.deepEqual(trace, ['garde:INTERDIT']);

      // 2. Validation micro-DSL rejette un champ manquant avant même les gardes
      await assert.rejects(
        () => socle.om.M_EXT_L_mutate('test.creer.projet', ctx, { requestKey: 's04-proj-ko-2' }, {
          kind: 'coreProject',
          mode: 'create',
          schema: schemaProjet,
          fields: { status: 'active' },
        }),
        /obligatoire|title/i,
      );

      // 3. Création nominale → garde + create + hook dans la même transaction
      const cree = await socle.om.M_EXT_L_mutate('test.creer.projet', ctx, { requestKey: 's04-proj-ok-1' }, {
        kind: 'coreProject',
        mode: 'create',
        schema: schemaProjet,
        fields: { title: 'Projet Levier', status: 'active', description: 'via M_EXT_L_mutate' },
      });
      assert.equal(cree.coreProject.title, 'Projet Levier');
      assert.equal(cree.revision, 1);
      assert.equal(trace.at(-1), `hook:${cree.id}:1`);

      // 4. Mise à jour via M_EXT_L_mutate avec expectedRevision + hook
      const maj = await socle.om.M_EXT_L_mutate('test.maj.projet', ctx, {}, {
        kind: 'coreProject',
        mode: 'update',
        id: cree.id,
        expectedRevision: 1,
        schema: schemaProjet,
        fields: { description: 'mis à jour' },
      });
      assert.equal(maj.revision, 2);
      assert.equal(maj.coreProject.description, 'mis à jour');
      assert.equal(trace.at(-1), `hook:${cree.id}:2`);
    } finally {
      await socle.close();
      await base.supprimer();
    }
  });
});
