// Listes système (Réglages › Formats et listes) : un seul mécanisme pour toutes les listes de valeurs dont le code
// dépend. Clés fixes, libellés et ordre réglables pour tout le site ; les modules lisent la table vivante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeSocle, rejects } from './helpers.mjs';
import { LISTES_SYSTEME, listeSysteme, reinitialiserListes } from '../../m_moteur/api/m_settings/m_system_lists.mjs';
import { TASK_STATUS_LABEL } from '../src/modules/core/rules.mjs';
import { CADENCE_LABEL } from '../src/modules/cycle/cadences.mjs';

test('listes système : valeurs d’origine, libellés et ordre réglables, clés fixes, retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const liste = (key) => admin.listesSysteme({}).listes.find((l) => l.key === key);
  assert.equal(admin.listesSysteme({}).listes.filter((l) => !l.key.startsWith('aa.')).length, LISTES_SYSTEME.length, 'les listes du socle (celles des applications s’y ajoutent)');
  assert.deepEqual(liste('taches.statut').valeurs.map((x) => x.cle), ['todo', 'blocked', 'doing', 'done']);
  assert.equal(TASK_STATUS_LABEL.done, 'Terminée');

  const valeurs = structuredClone(liste('taches.statut').valeurs);
  // On ne peut ni ajouter, ni retirer, ni renommer une clé, ni laisser un libellé vide.
  await rejects(admin.setParameter('liste.taches.statut', { value: [...valeurs, { cle: 'archived', libelle: 'Archivée' }], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('liste.taches.statut', { value: valeurs.slice(1), expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('liste.taches.statut', { value: [{ cle: 'fini', libelle: 'Fini' }, ...valeurs.slice(1)], expectedRevision: 0 }), 'VALIDATION');
  await rejects(admin.setParameter('liste.taches.statut', { value: [{ ...valeurs[0], libelle: '  ' }, ...valeurs.slice(1)], expectedRevision: 0 }), 'VALIDATION');

  // Libellé et ordre réglés : la table vivante des modules suit dès la lecture suivante de l'état.
  const reglee = [{ cle: 'done', libelle: 'Faite' }, ...valeurs.filter((x) => x.cle !== 'done')];
  await admin.setParameter('liste.taches.statut', { value: reglee, expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(TASK_STATUS_LABEL.done, 'Faite');
  assert.deepEqual(Object.keys(TASK_STATUS_LABEL), ['done', 'todo', 'blocked', 'doing']);
  assert.equal(listeSysteme('taches.statut'), TASK_STATUS_LABEL, 'une seule table, la même pour tous les modules');
  assert.equal(CADENCE_LABEL.monthly, 'Mensuelle', 'les autres listes ne bougent pas');

  // Réglage global : il survit au rechargement ; on revient ensuite aux valeurs d'origine.
  const after = (await reload()).modules.administration;
  const l = after.listesSysteme({}).listes.find((x) => x.key === 'taches.statut');
  assert.equal(l.valeurs[0].libelle, 'Faite');
  assert.equal(TASK_STATUS_LABEL.done, 'Faite');
  await after.resetParameter('liste.taches.statut', { expectedRevision: l.parameter.revision });
  after.listesSysteme({});
  assert.equal(TASK_STATUS_LABEL.done, 'Terminée');
  reinitialiserListes();
});

test('listes système : le site déclare les mêmes listes et les mêmes valeurs d’origine que le grand noyau', async () => {
  const source = await readFile(new URL('../../web/src/app/core/listes.ts', import.meta.url), 'utf8');
  const site = [...source.matchAll(/\{ key: '([^']+)', famille: '([^']+)', label: '([^']+)',\s*valeurs: \[([^\]]*)\] \}/g)]
    .map(([, key, famille, label, corps]) => ({ key, famille, label, valeurs: [...corps.matchAll(/v\('([^']+)', '([^']+)'\)/g)].map(([, cle, libelle]) => ({ cle, libelle })) }));
  assert.deepEqual(site, LISTES_SYSTEME);
});

test('listes système : la météo et le suivi de clôture lisent leurs noms dans les listes réglées', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { WEATHERS } = await import('../src/modules/mon-projet-de-vie/meteo.mjs');
  const { ACTION_CATEGORIES } = await import('../src/modules/mon-projet-de-vie/cycle-actions.mjs');
  assert.equal(WEATHERS.orage.label, 'Orageux');
  assert.equal(ACTION_CATEGORIES.find((c) => c.key === 'caps').label, 'Plafonds et postes');
  const temps = admin.listesSysteme({}).listes.find((l) => l.key === 'meteo.temps').valeurs.map((x) => (x.cle === 'orage' ? { ...x, libelle: 'Tempête' } : x));
  await admin.setParameter('liste.meteo.temps', { value: temps, expectedRevision: 0 });
  const categories = admin.listesSysteme({}).listes.find((l) => l.key === 'cloture.categories').valeurs.map((x) => (x.cle === 'caps' ? { ...x, libelle: 'Plafonds' } : x));
  await admin.setParameter('liste.cloture.categories', { value: categories, expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(WEATHERS.orage.label, 'Tempête');
  assert.equal({ ...WEATHERS.orage }.label, 'Tempête', 'une copie de l’objet garde le nom réglé');
  assert.equal(JSON.parse(JSON.stringify(ACTION_CATEGORIES)).find((c) => c.key === 'caps').label, 'Plafonds');
  reinitialiserListes();
  assert.equal(WEATHERS.orage.label, 'Orageux');
});

test('contrôle des listes : aucune table de libellés écrite en dur au-delà du plafond', async () => {
  const { releveListes, verifier, plafond } = await import('../../scripts/controle-listes.mjs');
  const releve = releveListes();
  assert.deepEqual(verifier(releve), []);
  assert.ok(releve.length <= plafond());
  assert.ok(!releve.some((r) => r.fichier.endsWith('core/listes.ts')), 'les déclarations des listes ne sont pas comptées');
  assert.ok(!releve.some((r) => r.nom === 'KIND_LABEL' || r.nom === 'BUDGET_STATE_LABEL'), 'les tables lues dans les listes système ne sont pas comptées');
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
});

test('listes réglées alignées sur le code : une valeur retirée disparaît, une valeur ajoutée prend son libellé d’origine', async () => {
  const { alignerSurLOrigine } = await import('../../m_moteur/api/m_settings/m_system_lists.mjs');
  const origine = [{ cle: 'a', libelle: 'A' }, { cle: 'b', libelle: 'B' }, { cle: 'c', libelle: 'C' }];
  const regle = [{ cle: 'b', libelle: 'Bé' }, { cle: 'retiree', libelle: 'Ancienne' }, { cle: 'a', libelle: 'Ah' }];
  assert.deepEqual(alignerSurLOrigine(regle, origine), [{ cle: 'b', libelle: 'Bé' }, { cle: 'a', libelle: 'Ah' }, { cle: 'c', libelle: 'C' }]);
  assert.deepEqual(alignerSurLOrigine(null, origine), origine);
});
