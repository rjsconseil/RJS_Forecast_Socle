#!/usr/bin/env node
// Lanceur dédié à l'Instance CHUB #1 (Plateforme Forecast — Jambe 1 pure : Moteur #1 `public` + unique `F_`).
// Ne monte JAMAIS le Moteur #2 ni aucun ordonnanceur `ops-mco`, et ne modifie aucun des 1 383 fichiers gelés Jambe 1.
// Supporte `modeLivraison: "demo"` (avec les 3 apps de démonstration) ou `"nue"` (châssis vierge DSI N0–N2 uniquement).
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig, SITE_CONFIG } from '../api/src/config.mjs';
import { memeBase } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';

/** Crée et démarre l'instance HTTP CHUB #1 (réutilisable en CLI comme en tests PG 17). */
export async function demarrerServeurJambe1({
  pgUrl = process.env.SOCLE_PG_URL,
  schema = null,
  port = null,
  host = null,
  authMode = process.env.SOCLE_AUTH || 'local',
  modeLivraison = null,
  silencieux = false,
} = {}) {
  const topo = chargerTopologie();
  const livraison = modeLivraison || process.env.SOCLE_JAMBE1_LIVRAISON || topo.jambe1.modeLivraison || 'demo';
  const schemaEffectif = schema || topo.jambe1.schema || 'public';
  const portEffectif = port ?? Number(process.env.J1_API_PORT ?? topo.jambe1.port ?? 3410);
  const hostEffectif = host || process.env.SOCLE_HOST || (authMode === 'required' ? '0.0.0.0' : topo.jambe1.host || '127.0.0.1');

  const [{ createSocle }, { SOCLE_MODULES, SOCLE_N0_N2 }, { createHttpHandler }, { logEvent }] = await Promise.all([
    import('../api/src/moteur/m_index.mjs'),
    import('../api/src/modules/index.mjs'),
    import('../api/src/moteur/m_services/m_http.mjs'),
    import('../api/src/moteur/m_services/m_journal_log.mjs'),
  ]);

  const modules = livraison === 'nue' ? SOCLE_N0_N2 : SOCLE_MODULES;
  const socle = await createSocle({
    ...(pgUrl ? { pgUrl } : {}),
    schema: schemaEffectif,
    modules,
    faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  });
  socle.config = {
    recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1',
    startedAt: new Date().toISOString(),
    mode: 'jambe1-bi-chub',
    jambe: 'jambe1',
    chubId: topo.jambe1.chubId,
    modeLivraison: livraison,
    versionPlateforme: topo.versionPlateforme,
  };

  // Aucun moteur secondaire monté ici : le Moteur #2 tourne dans son propre processus CHUB #2.
  const handler = createHttpHandler(socle, { authMode, moteurs: {} });
  const server = createServer((req, res) => {
    res.setHeader('x-rjs-jambe', 'jambe1');
    res.setHeader('x-rjs-chub-id', topo.jambe1.chubId);
    res.setHeader('x-rjs-livraison', livraison);
    return handler(req, res);
  });

  server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
  server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
  server.requestTimeout = Number(process.env.SOCLE_REQUEST_TIMEOUT_MS) || 60000;

  await new Promise((res, rej) => {
    server.once('error', rej);
    server.listen(portEffectif, hostEffectif, () => res());
  });

  const addr = server.address();
  const realPort = typeof addr === 'object' && addr ? addr.port : portEffectif;
  if (!silencieux) {
    logEvent('info', 'server.jambe1.started', { instanceId: handler.instanceId, host: hostEffectif, port: realPort, authMode, modeLivraison: livraison, chubId: topo.jambe1.chubId });
    if (process.env.SOCLE_LOG_JSON !== '1') {
      console.log(`RJS Forecast V${topo.versionPlateforme} · CHUB #1 (Jambe 1 · ${livraison}) sur http://${hostEffectif}:${realPort} (schéma : ${schemaEffectif}, Financement unique : "Financement", auth : ${authMode})`);
      console.log(`Modules CHUB #1 : ${socle.registry.describe().map((m) => `${m.id}(N${m.level})`).join(', ')}`);
    }
  }

  let arretEnCours = false;
  async function close() {
    if (arretEnCours) return;
    arretEnCours = true;
    handler.setDraining?.(true);
    await handler.close?.();
    server.closeIdleConnections?.();
    await new Promise((res) => server.close(() => res()));
    await socle.close();
  }

  return { server, socle, handler, port: realPort, url: `http://${hostEffectif}:${realPort}`, modeLivraison: livraison, close };
}

const estMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (estMain) {
  const siteConfig = loadSiteConfig();
  if (process.env.J1_ENABLE_RECETTE_RESET === '1' && (!process.env.SOCLE_PG_URL || memeBase(process.env.SOCLE_PG_URL, siteConfig.SOCLE_PG_URL))) {
    console.error(`\n✖ Réinitialisation de recette refusée sur la base du site (${SITE_CONFIG}).\n`);
    process.exit(1);
  }
  const inst = await demarrerServeurJambe1();
  const stop = async (signal) => {
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    if (process.env.SOCLE_LOG_JSON !== '1') console.log(`[CHUB #1] Arrêt demandé (${signal})…`);
    await inst.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
}
