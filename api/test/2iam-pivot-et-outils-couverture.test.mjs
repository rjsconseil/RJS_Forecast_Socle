// Couverture exhaustive des branches nominales et défensives :
//   1. Adaptateur Moteur Autonome 2IAM (`shared/moteurs-autonomes/adaptateur-2iam.mjs`) ;
//   2. Moteur 2IAM `2m_mapping.mjs`, `2m_protocole.mjs`, `2m_client_protocole.mjs` ;
//   3. Middlewares Jambe 2 `ops-etats-outils` (Pivot 360°) & `ops-2iam` (Journal/IDs/Registre).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import pg from 'pg';

import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { normaliserFamillePivot } from '../src/modules/exploitation/ops-etats-outils/index.mjs';
import { DESCRIPTEUR_MOTEUR_2IAM } from '../../shared/moteurs-autonomes/adaptateur-2iam.mjs';
import {
  FORECAST_PROJET_FORGE,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';
import { _2m_createProtocolClient } from '../../2m_moteur/api/2m_protocole/2m_client_protocole.mjs';

describe('Adaptateur 2IAM + Moteur 2M (mapping/protocole/client) : couverture branches', () => {
  it('couvre adaptateur-2iam.mjs, 2m_mapping.mjs, 2m_protocole.mjs et 2m_client_protocole.mjs sur schéma 2IAM frais', async () => {
    // 1. Montage sans pool ni ENV PostgreSQL => 503 SERVICE_UNAVAILABLE
    const savedEnv = {
      a: process.env.SOCLE_PG_URL_2IAM,
      b: process.env.SOCLE_PG_URL_EXP,
      c: process.env.SOCLE_PG_URL,
    };
    delete process.env.SOCLE_PG_URL_2IAM;
    delete process.env.SOCLE_PG_URL_EXP;
    delete process.env.SOCLE_PG_URL;
    try {
      await assert.rejects(
        () => DESCRIPTEUR_MOTEUR_2IAM.monter({ pool: null, pgUrl: null }),
        (err) => err.code === 'SERVICE_UNAVAILABLE' && err.status === 503,
      );
    } finally {
      if (savedEnv.a !== undefined) process.env.SOCLE_PG_URL_2IAM = savedEnv.a;
      if (savedEnv.b !== undefined) process.env.SOCLE_PG_URL_EXP = savedEnv.b;
      if (savedEnv.c !== undefined) process.env.SOCLE_PG_URL = savedEnv.c;
    }

    const base = await ouvrirBaseEssai({ frais: true });
    const racine = new URL(base.url);
    racine.searchParams.delete('options');
    const schema2iam = schemaMoteur2iamDe(base.schema);
    const pool = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });

    try {
      // Préparer les données Forge dans le schéma 2IAM isolé
      const pont = monterMoteur2iamForecast({ pool, schema: schema2iam });
      await installerContratsForecastDans2iam(pont);
      await importerCatalogueForgeDans2iam(pont);

      // 2. Couverture complète de DESCRIPTEUR_MOTEUR_2IAM
      const instance = await DESCRIPTEUR_MOTEUR_2IAM.monter({
        pool,
        schema: schema2iam,
        getGatewayUrl: () => 'http://127.0.0.1:3400',
        config: { idProjetDefaut: FORECAST_PROJET_FORGE },
      });
      const sante = await instance.verifierSante();
      assert.equal(sante.ok, true);
      assert.equal(sante.agnostiqueJambe, true);

      const ctx = { userId: 'usr_cov_2iam', http: { cookie: 'rjs_session=demo', authorization: 'Bearer x', hop: 0 } };
      const proj = await instance.executerDemande('CHUB.2IAM.PROJECTION.LIRE', {}, ctx);
      assert.equal(proj.donnees.source, 'moteur-2iam-autonome');

      const sm1 = await instance.executerDemande('CHUB.2IAM.SITEMAP.LIRE', {}, ctx);
      assert.ok(sm1.donnees.sitemap.noeuds.length > 0);
      const firstScreen = sm1.donnees.sitemap.noeuds[0].codeEcran;
      const lastScreen = sm1.donnees.sitemap.noeuds.at(-1).codeEcran;
      const sm2 = await instance.executerDemande('CHUB.2IAM.SITEMAP.LIRE', { depart: firstScreen, arrivee: lastScreen }, ctx);
      assert.ok(sm2.donnees.plusCourtChemin);

      const ecrList = await instance.executerDemande('CHUB.2IAM.ECRANS.LIRE', {}, ctx);
      assert.ok(ecrList.donnees.totalEcrans > 0);
      const ecr1 = await instance.executerDemande('CHUB.2IAM.ECRANS.LIRE', { codeEcran: firstScreen, inclureRendu: 'true' }, ctx);
      assert.ok(ecr1.donnees.markdown && ecr1.donnees.svg);

      const iso = await instance.executerDemande('CHUB.2IAM.COUVERTURE_ISO.LIRE', {}, ctx);
      assert.ok(iso.donnees.controles);

      const coh = await instance.executerDemande('CHUB.2IAM.COHERENCE.AUDITER', {}, ctx);
      assert.equal(coh.donnees.ok, true);

      const man = await instance.executerDemande('CHUB.2IAM.MANUEL.LIRE', { appCode: 'forge' }, ctx);
      assert.equal(man.donnees.appCode, 'forge');
      await assert.rejects(
        () => instance.executerDemande('CHUB.2IAM.MANUEL.LIRE', { appCode: 'introuvable_xyz' }, ctx),
        (e) => e.status === 404,
      );

      await assert.rejects(
        () => instance.executerDemande('CHUB.2IAM.IDS.POOL.LIRE', { cle: 'introuvable_xyz' }, ctx),
        (e) => e.status === 404,
      );
      const poolIds = await instance.executerDemande('CHUB.2IAM.IDS.POOL.LIRE', { cle: 'registre-global' }, ctx).catch(() => null);
      if (poolIds) assert.equal(poolIds.donnees.source, 'moteur-2iam-autonome-ram');

      await assert.rejects(
        () => instance.executerDemande('CHUB.2IAM.PROTOCOLE.EXECUTER', {}, ctx),
        (e) => e.code === 'VALIDATION_ERROR',
      );
      await assert.rejects(
        () => instance.executerDemande('CHUB.2IAM.INCONNUE', {}, ctx),
        (e) => e.status === 404,
      );

      // 3. Couverture complète de 2m_mapping, 2m_protocole et 2m_client_protocole sur un mini-projet dédié
      const engine = pont.engine;
      const pId = 'cov-mini-app';
      const c2 = { scopeId: pId, actorId: 'test-cov' };

      const pCree = await engine.mapping.creerProjet(c2, { idProjet: pId, nomProjet: 'Mini Cov', description: 'Test branches' });
      assert.equal(pCree.idProjet, pId);
      const pLu = await engine.mapping.getProjet(c2, pId);
      assert.equal(pLu.nomProjet, 'Mini Cov');
      await assert.rejects(() => engine.mapping.getProjet(c2, 'projet-absent'), /NOT_FOUND|projectNotFound|introuvable/i);

      assert.ok(engine.mapping.statuses().seq.length > 0);
      assert.equal(engine.mapping.canTransitionSeq('actif', 'actif'), true);
      assert.equal(engine.mapping.canTransitionElement('actif', 'actif'), true);
      engine.mapping.assertSeqTransition('actif', 'archive');
      engine.mapping.assertElementTransition('actif', 'deprecie');
      assert.equal(typeof engine.mapping.hasProjectionPlug(), 'boolean');
      engine.mapping.getProjectionPlug();
      assert.ok((await engine.mapping.listerTypesElements()).length > 0);

      // Allocation, invalid ID, archivage sentinelle refusé, archivage tombstone valide
      await assert.rejects(() => engine.mapping.allouerSeq(c2, pId, { id2iam: 'PAS_VALIDE' }));
      const s1 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV11ANDECRAN_A', fichierSource: 'a.ts' });
      const s2 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV21ANDBTN_OK', fichierSource: 'a.ts' });
      const s3 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV31ANDBTN_OFF', fichierSource: 'a.ts' });
      const s4 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV41ANDBTN_NAV', fichierSource: 'a.ts' });
      const s5 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV51ANDTOMB', fichierSource: 'a.ts' });
      const s6 = await engine.mapping.allouerSeq(c2, pId, { id2iam: 'N3COV61ANDPREREQ', fichierSource: 'b.ts' });
      await assert.rejects(() => engine.mapping.archiverSeq(c2, pId, 0));
      const arch = await engine.mapping.archiverSeq(c2, pId, s5.seqCode);
      assert.equal(arch.statut, 'archive');

      const seqFilt = await engine.mapping.listerSequences(c2, pId, { inclureSentinelle: false, inclureArchives: false });
      assert.ok(seqFilt.every((x) => !x.estSentinelle && x.statut !== 'archive'));

      // Contrats, Pivots, Éléments (avec et sans seq), Résolution directe & Projection avec détails + cache + invalidation
      await engine.mapping.creerContrat(c2, {
        idContrat: 'CTR_COV_BTN',
        typeElement: 'bouton_action_back',
        localisationArchi: 'FRONT_N3',
        proprietesDefacto: { theme: 'clair' },
        clesObligatoires: ['libelle'],
        clesSurchargeables: ['libelle', 'zone'],
      });
      await engine.mapping.enregistrerPivot(c2, pId, {
        clePivot: 'PF-COV-001',
        codeElement: 'EL001',
        ongletXlsx: 'UI',
        nature: 'ecran',
        nomObjet: 'EcranA',
        fichierSource: 'a.ts',
      });
      await assert.rejects(() => engine.mapping.enregistrerElement(c2, pId, { id2iam: 'BAD', typeElement: 'bouton_action_back' }));
      // Dérive silencieuse sur propriété de facto refusée (Codage par Exception)
      await assert.rejects(() => engine.mapping.enregistrerElement(c2, pId, {
        id2iam: 'N3COV21ANDBTN_OK',
        typeElement: 'bouton_action_back',
        localisationArchi: 'FRONT_N3',
        idContrat: 'CTR_COV_BTN',
        proprietesElement: { libelle: 'Bouton OK', theme: 'sombre' },
      }));
      await engine.mapping.enregistrerElement(c2, pId, {
        id2iam: 'N3COV21ANDBTN_OK',
        typeElement: 'bouton_action_back',
        localisationArchi: 'FRONT_N3',
        idContrat: 'CTR_COV_BTN',
        proprietesElement: { libelle: 'Bouton OK' },
      });
      await engine.mapping.enregistrerElement(c2, pId, {
        id2iam: 'N3COV71ANDSANSSEQ',
        typeElement: 'bouton_action_back',
        localisationArchi: 'FRONT_N3',
        idContrat: 'CTR_COV_BTN',
        proprietesElement: {},
        allouerSeq: false,
      });
      await engine.mapping.enregistrerElement(c2, pId, {
        id2iam: 'N3COV81ANDAUTOALLOC',
        typeElement: 'bouton_action_back',
        localisationArchi: 'FRONT_N3',
        idContrat: 'CTR_COV_BTN',
        proprietesElement: { libelle: 'Auto' },
        allouerSeq: true,
      });
      await engine.mapping.lierPivotElement(c2, pId, {
        clePivot: 'PF-COV-001',
        id2iam: 'N3COV21ANDBTN_OK',
        ongletXlsx: 'UI',
        fichierSource: 'a.ts',
      });

      assert.equal((await engine.mapping.resoudreElement(c2, pId, s2.seqCode)).modeRecherche, 'seq_code');
      assert.equal((await engine.mapping.resoudreElement(c2, pId, 'N3COV21ANDBTN_OK')).modeRecherche, 'id_2iam');
      assert.equal((await engine.mapping.resoudreElement(c2, pId, 'N3COV71ANDSANSSEQ')).statutSeq, 'non_alloue');
      await assert.rejects(() => engine.mapping.resoudreElement(c2, pId, ''));
      await assert.rejects(() => engine.mapping.resoudreElement(c2, pId, 'N3COV999END'));

      const elsFilt = await engine.mapping.listerElementsComplets(c2, pId, { typeElement: 'bouton_action_back', espace: 'N3', nonConformes: true });
      assert.ok(Array.isArray(elsFilt));

      const projDet1 = await engine.mapping.construireProjection(c2, pId, { avecDetails: true });
      const projDet2 = await engine.mapping.construireProjection(c2, pId, { avecDetails: true }); // cache hit
      assert.equal(projDet1, projDet2);
      await engine.mapping.construireProjection(c2, pId, { avecDetails: true, forcer: true });
      engine.mapping.invaliderProjection(pId);
      engine.mapping.invaliderProjection();

      // Cartographie : 2 écrans (ecran-a point d'entrée, ecran-b avec prérequis ecran-a) + contrôles actif/inactif/nav
      await engine.cartographie.enregistrerNoeudSitemap(c2, pId, {
        codeEcran: 'ecran-a',
        routeEcran: '/a',
        libelle: 'Écran A',
        id2iamEcran: s1.id2iam,
        estPointEntree: true,
        estAccessibleDirect: true,
      });
      await engine.cartographie.enregistrerNoeudSitemap(c2, pId, {
        codeEcran: 'ecran-b',
        routeEcran: '/b',
        libelle: 'Écran B',
        estPointEntree: false,
        estAccessibleDirect: false,
        prerequisEcrans: ['ecran-a'],
      });
      await engine.cartographie.enregistrerLienSitemap(c2, pId, {
        idLien: 'L_A_TO_B',
        ecranSource: 'ecran-a',
        ecranCible: 'ecran-b',
        libelle: 'Vers B',
        id2iamDeclencheur: s4.id2iam,
      });
      await engine.cartographie.enregistrerElementEcran(c2, pId, 'ecran-a', {
        id2iam: s2.id2iam, typeControle: 'bouton', libelle: 'Action B', estActif: true, incidenceBack: true,
      });
      await engine.cartographie.enregistrerElementEcran(c2, pId, 'ecran-a', {
        id2iam: s3.id2iam, typeControle: 'bouton', libelle: 'Désactivé', estActif: false, incidenceBack: true,
      });
      await engine.cartographie.enregistrerElementEcran(c2, pId, 'ecran-a', {
        id2iam: s4.id2iam, typeControle: 'lien', libelle: 'Nav B', estActif: true, incidenceBack: false, ecranArrivee: 'ecran-b',
      });
      await engine.cartographie.enregistrerElementEcran(c2, pId, 'ecran-b', {
        id2iam: s6.id2iam, typeControle: 'bouton', libelle: 'Action B Protected', estActif: true, incidenceBack: true,
      });

      // Protocole : propriétés, captures, ISO, campagne, gardes & client protocole
      assert.equal(typeof engine.protocole.hasCapturer(), 'boolean');
      assert.ok(Array.isArray(engine.protocole.listReconcilers()));
      assert.ok(Array.isArray(engine.protocole.flowTypes()));
      await assert.rejects(() => engine.protocole.enregistrerCapture(c2, pId, {
        idCapture: 'cap-bad', id2iam: 'PAS_VALIDE', methode: 'POST', cibleAmont: 'CHUB.X',
      }));
      await assert.rejects(() => engine.protocole.capturerInteraction(c2, pId, { idCapture: 'cap-nosim', seqCode: s2.seqCode }));
      await assert.rejects(() => engine.protocole.verifierIso(c2, pId, 'cap-inexistante'));

      // Campagne ISO (Classe A NAV + Classe B POST)
      const mockTransport = async (demande) => {
        if (demande.requete?.forceFail) return { statutSortie: 500, reponse: { ok: false, step: 'ko' } };
        return {
          methode: demande.methode,
          cibleAmont: demande.cibleAmont,
          entetes: demande.entetes,
          requeteEnvoyee: demande.requete,
          statutSortie: 200,
          reponse: { ok: true, echo: demande.requete?.val ?? 'ok', nextCode: demande.requete?.nextCode ?? 'go' },
        };
      };
      const camp = await engine.protocole.executerCampagneIso(c2, pId, {
        transportAmont: mockTransport,
        cas: [
          {
            idCapture: 'cap-nav-a',
            seqCode: s4.seqCode,
            ecran: 'ecran-a',
            echangeIhm: { methode: 'NAV', cibleAmont: '/b', reponse: { ecranArrivee: 'ecran-b' }, statutSortie: 200, classeInteraction: 'A' },
          },
          {
            idCapture: 'cap-btn-ok',
            seqCode: s2.seqCode,
            ecran: 'ecran-a',
            simulateurIhm: async () => ({
              methode: 'POST',
              cibleAmont: 'CHUB.COV.OK',
              requete: { val: 'ok' },
              reponse: { ok: true, echo: 'ok', nextCode: 'go' },
              statutSortie: 200,
            }),
          },
        ],
      });
      assert.equal(camp.conforme100Iso, true);
      const capsFilt = await engine.protocole.listerCaptures(c2, pId, { ecran: 'ecran-a', id2iam: s2.id2iam, seulementReferences: true });
      assert.equal(capsFilt.length, 1);

      // Gardes d'exécution protocole
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, {}));
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: 99999 }));
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: 0 })); // sentinelle
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: s5.seqCode })); // archivé
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: s3.seqCode })); // contrôle inactif
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: s6.seqCode, autoNaviguer: false })); // prérequis manquants
      await assert.rejects(() => engine.protocole.executerInteraction(c2, pId, { cible: s6.seqCode, autoNaviguer: true, transportAmont: mockTransport })); // cibleAmont manquante (ou isoRequired)

      // Classe A + Classe B + autoNaviguer + parcours guidé à branches + interpolation + client protocole
      const navRes = await engine.protocole.executerInteraction(c2, pId, { cible: s4.seqCode });
      assert.equal(navRes.classe, 'A');
      assert.equal(navRes.ecranArrivee, 'ecran-b');

      const btnRes = await engine.protocole.executerInteraction(c2, pId, {
        cible: s2.seqCode,
        payload: { val: 'direct' },
        transportAmont: mockTransport,
        journaliser: false,
      });
      assert.equal(btnRes.ok, true);

      // Parcours guidé : vide refusé, interpolation $contexte & $etapes, branches (statutSortie, champReponse egal/different/defini), FIN, ECHEC, erreur, maxEtapes, branche inconnue
      await assert.rejects(() => engine.protocole.executerParcours(c2, pId, { etapes: [] }));

      const flowOk = await engine.protocole.executerParcours(c2, pId, {
        depart: 'ecran-a',
        contexteInitial: { tag: 'v1' },
        transportAmont: mockTransport,
        etapes: [
          {
            idEtape: 'e1',
            cible: s2.seqCode,
            payload: { val: '$contexte.tag', list: ['prefix-$contexte.tag', 42], nested: { a: '$contexte.inexistant' } },
            branches: [
              { quand: { statutSortie: 500 }, allerA: 'ECHEC' },
              { quand: { ok: true, champReponse: 'echo', egal: 'v1', different: 'nope', defini: true }, allerA: 'e2' },
            ],
          },
          {
            idEtape: 'e2',
            cible: s2.seqCode,
            payload: { val: '$etapes.e1.echo' },
            branches: [{ quand: null, allerA: 'FIN' }],
          },
        ],
      });
      assert.equal(flowOk.ok, true);
      assert.equal(flowOk.nbEtapesExecutees, 2);

      const flowEchec = await engine.protocole.executerParcours(c2, pId, {
        transportAmont: mockTransport,
        etapes: [{ idEtape: 'e1', cible: s2.seqCode, payload: { forceFail: true }, branches: [{ quand: { ok: false }, allerA: 'ECHEC' }] }],
      });
      assert.equal(flowEchec.statutFinal, 'echec_branche');

      const flowErr = await engine.protocole.executerParcours(c2, pId, {
        transportAmont: mockTransport,
        etapes: [{ idEtape: 'e1', cible: s2.seqCode, payload: { forceFail: true } }],
      });
      assert.equal(flowErr.statutFinal, 'erreur_etape');

      const flowLimit = await engine.protocole.executerParcours(c2, pId, {
        maxEtapes: 2,
        transportAmont: mockTransport,
        etapes: [{ idEtape: 'loop', cible: s2.seqCode, branches: [{ quand: { ok: true }, allerA: 'loop' }] }],
      });
      assert.equal(flowLimit.statutFinal, 'limite_etapes_atteinte');

      await assert.rejects(() => engine.protocole.executerParcours(c2, pId, {
        transportAmont: mockTransport,
        etapes: [{ idEtape: 'e1', cible: s2.seqCode, branches: [{ quand: { ok: true }, allerA: 'etape_inconnue' }] }],
      }));

      // _2m_createProtocolClient complet
      const client = _2m_createProtocolClient(engine, { idProjet: pId, transportAmont: mockTransport, ctx: c2, depart: 'ecran-a' });
      assert.equal(client.etatNavigation().ecranActuel, 'ecran-a');
      assert.equal((await client.allerVers('ecran-b')).ok, true);
      assert.equal((await client.allerVers('ecran-inexistant')).ok, false);
      assert.equal((await client.executer(s2.seqCode, { val: 'cli' })).ok, true);
      assert.equal((await client.executerParcours({ etapes: [{ cible: s2.seqCode }] })).ok, true);
      assert.ok((await client.lireEcran('ecran-a')).descriptor);
      assert.equal((await client.resoudre(s2.seqCode)).seqCode, s2.seqCode);
      assert.ok((await client.couvertureIso()).controles);

      await instance.fermer();
    } finally {
      await pool.end().catch(() => {});
      await base.supprimer();
    }
  });
});

