// Suite de tests complète + Benchmarks Performance DSI (PostgreSQL 17 + HTTP/CHUB réel) de Forge Forecast V1 & 2IAM :
//   1. Grammaire officielle des IDs 2IAM (N3/N2, trigramme 3 lettres, séquence auto-délimitante 01..91 / 102..992 / 1003..9993, END/AND+attribut) ;
//   2. Règles strictes N3 ↔ Lignes de Service (1:1 N2) ↔ N2 Transverses (Communes vs Plateforme) & Gel Jambe 1 ;
//   3. Trigger post-INSERT PG 17 (`TRIG_AFT_EP_FID_forger_id`) + 2 tables de séquences séparées (`EP_FID_seq_n3` / `EP_FID_seq_n2`) ;
//   4. Cycle complet Base (`synchroniseJson = false / 0`) → Extraction Pool JSON serveur (`synchroniseJson = true / 1`) → Statut (`0`) ;
//   5. Audit Living Mirror Code ↔ IDs + Double lecture Front taggué & Log Back PG 17 + Benchmarks P95 bloquants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import {
  analyserId2iam,
  construireId2iam,
  decoderSequence2iam,
  encoderSequence2iam,
} from '../../shared/produit/2iam-codec.mjs';
import {
  evaluerImpactPerformanceTransverses,
  validerManuel2iam,
  validerSpecApplicationForge,
} from '../../shared/produit/forge-contrats.mjs';
import { lireManuel2iamFichier, lirePoolIdsJson } from '../src/modules/exploitation/ops-2iam/registre-json.mjs';
import { verifierSequencesParEspace } from '../src/modules/exploitation/dev-val-coherence-ids/index.mjs';
import { chargerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';

// Les essais écrivent dans un dossier temporaire : le site en service le refuse.
process.env.SOCLE_FORGE_ESSAIS = '1';
const ROOT = resolve(import.meta.dirname, '../..');

function percentile95(valeurs) {
  const trie = [...valeurs].sort((a, b) => a - b);
  const idx = Math.min(trie.length - 1, Math.floor(trie.length * 0.95));
  return trie[idx];
}

test('Grammaire 2IAM : séquence auto-délimitante (01..91, 102..992, 1003..9993) et marqueurs END / AND+attribut', () => {
  assert.equal(encoderSequence2iam(0), '01');
  assert.equal(encoderSequence2iam(9), '91');
  assert.equal(encoderSequence2iam(10), '102');
  assert.equal(encoderSequence2iam(99), '992');
  assert.equal(encoderSequence2iam(100), '1003');
  assert.equal(encoderSequence2iam(999), '9993');
  assert.equal(encoderSequence2iam(1000), '10004');

  for (const n of [0, 1, 9, 10, 42, 99, 100, 512, 999, 1000]) {
    assert.equal(decoderSequence2iam(encoderSequence2iam(n)), n);
  }
  assert.equal(decoderSequence2iam('002'), null); // zéro non significatif interdit sur 2 chiffres
  assert.equal(decoderSequence2iam('101'), null); // longueur incohérente (10 a 2 chiffres, pas 1)

  const idEnd = construireId2iam({ espace: 'N2', trigramme: 'BDG', sequenceNum: 0 });
  assert.equal(idEnd.id2iam, 'N2BDG01END');
  assert.equal(analyserId2iam(idEnd.id2iam).ok, true);

  const idAnd = construireId2iam({ espace: 'N3', trigramme: 'FRG', sequenceNum: 16, attribut: 'ACT_CREER_APP' });
  assert.equal(idAnd.id2iam, 'N3FRG162ANDACT_CREER_APP');
  const parsed = analyserId2iam(idAnd.id2iam);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.espaceNommage, 'N3');
  assert.equal(parsed.trigramme, 'FRG');
  assert.equal(parsed.sequenceNum, 16);
  assert.equal(parsed.sequenceCode, '162');
  assert.equal(parsed.terminaison, 'AND');
  assert.equal(parsed.attribut, 'ACT_CREER_APP');

  assert.equal(analyserId2iam('N3FRG01ENDSUITE').ok, false);
  assert.equal(analyserId2iam('N3FRG01AND').ok, false);
  assert.equal(analyserId2iam('N1FRG01END').ok, false);
});

