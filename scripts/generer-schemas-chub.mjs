#!/usr/bin/env node
// Auto-publie les artefacts JSON Schema (Draft 2020-12) et OpenAPI 3.1.0 de 100 % du catalogue CHUB
// dans `api/generated/chub-schemas.json` et `api/generated/chub-openapi.json`.
//
// Usage :
//   node scripts/generer-schemas-chub.mjs             écrit les deux spécifications dans api/generated/
//   node scripts/generer-schemas-chub.mjs --verifier  valide l'intégrité des schémas sans écrire (code 1 si anomalie)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { lireChampsChub } from '../api/src/produit/chub-champs.mjs';
import { CHUB_CONTEXTE_CLES_AUTORISEES, CHUB_PROTOCOL_VERSION } from '../api/src/moteur/m_services/m_chub_bus.mjs';
import {
  CHUB_JSON_SCHEMA_DIALECT,
  CHUB_OPENAPI_VERSION,
  construireBundleSchemas,
  construireOpenApiChub,
} from '../api/src/moteur/m_services/m_chub_schemas.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_SCHEMAS = join(ROOT, 'api/generated/chub-schemas.json');
const OUT_OPENAPI = join(ROOT, 'api/generated/chub-openapi.json');
const VERIFIER = process.argv.includes('--verifier');

export function construireArtefactsSchemas() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const champs = lireChampsChub();
  const bundle = construireBundleSchemas({
    entries: CHUB_CATALOGUE,
    champs,
    clesAutorisees: CHUB_CONTEXTE_CLES_AUTORISEES,
    protocole: CHUB_PROTOCOL_VERSION,
  });
  const openapi = construireOpenApiChub({
    entries: CHUB_CATALOGUE,
    champs,
    clesAutorisees: CHUB_CONTEXTE_CLES_AUTORISEES,
    protocole: CHUB_PROTOCOL_VERSION,
    info: {
      title: 'RJS Forecast — CHUB API',
      version: pkg.version,
      description: 'Spécification OpenAPI 3.1.0 auto-publiée depuis CHUB_CATALOGUE et les contrats de champs CHUB.',
    },
  });
  return { bundle, openapi };
}

export function verifierArtefactsSchemas({ bundle, openapi }) {
  const anomalies = [];
  if (bundle.$schema !== CHUB_JSON_SCHEMA_DIALECT) anomalies.push(`Dialecte JSON Schema invalide : ${bundle.$schema}`);
  if (bundle.total !== CHUB_CATALOGUE.length) anomalies.push(`Total schémas (${bundle.total}) ≠ catalogue (${CHUB_CATALOGUE.length})`);
  if (openapi.openapi !== CHUB_OPENAPI_VERSION) anomalies.push(`Version OpenAPI invalide : ${openapi.openapi}`);
  if (openapi['x-chub-total'] !== CHUB_CATALOGUE.length) anomalies.push(`Total OpenAPI (${openapi['x-chub-total']}) ≠ catalogue (${CHUB_CATALOGUE.length})`);
  for (const entry of CHUB_CATALOGUE) {
    if (!bundle.schemas[entry.demande]) anomalies.push(`Schéma absent du bundle : ${entry.demande}`);
    if (!openapi['x-chub-demandes'][entry.demande]) anomalies.push(`Demande absente d’OpenAPI : ${entry.demande}`);
  }
  return anomalies;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { bundle, openapi } = construireArtefactsSchemas();
  const anomalies = verifierArtefactsSchemas({ bundle, openapi });
  if (anomalies.length) {
    console.error(`✗ Schémas CHUB invalides (${anomalies.length}) :\n- ${anomalies.join('\n- ')}`);
    process.exit(1);
  }
  if (VERIFIER) {
    console.log(`✓ Schémas JSON Schema 2020-12 & OpenAPI 3.1.0 valides (${bundle.total} demandes).`);
  } else {
    mkdirSync(dirname(OUT_SCHEMAS), { recursive: true });
    writeFileSync(OUT_SCHEMAS, JSON.stringify(bundle, null, 2) + '\n', 'utf8');
    writeFileSync(OUT_OPENAPI, JSON.stringify(openapi, null, 2) + '\n', 'utf8');
    console.log(`✓ Schémas CHUB publiés : ${OUT_SCHEMAS} et ${OUT_OPENAPI} (${bundle.total} demandes).`);
  }
}