describe('Middlewares Jambe 2 (ops-etats-outils & ops-2iam) : couverture complète des branches', () => {
  it('couvre normaliserFamillePivot, toutes les opérations ops-etats-outils et ops-2iam', async () => {
    // Pure helper normaliserFamillePivot (tous alias + fallback toolCode)
    assert.equal(normaliserFamillePivot('pilotage'), 'pilotage_programme');
    assert.equal(normaliserFamillePivot('installation'), 'maintenance');
    assert.equal(normaliserFamillePivot('incidents'), 'mco');
    assert.equal(normaliserFamillePivot('monitoring'), 'supervision');
    assert.equal(normaliserFamillePivot('forecast'), 'metier');
    assert.equal(normaliserFamillePivot('', 'PRG-99'), 'pilotage_programme');
    assert.equal(normaliserFamillePivot('', 'OUT-MNT-99'), 'maintenance');
    assert.equal(normaliserFamillePivot('', 'OUT-MCO-99'), 'mco');
    assert.equal(normaliserFamillePivot('', 'OUT-SUP-99'), 'supervision');
    assert.equal(normaliserFamillePivot('', 'AUTRE-99'), 'maintenance');

    const base = await ouvrirBaseEssai({ frais: true });
    const { program: schemaProgram } = schemasExploitationDe(base.schema);
    const racine = new URL(base.url);
    racine.searchParams.delete('options');

    const expSocle = await createSocle({
      modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
      pgUrl: racine.href,
      schema: schemaProgram,
    });

    try {
      const u = await expSocle.modules.users.createUser({
        label: 'Op Couverture',
        userType: 'individuel',
        openingStock: 0,
        requestKey: 'cov-usr-1',
      });
      const ctx = { userId: u.userId, identity: { email: 'cov@rjs.local' } };
      const etats = expSocle.modules['ops-etats-outils'];
      const iam = expSocle.modules['ops-2iam'];

      // --- ops-etats-outils ---
      assert.ok(etats.lireContratEchange(ctx).familles);
      assert.equal(etats.lireContratEchange(ctx, { familyCode: 'supervision' }).familyCode, 'supervision');

      // Simulation invalide refusée, puis simulation filtrée par famille
      await assert.rejects(() => etats.simulerDonneesOutils(ctx, { scenario: 'invalide', requestKey: 'cov-rk-sim-bad' }));
      const simFam = await etats.simulerDonneesOutils(ctx, { scenario: 'tension_exploitation', familyCode: 'mco', requestKey: 'cov-rk-sim-mco-1' });
      assert.equal(simFam.totalTraites, 3);
      // Deuxième simulation (update existants)
      await etats.simulerDonneesOutils(ctx, { scenario: 'nominal_complet', familyCode: 'mco', requestKey: 'cov-rk-sim-mco-2' });

      // piloterEtatOutil : création d'un nouvel outil + mise à jour complète + directives invalides refusées
      await assert.rejects(() => etats.piloterEtatOutil(ctx, { toolCode: 'OUT-COV-1', programDirectives: ['bad'], requestKey: 'cov-rk-pil-bad' }));
      const pilNew = await etats.piloterEtatOutil(ctx, {
        toolCode: 'OUT-COV-1',
        toolTitle: 'Outil Couverture',
        familyCode: 'supervision',
        lifecyclePhase: 'developpement',
        progressPct: 30,
        targetVersion: '2.0.0',
        nextMilestone: 'M1',
        nextMilestoneDate: '2027-01-15',
        capabilitiesDeclared: ['cap1'],
        familyMetrics: { metricsCollectedCount: 10, metricsExpectedCount: 20 },
        programDirectives: { requestedActions: ['act1'], freezeActive: true, priorityNote: 'note' },
        requestKey: 'cov-rk-pil-001',
      });
      assert.equal(pilNew.created, true);

      // Update piloter + écart de version/avancement + transition phase + déclarer blocage
      await etats.communiquerEtatOutil(ctx, {
        toolCode: 'OUT-COV-1',
        reportedVersion: '0.9.0',
        reportedProgressPct: 80,
        healthStatus: 'warn',
        availabilityPct: 99.5,
        sloTargetPct: 99.9,
        errorBudgetRemainingPct: 50,
        latencyP95Ms: 120,
        errorRatePct: 0.5,
        activeInstancesCount: 2,
        completedFeaturesCount: 1,
        plannedFeaturesCount: 3,
        capabilitiesActive: ['cap1'],
        alertsCount: 1,
        chubCompliancePct: 100,
        sqlCompliancePct: 100,
        testCoveragePct: 85,
        docSyncStatus: 'synchronise',
        securityAuditStatus: 'conforme',
        isolationStatus: 'conforme',
        ciPipelineStatus: 'vert',
        toolPayload: { extra: 1 },
        requestKey: 'cov-rk-com-001',
      });

      const pilUpd = await etats.piloterEtatOutil(ctx, {
        toolCode: 'OUT-COV-1',
        toolTitle: 'Outil Couverture MAJ',
        subFamily: '3_Supervision',
        toolRole: 'supervision_slo',
        routePath: '/exp/cov',
        chubPrefix: 'CHUB.COV.*',
        schemaName: 'Operations',
        toolVersion: '1.1.0',
        n2ProviderModuleId: 'sup-cov',
        projectCode: 'PRJ-COV',
        deliverableCode: 'DEL-COV',
        streamCode: 'V2',
        ownerRole: 'SRE',
        targetVersion: '2.1.0',
        targetMaturity: 'L4_eprouve_officiel',
        currentMaturity: 'L2_prototype',
        progressPct: 35,
        plannedFeaturesCount: 4,
        completedFeaturesCount: 2,
        programNotes: 'Notes',
        nextMilestone: 'M2',
        chubCompliancePct: 100,
        sqlCompliancePct: 100,
        testCoveragePct: 90,
        docSyncStatus: 'synchronise',
        securityAuditStatus: 'conforme',
        isolationStatus: 'conforme',
        ciPipelineStatus: 'vert',
        capabilitiesDeclared: ['cap1', 'cap2'],
        familyMetrics: { metricsCollectedCount: 15 },
        requestKey: 'cov-rk-pil-002',
      });
      assert.equal(pilUpd.created, false);
      assert.equal(pilUpd.toolState.hasDiscrepancy, true);

      // Capacité : création, mise à jour (côté outil), outil inconnu 404
      await assert.rejects(() => etats.enregistrerCapaciteOutil(ctx, { toolCode: 'INCONNU', capabilityCode: 'C1', requestKey: 'cov-rk-cap-bad' }));
      await etats.enregistrerCapaciteOutil(ctx, {
        toolCode: 'OUT-COV-1', capabilityCode: 'COV-CAP-1', title: 'Cap 1', status: 'en_cours', progressPct: 50, requestKey: 'cov-rk-cap-001',
      });
      await etats.enregistrerCapaciteOutil(ctx, {
        toolCode: 'OUT-COV-1',
        capabilityCode: 'COV-CAP-1',
        actorSide: 'outil',
        title: 'Cap 1 MAJ',
        category: 'sonde',
        expectedN2Module: 'sup-cov',
        chubDemand: 'CHUB.EXP.SUP.LIRE',
        targetPhase: 'V2',
        status: 'operationnel',
        verifiedByEvidence: true,
        linkedDeliverableCode: 'DEL-COV',
        linkedTicketCode: 'TCK-1',
        notes: 'Validée',
        requestKey: 'cov-rk-cap-002',
      });

      // Blocage + transition phase + signal N2 (nouveau + existant) + filtres lectures
      await etats.declarerBlocageOutil(ctx, 'OUT-COV-1', { motif: 'Dépendance externe bloquée', requestKey: 'cov-rk-blk-001' });
      const curState = etats.lireEtatParCode(ctx, 'OUT-COV-1');
      await etats.transitionnerPhaseOutil(ctx, curState.id, {
        lifecyclePhase: 'integration',
        expectedRevision: curState.revision,
        comment: 'Passage intégration',
        requestKey: 'cov-rk-tr-001',
      });
      await assert.rejects(() => etats.transitionnerPhaseOutil(ctx, 'INCONNU', { lifecyclePhase: 'integration' }));

      await etats.enregistrerSignalN2(ctx, {
        toolCode: 'OUT-SIG-NEW',
        familyCode: 'maintenance',
        healthStatus: 'warn',
        operationalStatus: 'degrade',
        healthSummary: 'Signal nouveau',
        alertsCount: 2,
        familyMetrics: { instancesManagedCount: 1 },
        toolPayload: { ping: true },
      });
      await etats.enregistrerSignalN2(ctx, {
        toolCode: 'OUT-SIG-NEW',
        healthStatus: 'ok',
        operationalStatus: 'nominal',
        progressPct: 75,
        projectCode: 'P1',
        deliverableCode: 'D1',
        lastEventNature: 'statut_sante',
        toolPayload: { pong: true },
      });

      // Lectures filtrées + détail 360 + directives + NOT_FOUND
      assert.ok(etats.listerEtatsOutils(ctx, { familyCode: 'supervision', hasDiscrepancy: true, projectCode: 'PRJ-COV' }).total >= 1);
      assert.ok(etats.resumerFamillesOM(ctx).totalOutils >= 4);
      assert.ok(etats.listerCapacitesOutils(ctx, { toolCode: 'OUT-COV-1', familyCode: 'supervision', status: 'operationnel', category: 'sonde', expectedN2Module: 'sup-cov', dataOrigin: 'reel' }).total === 1);
      assert.ok(etats.listerHistoriqueEchanges(ctx, { toolCode: 'OUT-COV-1', familyCode: 'supervision', limite: 20 }).total >= 1);
      assert.ok((await etats.detail360Outil(ctx, 'OUT-COV-1')).toolState);
      assert.ok((await etats.lireDirectivesOutil(ctx, 'OUT-COV-1')).toolCode === 'OUT-COV-1');
      await assert.rejects(() => etats.detail360Outil(ctx, 'INCONNU'));
      await assert.rejects(() => etats.lireDirectivesOutil(ctx, 'INCONNU'));
      await etats.synchroniserDepuisCatalogue(ctx, { requestKey: 'sync-cat-cov' });

      // --- ops-2iam ---
      assert.ok(iam.listerManuels(ctx).items.length > 0);
      assert.equal(iam.lireManuel(ctx, { appCode: 'forge' }).appCode, 'forge');
      assert.throws(() => iam.lireManuel(ctx, { appCode: 'inconnu_xyz' }));
      assert.equal(iam.lirePoolIds(ctx, { cle: 'absent_xyz' }).present, false);
      assert.equal(iam.validerRegistre(ctx, { appCode: 'forge' }).ok, true);
      assert.equal(iam.validerRegistre(ctx, { manuel: { appCode: 'mini', ecrans: [], elements: [] } }).ok, true);
      assert.throws(() => iam.validerRegistre(ctx, { appCode: 'inconnu_xyz' }));

      // executerActionTracee : succès + purge secrets + statut refused + exception captée
      const okTrace = await iam.executerActionTracee(ctx, {
        appCode: 'forge',
        backendActionId: 'CHUB.COV.ACT::run',
        meta2iam: { triggerUiId: 'N3FRG11END', targetUiId: 'N3FRG11END', actorType: 'ia', actorId: 'ia-cov' },
        contexte: { password: 'secret', nested: [{ token: 'abc', ok: 1 }] },
        executer: async () => ({ ok: true, summary: 'Succès cov', steps: [{ etape: 'run', statut: 'ok' }] }),
      });
      assert.equal(okTrace._2iamResult.status, 'ok');

      const refTrace = await iam.executerActionTracee(ctx, {
        appCode: 'forge',
        backendActionId: 'CHUB.COV.REF::run',
        executer: async () => ({ ok: false, summary: 'Refus métier' }),
      });
      assert.equal(refTrace._2iamResult.status, 'refused');

      await assert.rejects(() => iam.executerActionTracee(ctx, {
        appCode: 'forge',
        backendActionId: 'CHUB.COV.ERR::run',
        executer: async () => { throw Object.assign(new Error('Validation fail'), { code: 'VALIDATION_ERROR' }); },
      }), (e) => e.details?._2iamResult?.status === 'refused');

      const logs = await iam.lireLogs(ctx, { appCode: 'forge', backendActionId: 'CHUB.COV.ACT::run', limite: 10 });
      assert.ok(logs.total >= 1);
      const det = await iam.detailLog(ctx, okTrace._2iamResult.runId);
      assert.equal(det.item.runId, okTrace._2iamResult.runId);
      await assert.rejects(() => iam.detailLog(ctx, ''));
      await assert.rejects(() => iam.detailLog(ctx, '2iam_inexistant'));
      const stats = await iam.statsLogs(ctx);
      assert.ok(Array.isArray(stats.parAction));

      // Cycle de vie IDs en base (lot, statut, synchro, réinitialisation vide puis multi-espaces)
      const reinitVide = await iam.reinitialiserIdsEtSequencesEnBase(ctx);
      assert.deepEqual(reinitVide.correspondances, []);

      const lot = await iam.creerIdsLotEnBase(ctx, [
        { appCode: 'cov', moduleId: 'cov-ui', espaceNommage: 'N3', trigramme: 'COV', couche: 'front', categorie: 'ecran', libelle: 'Ecran', description: 'Ecran cov', id2iam: 'N3COV11END', sequenceNum: 1, sequenceCode: '11', terminaison: 'END', attribut: null, fichierCode: 'a.ts', elementCode: 'N3COV11END', statutId: 'actif' },
        { appCode: 'cov', moduleId: 'cov-ui', espaceNommage: 'N3', trigramme: 'COV', couche: 'front', categorie: 'action', libelle: 'Bouton', description: 'Bouton cov', id2iam: 'N3COV21ANDBTN', sequenceNum: 2, sequenceCode: '21', terminaison: 'AND', attribut: 'BTN', fichierCode: 'a.ts', elementCode: 'N3COV21ANDBTN', statutId: 'actif' },
        { appCode: 'cov', moduleId: 'cov-n2', espaceNommage: 'N2', trigramme: 'COV', couche: 'back', categorie: 'service', libelle: 'Back', description: 'Back cov', id2iam: 'N2COV11ANDBACK', sequenceNum: 1, sequenceCode: '11', terminaison: 'AND', attribut: 'BACK', fichierCode: 'b.mjs', elementCode: 'N2COV11ANDBACK', statutId: 'actif' },
      ]);
      assert.equal(lot.crees, 3);
      const lotDup = await iam.creerIdsLotEnBase(ctx, [
        { appCode: 'cov', moduleId: 'cov-ui', espaceNommage: 'N3', trigramme: 'COV', couche: 'front', categorie: 'ecran', libelle: 'Ecran', description: 'Ecran cov', id2iam: 'N3COV11END', sequenceNum: 1, sequenceCode: '11', terminaison: 'END', attribut: null, fichierCode: 'a.ts', elementCode: 'N3COV11END', statutId: 'actif' },
      ]);
      assert.equal(lotDup.dejaPresents, 1);

      const idsBase = await iam.listerIdsEnBase(ctx, { appCode: 'cov' });
      assert.equal(idsBase.length, 3);
      await iam.marquerIdsSynchronisesEnBase(ctx, idsBase);
      await iam.changerStatutIdEnBase(ctx, idsBase[0], 'deprecie');
      const reinit = await iam.reinitialiserIdsEtSequencesEnBase(ctx, { remplacerTexte: (t) => t });
      assert.equal(reinit.correspondances.length, 3);
    } finally {
      await expSocle.close();
      await base.supprimer();
    }
  });
});
