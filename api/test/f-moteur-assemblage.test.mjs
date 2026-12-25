// Moteur de Financement : ses organes, la grammaire de ses pistons, et ce qu'un hôte y branche. Le moteur général se monte sans les
// enveloppes, avec un organe d'une autre solution (un prêt) que le moteur ne connaît pas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { f_createEngine } from '../../f_moteur/api/f_engine.mjs';
import { f_createScript } from '../../f_moteur/base-de-donnees/f_script.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';
import { f_isExtensionName, f_letterOf, f_stageOf, f_stageViolations } from '../../f_moteur/shared/f_grammar.mjs';
import { F_ENGINE_ORGANS, F_FORECAST_ORGANS, F_GENERAL_ORGANS, f_assembleCatalog } from '../../f_moteur/shared/f_manifest.mjs';
import { cle, ouvrirMoteur } from './f-moteur-outils.mjs';

const ctx = { userId: 'nora' };

test('Dix organes en deux parties : la partie générale ne connaît pas l’autre', () => {
  assert.deepEqual(F_ENGINE_ORGANS.map((o) => o.code), ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10']);
  assert.deepEqual([F_GENERAL_ORGANS.length, F_FORECAST_ORGANS.length], [5, 5]);
  assert.ok(!F_GENERAL_ORGANS.some((o) => o.id === 'envelopes'), 'les enveloppes sont hors du moteur général');
  const general = JSON.stringify(F_GENERAL_ORGANS);
  for (const mot of ['envelope', 'enveloppe', 'overrun', 'dépassement']) assert.ok(!general.toLowerCase().includes(mot), mot);
  for (const organ of F_ENGINE_ORGANS) for (const text of [organ.label, organ.purpose]) assert.ok(text.en && text.fr, organ.code);
  // Tout message existe dans les deux langues, avec les mêmes repères.
  const reperes = (texte) => [...texte.matchAll(/\{\w+\}/g)].map(([m]) => m).sort();
  for (const [key, text] of Object.entries(f_assembleCatalog().messages)) assert.deepEqual(reperes(text.en), reperes(text.fr), key);
});

test('La grammaire des pistons : un chiffre pour un étage, une lettre pour une famille connue', () => {
  assert.deepEqual(['F_EXT_0_links', 'F_EXT_9_x', 'F_EXT_L_open', 'F_EXT_sql'].map(f_isExtensionName), [true, true, true, true]);
  assert.deepEqual(['F_EXT_10_x', 'F_EXT_Z_open', 'M_EXT_0_x', 'F_EXT_', 'F_envelopes'].map(f_isExtensionName), [false, false, false, false, false]);
  assert.deepEqual([f_stageOf('F_EXT_3_returns'), f_stageOf('F_EXT_L_open'), f_letterOf('F_EXT_G_x'), f_letterOf('F_EXT_Q_x')], [3, null, 'G', null]);
  assert.deepEqual(f_stageViolations('F_EXT_3_a', ['F_EXT_2_b', 'F_EXT_3_c', 'F_EXT_4_d', 'F_EXT_3_a']), ['F_EXT_3_c', 'F_EXT_4_d']);
});

test('Un branchement mal nommé, en double ou sans prise est refusé avec le nom de qui le donne', () => {
  const refuse = (providers, motif, organs) => assert.throws(() => f_assemble({ providers, ...(organs ? { organs } : {}) }), motif);
  refuse([{ id: 'hote', F_EXT_Q_autre: 1 }], /hote · F_EXT_Q_autre : ce nom ne suit pas la grammaire/);
  refuse([{ id: 'hote', F_EXT_C_autre: 1 }], /hote · F_EXT_C_autre : aucun organe monté n’a cette prise/);
  refuse([{ id: 'hote', F_EXT_C_targets: {} }], /aucun organe monté/, F_GENERAL_ORGANS);
  refuse([{ F_EXT_T_period: () => null }, { F_EXT_T_period: () => null }], /fournisseur 2 · F_EXT_T_period : un autre fournisseur/);
  refuse([{ F_EXT_C_targets: { a: {} } }, { F_EXT_C_targets: { a: {} } }], /« F_EXT_C_targets.a » est déjà branché/);
  refuse([{ F_EXT_T_vocabulary: { source: { cycle: 'x' } } }, { F_EXT_T_vocabulary: { source: { cycle: 'y' } } }], /source.cycle/);
  refuse([{ F_EXT_T_vocabulary: { envelopeStatus: { perdue: 'perdue' } } }], /la liste est fermée/);
  refuse([{ F_EXT_T_vocabulary: { inconnue: {} } }], /liste inconnue/);
  refuse([{ F_EXT_T_messages: { 'pas.une.cle': 'x' } }], /message inconnu/);
  refuse([{ F_EXT_sql: { bus: 'F_EXT_0_links' } }], /une liste est attendue/);
  refuse([{ F_EXT_sql: [{ bus: 'F_EXT_0_ailleurs' }] }], /n’a la prise « F_EXT_0_ailleurs »/);
  refuse([{ F_EXT_sql: [{ piston: 'F_EXT_0_ailleurs', sql: '' }] }], /étages 1 à 9/);
  refuse([{ F_EXT_sql: [{ piston: 'F_EXT_4_envelopes', sql: '' }] }], /existe déjà/);
  refuse([{ F_EXT_sql: [{ piston: 'F_EXT_6_x', sql: '', reading: 'items' }] }], /la lecture « items » existe déjà/);
  refuse([{ F_EXT_sql: [{}] }], /« bus » ou « piston » attendu/);
  refuse([{ F_EXT_G_schema: () => {} }], /ce piston existe déjà/);
  refuse([{ F_EXT_C_schema: { autre: {} } }], /genre inconnu « autre »/);
  refuse([{ F_EXT_C_schema: { envelope: { details: { autre: {} } } } }], /détail inconnu/);
  // Une valeur donnée deux fois à l'identique n'existe pas : chaque prise dit comment elle réunit, et les listes s'ajoutent.
  const reunis = f_assemble({ providers: [{ id: 'a', F_EXT_T_vocabulary: { source: { don: 'don' } }, autre: 1 }, { id: 'b', F_EXT_T_vocabulary: { source: { legs: { label: { fr: 'Legs' }, groups: ['single'] } } } }], locale: 'fr' });
  assert.deepEqual(reunis.vocabulary.codes('source'), ['cycle', 'patrimoine', 'multi', 'don', 'legs']);
  assert.equal(reunis.vocabulary.label('source', 'legs'), 'Legs');
});

test('Une fiche d’organe incorrecte est refusée au montage', () => {
  const [registre, stockage] = F_GENERAL_ORGANS;
  const essai = (fiche) => () => f_assembleCatalog([registre, stockage, { code: 'F20', id: 'essai', part: 'general', requires: ['registry'], ...fiche }]);
  assert.throws(essai({ code: 'X1' }), /code .* attendus/);
  assert.throws(essai({ part: 'ailleurs' }), /partie inconnue/);
  assert.throws(essai({ code: 'F2' }), /déjà monté/);
  assert.throws(essai({ requires: ['envelopes'] }), /n’est pas monté avant lui/);
  assert.throws(essai({ together: ['decisions'] }), /se monte avec « decisions »/);
  assert.throws(essai({ pistons: ['F_EXT_G_x'] }), /nom de piston incorrect/);
  assert.throws(essai({ buses: { F_EXT_1_x: { columns: [] } } }), /étage 0/);
  assert.throws(essai({ guards: { F_EXT_H_x: {} } }), /n’a pas sa place/);
  assert.throws(essai({ messages: registre.messages }), /déjà déclaré par F1/);
  assert.throws(essai({ formulas: { f: { expression: 'a + b', example: { given: { a: 1 } } } } }), /valeur sans exemple « b »/);
  assert.throws(essai({ readings: { r: { piston: 'F_EXT_1_x' } } }), /Lecture sans piston/);
  assert.throws(essai({ filters: { F_FUNC_x: ['inconnue', 'x'] } }), /liste inconnue/);
  assert.throws(essai({ kinds: { k: { table: 'F_k', fields: { a: 'list:inconnue' } } } }), /cite « inconnue »/);
  assert.throws(essai({ kinds: { k: { table: 'F_k', fields: { a: 'couleur' } } } }), /écriture inconnue/);
  const forecast = F_FORECAST_ORGANS[0];
  assert.throws(() => f_assembleCatalog([...F_GENERAL_ORGANS, forecast, { code: 'F20', id: 'essai', part: 'general', requires: ['time'] }]), /la partie générale ne peut pas s’appuyer sur F6/);

  // Une machine à états se tient : départ, arrivée, aucune impasse.
  const machine = (values, transitions) => () => f_assemble({ organs: [registre, stockage, { code: 'F20', id: 'essai', part: 'general', lists: { etat: { values, transitions } } }] });
  assert.throws(machine({ a: {} }, {}), /aucun état de départ/);
  assert.throws(machine({ a: { initial: true }, b: { terminal: true }, c: { terminal: true } }, { a: ['b'] }), /jamais atteint « c »/);
  assert.throws(machine({ a: { initial: true } }, {}), /sans issue « a »/);
  assert.throws(machine({ a: { initial: true }, b: { terminal: true } }, { a: ['b', 'b'] }), /redondant/);
  assert.throws(machine({ a: { initial: true }, b: { terminal: true } }, { a: ['b'], b: ['a'] }), /état final « b »/);
  assert.throws(machine({ a: { initial: true } }, { a: ['c'] }), /état inconnu « c »/);
});

test('Un piston lit seulement les étages plus bas, et dit ses formules en entier', () => {
  const [general] = [F_GENERAL_ORGANS];
  const script = (sql, plus = {}) => () => f_createScript({ assembly: f_assemble({ organs: [...general, { code: 'F20', id: 'essai', part: 'general', requires: ['calculations'], pistons: { F_EXT_2_x: sql }, formulas: { double: { expression: 'a * 2', label: 'x', purpose: 'x', example: { given: { a: 1 } } } }, ...plus }] }) });
  const piston = (corps) => `CREATE FUNCTION "F_EXT_2_x"(p_profile text, p_day date) RETURNS TABLE (id text) AS $$ ${corps} $$;`;
  assert.throws(script(piston('SELECT 1 FROM "F_EXT_3_y"()'), { pistons: { F_EXT_2_x: piston('SELECT 1 FROM "F_EXT_3_y"()'), F_EXT_3_y: '' } }), /étage 2\) ne peut pas lire F_EXT_3_y/);
  assert.throws(script(piston('SELECT 1 FROM "F_EXT_1_z"()')), /n’existe pas/);
  assert.throws(script('SELECT 1'), /Piston illisible/);
  assert.throws(script(piston('SELECT @formula(triple | a => 1)')), /formule inconnue « triple »/);
  assert.throws(script(piston('SELECT @formula(double | b => 1)')), /attend « a », reçu « b »/);
  assert.throws(script(piston('SELECT @formula(double | a => 1, a => 2)')), /une seule fois par nom/);
  assert.throws(script(piston('SELECT @formula(double | a => 1')), /parenthèse jamais fermée/);
  assert.throws(script(piston('SELECT @sum_where(double | a => 1)')), /condition attendue/);
  assert.throws(script(piston('SELECT @sum(double ; vrai | a => 1)')), /pas de condition/);
  assert.throws(() => f_createScript({ assembly: f_assemble({ providers: [{ F_EXT_sql: [{ bus: 'F_EXT_0_links', from: 't', select: { user_id: 'a', envelope_id: 'b', container_id: 'c' } }] }] }), sensors: false }), /brancher ses compteurs/);
  const branche = (select) => () => f_createScript({ assembly: f_assemble({ providers: [{ F_EXT_sql: [{ bus: 'F_EXT_0_links', from: 't', select }] }] }) });
  assert.throws(branche({ user_id: 'a' }), /colonnes attendues « envelope_id, container_id »/);
  assert.throws(branche({ user_id: 'a', envelope_id: 'b', container_id: 'c', couleur: 'd' }), /colonnes inconnues « couleur »/);
  assert.throws(() => f_createScript({ assembly: f_assemble(), schema: 'pas un nom' }), /Nom de schéma refusé/);
});

