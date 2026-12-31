#!/usr/bin/env node
// Runs one CHUB of the topology with its complete stack: `node scripts/serveur-chub.mjs --chub=<id> [--replica=<n>]`.
// Principal or not, every CHUB runs the same code; only its database, schema, port and lot of applications differ.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { modulesForChub } from './chub-modules.mjs';
import { resolveChubSessionSecrets } from '../shared/exploitation/chubs.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { demarrerServeurJambe1 } from './serveur-jambe1.mjs';

/** @param {{ chub: object, replica?: number } & Record<string, any>} options `chub`: an entry of `topologie.chubs`. */
export function startChub({ chub, replica = 1, port = chub.port + replica - 1, pgUrl = process.env[chub.pgUrlEnv], sessionSecret = null, previousSessionSecret = undefined, ...rest }) {
  if (!pgUrl) throw new Error(`CHUB « ${chub.id} » : la variable ${chub.pgUrlEnv} (adresse de sa base) manque.`);
  const authMode = rest.authMode ?? (process.env.SOCLE_AUTH || 'local');
  const resolved = sessionSecret !== null
    ? { sessionSecret, previousSessionSecret: previousSessionSecret ?? null }
    : resolveChubSessionSecrets(chub, { env: rest.env ?? process.env, shared: authMode === 'required' });
  const effectiveChub = Number(chub.replicas ?? 1) > 1
    ? { ...chub, chubId: `${chub.chubId}#${replica}` }
    : chub;
  return demarrerServeurJambe1({
    chub: effectiveChub,
    pgUrl,
    schema: chub.schema,
    port,
    modeLivraison: chub.delivery,
    modules: modulesForChub(chub),
    sessionSecret: resolved.sessionSecret,
    previousSessionSecret: previousSessionSecret !== undefined ? previousSessionSecret : resolved.previousSessionSecret,
    ...rest,
  });
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  loadSiteConfig();
  if (process.env.SOCLE_M_RUNS_MODE === undefined) process.env.SOCLE_M_RUNS_MODE = 'writes';
  const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const chub = chargerTopologie().chubs.find((c) => c.id === option('chub'));
  if (!chub) {
    console.error(`\n✖ CHUB inconnu : « ${option('chub') ?? ''} ». Utilisation : node scripts/serveur-chub.mjs --chub=<id> [--replica=<n>]\n`);
    process.exit(1);
  }
  const server = await startChub({ chub, replica: Number(option('replica') ?? 1) });
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, async () => {
      setTimeout(() => process.exit(1), 10000).unref();
      await server.close();
      process.exit(0);
    });
  }
}
