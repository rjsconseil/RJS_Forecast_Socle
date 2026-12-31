// Tests unitaires purs (0 PostgreSQL) couvrant l'ensemble des branches nominales et défensives de :
//   - shared/exploitation/topologie-plateforme.mjs
//   - shared/produit/forge-contrats.mjs
//   - shared/produit/contrat-echange-outils.mjs
//   - shared/moteurs-autonomes/contrat-pivot.mjs
//   - 2m_moteur/api/2m_cartographie/2m_architecture3d.mjs
//   - 2m_moteur/api/2m_cartographie/2m_ecrans_annotes.mjs
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  TOPOLOGIE_DEFAUT,
  chargerTopologie,
  resoudreJambeRequete,
  topologiePublique,
  validerTopologie,
} from '../../shared/exploitation/topologie-plateforme.mjs';
import {
  PERFS_TRANSVERSES_N2,
  construireResultat2iam,
  evaluerImpactPerformanceTransverses,
  validerManuel2iam,
  validerSpecApplicationForge,
} from '../../shared/produit/forge-contrats.mjs';
import {
  SCENARIOS_SIMULATION_OUTILS,
  genererSimulationSuiteOutils,
  validerMetriquesFamille,
} from '../../shared/produit/contrat-echange-outils.mjs';
import {
  MoteurAutonomeError,
  construireEnveloppeChubMoteur,
  traduireErreurHttpMoteur,
  validerDescripteurMoteurAutonome,
} from '../../shared/moteurs-autonomes/contrat-pivot.mjs';
import {
  _2m_buildCorpus3dJson,
  _2m_buildSitemapJson,
  _2m_findShortestPath,
  _2m_writeJsonFile,
} from '../../2m_moteur/api/2m_cartographie/2m_architecture3d.mjs';
import {
  _2m_buildScreenDescriptor,
  _2m_renderAnnotatedScreenMd,
  _2m_renderAnnotatedScreenSvg,
  _2m_writeScreenArtifact,
} from '../../2m_moteur/api/2m_cartographie/2m_ecrans_annotes.mjs';
import { _2M_SENTINEL_ID } from '../../2m_moteur/shared/2m_codec.mjs';
import {
  _2m_buildLockfile,
  _2m_parseLockfile,
  _2m_projectionFromLockfile,
  _2m_writeLockfile,
} from '../../2m_moteur/api/2m_reconciliation/2m_lockfile.mjs';
import {
  _2m_hydrateWorkspace,
  _2m_replicateFromShadow,
  _2m_verifyRoundTrip,
} from '../../2m_moteur/api/2m_reconciliation/2m_shadow_workspace.mjs';
import {
  construireCarteOutilDepuisFiche,
  normaliserArticleKb,
  normaliserEvenementMco,
  normaliserEvenementTicket,
  validerCarteOutil,
  validerExportKb,
} from '../../shared/produit/protocole-outils.mjs';
import {
  baliseDeduplicationOps,
  natureCanoniqueOps,
  validerEnveloppeOpsEvent,
} from '../../shared/produit/protocole-ops-event.mjs';
import {
  collecterMetriquesMco,
  formaterMetriquesMcoPrometheus,
} from '../../scripts/exploitation/mco-metrics.mjs';
import { executerMatriceInstallation } from '../../scripts/exploitation/install-matrix.mjs';
import {
  demarrerServiceMoteurAutonome,
  lireContextePivotHttp,
} from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';

