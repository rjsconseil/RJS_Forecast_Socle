// Moteur de Financement seul : les chiffres que la base calcule quand l'hôte verse ses lignes au moteur, puis les réglages et les formules
// qui les changent, et les résultats gardés d'une lecture à l'autre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { F_FormulaError, f_evaluate, f_parseFormula } from '../../f_moteur/shared/f_formulas.mjs';
import { f_formulaToSql } from '../../f_moteur/shared/f_formulas_sql.mjs';
import { cle, ouvrirMoteur } from './f-moteur-outils.mjs';

const ctx = { userId: 'nora' };
const mouvement = (id, cents, plus = {}) => ({
  id, container_id: 'compte', item_type: 'piece', item_id: 'moteur', direction: 'charge', amount_cents: cents, planned_amount_cents: cents,
  imputation_date: '2026-11-12', effective_date: '2026-11-12', settled: true, ...plus,
});

/** Une enveloppe de 2 000 €, sa pièce « moteur » (part de 450 €, 4 heures passées sur 10), 120 € réglés et 100 € par mois à venir, sans fin. */
async function atelier(t, options) {
  const ouvert = await ouvrirMoteur(t, options);
  const { engine } = ouvert;
  const { envelope } = await engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'atelier', amount: 2000, hourlyRate: 45, allocationDate: '2026-11-01' });
  const verser = (into, rows, remove) => engine.storage.feed(ctx, { into, rows, remove });
  await verser('links', [{ envelope_id: envelope.id, container_id: 'compte' }]);
  await verser('items', [{ envelope_id: envelope.id, item_type: 'piece', item_id: 'moteur', share_cents: 45000, planned_units: 10, spent_units: 4 }]);
  await verser('movements', [mouvement('m1', 12000)]);
  await verser('series', [{ id: 's1', container_id: 'compte', item_type: null, item_id: null, direction: 'charge', amount_cents: 10000, cadence: 'monthly', start_date: '2026-12-01', end_date: null }]);
  const chiffres = async () => (await engine.envelopes.readEnvelope(ctx, envelope.id)).figures;
  return { ...ouvert, id: envelope.id, verser, chiffres };
}

test('L’hôte verse ses mouvements, ses sous-éléments et ses dépenses répétées : la base en tire tous les chiffres', async (t) => {
  const { engine, id, verser, chiffres } = await atelier(t);
  const depart = await chiffres();
  // 12 échéances de 100 € du 1er décembre au 1er novembre suivant : l'horizon réglé est de 365 jours.
  assert.deepEqual(
    [depart.paidCents, depart.engagedCents, depart.toPayCents, depart.ceilingCents, depart.sharesCents, depart.availableCents, depart.unsharedChargesCents, depart.state],
    [12000, 132000, 120000, 200000, 45000, 155000, 120000, 'ok'],
  );
  const piece = depart.byRequester.moteur;
  assert.deepEqual([piece.shareCents, piece.paidCents, piece.restMode, piece.restCents, piece.spentCostCents, piece.cashRemainingCents, piece.over], [45000, 12000, 'time-left', 27000, 18000, 33000, false]);
  assert.equal(depart.fundingSourceLocked, true, 'un règlement verrouille la source');

  // Verser deux fois la même ligne ne change rien ; en verser une autre version la remplace ; la retirer l'enlève.
  await verser('movements', [mouvement('m1', 12000)]);
  assert.equal((await chiffres()).paidCents, 12000);
  assert.deepEqual(await verser('movements', [mouvement('m1', 50000), mouvement('m2', 7000, { settled: false })]), { into: 'movements', written: 2, removed: 0 });
  const change = await chiffres();
  assert.deepEqual([change.paidCents, change.engagedCents, change.byRequester.moteur.over, change.byRequester.moteur.openCents], [50000, 177000, true, 7000]);

  // Ce qu'un règlement prend sur sa part et sur l'enveloppe, demandé au moment de régler.
  const reglement = await engine.objects.read(ctx, (view) => engine.decisions.settlementOf(view, 'm1'));
  assert.deepEqual([reglement.envelopeId, reglement.amountCents, reglement.shareCents, reglement.overShareCents, reglement.grantOverrunCents], [id, 50000, 45000, 5000, 0]);
  await assert.rejects(engine.objects.read(ctx, (view) => engine.decisions.settlementOf(view, 'm2')), { code: 'READING_MISSING' });

  assert.deepEqual(await verser('movements', undefined, ['m1', 'm2', 'jamais-versé']), { into: 'movements', written: 0, removed: 2 });
  assert.deepEqual([(await chiffres()).paidCents, (await chiffres()).fundingSourceLocked], [0, false]);

  // Une boîte inconnue, une colonne inconnue ou absente et une valeur du mauvais type sont refusées avec leur nom.
  await assert.rejects(verser('ailleurs', []), { code: 'VALIDATION', message: /« ailleurs ».*movements/ });
  await assert.rejects(verser('movements', [{ ...mouvement('m3', 1), couleur: 'bleu' }]), { code: 'VALIDATION', message: /couleur/ });
  await assert.rejects(verser('items', [{ item_id: 'x' }]), { code: 'VALIDATION', message: /envelope_id/ });
  await assert.rejects(verser('movements', [mouvement('m3', 'beaucoup')]), { code: 'VALIDATION' });
  await assert.rejects(verser('movements', {}), { code: 'VALIDATION' });
  await assert.rejects(engine.storage.feed({}, { into: 'links' }), { code: 'CONTEXT_REQUIRED' });
});

