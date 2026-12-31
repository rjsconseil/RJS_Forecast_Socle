// Droits et commandes d'exploitation : une demande ne choisit pas les emplacements de la Forge, les actions d'administration
// sont refusées à un membre, une commande longue répond tout de suite et note sa fin, un moteur autonome vérifie le compte.
import { codeSuivant } from '../../shared/produit/codes-numerotes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { demarrerServeurFinancement } from '../../scripts/serveur-financement.mjs';
import { createIdentityDirectory } from '../../shared/exploitation/identity-directory.mjs';
import { executerCommandeMcoWhitelist, lireDerniereNuit } from '../src/modules/exploitation/commun/corpus-sync.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { sansEmplacementImpose } from '../src/modules/forge/index.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

test('la Forge refuse un emplacement choisi par la demande, et ne sort jamais du dossier temporaire en essai', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'rjs-forge-lieu-'));
  try {
    const essais = { env: { SOCLE_FORGE_ESSAIS: '1' } };
    assert.throws(() => sansEmplacementImpose({ _racineCode: dossier }, { env: {} }), { code: 'FORBIDDEN' });
    assert.throws(() => sansEmplacementImpose({ _fichierTopologie: '/etc/hosts' }, essais), { code: 'FORBIDDEN' });
    assert.throws(() => sansEmplacementImpose({ _racineCode: `${dossier}/../../etc` }, essais), { code: 'FORBIDDEN' });
    symlinkSync('/etc', join(dossier, 'lien'));
    assert.throws(() => sansEmplacementImpose({ _dossierPool: join(dossier, 'lien', 'x') }, essais), { code: 'FORBIDDEN' });
    assert.deepEqual(sansEmplacementImpose({ _racineCode: join(dossier, 'neuf') }, essais), { _racineCode: join(dossier, 'neuf') });
    assert.deepEqual(sansEmplacementImpose({ code: 'app' }, { env: {} }), { code: 'app' });
  } finally { rmSync(dossier, { recursive: true, force: true }); }
});

test('une commande garde sa propre durée maximale, et la dernière nuit est la plus récente', async () => {
  const commandesExtra = { 'essai:lent': { bin: process.execPath, args: ['-e', 'setTimeout(() => {}, 5000)'], libelle: 'Essai lent', dureeMaxMs: 150 } };
  const coupee = await executerCommandeMcoWhitelist('essai:lent', { commandesExtra });
  assert.equal(coupee.outcome, 'fail');
  assert.match(coupee.summary, /durée maximale/);

  const dossier = mkdtempSync(join(tmpdir(), 'rjs-nuit-'));
  const avant = process.env.SOCLE_ETAT_NUIT;
  process.env.SOCLE_ETAT_NUIT = join(dossier, 'nuit.json');
  try {
    writeFileSync(process.env.SOCLE_ETAT_NUIT, JSON.stringify({ nuits: [{ le: '2026-12-31T03:30:00Z', etat: 'echec' }, { le: '2026-12-30T03:30:00Z', etat: 'ok' }] }));
    assert.equal(lireDerniereNuit().etat, 'echec');
  } finally {
    if (avant === undefined) delete process.env.SOCLE_ETAT_NUIT; else process.env.SOCLE_ETAT_NUIT = avant;
    rmSync(dossier, { recursive: true, force: true });
  }
});

