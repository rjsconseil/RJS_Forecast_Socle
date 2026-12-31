// Photo des champs CHUB (npm run contrat) : exerce l'intégralité des 24 demandes `CHUB.DEV.*`
// et des 14 demandes `CHUB.2IAM.*` de Forge Forecast V1 & `ops-2iam` (y compris les 6 demandes Moteur 2IAM v2.0) sur un répertoire temporaire isolé.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function scenarioForge({ parler, cookie, requestKey }) {
  const dire = parler(cookie);
  const dirSandbox = mkdtempSync(join(tmpdir(), 'rjs-forge-contrat-'));
  const dirPool = join(dirSandbox, 'ids');
  const dirManuel = join(dirSandbox, '2iam');
  // La Forge refuse les emplacements choisis par une demande, sauf en essai et dans le dossier temporaire.
  const essaisAvant = process.env.SOCLE_FORGE_ESSAIS;
  process.env.SOCLE_FORGE_ESSAIS = '1';
  try {
    // --- 1. `ops-2iam` : Manuel JSON RAM, Pool IDs RAM & validation registre ---
    await dire('GET', '/api/ops/2iam/chubs');
    await dire('GET', '/api/ops/2iam/manuels');
    await dire('GET', '/api/ops/2iam/manuel?appCode=forge');
    await dire('GET', '/api/ops/2iam/ids-pool?cle=registre-global');
    await dire('POST', '/api/ops/2iam/registre/valider', { appCode: 'forge' });

    // --- 2. `forge` : Introspection, Catalogue & Transverses ---
    await dire('GET', '/api/forge/vue?triggerUiId=N3FRG61ANDACT_RAFRAICHIR&actorType=ia');
    await dire('GET', '/api/forge/apps');
    await dire('GET', '/api/forge/apps/forge');
    await dire('GET', '/api/forge/transverses');
    await dire('GET', '/api/forge/manuel-2iam?appCode=forge');

    // --- 3. Parcours complet N3 + Lignes de Service (1:1 N2) en Dry-Run, Création, Modification ---
    const specDemo = {
      code: 'app-contrat-demo',
      nom: 'Application Contrat Démo',
      description: 'Application générée pendant la photo de contrat CHUB dans un répertoire jetable.',
      jambe: 'jambe2',
      groupe: 'grp_exploitation',
      genererCode: true,
      _repertoireCible: dirSandbox,
      _2iam: { triggerUiId: 'N3FRG152ANDACT_SIMULER_APP', targetUiId: 'N3FRG11END', actorType: 'ia' },
      lignesService: [
        {
          code: 'catalogue',
          nom: 'Ligne Catalogue',
          description: 'Module N2 unique portant le catalogue métier.',
          moduleN2: 'app-contrat-demo-catalogue',
          transverses: ['ops-2iam'],
        },
      ],
    };

    await dire('POST', '/api/forge/apps/simuler', specDemo);
    const cree = await dire('POST', '/api/forge/apps', {
      requestKey: requestKey(),
      ...specDemo,
      _2iam: { triggerUiId: 'N3FRG162ANDACT_CREER_APP', targetUiId: 'N3FRG01END', actorType: 'ia' },
    });

    await dire('PUT', '/api/forge/apps/app-contrat-demo', {
      ...specDemo,
      description: 'Description mise à jour dans le contrat CHUB.',
      _2iam: { triggerUiId: 'N3FRG172ANDACT_MODIFIER_APP', targetUiId: 'N3FRG01END', actorType: 'ia' },
    });

    await dire('POST', '/api/forge/apps/forge/lignes/simuler', {
      codeLigne: 'audit-demo',
      nom: 'Ligne Audit',
      description: 'Ligne simulée pour le contrat CHUB.',
      moduleN2: 'forge-audit-demo',
      transverses: ['ops-2iam'],
    });

    await dire('POST', '/api/forge/apps/forge/lignes', {
      requestKey: requestKey(),
      codeLigne: 'audit-demo',
      nom: 'Ligne Audit',
      description: 'Ligne appliquée dans le répertoire jetable.',
      moduleN2: 'forge-audit-demo',
      transverses: ['ops-2iam'],
      _repertoireCible: dirSandbox,
      _2iam: { triggerUiId: 'N3FRG172ANDACT_MODIFIER_APP', targetUiId: 'N3FRG11END', actorType: 'ia' },
    });

    await dire('POST', '/api/forge/conformite/verifier', {
      code: 'forge',
      _2iam: { triggerUiId: 'N3FRG71ANDACT_VERIFIER_CONFORMITE', targetUiId: 'N3FRG01END', actorType: 'ia' },
    });

    // --- 4. Ligne de Service #3 (`dev-fab-2iam-ids`) : Génération Base (0) → Extraction Pool JSON (1) & Statut ---
    await dire('POST', '/api/forge/ids-2iam/cataloguer-forge', {
      requestKey: requestKey(),
      _2iam: { triggerUiId: 'N3FRG192ANDACT_SYNCHRO_IDS_JSON', actorType: 'ia' },
    });
    const genId = await dire('POST', '/api/forge/ids-2iam/generer', {
      requestKey: requestKey(),
      espace: 'N2',
      trigramme: 'BDG',
      moduleId: 'budget',
      appCode: 'budget',
      couche: 'back',
      categorie: 'service',
      attribut: 'BACK_CALC_DEMO',
      libelle: 'Action démo Budget',
      fichierCode: 'api/src/modules/budget/index.mjs',
      elementCode: 'demo { attribut: "BACK_CALC_DEMO" }',
    });
    await dire('GET', '/api/forge/ids-2iam');
    await dire('POST', '/api/forge/ids-2iam/synchroniser', {
      _dossierPool: dirPool,
      _dossierManuel: dirManuel,
      _2iam: { triggerUiId: 'N3FRG192ANDACT_SYNCHRO_IDS_JSON', actorType: 'ia' },
    });
    if (genId?.item?.id) {
      await dire('POST', `/api/forge/ids-2iam/${encodeURIComponent(genId.item.id)}/statut`, {
        statutId: 'deprecie',
      });
    }

    // --- 4 bis. Ligne de Service #4 (`dev-fab-maj-code-ids`) & Transverse `dev-val-coherence-ids` ---
    await dire('POST', '/api/forge/maj-code-ids/simuler', {
      _racineCode: dirSandbox,
      perimetre: ['.'],
      _2iam: { triggerUiId: 'N3FRG362ANDROUTE_MAJ_IDS_SIMULER', actorType: 'ia' },
    });
    await dire('POST', '/api/forge/maj-code-ids/appliquer', {
      _racineCode: dirSandbox,
      perimetre: ['.'],
      verifierApres: false,
      _2iam: { triggerUiId: 'N3FRG232ANDACT_MAJ_CODE_IDS', actorType: 'ia' },
    });
    await dire('POST', '/api/forge/maj-code-ids/coherence', {
      _racineCode: dirSandbox,
      perimetre: ['.'],
      verifierPoolJson: false,
      _2iam: { triggerUiId: 'N3FRG242ANDACT_VERIFIER_COHERENCE_IDS', actorType: 'ia' },
    });
    await dire('POST', '/api/forge/maj-code-ids/reinitialiser-sequences', {
      _2iam: { triggerUiId: 'N3FRG352ANDROUTE_MAJ_IDS_REINIT', actorType: 'ia' },
    });

    // --- 4 ter. Ligne de Service #5 (`dev-fab-chub` · Console Paramètres CHUB & Multi-Instances) ---
    const topoSandbox = join(dirSandbox, 'plateforme-topologie.json');
    await dire('GET', '/api/forge/chub/parametres?origine=json');
    await dire('POST', '/api/forge/chub/parametres/simuler', {
      mode: 'bi-jambe',
      multiInstancesActif: true,
      jambe1NbInstances: 2,
      jambe2NbInstances: 1,
      modeLivraison: 'demo',
      enteteCible: 'x-rjs-jambe',
      ordonnanceurMcoActif: true,
      cellules: [{ cellId: 'lot-10k-a', capaciteCible: 10000, strategie: 'chaude', port: 3510, pgUrlEnv: 'SOCLE_PG_URL_CELL_A' }],
      _2iam: { triggerUiId: 'N3FRG452ANDACT_CHUB_SIMULER', targetUiId: 'N3FRG392END', actorType: 'ia' },
    });
    await dire('POST', '/api/forge/chub/parametres/appliquer', {
      mode: 'bi-jambe',
      multiInstancesActif: true,
      jambe1NbInstances: 2,
      jambe2NbInstances: 1,
      modeLivraison: 'demo',
      enteteCible: 'x-rjs-jambe',
      ordonnanceurMcoActif: true,
      cellules: [{ cellId: 'lot-10k-a', capaciteCible: 10000, strategie: 'chaude', port: 3510, pgUrlEnv: 'SOCLE_PG_URL_CELL_A' }],
      _fichierTopologie: topoSandbox,
      _2iam: { triggerUiId: 'N3FRG462ANDACT_CHUB_APPLIQUER', targetUiId: 'N3FRG392END', actorType: 'ia' },
    });

    // --- 5. Lecture des logs Back-Office 2IAM (par backendActionId, runId & stats) ---
    const runId = cree?._2iamResult?.runId;
    await dire('GET', '/api/forge/logs-2iam?backendActionId=N2FAP41ANDBACK_CREER_APP');
    await dire('GET', '/api/ops/2iam/logs?backendActionId=N2FAP41ANDBACK_CREER_APP');
    if (runId) {
      await dire('GET', `/api/ops/2iam/logs/${encodeURIComponent(runId)}`);
    }
    await dire('GET', '/api/ops/2iam/logs/stats');

    // --- 6. Façade live du Moteur Autonome 2IAM v2.0 (6 demandes pures CHUB.2IAM.*) ---
    await dire('GET', '/api/ops/2iam/moteur/projection?idProjet=forecast-forge');
    await dire('GET', '/api/ops/2iam/moteur/sitemap?idProjet=forecast-forge&depart=forge-catalogue&arrivee=forge-chub');
    await dire('GET', '/api/ops/2iam/moteur/ecrans?idProjet=forecast-forge');
    await dire('GET', '/api/ops/2iam/moteur/couverture-iso?idProjet=forecast-forge');
    await dire('GET', '/api/ops/2iam/moteur/coherence?idProjet=forecast-forge');
    await dire('POST', '/api/ops/2iam/moteur/protocole/executer', {
      requestKey: requestKey(),
      idProjet: 'forecast-forge',
      cible: 7,
      depart: 'forge-catalogue',
      autoNaviguer: true,
      payload: {},
    });
  } finally {
    if (essaisAvant === undefined) delete process.env.SOCLE_FORGE_ESSAIS;
    else process.env.SOCLE_FORGE_ESSAIS = essaisAvant;
    rmSync(dirSandbox, { recursive: true, force: true });
  }
}
