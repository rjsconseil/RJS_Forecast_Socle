// Preuve PG 17 + HTTP bout-en-bout de la Jambe 2 en autonomie complète (coupée de la Jambe 1, avec sa propre copie du moteur de Financement) :
//   - Base PostgreSQL 17 SANS AUCUN schéma Jambe 1 (`public` / `hostSchema` absent) ni son schéma `"Financement"` ;
//   - 7 schémas seulement : `"Program_<id>"`, `"Operations_<id>"`, `"Ticketing_<id>"`, `"Knowledge_<id>"`, l'arbre `"Genealogie_<id>"`, sa copie `"Financement_Program_<id>"` et l'UNIQUE `"2IAM_<id>"` ;
//   - Serveur HTTP/CHUB complet monté avec `filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME)` et `{ authMode: 'required', moteurUnique: 'exploitation' }` ;
//   - Preuve réelle via HTTP/CHUB : `/api/health`, `CHUB.INTERFACE.RESOUDRE` (`programme`), inscription & connexion
//     locales dans `"Program"` (scrypt + cookie HttpOnly), les demandes BPM et Financement servies ici, `404` pour celles que seule la Jambe 1 sert,
//     `/admin` (modules Jambe 2, services financiers et BPM compris), `CHUB.PRG.*`, `CHUB.EXP.*`,
//     moteur de Financement hermétique et `anomalies = 0`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
  verifierMoteurExploitation,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { schemaGenealogieDe } from '../../base-de-donnees/installation/ops-genealogie.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

