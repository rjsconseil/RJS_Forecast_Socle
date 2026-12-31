// Champs figés (socle/champs-figes.mjs) : une saisie de fondation se pose une fois ; ensuite seul l'administrateur la
// corrige, avec un motif, et l'objet garde la trace de chaque correction. Premier champ figé : le point de départ du
// patrimoine (montant et date).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle, makeUser, rejects, sansPointDeDepart } from './helpers.mjs';
import { champsFigesDe, garderFige } from '../../m_moteur/api/m_settings/m_frozen_fields.mjs';

test('les modules déclarent leurs champs figés : le point de départ du patrimoine (montant et date)', async () => {
  const { socle } = await makeSocle();
  const champs = champsFigesDe(socle).map((d) => [d.champ, d.kind, d.field, d.type]);
  assert.deepEqual(champs, [['openingStock', 'patrimoine', 'openingStockCents', 'money'], ['openingDate', 'patrimoine', 'openingDate', 'date']]);
});

test('garderFige : un champ vide se remplit, la même valeur passe, une autre valeur est refusée', () => {
  garderFige({ kind: 'patrimoine', id: 'pat_1', openingStockCents: null }, 'openingStockCents', 500, 'openingStock');
  garderFige({ kind: 'patrimoine', id: 'pat_1', openingStockCents: 500 }, 'openingStockCents', 500, 'openingStock');
  assert.throws(() => garderFige({ kind: 'patrimoine', id: 'pat_1', openingStockCents: 500 }, 'openingStockCents', 600, 'openingStock'), (e) => e.code === 'FROZEN_FIELD' && e.details.champ === 'openingStock');
});

test('le point de départ posé à la création ne se modifie plus par le user, ni par la fiche ni par le projet de vie', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await camille(socle);
  const pat = () => socle.stateOf(ctx).patrimoines[bundle.patrimoineId];
  await rejects(socle.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, { expectedRevision: pat().revision, openingStock: 9000 }), 'FROZEN_FIELD');
  await rejects(socle.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, { expectedRevision: pat().revision, openingDate: '2026-09-01' }), 'FROZEN_FIELD');
  // Le même montant renvoyé tel quel et le patrimoine visé restent libres.
  await socle.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, { expectedRevision: pat().revision, openingStock: 12000, objective: 60000 });
  assert.equal(pat().openingStockCents, 1200000);
  assert.equal(pat().objectiveCents, 6000000);
});

test('le point de départ est obligatoire à la création (0 ou négatif admis), jamais inconnu', async () => {
  const { socle } = await makeSocle();
  await rejects(socle.modules.users.createUser({ requestKey: 'creation-sans-depart', label: 'Sans', userType: 'individuel' }), 'VALIDATION');
  await rejects(socle.modules.users.createUser({ requestKey: 'creation-depart-vide', label: 'Vide', userType: 'individuel', openingStock: null }), 'VALIDATION');
  const { ctx, bundle } = await makeUser(socle, { openingStock: -300 });
  assert.equal(socle.stateOf(ctx).patrimoines[bundle.patrimoineId].openingStockCents, -30000);
});

test('un ancien compte au point de départ encore vide le pose une fois, puis il se fige', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await makeUser(socle);
  await sansPointDeDepart(socle, ctx);
  const pat = () => socle.stateOf(ctx).patrimoines[bundle.patrimoineId];
  assert.equal(pat().openingStockCents, null);
  await socle.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, { expectedRevision: pat().revision, openingStock: 300, openingDate: '2026-08-01' });
  assert.equal(pat().openingStockCents, 30000);
  await rejects(socle.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, { expectedRevision: pat().revision, openingStock: 400 }), 'FROZEN_FIELD');
});

test('l’administration corrige un champ figé avec un motif ; l’objet garde la trace et le journal la commande', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await camille(socle);
  const admin = socle.modules.administration;
  const lu = await admin.champsFiges();
  const ligne = lu.champs.find((c) => c.champ === 'openingStock').users.find((u) => u.userId === bundle.userId);
  assert.equal(ligne.valeur, 12000);
  assert.equal(ligne.renseigne, true);
  assert.deepEqual(ligne.corrections, []);

  // Motif obligatoire, version attendue, valeur contrôlée comme à la création.
  await rejects(admin.corrigerChampFige(null, 'openingStock', { userId: bundle.userId, valeur: 11000, expectedRevision: ligne.revision }), 'VALIDATION');
  await rejects(admin.corrigerChampFige(null, 'openingStock', { userId: bundle.userId, valeur: 11000, motif: 'Relevé bancaire', expectedRevision: ligne.revision + 5 }), 'STALE_VERSION');
  await rejects(admin.corrigerChampFige(null, 'openingStock', { userId: bundle.userId, valeur: 'onze', motif: 'Relevé bancaire', expectedRevision: ligne.revision }), 'VALIDATION');
  await rejects(admin.corrigerChampFige(null, 'objective', { userId: bundle.userId, valeur: 1, motif: 'x', expectedRevision: 1 }), 'NOT_FOUND');
  await rejects(admin.corrigerChampFige(null, 'openingStock', { userId: 'usr_inconnu', valeur: 1, motif: 'x', expectedRevision: 1 }), 'NOT_FOUND');

  const out = await admin.corrigerChampFige(null, 'openingStock', { userId: bundle.userId, valeur: 11000.5, motif: 'Relevé bancaire du 1er août', expectedRevision: ligne.revision });
  assert.equal(out.valeur, 11000.5);
  const pat = socle.stateOf(ctx).patrimoines[bundle.patrimoineId];
  assert.equal(pat.openingStockCents, 1100050);
  assert.equal(pat.corrections.length, 1);
  assert.deepEqual([pat.corrections[0].ancienne, pat.corrections[0].nouvelle, pat.corrections[0].motif], [1200000, 1100050, 'Relevé bancaire du 1er août']);
  assert.equal(socle.state.journal.at(-1).command, 'corrigerChampFige');

  const relu = (await admin.champsFiges()).champs.find((c) => c.champ === 'openingStock').users.find((u) => u.userId === bundle.userId);
  assert.equal(relu.corrections.length, 1);
  assert.deepEqual([relu.corrections[0].ancienne, relu.corrections[0].nouvelle], [12000, 11000.5], 'montrée en euros');

  // La même valeur n'écrit rien.
  const rev = socle.state.revision;
  const same = await admin.corrigerChampFige(null, 'openingStock', { userId: bundle.userId, valeur: 11000.5, motif: 'Doublon', expectedRevision: relu.revision });
  assert.equal(same.written, false);
  assert.equal(socle.state.revision, rev);

  // Le chiffre « Point de départ » suit la correction.
  const d = await admin.corrigerChampFige(null, 'openingDate', { userId: bundle.userId, valeur: '2026-08-02', motif: 'Date du relevé', expectedRevision: relu.revision });
  assert.equal(d.valeur, '2026-08-02');
});

test('les routes des champs figés sont réservées à l’administration : aucune famille de réglages ne les ouvre', async () => {
  const { familleDeLaRoute } = await import('../../m_moteur/api/m_settings/m_rights.mjs');
  assert.equal(familleDeLaRoute('GET', '/api/admin/champs-figes'), null);
  assert.equal(familleDeLaRoute('POST', '/api/admin/champs-figes/openingStock/corriger'), null);
});
