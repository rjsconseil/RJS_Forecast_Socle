// Modules et applications : la page de configuration de chaque module, les comportements qu'une application attend de ses
// services, le contrôle des appels hors des modules, et ce que la base en garde au fil des mises à jour.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { camille, makeSocle, socleEssai, sqlEssai } from './helpers.mjs';

const refus = (code) => (error) => error.code === code;
const STRICT = { allowMultiplePendingOverruns: false, overrunBillingMode: 'cycle', overrunFundingSource: 'cycle', allowZeroAllocation: false, subItemReservationMode: 'declared', releaseOnInactive: false, reserverEnveloppeSurPrevu: false, etalementActif: false, modeInvestissementActif: false };
const COLLABORATIF = { allowMultiplePendingOverruns: true, overrunBillingMode: 'none', overrunFundingSource: 'cycle', allowZeroAllocation: true, subItemReservationMode: 'covered', releaseOnInactive: true, reserverEnveloppeSurPrevu: false, etalementActif: false, modeInvestissementActif: false };
const enLeviers = (valeurs) => Object.fromEntries(Object.entries(valeurs).map(([k, v]) => ['financement.' + k, v]));
const profilDe = (page, appId) => page.applications.find((a) => a.appId === appId);
const valeursDe = (app) => Object.fromEntries(app.parametres.map((p) => [p.key, p.value]));
const parametre = (page, appId, key) => profilDe(page, appId).parametres.find((p) => p.key === key);

async function site(t) {
  const socle = await socleEssai();
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });
  const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
  const demander = async (code, entree, options = {}) => {
    const r = await chub.demande(code, { entree, ...options });
    return r.status < 400 ? r.donnees : Promise.reject(Object.assign(new Error(r.body?.erreur?.message ?? r.body?.message), { status: r.status, body: r.body }));
  };
  return { socle, demander };
}

test('page d’un module : tous les modules s’ouvrent par leur identifiant, leur nom ou un alias', async (t) => {
  const { demander } = await site(t);
  const modules = await demander('CHUB.ADMIN.MODULES.LISTER');
  assert.equal(modules.length, SOCLE_MODULES.length);
  for (const m of modules) {
    const page = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: m.id });
    assert.equal(page.module.id, m.id);
    assert.ok(Array.isArray(page.parametres) && Array.isArray(page.applications));
    assert.ok(page.parametres.every((p) => p.module === m.id && p.type !== 'formula'));
    assert.equal(Boolean(page.application), m.level === 3, `${m.id} : seule une application a une signature`);
  }
  for (const [nom, id] of [['Financement', 'financement'], ['ObjectManagement', 'object-management'], ['Calendrier', 'calendar'], ['Noyau', 'core'], ['Budget Famille', 'famille'], ['Utilisateurs', 'users'], ['Mon projet de vie', 'mon-projet-de-vie']]) {
    assert.equal((await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: nom })).module.id, id, nom);
  }
  await assert.rejects(demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'inconnu' }), (e) => e.status === 404);
  // Les centaines de libellés, formules et textes gardent leur page de Réglages : ici, on les compte seulement.
  const admin = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'administration' });
  assert.ok(admin.parametres.length < 60 && admin.parametres.some((p) => p.key === 'chub.interfaceActive'));
  assert.ok(admin.ailleurs.find((a) => a.page === 'calculs').nombre > 400);
});

test('applications : chacune a sa signature et un profil complet sur chaque service qu’elle appelle', async (t) => {
  const { socle, demander } = await site(t);
  const lignes = (await socle.store.engine.pool.query('SELECT "appId", "moduleId", "paramKey", "isDefault", revision FROM "M_app_module_params"')).rows;
  for (const app of SOCLE_MODULES.filter((m) => m.level === 3)) {
    const { application } = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: app.id });
    assert.equal(application.signature, app.signature);
    assert.equal(application.actif, true);
    assert.deepEqual(application.services.map((s) => s.id), app.servicesAppeles);
    const attendues = [...socle.parameters.defs.values()].filter((d) => d.modulableParApplication && app.servicesAppeles.includes(d.module)).map((d) => `${d.module}/${d.key}`);
    const siennes = lignes.filter((l) => l.appId === app.id);
    assert.deepEqual(siennes.map((l) => `${l.moduleId}/${l.paramKey}`).sort(), attendues.sort(), `${app.id} : ni manque, ni paramètre propre à un cas`);
    assert.ok(siennes.every((l) => l.isDefault && Number(l.revision) === 1));
  }
  const financement = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'Financement' });
  assert.equal(financement.parametres.length, 9);
  assert.deepEqual(financement.applications.map((a) => a.appId).sort(), ['famille', 'financer', 'mon-projet-de-vie']);
  assert.deepEqual(valeursDe(profilDe(financement, 'mon-projet-de-vie')), enLeviers(STRICT));
  assert.deepEqual(valeursDe(profilDe(financement, 'famille')), enLeviers(COLLABORATIF));
  assert.deepEqual(valeursDe(profilDe(financement, 'financer')), enLeviers(STRICT));
  const mode = parametre(financement, 'famille', 'financement.overrunBillingMode');
  assert.deepEqual([mode.choices, Object.keys(mode.choiceLabels), mode.origin, mode.valeurDuModule], [['cycle', 'none'], ['cycle', 'none'], 'profil livré', 'cycle']);
});