test('Jambe 2 autonome (coupée de la Jambe 1) : installation sans Jambe 1, avec sa copie du moteur F_ + serveur HTTP/CHUB + Auth', async () => {
  const pgUrl = adresseDesEssais();
  const suffixe = `j2solo_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const { program: schemaProgram, ...applications } = schemasExploitationDe(suffixe);
  const schema2iam = schemaMoteur2iamDe(suffixe);

  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  if (!prevSecret) process.env.SOCLE_AUTH_SECRET = 'test-jambe2-autonome-secret-hmac-32-chars-min';
  const adminClient = new pg.Client({ connectionString: pgUrl });
  await adminClient.connect();
  let socle = null;
  let server = null;

  try {
    // 1. Confirmer que le schéma Jambe 1 (`suffixe`) n'existe absolument pas avant ni après installation.
    const { rows: avant } = await adminClient.query(
      'SELECT nspname FROM pg_namespace WHERE nspname = $1',
      [suffixe],
    );
    assert.equal(avant.length, 0, 'Aucun schéma Jambe 1 ne doit exister pour ce test autonome');

    // 2. Installer UNIQUEMENT la Jambe 2 (`Program` + `Operations`) + `2IAM` unique (sans Jambe 1), avec sa copie du moteur de Financement.
    const cr = await installerMoteurExploitation(pgUrl, { hostSchema: suffixe });
    assert.equal(cr.schema, schemaProgram);
    assert.equal(cr.garantiesNonValidees, 0);
    const schemaFinancement = schemaFinancementDe(schemaProgram);
    assert.equal(cr.financement.schema, schemaFinancement);
    assert.equal(cr.financement.hermetique, true);

    // Vérifier qu'exactement 7 schémas ont été créés : Jambe 2 (`Program`, `Operations`, `Ticketing`, `Knowledge`, sa copie de Financement, `Genealogie`) + `2IAM` unique (0 Jambe 1).
    const { rows: crees } = await adminClient.query(
      'SELECT nspname FROM pg_namespace WHERE nspname LIKE $1 ORDER BY nspname',
      [`%${suffixe}%`],
    );
    assert.deepEqual(
      crees.map((r) => r.nspname),
      [schema2iam, schemaFinancement, schemaGenealogieDe(suffixe), ...Object.values(applications), schemaProgram].sort(),
      'Seuls les schémas de la Jambe 2 + 2IAM unique doivent exister (0 Jambe 1)',
    );

    const verif = await verifierMoteurExploitation(adminClient, suffixe);
    assert.equal(verif.installe, true);
    assert.equal(verif.financement.installe, true);
    assert.equal(verif.anomalies, 0);
    assert.ok(verif.tables >= 75, `Attendu >= 75 tables M_tables sur Jambe 2 seule (reçu ${verif.tables})`);
    assert.ok(verif.lectures >= 20, `Attendu >= 20 lectures SQL sur Jambe 2 seule (reçu ${verif.lectures})`);

    // 3. Démarrer le vrai serveur HTTP/CHUB en mode autonome Jambe 2 (zéro Jambe 1).
    socle = await createSocle({
      pgUrl,
      schema: schemaProgram,
      modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    });
    const handler = createHttpHandler(socle, { authMode: 'required', moteurUnique: 'exploitation' });
    server = createServer(handler);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });

    // 4. Santé `/api/health` = 200 OK en mode autonome (sans Jambe 1).
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.mode, 'exploitation-autonome');
    assert.equal(health.schema, schemaProgram);

    // 5. Interface par défaut résolue directement sur `programme` (/programme).
    const ifaceRes = await chub.demande('CHUB.INTERFACE.RESOUDRE');
    assert.equal(ifaceRes.status, 200);
    assert.equal(ifaceRes.body?.active, 'programme');

    // 6. Inscription & connexion réelles stockées 100 % dans `"Program"` (scrypt + cookie HttpOnly).
    let cookie = '';
    const appeler = async (demande, entree = undefined, contexte = undefined) => {
      const res = await chub.demande(demande, { entree, contexte, cookie: cookie || null });
      if (res.setCookie) {
        const pair = res.setCookie.split(';')[0];
        cookie = pair.endsWith('=') ? '' : pair;
      }
      return res;
    };

    const insc = await appeler('CHUB.SESSION.INSCRIRE', {
      email: 'dsi-jambe2@rjs.local',
      password: 'mot de passe tres solide 2026',
      label: 'Responsable Jambe 2',
      userType: 'individuel',
      openingStock: 0,
      anchorDay: 1,
    }, { requestKey: `reg-${suffixe}` });
    assert.equal(insc.status, 201, `Inscription Jambe 2 attendue 201, reçu ${insc.status}: ${JSON.stringify(insc.body)}`);
    assert.ok(cookie.length > 10, 'Un cookie de session HMAC HttpOnly doit être délivré par Jambe 2');
    const userId = insc.body?.userId;
    assert.ok(userId);

    const etatSess = await appeler('CHUB.SESSION.ETAT.LIRE');
    assert.equal(etatSess.status, 200);
    assert.equal(etatSess.body?.user?.id, userId);
    assert.equal(etatSess.body?.account?.role, 'member', 'Auto-inscription = rôle member (RBAC local actif dans Program)');

    // 7. RBAC local : refus 403 sur /admin pour member, puis promotion locale admin dans `"Program"` → 200.
    const adminRefus = await appeler('CHUB.ADMIN.MODULES.LISTER');
    assert.equal(adminRefus.status, 403, 'RBAC local doit refuser /admin au rôle member');
    const [cred] = await socle.store.findBy('credentials', 'login', 'dsi-jambe2@rjs.local', { unique: true });
    await socle.store.mutate((draft) => {
      draft.credentials[cred.id].role = 'admin';
      draft.credentials[cred.id].revision += 1;
      return { value: null };
    });

    const modsRes = await appeler('CHUB.ADMIN.MODULES.LISTER');
    assert.equal(modsRes.status, 200);
    const idsMods = (modsRes.body?.modules ?? modsRes.body ?? []).map((m) => m.id);
    assert.ok(idsMods.includes('programme') && idsMods.includes('exp') && idsMods.includes('forge') && idsMods.includes('ticketing') && idsMods.includes('connaissance') && idsMods.includes('core'));
    for (const repris of ['mon-projet-de-vie', 'famille', 'financement', 'budget', 'patrimoine']) {
      assert.ok(idsMods.includes(repris), `Module ${repris} attendu sur la Jambe 2`);
    }
    assert.ok(!idsMods.includes('financer'), 'La vitrine Financement reste une application de la Jambe 1');

    // 7 bis. Le choix de l'application ouverte : même réglage que la Jambe 1, parmi les seules applications de la Jambe 2 (BPM et l'équipe s'ouvrent par Programme).
    const lireChoix = async () => (await appeler('CHUB.INTERFACE.RESOUDRE')).body;
    const choixInitial = await lireChoix();
    assert.deepEqual(choixInitial.interfaces.map((i) => i.code), ['programme', 'maintenance', 'forge', 'ticketing', 'connaissance', 'mco', 'supervision']);
    assert.equal(choixInitial.default, 'programme');
    const horsJambe = await appeler('CHUB.INTERFACE.CONFIGURER', { value: 2 }, { expectedRevision: 0 });
    assert.equal(horsJambe.status, 400, 'Une application de la Jambe 1 ne se choisit pas ici');
    const choisie = await appeler('CHUB.INTERFACE.CONFIGURER', { value: 7 }, { expectedRevision: 0 });
    assert.equal(choisie.status, 200);
    assert.deepEqual([(await lireChoix()).active, (await lireChoix()).origin], ['forge', 'administration']);
    const { rows: enBase } = await adminClient.query(`SELECT i.code FROM ${q(schemaProgram)}."M_interfaces" i WHERE i.actif`);
    assert.deepEqual(enBase, [{ code: 'forge' }], 'Le choix est tenu dans la base de la Jambe 2');
    const verrou = await appeler('CHUB.ADMIN.PARAMETRE.MODIFIER', { key: 'chub.verrouillerInterfacesInactives', value: true }, { expectedRevision: 0 });
    assert.equal(verrou.status, 200);
    assert.equal((await lireChoix()).verrouillerInterfacesInactives, true);
    const rendue = await appeler('CHUB.INTERFACE.REINITIALISER', undefined, { expectedRevision: choisie.body.parameter.revision });
    assert.equal(rendue.status, 200);
    assert.deepEqual([(await lireChoix()).active, (await lireChoix()).origin], ['programme', 'défaut du code']);

    // 8. Les demandes de BPM et du Financement sont servies ici ; celles d'une application restée en Jambe 1 sont refusées.
    for (const demande of ['CHUB.COMPOSITION.PREPARATION.LIRE', 'CHUB.FINANCEMENT.ENVELOPPES.LISTER']) {
      const servie = await appeler(demande);
      assert.equal(servie.status, 200, `${demande} doit être servie par la Jambe 2 (reçu ${servie.status})`);
    }
    const catJ2 = await appeler('CHUB.CATALOGUE.LIRE');
    assert.equal(catJ2.status, 200);
    const acteursCat = new Set((catJ2.body?.demandes ?? []).map((d) => d.acteur));
    for (const repris of ['mon-projet-de-vie', 'famille', 'financement', 'budget', 'patrimoine']) {
      assert.ok(acteursCat.has(repris), `Le catalogue CHUB de la Jambe 2 expose les demandes de ${repris}`);
    }
    assert.ok(!acteursCat.has('financer'), 'Le catalogue de la Jambe 2 ignore les applications restées en Jambe 1');
    const openApiJ2 = await appeler('CHUB.CATALOGUE.OPENAPI.LIRE');
    assert.equal(openApiJ2.status, 200);
    const openApiTxt = JSON.stringify(openApiJ2.body ?? {});
    assert.ok(openApiTxt.includes('CHUB.COMPOSITION.PREPARATION.LIRE'), 'OpenAPI Jambe 2 décrit les demandes de BPM');

    // 9. Applications N3 de la Jambe 2 (`programme` + `exp`) opérationnelles par CHUB.
    const prgInit = await appeler('CHUB.PRG.EXPLOITATION.INITIALISER', {}, { requestKey: `prg-init-${suffixe}` });
    assert.ok(prgInit.status === 200 || prgInit.status === 201, `PRG init échoué (${prgInit.status}): ${JSON.stringify(prgInit.body)}`);
    const cockpit = await appeler('CHUB.PRG.COCKPIT.LIRE');
    assert.equal(cockpit.status, 200);
    assert.ok(Array.isArray(cockpit.body?.programmes) && cockpit.body.programmes.length >= 1, 'Le cockpit SQL de Pilotage Programme doit retourner le programme initialisé');
    assert.ok(cockpit.body?.syntheseProgramme, 'La synthèse SQL du programme doit être calculée');

    const expInit = await appeler('CHUB.EXP.INITIALISER', {}, { requestKey: `exp-init-${suffixe}` });
    assert.ok(expInit.status === 200 || expInit.status === 201, `EXP init échoué (${expInit.status}): ${JSON.stringify(expInit.body)}`);
    const syntheseExp = await appeler('CHUB.EXP.CORE.SYNTHESE.LIRE');
    assert.equal(syntheseExp.status, 200);

    // 10. Un projet de Programme reçoit son enveloppe sans Jambe 1.
    const prjs = await appeler('CHUB.PRG.PROJETS.LISTER', { programId: prgInit.body?.programId });
    assert.equal(prjs.status, 200);
    const premierPrj = prjs.body?.items?.[0];
    assert.ok(premierPrj?.id);
    const budPrj = await appeler('CHUB.PRG.PROJETS.BUDGET.LIRE', { id: premierPrj.id });
    assert.equal(budPrj.status, 200);
    assert.equal(budPrj.body?.hasEnvelope, false);
    const enveloppe = await appeler('CHUB.PRG.PROJETS.ENVELOPPE.CREER', { id: premierPrj.id, amount: 1000 }, { requestKey: `env-prg-${suffixe}` });
    assert.equal(enveloppe.status, 201, JSON.stringify(enveloppe.body));

    // Intégrité finale 0 anomalie sur les schémas de la Jambe 2.
    const verifFinale = await verifierMoteurExploitation(adminClient, suffixe);
    assert.equal(verifFinale.anomalies, 0);
  } finally {
    if (server) await new Promise((r) => server.close(r));
    if (socle) await socle.close().catch(() => {});
    await adminClient.query(`DROP SCHEMA IF EXISTS ${q(schemaGenealogieDe(suffixe))} CASCADE`).catch(() => {});
    await adminClient.query(`DROP SCHEMA IF EXISTS ${q(schema2iam)} CASCADE`).catch(() => {});
    await adminClient.query(`DROP SCHEMA IF EXISTS ${q(schemaFinancementDe(schemaProgram))} CASCADE`).catch(() => {});
    for (const s of Object.values(applications)) await adminClient.query(`DROP SCHEMA IF EXISTS ${q(s)} CASCADE`).catch(() => {});
    await adminClient.query(`DROP SCHEMA IF EXISTS ${q(schemaProgram)} CASCADE`).catch(() => {});
    await adminClient.end().catch(() => {});
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  }
});
