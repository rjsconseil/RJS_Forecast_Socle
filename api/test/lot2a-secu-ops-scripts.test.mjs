// Tests dédiés Lot 2A-2 — 5 P0 Sécurité + P1 Ops / MCO / Corpus / Scripts de livraison.
// Couvre de façon isolée et reproductible (zéro écriture dans la base locale rjs_forecast) :
//   1. `notifications-dispatch.mjs` : RFC 2047 UTF-8 (> 0x7F Node 26), redirect:'error' sur 302, anti-SSRF IPv4/IPv6 + [::1] ;
//   2. `installer-application.mjs` : rejet archive .tgz avec symlink / hardlink, confinement, PREFIXE_TABLE_PROTEGEE_RE (F_, 2M_) ;
//   3. `deployer.mjs` : rejet dossier $(id) / ../etc, rejet urlPublique malveillante, quoteSh + syntaxe bash -n ;
//   4. `ops-savoir` + `pieces-jointes-store.mjs` : RBAC agent_ia sur modifierKb (publie vs brouillon), rollback joindreFichier,
//      suppression disque post-commit (!replayed), rejet répertoire/symlink dans pieces-jointes-store ;
//   5. `ops-gouvernance` : echapperCsv anti-injection CSV (formules =, +, -, @, \t, \r vs -42.5) ;
//   6. `corpus-sync` : syncStatus='promu' sur manifeste-corpus.json ({ manuels: [{ reference, cle }] }) ;
//   7. `ops-mco` : garde-fous ordonnanceurAutonomeActif, exigerAdministrateur, autoriserExecutionLocale ;
//   8. `exp/supervision` & `rjs-probe-uptime.mjs` : anti-SSRF strict, rejet URL non enregistrée, redirect:'error' sur 302.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  linkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  encoderHeaderRfc2047,
  expedierNotificationCanal,
  validerCibleCanal,
} from '../src/modules/exploitation/commun/notifications-dispatch.mjs';
import {
  enregistrerPieceJointeDisque,
  lirePieceJointeDisque,
} from '../src/modules/exploitation/commun/pieces-jointes-store.mjs';
import opsSavoirModule from '../src/modules/exploitation/ops-savoir/index.mjs';
import { echapperCsv } from '../src/modules/exploitation/ops-gouvernance/index.mjs';
import { inspecterCorpusDisque } from '../src/modules/exploitation/commun/corpus-sync.mjs';
import opsMcoModule from '../src/modules/exploitation/ops-mco/index.mjs';
import { ep_sup_creerServiceSupervision } from '../src/modules/exp/supervision/index.mjs';
import {
  executerSondesSynthetiques,
  validerUrlSonde,
} from '../../scripts/exploitation/rjs-probe-uptime.mjs';
import {
  analyserArgumentsDeploiement,
  genererScriptServeurLinux,
  quoteSh,
  validerDossierDeploiement,
  validerUrlPublique,
} from '../../scripts/livraison/deployer.mjs';
import {
  installerApplication,
  PREFIXE_TABLE_PROTEGEE_RE,
  purgerDonneesApplication,
  verifierPaquetApplication,
} from '../../scripts/installer-application.mjs';

