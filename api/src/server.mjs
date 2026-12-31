// API du socle : un serveur HTTP autour de la couche HTTP (http.mjs). Aucune règle métier ici.
//   SOCLE_AUTH=local|required    connexion exigée ou non (local par défaut, sur le poste de travail)
//   SOCLE_PG_URL                  adresse de la base PostgreSQL (obligatoire)
//   SOCLE_HOST                    adresse d'écoute : le poste seul (localhost) par défaut en mode local, toutes les
//                                 interfaces (0.0.0.0) en connexion exigée ; à fixer derrière un proxy
//   SOCLE_BODY_LIMIT              taille maximale d'un corps de requête, en octets (1 Mo par défaut)
//   SOCLE_ALLOWED_HOSTS / SOCLE_ALLOWED_ORIGINS  domaine(s) du site en ligne (voir http.mjs, docs/DEPLOIEMENT.md)
//   SOCLE_TRUST_PROXY=1           derrière un proxy d'hébergement : l'adresse du client est lue dans X-Forwarded-For
// Arrêt propre (SIGTERM, SIGINT) : plus de nouvelle requête, celles en cours se terminent, puis la base est fermée.
import { createServer } from 'node:http';
import { loadSiteConfig, SITE_CONFIG } from './config.mjs';
import { memeBase } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

// Configuration du site (api/data/site.env), lue AVANT tout import métier/socle (REV-04) : les variables
// SOCLE_MANIFEST_PATH, SOCLE_USE_MANIFEST, SOCLE_BODY_LIMIT, SOCLE_PARTITION_CACHE sont disponibles dès l'init.
const siteConfig = loadSiteConfig();

// Garde-fou : la réinitialisation de recette efface toutes les données. Elle est refusée quand la base est celle du
// site (même hôte, port et nom que SOCLE_PG_URL de api/data/site.env) : un test ne doit jamais l'effacer.
if (process.env.J1_ENABLE_RECETTE_RESET === '1' && (!process.env.SOCLE_PG_URL || memeBase(process.env.SOCLE_PG_URL, siteConfig.SOCLE_PG_URL))) {
  console.error(`\n✖ Réinitialisation de recette refusée : la base est celle du site réel (${SITE_CONFIG}) ou n'est pas précisée.\n  Lancez les tests et les jeux d'essai sur une base d'essai (SOCLE_PG_URL_ESSAIS, voir m_moteur/base-de-donnees/m_test_database.mjs).\n`);
  process.exit(1);
}

const [{ createSocle }, { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES, SOCLE_MODULES_JAMBE2_AUTONOME }, { filtrerModulesJambe2 }, { createHttpHandler }, { logEvent }, { schemasExploitationDe }] = await Promise.all([
  import('../../m_moteur/api/m_index.mjs'),
  import('./modules/index.mjs'),
  import('./modules/exploitation/index.mjs'),
  import('../../m_moteur/api/m_services/m_http.mjs'),
  import('../../m_moteur/api/m_services/m_journal_log.mjs'),
  import('../../base-de-donnees/installation/programme-exploitation.mjs'),
]);

const PORT = Number(process.env.J1_API_PORT ?? 3410);
const SOCLE_MODE = process.env.SOCLE_MODE || 'complet';
if (!['complet', 'jambe2-seule'].includes(SOCLE_MODE)) {
  console.error(`✖ SOCLE_MODE inconnu : « ${SOCLE_MODE} » (attendu : complet | jambe2-seule).`);
  process.exit(1);
}
const jambe2Seule = SOCLE_MODE === 'jambe2-seule';

let socle;
const moteursSecondaires = {};
if (jambe2Seule) {
  // Mode autonome Jambe 2 : la Jambe 1 est coupée temporairement ; seul le Moteur #2 ("Program" + "Operations"
  // + lien fort vers l'unique Moteur de Financement F_ "Financement") est monté et sert 100 % du trafic.
  const { program: schemaProgram } = schemasExploitationDe('public');
  const pgUrlExp = process.env.SOCLE_PG_URL_EXP || process.env.SOCLE_PG_URL;
  socle = await createSocle({
    pgUrl: pgUrlExp,
    schema: process.env.SOCLE_PG_SCHEMA_EXP || schemaProgram,
    modules: filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME),
    faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  });
  socle.config = { recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1', startedAt: new Date().toISOString(), mode: SOCLE_MODE };
} else {
  socle = await createSocle({
    modules: SOCLE_MODULES,
    faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
  });
  socle.config = { recetteReset: process.env.J1_ENABLE_RECETTE_RESET === '1', startedAt: new Date().toISOString(), mode: SOCLE_MODE };

  // Moteur #2 (Pilotage Programme & Exploitation sur "Program" + "Operations", ou URL dédiée SOCLE_PG_URL_EXP).
  const modulesExp = filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation ?? []);
  if (modulesExp.length) {
    const { program: schemaProgram } = schemasExploitationDe(socle.schema || 'public');
    const pgUrlExp = process.env.SOCLE_PG_URL_EXP || process.env.SOCLE_PG_URL;
    try {
      moteursSecondaires.exploitation = await createSocle({
        pgUrl: pgUrlExp,
        schema: schemaProgram,
        modules: modulesExp,
        faultInjection: process.env.J1_ENABLE_FAULT_INJECTION === '1',
      });
    } catch (err) {
      logEvent('warn', 'server.moteur_secondaire_indisponible', { moteur: 'exploitation', schema: schemaProgram, message: err instanceof Error ? err.message : String(err) });
    }
  }
}

const authMode = process.env.SOCLE_AUTH || 'local';
const HOST = process.env.SOCLE_HOST || (authMode === 'required' ? '0.0.0.0' : 'localhost');
const handler = createHttpHandler(socle, {
  authMode,
  moteurs: moteursSecondaires,
  ...(jambe2Seule ? { moteurUnique: 'exploitation' } : {}),
});
const server = createServer(handler);
// Timeouts compatibles avec les proxys inverses (nginx/Caddy/ALB : keep-alive 60 s) pour éviter les 502 intermittents.
server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
server.requestTimeout = Number(process.env.SOCLE_REQUEST_TIMEOUT_MS) || 60000;

const engineId = socle.store.engine.constructor.id;
const where = 'base PostgreSQL (SOCLE_PG_URL)';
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
    for (const s of Object.values(moteursSecondaires)) await s.close().catch(() => {});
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
