// Tests de validation des 3 évolutions d'autonomie du moteur M_ :
//   1. Rechargement autonome base à base (`m_rechargerDepuis` découplé du site Forecast, avec migrations/renommages custom) ;
//   2. Options déclaratives complètes dans `m_installerAutonome` (`etats`, `transitions`, `reglages`, `interfaces`,
//      `applications`, `groupesApplications`, `recharger`, `restaurerCode`, `verifierTransitionsSql`) ;
//   3. Désinstallateur symétrique à `f_uninstall` (`m_desinstallerAutonome` : 2 temps `data: false / true`,
//      anti-`CASCADE` SQLSTATE `2BP01`, restauration de code sur données conservées, suppression propre du schéma)
//      + trigger SQL optionnel sur `M_transitions` (`M_PROC_attacher_triggers_transitions` / `M_PROC_detacher_triggers_transitions`).
//   4. Exécution boîte noire hors dépôt (`/tmp`, 3 dossiers moteur uniquement, zéro fichier produit) incluant `m_recharger.mjs` !
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  m_desinstallerAutonome,
  m_installerAutonome,
  m_rechargerDepuis,
} from '../../base-de-donnees/moteur/m_autonome.mjs';
import { m_creerMoteur } from '../src/moteur/m_index.mjs';
import { adresseDesEssais } from '../../base-de-donnees/moteur/m_base_essai.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');

const moduleBase = {
  id: 'atelier-base',
  label: 'Atelier autonome (N1)',
  level: 1,
  dependsOn: [],
  parameters: [
    { key: 'atelier.seuilHeures', label: 'Seuil heures', group: 'Atelier', type: 'integer', scope: 'global', default: 40, min: 1, max: 500 },
  ],
  kinds: {
    client: { collection: 'clients', prefix: 'cli', label: 'Client', selfOwned: true },
    ticket: { collection: 'tickets', prefix: 'tkt', label: 'Ticket' },
  },
  M_EXT_C_schema: {
    clients: { champs: { nom: 'text!' } },
    tickets: { champs: { objet: 'text!', statut: 'enum:ouvert|en_cours|clos!', heures: 'numeric>=0!' } },
  },
  setup(socle) {
    const { om } = socle;
    return {
      creerClient: (input) => om.M_EXT_L_muter('atelier.creerClient', { userId: null }, input, {
        kind: 'client', mode: 'create', fields: { nom: input.nom }, options: { anonymous: true },
      }),
      creerTicket: (ctx, input) => om.M_EXT_L_muter('atelier.creerTicket', ctx, input, {
        kind: 'ticket', mode: 'create', fields: { objet: input.objet, statut: input.statut ?? 'ouvert', heures: input.heures },
      }),
      changerStatut: (ctx, id, input) => om.M_EXT_L_muter('atelier.changerStatut', ctx, input, {
        kind: 'ticket', mode: 'update', id, expectedRevision: true, fields: { statut: input.statut },
      }),
    };
  },
};

const moduleTarif = {
  id: 'tarif-n2',
  label: 'Tarification (N2)',
  level: 2,
  dependsOn: ['atelier-base'],
  parameters: [
    { key: 'tarif.remisePct', label: 'Remise %', group: 'Tarif', type: 'integer', scope: 'global', default: 5, min: 0, max: 50, modulableParApplication: true },
  ],
  setup(socle) {
    return {
      remise: (ctx) => socle.configService(socle.stateOf(ctx), ctx)['tarif.remisePct'],
    };
  },
};

const moduleAppWeb = {
  id: 'app-web',
  label: 'Portail Web (N3)',
  level: 3,
  dependsOn: ['tarif-n2'],
  signature: 'sig:app:web',
  servicesAppeles: ['tarif-n2'],
  profilServices: { 'tarif-n2': { 'tarif.remisePct': 12 } },
  setup(socle) {
    return {
      remise: (ctx) => socle.modules['tarif-n2'].remise(ctx),
      pingMobile: (ctx) => socle.serviceSigne(socle.signature, 'app-mobile').pong(ctx),
    };
  },
};

const moduleAppMobile = {
  id: 'app-mobile',
  label: 'Mobile (N3)',
  level: 3,
  dependsOn: ['tarif-n2'],
  signature: 'sig:app:mobile',
  servicesAppeles: ['tarif-n2'],
  profilServices: { 'tarif-n2': { 'tarif.remisePct': 20 } },
  setup() {
    return { pong: (ctx) => ({ ok: true, caller: ctx.callerAppId }) };
  },
};