function ecouterLocal(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ port: addr.port, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function fermerServeur(server) {
  server.closeIdleConnections?.();
  server.closeAllConnections?.();
  return new Promise((resolve) => server.close(() => resolve()));
}

// ============================================================================
// 1. notifications-dispatch.mjs : Node 26 > 0x7F (ntfy), 302 refusé, anti-SSRF
// ============================================================================
test('notifications-dispatch · ntfy live avec caractères > 0x7F sans crash Node 26 et encodage RFC 2047', async () => {
  const recus = [];
  const srv = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      recus.push({
        method: req.method,
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  const { url } = await ecouterLocal(srv);

  try {
    const titre = 'Échec MCO MCO-01 — sauvegarde nocturne échouée (100 €)\r\nX-Injected: bad';
    const res = await expedierNotificationCanal(
      { code: 'NTFY-OPS', channelType: 'ntfy', targetUrl: `${url}/rjs-ops`, timeoutMs: 3000 },
      {
        severity: 'P1',
        eventCategory: 'mco_echec',
        title: titre,
        message: 'Erreur détectée lors de la vérification PG 17.',
        tags: ['warning', 'échec\r\nmalicieux'],
      },
      { dryRun: false },
    );

    assert.equal(res.outcome, 'sent', `Envoi ntfy en échec : ${res.errorMessage}`);
    assert.equal(res.httpStatus, 200);
    assert.equal(recus.length, 1);

    const titleHeader = recus[0].headers.title;
    assert.ok(titleHeader, 'En-tête Title attendu');
    assert.match(titleHeader, /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/, 'Title non-ASCII doit être encodé en RFC 2047 UTF-8 Base64');
    assert.ok(/^[\x20-\x7E]+$/.test(titleHeader), 'Title doit être 100 % ASCII 7-bit');

    const b64 = titleHeader.slice('=?UTF-8?B?'.length, -'?='.length);
    const decode = Buffer.from(b64, 'base64').toString('utf8');
    assert.ok(decode.startsWith('[P1] Échec MCO MCO-01 — sauvegarde nocturne échouée (100 €)'));
    assert.ok(!decode.includes('\r') && !decode.includes('\n'), 'CR/LF doivent être supprimés avant encodage');
    assert.equal(recus[0].headers['x-injected'], undefined, 'Aucune injection d’en-tête HTTP');
    assert.ok(/^[\x20-\x7E]+$/.test(recus[0].headers.tags), 'Tags doit être pur ASCII sans CR/LF');

    // Vérification helper encoderHeaderRfc2047 sur ASCII pur vs non-ASCII
    assert.equal(encoderHeaderRfc2047('[P2] Alerte simple'), '[P2] Alerte simple');
    assert.match(encoderHeaderRfc2047('[P1] Échec MCO — test'), /^=\?UTF-8\?B\?/);
  } finally {
    await fermerServeur(srv);
  }
});

test('notifications-dispatch · refuse les redirections 302 (redirect: error) et bloque les cibles SSRF', async () => {
  let cibleRedirigeeAtteinte = false;
  const srvRedir = createServer((req, res) => {
    if (req.url === '/secret') {
      cibleRedirigeeAtteinte = true;
      res.writeHead(200);
      res.end('fuite');
      return;
    }
    res.writeHead(302, { location: '/secret' });
    res.end();
  });
  const { url } = await ecouterLocal(srvRedir);

  try {
    const res302 = await expedierNotificationCanal(
      { code: 'HOOK-302', channelType: 'webhook', targetUrl: `${url}/depart`, timeoutMs: 3000 },
      { severity: 'P1', eventCategory: 'test', title: 'Test 302', message: 'Test' },
      { dryRun: false },
    );
    assert.equal(res302.outcome, 'fail');
    assert.equal(res302.httpStatus, 0);
    assert.equal(cibleRedirigeeAtteinte, false, 'La redirection 302 ne doit JAMAIS être suivie');
  } finally {
    await fermerServeur(srvRedir);
  }

  // Blocages anti-SSRF stricts
  const bloquees = [
    'http://169.254.169.254/latest/meta-data',
    'https://169.254.169.254/latest/meta-data',
    'https://169.254.0.1/link-local',
    'http://[::ffff:169.254.169.254]/latest/meta-data',
    'https://[::ffff:169.254.169.254]/latest/meta-data',
    'https://[::ffff:0.0.0.0]/',
    'https://metadata.google.internal/computeMetadata/v1/',
    'https://metadata.google.internal./computeMetadata/v1/',
    'https://[fe80::1]/hook',
    'https://[fc00::1]/hook',
    'https://[fd12:3456::1]/hook',
    'http://0.0.0.0:8080/hook',
    'https://0.0.0.0/hook',
    'https://[::]/hook',
    'http://example.com/hook',
    'file:///etc/passwd',
  ];
  for (const cible of bloquees) {
    const v = validerCibleCanal('webhook', cible);
    assert.equal(v.ok, false, `URL SSRF/non-sûre devrait être bloquée : ${cible}`);
  }

  // Autorisations légitimes dont IPv6 loopback [::1]
  const autorisees = [
    'http://[::1]:8080/topic',
    'http://127.0.0.1:8080/topic',
    'http://localhost:8080/topic',
    'https://ntfy.sh/rjs-forecast',
  ];
  for (const cible of autorisees) {
    const v = validerCibleCanal('ntfy', cible);
    assert.equal(v.ok, true, `URL légitime devrait être autorisée : ${cible} (${v.message ?? ''})`);
  }
});

// ============================================================================
// 2. installer-application.mjs : .tgz symlink/hardlink & tables protégées F_/2M_
// ============================================================================
test('installer-application · rejette une archive .tgz contenant un symlink ou un hardlink et protège F_ / 2M_', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-lot2a-tgz-'));
  const dirCible = mkdtempSync(join(tmpdir(), 'rjs-lot2a-cible-'));
  try {
    // Archive .tgz avec lien symbolique
    const srcSym = join(dir, 'pkg-sym');
    mkdirSync(join(srcSym, 'fichiers'), { recursive: true });
    writeFileSync(join(srcSym, 'manifeste-app.json'), '{"schema":"rjs-forecast-app-package/1.0"}', 'utf8');
    symlinkSync('/etc/passwd', join(srcSym, 'fichiers/evil.txt'));
    const tgzSym = join(dir, 'evil-symlink.tgz');
    execFileSync('tar', ['-czf', tgzSym, '-C', dir, 'pkg-sym']);

    assert.throws(
      () => verifierPaquetApplication(tgzSym),
      /symlink|non autorisée/i,
    );
    assert.throws(
      () => installerApplication({ paquet: tgzSym, cible: dirCible }),
      /symlink|non autorisée/i,
    );

    // Archive .tgz avec lien dur (hardlink)
    const srcHard = join(dir, 'pkg-hard');
    mkdirSync(join(srcHard, 'fichiers'), { recursive: true });
    writeFileSync(join(srcHard, 'manifeste-app.json'), '{"schema":"rjs-forecast-app-package/1.0"}', 'utf8');
    writeFileSync(join(srcHard, 'fichiers/a.txt'), 'contenu', 'utf8');
    linkSync(join(srcHard, 'fichiers/a.txt'), join(srcHard, 'fichiers/b.txt'));
    const tgzHard = join(dir, 'evil-hardlink.tgz');
    execFileSync('tar', ['-czf', tgzHard, '-C', dir, 'pkg-hard']);

    assert.throws(
      () => verifierPaquetApplication(tgzHard),
      /hardlink|non autorisée/i,
    );

    // Protection PREFIXE_TABLE_PROTEGEE_RE sur M_, SY_, REG_, F_, 2M_
    for (const protegee of ['M_objects', 'SY_users', 'REG_params', 'F_envelopes', '2M_journal']) {
      assert.equal(PREFIXE_TABLE_PROTEGEE_RE.test(protegee), true, `${protegee} doit être protégée`);
    }
    for (const appTable of ['APP_items', 'FB_envelopes', 'EP_TCK_tickets']) {
      assert.equal(PREFIXE_TABLE_PROTEGEE_RE.test(appTable), false, `${appTable} ne doit pas être bloquée par PREFIXE_TABLE_PROTEGEE_RE`);
    }

    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['F_envelopes'], confirmer: true }),
      /socle protégé/i,
    );
    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['2M_journal'], confirmer: true }),
      /socle protégé/i,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. deployer.mjs : validation dossier/urlPublique & quoteSh anti-injection
