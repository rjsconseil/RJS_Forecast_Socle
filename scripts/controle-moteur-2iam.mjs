#!/usr/bin/env node
// Garde-fou statique bloquant du Moteur 2IAM (`2m_moteur/`) sur le dépôt Forecast.
// Vérifie les 7 règles d'étanchéité de la boîte noire `2m_moteur/` + la discipline côté hôte.
//
// Usage :
//   node scripts/controle-moteur-2iam.mjs [--verifier]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _2m_controlSources } from '../2m_moteur/2m_control.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Mots strictement spécifiques à l'hôte Forecast qui ne doivent JAMAIS pénétrer dans `2m_moteur/`. */
export const CONTROLE_MOTEUR_2IAM = {
  root: ROOT,
  folders: ['m_moteur', 'base-de-donnees', 'api/src', 'shared', 'scripts', 'web/src'],
  callers: [
    'scripts/controle-moteur-2iam.mjs',
    'scripts/bench-moteur-2iam-l01.mjs',
    'scripts/capturer-iso-2iam.mjs',
    'base-de-donnees/installation/moteur-2iam.mjs',
    'api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs',
  ],
  ignored: ['sauvegardes', 'contenus', '.angular'],
  hostWords: /\b(?:Forecast|CHUB|Angular|RJSF|Financement|Operations|rjs)\b|(?<![\w$])(?:PRG|EP|CL|MP|MQ|MB|PT|FN|REG|SY|AA)_[A-Za-z]\w*|\/bpm-astra\b|\/mon-projet-de-vie\b/i,
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rapport = _2m_controlSources(CONTROLE_MOTEUR_2IAM);
  console.log(
    `Contrôle du Moteur 2IAM (2m_moteur/) : ${rapport.engineFiles} fichier(s) moteur, ${rapport.hostFiles} fichier(s) hôte, ${rapport.problems.length} anomalie(s).`,
  );
  for (const p of rapport.problems) console.error(`✖ ${p}`);
  if (rapport.problems.length) process.exit(1);
}
