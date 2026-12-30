#!/usr/bin/env node
// Vérificateur CLI de la topologie déclarative V2.0 (`api/data/plateforme-topologie.json`).
// Usage : npm run topologie:verifier
import { chargerTopologie, topologiePublique } from '../shared/exploitation/topologie-plateforme.mjs';

try {
  const topo = chargerTopologie();
  const pub = topologiePublique(topo);
  console.log(`✓ Topologie RJS Forecast V${pub.versionPlateforme} valide (${topo._source}) :`);
  console.log(`  - Mode : ${pub.mode} (Bi-CHUB actif : ${pub.biChubActif ? 'oui' : 'non'})`);
  console.log(`  - Jambe 1 : ${pub.jambe1.actif ? `${topo.jambe1.url} · ${pub.jambe1.chubId} · schéma "${pub.jambe1.schema}" · livraison "${pub.jambe1.modeLivraison}"` : 'désactivée'}`);
  for (const c of topo.chubs.filter((chub) => !chub.principal)) {
    console.log(`  - CHUB « ${c.id} » : ${c.active ? `${c.url} · ${c.replicas} instance(s) · schéma "${c.schema}" (${c.pgUrlEnv}) · Financement "${c.financing.schema}" · applications : ${c.delivery === 'nue' ? 'aucune' : (c.applications?.join(', ') ?? 'toutes')}` : 'désactivé'}`);
  }
  console.log(`  - Jambe 2 : ${pub.jambe2.actif ? `${topo.jambe2.url} · ${pub.jambe2.chubId} · schémas "${pub.jambe2.schemaProgram}" + "${pub.jambe2.schemaOperations}"` : 'désactivée'}`);
  console.log(`  - Moteur Financement : schéma "${pub.financement.schema}" (rattachement : ${pub.financement.rattachement}, Jambe 2 détachée : ${pub.financement.jambe2Detachee ? 'oui' : 'non'}, cible autonome : ${pub.financement.cibleAutonome ? 'oui' : 'non'})`);
  for (const [id, m] of Object.entries(pub.moteursAutonomes ?? {})) {
    const cfg = topo.moteursAutonomes?.[id];
    console.log(`  - Moteur Autonome [${id}] : ${m.actif ? `${cfg?.url} · ${m.moteurId} · schéma "${m.schema}" · ${m.demandes.length} demande(s) CHUB (hors-jambe)` : 'désactivé'}`);
  }
  console.log(`  - SSO : ${pub.sso.actif ? `actif (source ${pub.sso.sourceIdentite}, projection zéro-secret)` : 'local indépendant'}`);
  console.log(`  - Routage CHUB Jambe 2 : ${pub.routageChub.prefixesDemandesJambe2.join(', ')}`);
} catch (err) {
  console.error(`✖ ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
