#!/usr/bin/env node
// Runs one CHUB of the topology with its complete stack: `node scripts/serveur-chub.mjs --chub=<id> [--replica=<n>]`.
// Principal or not, every CHUB runs the same code; only its database, schema, port and lot of applications differ.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { modulesForChub } from '../api/src/modules/chub-modules.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { demarrerServeurJambe1 } from './serveur-jambe1.mjs';

/** @param {{ chub: object, replica?: number } & Record<string, any>} options `chub`: an entry of `topologie.chubs`. */
export function startChub({ chub, replica = 1, port = chub.port + replica - 1, pgUrl = process.env[chub.pgUrlEnv], ...rest }) {
  if (!pgUrl) throw new Error(`CHUB « ${chub.id} » : la variable ${chub.pgUrlEnv} (adresse de sa base) manque.`);
  return demarrerServeurJambe1({
    chub,
    pgUrl,
    schema: chub.schema,
    port,
    modeLivraison: chub.delivery,
    modules: modulesForChub(chub),
    ...rest,
  });
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  loadSiteConfig();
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
