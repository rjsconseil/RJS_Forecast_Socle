#!/usr/bin/env node
// Serveur Autonome du Moteur 2IAM (`:3430`, hors Jambe 1 et hors Jambe 2) — Plateforme RJS Forecast V2.0.
// Bâti sur le Pivot HTTP générique (`shared/moteurs-autonomes/pivot-serveur-http.mjs` · `rjs-moteur-autonome-v1`).
// Fonctionne de manière 100 % agnostique des jambes :
//   - Pilote BPM (Jambe 1) même si Jambe 2 est arrêtée ;
//   - Pilote Forge (Jambe 2) même si Jambe 1 est arrêtée ;
//   - Peut se brancher devant n'importe quelle application hôte (Forecast ou externe).
//
// Usage :
//   node scripts/serveur-2iam.mjs
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { engineIdentityDirectory } from '../shared/exploitation/identity-directory.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { DESCRIPTEUR_MOTEUR_2IAM } from '../shared/moteurs-autonomes/adaptateur-2iam.mjs';
import { demarrerServiceMoteurAutonome } from '../shared/moteurs-autonomes/pivot-serveur-http.mjs';

export async function demarrerServeur2iam({
  pool = null,
  pgUrl = null,
  schema = null,
  port = null,
  host = null,
  authMode = null,
  secret = null,
  annuaire = null,
  gatewayUrl = null,
  getGatewayUrl = null,
  idProjetDefaut = null,
  silencieux = false,
} = {}) {
  loadSiteConfig();
  const topo = chargerTopologie();
  const cfgTopo = topo.moteursAutonomes?.['2iam'] ?? {};
  const portEffectif = port ?? Number(process.env.M2IAM_API_PORT || cfgTopo.port || DESCRIPTEUR_MOTEUR_2IAM.portDefaut);
  const hostEffectif = host || process.env.M2IAM_API_HOST || cfgTopo.host || '127.0.0.1';
  const schemaEffectif = schema || process.env.SOCLE_SCHEMA_2IAM || cfgTopo.schema || DESCRIPTEUR_MOTEUR_2IAM.schemaDefaut;
  const gwDefaut = gatewayUrl || process.env.SOCLE_BI_CHUB_URL || `http://${topo.facade?.host || '127.0.0.1'}:${topo.facade?.portDevDispatcheur || 3400}`;

  return demarrerServiceMoteurAutonome({
    descripteur: DESCRIPTEUR_MOTEUR_2IAM,
    pool,
    pgUrl,
    schema: schemaEffectif,
    port: portEffectif,
    host: hostEffectif,
    authMode,
    secret,
    annuaire: annuaire ?? engineIdentityDirectory({ chubs: topo.chubs, secret: secret || process.env.SOCLE_AUTH_SECRET || null }),
    gatewayUrl: gwDefaut,
    getGatewayUrl,
    config: { ...(idProjetDefaut ? { idProjetDefaut } : {}) },
    silencieux,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const srv = await demarrerServeur2iam();
  const arreter = async () => {
    await srv.close();
    process.exit(0);
  };
  process.on('SIGINT', arreter);
  process.on('SIGTERM', arreter);
}
