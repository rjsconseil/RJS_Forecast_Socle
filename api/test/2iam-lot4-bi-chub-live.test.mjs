// LOT 4 — Chaîne Forecast Live Complète (4A RAM seqCode / JSON / purge reliquats + 4B HTTP Live Bi-CHUB & 6 demandes CHUB.2IAM.*).
import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { chargerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import ops2iamModule from '../src/modules/exploitation/ops-2iam/index.mjs';
import { SCHEMAS_OPS_2IAM } from '../src/modules/exploitation/ops-2iam/schemas.mjs';
import {
  lireManuel2iamFichier,
  lirePoolIdsJson,
  lireTableSeqLockfile,
  resoudreElement2iam,
  resoudreRef2iam,
} from '../src/modules/exploitation/ops-2iam/registre-json.mjs';
import {
  FORECAST_PROJET_FORGE,
  creerTransportAmontChub,
  estDemandeRecursive2iam,
  importerCatalogueForgeDans2iam,
  installerContratsForecastDans2iam,
  monterMoteur2iamForecast,
} from '../src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;

test('LOT 4A · Résolution RAM O(1) seqCode ↔ id2iam, seqCode dans les 3 JSONs (Σ=4 465) & zéro reliquat mode', () => {
  const lock = lireTableSeqLockfile();
  assert.ok(lock, '2iam-mapping.lock.json chargé en RAM');
  assert.equal(lock.parSeq.size, 94);
  assert.equal(lock.checksum.sommeSeq, 4465);

  const bySeq = resoudreRef2iam(46);
  assert.equal(bySeq?.id2iam, 'N3FRG452ANDACT_CHUB_SIMULER');
  assert.equal(bySeq?.seqCode, 46);
  assert.equal(resoudreRef2iam('46')?.id2iam, 'N3FRG452ANDACT_CHUB_SIMULER');
  assert.equal(resoudreRef2iam('N3FRG452ANDACT_CHUB_SIMULER')?.seqCode, 46);

  const elBySeq = resoudreElement2iam('forge', 46);
  assert.equal(elBySeq?.uiId, 'N3FRG452ANDACT_CHUB_SIMULER');
  assert.equal(elBySeq?.seqCode, 46);

  for (const cle of ['forge', 'registre-global']) {
    const pool = lirePoolIdsJson(cle);
    assert.ok(pool && pool.doc.totalIds === 94);
    assert.equal(pool.doc.sommeSeq, 4465);
    assert.equal(pool.parSeq.size, 94);
    assert.equal(pool.parSeq.get(46)?.id2iam, 'N3FRG452ANDACT_CHUB_SIMULER');
  }

  const manuel = lireManuel2iamFichier('forge');
  assert.equal(manuel.validation.ok, true);
  assert.ok(manuel.manuel.ecrans.every((e) => Number.isInteger(e.seqCode) && e.seqCode >= 1));
  assert.ok(manuel.manuel.elements.every((e) => Number.isInteger(e.seqCode) && e.seqCode >= 1));
  assert.ok(manuel.manuel.parcours.every((p) => p.etapes.every((s) => Number.isInteger(s.seqCode) && s.seqCode >= 1)));

  // Zéro reliquat 'mode' / 'autonomie_modes' dans ops-2iam
  assert.equal(SCHEMAS_OPS_2IAM.ep_iam_action_logs.champs.actorType, 'enum:humain|ia|systeme');
  const paramLat = ops2iamModule.parameters.find((p) => p.key === 'ops2iam.latitudeDefaut');
  assert.ok(paramLat && !paramLat.description.includes('autonomie_modes'));
});

test('LOT 4B · Façade Live Bi-CHUB (6 demandes CHUB.2IAM.* pures, parcours à la volée, anti-boucle 422 & RBAC)', { skip: !PG_URL }, async (t) => {
  const baseEssai = await ouvrirBaseEssai({ frais: true });
  const { program: schemaProgram } = schemasExploitationDe(baseEssai.schema);
  const schema2iam = schemaMoteur2iamDe(baseEssai.schema);
  const racine = new URL(baseEssai.url);
  racine.searchParams.delete('options');

  const poolSetup = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });
  const pontInit = monterMoteur2iamForecast({ pool: poolSetup, schema: schema2iam });
  await pontInit.installer();
  await installerContratsForecastDans2iam({ engine: pontInit.engine });
  await importerCatalogueForgeDans2iam({ engine: pontInit.engine });

  // Démarre une vraie instance CHUB #2 (serveur-jambe2.mjs) derrière un vrai Dispatcheur Bi-CHUB (dispatcheur-bi-chub.mjs)
  const j2 = await demarrerServeurJambe2({
    pgUrl: racine.href,
    schema: schemaProgram,
    schemaJambe1: baseEssai.schema,
    port: 0,
    host: '127.0.0.1',
    authMode: 'local',
    ssoActif: false,
    silencieux: true,
  });

  const topoTest = structuredClone(chargerTopologie());
  topoTest.mode = 'jambe2-seule';
  topoTest.jambe1.actif = false;
  topoTest.jambe2.actif = true;
  topoTest.jambe2.port = j2.port;
  topoTest.jambe2.url = j2.url;
  for (const moteur of Object.values(topoTest.moteursAutonomes ?? {})) moteur.actif = false;

  const gw = await demarrerDispatcheurBiChub({ topologie: topoTest, port: 0, host: '127.0.0.1', silencieux: true });
  // Pointer le pont live 2IAM de Jambe 2 directement sur le Dispatcheur Bi-CHUB de test !
  j2.socle.config.moteur2iam.getGatewayUrl = () => gw.url;

  t.after(async () => {
    await gw.close().catch(() => {});
    await j2.close().catch(() => {});
    await poolSetup.query(`DROP SCHEMA IF EXISTS "${schema2iam}" CASCADE`).catch(() => {});
    await poolSetup.end().catch(() => {});
    await baseEssai.supprimer().catch(() => {});
  });

  // 1. Sonde /healthz du dispatcheur Bi-CHUB
  const hz = await fetch(`${gw.url}/healthz`).then((r) => r.json());
  assert.equal(hz.status, 'ok');
  assert.equal(hz.healthy, 1);

  const client = createChubClient({ base: gw.url, catalogue: CHUB_CATALOGUE });
  const uRes = await client.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Recette Lot 4 Bi-CHUB', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `rk-l4-${Date.now()}` },
  });
  assert.equal(uRes.status, 201);
  const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

  // 2. Les 5 demandes de lecture/audit pures CHUB.2IAM.* via le frontal Bi-CHUB
  const proj = await client.demande('CHUB.2IAM.PROJECTION.LIRE', { entree: { idProjet: FORECAST_PROJET_FORGE }, userId });
  assert.equal(proj.status, 200);
  assert.equal(proj.body.source, 'moteur-2iam-v2');
  assert.equal(proj.body.nbActifs, 94);
  assert.equal(proj.body.checksumSeq, 4465);

  const sm = await client.demande('CHUB.2IAM.SITEMAP.LIRE', {
    entree: { idProjet: FORECAST_PROJET_FORGE, depart: 'forge-catalogue', arrivee: 'forge-chub' },
    userId,
  });
  assert.equal(sm.status, 200);
  assert.equal(sm.body.sitemap.noeuds.length, 5);
  assert.equal(sm.body.plusCourtChemin.trouve, true);

  const ecrans = await client.demande('CHUB.2IAM.ECRANS.LIRE', { entree: { idProjet: FORECAST_PROJET_FORGE }, userId });
  assert.equal(ecrans.status, 200);
  assert.equal(ecrans.body.totalEcrans, 5);

  const ecranChub = await client.demande('CHUB.2IAM.ECRANS.LIRE', {
    entree: { idProjet: FORECAST_PROJET_FORGE, codeEcran: 'forge-chub', inclureRendu: '1' },
    userId,
  });
  assert.equal(ecranChub.status, 200);
  assert.ok(ecranChub.body.svg.includes('<svg') && ecranChub.body.markdown.includes('forge-chub'));

  const iso = await client.demande('CHUB.2IAM.COUVERTURE_ISO.LIRE', { entree: { idProjet: FORECAST_PROJET_FORGE }, userId });
  assert.equal(iso.status, 200);
  assert.equal(iso.body.ecrans.nbEcrans, 5);
  assert.equal(iso.body.controles.nbTotal, 25);

  const coh = await client.demande('CHUB.2IAM.COHERENCE.AUDITER', { entree: { idProjet: FORECAST_PROJET_FORGE }, userId });
  assert.equal(coh.status, 200);
  assert.equal(coh.body.ok, true);
  assert.equal(coh.body.parfait, true);
  assert.equal(coh.body.integrite.totalAnomalies, 0);

  // 3. Exécution unitaire CHUB.2IAM.PROTOCOLE.EXECUTER (seq 7 = ACT_RAFRAICHIR → CHUB.DEV.VUE.LIRE) + résolution seqCode dans _2iamResult
  const execUni = await client.demande('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    entree: {
      requestKey: `rk-l4-exec-${Date.now()}`,
      idProjet: FORECAST_PROJET_FORGE,
      cible: 7,
      depart: 'forge-catalogue',
      autoNaviguer: true,
    },
    userId,
  });
  assert.equal(execUni.status, 200);
  assert.equal(execUni.body.modeExecution, 'unitaire');
  assert.equal(execUni.body.resultat.statutSortie, 200);
  assert.equal(execUni.body.resultat.id2iam, 'N3FRG61ANDACT_RAFRAICHIR');
  assert.equal(execUni.body._2iamResult.triggerUiId, 'N3FRG61ANDACT_RAFRAICHIR');
  assert.equal(execUni.body._2iamResult.triggerSeq, 7);

  // 4. Exécution d'un parcours guidé à la volée (Classe A + Classe B sans aucun Mode stocké)
  const execParcours = await client.demande('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    entree: {
      requestKey: `rk-l4-flow-${Date.now()}`,
      idProjet: FORECAST_PROJET_FORGE,
      depart: 'forge-catalogue',
      etapes: [
        { idEtape: 'e1', cible: 41 },
        {
          idEtape: 'e2',
          cible: 46,
          payload: {
            mode: 'bi-jambe',
            multiInstancesActif: true,
            jambe1NbInstances: 2,
            jambe2NbInstances: 1,
            modeLivraison: 'demo',
            enteteCible: 'x-rjs-jambe',
            ordonnanceurMcoActif: true,
            cellules: [],
          },
        },
      ],
    },
    userId,
  });
  assert.equal(execParcours.status, 200);
  assert.equal(execParcours.body.modeExecution, 'parcours');
  assert.equal(execParcours.body.resultat.ok, true);
  assert.equal(execParcours.body.resultat.nbEtapesExecutees, 2);

  // 5. Garde anti-boucle #1 : en-tête x-rjs-2iam-hop >= 1 bloqué en 422 FORBIDDEN_BY_RULE
  const antiHop = await client.demande('CHUB.2IAM.PROTOCOLE.EXECUTER', {
    entree: { requestKey: `rk-l4-hop-${Date.now()}`, cible: 7 },
    userId,
    headers: { 'x-rjs-2iam-hop': '1' },
  });
  assert.equal(antiHop.status, 422);

  // 6. Garde anti-boucle #2 : auto-appel récursif direct sur CHUB.2IAM.PROTOCOLE.EXECUTER refusé en 422
  assert.equal(estDemandeRecursive2iam('CHUB.2IAM.PROTOCOLE.EXECUTER'), true);
  const transport = creerTransportAmontChub({ chubClient: client, getUserId: () => userId });
  await assert.rejects(
    () => transport({ cibleAmont: 'CHUB.2IAM.PROTOCOLE.EXECUTER', methode: 'POST', requete: {} }, { userId }),
    (err) => err?.code === 'FORBIDDEN_BY_RULE' && err?.status === 422,
  );
});
