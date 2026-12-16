// API du socle : un serveur HTTP autour de la couche HTTP (http.mjs). Aucune règle métier ici.
//   SOCLE_AUTH=local|required    connexion exigée ou non (local par défaut, sur le poste de travail)
//   SOCLE_DATA_ENGINE=sqlite|sgbd moteur de stockage (sqlite par défaut)
//   SOCLE_HOST                    adresse d'écoute : le poste seul (localhost) par défaut en mode local, toutes les
//                                 interfaces (0.0.0.0) en connexion exigée ; à fixer derrière un proxy
//   SOCLE_BODY_LIMIT              taille maximale d'un corps de requête, en octets (1 Mo par défaut)
//   SOCLE_ALLOWED_HOSTS / SOCLE_ALLOWED_ORIGINS  domaine(s) du site en ligne (voir http.mjs, docs/DEPLOIEMENT.md)
//   SOCLE_TRUST_PROXY=1           derrière un proxy d'hébergement : l'adresse du client est lue dans X-Forwarded-For
// Arrêt propre (SIGTERM, SIGINT) : plus de nouvelle requête, celles en cours se terminent, puis la base est fermée.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { loadSiteConfig, SITE_CONFIG } from './config.mjs';

// Configuration du site (api/data/site.env), lue AVANT tout import métier/socle (REV-04) : les variables
// SOCLE_MANIFEST_PATH, SOCLE_USE_MANIFEST, SOCLE_BODY_LIMIT, SOCLE_PARTITION_CACHE sont disponibles dès l'init.
const siteConfig = loadSiteConfig();

// Garde-fou : la réinitialisation de recette efface toutes les données. Elle est refusée quand la base vient de la
// configuration du site (api/data/site.env) ou pointe vers son URL PostgreSQL : un test lancé dans le dossier du site
// réel ne doit jamais l'effacer.
const usesSitePg = Boolean(siteConfig.SOCLE_PG_URL) && (process.env.SOCLE_PG_URL === siteConfig.SOCLE_PG_URL || process.env.SOCLE_DATA_ENGINE === 'sgbd');
const usesSiteEngine = Boolean(siteConfig.SOCLE_DATA_ENGINE) && process.env.SOCLE_DATA_ENGINE === siteConfig.SOCLE_DATA_ENGINE;
if (process.env.J1_ENABLE_RECETTE_RESET === '1' && (usesSitePg || usesSiteEngine)) {
  console.error(`\n✖ Réinitialisation de recette refusée : la base vient de ${SITE_CONFIG} (base du site réel).\n  Lancez les tests et les jeux d'essai avec SOCLE_DATA_ENGINE=sqlite et un J1_DATA_FILE temporaire.\n`);
  process.exit(1);
}

const [{ createSocle }, { SOCLE_MODULES }, { createHttpHandler }, { logEvent }] = await Promise.all([
  import('./socle/index.mjs'),
  import('./modules/index.mjs'),
  import('./http.mjs'),
  import('./socle/logger.mjs'),
]);

const PORT = Number(process.env.J1_API_PORT ?? 3410);
const DATA_FILE = resolve(process.env.J1_DATA_FILE ?? new URL('../data/store.sqlite', import.meta.url).pathname);

const socle = await createSocle({
  dataFile: DATA_FILE,
  modules: SOCLE_MODULES,
  faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  dataEngine: process.env.SOCLE_DATA_ENGINE || undefined,
});
socle.config = { dataFile: DATA_FILE, recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1', startedAt: new Date().toISOString() };

const authMode = process.env.SOCLE_AUTH || 'local';
const HOST = process.env.SOCLE_HOST || (authMode === 'required' ? '0.0.0.0' : 'localhost');
const handler = createHttpHandler(socle, { dataFile: DATA_FILE, authMode });
const server = createServer(handler);
// Timeouts compatibles avec les proxys inverses (nginx/Caddy/ALB : keep-alive 60 s) pour éviter les 502 intermittents.
server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
server.requestTimeout = Number(process.env.SOCLE_REQUEST_TIMEOUT_MS) || 60000;

const engineId = socle.store.engine.constructor.id;
const where = engineId === 'sgbd' ? 'base PostgreSQL (SOCLE_PG_URL)' : DATA_FILE;
server.listen(PORT, HOST, () => {
  logEvent('info', 'server.started', { instanceId: handler.instanceId, host: HOST, port: PORT, authMode, engine: engineId });
  if (process.env.SOCLE_LOG_JSON !== '1') {
    console.log(`RJS Forecast — socle sur http://${HOST}:${PORT} (instance : ${handler.instanceId}, données : ${where}, partitions par user, connexion : ${authMode}, moteur : ${engineId}${Object.keys(siteConfig).length ? `, configuration : ${SITE_CONFIG}` : ''})`);
    console.log(`Modules : ${socle.registry.describe().map((m) => `${m.id}(N${m.level})`).join(', ')}`);
  }
});

let stopping = false;
const DRAIN_MS = Math.max(0, Number(process.env.SOCLE_DRAIN_MS) || 0);
async function stop(signal) {
  if (stopping) return;
  stopping = true;
  handler.setDraining?.(true);
  logEvent('info', 'server.stopping', { instanceId: handler.instanceId, signal, drainMs: DRAIN_MS });
  if (process.env.SOCLE_LOG_JSON !== '1') {
    console.log(`Arrêt demandé (${signal}) : santé passée en draining, fin des requêtes en cours, puis fermeture de la base.`);
  }
  const force = setTimeout(() => process.exit(1), 10000 + DRAIN_MS);
  force.unref();
  if (DRAIN_MS > 0) await new Promise((r) => setTimeout(r, DRAIN_MS));
  // Les flux de changements (SSE) ne se terminent jamais d'eux-mêmes : fermés proprement avant server.close().
  await handler.close?.();
  server.closeIdleConnections?.();
  server.close(async () => {
    await socle.close();
    process.exit(0);
  });
  setTimeout(() => server.closeAllConnections?.(), 8000).unref();
}
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));
process.on('unhandledRejection', (err) => {
  logEvent('error', 'server.unhandled_rejection', { instanceId: handler.instanceId, message: err?.message ?? String(err) });
});
process.on('uncaughtException', (err) => {
  logEvent('error', 'server.uncaught_exception', { instanceId: handler.instanceId, message: err?.message ?? String(err) });
  void stop('uncaughtException');
});