test('réglage d’une application : enregistré, tracé, visible tout de suite, et refusé si la version a changé', async (t) => {
  const { socle, demander } = await site(t);
  const cle = 'financement.overrunBillingMode';
  const vers = { moduleId: 'financement', appId: 'famille', key: cle };
  const definir = (value, expectedRevision, note) => demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { ...vers, value, note }, { contexte: { expectedRevision } });
  const lire = async (appId = 'famille') => parametre(await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'financement' }), appId, cle);
  const enService = (signature) => socle.servicesApps.configService(null, { signature, moduleId: 'financement' })[cle];

  const { parameter } = await definir('cycle', 1, 'Essai');
  assert.deepEqual([parameter.value, parameter.revision, parameter.origin, parameter.defaultValue], ['cycle', 2, 'application', 'none']);
  assert.equal(enService('sig:app:famille'), 'cycle', 'le service suit la nouvelle valeur sans redémarrage');
  const relu = await lire();
  assert.deepEqual(relu.historique.map((h) => [h.revision, h.previous, h.value, h.note]), [[2, 'none', 'cycle', 'Essai']]);
  assert.equal((await lire('mon-projet-de-vie')).revision, 1, 'l’autre application garde son profil');

  await assert.rejects(definir('none', 1), (e) => e.status === 409);
  await assert.rejects(definir('jamais', 2), (e) => e.status === 400);
  await assert.rejects(demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { ...vers, appId: 'navigation', value: 'none' }, { contexte: { expectedRevision: 0 } }), (e) => e.status === 404);

  // Le réglage commun du module ne change que ceux qui n'ont pas d'application.
  await socle.modules.administration.setParameter(cle, { value: 'none', expectedRevision: 0 });
  assert.equal(enService(null), 'none');
  assert.equal(enService('sig:app:famille'), 'cycle');

  const { entries } = await demander('CHUB.ADMIN.REGLAGES.JOURNAL.LIRE');
  assert.equal(entries.find((e) => e.key === `app:famille/financement/${cle}`).label, 'Budget Famille · Ce que devient un dépassement accordé');

  const retabli = (await demander('CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER', vers, { contexte: { expectedRevision: 2 } })).parameter;
  assert.deepEqual([retabli.value, retabli.revision, retabli.origin], ['none', 3, 'profil livré']);
  assert.equal(enService('sig:app:famille'), 'none');
});

test('deux applications ne s’appellent que si elles partagent un groupe actif, sans rien changer dans l’application appelée', async () => {
  const { socle, pgUrl } = await makeSocle();
  const { servicesApps } = socle;
  const { ctx } = await camille(socle);
  const appeler = () => servicesApps.serviceSigne('sig:app:famille', 'mon-projet-de-vie').dashboard(ctx, {});
  assert.throws(appeler, refus('FORBIDDEN_BY_RULE'));
  assert.throws(() => servicesApps.serviceSigne('sig:app:inconnue', 'budget'), refus('FORBIDDEN_BY_RULE'));
  assert.throws(() => servicesApps.serviceSigne('sig:app:famille', 'calendar'), refus('FORBIDDEN_BY_RULE'), 'un service non déclaré');

  await sqlEssai(pgUrl, `INSERT INTO "M_app_groups" (id, libelle, actif) VALUES ('foyer', 'Foyer', false)`);
  await sqlEssai(pgUrl, `INSERT INTO "M_app_group_members" ("groupId", "appId") VALUES ('foyer', 'mon-projet-de-vie'), ('foyer', 'famille')`);
  await servicesApps.recharger();
  assert.throws(appeler, refus('FORBIDDEN_BY_RULE'), 'groupe inactif');
  await sqlEssai(pgUrl, `UPDATE "M_app_groups" SET actif = true WHERE id = 'foyer'`);
  await servicesApps.recharger();
  assert.ok(await appeler());
  assert.deepEqual(servicesApps.application('mon-projet-de-vie').groupes.map((g) => g.membres), [['famille', 'mon-projet-de-vie']]);

  // Une application désactivée n'appelle plus rien.
  await sqlEssai(pgUrl, `UPDATE "M_app_signatures" SET actif = false WHERE "appId" = 'famille'`);
  await servicesApps.recharger();
  assert.throws(() => servicesApps.serviceSigne('sig:app:famille', 'budget'), refus('FORBIDDEN_BY_RULE'));
});