test('Un réglage et une formule changent les chiffres aussitôt, et reviennent à leur origine', async (t) => {
  const { engine, chiffres } = await atelier(t);
  const { listSettings, changeSetting, listFormulas, changeFormula } = engine.calculations;
  const horizon = (await listSettings(ctx)).find((s) => s.key === 'time.horizonDays');
  assert.deepEqual([horizon.value, horizon.initial, horizon.type, horizon.adjustable], [365, 365, 'integer', true]);

  // Le réglage d'un profil passe avant celui de tous ; sans valeur, il s'efface.
  await changeSetting(ctx, 'time.horizonDays', { value: 90, everyone: true });
  assert.equal((await chiffres()).engagedCents, 42000);
  await changeSetting(ctx, 'time.horizonDays', { value: 30 });
  assert.equal((await chiffres()).engagedCents, 22000);
  await changeSetting(ctx, 'time.horizonDays');
  assert.equal((await chiffres()).engagedCents, 42000);
  assert.equal((await changeSetting(ctx, 'time.horizonDays', { everyone: true })).value, 365);
  assert.equal((await chiffres()).engagedCents, 132000);
  await assert.rejects(changeSetting(ctx, 'time.horizonDays', { value: 0 }), { code: 'VALIDATION' });
  await assert.rejects(changeSetting(ctx, 'allocation.reservationMode', { value: 'au-hasard' }), { code: 'VALIDATION' });
  await assert.rejects(changeSetting(ctx, 'inconnu', { value: 1 }), { code: 'NOT_FOUND' });
  assert.deepEqual((await listSettings(ctx)).find((s) => s.key === 'decisions.overrunBillingMode').choices.map((c) => c.value), ['cycle', 'none']);

  // Une enveloppe garde les règles de son ouverture : le réglage ne vaut que pour les suivantes.
  await changeSetting(ctx, 'allocation.reservationMode', { value: 'covered' });
  const suivante = await engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'atelier', amount: 10 });
  assert.equal(suivante.envelope.subItemReservationMode, 'covered');
  const [ancienne] = await engine.envelopes.listEnvelopes(ctx);
  assert.equal(ancienne.envelope.subItemReservationMode, 'declared');

  // Une formule changée recompile les calculs qui l'emploient, tout de suite et pour tous.
  const plafond = await changeFormula(ctx, 'envelopes.ceiling', { expression: 'allocation * 2 + approved' });
  assert.deepEqual([plafond.expression, plafond.initial, plafond.example], ['allocation * 2 + approved', 'allocation + approved', { given: { allocation: 2000, approved: 300 }, gives: 4300 }]);
  assert.equal((await chiffres()).ceilingCents, 400000);
  assert.equal((await listFormulas(ctx)).find((f) => f.key === 'envelopes.ceiling').expression, 'allocation * 2 + approved');
  await changeFormula(ctx, 'envelopes.ceiling');
  assert.equal((await chiffres()).ceilingCents, 200000);
  for (const [expression, message] of [
    ['allocation + autre', /« autre »/], ['allocation +', /incomplète/], ['', /vide/], ['foo(1)', /« foo »/], ['min()', /« min »/],
    ['(allocation', /« \) »/], ['allocation $ 2', /« \$ »/], ['allocation allocation', /inattendu/], [`${'('.repeat(70)}1${')'.repeat(70)}`, /64/], ['1'.repeat(5000), /4096/],
  ]) await assert.rejects(changeFormula(ctx, 'envelopes.ceiling', { expression }), (err) => err.code === 'FORMULA_INVALID' && message.test(err.message), expression.slice(0, 20));
  await assert.rejects(changeFormula(ctx, 'inconnue', { expression: '1' }), { code: 'NOT_FOUND' });
});

