#!/usr/bin/env node
// Serveur Autonome du Moteur de Financement (`:3440`, hors Jambe 1 et hors Jambe 2) — Plateforme RJS Forecast V2.0.
// Bâti sur le Pivot HTTP générique (`shared/moteurs-autonomes/pivot-serveur-http.mjs` · `rjs-moteur-autonome-v1`).
// Exploitation indépendante :
//   - Peut être arrêté, redémarré ou mis à niveau sans couper CHUB #1 (Jambe 1) ni CHUB #2 (Jambe 2) ;
//   - Peut tourner sur son schéma isolé `"Financement"` (Option 3A) ou sur une base PG 17 dédiée via `SOCLE_PG_URL_FINANCEMENT` ;
//   - Expose le contrat pur : boîtes d'entrée standardisées `F_*` → calculs dans `"Financement"` → tables de résultats `F_res_*`.
//
// Usage :
//   node scripts/serveur-financement.mjs
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { engineIdentityDirectory } from '../shared/exploitation/identity-directory.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { DESCRIPTEUR_MOTEUR_FINANCEMENT } from '../shared/moteurs-autonomes/adaptateur-financement.mjs';
import { demarrerServiceMoteurAutonome } from '../shared/moteurs-autonomes/pivot-serveur-http.mjs';

export async function demarrerServeurFinancement({
  pool = null,
  pgUrl = null,
  schema = null,
  port = null,
  host = null,
  authMode = null,
  secret = null,
  annuaire = null,
  nu = false,
  autoInstall = false,
  sensors = true,
  assembly = null,
  silencieux = false,
} = {}) {
  loadSiteConfig();
  const topo = chargerTopologie();
  const cfgTopo = topo.moteursAutonomes?.financement ?? {};
  const portEffectif = port ?? Number(process.env.MFIN_API_PORT || cfgTopo.port || DESCRIPTEUR_MOTEUR_FINANCEMENT.portDefaut);
  const hostEffectif = host || process.env.MFIN_API_HOST || cfgTopo.host || '127.0.0.1';
  const schemaEffectif = schema || process.env.SOCLE_SCHEMA_FINANCEMENT || cfgTopo.schema || DESCRIPTEUR_MOTEUR_FINANCEMENT.schemaDefaut;

  return demarrerServiceMoteurAutonome({
    descripteur: DESCRIPTEUR_MOTEUR_FINANCEMENT,
    pool,
    pgUrl,
    schema: schemaEffectif,
    port: portEffectif,
    host: hostEffectif,
    authMode,
    secret,
    annuaire: annuaire ?? engineIdentityDirectory({ chubs: topo.chubs, secret: secret || process.env.SOCLE_AUTH_SECRET || null, chubId: process.env.SOCLE_CHUB_SERVI || null }),
    config: { nu, autoInstall, sensors, ...(assembly ? { assembly } : {}) },
    silencieux,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const srv = await demarrerServeurFinancement();
  const arreter = async () => {
    await srv.close();
    process.exit(0);
  };
  process.on('SIGINT', arreter);
  process.on('SIGTERM', arreter);
}