test('un service ne nomme aucune application', async () => {
  const racine = new URL('../src/modules/financement/', import.meta.url);
  for (const fichier of await readdir(racine, { recursive: true })) {
    if (!fichier.endsWith('.mjs')) continue;
    const code = (await readFile(new URL(fichier, racine), 'utf8')).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(code, /['"`](?:sig:app:)?(?:bpm|famille|financer)['"`]/, `financement/${fichier}`);
  }
});

test('mise à jour de la base : signatures, groupes et profils réglés sont repris tels quels', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(async () => { await ancienne.supprimer(); await neuve.supprimer(); });
  await installer(ancienne.url);
  const socle = await createSocle({ pgUrl: ancienne.url, modules: SOCLE_MODULES });
  await socle.modules.administration.setAppParameter(null, 'financement', 'mon-projet-de-vie', 'financement.allowZeroAllocation', { value: true, expectedRevision: 1, note: 'Réglé à la main' });
  await socle.close();
  await sqlEssai(ancienne.url, `INSERT INTO "M_app_groups" (id, libelle, description) VALUES ('foyer', 'Foyer', 'Prévu pour plus tard')`);
  await sqlEssai(ancienne.url, `INSERT INTO "M_app_group_members" ("groupId", "appId") VALUES ('foyer', 'mon-projet-de-vie'), ('foyer', 'famille')`);
  // Un profil livré qui manque (application ou réglage ajoutés depuis) revient à l'installation.
  await sqlEssai(ancienne.url, `DELETE FROM "M_app_module_params" WHERE "appId" = 'famille' AND "paramKey" = 'financement.releaseOnInactive'`);

  await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  const lire = (url) => Promise.all([
    sqlEssai(url, 'SELECT signature, "appId", libelle, niveau, actif FROM "M_app_signatures" ORDER BY signature'),
    sqlEssai(url, 'SELECT id, libelle, description, actif, "updatedAt" FROM "M_app_groups" ORDER BY id'),
    sqlEssai(url, 'SELECT "groupId", "appId", "addedAt" FROM "M_app_group_members" ORDER BY 1, 2'),
    sqlEssai(url, `SELECT "appId", "moduleId", "paramKey", value, "isDefault", revision, note FROM "M_app_module_params" WHERE NOT ("appId" = 'famille' AND "paramKey" = 'financement.releaseOnInactive') ORDER BY 1, 2, 3`),
  ]);
  const [avant, apres] = [await lire(ancienne.url), await lire(neuve.url)];
  assert.deepEqual(apres, avant);
  const regle = apres[3].find((l) => l.appId === 'mon-projet-de-vie' && l.paramKey === 'financement.allowZeroAllocation');
  assert.deepEqual([regle.value, regle.isDefault, Number(regle.revision), regle.note], [true, false, 2, 'Réglé à la main']);
  const [revenue] = await sqlEssai(neuve.url, `SELECT value, "isDefault" FROM "M_app_module_params" WHERE "appId" = 'famille' AND "paramKey" = 'financement.releaseOnInactive'`);
  assert.deepEqual(revenue, { value: true, isDefault: true });
});

test('migration Lot 1.1 : une base existante portant appId=bpm migre sans perte vers mon-projet-de-vie', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(async () => { await ancienne.supprimer(); await neuve.supprimer(); });
  await installer(ancienne.url);
  // Simuler l'état antérieur au Lot 1.1 : signature sig:app:bpm, réglage personnalisé, groupe et entrée de journal.
  await sqlEssai(ancienne.url, `INSERT INTO "M_app_signatures" (signature, "appId", libelle, niveau, actif) VALUES ('sig:app:bpm', 'bpm', 'Budget/Patrimoine Management', 3, true)`);
  await sqlEssai(ancienne.url, `UPDATE "M_app_module_params" SET "appId" = 'bpm', value = 'true'::jsonb, "isDefault" = false, revision = 3, note = 'Réglé avant Lot 1.1' WHERE "appId" = 'mon-projet-de-vie' AND "paramKey" = 'patrimoine.actifsActifs'`);
  await sqlEssai(ancienne.url, `UPDATE "M_app_module_params" SET "appId" = 'bpm' WHERE "appId" = 'mon-projet-de-vie'`);
  await sqlEssai(ancienne.url, `INSERT INTO "M_app_groups" (id, libelle, description) VALUES ('heritage', 'Héritage', 'Groupe historique')`);
  await sqlEssai(ancienne.url, `INSERT INTO "M_app_group_members" ("groupId", "appId") VALUES ('heritage', 'bpm'), ('heritage', 'famille')`);
  await sqlEssai(ancienne.url, `DELETE FROM "M_app_signatures" WHERE "appId" = 'mon-projet-de-vie'`);
  await sqlEssai(ancienne.url, `INSERT INTO "REG_settings_journal" (id, key, famille, revision, value, previous, at, note, "isDefault") VALUES ('jrn_lot11', 'app:bpm/patrimoine/patrimoine.actifsActifs', 'parametres', 3, 'true'::jsonb, 'false'::jsonb, now(), 'Réglé avant Lot 1.1', false)`);

  await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });

  const sigs = await sqlEssai(neuve.url, 'SELECT signature, "appId", libelle, actif FROM "M_app_signatures" ORDER BY "appId"');
  assert.deepEqual(sigs.map((r) => [r.appId, r.signature]), [
    ['famille', 'sig:app:famille'],
    ['financer', 'sig:app:financer'],
    ['mon-projet-de-vie', 'sig:app:mon-projet-de-vie'],
  ]);
  const [param] = await sqlEssai(neuve.url, `SELECT "appId", value, "isDefault", revision, note FROM "M_app_module_params" WHERE "paramKey" = 'patrimoine.actifsActifs' AND "appId" = 'mon-projet-de-vie'`);
  assert.deepEqual([param.appId, param.value, param.isDefault, Number(param.revision), param.note], ['mon-projet-de-vie', true, false, 3, 'Réglé avant Lot 1.1']);
  const membres = await sqlEssai(neuve.url, `SELECT "appId" FROM "M_app_group_members" WHERE "groupId" = 'heritage' ORDER BY 1`);
  assert.deepEqual(membres.map((m) => m.appId), ['famille', 'mon-projet-de-vie']);
  const [jrn] = await sqlEssai(neuve.url, `SELECT key FROM "REG_settings_journal" WHERE id = 'jrn_lot11'`);
  assert.equal(jrn.key, 'app:mon-projet-de-vie/patrimoine/patrimoine.actifsActifs');
});