// ============================================================================
test('deployer · rejette dossier/urlPublique injectés, échappe avec quoteSh et produit un script bash valide', () => {
  // quoteSh
  assert.equal(quoteSh('/opt/rjs-forecast'), "'/opt/rjs-forecast'");
  assert.equal(quoteSh("a'b"), "'a'\\''b'");
  assert.equal(quoteSh('$(id)'), "'$(id)'");

  // Rejets validerDossierDeploiement
  for (const mauvais of ['/tmp/$(id)', '/tmp/../etc', '/opt//rjs', '/', 'relatif/path', '/tmp/`id`', '/tmp/a;b', '/tmp/a b']) {
    assert.throws(() => validerDossierDeploiement(mauvais), /--dossier/);
    assert.throws(
      () => genererScriptServeurLinux(
        { dossier: mauvais, instancesApi: ['3410'], urlPublique: null, sansBuild: false },
        { mode: 'github', repoUrl: 'https://github.com/rjs/demo.git', commit: 'abcdef123456' },
      ),
      /--dossier/,
    );
  }
  assert.equal(validerDossierDeploiement('/opt/rjs-forecast'), '/opt/rjs-forecast');

  // Rejets validerUrlPublique
  for (const badUrl of [
    'https://example.test/$(id)',
    'https://example.test/;id',
    'https://example.test/" && id',
    'https://example.test/`id`',
    'ftp://example.test',
    'javascript:alert(1)',
    'https://user:pass@example.test',
  ]) {
    assert.throws(() => validerUrlPublique(badUrl), /--url-publique/);
    assert.throws(
      () => analyserArgumentsDeploiement(['--cible', 'serveur', '--a-blanc', '--url-publique', badUrl]),
      /--url-publique/,
    );
  }
  assert.equal(validerUrlPublique('https://forecast.example/'), 'https://forecast.example');
  assert.equal(validerUrlPublique('http://127.0.0.1:4300'), 'http://127.0.0.1:4300');

  // Vérification script généré (guillemets simples quoteSh + bash -n)
  const script = genererScriptServeurLinux(
    { dossier: '/opt/rjs-forecast', instancesApi: ['3410', '3411'], urlPublique: 'https://forecast.example', sansBuild: false },
    { mode: 'local', commit: '1234567890abcdef', sha256Archive: 'a'.repeat(64), versionInstallation: 'v1.3.0' },
  );
  assert.ok(script.includes("BASE_DIR='/opt/rjs-forecast'"));
  assert.ok(script.includes("node '/opt/rjs-forecast/current/scripts/deploy-check.mjs' 'https://forecast.example'"));
  const syn = spawnSync('bash', ['-n'], { input: script, encoding: 'utf8' });
  assert.equal(syn.status, 0, `Erreur syntaxe bash : ${syn.stderr}`);
});