test('jambe 2 servie seule : un membre consulte, un administrateur agit, une commande longue note sa fin', { skip: !PG_URL }, async (t) => {
  const base = await ouvrirBaseEssai();
  const racine = new URL(base.url);
  racine.searchParams.delete('options');
  const socle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation), pgUrl: racine.href, schema: schemasExploitationDe(base.schema).program,
  });
  t.after(async () => { await socle.close(); await base.supprimer(); });

  const admin = { userId: 'usr_admin', identity: { role: 'admin' } };
  const membre = { userId: 'usr_membre', identity: { role: 'member' } };
  for (const { userId } of [admin, membre]) await socle.modules.users.assurerProfilSso({ id: userId, label: userId, userType: 'personne', fictitious: false });

  const role = (ctx) => socle.store.within(ctx.userId, () => socle.modules['ops-savoir'].resoudreRoleOps(ctx).role);
  assert.equal(await role(admin), 'admin_programme');
  assert.equal(await role(membre), 'admin_programme', 'chacun tient le programme de ses propres données');
  assert.equal(await role({ userId: 'usr_admin' }), 'admin_programme', 'poste local, sans comptes : inchangé');

  await socle.store.within(admin.userId, async () => {
    const { task } = await socle.modules['ops-mco'].creerTacheMco(admin, { requestKey: randomUUID(), code: 'ESSAI-LENT', title: 'Essai', cadence: 'quotidien', category: 'supervision', commandHint: 'sbom:generer' });
    let fin;
    const terminee = new Promise((r) => { fin = r; });
    const reponse = await socle.modules['ops-mco'].executerCommandeReelle(admin, task.id, {}, { attenteReponseMs: 1, surFin: fin });
    assert.equal(reponse.outcome, 'warning');
    assert.match(reponse.summary, /toujours en cours/);
    await assert.rejects(async () => socle.modules['ops-mco'].executerCommandeReelle(admin, task.id, {}), { code: 'CONFLICT' });
    assert.ok(['ok', 'fail'].includes((await terminee).outcome));
    await attendre(50);
    await assert.rejects(async () => socle.modules['ops-mco'].executerCycleOrdonnanceur({ ...admin, identity: { role: 'member' }, opsRole: 'admin_programme' }, { dryRun: false }), { code: 'FORBIDDEN' });
  });
});

test('route réservée : refusée à un membre, permise à un administrateur', { skip: !PG_URL }, async (t) => {
  const base = await ouvrirBaseEssai();
  const racine = new URL(base.url);
  racine.searchParams.delete('options');
  const socle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation), pgUrl: racine.href, schema: schemasExploitationDe(base.schema).program,
  });
  const avant = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = randomBytes(32).toString('hex');
  const serveur = createServer(createHttpHandler(socle, { authMode: 'required', moteurUnique: 'exploitation', chubRateLimit: 0 }));
  await new Promise((r) => { serveur.listen(0, '127.0.0.1', r); });
  t.after(async () => {
    await new Promise((r) => { serveur.close(r); serveur.closeAllConnections(); });
    if (avant === undefined) delete process.env.SOCLE_AUTH_SECRET; else process.env.SOCLE_AUTH_SECRET = avant;
    await socle.close(); await base.supprimer();
  });
  const sessions = createSessions({ secret: process.env.SOCLE_AUTH_SECRET });
  const appeler = async (userId, corps) => {
    const res = await fetch(`http://127.0.0.1:${serveur.address().port}/api/forge/maj-code-ids/reinitialiser-sequences`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: `rjs_session=${sessions.issue(userId)}` }, body: JSON.stringify(corps),
    });
    return { status: res.status, body: await res.json() };
  };
  for (const [userId, role] of [['usr_chef', 'admin'], ['usr_simple', 'member']]) {
    await socle.modules.users.assurerProfilSso({ id: userId, label: userId, userType: 'personne', fictitious: false });
    await socle.store.within(userId, () => socle.om.command('essai.compte', { userId }, {}, (tx) => { socle.om.create(tx, 'credential', { login: `${userId}@example.test`, auth: { ssoOnly: true }, role }, { userId }); return {}; }));
  }
  const refuse = await appeler('usr_simple', {});
  assert.equal(refuse.status, 403, JSON.stringify(refuse.body));
  const lieu = await appeler('usr_chef', { _racineCode: '/etc' });
  assert.equal(lieu.status, 403);
  assert.equal(lieu.body.error.details.champ, '_racineCode', 'l’administrateur passe la porte ; seul l’emplacement est refusé');
});