/** Un organe d'une autre solution : des prêts, sur le moteur général seul. */
const PRETS = {
  code: 'F11', id: 'loans', part: 'general', requires: ['calculations'],
  label: { en: 'Loans', fr: 'Prêts' }, purpose: { en: 'Lends an amount and follows what is left to repay.', fr: 'Prête un montant et suit ce qui reste à rendre.' },
  kinds: {
    loan: { collection: 'loans', table: 'F_loans', prefix: 'loan', label: { en: 'Loan', fr: 'Prêt' }, fields: { borrower: 'text!', amountCents: 'bigint>0!', status: 'list:loanStatus' }, uniques: [{ name: 'F_loans_open_uniq', columns: ['user_id', 'borrower'], where: 'status = @code(loanStatus.open)' }] },
    repayment: { collection: 'repayments', table: 'F_repayments', prefix: 'rep', label: { en: 'Repayment', fr: 'Remboursement' }, fields: { loanId: 'ref:loan!', amountCents: 'bigint>0!', on: 'date!' }, indexes: [['loanId']] },
  },
  lists: { loanStatus: { kind: 'loan', field: 'status', values: { open: { label: { en: 'Open', fr: 'Ouvert' }, initial: true }, closed: { code: 'clos', label: { en: 'Closed', fr: 'Clos' }, terminal: true } }, transitions: { open: ['closed'] } } },
  formulas: { 'loans.left': { expression: 'max(0, lent - repaid)', label: { en: 'Left to repay', fr: 'Reste à rendre' }, purpose: { en: 'Lent minus repaid.', fr: 'Prêté moins rendu.' }, example: { given: { lent: 100, repaid: 30 }, gives: 70 } } },
  pistons: { F_EXT_1_loans: `CREATE FUNCTION "F_EXT_1_loans"(p_profile text, p_day date) RETURNS TABLE (id text, "leftCents" bigint) AS $$
    SELECT l.id, (@formula(loans.left | lent => l."amountCents", repaid => coalesce(sum(r."amountCents"), 0)))::bigint
    FROM "F_loans" l LEFT JOIN "F_repayments" r ON (r.user_id, r."loanId") = (l.user_id, l.id) AND r."on" <= p_day
    WHERE l.user_id = p_profile GROUP BY l.id ORDER BY l.id $$;` },
  readings: { loans: { piston: 'F_EXT_1_loans', position: 10 } },
  levers: {
    F_EXT_L_lend: { method: 'POST', path: '/loans', label: { en: 'Lend', fr: 'Prêter' } },
    F_EXT_L_repay: { method: 'POST', path: '/loans/:id/repay', label: { en: 'Repay', fr: 'Rendre' } },
  },
  messages: { 'loan.tooMuch': { en: 'Only {left} left to repay.', fr: 'Il ne reste que {left} à rendre.' } },
  mount({ registry, objects, calculations }) {
    const { checks, codes, fail, format } = registry;
    const reste = (view, id) => calculations.row(view, 'loans', id).leftCents;
    return {
      lend: (ctx, input) => objects.mutate('lend', ctx, input, { kind: 'loan', creation: true, fields: () => ({ borrower: checks.requiredId('borrower', input.borrower), amountCents: checks.money('amount', input.amount) }), after: (tx, loan) => ({ id: loan.id, left: reste(objects.viewOf(tx), loan.id) }) }),
      repay: (ctx, id, input) => objects.command('repay', ctx, input, (tx, userId) => {
        const view = objects.viewOf(tx);
        const loan = objects.owned(view, 'loan', id, userId);
        const amountCents = checks.money('amount', input.amount);
        const left = reste(view, id);
        if (amountCents > left) fail('FORBIDDEN_BY_RULE', 'loan.tooMuch', { id }, { left: format.money(left) });
        objects.create(tx, 'repayment', { loanId: id, amountCents, on: objects.today() });
        if (amountCents === left) objects.update(tx, loan, { status: codes.loanStatus.closed });
        return { left: reste(view, id), status: objects.get(view, 'loan', id).status };
      }),
    };
  },
};

