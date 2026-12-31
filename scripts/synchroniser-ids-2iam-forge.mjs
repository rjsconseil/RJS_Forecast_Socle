#!/usr/bin/env node
// Exécute le pipeline complet Forge Forecast V1 (Lignes #3 `dev-fab-2iam-ids` + #4 `dev-fab-maj-code-ids`
// + Transverse `dev-val-coherence-ids`) sur une base PostgreSQL 17 :
//   1. Enregistre tous les IDs Forge dans `"Operations"."EP_FID_ids"` (`synchroniseJson = false` / `0`) ;
//   2. Appelle la Ligne de Service #4 (`dev-fab-maj-code-ids.reinitialiserSequencesBase`) pour recréer à 0
//      les 2 tables de séquences (`EP_FID_seq_n3` / `EP_FID_seq_n2` — UNIQUEMENT par espace N3/N2, SANS trigramme)
//      et mettre à jour toutes les séquences en base en continu (`N3: 0..51`, `N2: 0..41`) ;
//   3. Appelle la Ligne de Service #4 (`dev-fab-maj-code-ids.appliquerMajCode`) pour mettre à jour tous les IDs
//      dans les fichiers source du dépôt d'après `"Operations"."EP_FID_ids"` ;
//   4. Appelle la Ligne de Service #3 (`dev-fab-2iam-ids.synchroniserVersPoolJson`) pour extraire Base (0) → Pool JSON (1) ;
//   5. Appelle le module N2 transverse (`dev-val-coherence-ids` via Ligne #4) pour certifier 100 % de cohérence
//      Base ↔ Code ↔ Pool JSON et prouver l'absence de tout retour à 0 entre trigrammes.
import { createSocle } from '../m_moteur/api/m_index.mjs';
import { MOTEURS_SECONDAIRES_MODULES } from '../api/src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../api/src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../m_moteur/base-de-donnees/m_test_database.mjs';

const base = await ouvrirBaseEssai();
const { program: schemaProgram } = schemasExploitationDe(base.schema);
const racine = new URL(base.url);
racine.searchParams.delete('options');

const expSocle = await createSocle({
  modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
  pgUrl: racine.href,
  schema: schemaProgram,
});

try {
  const { userId } = await expSocle.modules.users.createUser({
    label: 'Synchro & MAJ IDs 2IAM Forge',
    userType: 'individuel',
    openingStock: 0,
    anchorDay: 1,
    requestKey: 'forge-sync-user-1',
  });
  const ctx = { userId, role: 'admin' };
  await expSocle.store.within(ctx.userId, async () => {
    const cat = await expSocle.modules.forge.cataloguerIdsForge(ctx, {
      _2iam: { triggerUiId: 'N3FRG192ANDACT_SYNCHRO_IDS_JSON', actorType: 'systeme' },
    });
    console.log(`✓ Étape 1 (Base EP_FID_ids) : ${cat.crees} IDs insérés (total catalogue=${cat.totalCatalogue})`);

    const reinit = await expSocle.modules.forge.reinitialiserSequencesIds(ctx, {
      _2iam: { triggerUiId: 'N3FRG352ANDROUTE_MAJ_IDS_REINIT', actorType: 'systeme' },
    });
    console.log(`✓ Étape 2 (Réinit séquences PG 17 à 0 par espace N3/N2 seul) : ${reinit.totalRecalcules} IDs recalculés (${reinit.totalModifies} modifiés)`);
    console.log(`  Tables séquences PG 17 : ${reinit.sequences.map((s) => `${s.tableSequence}[${s.espaceNommage}]=${s.dernierCode} (prochain ${s.prochainCode})`).join(' | ')}`);

    const maj = await expSocle.modules.forge.appliquerMajCodeIds(ctx, {
      correspondances: reinit.correspondances,
      verifierApres: false,
      _2iam: { triggerUiId: 'N3FRG232ANDACT_MAJ_CODE_IDS', actorType: 'systeme' },
    });
    console.log(`✓ Étape 3 (Ligne #4 MAJ Code depuis Base) : ${maj.totalRemplacements} occurrence(s) réécrite(s) dans ${maj.totalFichiersModifies} fichier(s)`);
    for (const f of maj.fichiers) {
      console.log(`  • ${f.fichier} (${f.totalOccurrences} rempl.)`);
    }

    const sync = await expSocle.modules.forge.synchroniserIdsJson(ctx, {
      _2iam: { triggerUiId: 'N3FRG192ANDACT_SYNCHRO_IDS_JSON', actorType: 'systeme' },
    });
    const apres = await expSocle.modules.forge.listerIds2iam(ctx);
    console.log(`✓ Étape 4 (Extraction Base 0 → Pool JSON 1) : ${sync.nouveauxSynchronises} IDs basculés 0→1 · enAttente(0)=${apres.enAttenteSync} · sync(1)=${apres.synchronises}`);

    const coh = await expSocle.modules.forge.verifierCoherenceIds(ctx, {
      verifierPoolJson: true,
      _2iam: { triggerUiId: 'N3FRG242ANDACT_VERIFIER_COHERENCE_IDS', actorType: 'systeme' },
    });
    if (!coh.conforme) {
      console.error(`✖ Étape 5 (Module N2 VCI Cohérence) : ${coh.totalAnomalies} anomalie(s) !`);
      for (const a of coh.anomalies) console.error(`  - [${a.type}] ${a.message}`);
      process.exitCode = 1;
    } else {
      console.log(`✓ Étape 5 (Module N2 VCI Cohérence) : ${coh.resume}`);
    }
  });
} finally {
  await expSocle.close();
  await base.supprimer();
}
