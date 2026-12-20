import { lancerEssais } from './essais-api.mjs';

const resultat = await lancerEssais({ fichiers: process.argv.slice(2) });
process.exitCode = resultat.status ?? 1;