// ============================================================================
// 4. ops-savoir & pieces-jointes-store : RBAC modifierKb, rollback & intégrité
// ============================================================================
function creerHarnaisOpsSavoir({ initialKb = [], initialAttachments = [], failNextCommand = false, replayNextCommand = false } = {}) {
  let seq = 0;
  let shouldFail = failNextCommand;
  let shouldReplay = replayNextCommand;
  const collections = {
    kbArticle: initialKb.map((x) => ({ ...x })),
    kbRevision: [],
    opsAttachment: initialAttachments.map((x) => ({ ...x })),
    opsRoleAssignment: [],
    ep_out_tool: [],
    ep_ntf_channel: [],
    ep_ntf_log: [],
  };
  const state = { collections };
  const om = {
    list(st, kind) {
      return [...(st.collections[kind] ?? [])];
    },
    get(st, kind, id) {
      return (st.collections[kind] ?? []).find((o) => o.id === id) ?? null;
    },
    by(st, kind, field, val) {
      return (st.collections[kind] ?? []).filter((o) => o[field] === val);
    },
    owned(st, kind, id) {
      const found = this.get(st, kind, id);
      if (!found) throw Object.assign(new Error(`Introuvable : ${kind}#${id}`), { code: 'NOT_FOUND' });
      return found;
    },
    async fetchOwned(_ctx, kind, id) {
      return this.owned(state, kind, id);
    },
    async fetchList(_ctx, kind, { where = {} } = {}) {
      return (state.collections[kind] ?? []).filter((o) => Object.entries(where).every(([champ, valeur]) => o[champ] === valeur));
    },
    checkRevision(cur, expected) {
      if (expected !== undefined && cur.revision !== expected) {
        throw Object.assign(new Error('Révision obsolète'), { code: 'STALE_VERSION' });
      }
    },
    create(tx, kind, data) {
      seq += 1;
      const obj = { id: `${kind}_${seq}`, revision: 1, ...data };
      tx.draft.collections[kind].push(obj);
      return obj;
    },
    update(tx, cur, patch) {
      const list = Object.values(tx.draft.collections).find((arr) => arr.some((o) => o.id === cur.id));
      const updated = { ...cur, ...patch, revision: (cur.revision ?? 1) + 1 };
      if (list) {
        const idx = list.findIndex((o) => o.id === cur.id);
        list[idx] = updated;
      }
      return updated;
    },
    async command(_action, ctx, _input, fn, { load } = {}) {
      if (shouldFail) {
        shouldFail = false;
        throw Object.assign(new Error('Rollback DB simulé'), { code: 'PERSISTENCE_CONFLICT' });
      }
      if (shouldReplay) {
        shouldReplay = false;
        const att = collections.opsAttachment[0] ?? null;
        return { removedId: att?.id, attachment: att, replayed: true };
      }
      const tx = { draft: state, userId: ctx.userId, now: '2026-12-31T10:00:00.000Z', unchanged: false, loaded: load ? await load() : {} };
      const res = fn(tx);
      return { ...res, replayed: false };
    },
  };
  const socle = {
    om,
    stateOf: () => state,
    configService: () => ({
      'opsSavoir.rbacStrictActif': true,
      'opsSavoir.tailleMaxPieceJointeKo': 1024,
    }),
    lecture: () => ({ toutes: () => new Map() }),
    observabilite: null,
    registry: { describe: () => [], extensions: () => [] },
    modules: {},
  };
  socle.modules['ops-savoir'] = opsSavoirModule.setup(socle);
  return {
    svc: socle.modules['ops-savoir'],
    state,
    setFailNext: (v) => { shouldFail = v; },
    setReplayNext: (v) => { shouldReplay = v; },
  };
}