test('Règles fonctionnelles N3 ↔ Lignes de Service (1:1 N2) ↔ Transverses + Budget Performance', () => {
  const sansLigne = validerSpecApplicationForge({
    code: 'app-vide',
    nom: 'App Vide',
    description: 'Sans ligne de service',
    lignesService: [],
  });
  assert.equal(sansLigne.ok, false);

  const appelDirect = validerSpecApplicationForge({
    code: 'app-triche',
    nom: 'App Triche',
    description: 'Tente un court-circuit transverse',
    transversesDirectsN3: ['ops-savoir'],
    lignesService: [{ code: 'l1', nom: 'L1', moduleN2: 'app-triche-l1', transverses: [] }],
  });
  assert.equal(appelDirect.ok, false);

  const doublonN2 = validerSpecApplicationForge({
    code: 'app-doublon',
    nom: 'App Doublon',
    description: 'Deux lignes sur un seul N2',
    lignesService: [
      { code: 'l1', nom: 'Ligne 1', moduleN2: 'n2-commun', transverses: [] },
      { code: 'l2', nom: 'Ligne 2', moduleN2: 'n2-commun', transverses: [] },
    ],
  });
  assert.equal(doublonN2.ok, false);

  const perf = evaluerImpactPerformanceTransverses(['ops-2iam', 'financement', 'ops-etats-outils']);
  assert.equal(perf.niveauGlobal, 'lourd');
  assert.ok(perf.alertes.length >= 2);
});

test('Pool JSON serveur & Manuel 2IAM Forge : unicité + 100 % des attributs présents dans le code réel', () => {
  const entree = lireManuel2iamFichier('forge');
  assert.ok(entree, 'forge.manuel-2iam.json doit être chargé depuis le disque/RAM');
  assert.equal(entree.validation.ok, true, `Erreurs 2IAM : ${entree.validation.erreurs.join('; ')}`);

  const navBtn = entree.parUiId.get('N3FRG41ANDNAV_NOUVELLE_APP');
  assert.equal(navBtn.kind, 'ui_navigation');
  assert.equal(navBtn.targetUiId, 'N3FRG11END');
  assert.equal(navBtn.backendActionId, undefined);

  const backBtn = entree.parUiId.get('N3FRG162ANDACT_CREER_APP');
  assert.equal(backBtn.kind, 'back_action');
  assert.equal(backBtn.targetUiId, 'N3FRG01END');
  assert.equal(backBtn.backendActionId, 'N2FAP41ANDBACK_CREER_APP');

  const pool = lirePoolIdsJson('registre-global');
  assert.ok(pool && pool.doc.totalIds >= 50, 'registre-global.ids-2iam.json doit contenir tous les IDs synchronisés');
  for (const item of pool.doc.items) {
    assert.equal(analyserId2iam(item.id2iam).ok, true, `ID invalide dans le pool : ${item.id2iam}`);
    const abs = join(ROOT, item.fichierCode);
    assert.ok(existsSync(abs), `Fichier code introuvable pour ${item.id2iam} : ${item.fichierCode}`);
    if (item.terminaison === 'AND' && item.attribut) {
      const src = readFileSync(abs, 'utf8');
      assert.ok(src.includes(item.attribut), `Attribut "${item.attribut}" absent de ${item.fichierCode} (${item.id2iam})`);
    }
  }
});