describe('topologie-plateforme.mjs : validation, chargement, vue publique et routage complet', () => {
  it('valide les modes, jambes, financement, multi-instances, cellules et moteurs autonomes (nominaux et erreurs)', () => {
    // Cas par défaut / null
    const def = validerTopologie(null);
    assert.equal(def.ok, true);
    assert.equal(def.topologie.mode, 'bi-jambe');

    // Mode jambe2-seule et jambe1-seule + financement non détaché + jambeParDefaut jambe2
    const j2Seule = validerTopologie({
      mode: 'jambe2-seule',
      financement: { schema: 'Financement', jambe2Detachee: false, prefixeJambe2: 'alt::' },
      jambe2: { host: '127.0.0.1', port: 3420, url: '127.0.0.1:3420' },
      routageChub: { prefixesDemandesJambe2: null, prefixesRoutesJambe2: null, jambeParDefaut: 'jambe2' },
    });
    assert.equal(j2Seule.ok, true);
    assert.equal(j2Seule.topologie.jambe1.actif, false);
    assert.equal(j2Seule.topologie.sso.sourceIdentite, 'jambe2');
    assert.equal(j2Seule.topologie.financement.prefixeJambe2, 'alt::');

    const j1Seule = validerTopologie({
      mode: 'jambe1-seule',
      jambe1: { modeLivraison: 'nue', url: 'http://127.0.0.1:3415', port: 3415 },
      routageChub: { jambeParDefaut: 'jambe2' },
    });
    assert.equal(j1Seule.ok, true);
    assert.equal(j1Seule.topologie.jambe2.actif, false);
    assert.equal(j1Seule.topologie.routageChub.jambeParDefaut, 'jambe1');

    // Bi-jambe avec jambeParDefaut='jambe2', multi-instances, cellules et moteur autonome personnalisé
    const complet = validerTopologie({
      mode: 'federe',
      facade: { host: '127.0.0.1', portSite: 4300, portDevDispatcheur: 3400 },
      jambe1: { actif: true, port: 3410 },
      jambe2: { actif: true, port: 3420, ordonnanceurMcoActif: false },
      routageChub: { enteteCible: 'X-Custom-Jambe', jambeParDefaut: 'jambe2' },
      multiInstances: {
        actif: true,
        jambe1NbInstances: 2,
        jambe2NbInstances: 2,
        cellules: [
          { cellId: 'cell_alpha', capaciteCible: 10000, strategie: 'chaude', port: 3500, pgUrlEnv: 'PG_CELL_ALPHA' },
        ],
      },
      moteursAutonomes: {
        '2iam': { actif: true, port: 3430, demandes: ['CHUB.2IAM.PROJECTION.LIRE'], prefixesDemandes: ['CHUB.2IAM.'], prefixesRoutes: ['/api/moteurs/2iam'] },
        custom_ai: { actif: true, nom: 'Custom AI', port: 3455, schema: 'CustomAI', demandes: null, prefixesDemandes: null, prefixesRoutes: null },
      },
    });
    assert.equal(complet.ok, true, complet.erreurs.join(' | '));
    assert.equal(complet.topologie.routageChub.jambeParDefaut, 'jambe2');
    assert.equal(complet.topologie.moteursAutonomes.custom_ai.port, 3455);

    const pub = topologiePublique(complet.topologie);
    assert.equal(pub.biChubActif, true);
    assert.equal(pub.multiInstances.nbCellules, 1);
    assert.equal(pub.moteursAutonomes.custom_ai.actif, true);

    // Accumule toutes les branches d'erreur de validation
    const invalide = validerTopologie({
      mode: 'inconnu',
      facade: { portSite: 0, portDevDispatcheur: 99999 },
      jambe1: { actif: false, port: 3420, modeLivraison: 'invalide' },
      jambe2: { actif: false, port: 3420 },
      financement: { schema: 'Autre' },
      multiInstances: {
        actif: false,
        jambe1NbInstances: 0,
        jambe2NbInstances: 99,
        cellules: [
          null,
          { cellId: 'BAD ID', capaciteCible: 123, strategie: 'froide', port: 0, pgUrlEnv: 'bad' },
          { cellId: 'dup_cell', capaciteCible: 1000, strategie: 'tiede', port: 3400, pgUrlEnv: 'PG_DUP_1' },
          { cellId: 'dup_cell', capaciteCible: 1000, strategie: 'reveil_demande', port: 3400, pgUrlEnv: 'PG_DUP_2' },
        ],
      },
      moteursAutonomes: {
        'BAD!': { actif: true, port: 3430 },
        '2iam': { actif: true, port: 70000 },
      },
    });
    assert.equal(invalide.ok, false);
    assert.ok(invalide.erreurs.some((e) => e.includes('mode invalide')));
    assert.ok(invalide.erreurs.some((e) => e.includes('modeLivraison invalide')));
    assert.ok(invalide.erreurs.some((e) => e.includes('Au moins une jambe')));
    assert.ok(invalide.erreurs.some((e) => e.includes('financement.schema')));
    assert.ok(invalide.erreurs.some((e) => e.includes('en doublon')));
    assert.ok(invalide.erreurs.some((e) => e.includes('multiInstances.actif')));
    assert.ok(invalide.erreurs.some((e) => e.includes('moteursAutonomes.BAD!')));
    assert.ok(invalide.erreurs.some((e) => e.includes('moteursAutonomes.2iam.port')));

    // Conflit d'origine J1 === J2 + conflit port moteur autonome + multiInstances actif=false avec >1 instance
    const conflit = validerTopologie({
      jambe1: { actif: true, port: 3410, url: 'http://127.0.0.1:3410' },
      jambe2: { actif: true, port: 3410, url: 'http://127.0.0.1:3410' },
      multiInstances: { actif: false, jambe1NbInstances: 2, jambe2NbInstances: 1 },
      moteursAutonomes: { '2iam': { actif: true, port: 4300 } },
    });
    assert.equal(conflit.ok, false);
    assert.ok(conflit.erreurs.some((e) => e.includes('Conflit de port/origine')));
    assert.ok(conflit.erreurs.some((e) => e.includes('Conflit de port TCP 4300')));
    assert.ok(conflit.erreurs.some((e) => e.includes('plus d’une instance')));
  });

  it('charge une topologie avec surcharges ENV et gère les fichiers manquants ou invalides', () => {
    const dir = mkdtempSync(join(tmpdir(), 'rjs-topo-cov-'));
    try {
      const fOk = join(dir, 'topo.json');
      writeFileSync(fOk, JSON.stringify({ mode: 'bi-jambe', jambe1: { host: '127.0.0.1', port: 3410 } }), 'utf8');
      const loaded = chargerTopologie({
        chemin: fOk,
        env: {
          SOCLE_TOPOLOGIE_MODE: 'bi-jambe',
          SOCLE_SITE_PORT: '4399',
          SOCLE_DEV_DISPATCHEUR_PORT: '3499',
          J1_API_PORT: '3419',
          SOCLE_JAMBE1_LIVRAISON: 'nue',
          J2_API_PORT: '3429',
          M2IAM_API_PORT: '3439',
          SOCLE_MOTEUR_2IAM_ACTIF: '1',
        },
      });
      assert.equal(loaded.facade.portSite, 4399);
      assert.equal(loaded.facade.portDevDispatcheur, 3499);
      assert.equal(loaded.jambe1.port, 3419);
      assert.equal(loaded.jambe1.modeLivraison, 'nue');
      assert.equal(loaded.jambe2.port, 3429);
      assert.equal(loaded.moteursAutonomes['2iam'].actif, true);
      assert.equal(loaded.moteursAutonomes['2iam'].port, 3439);

      // Fichier absent : fallback vers exemple
      const fb = chargerTopologie({ chemin: join(dir, 'absent.json'), env: { SOCLE_MOTEUR_2IAM_ACTIF: 'false' } });
      assert.equal(fb.moteursAutonomes['2iam'].actif, false);

      // Fichier invalide : lève une erreur explicite
      const fBad = join(dir, 'bad.json');
      writeFileSync(fBad, JSON.stringify({ mode: 'totalement-invalide' }), 'utf8');
      assert.throws(() => chargerTopologie({ chemin: fBad, env: {} }), /Topologie invalide/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('résout toutes les priorités de routage Bi-CHUB & Moteurs Autonomes (actifs et inactifs)', () => {
    const topo = validerTopologie({
      mode: 'bi-jambe',
      moteursAutonomes: {
        '2iam': { actif: true, port: 3430 },
        financement: { actif: false, port: 3440 },
      },
    }).topologie;

    // 0. Préfixe /api/m/<id> et en-tête x-rjs-moteur (actif & inactif)
    assert.deepEqual(resoudreJambeRequete({ url: '/api/m/2iam/health?v=1', topologie: topo }), {
      cibleType: 'moteur', moteur: '2iam', jambe: 'moteur:2iam', path: '/api/health?v=1', raison: 'prefixe-url-moteur:2iam',
    });
    assert.equal(resoudreJambeRequete({ url: '/api/m/2iam', topologie: topo }).path, '/api');
    assert.equal(resoudreJambeRequete({ url: '/api/m/financement/test', topologie: topo }).inactive, true);
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', headers: { 'X-RJS-Moteur': '2iam' }, topologie: topo }).moteur, '2iam');

    // 1. Préfixes /api/j1 et /api/j2 (avec et sans sous-chemin / query string)
    assert.equal(resoudreJambeRequete({ url: '/api/j1?a=1', topologie: topo }).path, '/api?a=1');
    assert.equal(resoudreJambeRequete({ url: '/api/j1/health', topologie: topo }).jambe, 'jambe1');
    assert.equal(resoudreJambeRequete({ url: '/api/j2', topologie: topo }).path, '/api');
    assert.equal(resoudreJambeRequete({ url: '/api/j2/ops/test', topologie: topo }).jambe, 'jambe2');

    // 2. En-tête x-rjs-jambe (j1 / j2)
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', headers: { 'x-rjs-jambe': 'j1' }, topologie: topo }).jambe, 'jambe1');
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', headers: { 'x-rjs-jambe': 'j2' }, topologie: topo }).jambe, 'jambe2');

    // 3. Demandes CHUB : moteur actif, préfixe J2, défaut J1, fallback J2 quand J1 inactive
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.2IAM.PROJECTION.LIRE', topologie: topo }).moteur, '2iam');
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.OPS.TICKETS.LISTER', topologie: topo }).jambe, 'jambe2');
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.MPV.SYNTHESE.LIRE', topologie: topo }).jambe, 'jambe1');

    const topoJ2Only = validerTopologie({ mode: 'jambe2-seule' }).topologie;
    assert.equal(resoudreJambeRequete({ url: '/api/j1/health', topologie: topoJ2Only }).inactive, true);
    assert.equal(resoudreJambeRequete({ url: '/api/chub/demande', demande: 'CHUB.SESSION.ETAT.LIRE', topologie: topoJ2Only }).jambe, 'jambe2');

    // 4. Routes directes moteur & J2
    assert.equal(resoudreJambeRequete({ url: '/api/moteurs/2iam/ping', topologie: topo }).moteur, '2iam');
    assert.equal(resoudreJambeRequete({ url: '/api/programme/cockpit', topologie: topo }).jambe, 'jambe2');

    // 5. Défaut
    assert.equal(resoudreJambeRequete({ url: '/api/health', topologie: topo }).raison, 'defaut');
    assert.equal(resoudreJambeRequete({ topologie: TOPOLOGIE_DEFAUT }).jambe, 'jambe1');
  });
});

describe('forge-contrats.mjs : impact perf, spec N3/N2, validation Manuel 2IAM et enveloppe résultat', () => {
  it('évalue tous les paliers de performance transverses (léger, modéré, lourd, inconnu, >3)', () => {
    assert.equal(evaluerImpactPerformanceTransverses(null).niveauGlobal, 'leger');
    const mod = evaluerImpactPerformanceTransverses(['ops-savoir', 'custom-inconnu']);
    assert.equal(mod.niveauGlobal, 'modere');
    assert.equal(mod.nombreTransverses, 2);

    const lourd = evaluerImpactPerformanceTransverses(['ops-2iam', 'ops-savoir', 'ops-etats-outils', 'financement']);
    assert.equal(lourd.niveauGlobal, 'lourd');
    assert.ok(lourd.alertes.some((a) => a.includes('Nombre élevé de transverses')));
    assert.ok(lourd.alertes.some((a) => a.includes('Transverse coûteux')));
    assert.ok(PERFS_TRANSVERSES_N2['ops-2iam']);
  });

  it('couvre toutes les règles et violations de validerSpecApplicationForge', () => {
    const bad = validerSpecApplicationForge({
      code: 'BAD_CODE',
      nom: 'A',
      description: 'abc',
      jambe: 'jambe3',
      transversesDirectsN3: ['ops-savoir'],
      lignesService: [],
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.erreurs.length >= 6);

    const badLignes = validerSpecApplicationForge({
      code: 'mon-app',
      nom: 'Mon App',
      description: 'Description complète de mon app',
      jambe: 'jambe2',
      lignesService: [
        { code: 'BAD!', nom: 'X', moduleN2: 'BAD_MOD', transverses: ['inconnu'] },
        { code: 'ligne-a', nom: 'Ligne A', moduleN2: 'mon-app', transverses: ['ops-etats-outils'] },
        { code: 'ligne-a', nom: 'Ligne A Bis', moduleN2: 'mod-shared', transverses: [] },
        { code: 'ligne-b', nom: 'Ligne B', moduleN2: 'mod-shared', transverses: ['financement'] },
      ],
    }, { transversesAutorises: new Set(['ops-etats-outils', 'financement']) });
    assert.equal(badLignes.ok, false);
    assert.ok(badLignes.erreurs.some((e) => e.includes('dupliquée')));
    assert.ok(badLignes.erreurs.some((e) => e.includes('Loi 1:1 violée')));
    assert.ok(badLignes.erreurs.some((e) => e.includes('même identifiant que l’application N3')));
    assert.ok(badLignes.erreurs.some((e) => e.includes('n\'est pas reconnu')));
    assert.ok(badLignes.avertissements.length >= 2);

    const okSpec = validerSpecApplicationForge({
      code: 'suivi-ops',
      nom: 'Suivi Ops',
      description: 'Application de suivi opérationnel',
      jambe: 'jambe1',
      lignesService: [{ code: 'cockpit', nom: 'Cockpit', description: 'Vue', transverses: ['navigation'] }],
    });
    assert.equal(okSpec.ok, true);
    assert.equal(okSpec.specNormalisee.groupe, 'grp_metier');
  });

  it('couvre toutes les branches de validerManuel2iam et construireResultat2iam', () => {
    assert.equal(validerManuel2iam(null).ok, false);

    // Manuel legacy sans trigramme + ui_field valide
    const legacy = validerManuel2iam({
      appCode: 'demo',
      ecrans: [{ uiId: 'demo.ecran1', route: '/demo' }],
      elements: [
        { uiId: 'demo.champ1', targetUiId: 'demo.ecran1', kind: 'ui_field' },
        { uiId: 'demo.nav1', targetUiId: 'demo.ecran1', kind: 'ui_navigation', route: '/demo/2' },
        { uiId: 'demo.act1', targetUiId: 'demo.ecran1', kind: 'back_action', backendActionId: 'CHUB.X.Y', chubDemande: 'CHUB.X.Y' },
      ],
      parcours: [{ id: 'p1', etapes: [{ ordre: 1, uiId: 'demo.act1' }] }],
    });
    assert.equal(legacy.ok, true);

    // Manuel canonique truffé d'erreurs ciblées
    const bad = validerManuel2iam({
      namespace: '',
      trigramme: 'FRG',
      ecrans: [
        {},
        { uiId: 'N3BPM11END' }, // mauvais trigramme + sans route
        { uiId: 'N3FRG11ANDBAD', attribut: 'AUTRE', route: '/ok' }, // suffixe AND != attribut
        { uiId: 'N3FRG11ANDBAD', attribut: 'BAD', route: '/dup' }, // dupliqué
        { uiId: 'PAS_UN_ID', route: '/bad' }, // invalide
      ],
      elements: [
        {},
        { uiId: 'N3FRG21ANDBTN', attribut: 'BTN', targetUiId: 'INCONNU', kind: 'ui_navigation', backendActionId: 'INTERDIT' },
        { uiId: 'N3FRG21ANDBTN', attribut: 'BTN', targetUiId: 'N3FRG11ANDBAD', kind: 'back_action' },
        { uiId: 'N3FRG31ANDFLD', attribut: 'FLD', targetUiId: 'N3FRG11ANDBAD', kind: 'autre_kind' },
      ],
      parcours: [{ id: 'p-bad', etapes: [{ ordre: 1, uiId: 'N3FRG999END' }] }],
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.erreurs.some((e) => e.includes('namespace')));
    assert.ok(bad.erreurs.some((e) => e.includes('trigramme')));
    assert.ok(bad.erreurs.some((e) => e.includes('suffixe AND')));
    assert.ok(bad.erreurs.some((e) => e.includes('sans route')));
    assert.ok(bad.erreurs.some((e) => e.includes('dupliqué')));
    assert.ok(bad.erreurs.some((e) => e.includes('targetUiId')));
    assert.ok(bad.erreurs.some((e) => e.includes('backendActionId')));
    assert.ok(bad.erreurs.some((e) => e.includes('kind inconnu')));
    assert.ok(bad.erreurs.some((e) => e.includes('uiId inexistant')));

    const r1 = construireResultat2iam({
      triggerUiId: 'N3FRG11END',
      triggerSeq: 1,
      targetUiId: 'N3FRG21END',
      targetSeq: 2,
      backendActionId: 'CHUB.PRG.TEST::run',
      backendSeq: 3,
      runId: 'run-1',
    });
    assert.equal(r1.triggerSeq, 1);
    assert.equal(r1.targetSeq, 2);
    assert.equal(r1.backendSeq, 3);
    assert.equal(r1.chubDemande, 'CHUB.PRG.TEST');

    const r2 = construireResultat2iam({ backendActionId: null, runId: 'run-2' });
    assert.equal(r2.chubDemande, null);
    assert.equal('triggerSeq' in r2, false);
  });
});

describe('contrat-echange-outils.mjs : validation complète par type et 3 scénarios de simulation', () => {
  it('valide les métriques famille sur tous les cas nominaux, stricts et invalides', () => {
    assert.equal(validerMetriquesFamille('inconnue', {}).valid, false);
    assert.equal(validerMetriquesFamille('mco', null, { strict: false }).valid, true);
    assert.equal(validerMetriquesFamille('mco', null, { strict: true }).valid, false);
    assert.equal(validerMetriquesFamille('mco', [1, 2]).valid, false);

    const errMix = validerMetriquesFamille('supervision', {
      metricsCollectedCount: 1.5, // non entier
      metricsExpectedCount: -2, // < min
      pgCacheHitRatioPct: 'NaN', // non fini
      pgDeadTuplesRatioPct: -1, // < min
      capacityHeadroomPct: 150, // > max
      activeCapacityTier: 'T99', // enum invalide
      cleCustom: 'ok', // extension avertie
      probesActiveCount: '', // ignoré vide
    }, { strict: true });
    assert.equal(errMix.valid, false);
    assert.equal(errMix.warnings.length, 1);
    assert.ok(errMix.errors.some((e) => e.includes('entier')));
    assert.ok(errMix.errors.some((e) => e.includes('>= 0')));
    assert.ok(errMix.errors.some((e) => e.includes('nombre fini')));
    assert.ok(errMix.errors.some((e) => e.includes('<= 100')));
    assert.ok(errMix.errors.some((e) => e.includes('Valeurs autorisées')));
    assert.ok(errMix.errors.some((e) => e.includes('Champs requis L3 manquants')));

    const errBool = validerMetriquesFamille('maintenance', {
      pgSchemasIntegrityOk: 'oui',
      lastDeploymentAt: '  2026-12-30T10:00:00Z  ',
      deploymentSuccessRatePct: 99.956,
      instancesManagedCount: 3,
    });
    assert.equal(errBool.valid, false);
    assert.ok(errBool.errors.some((e) => e.includes('booléen')));
    assert.equal(errBool.normalized.lastDeploymentAt, '2026-12-30T10:00:00Z');
    assert.equal(errBool.normalized.deploymentSuccessRatePct, 99.96);

    const okEnum = validerMetriquesFamille('supervision', {
      activeCapacityTier: 'T2',
      metricsCollectedCount: 29,
      metricsExpectedCount: 29,
      probesActiveCount: 5,
      probesPassingCount: 5,
      alertsFiringCount: 0,
      alertsCriticalCount: 0,
      sloBreachedCount: 0,
      capacityHeadroomPct: 60,
    }, { strict: true });
    assert.equal(okEnum.valid, true);
    assert.equal(okEnum.normalized.activeCapacityTier, 'T2');
  });

  it('génère les 3 scénarios de simulation (nominal_complet, montee_v2_en_cours, tension_exploitation)', () => {
    for (const scenario of SCENARIOS_SIMULATION_OUTILS) {
      const sim = genererSimulationSuiteOutils({ scenario, programId: 'prg_test' });
      assert.equal(sim.scenario, scenario);
      assert.equal(sim.outils.length, 11);
      for (const outil of sim.outils) {
        const v = validerMetriquesFamille(outil.familyCode, outil.familyMetrics, { strict: true });
        assert.equal(v.valid, true, `${scenario}/${outil.toolCode}: ${v.errors.join(', ')}`);
      }
    }
    const defSim = genererSimulationSuiteOutils();
    assert.equal(defSim.scenario, 'montee_v2_en_cours');
  });
});

describe('contrat-pivot.mjs : erreurs HTTP, validation descripteur et enveloppe CHUB moteur', () => {
  it('traduit tous les codes d’erreur et valide les descripteurs de moteur autonome', () => {
    const customErr = new MoteurAutonomeError('CUSTOM', 'msg', { status: 418, details: { x: 1 } });
    assert.equal(traduireErreurHttpMoteur(customErr).status, 418);
    assert.deepEqual(traduireErreurHttpMoteur(customErr).details, { x: 1 });
    assert.equal(traduireErreurHttpMoteur(new MoteurAutonomeError('', 'm', { status: 0 })).code, 'INTERNAL_ERROR');

    for (const [code, expected] of [
      ['AUTH_REQUIRED', 401],
      ['FORBIDDEN', 403],
      ['NOT_FOUND', 404],
      ['CONFLICT', 409],
      ['STALE_VERSION', 409],
      ['UNIQUENESS_VIOLATION', 409],
      ['FORBIDDEN_BY_RULE', 422],
      ['PRECONDITION_FAILED', 422],
      ['VALIDATION', 400],
      ['VALIDATION_ERROR', 400],
      ['BAD_REQUEST', 400],
      ['SERVICE_UNAVAILABLE', 503],
      ['AUTRE', 500],
    ]) {
      const e = Object.assign(new Error('boom'), { code, details: { code } });
      assert.equal(traduireErreurHttpMoteur(e).status, expected);
    }
    assert.equal(traduireErreurHttpMoteur('chaine brute').status, 500);

    assert.equal(validerDescripteurMoteurAutonome(null).ok, false);
    const badDesc = validerDescripteurMoteurAutonome({
      id: 'BAD!',
      moteurId: '',
      nom: '',
      portDefaut: 0,
      demandes: { 'PAS_CHUB': { effet: 'invalide' } },
      monter: 'pas-une-fn',
    });
    assert.equal(badDesc.ok, false);
    assert.ok(badDesc.erreurs.length >= 6);
    assert.equal(validerDescripteurMoteurAutonome({ id: 'ok', moteurId: 'm', nom: 'M', portDefaut: 3450, demandes: {}, monter: () => {} }).ok, false);

    const env = construireEnveloppeChubMoteur({
      demande: 'CHUB.MOTEUR.TEST',
      domaine: 'moteur-test',
      acteur: 'moteur-test',
      moteurId: 'm-test',
      pilotageExtra: { '4a': { extra: true }, '4b': { b: 1 } },
    });
    assert.equal(env.protocole, '1.0.0');
    assert.equal(env.pilotage['4a'].extra, true);
    assert.deepEqual(env.donnees, {});
  });
});

describe('2m_architecture3d.mjs & 2m_ecrans_annotes.mjs : Dijkstra, Sitemap, Corpus 3D, Markdown & SVG', () => {
  it('couvre _2m_findShortestPath, _2m_buildSitemapJson, _2m_buildCorpus3dJson et écriture disque', () => {
    const noeuds = [
      { codeEcran: 'home', routeEcran: '/', libelle: 'Accueil', estPointEntree: true, prerequisEcrans: [] },
      { code_ecran: 'etape1', route_ecran: '/e1', libelle: 'Étape 1', prerequis_ecrans: ['home'] },
      { codeEcran: 'etape2', routeEcran: '/e2', libelle: 'Étape 2', prerequisEcrans: ['etape1'] },
      { codeEcran: 'isole', routeEcran: '/iso', libelle: 'Isolé', prerequisEcrans: ['etape2'] },
    ];
    const liens = [
      { idLien: 'L_INACTIF', ecranSource: 'home', ecranCible: 'etape2', actif: false },
      { idLien: 'L_ORPHAN', ecranSource: 'home', ecranCible: 'fantome' },
      { id_lien: 'L2', ecran_source: 'home', ecran_cible: 'etape1', poids: 3, incidence_back: true },
      { idLien: 'L1', ecranSource: 'home', ecranCible: 'etape1', poids: 1, incidenceBack: false, libelle: 'Aller E1' },
      { idLien: 'L3', ecranSource: 'etape1', ecranCible: 'etape2', poids: 1, prerequisEcrans: ['home'] },
      { idLien: 'L4', ecranSource: 'home', ecranCible: 'etape2', poids: 1, prerequisEcrans: ['etape1'] },
    ];

    assert.equal(_2m_findShortestPath({ noeuds, liens, depart: 'inconnu', arrivee: 'home' }).trouve, false);
    assert.equal(_2m_findShortestPath({ noeuds, liens, depart: 'home', arrivee: 'inconnu' }).trouve, false);
    assert.equal(_2m_findShortestPath({ noeuds, liens, depart: 'home', arrivee: 'home' }).mode, 'deja_sur_ecran');

    const path = _2m_findShortestPath({ noeuds, liens, depart: 'home', arrivee: 'etape2', eviterIncidenceBack: true });
    assert.equal(path.trouve, true);
    assert.deepEqual(path.ecransTraverses, ['home', 'etape1', 'etape2']);

    // Raccourci quand etape1 déjà visité
    const direct = _2m_findShortestPath({ noeuds, liens, depart: 'home', arrivee: 'etape2', dejaVisites: ['etape1'] });
    assert.equal(direct.trouve, true);
    assert.equal(direct.nbEtapes, 1);

    // Cible inaccessible avec prérequis manquants
    const blocked = _2m_findShortestPath({ noeuds, liens, depart: 'home', arrivee: 'isole' });
    assert.equal(blocked.trouve, false);
    assert.deepEqual(blocked.prerequisManquants, ['etape2']);

    const sm = _2m_buildSitemapJson({ idProjet: 'p-test', noeuds, liens: liens.filter((l) => l.ecranCible !== 'fantome') });
    assert.equal(sm.sitemap.stats.nbNoeuds, 4);
    assert.ok(sm.sha256Fichier.length === 64);

    const corpus = _2m_buildCorpus3dJson({
      idProjet: 'p-test',
      checksumSeq: { sommeSeq: 6 },
      sections: [
        { id_section: 'S2', doc_source: 'DOC-B', titre: 'B', ordre: 2 },
        { idSection: 'S1', docSource: 'DOC-A', titre: 'A', ordre: 1, clesPivots: ['PF-2', 'PF-1'], ids2iam: ['N3FRG11END'] },
      ],
      graphe360: [
        { cle_pivot: 'PF-1', code_element: 'E1', onglet_xlsx: 'O1', nature_objet: 'bouton', nom_objet: 'Btn', fichier_source_objet: 'a.ts', id_2iam: 'N3FRG21ANDBTN', seq_code: 2, est_conforme_contrat: true },
        { clePivot: 'PF-1', id2iam: 'N3FRG11ANDBTN', seq_code: null, est_conforme_contrat: null },
        { clePivot: 'PF-2', codeElement: 'E2' },
      ],
    });
    assert.equal(corpus.corpus.stats.nbPivots, 2);
    assert.equal(corpus.corpus.stats.nbElementsLies, 2);

    const dir = mkdtempSync(join(tmpdir(), 'rjs-2m-cov-'));
    try {
      const fJson = join(dir, 'sub/sitemap.json');
      _2m_writeJsonFile(fJson, sm.json);
      assert.equal(existsSync(fJson), true);

      // Écrans annotés (descripteur + MD + SVG + writeScreenArtifact)
      const built = _2m_buildScreenDescriptor({
        idProjet: 'p-test',
        codeEcran: 'ecran-demo',
        routeEcran: '/demo',
        libelle: 'Démo <A & B> "ok" \'1\'',
        description: 'Description détaillée de démo.',
        id2iamEcran: 'N3FRG11END',
        estAccessibleDirect: false,
        prerequisEcrans: ['home'],
        controles: [
          {
            id_2iam: 'N3FRG21ANDBTN',
            seqCode: 2,
            type_controle: 'bouton',
            libelle: 'Action | Principale',
            zone: 'actions',
            ligne: 1,
            colonne: 1,
            estVisible: true,
            estActif: true,
            estObligatoire: true,
            contratAmont: { methode: 'POST', cibleAmont: 'CHUB.DEMO.RUN', statutSortie: 200, classeInteraction: 'B', isoVerifie: true, requeteModele: { a: 1 }, reponseModele: { ok: true } },
          },
          {
            id2iam: 'N3FRG31ANDINACTIF',
            seqCode: null,
            typeControle: 'type_inconnu',
            libelle: 'Champ Lecture Seule',
            zone: 'actions',
            ligne: 1,
            colonne: 2,
            estVisible: true,
            estActif: false,
          },
          {
            id2iam: 'N3FRG41ANDNAV',
            seqCode: 4,
            typeControle: 'lien',
            libelle: 'Lien Masqué',
            zone: 'nav',
            ligne: 1,
            colonne: 1,
            estVisible: false,
            estActif: true,
            ecranArrivee: 'home',
          },
          {
            id2iam: 'N3FRG51ANDOPT',
            seqCode: 5,
            typeControle: 'input',
            libelle: 'Champ Libre',
            zone: 'nav',
            ligne: 2,
            colonne: 1,
            estVisible: true,
            estActif: true,
            estObligatoire: false,
            contratAmont: { methode: 'GET', cibleAmont: 'CHUB.DEMO.LIRE', statutSortie: 200, classeInteraction: 'B', isoVerifie: false, requeteModele: {}, reponseModele: {} },
          },
        ],
      });
      assert.equal(built.descriptor.stats.nbControles, 4);
      assert.equal(built.descriptor.stats.nbInactifs, 1);

      const md = _2m_renderAnnotatedScreenMd(built);
      assert.ok(md.includes('MASQUÉ'));
      assert.ok(md.includes('INACTIF (lecture seule)'));
      assert.ok(md.includes('ACTIF · obligatoire'));
      assert.ok(md.includes('NAV → `home`'));
      assert.ok(md.includes('Détail des contrats d’appel amont'));

      const svg = _2m_renderAnnotatedScreenSvg(built.descriptor);
      assert.ok(svg.includes('<svg'));
      assert.ok(svg.includes('[INACTIF]'));
      assert.ok(svg.includes('&lt;A &amp; B&gt;'));

      const fMd = join(dir, 'sub/ecran.md');
      _2m_writeScreenArtifact(fMd, md);
      assert.equal(readFileSync(fMd, 'utf8'), md);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('protocole-outils.mjs & protocole-ops-event.mjs : toutes les validations et normalisations', () => {
  it('couvre validerCarteOutil, construireCarteOutilDepuisFiche, tickets, MCO, KB et export KB', () => {
    assert.equal(validerCarteOutil(null).ok, false);
    assert.equal(validerCarteOutil([]).ok, false);
    const badCarte = validerCarteOutil({
      code: '!!',
      title: '',
      categorie: 'inconnue',
      moteur: 'BAD!',
      schemaName: 'x'.repeat(70),
      routePath: 'sans-slash',
      version: 'bad',
      protocolVersion: '',
      status: 'inconnu',
    });
    assert.equal(badCarte.ok, false);
    assert.ok(badCarte.erreurs.length >= 8);

    const okCarte = validerCarteOutil({
      code: 'out-test-01',
      title: 'Outil Test',
      categorie: 'metier',
      routePath: '/test',
      capabilities: ['a', 'a', '', 'b'],
    });
    assert.equal(okCarte.ok, true);
    assert.equal(okCarte.valeur.moteur, 'principal');
    assert.equal(okCarte.valeur.schemaName, 'public');
    assert.deepEqual(okCarte.valeur.capabilities, ['a', 'b']);

    assert.throws(() => construireCarteOutilDepuisFiche(null));
    assert.throws(() => construireCarteOutilDepuisFiche({ id: '!', libelle: '' }));
    const fromFiche = construireCarteOutilDepuisFiche({
      id: 'pilotage-prg',
      libelle: 'Pilotage',
      categorie: 'programme',
      moteur: 'exploitation',
      interfaces: [{ basePath: '/programme', description: 'Desc' }],
      demandes: { a: 1 },
      sql: ['a.sql'],
    });
    assert.equal(fromFiche.schemaName, 'Program');
    assert.ok(fromFiche.capabilities.includes('chub'));

    const fromExp = construireCarteOutilDepuisFiche({
      id: 'exp-super',
      libelle: 'Supervision',
      categorie: 'exploitation',
      moteur: 'exploitation',
      section: { promise: 'Promesse' },
    }, { capabilities: ['custom'] });
    assert.equal(fromExp.schemaName, 'Operations');

    // Tickets
    assert.equal(normaliserEvenementTicket(null).ok, false);
    assert.equal(normaliserEvenementTicket({ title: '', component: '', ticketType: 'x', severity: 'P9' }).ok, false);
    assert.equal(normaliserEvenementTicket({ title: 'Panne', programId: 'p1', deliverableId: 'd1' }).ok, true);

    // MCO
    assert.equal(normaliserEvenementMco(null).ok, false);
    assert.equal(normaliserEvenementMco({ taskId: '', outcome: 'bad', triggerMode: 'bad', durationMs: -1 }).ok, false);
    assert.equal(normaliserEvenementMco({ taskId: 't1', durationMs: 120, details: { ok: true } }).ok, true);

    // KB & export KB
    assert.equal(normaliserArticleKb(null).ok, false);
    assert.equal(normaliserArticleKb({ title: '', category: 'bad', summary: '', content: '' }).ok, false);
    assert.equal(normaliserArticleKb({ title: 'Guide', summary: 'S', content: 'C', tags: ['t1'], sourceTicketCode: 'TCK-1' }).ok, true);

    assert.equal(validerExportKb(null).ok, false);
    assert.equal(validerExportKb({ schema: 'bad', exportedAt: '', articles: 'not-array' }).ok, false);
    assert.equal(validerExportKb({
      schema: 'rjs-forecast-kb/1.0',
      exportedAt: '2026-12-30T10:00:00Z',
      total: 99,
      articles: [null, { code: '', title: '', category: 'invalide' }],
    }).ok, false);
    assert.equal(validerExportKb({
      schema: 'rjs-forecast-kb/1.0',
      exportedAt: '2026-12-30T10:00:00Z',
      total: 1,
      articles: [{ code: 'KB-1', title: 'Ok', category: 'runbook' }],
    }).ok, true);
  });

  it('couvre validerEnveloppeOpsEvent, natureCanoniqueOps et baliseDeduplicationOps', () => {
    assert.equal(natureCanoniqueOps('incident'), 'bug');
    assert.equal(natureCanoniqueOps('alerte_mco'), 'alerte');
    assert.equal(natureCanoniqueOps('demande'), 'evolution');
    assert.equal(natureCanoniqueOps('bug'), 'bug');
    assert.equal(baliseDeduplicationOps(''), '');
    assert.equal(baliseDeduplicationOps('cle-1'), '[dedup:cle-1]');

    assert.equal(validerEnveloppeOpsEvent(null).ok, false);
    const bad = validerEnveloppeOpsEvent({
      schema: 'bad',
      sourceOutil: '!',
      famille: 'inconnue',
      categorie: 'inconnue',
      severite: 'P9',
      titre: '',
      cleDeduplication: '!',
      statutSante: 'bad',
      acteur: { type: 'inconnu' },
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.erreurs.length >= 8);

    const ok = validerEnveloppeOpsEvent({
      nature: 'alerte_mco',
      titre: 'Sauvegarde en retard',
      cleDeduplication: 'mco:backup:01',
      statutSante: 'warn',
      acteur: { type: 'cron', nom: 'nuit' },
      contexte: { ageH: 40 },
      forcerTicket: true,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.valeur.nature, 'alerte');
  });
});

describe('mco-metrics.mjs & install-matrix.mjs : métriques Prometheus MCO et matrice d’installation', () => {
  it('couvre collecterMetriquesMco (absent, corrompu, récent, en retard, baseVerifierResult) et format Prometheus', () => {
    const dir = mkdtempSync(join(tmpdir(), 'rjs-mco-cov-'));
    try {
      // Absent
      const abs = collecterMetriquesMco({ nuitPath: join(dir, 'absent.json') });
      assert.equal(abs.sourceNuit.present, false);
      assert.equal(abs.metriques.rjs_mco_nuit_ok, 0);

      // JSON invalide
      const fBad = join(dir, 'bad.json');
      writeFileSync(fBad, '{bad json', 'utf8');
      assert.equal(collecterMetriquesMco({ nuitPath: fBad }).sourceNuit.present, false);

      // Nuit récente OK + nuit antérieure avec sauvegarde + anomalies typées
      const now = Date.parse('2026-12-30T12:00:00Z');
      const fOk = join(dir, 'nuit.json');
      writeFileSync(fOk, JSON.stringify({
        nuits: [
          {
            le: '2026-12-30T06:00:00Z',
            etat: 'ok',
            restauration: { reussie: true },
            integrite: {
              anomalies: [
                { regle: 'BASE-GARANTIES', nombre: 2 },
                { regle: 'BASE-LIENS', nombre: 1 },
                { regle: 'BASE-FINANCEMENT' },
                { regle: 'BASE-EXPLOITATION', nombre: 3 },
              ],
            },
            erreurs: ['e1'],
          },
          { le: '2026-12-29T06:00:00Z', etat: 'ok', sauvegarde: { octets: 4096 } },
        ],
      }), 'utf8');
      const resNuit = collecterMetriquesMco({ nuitPath: fOk, maintenant: now });
      assert.equal(resNuit.metriques.rjs_mco_nuit_ok, 1);
      assert.equal(resNuit.metriques.rjs_mco_sauvegarde_octets, 4096);
      assert.equal(resNuit.metriques.rjs_mco_restauration_ok, 1);
      assert.equal(resNuit.metriques.rjs_mco_garanties_non_validees, 2);
      assert.equal(resNuit.metriques.rjs_mco_liens_casses, 1);
      assert.equal(resNuit.metriques.rjs_mco_financement_anomalies, 1);
      assert.equal(resNuit.metriques.rjs_mco_exploitation_anomalies, 3);
      assert.equal(resNuit.metriques.rjs_mco_anomalies_total, 5);

      // Avec baseVerifierResult explicite + nuit en retard (> 36h)
      const resBase = collecterMetriquesMco({
        nuitPath: fOk,
        maintenant: now + 48 * 3600000,
        baseVerifierResult: {
          installee: true,
          version: '1.3.0',
          aJour: true,
          garantiesNonValidees: 0,
          liensCasses: 0,
          financement: { anomalies: 0 },
          exploitation: { anomalies: 0 },
        },
      });
      assert.equal(resBase.metriques.rjs_mco_nuit_ok, 0);
      assert.equal(resBase.metriques.rjs_mco_base_a_jour, 1);

      const prom = formaterMetriquesMcoPrometheus(resBase, { instanceId: 'node-"a"\\1\n2' });
      assert.ok(prom.includes('rjs_mco_base_a_jour{'));
      const promRaw = formaterMetriquesMcoPrometheus({ rjs_mco_nuit_ok: Number.NaN });
      assert.ok(promRaw.includes('rjs_mco_nuit_ok{'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exécute install-matrix.mjs en mode nominal + cleanRoom et sur répertoire incomplet (branches anomalies)', () => {
    const ok = executerMatriceInstallation({ cleanRoom: true });
    assert.equal(ok.ok, true, ok.anomalies.join(' | '));
    assert.equal(ok.etapes.length, 6);

    const emptyDir = mkdtempSync(join(tmpdir(), 'rjs-matrix-empty-'));
    try {
      const ko = executerMatriceInstallation({ rootDir: emptyDir, cleanRoom: false });
      assert.equal(ko.ok, false);
      assert.ok(ko.anomalies.length >= 10);
    } finally {
      rmSync(emptyDir, { recursive: true, force: true });
    }
  });
});

describe('2m_lockfile.mjs, 2m_shadow_workspace.mjs et pivot-serveur-http.mjs : branches défensives', () => {
  it('couvre _2m_buildLockfile, _2m_parseLockfile, _2m_writeLockfile et _2m_projectionFromLockfile', () => {
    const projet = { idProjet: 'p-lock', nomProjet: 'Lock Test', prochainSeq: 3 };
    const sequences = [
      { seqCode: 0, id2iam: _2M_SENTINEL_ID, statut: 'sentinelle' },
      { seqCode: 1, id2iam: 'N3LCK11ANDBTN', statut: 'actif', fichierSource: 'a.ts' },
      { seqCode: 2, id2iam: 'N3LCK21ANDOLD', statut: 'archive', fichierSource: 'a.ts' },
    ];
    const built = _2m_buildLockfile({ projet, sequences });
    assert.equal(built.lock.checksum.nbActifs, 1);
    assert.equal(built.lock.checksum.nbArchives, 1);
    assert.throws(() => _2m_buildLockfile({ projet, sequences, checksumBase: { checksumSha256: 'bad' } }));

    const parsed = _2m_parseLockfile(built.json);
    assert.equal(parsed.idProjet, 'p-lock');

    const dir = mkdtempSync(join(tmpdir(), 'rjs-lock-cov-'));
    try {
      const f = join(dir, 'sub/2iam.lock.json');
      _2m_writeLockfile(f, built.json);
      const proj = _2m_projectionFromLockfile(f);
      assert.equal(proj.bySeq(1)?.id2iam, 'N3LCK11ANDBTN');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    // Cas d'erreurs de _2m_parseLockfile (avec et sans callback fail)
    const customFail = (code, key, details) => { throw Object.assign(new Error(details?.reason || key), { code }); };
    assert.throws(() => _2m_parseLockfile('{invalid', customFail));
    assert.throws(() => _2m_parseLockfile(null));
    assert.throws(() => _2m_parseLockfile({ schema: 'bad' }));
    assert.throws(() => _2m_parseLockfile({ schema: '2iam-mapping-lock-v1', idProjet: '' }));
    assert.throws(() => _2m_parseLockfile({ schema: '2iam-mapping-lock-v1', idProjet: 'p', nomProjet: '' }));
    assert.throws(() => _2m_parseLockfile({ schema: '2iam-mapping-lock-v1', idProjet: 'p', nomProjet: 'P', entries: [] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: -1, id2iam: 'x', statut: 'actif' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: _2M_SENTINEL_ID, statut: 'sentinelle' }, { seqCode: 0, id2iam: 'X', statut: 'sentinelle' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: '', statut: 'sentinelle' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: _2M_SENTINEL_ID, statut: 'sentinelle' }, { seqCode: 1, id2iam: _2M_SENTINEL_ID, statut: 'actif' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: 'BAD', statut: 'actif' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: _2M_SENTINEL_ID, statut: 'sentinelle' }, { seqCode: 1, id2iam: 'INVALID_ID', statut: 'actif' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 0, id2iam: _2M_SENTINEL_ID, statut: 'sentinelle' }, { seqCode: 1, id2iam: 'N3LCK11ANDBTN', statut: 'inconnu' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, entries: [{ seqCode: 1, id2iam: 'N3LCK11ANDBTN', statut: 'actif' }] }));
    assert.throws(() => _2m_parseLockfile({ ...built.lock, checksum: { ...built.lock.checksum, sommeSeq: 999 } }));
  });

  it('couvre _2m_hydrateWorkspace, _2m_replicateFromShadow (disque + conflits + gardes) et _2m_verifyRoundTrip', async () => {
    const fail = (code, key, details) => { throw Object.assign(new Error(`${code}:${key}`), { code, key, details }); };
    const sequences = [
      { seqCode: 1, id2iam: 'N3SHW11ANDBTN', statut: 'actif' },
      { seqCode: 2, id2iam: 'N3SHW21ANDARCH', statut: 'archive' },
    ];
    const dir = mkdtempSync(join(tmpdir(), 'rjs-shadow-cov-'));
    const srcDir = join(dir, 'src');
    const shwDir = join(dir, 'shadow');
    try {
      mkdirSync(srcDir, { recursive: true });
      writeFileSync(join(srcDir, 'a.html'), '<button data-2iam="1">Go</button>', 'utf8');
      writeFileSync(join(srcDir, 'b.html'), '<div>Sans attribut</div>', 'utf8');

      // Hydratation sur disque + réplication sur disque avec auto-allocation d'un nouvel ID
      const hyd = await _2m_hydrateWorkspace({
        idProjet: 'p-shw',
        sequences,
        checksumBase: { sommeSeq: 1 },
        sourceDir: srcDir,
        shadowDir: shwDir,
        fail,
        clock: () => '2026-12-30T10:00:00Z',
      });
      assert.equal(hyd.stats.nbFichiers, 2);
      assert.equal(hyd.stats.nbRemplacements, 1);
      assert.equal(hyd.stats.nbInchanges, 1);

      // Verrou anti-édition concurrente (409 STALE_VERSION)
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw',
        sequences,
        allocateSeq: async () => ({ seqCode: 3, id2iam: 'N3SHW31ANDNEW', statut: 'actif' }),
        readChecksum: async () => ({ sommeSeq: 4 }),
        manifest: hyd.manifest,
        fichiersSourceActuels: { 'a.html': '<button data-2iam="1">MODIF HUMAINE</button>' },
        fichiersShadow: hyd.fichiersHydrates,
        fail,
      }), (e) => e.code === 'STALE_VERSION');

      // Réplication disque avec nouvel ID auto-alloué et forcerEcrasement=false
      writeFileSync(join(shwDir, 'a.html'), '<button data-2iam="N3SHW11ANDBTN">Go</button><a data-2iam="N3SHW31ANDNEW">New</a>', 'utf8');
      const rep = await _2m_replicateFromShadow({
        idProjet: 'p-shw',
        sequences,
        allocateSeq: async (id2iam) => ({ seqCode: 3, id2iam, statut: 'actif' }),
        readChecksum: async () => ({ sommeSeq: 4 }),
        sourceDir: srcDir,
        shadowDir: shwDir,
        fail,
      });
      assert.equal(rep.preuveOk, true);
      assert.equal(rep.nouvellesAllocations.length, 1);
      assert.ok(readFileSync(join(srcDir, 'a.html'), 'utf8').includes('data-2iam="3"'));

      // Gardes d'erreur hydrate & replicate
      await assert.rejects(() => _2m_hydrateWorkspace({ idProjet: 'p', sequences, fail, clock: () => '' }));
      await assert.rejects(() => _2m_hydrateWorkspace({ idProjet: 'p', sequences, fichiers: { 'x.html': '<a data-2iam="0"></a>' }, fail, clock: () => '' }));
      await assert.rejects(() => _2m_hydrateWorkspace({ idProjet: 'p', sequences, fichiers: { 'x.html': '<a data-2iam="01"></a>' }, fail, clock: () => '' }));
      await assert.rejects(() => _2m_hydrateWorkspace({ idProjet: 'p', sequences, fichiers: { 'x.html': '<a data-2iam="99"></a>' }, fail, clock: () => '' }));
      await assert.rejects(() => _2m_hydrateWorkspace({ idProjet: 'p', sequences, fichiers: { 'x.html': '<a data-2iam="2"></a>' }, fail, clock: () => '' }));

      await assert.rejects(() => _2m_replicateFromShadow({ idProjet: 'p-shw', sequences, fail }));
      await assert.rejects(() => _2m_replicateFromShadow({ idProjet: 'autre', sequences, manifest: hyd.manifest, fail }));
      await assert.rejects(() => _2m_replicateFromShadow({ idProjet: 'p-shw', sequences, manifest: hyd.manifest, fail }));
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw', sequences, manifest: hyd.manifest, forcerEcrasement: true,
        fichiersShadow: { 'a.html': '<a data-2iam="0"></a>' }, fail,
      }));
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw', sequences, manifest: hyd.manifest, forcerEcrasement: true,
        fichiersShadow: { 'a.html': '<a data-2iam="99"></a>' }, fail,
      }));
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw', sequences, manifest: hyd.manifest, forcerEcrasement: true,
        fichiersShadow: { 'a.html': '<a data-2iam="2"></a>' }, fail,
      }));
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw', sequences, manifest: hyd.manifest, forcerEcrasement: true,
        fichiersShadow: { 'a.html': '<a data-2iam="N3SHW21ANDARCH"></a>' }, fail,
      }));
      await assert.rejects(() => _2m_replicateFromShadow({
        idProjet: 'p-shw', sequences, manifest: hyd.manifest, forcerEcrasement: true, autoAllouer: false,
        fichiersShadow: { 'a.html': '<a data-2iam="N3SHW91ANDNEW"></a>' }, fail,
      }));

      // _2m_verifyRoundTrip (OK + anomalies)
      assert.equal(_2m_verifyRoundTrip({ fichiers: { 'a.html': '<a data-2iam="1"></a>' }, sequences }).ok, true);
      const badRt = _2m_verifyRoundTrip({
        fichiers: { 'a.html': '<a data-2iam="0"></a><b data-2iam="99"></b>' },
        sequences,
      });
      assert.equal(badRt.ok, false);
      assert.ok(badRt.differences.length >= 2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('couvre pivot-serveur-http.mjs (validation, authMode local/required, CSRF, draining, erreurs JSON, 404, anti-boucle)', async () => {
    await assert.rejects(() => demarrerServiceMoteurAutonome({ descripteur: null }));
    const desc = {
      id: 'cov-pivot',
      moteurId: 'moteur-cov-pivot',
      nom: 'Pivot Cov',
      version: '1.0.0',
      schemaDefaut: null,
      portDefaut: 3495,
      domaine: 'moteur-cov',
      demandes: {
        'CHUB.COV.PUB': { effet: 'lecture', publique: true },
        'CHUB.COV.ACT': { effet: 'mutation', maxHops: 1 },
      },
      async monter() {
        return {
          version: '1.0.0',
          schema: null,
          async verifierSante() { return { ok: true }; },
          async executerDemande(demande, entree, ctx) {
            const liveCtx = lireContextePivotHttp();
            return { donnees: { demande, entree, userId: ctx.userId, traceId: liveCtx?.traceId ?? null } };
          },
          async fermer() {},
        };
      },
    };
    await assert.rejects(() => demarrerServiceMoteurAutonome({ descripteur: desc, authMode: 'invalide' }));

    const srv = await demarrerServiceMoteurAutonome({
      descripteur: desc,
      port: 0,
      authMode: 'local',
      allowedOrigins: ['https://app.example'],
      silencieux: true,
    });
    try {
      srv.setGatewayUrl('http://127.0.0.1:3400');
      assert.equal((await fetch(`${srv.url}/api/health`, { method: 'HEAD' })).status, 200);
      assert.equal((await fetch(`${srv.url}/api/moteur/info`)).status, 200);
      assert.equal((await fetch(`${srv.url}/api/route-inconnue`)).status, 404);

      // CSRF refusé vs origine autorisée
      const csrfBad = await fetch(`${srv.url}/api/chub/demande`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
        body: JSON.stringify({ demande: 'CHUB.COV.PUB' }),
      });
      assert.equal(csrfBad.status, 403);

      const csrfOk = await fetch(`${srv.url}/api/chub/demande`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://app.example', 'x-user-id': 'usr_local_1' },
        body: JSON.stringify({ demande: 'CHUB.COV.PUB', entree: { x: 1 } }),
      });
      assert.equal(csrfOk.status, 200);
      assert.equal((await csrfOk.json()).donnees.userId, 'usr_local_1');

      // JSON invalide, tableau JSON, demande manquante, demande inconnue, anti-boucle 422, et corps qui n’est pas annoncé en JSON
      const json = { 'content-type': 'application/json' };
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, { method: 'POST', body: JSON.stringify({ demande: 'CHUB.COV.PUB' }) })).status, 415);
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, { method: 'POST', headers: json, body: '{bad' })).status, 400);
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, { method: 'POST', headers: json, body: '[]' })).status, 400);
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, { method: 'POST', headers: json, body: '' })).status, 400);
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, { method: 'POST', headers: json, body: JSON.stringify({ demande: 'CHUB.INCONNUE' }) })).status, 404);
      assert.equal((await fetch(`${srv.url}/api/chub/demande`, {
        method: 'POST',
        headers: { ...json, 'x-rjs-moteur-hop': '1' },
        body: JSON.stringify({ demande: 'CHUB.COV.ACT' }),
      })).status, 422);

      // Draining 503
      srv.setDraining(true);
      const hDrain = await fetch(`${srv.url}/healthz`);
      assert.equal(hDrain.status, 503);
      assert.equal(hDrain.headers.get('x-socle-draining'), '1');
    } finally {
      await srv.close();
    }
  });
});