test('Le moteur général sert une autre solution, sans enveloppes : un organe de prêts, monté par sa seule fiche', async (t) => {
  const { engine, assembly } = await ouvrirMoteur(t, { organs: [...F_GENERAL_ORGANS, PRETS] });
  assert.ok(!assembly.catalog.kinds.envelope && !engine.envelopes);
  const { services } = engine;
  const demander = (method, path, body) => services.handle(ctx, { method, path, body });
  const pret = await demander('POST', '/loans', { requestKey: cle(), borrower: 'sami', amount: 100 });
  assert.equal(pret.left, 10000, 'le calcul de la base voit ce que la commande vient d’écrire');
  await assert.rejects(demander('POST', '/loans', { requestKey: cle(), borrower: 'sami', amount: 5 }), { code: 'UNIQUENESS_VIOLATION' });
  await assert.rejects(demander('POST', '/loans', { requestKey: cle(), borrower: 'lea', amount: 0 }), { code: 'VALIDATION' });
  await assert.rejects(demander('POST', '/loans', { requestKey: 'court', borrower: 'lea', amount: 1 }), (err) => err.details.field === 'requestKey');
  assert.deepEqual(await demander('POST', `/loans/${pret.id}/repay`, { amount: 40 }), { left: 6000, status: 'open', written: true });
  await assert.rejects(demander('POST', `/loans/${pret.id}/repay`, { amount: 70 }), /60,00/);
  assert.deepEqual(await demander('POST', `/loans/${pret.id}/repay`, { amount: 60 }), { left: 0, status: 'clos', written: true });
  await assert.rejects(demander('GET', '/envelopes'), { code: 'NOT_FOUND' });
  assert.deepEqual(services.describe().organs.map((o) => o.id), ['registry', 'storage', 'objects', 'calculations', 'services', 'loans']);
  assert.deepEqual((await services.inspect(ctx)).objects, []);

  // Ce que toute écriture traverse vaut pour cet organe comme pour les autres.
  const ecrire = (geste) => engine.objects.command('essai', ctx, {}, geste);
  const nouveau = (tx, plus) => engine.objects.create(tx, 'loan', { borrower: 'lea', amountCents: 100, ...plus });
  await assert.rejects(ecrire((tx) => nouveau(tx, { couleur: 'bleu' })), (err) => err.details.field === 'couleur');
  await assert.rejects(ecrire((tx) => nouveau(tx, { borrower: null })), (err) => err.details.field === 'borrower');
  await assert.rejects(ecrire((tx) => nouveau(tx, { amountCents: 1.5 })), /nombre entier/);
  await assert.rejects(ecrire((tx) => nouveau(tx, { amountCents: 0 })), /nombre > 0/);
  await assert.rejects(ecrire((tx) => nouveau(tx, { status: 'perdu' })), /valeur de la liste/);
  await assert.rejects(ecrire((tx) => engine.objects.create(tx, 'repayment', { loanId: 'nulle-part', amountCents: 1, on: '2026-11-10' })), { code: 'REFERENCE_NOT_FOUND' });
  await assert.rejects(ecrire((tx) => engine.objects.create(tx, 'repayment', { loanId: pret.id, amountCents: 1, on: '2026-02-30' })), /date AAAA-MM-JJ/);
  await assert.rejects(ecrire((tx) => engine.objects.update(tx, engine.objects.get(tx, 'loan', pret.id), { status: 'open' })), /clos → open/);
});