test('ops-savoir · RBAC modifierKb bloque agent_ia sur article publié et autorise brouillon', async () => {
  const { svc } = creerHarnaisOpsSavoir({
    initialKb: [
      {
        id: 'kb_pub',
        code: 'KB-001',
        programId: 'prg_1',
        title: 'Runbook officiel',
        summary: 'Résumé',
        content: 'Contenu publié',
        category: 'runbook',
        status: 'publie',
        tags: [],
        revision: 1,
      },
      {
        id: 'kb_draft',
        code: 'KB-002',
        programId: 'prg_1',
        title: 'Brouillon IA',
        summary: 'Résumé brouillon',
        content: 'Contenu brouillon',
        category: 'procedure',
        status: 'brouillon',
        tags: [],
        revision: 1,
      },
    ],
  });

  const iaCtx = { userId: 'u_ia', opsRole: 'agent_ia' };
  const adminCtx = { userId: 'u_ia', opsRole: 'admin_programme' };

  // agent_ia bloqué sur modification d'un article déjà publié (même sans passer input.status !)
  await assert.rejects(
    () => svc.modifierKb(iaCtx, 'kb_pub', { expectedRevision: 1, content: 'Altération interdite' }),
    (err) => err.code === 'FORBIDDEN' && err.details?.permission === 'kb.publier',
  );

  // agent_ia bloqué sur publication d'un brouillon
  await assert.rejects(
    () => svc.modifierKb(iaCtx, 'kb_draft', { expectedRevision: 1, status: 'publie' }),
    (err) => err.code === 'FORBIDDEN' && err.details?.permission === 'kb.publier',
  );

  // agent_ia autorisé à modifier le contenu d'un brouillon
  const resDraft = await svc.modifierKb(iaCtx, 'kb_draft', { expectedRevision: 1, content: 'Brouillon enrichi' });
  assert.equal(resDraft.article.content, 'Brouillon enrichi');
  assert.equal(resDraft.article.status, 'brouillon');

  // admin_programme autorisé à modifier un article publié
  const resPub = await svc.modifierKb(adminCtx, 'kb_pub', { expectedRevision: 1, content: 'Contenu mis à jour' });
  assert.equal(resPub.article.content, 'Contenu mis à jour');
});

test('ops-savoir & pieces-jointes-store · nettoyage rollback, suppression post-commit et rejet répertoire/symlink', async () => {
  const dirAtt = mkdtempSync(join(tmpdir(), 'rjs-lot2a-att-'));
  const prevDir = process.env.SOCLE_OPS_ATTACHMENTS_DIR;
  process.env.SOCLE_OPS_ATTACHMENTS_DIR = dirAtt;

  try {
    // 1. pieces-jointes-store rejette un répertoire et un symlink
    const sousDir = join(dirAtt, 'u_test/dossier_piege');
    mkdirSync(sousDir, { recursive: true });
    const luDir = lirePieceJointeDisque('u_test/dossier_piege');
    assert.equal(luDir.ok, false);
    assert.equal(luDir.code, 'FORBIDDEN_BY_RULE');

    const symPath = join(dirAtt, 'u_test/lien.txt');
    symlinkSync('/etc/hosts', symPath);
    const luSym = lirePieceJointeDisque('u_test/lien.txt');
    assert.equal(luSym.ok, false);
    assert.equal(luSym.code, 'FORBIDDEN_BY_RULE');

    // 2. joindreFichier nettoie le fichier sur disque en cas d'échec/rollback DB
    const harnais = creerHarnaisOpsSavoir({ failNextCommand: true });
    const ctx = { userId: 'u_clean', opsRole: 'admin_programme' };
    await assert.rejects(
      () => harnais.svc.joindreFichier(ctx, {
        requestKey: 'rk-orphan-0001',
        entityType: 'ticket',
        entityId: 'tck_1',
        filename: 'orphelin.log',
        contentText: 'ne doit pas rester sur disque',
      }),
      /Rollback DB simulé/,
    );
    const dossierClean = join(dirAtt, 'u_clean');
    const restants = existsSync(dossierClean) ? readdirSync(dossierClean) : [];
    assert.equal(restants.length, 0, 'Le fichier écrit avant rollback DB doit être supprimé');

    // 3. supprimerPieceJointe ne supprime PAS le fichier si la commande DB échoue ou est rejouée, et le supprime après commit
    const okAjout = await harnais.svc.joindreFichier(ctx, {
      requestKey: 'rk-valid-0002',
      entityType: 'ticket',
      entityId: 'tck_1',
      filename: 'preuve.log',
      contentText: 'preuve valide',
    });
    const relPath = okAjout.attachment.storageRelPath;
    const absPath = join(dirAtt, relPath);
    assert.equal(existsSync(absPath), true);

    // Échec DB -> fichier conservé
    harnais.setFailNext(true);
    await assert.rejects(
      () => harnais.svc.supprimerPieceJointe(ctx, okAjout.attachmentId, { expectedRevision: 1 }),
      /Rollback DB simulé/,
    );
    assert.equal(existsSync(absPath), true, 'Le fichier ne doit pas être supprimé si om.command échoue');

    // Rejeu (replayed: true) -> fichier conservé
    harnais.setReplayNext(true);
    const rep = await harnais.svc.supprimerPieceJointe(ctx, okAjout.attachmentId, { expectedRevision: 1 });
    assert.equal(rep.replayed, true);
    assert.equal(rep.fichierSupprime, false);
    assert.equal(existsSync(absPath), true, 'Le fichier ne doit pas être supprimé sur un rejeu idempotent');

    // Suppression nominale commitée -> fichier supprimé après commit
    const sup = await harnais.svc.supprimerPieceJointe(ctx, okAjout.attachmentId, { expectedRevision: 1 });
    assert.equal(sup.fichierSupprime, true);
    assert.equal(existsSync(absPath), false, 'Le fichier doit être supprimé après commit réussi');

    // Vérification nominale enregistrer + lire fichier régulier
    const reg = enregistrerPieceJointeDisque({ userId: 'u_reg', filename: 'ok.txt', contentText: 'bonjour' });
    assert.equal(reg.ok, true);
    const luOk = lirePieceJointeDisque(reg.fichier.storageRelPath, reg.fichier.sha256);
    assert.equal(luOk.ok, true);
    assert.equal(luOk.integriteOk, true);
  } finally {
    if (prevDir === undefined) delete process.env.SOCLE_OPS_ATTACHMENTS_DIR;
    else process.env.SOCLE_OPS_ATTACHMENTS_DIR = prevDir;
    rmSync(dirAtt, { recursive: true, force: true });
  }
});

