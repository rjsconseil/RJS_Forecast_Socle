// Test CI du banc haute volumétrie & garde-fou EXPLAIN ANALYZE PostgreSQL 17 (profil rapide : 1 200 ops / 12 mois + multi-users).
import assert from 'node:assert/strict';
import test from 'node:test';
import { executerBancVolumetrie } from '../../scripts/bench-haute-volumetrie.mjs';

test('haute volumétrie & EXPLAIN ANALYZE · 1 200 opérations sur 12 mois, concurrence et plans indexés PG 17', async () => {
  const rapport = await executerBancVolumetrie({ echelle: 'rapide', verifier: true });
  assert.equal(rapport.ok, true);
  assert.equal(rapport.operationsCreeesPrincipal, 1200);
  assert.ok(rapport.operationsTotalesBase >= 1280);
  assert.equal(rapport.concurrence.erreurs, 0);
  assert.ok(rapport.explain.length >= 4);
  for (const ex of rapport.explain) {
    assert.equal(ex.ok, true, `Plan EXPLAIN hors garde-fou : ${ex.nom} (${ex.executionMs} ms)`);
  }
  const parPartition = rapport.explain.find((e) => e.nom.includes('partition+budget'));
  assert.equal(parPartition?.utiliseIndex, true, 'MQ_operations doit utiliser un index sur (user_id, budgetId)');
});