test('Un hôte ajoute ses gardes, ses suites, ses leviers, ses calculs, ses champs, ses mots et ses erreurs', async (t) => {
  const suivi = [];
  class ErreurDuSite extends Error {
    constructor(code, message, details) { super(message); Object.assign(this, { code, details, site: true }); }
  }
  const hote = {
    id: 'site',
    F_EXT_T_error: (...refus) => new ErreurDuSite(...refus),
    F_EXT_T_format: { money: (cents) => `${cents / 100} CHF` },
    F_EXT_T_messages: { 'overrun.noAllocation': 'Donnez d’abord un montant.' },
    F_EXT_T_vocabulary: { envelopeStatus: { active: { code: 'en-cours', label: 'En cours' } } },
    F_EXT_C_schema: { envelope: { fields: { couleur: 'text', priorite: 'integer>=1=3' } } },
    F_EXT_G_plafond: { kind: 'envelope', mode: 'create', check(_tx, fields) { if (fields.amountCents > 100000) throw new ErreurDuSite('TROP', 'Pas plus de 1 000.', {}); } },
    F_EXT_H_suivi: [
      { kind: 'envelope', mode: 'create', after: (_tx, envelope, avant, { mode, context }) => suivi.push([mode, avant, envelope.amountCents, context.nom]) },
      { kind: 'envelope', mode: 'update', after: (_tx, envelope, avant) => suivi.push(['update', avant.amountCents, envelope.amountCents]) },
    ],
    F_EXT_L_total: ({ objects }) => ({ method: 'GET', path: '/total', label: { en: 'Total', fr: 'Total' }, run: (qui) => objects.read(qui, (view) => ({ total: objects.list(view, 'envelope').reduce((s, e) => s + (e.amountCents ?? 0), 0) })) }),
    F_EXT_sql: [{ piston: 'F_EXT_6_priorities', reading: 'priorities', sql: `CREATE FUNCTION "F_EXT_6_priorities"(p_profile text, p_day date) RETURNS TABLE (id text, rang integer, "ceilingCents" bigint) AS $$
      SELECT e.id, o.priorite, e."ceilingCents" FROM "F_EXT_4_envelopes"(p_profile, p_day) e JOIN "F_envelopes" o ON o.id = e.id ORDER BY e.id $$;` }],
  };
  const { engine } = await ouvrirMoteur(t, { providers: [hote], context: { nom: 'site' } });
  const { envelopes, decisions, services, calculations, objects } = engine;
  const ouverte = await envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet' });
  assert.deepEqual([ouverte.envelope.status, ouverte.figures.statusLabel, ouverte.envelope.couleur, ouverte.envelope.priorite], ['en-cours', 'En cours', null, 3]);
  const { id } = ouverte.envelope;
  await assert.rejects(envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 1001 }), { code: 'TROP' });
  await assert.rejects(decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount: 1 }), (err) => err.site && err.message === 'Donnez d’abord un montant.');
  await envelopes.updateEnvelope(ctx, id, { expectedRevision: 1, amount: 60 });
  await decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount: 12.5 });
  await assert.rejects(decisions.createOverrun(ctx, id, { requestKey: cle(), reason: 'enveloppe', amount: 1 }), /12\.5 CHF/);
  assert.deepEqual(suivi, [['create', null, null, 'site'], ['update', null, 6000]]);
  assert.deepEqual(await services.handle(ctx, { method: 'GET', path: '/total/' }), { total: 6000 });
  assert.deepEqual(await objects.read(ctx, (view) => calculations.reading(view, 'priorities').get(id)), { id, rang: 3, ceilingCents: 6000 });
  await objects.command('patch', ctx, {}, (tx) => ({ id: envelopes.patchEnvelope(tx, id, { couleur: 'bleu', essential: true, taskCostMode: undefined }).id }));
  const { envelope } = await envelopes.readEnvelope(ctx, id);
  assert.deepEqual([envelope.couleur, envelope.essential, envelope.revision], ['bleu', true, 3]);
  assert.deepEqual(services.describe().plugged, {
    stages: [{ name: 'F_EXT_6_priorities', provider: 'site' }], guards: [{ name: 'F_EXT_G_plafond', provider: 'site' }], hooks: [{ name: 'F_EXT_H_suivi', provider: 'site' }],
    levers: [{ name: 'F_EXT_L_total', provider: 'site', method: 'GET', path: '/total', label: 'Total' }],
  });

  // Un montage incomplet se voit tout de suite, avec le nom de ce qui manque.
  const monter = (plus) => () => f_createEngine({ providers: [plus] });
  assert.throws(monter({ F_EXT_G_vide: { kind: 'envelope' } }), /F_EXT_G_vide : fonction « check » attendue/);
  assert.throws(monter({ F_EXT_H_vide: { kind: 'autre', after() {} } }), /genre inconnu « autre »/);
  assert.throws(monter({ F_EXT_C_host: { read() {} } }), /F_EXT_C_host : fonctions attendues « command/);
  assert.throws(monter({ F_EXT_C_targets: { 'pas un type': {} } }), /type de cible incorrect/);
  assert.throws(monter({ F_EXT_C_targets: { projet: { autre() {} } } }), /« autre » n’est pas une fonction attendue/);
  assert.throws(() => f_createEngine({ providers: [{ F_EXT_L_a: { method: 'GET', path: '/envelopes', run() {} } }] }).services.routes(), /déjà prise/);
  assert.throws(() => f_createEngine({ providers: [{ F_EXT_L_a: { method: 'GET', path: '/a' } }] }).services.routes(), /« run » attendue/);
});

