import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../m_moteur/api/m_objects/m_inspector.mjs';

test('Inspection · un contrôle sans chiffres ne compte jamais comme exécuté', () => {
  for (const result of ['not-run', 'passed', 'failed', 'info']) {
    const c = check('PRJ-01', 'integrity', 'budget', 'Parts', 'Budget', '', result, ['budget']);
    assert.equal(c.execution, result === 'not-run' ? 'not-run' : 'executed');
    assert.equal(c.result, result);
  }
});