test('Une formule vaut la même chose en JavaScript et dans la base, valeurs inconnues comprises', async (t) => {
  const { engine, pool } = await ouvrirMoteur(t, {});
  const formules = await engine.calculations.listFormulas(ctx);
  assert.ok(formules.length >= 19);
  for (const { key, expression, initial, decimals, inputs, example } of formules) {
    assert.equal(expression, initial);
    assert.deepEqual(Object.keys(example.given).sort(), [...inputs].sort(), key);
    const gives = engine.assembly.catalog.formulas[key].example.gives;
    assert.equal(Math.round(example.gives * 10 ** decimals) / 10 ** decimals, gives, key);
  }
  const expressions = [
    'a + b * c', '(a - b) / c', '-a', 'a / 0', 'min(a, b, c)', 'max(a, b)', 'abs(a - b)', 'round(a / 3)', 'round(a / 3, 2)', 'round(-2.5)', 'round(2.5)', 'roundUp(a / 7)',
    'roundDown(-a / 7)', 'power(a, 2)', 'percent(a, b)', 'percent(a, 0)', 'if(a > b, a, b)', 'if(a == b, 1, 0)', 'if(a != b, 1, unknown())', 'ifUnknown(a, 7)', 'ifUnknown(a / b, c)',
    'if(a, b, c)', 'a >= b', 'a <= b', 'a < b', 'min(ifUnknown(a, 0), 5) * 2 - 1', 'if(b > 0, round(a * (1 - c / b)), unknown())',
  ];
  const cas = [{ a: 10, b: 4, c: 3 }, { a: null, b: 4, c: 3 }, { a: 5, b: 0, c: null }, { a: -7, b: -7, c: 2 }, { a: 0, b: 0, c: 0 }];
  const paires = expressions.flatMap((expression) => cas.map((valeurs) => ({ expression, valeurs })));
  const attendu = paires.map(({ expression, valeurs }) => f_evaluate(f_parseFormula(expression), (nom) => valeurs[nom]));
  const colonnes = paires.map(({ expression, valeurs }, i) => `(${f_formulaToSql(f_parseFormula(expression)).replace(/\{(\w)\}/g, (_, nom) => `(${valeurs[nom] ?? 'NULL'})::numeric`)})::float8 AS c${i}`);
  const { rows: [ligne] } = await pool.query(`SELECT ${colonnes.join(', ')}`);
  paires.forEach(({ expression, valeurs }, i) => {
    const [js, sql] = [attendu[i], ligne[`c${i}`]];
    assert.ok(js === null ? sql === null : Math.abs(js - sql) < 1e-9, `${expression} avec ${JSON.stringify(valeurs)} : ${js} en JavaScript, ${sql} dans la base`);
  });
  assert.throws(() => f_parseFormula('1 +'), F_FormulaError);
});

test('Une lecture garde ses résultats ; seul ce qui a changé se recalcule', async (t) => {
  const { schema, pool, engine, id, verser, chiffres } = await atelier(t);
  const ouvrir = async (jour = '2026-11-10', mode = 'full') => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [{ p_opened }] } = await client.query(`CALL "${schema}"."F_PROC_open_batch"('nora', $1::date, NULL, $2::text, true, NULL)`, [jour, mode]);
      return Object.fromEntries(p_opened.map((lecture) => [lecture.reading, lecture.outcome]));
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  };
  const toutes = (etat) => ({ envelopes: etat, items: etat, balances: etat, abandonment: etat, settlements: 'computed', sources: etat });
  assert.deepEqual(await ouvrir(), toutes('computed'));
  await chiffres();
  assert.deepEqual(await ouvrir(), toutes('reused'), 'la lecture du moteur a gardé ses résultats, sauf celle qui se demande à part');
  assert.deepEqual(await ouvrir('2026-11-11'), toutes('computed'), 'un autre jour se recalcule');
  await verser('movements', [mouvement('m2', 100)]);
  assert.equal((await ouvrir()).envelopes, 'computed', 'un versement périme les résultats');
  await chiffres();
  await engine.envelopes.createEnvelope({ userId: 'sami' }, { requestKey: cle(), targetType: 'atelier', amount: 5 });
  assert.deepEqual(await ouvrir(), toutes('reused'), 'l’écriture d’un autre profil ne périme rien');
  await engine.lifecycle.setReturn(ctx, id, { expectedRevision: 1, sourceType: 'piece', sourceId: 'moteur', amount: 3 });
  assert.equal((await ouvrir()).envelopes, 'computed');
  await assert.rejects(ouvrir('2026-11-10', 'au-hasard'), /Mode de lecture inconnu/);

  // Oublier un profil ne touche pas aux autres.
  await chiffres();
  await engine.envelopes.listEnvelopes({ userId: 'sami' });
  await pool.query(`CALL "${schema}"."F_PROC_forget_results"('nora')`);
  const { rows } = await pool.query(`SELECT DISTINCT f.user_id FROM "${schema}"."F_fingerprints" f`);
  assert.deepEqual(rows, [{ user_id: 'sami' }]);
  assert.equal((await chiffres()).paidCents, 12100);
});