const MODULES_DECL = [moduleBase, moduleTarif, moduleAppWeb, moduleAppMobile];

const OPTIONS_DECL = {
  modules: MODULES_DECL,
  etats: [
    { entite: 'ticket', table: 'SY_tickets', champ: 'statut', code: 'ouvert', libelle: 'Ouvert', groupes: ['actif'], ordre: 1, initial: true },
    { entite: 'ticket', table: 'SY_tickets', champ: 'statut', code: 'en_cours', libelle: 'En cours', groupes: ['actif'], ordre: 2 },
    { entite: 'ticket', table: 'SY_tickets', champ: 'statut', code: 'clos', libelle: 'Clos', groupes: ['clos'], ordre: 3, terminal: true },
  ],
  transitions: [
    { table: 'SY_tickets', champ: 'statut', depuis: 'ouvert', vers: 'en_cours' },
    { table: 'SY_tickets', champ: 'statut', depuis: 'ouvert', vers: 'clos' },
    { table: 'SY_tickets', champ: 'statut', depuis: 'en_cours', vers: 'clos' },
  ],
  reglages: [
    { cle: 'atelier.modeStrict', type: 'boolean', portee: 'global', origine: true },
  ],
  interfaces: [
    { id: 1, code: 'standard', libelle: 'Standard', role: 'standard', basePath: '/std', actif: false },
    { id: 2, code: 'atelier-pro', libelle: 'Atelier Pro', role: 'specifique', basePath: '/pro', actif: true },
  ],
  groupesApplications: [
    { id: 'suite_atelier', libelle: 'Suite Atelier', membres: ['app-web', 'app-mobile'] },
  ],
  sqlScripts: [
    `CALL "M_PROC_synchroniser_filtre_etat"('FUNC_SY_ticket_actif', 'p_statut', 'SY_tickets', 'statut', 'actif');`,
    `CREATE OR REPLACE FUNCTION "FUNC_SY_tickets_heures"(p_user text, p_jour date)
     RETURNS TABLE (id text, heures numeric) LANGUAGE sql STABLE AS $$
       SELECT t.id, t.heures FROM "SY_tickets" t WHERE t.user_id = p_user ORDER BY t.ord $$;
     CALL "M_PROC_declarer_procedure"('SY', 'tickets_heures', 1, 'autonome.sql', 'tickets_heures');`,
  ],
  verifierTransitionsSql: true,
};

function urlPourSchema(baseHref, schema) {
  const u = new URL(baseHref);
  u.searchParams.set('options', `-c search_path=${schema}`);
  return u.href;
}