test('chaque module a au moins un réglage, avec de quoi le comprendre et le remettre', async (t) => {
  const { demander } = await site(t);
  for (const { id } of await demander('CHUB.ADMIN.MODULES.LISTER')) {
    const { parametres } = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: id });
    assert.ok(parametres.length >= 1, `${id} : aucun réglage`);
    assert.ok(parametres.every((p) => p.label && p.description), `${id} : un réglage sans explication`);
  }
});

test('réglages des modules : chacun change ce qu’il annonce', async (t) => {
  const { socle, demander } = await site(t);
  const regler = (key, value) => demander('CHUB.ADMIN.PARAMETRE.MODIFIER', { key, value }, { contexte: { expectedRevision: 0 } });
  const { ctx } = await camille(socle);
  const { core, patrimoine, administration, applications } = socle.modules;
  const cle = (() => { let n = 0; return () => `reglage-${++n}-xxxxxxxx`; })();

  // Noyau : une tâche notée sans statut.
  const statutDe = async (saisie) => (await core.createTask(ctx, { requestKey: cle(), title: 'À noter', ...saisie })).task.status;
  assert.equal(await statutDe({}), 'todo');
  await regler('core.statutInitialTache', 'blocked');
  assert.equal(await statutDe({}), 'blocked');
  assert.equal(await statutDe({ status: 'doing' }), 'doing', 'un statut choisi reste le sien');
  await assert.rejects(regler('core.statutInitialTache', 'done'), (e) => e.status === 400 || e.status === 409);

  // Object Management : longueur du journal.
  await regler('om.limiteJournalAdministration', 50);
  assert.ok(administration.journal(ctx).length <= 50);

  // Patrimoine : rythme proposé.
  const rythme = () => patrimoine.projectionSettingsOf(socle.stateOf(ctx), null).contributionCadence;
  assert.equal(rythme(), 'monthly');
  await regler('patrimoine.cadenceApportParDefaut', 'yearly');
  assert.equal(rythme(), 'yearly');

  // Applications autonomes : fermées, leurs données ne se lisent plus.
  const { application, collections } = applications.describe().find((a) => a.collections.length);
  const lire = () => applications.list(ctx, application, collections[0].nom);
  assert.ok(lire());
  assert.equal((await demander('CHUB.INTERFACE.RESOUDRE')).exposerEspacesAutonomes, true);
  await regler('applications.activerEspacesAutonomes', false);
  assert.equal((await demander('CHUB.INTERFACE.RESOUDRE')).exposerEspacesAutonomes, false);
  assert.throws(lire, refus('FORBIDDEN_BY_RULE'));

  // Budget Famille : répartition proposée, puis donnée à un foyer qui n'en choisit pas.
  await regler('famille.cleRepartitionParDefaut', 'prorata');
  const famille = (code, entree) => demander(`CHUB.FAMILLE.${code}`, entree, { userId: ctx.userId, contexte: { requestKey: cle() } });
  assert.equal((await demander('CHUB.FAMILLE.FOYER.LIRE', {}, { userId: ctx.userId })).cleProposee, 'prorata');
  await famille('FOYER.CREER', { nom: 'Les Martin', demarrage: '2026-01-01', pilote: { nom: 'Camille', revenuMensuel: 3000 } });
  assert.equal((await demander('CHUB.FAMILLE.FOYER.LIRE', {}, { userId: ctx.userId })).foyer.cle, 'prorata');
});