test('Un organe n’emploie que ce que sa fiche annonce, et un travail se fait d’une traite', async (t) => {
  const curieux = { code: 'F12', id: 'curious', part: 'general', requires: ['registry'], label: 'x', purpose: 'x' };
  assert.throws(() => f_createEngine({ organs: [...F_GENERAL_ORGANS, { ...curieux, mount: (parts) => ({ a: parts.storage }) }] }), /« storage » n’est pas dans ses besoins/);
  assert.throws(() => f_createEngine({ organs: [...F_GENERAL_ORGANS, { ...curieux, levers: { F_EXT_L_a: { label: 'x' } } }] }), /F_EXT_L_a n’a pas de fonction « a »/);
  await assert.rejects(f_createEngine().envelopes.listEnvelopes(ctx), { code: 'STORAGE_UNAVAILABLE', status: 503 });
  const { engine: { objects } } = await ouvrirMoteur(t, {});
  await assert.rejects(objects.read({}, () => 1), { code: 'CONTEXT_REQUIRED' });
  await assert.rejects(objects.read(ctx, async () => 1), /ne rend pas de promesse/);
  await assert.rejects(objects.read(ctx, (view) => objects.create(view, 'envelope', { targetType: 'x' })), /Écriture pendant une lecture/);
  let tour = 0;
  await assert.rejects(objects.read(ctx, (view) => objects.need(view, `x${tour += 1}`, async () => 1)), /repris 200 fois/);
});