test('moteur de Financement autonome : session fermée, compte membre, administrateur, annuaire muet', { skip: !PG_URL }, async (t) => {
  const secret = randomBytes(32).toString('hex');
  const sessions = createSessions({ secret });
  const schema = `Financement_droits_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 4, options: '-c search_path=' });
  const comptes = {
    usr_admin: { role: 'admin', sessionsFrom: 0, revokedSessions: {} },
    usr_membre: { role: 'member', sessionsFrom: 0, revokedSessions: {} },
    usr_ferme: { role: 'admin', sessionsFrom: Date.now() + 3600_000, revokedSessions: {} },
  };
  const annuaire = createIdentityDirectory([{
    chub: { id: 'principal', keepRoles: true },
    find: async (userId) => {
      if (userId === 'usr_muet') throw new Error('CHUB arrêté');
      return comptes[userId] ? { user: { id: userId }, credential: comptes[userId] } : null;
    },
  }]);
  const srv = await demarrerServeurFinancement({ pool, schema, port: 0, host: '127.0.0.1', authMode: 'required', secret, annuaire, autoInstall: true, silencieux: true });
  t.after(async () => {
    await srv.close();
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  });
  const appeler = async (userId, demande, entree, entetes = {}) => {
    const res = await fetch(`${srv.url}/api/chub/demande`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: `rjs_session=${sessions.issue(userId)}`, ...entetes },
      body: JSON.stringify({ demande: `CHUB.MOTEUR_FINANCEMENT.${demande}`, entree }),
    });
    return { status: res.status, body: await res.json() };
  };
  const { formulas, settings } = srv.instance.assembly.catalog;
  const [formule, { expression }] = Object.entries(formulas)[0];
  const [reglage] = Object.keys(settings);
  const initial = (await srv.instance.engine.calculations.listSettings({ userId: 'usr_membre' })).find((r) => r.key === reglage).initial;

  assert.equal((await appeler('usr_ferme', 'RESULTATS.LIRE', {})).status, 401, 'session fermée');
  assert.equal((await appeler('usr_inconnu', 'RESULTATS.LIRE', {})).status, 401, 'compte supprimé');
  assert.equal((await appeler('usr_membre', 'RESULTATS.LIRE', {})).status, 200);
  assert.equal((await appeler('usr_muet', 'RESULTATS.LIRE', {})).status, 200, 'un CHUB arrêté n’empêche pas la lecture');

  // Ce que tous partagent, par toutes les portes.
  const partages = [
    ['LEVIER.EXECUTER', { method: 'PUT', path: `/formulas/${formule}`, body: { expression } }],
    ['LEVIER.EXECUTER', { method: 'PUT', path: `/settings/${reglage}`, body: { value: initial, everyone: true } }],
    ['LEVIER.EXECUTER', { method: 'POST', path: '/compute', body: { inputs: { formulas: { [formule]: expression } }, persist: true } }],
    ['ENTREES.ALIMENTER', { entries: {}, formulas: { [formule]: expression } }],
    ['CALCULER', { inputs: { formulas: { [formule]: expression } }, persist: true }],
  ];
  for (const [demande, entree] of partages) {
    const nom = `${demande} ${entree.path ?? ''}`;
    assert.equal((await appeler('usr_membre', demande, entree)).status, 403, `${nom} : membre`);
    assert.equal((await appeler('usr_muet', demande, entree)).status, 503, `${nom} : droits inconnus`);
    assert.equal((await appeler('usr_admin', demande, entree)).status, 200, `${nom} : administrateur`);
  }
  // Une simulation ne change rien pour personne : permise à tous. Un réglage gardé par le calcul entre dans l'historique.
  assert.equal((await appeler('usr_membre', 'CALCULER', { inputs: { formulas: { [formule]: expression } } })).status, 200);
  assert.equal((await appeler('usr_membre', 'CALCULER', { inputs: { settings: { [reglage]: initial } }, persist: true })).status, 200);
  assert.equal((await srv.instance.engine.calculations.listSettingHistory({ userId: 'usr_membre' })).length, 1);

  assert.equal((await appeler('usr_admin', 'RESULTATS.LIRE', {}, { origin: 'https://autre.example' })).status, 403, 'autre site');
  const panne = await appeler('usr_admin', 'LEVIER.EXECUTER', { method: 'GET', path: '/%E0%A4%A/x' });
  assert.ok(!JSON.stringify(panne.body).includes('at '), 'aucune trace interne');
});

test('codes numérotés : jamais un code déjà pris', () => {
  assert.equal(codeSuivant('TCK', []), 'TCK-001');
  assert.equal(codeSuivant('TCK', [{ code: 'TCK-001' }, { code: 'TCK-007' }, { code: 'AUTRE-90' }, { code: 'TCK-libre' }]), 'TCK-008');
});
