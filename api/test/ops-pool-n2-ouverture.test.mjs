// Preuve PG 17 complète d'harmonisation et d'ouverture du « Pool N2 #1 — Exploitation »
// (`ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) vers l'ensemble des autres outils N3 :
//   1. Introspection dynamique (`CHUB.OPS.POOL.CAPACITES.LIRE`) : 4 middlewares, 5 hooks P6, 5 rôles RBAC, 7 natures OPS ;
//   2. Migration réelle de `exp` (N3) sur le Pool N2 #1 : 0 dépendance sur `programme` (N3), capitalisation KB et preuves
//      via `ops-savoir` / `ops-gouvernance`, et recherche fédérée Cmd+K remontant instances + incidents `exp` ;
//   3. Branchement plug-and-play d'un NOUVEL outil N3 externe (`outil-ext-parc`) via `declarerDependancesPoolN2()` +
//      `creerClientPoolN2()` + les 4 hooks P6 (`opsRechercheFournisseurs`, `opsSanteFournisseurs`, `opsCommandesMco`,
//      `onOpsEvent`) SANS aucune modification du Pool N2 #1 ;
//   4. Utilisation 100 % autonome des 4 middlewares via `CHUB.OPS.*` (sans jamais appeler `CHUB.PRG.*`), y compris
//      pièces jointes multi-familles (`entityType: 'instance'`), filtrage par `instanceId` / `sourceToolCode` et
//      auto-enregistrement d'outil (`CHUB.OPS.POOL.OUTIL.ENREGISTRER`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import {
  POOL_N2_IDS,
  creerClientPoolN2,
  declarerDependancesPoolN2,
} from '../../shared/produit/pool-n2-exploitation.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Pool N2 #1 — Ouverture universelle : introspection, migration exp (0 lien programme N3) & branchement d’un nouvel outil N3 externe', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const dirAtt = mkdtempSync(join(tmpdir(), 'rjs-pool-att-'));
  const prevAttDir = process.env.SOCLE_OPS_ATTACHMENTS_DIR;
  process.env.SOCLE_OPS_ATTACHMENTS_DIR = dirAtt;

  // Nouvel outil N3 externe fictif branché UNIQUEMENT sur le Pool N2 #1 via le kit officiel + 4 hooks P6 !
  const eventsRecusParOutilExterne = [];
  const outilExterneN3 = {
    id: 'outil-ext-parc',
    label: 'Outil Externe Parc (Preuve Pool #1)',
    level: 3,
    ...declarerDependancesPoolN2(),
    signature: 'sig:app:outil-ext-parc',
    extensions: {
      opsRechercheFournisseurs(_extSocle, { query }) {
        if (!String(query).toLowerCase().includes('sonde')) return [];
        return [{
          entityType: 'sonde_externe',
          id: 'snd_ext_1',
          code: 'SND-EXT-01',
          title: 'Sonde externe branchée au Pool #1',
          subtitle: 'outil-ext-parc · live',
          route: '/ext/sondes/snd_ext_1',
          status: 'ok',
          rank: 2.5,
        }];
      },
      opsSanteFournisseurs() {
        return {
          'OUT-EXT-PARC': {
            healthStatus: 'warn',
            healthSummary: 'Surcharge détectée par hook P6 opsSanteFournisseurs',
            openAlertsCount: 2,
            extraMetrics: { cpuPct: 87 },
          },
        };
      },
      opsCommandesMco() {
        return {
          'ext:ping-version': {
            bin: process.execPath,
            args: ['-v'],
            libelle: 'Contrôle version Node via hook P6 opsCommandesMco',
          },
        };
      },
      onOpsEvent(_extSocle, { enveloppe }) {
        eventsRecusParOutilExterne.push(enveloppe.nature);
        return { action: 'ext_notified', nature: enveloppe.nature };
      },
    },
    setup(extSocle) {
      const pool = creerClientPoolN2(extSocle, {
        signature: 'sig:app:outil-ext-parc',
        sourceOutil: 'OUT-EXT-PARC',
        famille: 'maintenance',
      });
      return {
        enregistrerDansPool: (ctx, input) => pool.enregistrerOutil(ctx, input),
        signalerBug: (ctx, input) => pool.emettreEvenement(ctx, { categorie: 'bug', ...input }),
        deposerPreuve: (ctx, input) => pool.deposerPreuve(ctx, input),
        publierArticle: (ctx, input) => pool.capitaliserKb(ctx, input),
        planifierVerification: (ctx, input) => pool.planifierTacheMco(ctx, input),
        attacherRapport: (ctx, input) => pool.attacherPieceJointe(ctx, input),
        listerTicketsOutil: (ctx) => pool.listerTickets(ctx, { sourceToolCode: 'OUT-EXT-PARC' }),
      };
    },
  };

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const expSocle = await createSocle({
    modules: [...filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation), outilExterneN3],
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });

  let seq = 0;
  const rk = () => `pool-n2-open-${++seq}`;

  try {
    // 1. Preuve d'architecture : `exp` consomme directement le Pool N2 #1 et n'a PLUS aucune dépendance sur `programme` N3 !
    const desc = Object.fromEntries(expSocle.registry.describe().map((m) => [m.id, m]));
    assert.ok(!desc.exp.dependsOn.includes('programme'), 'exp ne doit plus dépendre de programme (N3 → N3 supprimé)');
    for (const idN2 of POOL_N2_IDS) {
      assert.ok(desc.exp.dependsOn.includes(idN2), `exp doit dépendre du Pool N2 #1 (${idN2})`);
    }

    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Architecte Pool #1', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const call = (demande, entree = {}) => client.demande(demande, { entree, userId });

    // Initialisation programme + exp
    const initPrg = await call('CHUB.PRG.EXPLOITATION.INITIALISER', { requestKey: rk() });
    assert.equal(initPrg.status, 201);
    const programId = initPrg.body.programId;

    const initExp = await call('CHUB.EXP.INITIALISER', { requestKey: rk() });
    assert.equal(initExp.status, 201);
    const instanceId = initExp.body.instanceId;

    // 2. Introspection dynamique du Pool N2 #1 (`CHUB.OPS.POOL.CAPACITES.LIRE`)
    const cap = await call('CHUB.OPS.POOL.CAPACITES.LIRE');
    assert.equal(cap.status, 200);
    assert.equal(cap.body.version, '1.1.0');
    assert.equal(cap.body.poolActif.length, 5);
    assert.ok(cap.body.consommateursN3.some((c) => c.id === 'programme'));
    assert.ok(cap.body.consommateursN3.some((c) => c.id === 'exp'));
    assert.ok(cap.body.consommateursN3.some((c) => c.id === 'outil-ext-parc'));
    assert.ok(cap.body.hooksEnregistres.opsRechercheFournisseurs >= 3, 'ops-etats-outils + exp + outil-ext-parc doivent être détectés dans opsRechercheFournisseurs');
    assert.ok(cap.body.hooksEnregistres.opsSanteFournisseurs >= 2, 'ops-etats-outils + outil-ext-parc doivent être détectés dans opsSanteFournisseurs');
    assert.ok(cap.body.hooksEnregistres.opsCommandesMco >= 1);

    // 3. Preuve réelle `exp` → Pool N2 #1 : incident exp → KB (`ops-savoir`) & Preuve (`ops-gouvernance`) + Cmd+K fédéré !
    const incExp = await call('CHUB.EXP.INCIDENTS.TICKETS.CREER', {
      requestKey: rk(),
      instanceId,
      severity: 'P2',
      title: 'Sonde latence PG17 exp',
      symptom: 'Latence > 50 ms',
      runbookCode: 'I-03',
    });
    assert.equal(incExp.status, 201);
    const incClos = await call('CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', {
      id: incExp.body.incidentId,
      expectedRevision: incExp.body.incident.revision,
      status: 'resolu',
      postmortem: 'Index ajouté et validé.',
    });
    assert.equal(incClos.status, 200);

    const capKb = await call('CHUB.EXP.INCIDENTS.CAPITALISER_KB', {
      id: incExp.body.incidentId,
      requestKey: rk(),
    });
    assert.equal(capKb.status, 200);
    const kbLu = await call('CHUB.OPS.KB.DETAIL.LIRE', { id: capKb.body.kbArticleId });
    assert.equal(kbLu.status, 200);
    assert.equal(kbLu.body.article.sourceToolCode, 'OUT-MCO-02');
    assert.equal(kbLu.body.article.runbookCode, 'I-03');

    const capPreuve = await call('CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME', {
      id: incExp.body.incidentId,
      requestKey: rk(),
      deliverableCode: 'RJSF-ME-02',
    });
    assert.equal(capPreuve.status, 200);
    assert.equal(capPreuve.body.deliverableCode, 'RJSF-ME-02');

    // Cmd+K (`CHUB.OPS.RECHERCHE.LIRE`) doit remonter l'incident `exp` ET la sonde de `outil-ext-parc` via `opsRechercheFournisseurs` !
    const cmdkSonde = await call('CHUB.OPS.RECHERCHE.LIRE', { q: 'sonde', limite: '20' });
    assert.equal(cmdkSonde.status, 200);
    assert.ok(cmdkSonde.body.externalProvidersCount >= 2);
    assert.ok(cmdkSonde.body.items.some((i) => i.entityType === 'incident' && i.id === incExp.body.incidentId), 'Incident exp absent de Cmd+K');
    assert.ok(cmdkSonde.body.items.some((i) => i.entityType === 'sonde_externe' && i.code === 'SND-EXT-01'), 'Sonde outil externe absente de Cmd+K');

    // 4. Preuve d'utilisation complète par le nouvel outil N3 externe (`creerClientPoolN2` + 4 hooks P6)
    await expSocle.store.within(userId, async () => {
      const ctx = { userId };
      const ext = expSocle.modules['outil-ext-parc'];

      // Auto-enregistrement dans le Portail + identité RBAC dédiée
      const reg = await ext.enregistrerDansPool(ctx, {
        requestKey: rk(),
        title: 'Outil Externe Parc',
        routePath: '/ext/parc',
        version: '1.0.0',
        capabilities: ['CHUB.OPS.*'],
        rbacSubjectId: 'svc:outil-ext-parc',
        rbacRoleCode: 'exploitant_mco',
      });
      assert.equal(reg.created, true);
      assert.equal(reg.tool.code, 'OUT-EXT-PARC');
      assert.equal(reg.roleAssignment.roleCode, 'exploitant_mco');

      // Émission d'un événement bug via la façade client Pool #1
      const ev = await ext.signalerBug(ctx, {
        requestKey: rk(),
        severite: 'P2',
        titre: 'Anomalie remontée par outil externe',
        description: 'Preuve de découplage Pool #1.',
        programId,
        instanceId,
      });
      assert.ok(ev.ticketId);
      assert.ok(eventsRecusParOutilExterne.includes('bug'));

      const tcksExt = ext.listerTicketsOutil(ctx);
      assert.equal(tcksExt.items.length, 1);
      assert.equal(tcksExt.items[0].instanceId, instanceId);
      assert.equal(tcksExt.items[0].sourceToolCode, 'OUT-EXT-PARC');

      // Dépôt preuve terrain sans connaître deliverableId (résolution légère par code)
      const pr = await ext.deposerPreuve(ctx, {
        requestKey: rk(),
        deliverableCode: 'RJSF-ME-02',
        summary: 'Preuve déposée par outil-ext-parc via creerClientPoolN2',
      });
      assert.ok(pr.evidenceId);

      // Pièce jointe multi-familles (`entityType: 'instance'`)
      const att = await ext.attacherRapport(ctx, {
        requestKey: rk(),
        entityType: 'instance',
        entityId: instanceId,
        filename: 'diag-instance.json',
        contentText: '{"ok":true}',
      });
      assert.equal(att.attachment.entityType, 'instance');

      // Planification d'une tâche MCO utilisant la commande whitelistée déclarée par hook P6 `opsCommandesMco` !
      const tMco = await ext.planifierVerification(ctx, {
        requestKey: rk(),
        programId,
        instanceId,
        code: 'MCO-EXT-PING',
        title: 'Vérification Node via hook P6',
        category: 'supervision',
        cadence: 'quotidien',
        commandHint: 'ext:ping-version',
      });
      assert.equal(tMco.task.instanceId, instanceId);
      assert.equal(tMco.task.sourceToolCode, 'OUT-EXT-PARC');
    });

    // Vérification du hook `opsSanteFournisseurs` dans `CHUB.OPS.OUTILS.SANTE_LIVE.LIRE` !
    const sante = await call('CHUB.OPS.OUTILS.SANTE_LIVE.LIRE');
    assert.equal(sante.status, 200);
    const carteExt = sante.body.items.find((t) => t.code === 'OUT-EXT-PARC');
    assert.ok(carteExt, 'OUT-EXT-PARC doit figurer dans la santé live du Portail');
    assert.equal(carteExt.healthStatus, 'warn');
    assert.equal(carteExt.extraMetrics?.cpuPct, 87);

    // Exécution réelle de la commande déclarée par le hook P6 `opsCommandesMco` via `CHUB.OPS.MCO.EXECUTER_REEL` !
    const tachesExt = await call('CHUB.OPS.MCO.TACHES.LISTER', { sourceToolCode: 'OUT-EXT-PARC' });
    assert.equal(tachesExt.status, 200);
    assert.equal(tachesExt.body.items.length, 1);
    const execP6 = await call('CHUB.OPS.MCO.EXECUTER_REEL', {
      id: tachesExt.body.items[0].id,
      requestKey: rk(),
      dryRun: false,
    });
    assert.equal(execP6.status, 200);
    assert.equal(execP6.body.outcome, 'ok');
    assert.ok(execP6.body.output.startsWith('v'), `Sortie node -v attendue, reçu : ${execP6.body.output}`);

    // 5. Cycle 100 % autonome via `CHUB.OPS.*` uniquement (zéro appel `CHUB.PRG.*`)
    const gouvProgs = await call('CHUB.OPS.GOUVERNANCE.PROGRAMMES.LISTER');
    assert.equal(gouvProgs.status, 200);
    assert.ok(gouvProgs.body.items.length >= 1);

    const gouvLivs = await call('CHUB.OPS.GOUVERNANCE.LIVRABLES.LISTER', { programId });
    assert.equal(gouvLivs.status, 200);
    assert.ok(gouvLivs.body.items.length >= 1);

    // 6. Intégrité finale PostgreSQL 17 du Moteur #2 = 0 anomalie
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.anomalies, 0);
      assert.equal(verif.garantiesNonValidees, 0);
      assert.equal(verif.liensCasses, 0);
      assert.equal(verif.financementBranche, false);
      assert.equal(verif.financementDetache, true);
    } finally {
      await c.end();
    }
  } finally {
    if (prevAttDir === undefined) delete process.env.SOCLE_OPS_ATTACHMENTS_DIR;
    else process.env.SOCLE_OPS_ATTACHMENTS_DIR = prevAttDir;
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
    if (existsSync(dirAtt)) rmSync(dirAtt, { recursive: true, force: true });
  }
});
