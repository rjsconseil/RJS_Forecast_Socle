#!/usr/bin/env node
// Vérificateur CLI de la topologie déclarative V2.0 (`api/data/plateforme-topologie.json`).
// Usage :
//   npm run topologie:verifier
//   npm run --silent topologie:verifier -- --json
import { chargerTopologie, topologiePublique } from '../shared/exploitation/topologie-plateforme.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const cheminArg = args.find((a) => a.startsWith('--chemin='))?.slice('--chemin='.length)
  ?? (args.includes('--chemin') ? args[args.indexOf('--chemin') + 1] : null);

try {
  const topo = chargerTopologie({ ...(cheminArg ? { chemin: cheminArg } : {}) });
  const pub = topologiePublique(topo);
  if (asJson) {
    process.stdout.write(`${JSON.stringify(pub, null, 2)}\n`);
    process.exit(0);
  }
  console.log(`✓ Topologie RJS Forecast V${pub.versionPlateforme} valide (${topo._source}) :`);
  console.log(`  - Mode : ${pub.mode} (Bi-CHUB actif : ${pub.biChubActif ? 'oui' : 'non'})`);
  console.log(`  - Piles métier (chubStacks : ${pub.chubStacks.length}) :`);
  for (const s of pub.chubStacks) {
    const finLabel = s.financing.active
      ? `${s.financing.moteurId} (${s.financing.schema}, autonome HTTP)`
      : `${s.financing.moteurId} (${s.financing.schema}, SQL embarqué)`;
    const appsLabel = s.delivery === 'nue'
      ? 'aucune (nue)'
      : (s.resolvedApplications.length ? s.resolvedApplications.join(', ') : 'aucune');
    const poolsLabel = (s.replicaPools?.length ?? 0) > 1
      ? ` · pools=[${s.replicaPools.map((p) => `${p.id}:${p.tier}×${p.configuredReplicas}${p.maxUsers ? `/max=${p.maxUsers}` : ''}`).join(', ')}]`
      : '';
    console.log(`    · ${s.id}${s.principal ? ' [principal]' : ''} : ${s.active ? `actif · ${s.replicas.length}/${s.configuredReplicas} réplique(s) [${s.replicas.join(', ')}]` : `suspendu/inactif (configuré : ${s.configuredReplicas})`}${poolsLabel} · cookie=${s.cookieName} · schéma="${s.schema}" · financement=${finLabel} · apps=[${appsLabel}]`);
  }
  console.log(`  - Jambe 2 : ${pub.jambe2.actif ? `${topo.jambe2.url} · ${pub.jambe2.chubId} · schémas "${pub.jambe2.schemaProgram}" + "${pub.jambe2.schemaOperations}"` : 'désactivée'}`);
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