test('clôture des cycles : une application peut s’en passer sans rien changer pour l’autre', async (t) => {
  const { socle, demander } = await site(t);
  const { ctx } = await camille(socle);
  const lire = (code) => demander(`CHUB.FAMILLE.${code}`, {}, { userId: ctx.userId });
  await demander('CHUB.FAMILLE.FOYER.CREER', { nom: 'Les Martin', demarrage: '2026-01-01', pilote: { nom: 'Camille', revenuMensuel: 3000 } }, { userId: ctx.userId, contexte: { requestKey: 'foyer-cloture-1' } });
  const avant = await lire('CLOTURE.LIRE');
  assert.ok(avant.aFermer.length > 0);
  assert.ok((await lire('COCKPIT.LIRE')).alertes.some((a) => a.type === 'cloture'));

  await demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { moduleId: 'cycle', appId: 'famille', key: 'cycle.gestionCycleActive', value: false }, { contexte: { expectedRevision: 1 } });
  const apres = await lire('CLOTURE.LIRE');
  assert.deepEqual([apres.aFermer, apres.pret], [[], false]);
  assert.ok((await lire('COCKPIT.LIRE')).alertes.every((a) => a.type !== 'cloture'));
  const cloturer = () => demander('CHUB.FAMILLE.CLOTURE.VALIDER', { cycle: avant.aFermer[0].cle, expectedResultCents: 0 }, { userId: ctx.userId, contexte: { requestKey: 'cloture-refusee-1' } });
  await assert.rejects(cloturer(), (e) => (assert.match(JSON.stringify(e.body ?? e.message), /désactivée/), true));

  // BPM garde son réglage, son horloge et son verrou, tant qu'on ne le change pas aussi pour lui.
  const { cycleClock } = socle.modules['mon-projet-de-vie'];
  const aClore = cycleClock(ctx);
  assert.deepEqual([aClore.phase, aClore.lock.enabled], ['to_close', true]);
  await demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { moduleId: 'cycle', appId: 'mon-projet-de-vie', key: 'cycle.gestionCycleActive', value: false }, { contexte: { expectedRevision: 1 } });
  assert.deepEqual([cycleClock(ctx).phase, cycleClock(ctx).lock.enabled], ['running', false]);
  await assert.rejects(async () => socle.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: 'cloture-bpm-refusee', periodKey: aClore.period.key }), /désactivée/);
});