// ============================================================================
// 5. ops-gouvernance : echapperCsv anti-CSV Injection
// ============================================================================
test('ops-gouvernance · echapperCsv neutralise les formules tableur tout en préservant les nombres négatifs', () => {
  assert.equal(echapperCsv('=CMD()'), "'=CMD()");
  assert.equal(echapperCsv('+1'), "'+1");
  assert.equal(echapperCsv('-CMD()'), "'-CMD()");
  assert.equal(echapperCsv('-1+2'), "'-1+2");
  assert.equal(echapperCsv('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(echapperCsv('\t=1'), "'\t=1");
  assert.equal(echapperCsv('\r=1'), '"\'\r=1"');
  assert.equal(echapperCsv('ligne1\rligne2'), '"ligne1\rligne2"');

  // Nombres négatifs simples préservés sans apostrophe parasite
  assert.equal(echapperCsv('-42.5'), '-42.5');
  assert.equal(echapperCsv(-42.5), '-42.5');
  assert.equal(echapperCsv('-100'), '-100');
  assert.equal(echapperCsv('-42,5'), '"-42,5"');

  // Valeurs normales inchangées et guillemets doublés
  assert.equal(echapperCsv('PRJ-01'), 'PRJ-01');
  assert.equal(echapperCsv('a;"b"'), '"a;""b"""');
});

// ============================================================================
// 6. corpus-sync : détection syncStatus = 'promu' sur schéma réel `manuels`
// ============================================================================
test('corpus-sync · détecte syncStatus = promu sur structure { manuels: [{ reference, cle }] } et sur manifeste réel', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-lot2a-corpus-'));
  try {
    const manOffPath = join(dir, 'manifeste-corpus.json');
    writeFileSync(manOffPath, JSON.stringify({
      schema: 'rjs-corpus-officiel-v1',
      manuels: [
        { cle: '1-moteur-du-site', reference: 'RJSF-MR-01', titre: 'Moteur du site', pages: 128 },
        { cle: 'manuel-cle-seule', titre: 'Manuel par clé', pages: 42 },
      ],
    }), 'utf8');

    const insp = inspecterCorpusDisque(
      [
        { id: 'd1', code: 'RJSF-MR-01', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
        { id: 'd2', code: 'manuel-cle-seule', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
        { id: 'd3', code: 'NON-PROMU', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
      ],
      { manifesteOfficielPath: manOffPath, manifesteExploitationPath: join(dir, 'absent.json') },
    );

    assert.equal(insp.manifesteOfficielPresent, true);
    const parId = Object.fromEntries(insp.resultats.map((r) => [r.id, r]));
    assert.equal(parId.d1.syncStatus, 'promu');
    assert.equal(parId.d1.pagesCount, 128);
    assert.equal(parId.d2.syncStatus, 'promu');
    assert.equal(parId.d2.pagesCount, 42);
    assert.equal(parId.d3.syncStatus, 'absent_local');

    // Vérification aussi contre le vrai manifeste-corpus.json du dépôt (lecture seule)
    const inspReel = inspecterCorpusDisque([
      { id: 'reel1', code: 'RJSF-MR-01', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
      { id: 'reel2', code: 'RJSF-DA-01', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
      { id: 'repris', code: 'RJSF-PE-02', deliverableType: 'document_pdf', sourcePath: '', pdfPath: '' },
    ]);
    assert.equal(inspReel.manifesteOfficielPresent, true);
    assert.equal(inspReel.resultats[0].syncStatus, 'promu');
    assert.equal(inspReel.resultats[1].syncStatus, 'promu');
    assert.equal(inspReel.resultats[2].syncStatus, 'promu', 'un ancien livrable repris par un document V3 est promu');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// 7. ops-mco : garde-fous ordonnanceurAutonomeActif, exigerAdministrateur, autoriserExecutionLocale
// ============================================================================
function creerHarnaisOpsMco(reglagesInit = {}) {
  const reglages = {
    'opsMco.autoriserExecutionLocale': true,
    'opsMco.verrouAntiChevauchementActif': false,
    'opsMco.autoEscaladerEchec': false,
    'opsMco.ordonnanceurAutonomeActif': false,
    'opsMco.intervalleCycleMinutes': 15,
    ...reglagesInit,
  };
  const state = {
    collections: {
      ep_mco_task: [],
      ep_mco_run: [],
      ep_sup_check: [],
    },
  };
  const om = {
    list: (st, kind) => [...(st.collections[kind] ?? [])],
    get: (st, kind, id) => (st.collections[kind] ?? []).find((o) => o.id === id) ?? null,
    owned(st, kind, id) {
      const f = this.get(st, kind, id);
      if (!f) throw Object.assign(new Error('NOT_FOUND'), { code: 'NOT_FOUND' });
      return f;
    },
  };
  const socle = {
    om,
    stateOf: () => state,
    configService: () => reglages,
    lecture: () => ({ get: () => null, toutes: () => new Map() }),
    observabilite: null,
    config: {},
    registry: { extensions: () => [] },
    modules: {
      'ops-savoir': { exigerPermissionOps: () => ({ role: 'admin_programme', bypass: false }) },
      'ops-etats-outils': { resumerFamillesOM: () => ({ familles: [] }) },
    },
  };
  const svc = opsMcoModule.setup(socle);
  return { svc, reglages };
}

test('ops-mco · piloterOrdonnanceur et executerCycleOrdonnanceur respectent les garde-fous de sécurité', async () => {
  const { svc, reglages } = creerHarnaisOpsMco();
  const adminCtx = { userId: 'u_admin', identity: { role: 'admin', email: 'admin@rjs.local' } };
  const membreCtx = { userId: 'u_membre', identity: { role: 'member', email: 'membre@rjs.local' } };

  try {
    // 1. piloterOrdonnanceur(!dryRun) bloque un non-administrateur dès le démarrage
    reglages['opsMco.ordonnanceurAutonomeActif'] = true;
    assert.throws(
      () => svc.piloterOrdonnanceur(membreCtx, { action: 'demarrer', dryRun: false }),
      (err) => err.code === 'FORBIDDEN',
    );

    // 2. piloterOrdonnanceur(!dryRun) bloque si opsMco.ordonnanceurAutonomeActif === false
    reglages['opsMco.ordonnanceurAutonomeActif'] = false;
    assert.throws(
      () => svc.piloterOrdonnanceur(adminCtx, { action: 'demarrer', dryRun: false }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details?.paramKey === 'opsMco.ordonnanceurAutonomeActif',
    );

    // 3. piloterOrdonnanceur(!dryRun) bloque si opsMco.autoriserExecutionLocale === false
    reglages['opsMco.ordonnanceurAutonomeActif'] = true;
    reglages['opsMco.autoriserExecutionLocale'] = false;
    assert.throws(
      () => svc.piloterOrdonnanceur(adminCtx, { action: 'demarrer', dryRun: false }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details?.paramKey === 'opsMco.autoriserExecutionLocale',
    );

    // 4. piloterOrdonnanceur(!dryRun) autorisé si admin + ordonnanceurAutonomeActif + autoriserExecutionLocale
    reglages['opsMco.autoriserExecutionLocale'] = true;
    const dem = svc.piloterOrdonnanceur(adminCtx, { action: 'demarrer', intervalleMinutes: 60, dryRun: false });
    assert.equal(dem.statut.actif, true);
    assert.equal(dem.statut.dryRun, false);
    const arr = svc.piloterOrdonnanceur(adminCtx, { action: 'arreter' });
    assert.equal(arr.statut.actif, false);

    // 5. executerCycleOrdonnanceur(!dryRun) bloque si opsMco.autoriserExecutionLocale === false
    reglages['opsMco.autoriserExecutionLocale'] = false;
    await assert.rejects(
      () => svc.executerCycleOrdonnanceur(adminCtx, { dryRun: false }),
      (err) => err.code === 'FORBIDDEN_BY_RULE' && err.details?.paramKey === 'opsMco.autoriserExecutionLocale',
    );

    // 6. executerCycleOrdonnanceur(!dryRun) bloque si non-administrateur
    reglages['opsMco.autoriserExecutionLocale'] = true;
    await assert.rejects(
      () => svc.executerCycleOrdonnanceur(membreCtx, { dryRun: false }),
      (err) => err.code === 'FORBIDDEN',
    );
  } finally {
    svc.piloterOrdonnanceur(adminCtx, { action: 'arreter' });
  }
});

// ============================================================================
// 8. supervision & rjs-probe-uptime : anti-SSRF, instances autorisées, 302
// ============================================================================
test('rjs-probe-uptime & supervision · bloquent SSRF, URL hors instances autorisées et redirections 302', async () => {
  // 1. Validation URL anti-SSRF directe
  const ssrfUrls = [
    'http://169.254.169.254/latest/meta-data',
    'https://169.254.169.254/',
    'https://169.254.12.34/',
    'https://metadata.google.internal/',
    'http://0.0.0.0:4300',
    'https://0.0.0.0/',
    'https://[::ffff:169.254.169.254]/',
    'https://[::ffff:0.0.0.0]/',
    'https://[fe80::1]/',
    'https://[fc00::1]/',
    'https://[fd00::1]/',
    'http://example.com',
    'file:///etc/passwd',
    'ftp://example.com',
  ];
  for (const u of ssrfUrls) {
    assert.equal(validerUrlSonde(u).ok, false, `validerUrlSonde devrait rejeter : ${u}`);
    await assert.rejects(() => executerSondesSynthetiques(u), /interdit|non autorisé|HTTP non chiffré/i);
  }
  assert.equal(validerUrlSonde('http://[::1]:4300').ok, true);
  assert.equal(validerUrlSonde('http://127.0.0.1:4300').ok, true);
  assert.equal(validerUrlSonde('http://localhost:4300').ok, true);
  assert.equal(validerUrlSonde('https://forecast.example').ok, true);

  // 2. Redirection 302 bloquée par redirect: 'error' dans rjs-probe-uptime
  let cibleAtteinte = false;
  const srv302 = createServer((req, res) => {
    if (req.url === '/secret') {
      cibleAtteinte = true;
      res.writeHead(200);
      res.end('ok');
      return;
    }
    res.writeHead(302, { location: '/secret' });
    res.end();
  });
  const { url: url302 } = await ecouterLocal(srv302);

  try {
    const rapport302 = await executerSondesSynthetiques(url302, { timeoutMs: 3000 });
    assert.equal(rapport302.ok, false);
    assert.equal(rapport302.reussies, 0);
    assert.equal(cibleAtteinte, false, 'Une sonde ne doit jamais suivre un 302');

    // 3. Service supervision.executerSondes : refus SSRF, refus URL non enregistrée, refus loopback sur instance distante
    const instances = [
      { id: 'inst_local', code: 'MAC-LOCAL', baseUrl: 'http://127.0.0.1:4300', isLocal: true },
      { id: 'inst_prod', code: 'PROD-EU', baseUrl: 'https://prod.forecast.example', isLocal: false },
    ];
    const state = { ep_exp_instance: instances, ep_sup_probe: [] };
    let probeSeq = 0;
    const om = {
      list: (st, kind) => [...(st[kind] ?? [])],
      owned(st, kind, id) {
        const found = (st[kind] ?? []).find((x) => x.id === id);
        if (!found) throw Object.assign(new Error('NOT_FOUND'), { code: 'NOT_FOUND' });
        return found;
      },
      create(tx, kind, data) {
        probeSeq += 1;
        const obj = { id: `prb_${probeSeq}`, ...data };
        tx.draft[kind].push(obj);
        return obj;
      },
      async command(_action, ctx, _input, fn) {
        return fn({ draft: state, userId: ctx.userId, now: '2026-12-31T10:00:00.000Z' });
      },
    };
    const supSvc = ep_sup_creerServiceSupervision({
      om,
      stateOf: () => state,
      lecture: () => ({ toutes: () => new Map(), par: () => [] }),
      observabilite: null,
      exige: (ctx) => ctx,
    });
    const ctx = { userId: 'u_sre' };

    // SSRF bloqué
    await assert.rejects(
      () => supSvc.executerSondes(ctx, { instanceId: 'inst_local', baseUrl: 'http://169.254.169.254' }),
      (e) => e.code === 'VALIDATION_ERROR',
    );
    await assert.rejects(
      () => supSvc.executerSondes(ctx, { instanceId: 'inst_local', baseUrl: 'http://example.com' }),
      (e) => e.code === 'VALIDATION_ERROR',
    );

    // URL HTTPS publique arbitraire non enregistrée -> refusée (FORBIDDEN_BY_RULE)
    await assert.rejects(
      () => supSvc.executerSondes(ctx, { instanceId: 'inst_local', baseUrl: 'https://non-enregistree.example' }),
      (e) => e.code === 'FORBIDDEN_BY_RULE',
    );

    // Loopback sur instance distante (non enregistrée sur ce port) -> refusé
    await assert.rejects(
      () => supSvc.executerSondes(ctx, { instanceId: 'inst_prod', baseUrl: url302 }),
      (e) => e.code === 'FORBIDDEN_BY_RULE',
    );

    // Instance locale sondant serveur 302 loopback : exécuté sans jamais suivre la 302
    const resSup302 = await supSvc.executerSondes(ctx, { instanceId: 'inst_local', baseUrl: url302 });
    assert.equal(resSup302.ok, false);
    assert.equal(resSup302.reussies, 0);
    assert.equal(cibleAtteinte, false);
  } finally {
    await fermerServeur(srv302);
  }
});