describe('Moteur M_ autonome complet : déclaratif, trigger M_transitions, m_rechargerDepuis et m_desinstallerAutonome', () => {
  it('installe en déclaratif complet, vérifie le trigger SQL M_transitions, recharge sur base neuve et désinstalle en 2 temps (anti-CASCADE)', async () => {
    const racineUrl = new URL(adresseDesEssais());
    racineUrl.searchParams.delete('options');
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const sch1 = `essai_m_aut1_${suffix}`;
    const sch2 = `essai_m_aut2_${suffix}`;
    const url1 = urlPourSchema(racineUrl.href, sch1);
    const url2 = urlPourSchema(racineUrl.href, sch2);

    const admin = new pg.Client({ connectionString: racineUrl.href });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${sch1}"`);
    await admin.query(`CREATE SCHEMA "${sch2}"`);

    let socle1 = null;
    let socle2 = null;
    try {
      // 1. Installation déclarative complète + trigger SQL optionnel sur M_transitions
      const inst1 = await m_installerAutonome(url1, OPTIONS_DECL);
      assert.ok(inst1.tables >= 8);

      socle1 = await m_creerMoteur({ pgUrl: url1, modules: MODULES_DECL });
      const pool1 = socle1.store.engine.pool;

      // Vérifier tous les catalogues déclaratifs peuplés sans SQL manuel
      const { rows: [cats] } = await pool1.query(`
        SELECT (SELECT count(*)::int FROM "M_etats") AS etats,
               (SELECT count(*)::int FROM "M_transitions") AS transitions,
               "M_FUNC_reglage_entier"('atelier.seuilHeures') AS seuil_module,
               "M_FUNC_reglage_booleen"('atelier.modeStrict') AS strict_decl,
               (SELECT code FROM "M_FUNC_interface_active"()) AS iface_active,
               (SELECT count(*)::int FROM "M_app_signatures") AS apps,
               (SELECT count(*)::int FROM "M_app_groups") AS groupes
      `);
      assert.deepEqual(cats, {
        etats: 3, transitions: 3, seuil_module: 40, strict_decl: true,
        iface_active: 'atelier-pro', apps: 2, groupes: 1,
      });

      // Vérifier appels signés N3→N2 (profil auto-installé) et N3→N3 intra-groupe
      const cli = await socle1.modules['atelier-base'].creerClient({ requestKey: 'aut-cli-0001', nom: 'Garage Étoile' });
      const ctx = { userId: cli.id };
      const remiseWeb = await socle1.store.within(cli.id, () => socle1.modules['app-web'].remise(ctx));
      assert.equal(remiseWeb, 12);
      const pingMob = await socle1.store.within(cli.id, () => socle1.modules['app-web'].pingMobile(ctx));
      assert.deepEqual(pingMob, { ok: true, caller: 'app-web' });

      // Créer un ticket et le passer à `clos`
      const tkt = await socle1.modules['atelier-base'].creerTicket(ctx, { requestKey: 'aut-tkt-0001', objet: 'Embrayage', heures: 4 });
      await socle1.modules['atelier-base'].changerStatut(ctx, tkt.id, { expectedRevision: 1, statut: 'clos' });

      // 2. Trigger SQL optionnel M_TRIG_transition_statut bloque un UPDATE SQL brut interdit (clos → ouvert) en 23514 !
      await assert.rejects(
        () => pool1.query(`UPDATE "SY_tickets" SET statut = 'ouvert' WHERE id = $1`, [tkt.id]),
        (err) => err?.code === '23514' && /M_transitions : passage d'état interdit/.test(err.message),
      );
      // Un UPDATE d'une autre colonne (heures) ne déclenche pas de refus
      await pool1.query(`UPDATE "SY_tickets" SET heures = 5 WHERE id = $1`, [tkt.id]);
      // Détacher le trigger optionnel puis le rattacher
      await pool1.query(`CALL "M_PROC_detacher_triggers_transitions"('SY_tickets')`);
      await pool1.query(`UPDATE "SY_tickets" SET statut = 'ouvert' WHERE id = $1`, [tkt.id]);
      await pool1.query(`UPDATE "SY_tickets" SET statut = 'clos' WHERE id = $1`, [tkt.id]);
      await pool1.query(`CALL "M_PROC_attacher_triggers_transitions"('SY_tickets')`);
      await assert.rejects(
        () => pool1.query(`UPDATE "SY_tickets" SET statut = 'ouvert' WHERE id = $1`, [tkt.id]),
        (err) => err?.code === '23514',
      );
      await socle1.close();
      socle1 = null;

      // 3. Rechargement autonome base à base (`m_rechargerDepuis` découplé du site) vers `sch2`
      //    avec personnalisation préalable de `M_app_module_params` et migration déclarative custom !
      let migrationExec = false;
      const inst2 = await m_installerAutonome(url2, {
        ...OPTIONS_DECL,
        interfaces: [
          { id: 1, code: 'standard', libelle: 'Standard', role: 'standard', basePath: '/std', actif: false },
          { id: 2, code: 'atelier-pro', libelle: 'Atelier Pro v2', role: 'specifique', basePath: '/pro', actif: false },
        ],
        recharger: (client, plan) => m_rechargerDepuis(url1, client, plan, {
          renommages: {},
          migrations: [{
            id: 'custom_test_mig',
            estActive: () => true,
            executer: async ({ neuve }) => {
              migrationExec = true;
              const { rows: [c] } = await neuve.query(`SELECT count(*)::int AS n FROM "SY_tickets"`);
              return { customMigTickets: c.n };
            },
          }],
        }),
      });
      assert.equal(migrationExec, true, 'Migration déclarative autonome exécutée');
      assert.equal(inst2.recharge.customMigTickets, 1);

      socle2 = await m_creerMoteur({ pgUrl: url2, modules: MODULES_DECL });
      const pool2 = socle2.store.engine.pool;
      // Vérifier que les données + l'interface active `atelier-pro` (actif=true rechargé, non écrasé!) sont préservés
      const { rows: [v2] } = await pool2.query(`
        SELECT (SELECT heures::int FROM "SY_tickets" WHERE id = $1) AS heures,
               (SELECT code FROM "M_FUNC_interface_active"()) AS iface,
               (SELECT actif FROM "M_interfaces" WHERE id = 2) AS iface_active
      `, [tkt.id]);
      assert.deepEqual(v2, { heures: 5, iface: 'atelier-pro', iface_active: true });
      await socle2.close();
      socle2 = null;

      // 4. Désinstallation symétrique à `f_uninstall` sur `sch2`
      // 4a. Protection anti-CASCADE : une vue hôte dépendant de M_EXT_1_flux bloque net en SQLSTATE 2BP01
      await admin.query(`CREATE VIEW "${sch2}"."vue_hote_bloquante" AS SELECT * FROM "${sch2}"."M_EXT_1_flux"('x', CURRENT_DATE, CURRENT_DATE, CURRENT_DATE)`);
      await assert.rejects(
        () => m_desinstallerAutonome(url2, { data: false }),
        (err) => err?.code === '2BP01',
      );
      await admin.query(`DROP VIEW "${sch2}"."vue_hote_bloquante"`);

      // 4b. Retrait temps 1 (`data: false`) : code + caches retirés, 100 % des données préservées !
      const d1 = await m_desinstallerAutonome(url2, { data: false });
      assert.equal(d1.desinstalle, true);
      assert.equal(d1.data, false);
      assert.equal(d1.schemaSupprime, false);
      assert.ok(d1.triggers > 0 && d1.procedures > 0 && d1.fonctions > 0 && d1.vues > 0 && d1.tables > 0);
      // Les données dans SY_tickets et M_interfaces sont toujours intactes
      const { rows: [apresD1] } = await admin.query(`
        SELECT (SELECT count(*)::int FROM "${sch2}"."SY_tickets") AS tickets,
               (SELECT actif FROM "${sch2}"."M_interfaces" WHERE id = 2) AS iface_active,
               (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = $1) AS procs_restantes
      `, [sch2]);
      assert.deepEqual(apresD1, { tickets: 1, iface_active: true, procs_restantes: 0 });

      // 4c. Restauration du code par `m_installerAutonome({ ..., restaurerCode: true })` sur les données intactes !
      const rest = await m_installerAutonome(url2, { ...OPTIONS_DECL, restaurerCode: true });
      assert.equal(rest.restaure, true);
      socle2 = await m_creerMoteur({ pgUrl: url2, modules: MODULES_DECL });
      const { rows: [apresRest] } = await socle2.store.engine.pool.query(
        `SELECT count(*)::int AS n, (SELECT "FUNC_SY_ticket_actif"('ouvert')) AS filtre FROM "SY_tickets"`,
      );
      assert.deepEqual(apresRest, { n: 1, filtre: true });
      await socle2.close();
      socle2 = null;

      // 4d. Retrait temps 2 (`data: true`) : efface tout et supprime automatiquement le schéma vide `sch2`
      const d2 = await m_desinstallerAutonome(url2, { data: true });
      assert.equal(d2.desinstalle, true);
      assert.equal(d2.data, true);
      assert.equal(d2.schemaSupprime, true);
      const { rows: [nsExists] } = await admin.query(`SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS oui`, [sch2]);
      assert.equal(nsExists.oui, false, 'Schéma sch2 entièrement supprimé sans résidu');

      // 4e. Idempotence : rappeler sur un schéma déjà retiré/absent renvoie `desinstalle: false`
      const d3 = await m_desinstallerAutonome(admin, { schema: sch2, data: true });
      assert.equal(d3.desinstalle, false);
    } finally {
      if (socle1) await socle1.close();
      if (socle2) await socle2.close();
      await admin.query(`DROP SCHEMA IF EXISTS "${sch1}" CASCADE`);
      await admin.query(`DROP SCHEMA IF EXISTS "${sch2}" CASCADE`);
      await admin.end();
    }
  });

  it('extraction boîte noire hors dépôt : m_rechargerDepuis + m_desinstallerAutonome tournent sans aucun fichier RJS Forecast', async () => {
    const racineUrl = new URL(adresseDesEssais());
    racineUrl.searchParams.delete('options');
    const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
    const schA = `essai_ext_m_a_${suffix}`;
    const schB = `essai_ext_m_b_${suffix}`;
    const urlA = urlPourSchema(racineUrl.href, schA);
    const urlB = urlPourSchema(racineUrl.href, schB);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moteur-m-autonome-complet-'));
    const admin = new pg.Client({ connectionString: racineUrl.href });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schA}"`);
    await admin.query(`CREATE SCHEMA "${schB}"`);

    try {
      for (const relDir of ['base-de-donnees/moteur', 'shared/moteur', 'api/src/moteur']) {
        fs.cpSync(path.join(REPO_ROOT, relDir), path.join(tmpDir, relDir), { recursive: true });
      }
      fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'moteur-m-boite-noire-complet', type: 'module' }));
      fs.symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'));

      const script = `
        import assert from 'node:assert/strict';
        import {
          m_installerAutonome, m_rechargerDepuis, m_desinstallerAutonome, m_creerMoteur,
        } from './api/src/moteur/m_manifeste_moteur.mjs';

        const mod = {
          id: 'stock', label: 'Stock', level: 1, dependsOn: [],
          kinds: {
            site: { collection: 'sites', prefix: 'sit', label: 'Site', selfOwned: true },
            article: { collection: 'articles', prefix: 'art', label: 'Article' },
          },
          M_EXT_C_schema: {
            sites: { champs: { nom: 'text!' } },
            articles: { champs: { code: 'text!', statut: 'enum:actif|archive!' } },
          },
          setup({ om }) {
            return {
              creerSite: (input) => om.M_EXT_L_muter('stock.site', { userId: null }, input, { kind: 'site', mode: 'create', fields: { nom: input.nom }, options: { anonymous: true } }),
              creerArticle: (ctx, input) => om.M_EXT_L_muter('stock.art', ctx, input, { kind: 'article', mode: 'create', fields: { code: input.code, statut: 'actif' } }),
            };
          },
        };
        const opts = {
          modules: [mod],
          etats: [
            { entite: 'article', table: 'SY_articles', champ: 'statut', code: 'actif', libelle: 'Actif', ordre: 1, initial: true },
            { entite: 'article', table: 'SY_articles', champ: 'statut', code: 'archive', libelle: 'Archivé', ordre: 2, terminal: true },
          ],
          transitions: [{ table: 'SY_articles', champ: 'statut', depuis: 'actif', vers: 'archive' }],
          verifierTransitionsSql: true,
        };

        await m_installerAutonome(process.env.URL_A, opts);
        const sA = await m_creerMoteur({ pgUrl: process.env.URL_A, modules: [mod] });
        const site = await sA.modules.stock.creerSite({ requestKey: 'ext-site-0001', nom: 'Entrepôt 1' });
        const art = await sA.modules.stock.creerArticle({ userId: site.id }, { requestKey: 'ext-art-0001', code: 'SKU-42' });
        await sA.store.engine.pool.query('UPDATE "SY_articles" SET statut = \\'archive\\' WHERE id = $1', [art.id]);
        await assert.rejects(
          () => sA.store.engine.pool.query('UPDATE "SY_articles" SET statut = \\'actif\\' WHERE id = $1', [art.id]),
          (err) => err?.code === '23514',
        );
        await sA.close();

        // Rechargement autonome hors dépôt A -> B
        const instB = await m_installerAutonome(process.env.URL_B, {
          ...opts,
          recharger: (client, plan) => m_rechargerDepuis(process.env.URL_A, client, plan, { renommages: {} }),
        });
        assert.ok(instB.recharge.tables.some((t) => t.table === 'SY_articles' && t.lignes === 1));

        // Désinstallation 2 temps + suppression propre des 2 schémas
        const dA = await m_desinstallerAutonome(process.env.URL_A, { data: true });
        const dB1 = await m_desinstallerAutonome(process.env.URL_B, { data: false });
        await m_installerAutonome(process.env.URL_B, { ...opts, restaurerCode: true });
        const dB2 = await m_desinstallerAutonome(process.env.URL_B, { data: true });
        assert.equal(dA.schemaSupprime, true);
        assert.equal(dB1.schemaSupprime, false);
        assert.equal(dB2.schemaSupprime, true);
        console.log(JSON.stringify({ ok: true, reloaded: 1, uninstalled: true }));
      `;
      const appFile = path.join(tmpDir, 'check-autonome.mjs');
      fs.writeFileSync(appFile, script, 'utf8');

      const out = execFileSync(process.execPath, [appFile], {
        cwd: tmpDir,
        env: { ...process.env, URL_A: urlA, URL_B: urlB },
        encoding: 'utf8',
        timeout: 30_000,
      });
      const res = JSON.parse(out.trim().split('\n').at(-1));
      assert.equal(res.ok, true);
      assert.equal(res.uninstalled, true);
    } finally {
      await admin.query(`DROP SCHEMA IF EXISTS "${schA}" CASCADE`);
      await admin.query(`DROP SCHEMA IF EXISTS "${schB}" CASCADE`);
      await admin.end();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