test('Forge Forecast V1 + Trigger Post-INSERT PG 17 (EP_FID_seq_n3 / EP_FID_seq_n2) + Synchro 0→1 + Benchmarks Perf DSI', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });
  const sandbox = mkdtempSync(join(tmpdir(), 'rjs-forge-e2e-'));
  const dirPool = join(sandbox, 'ids-pool');
  const dirManuel = join(sandbox, 'manuels');

  let seq = 0;
  const rk = () => `forge-e2e-${++seq}`;

  try {
    // 1. Preuve d'architecture : `forge` N3 ne dépend QUE de ses 5 Lignes de Service N2 (0 transverse direct)
    const desc = Object.fromEntries(expSocle.registry.describe().map((m) => [m.id, m]));
    assert.deepEqual(desc.forge.dependsOn, ['dev-fab-applications', 'dev-fab-lignes-n2', 'dev-fab-2iam-ids', 'dev-fab-maj-code-ids', 'dev-fab-chub']);

    // Test unitaire négatif VCI : détecte immédiatement tout doublon / retour à 0 de séquence dans un espace
    const badSeq = verifierSequencesParEspace([
      { id2iam: 'N2FAP01END', espaceNommage: 'N2', trigramme: 'FAP', sequenceNum: 0 },
      { id2iam: 'N2FLG01END', espaceNommage: 'N2', trigramme: 'FLG', sequenceNum: 0 },
    ]);
    assert.equal(badSeq.conforme, false);
    assert.equal(badSeq.anomalies[0].type, 'SEQUENCE_DOUBLON_ESPACE');

    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Architecte Forge V1', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;
    const call = (demande, entree = {}) => client.demande(demande, { entree, userId });

    // 2. Audit Living Mirror sur `forge` elle-même
    const audit = await call('CHUB.DEV.CONFORMITE.VERIFIER', {
      code: 'forge',
      _2iam: { triggerUiId: 'N3FRG71ANDACT_VERIFIER_CONFORMITE', actorType: 'ia' },
    });
    assert.equal(audit.status, 200);
    assert.equal(audit.body.conformeGlobal, true);
    assert.equal(audit.body._2iamResult.backendActionId, 'N2FLG172ANDBACK_VERIFIER_CONFORMITE');

    // 3. Preuve des 2 tables de séquences par espace UNIQUEMENT (`N2` et `N3`, ZÉRO retour à 0 entre trigrammes !)
    const fichierSandbox = 'demo-sandbox.mjs';
    const bdg0 = await call('CHUB.DEV.IDS.GENERER', {
      requestKey: rk(), espace: 'N2', trigramme: 'BDG', moduleId: 'budget', appCode: 'budget',
      couche: 'back', categorie: 'module', libelle: 'Module Budget', fichierCode: fichierSandbox,
    });
    assert.equal(bdg0.status, 200);
    assert.equal(bdg0.body.forgeParTriggerSql, true);
    assert.equal(bdg0.body.tableSequenceUtilisee, 'EP_FID_seq_n2');
    assert.equal(bdg0.body.item.id2iam, 'N2BDG01END');
    assert.equal(bdg0.body.item.synchroniseJson, false);
    assert.equal(bdg0.body.item.etatSyncBit, 0);

    // Autre trigramme (`PAT`) dans le MÊME espace `N2` → DOIT prendre la séquence 1 (`11`), JAMAIS repartir à 0 (`01`) !
    const pat1 = await call('CHUB.DEV.IDS.GENERER', {
      requestKey: rk(), espace: 'N2', trigramme: 'PAT', moduleId: 'patrimoine', appCode: 'budget',
      couche: 'back', categorie: 'service', attribut: 'BACK_CALC_PATRIMOINE', libelle: 'Calcul patrimoine',
      fichierCode: fichierSandbox,
    });
    assert.equal(pat1.status, 200);
    assert.equal(pat1.body.tableSequenceUtilisee, 'EP_FID_seq_n2');
    assert.equal(pat1.body.item.id2iam, 'N2PAT11ANDBACK_CALC_PATRIMOINE');
    assert.equal(pat1.body.item.sequenceNum, 1);

    // Espace `N3` démarre indépendamment à `01` dans `EP_FID_seq_n3`...
    const n3Bdg = await call('CHUB.DEV.IDS.GENERER', {
      requestKey: rk(), espace: 'N3', trigramme: 'BDG', moduleId: 'budget', appCode: 'budget',
      couche: 'front', categorie: 'ecran', libelle: 'Écran Budget', fichierCode: fichierSandbox,
    });
    assert.equal(n3Bdg.status, 200);
    assert.equal(n3Bdg.body.tableSequenceUtilisee, 'EP_FID_seq_n3');
    assert.equal(n3Bdg.body.item.id2iam, 'N3BDG01END');

    // ...et une autre app N3 (`patrimoine`, trigramme `PAT`) dans `N3` continue à `11` sans jamais repartir à 0 !
    const n3Pat = await call('CHUB.DEV.IDS.GENERER', {
      requestKey: rk(), espace: 'N3', trigramme: 'PAT', moduleId: 'patrimoine', appCode: 'patrimoine',
      couche: 'front', categorie: 'ecran', libelle: 'Écran Patrimoine', fichierCode: fichierSandbox,
    });
    assert.equal(n3Pat.status, 200);
    assert.equal(n3Pat.body.tableSequenceUtilisee, 'EP_FID_seq_n3');
    assert.equal(n3Pat.body.item.id2iam, 'N3PAT11END');

    // 4. Traitement d'extraction Base (0) → Pool JSON serveur (1)
    const avantSync = await call('CHUB.DEV.IDS.LISTER');
    assert.equal(avantSync.status, 200);
    assert.equal(avantSync.body.enAttenteSync, 4);
    assert.equal(avantSync.body.synchronises, 0);

    const sync = await call('CHUB.DEV.IDS.SYNCHRONISER_JSON', {
      _dossierPool: dirPool,
      _dossierManuel: dirManuel,
    });
    assert.equal(sync.status, 200);
    assert.equal(sync.body.nouveauxSynchronises, 4);
    assert.ok(existsSync(join(dirPool, 'registre-global.ids-2iam.json')));

    const apresSync = await call('CHUB.DEV.IDS.LISTER');
    assert.equal(apresSync.status, 200);
    assert.equal(apresSync.body.enAttenteSync, 0);
    assert.equal(apresSync.body.synchronises, 4);
    // Exactement 2 lignes de séquences (1 pour N2, 1 pour N3) et AUCUNE colonne `trigramme`
    assert.equal(apresSync.body.sequences.length, 2);
    assert.ok(apresSync.body.sequences.every((s) => s.trigramme === undefined));
    assert.ok(apresSync.body.sequences.some((s) => s.tableSequence === 'EP_FID_seq_n2' && s.espaceNommage === 'N2' && s.dernierCode === '11'));
    assert.ok(apresSync.body.sequences.some((s) => s.tableSequence === 'EP_FID_seq_n3' && s.espaceNommage === 'N3' && s.dernierCode === '11'));

    // 4 bis. Preuve Ligne #4 (`dev-fab-maj-code-ids`) + Module N2 Cohérence (`dev-val-coherence-ids`) sur sandbox !
    const fichierSandboxAbs = join(sandbox, fichierSandbox);
    writeFileSync(
      fichierSandboxAbs,
      `export const DEMO = { a: 'N2BDG01END', b: 'N2PAT01ANDBACK_CALC_PATRIMOINE', c: 'N3BDG01END', d: 'N3PAT11END', attribut: 'BACK_CALC_PATRIMOINE' };\n`,
      'utf8',
    );
    // Avant MAJ : VCI détecte immédiatement l'ID périmé `N2PAT01ANDBACK_CALC_PATRIMOINE` (orphelin + manquant)
    const cohAvant = await call('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', {
      _racineCode: sandbox,
      perimetre: [fichierSandbox],
      verifierPoolJson: false,
    });
    assert.equal(cohAvant.status, 200);
    assert.equal(cohAvant.body.conforme, false);
    assert.ok(cohAvant.body.orphelinsDansCode.some((o) => o.id2iam === 'N2PAT01ANDBACK_CALC_PATRIMOINE'));
    assert.ok(cohAvant.body.manquantsDansCode.some((m) => m.id2iam === 'N2PAT11ANDBACK_CALC_PATRIMOINE'));

    // Dry-Run prédit 1 remplacement sans écrire
    const dryMaj = await call('CHUB.DEV.MAJ_IDS.SIMULER', {
      _racineCode: sandbox,
      perimetre: [fichierSandbox],
    });
    assert.equal(dryMaj.status, 200);
    assert.equal(dryMaj.body.totalRemplacements, 1);

    // Application réelle : la Ligne #4 corrige le code depuis EP_FID_ids et VCI certifie 100 % conforme !
    const appMaj = await call('CHUB.DEV.MAJ_IDS.APPLIQUER', {
      _racineCode: sandbox,
      perimetre: [fichierSandbox],
      verifierPoolJson: false,
    });
    assert.equal(appMaj.status, 200);
    assert.equal(appMaj.body.totalRemplacements, 1);
    assert.equal(appMaj.body.coherence.conforme, true);
    assert.ok(readFileSync(fichierSandboxAbs, 'utf8').includes('N2PAT11ANDBACK_CALC_PATRIMOINE'));

    // Changement de statut repasse synchroniseJson à false (0) jusqu'à la prochaine synchro JSON
    const chg = await call('CHUB.DEV.IDS.STATUT', { id: pat1.body.item.id, statutId: 'deprecie' });
    assert.equal(chg.status, 200);
    assert.equal(chg.body.item.synchroniseJson, false);
    assert.equal(chg.body.item.etatSyncBit, 0);

    // 4 ter. Audit LIVE complet du dépôt réel via un 2e profil (94 IDs base ↔ 94 IDs code ↔ Pool JSON, 0 orphelin)
    const u2Res = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Audit Réel VCI', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    const user2Id = u2Res.body.user?.id ?? u2Res.body.userId ?? u2Res.body.id;
    const call2 = (demande, entree = {}) => client.demande(demande, { entree, userId: user2Id });
    const catReel = await call2('CHUB.DEV.IDS.CATALOGUER_FORGE', { requestKey: rk() });
    assert.equal(catReel.status, 200);
    assert.equal(catReel.body.totalCatalogue, 94);
    const cohReelle = await call2('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', { verifierPoolJson: true });
    assert.equal(cohReelle.status, 200);
    assert.equal(cohReelle.body.conforme, true, `Anomalies VCI dépôt réel : ${JSON.stringify(cohReelle.body.anomalies)}`);
    assert.equal(cohReelle.body.totalBase, 94);
    assert.equal(cohReelle.body.totalCode, 94);
    assert.equal(cohReelle.body.orphelinsDansCode.length, 0);
    assert.equal(cohReelle.body.sequenceParEspaceUniquement, true);

    // 4 quater. Ligne #5 (`dev-fab-chub` · Console Paramètres CHUB & Multi-Instances) : Lire + Dry-Run + Collision + Appliquer
    const chubLire = await call('CHUB.DEV.CHUB.PARAMETRES.LIRE');
    assert.equal(chubLire.status, 200);
    assert.equal(chubLire.body.id2iamService, 'N2FCH392ANDBACK_LIRE_PARAMS_CHUB');
    assert.ok(chubLire.body.parametres.length >= 20, 'Au moins 20 paramètres CHUB inventoriés');
    for (const row of chubLire.body.parametres) {
      assert.ok(row.amont && row.aval && row.nom && row.valeur !== undefined, `4 colonnes obligatoires sur ${row.nom}`);
    }
    const secretRow = chubLire.body.parametres.find((p) => p.nom === 'SOCLE_AUTH_SECRET');
    assert.ok(secretRow && secretRow.masqueSecret === true && secretRow.valeur.includes('***'), 'Secret CHUB strictement masqué');
    assert.ok(chubLire.body.parametres.some((p) => p.origine === 'bdd'), 'Paramètres REG_parameters routés en aval inclus');

    // Dry-Run valide : multi-instances + 1 cellule 10 000 utilisateurs
    const chubSimOk = await call('CHUB.DEV.CHUB.PARAMETRES.SIMULER', {
      mode: 'bi-jambe',
      multiInstancesActif: true,
      jambe1NbInstances: 2,
      jambe2NbInstances: 2,
      modeLivraison: 'nue',
      enteteCible: 'x-rjs-jambe',
      ordonnanceurMcoActif: true,
      cellules: [{ cellId: 'lot-10k', capaciteCible: 10000, strategie: 'chaude', port: 3550, pgUrlEnv: 'SOCLE_PG_URL_LOT1' }],
      _2iam: { triggerUiId: 'N3FRG452ANDACT_CHUB_SIMULER', targetUiId: 'N3FRG392END', actorType: 'ia' },
    });
    assert.equal(chubSimOk.status, 200);
    assert.equal(chubSimOk.body.ok, true);
    assert.equal(chubSimOk.body.dryRun, true);
    assert.equal(chubSimOk.body.nbInstancesTotal, 5);
    assert.ok(chubSimOk.body.modifications.length >= 3);
    for (const reglage of ['jambe2NbInstances', 'cellules']) {
      assert.ok(chubSimOk.body.avertissements.some((a) => a.startsWith(`${reglage} est sans effet`)), `${reglage} : signalé sans effet`);
    }
    assert.equal(chubSimOk.body._2iamResult.backendActionId, 'N2FCH402ANDBACK_SIMULER_PARAMS_CHUB');

    // Dry-Run refusé : conflit de port TCP entre une cellule et Jambe 2 (port 3420)
    const chubSimKo = await call('CHUB.DEV.CHUB.PARAMETRES.SIMULER', {
      mode: 'bi-jambe',
      multiInstancesActif: true,
      jambe1NbInstances: 1,
      jambe2NbInstances: 1,
      cellules: [{ cellId: 'lot-conflit', capaciteCible: 1000, strategie: 'tiede', port: 3420, pgUrlEnv: 'SOCLE_PG_URL_BAD' }],
    });
    assert.equal(chubSimKo.status, 200);
    assert.equal(chubSimKo.body.ok, false);
    assert.ok(chubSimKo.body.erreurs.some((e) => e.includes('3420')), 'Collision de port 3420 détectée');
    assert.equal(chubSimKo.body._2iamResult.status, 'refused');

    // Application atomique en sandbox + vérification fichier écrit & trace PG 17
    const topoSandbox = join(sandbox, 'plateforme-topologie.json');
    const chubApply = await call('CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', {
      mode: 'bi-jambe',
      multiInstancesActif: true,
      jambe1NbInstances: 2,
      jambe2NbInstances: 1,
      modeLivraison: 'nue',
      enteteCible: 'x-rjs-jambe',
      ordonnanceurMcoActif: true,
      cellules: [{ cellId: 'lot-10k', capaciteCible: 10000, strategie: 'chaude', port: 3550, pgUrlEnv: 'SOCLE_PG_URL_LOT1' }],
      _fichierTopologie: topoSandbox,
      _2iam: { triggerUiId: 'N3FRG462ANDACT_CHUB_APPLIQUER', targetUiId: 'N3FRG392END', actorType: 'ia' },
    });
    assert.equal(chubApply.status, 200);
    assert.equal(chubApply.body.ok, true);
    assert.equal(chubApply.body.dryRun, false);
    assert.equal(chubApply.body._2iamResult.backendActionId, 'N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB');
    const relue = chargerTopologie({ chemin: topoSandbox });
    assert.equal(relue.jambe1.modeLivraison, 'nue');
    assert.equal(relue.multiInstances.jambe1NbInstances, 2);
    assert.equal(relue.multiInstances.cellules.length, 1);
    assert.equal(relue.multiInstances.cellules[0].capaciteCible, 10000);
    const logsChub = await call('CHUB.2IAM.LOGS.LIRE', { backendActionId: 'N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB' });
    assert.equal(logsChub.status, 200);
    assert.ok(logsChub.body.items.some((l) => l.runId === chubApply.body._2iamResult.runId));

    // 5. Création complète N3 + 2 Lignes N2 + Double lecture Front taggué & Log Back PG 17
    const creation = await call('CHUB.DEV.APPS.CREER', {
      requestKey: rk(),
      code: 'suivi-contrats',
      nom: 'Suivi Contrats DSI',
      description: 'Gestion des contrats fournisseurs et SLA sur la Jambe 2.',
      jambe: 'jambe2',
      genererCode: true,
      _repertoireCible: sandbox,
      _2iam: { triggerUiId: 'N3FRG162ANDACT_CREER_APP', targetUiId: 'N3FRG01END', actorType: 'ia' },
      lignesService: [
        { code: 'contrats', nom: 'Contrats', description: 'Cycle de vie', moduleN2: 'suivi-contrats-contrats', transverses: ['ops-2iam'] },
        { code: 'sla', nom: 'Indicateurs SLA', description: 'Engagements SLA', moduleN2: 'suivi-contrats-sla', transverses: ['ops-savoir', 'ops-2iam'] },
      ],
    });
    assert.equal(creation.status, 200);
    assert.equal(creation.body._2iamResult.triggerUiId, 'N3FRG162ANDACT_CREER_APP');
    assert.equal(creation.body._2iamResult.backendActionId, 'N2FAP41ANDBACK_CREER_APP');

    const manuelGen = JSON.parse(readFileSync(join(sandbox, 'api/data/2iam/suivi-contrats.manuel-2iam.json'), 'utf8'));
    assert.equal(validerManuel2iam(manuelGen).ok, true);

    const logsBack = await call('CHUB.2IAM.LOGS.LIRE', { backendActionId: 'N2FAP41ANDBACK_CREER_APP' });
    assert.equal(logsBack.status, 200);
    assert.equal(logsBack.body.source, 'postgresql-sql');
    assert.ok(logsBack.body.items.some((l) => l.runId === creation.body._2iamResult.runId));

    // 6. BENCHMARKS PERFORMANCE DSI BLOQUANTS (RAM + CHUB HTTP + PG 17)
    await call('CHUB.2IAM.IDS.POOL.LIRE', { cle: 'registre-global' });
    const latPoolRam = [];
    for (let i = 0; i < 100; i += 1) {
      const t0 = performance.now();
      lirePoolIdsJson('registre-global');
      latPoolRam.push(performance.now() - t0);
    }
    const p95PoolRam = percentile95(latPoolRam);

    const latPoolHttp = [];
    for (let i = 0; i < 30; i += 1) {
      const t0 = performance.now();
      const r = await call('CHUB.2IAM.IDS.POOL.LIRE', { cle: 'registre-global' });
      latPoolHttp.push(performance.now() - t0);
      assert.equal(r.status, 200);
      assert.equal(r.body.source, 'fichier-json-ram');
    }
    const p95PoolHttp = percentile95(latPoolHttp);

    console.log(`✓ Benchmarks Perf 2IAM Pool IDs (P95) : Pool RAM pur=${p95PoolRam.toFixed(3)}ms | Pool CHUB HTTP=${p95PoolHttp.toFixed(2)}ms`);
    assert.ok(p95PoolRam < 1.0, `RÉGRESSION PERF : Pool RAM P95=${p95PoolRam.toFixed(3)}ms`);
    const seuilHttpP95 = process.env.CI ? 60.0 : 25.0;
    assert.ok(p95PoolHttp < seuilHttpP95, `RÉGRESSION PERF : Pool CHUB HTTP P95=${p95PoolHttp.toFixed(2)}ms (seuil ${seuilHttpP95}ms)`);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
