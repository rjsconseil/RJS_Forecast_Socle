// Essais réels PG 17 — Lot L08 : Client Protocole Amont (`2M_EXT_L_executerInteraction`, `_2m_createProtocolClient`),
// Accès Direct par `seqCode`, Navigation Plan du Site + Prérequis `#2`, Parcours Guidé à Branches `#8` & Refus Case Inactive.
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';

import {
  _2m_assemble,
  _2m_createEngine,
  _2m_createProtocolClient,
  _2m_install,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL08(t, tag = 'l08') {
  const schema = `2IAM_${tag}_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 8, options: '-c search_path=' });
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await pool.end();
    }
  });
  return { schema, pool };
}

test('L08 · Accès direct par seqCode, navigation Plan du Site avec prérequis (#2), parcours guidé à branche de reprise (#8) & refus case inactive', async (t) => {
  const { schema, pool } = ouvrirBaseL08(t, 'l08_cli');
  const traces = [];
  const appelsPasserelle = [];

  const transportAmont = (demande) => {
    appelsPasserelle.push(demande);
    if (demande.cibleAmont === '/passerelle/etat') {
      return { statutSortie: 200, reponse: { instancesCourantes: 2, sante: 'ok' } };
    }
    if (demande.cibleAmont === '/passerelle/simuler') {
      const nb = Number(demande.requete?.instancesMax ?? 1);
      return {
        statutSortie: 200,
        reponse: nb <= 16
          ? { valide: true, instancesMax: nb, delta: nb - 2 }
          : { valide: false, raison: 'plafond_16_depasse', maxAutorise: 16 },
      };
    }
    if (demande.cibleAmont === '/passerelle/appliquer') {
      return { statutSortie: 200, reponse: { applique: true, instancesActives: Number(demande.requete?.instancesMax) } };
    }
    return { statutSortie: 404, reponse: { erreur: 'inconnu' } };
  };

  const assembly = _2m_assemble({
    providers: [{
      id: 'hote-l08',
      '2M_EXT_T_host': transportAmont,
      '2M_EXT_E_trace': (ev) => traces.push(ev),
    }],
  });

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' });
  const ctx = { scopeId: 'ops-l08', actorId: 'ia-client' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-cli', nomProjet: 'Client Protocole' });
  const ids = [
    'N3CLI01ANDBTN_LIRE_ETAT',        // 1 : lecture directe (écran accueil)
    'N3CLI11ANDLIEN_SIMULATION',      // 2 : navigation Classe A -> simulation
    'N3CLI21ANDBTN_SIMULER',          // 3 : simulation Classe B (écran simulation)
    'N3CLI31ANDBTN_APPLIQUER',        // 4 : appliquer Classe B (écran validation, prérequis simulation)
    'N3CLI41ANDCHK_VERROU_MAINT',     // 5 : case inactive (visible & lisible, refusée en écriture)
    'N3CLI51ANDBTN_OBSOLETE',         // 6 : archivée tombstone
  ];
  for (const id2iam of ids) await moteur.mapping.allouerSeq(ctx, 'proj-cli', { id2iam });
  await moteur.mapping.archiverSeq(ctx, 'proj-cli', 6);

  // Plan du Site : accueil -> simulation -> validation (avec prérequis séquentiel `simulation` !).
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-cli', { codeEcran: 'accueil', routeEcran: '/', libelle: 'Accueil', estPointEntree: true });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-cli', { codeEcran: 'simulation', routeEcran: '/sim', libelle: 'Simulation', ecranParent: 'accueil' });
  await moteur.cartographie.enregistrerNoeudSitemap(ctx, 'proj-cli', {
    codeEcran: 'validation', routeEcran: '/valid', libelle: 'Validation', ecranParent: 'simulation',
    estAccessibleDirect: false, prerequisEcrans: ['simulation'],
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-cli', {
    idLien: 'L-ACC-SIM', ecranSource: 'accueil', ecranCible: 'simulation', id2iamDeclencheur: 'N3CLI11ANDLIEN_SIMULATION',
  });
  await moteur.cartographie.enregistrerLienSitemap(ctx, 'proj-cli', {
    idLien: 'L-SIM-VAL', ecranSource: 'simulation', ecranCible: 'validation', id2iamDeclencheur: 'N3CLI21ANDBTN_SIMULER',
  });

  // Contrats amont + contrôles sur écrans annotés.
  await moteur.protocole.enregistrerCapture(ctx, 'proj-cli', {
    idCapture: 'CAP-ETAT', id2iam: 'N3CLI01ANDBTN_LIRE_ETAT', ecran: 'accueil', methode: 'GET', cibleAmont: '/passerelle/etat',
  });
  await moteur.protocole.enregistrerCapture(ctx, 'proj-cli', {
    idCapture: 'CAP-SIM', id2iam: 'N3CLI21ANDBTN_SIMULER', ecran: 'simulation', methode: 'POST', cibleAmont: '/passerelle/simuler',
  });
  await moteur.protocole.enregistrerCapture(ctx, 'proj-cli', {
    idCapture: 'CAP-APP', id2iam: 'N3CLI31ANDBTN_APPLIQUER', ecran: 'validation', methode: 'POST', cibleAmont: '/passerelle/appliquer',
  });

  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-cli', 'accueil', {
    id2iam: 'N3CLI01ANDBTN_LIRE_ETAT', typeControle: 'bouton', libelle: 'Lire état', incidenceBack: true, idCaptureReference: 'CAP-ETAT',
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-cli', 'accueil', {
    id2iam: 'N3CLI11ANDLIEN_SIMULATION', typeControle: 'lien', libelle: 'Aller en simulation', incidenceBack: false, ecranArrivee: 'simulation',
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-cli', 'accueil', {
    id2iam: 'N3CLI41ANDCHK_VERROU_MAINT', typeControle: 'checkbox', libelle: 'Mode maintenance', estVisible: true, estActif: false,
    etatInitial: { coche: true, raison: 'Verrouillé par exploitation' },
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-cli', 'simulation', {
    id2iam: 'N3CLI21ANDBTN_SIMULER', typeControle: 'bouton', libelle: 'Simuler', incidenceBack: true, idCaptureReference: 'CAP-SIM', ecranArrivee: 'validation',
  });
  await moteur.cartographie.enregistrerElementEcran(ctx, 'proj-cli', 'validation', {
    id2iam: 'N3CLI31ANDBTN_APPLIQUER', typeControle: 'bouton', libelle: 'Appliquer', incidenceBack: true, idCaptureReference: 'CAP-APP',
  });

  // 1. Accès direct « téléporté » par `seqCode = 1` + Classe A pure par `seqCode = 2`.
  const direct = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/protocole/projets/proj-cli/executer',
    body: { cible: 1 },
  });
  assert.equal(direct.ok, true);
  assert.equal(direct.classe, 'B');
  assert.equal(direct.seqCode, 1);
  assert.deepEqual(direct.reponse, { instancesCourantes: 2, sante: 'ok' });
  assert.ok(traces.some((tr) => tr.type === '2iam_interaction' && tr.seqCode === 1));

  const navPure = await moteur.protocole.executerInteraction(ctx, 'proj-cli', { cible: 2 });
  assert.equal(navPure.classe, 'A');
  assert.equal(navPure.ecranArrivee, 'simulation');
  assert.equal(appelsPasserelle.length, 1); // Classe A n'a déclenché aucun appel serveur !

  // 2. Garde de case inactive (`seqCode = 5`) : refus 422 EN CONSERVANT L'ÉTAT LISIBLE dans `details` !
  await assert.rejects(
    () => moteur.protocole.executerInteraction(ctx, 'proj-cli', { cible: 5 }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422 && e.details.estActif === false && e.details.etatInitial.coche === true,
  );
  // Sentinelle 0 et séquence archivée (6) également refusées.
  await assert.rejects(() => moteur.protocole.executerInteraction(ctx, 'proj-cli', { cible: 0 }), (e) => e.code === 'FORBIDDEN_BY_RULE');
  await assert.rejects(() => moteur.protocole.executerInteraction(ctx, 'proj-cli', { cible: 6 }), (e) => e.code === 'FORBIDDEN_BY_RULE');

  // 3. Garde prérequis séquentiels (`#2`) sur `seqCode = 4` (validation exige `simulation`) :
  //    refus sans prérequis (avec chemin suggéré), puis succès avec `autoNaviguer: true` !
  await assert.rejects(
    () => moteur.protocole.executerInteraction(ctx, 'proj-cli', { cible: 4, ecranActuel: 'accueil', payload: { instancesMax: 4 } }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.details.prerequisManquants.includes('simulation') && e.details.cheminSuggere.trouve === true,
  );
  const avecAutoNav = await moteur.protocole.executerInteraction(ctx, 'proj-cli', {
    cible: 4,
    ecranActuel: 'accueil',
    autoNaviguer: true,
    payload: { instancesMax: 4 },
  });
  assert.equal(avecAutoNav.ok, true);
  assert.equal(avecAutoNav.navigationPrealable.length, 2);
  assert.equal(avecAutoNav.reponse.instancesActives, 4);

  // 4. Parcours guidé complet avec branche de reprise conditionnelle (`#8`) + `_2m_createProtocolClient` !
  const client = _2m_createProtocolClient(moteur, { idProjet: 'proj-cli', depart: 'accueil' });
  const navVersSim = await client.allerVers('simulation');
  assert.equal(navVersSim.ok, true);

  const flowRes = await client.executerParcours({
    idParcours: 'parcours_tuning_avec_reprise',
    etapes: [
      {
        idEtape: 'tenter_sim',
        cible: 3,
        payload: { instancesMax: 99 }, // dépasse plafond 16 -> valide: false !
        branches: [
          { quand: { champReponse: 'valide', egal: false }, allerA: 'corriger_sim' },
          { quand: { champReponse: 'valide', egal: true }, allerA: 'appliquer' },
        ],
      },
      {
        idEtape: 'corriger_sim',
        cible: 3,
        payload: { instancesMax: 8 }, // dans le plafond -> valide: true !
        branches: [
          { quand: { champReponse: 'valide', egal: true }, allerA: 'appliquer' },
          { quand: { champReponse: 'valide', egal: false }, allerA: 'ECHEC' },
        ],
      },
      {
        idEtape: 'appliquer',
        cible: 4,
        payload: { instancesMax: '$etapes.corriger_sim.instancesMax' },
        branches: [{ quand: { ok: true }, allerA: 'FIN' }],
      },
    ],
  });

  assert.equal(flowRes.ok, true);
  assert.equal(flowRes.statutFinal, 'termine');
  assert.equal(flowRes.nbEtapesExecutees, 3);
  assert.deepEqual(flowRes.historique.map((h) => [h.idEtape, h.branchePrise]), [
    ['tenter_sim', 'corriger_sim'],
    ['corriger_sim', 'appliquer'],
    ['appliquer', 'FIN'],
  ]);
  assert.equal(flowRes.historique[2].reponse.instancesActives, 8);
  assert.equal(client.etatNavigation().ecranActuel, 'validation');
});
