#!/usr/bin/env node
// Générateur de nomenclature logicielle CycloneDX 1.5 (SBOM) zéro-dépendance pour RJS Forecast.
// Inventorie le produit principal, les 3 paquets internes (@rjs/moteur-site, @rjs/moteur-financement,
// @rjs/forecast-chub-sdk) et l'ensemble des dépendances verrouillées (racine API + web Angular).
//
// Usage :
//   npm run sbom:generer                       écrit .livraison/sbom-cyclonedx-1.5.json
//   npm run sbom:generer -- --sortie <chemin>  écrit vers le chemin demandé
//   npm run sbom:generer -- --verifier         génère en mémoire et valide le schéma CycloneDX 1.5
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { VERSIONS_MOTEURS } from './empaqueter-moteurs.mjs';
import { CHUB_PROTOCOL_VERSION } from '../api/src/moteur/m_services/m_chub_bus.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DEFAULT_OUT = join(ROOT, '.livraison/sbom-cyclonedx-1.5.json');

function purlNpm(nom, version) {
  const enc = nom.startsWith('@') ? `%40${nom.slice(1)}` : nom;
  return `pkg:npm/${enc}@${encodeURIComponent(version)}`;
}

function convertirIntegrite(integrity) {
  if (typeof integrity !== 'string' || !integrity.includes('-')) return [];
  const [algoBrut, b64] = integrity.split('-', 2);
  const mapAlgo = { sha512: 'SHA-512', sha384: 'SHA-384', sha256: 'SHA-256', sha1: 'SHA-1' };
  const alg = mapAlgo[algoBrut.toLowerCase()];
  if (!alg || !b64) return [];
  try {
    return [{ alg, content: Buffer.from(b64, 'base64').toString('hex') }];
  } catch {
    return [];
  }
}

function nomDepuisCleLock(cle) {
  const idx = cle.lastIndexOf('node_modules/');
  return idx >= 0 ? cle.slice(idx + 'node_modules/'.length) : cle;
}

function lireDependancesLock(cheminLock, espace) {
  if (!existsSync(cheminLock)) return [];
  const lock = JSON.parse(readFileSync(cheminLock, 'utf8'));
  const packages = lock.packages ?? {};
  const parRef = new Map();
  for (const [cle, info] of Object.entries(packages)) {
    if (!cle || cle === '' || !info?.version) continue;
    const nom = info.name || nomDepuisCleLock(cle);
    if (!nom || nom.startsWith('.')) continue;
    const portee = info.dev ? 'dev' : info.optional ? 'optional' : 'runtime';
    const ref = `${espace}:${nom}@${info.version}`;
    if (parRef.has(ref)) continue;
    const hashes = convertirIntegrite(info.integrity);
    const composant = {
      type: 'library',
      'bom-ref': ref,
      name: nom,
      version: String(info.version),
      scope: portee === 'optional' ? 'optional' : 'required',
      purl: purlNpm(nom, String(info.version)),
      ...(hashes.length ? { hashes } : {}),
      ...(info.license ? { licenses: [{ license: { id: String(info.license) } }] } : {}),
      properties: [
        { name: 'rjs:workspace', value: espace },
        { name: 'rjs:portee', value: portee },
      ],
    };
    parRef.set(ref, composant);
  }
  return [...parRef.values()];
}

/** Construit un document SBOM conforme CycloneDX 1.5 en mémoire. */
export function genererSbom({ horodatage = new Date().toISOString(), deterministe = false } = {}) {
  const pkgRoot = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const pkgWeb = JSON.parse(readFileSync(join(ROOT, 'web/package.json'), 'utf8'));

  const internes = [
    {
      type: 'library',
      'bom-ref': `interne:@rjs/moteur-site@${VERSIONS_MOTEURS.site}`,
      name: '@rjs/moteur-site',
      version: VERSIONS_MOTEURS.site,
      scope: 'required',
      description: 'Moteur du site RJS Forecast — cœur PostgreSQL 17 et enveloppe JS autonome.',
      purl: purlNpm('@rjs/moteur-site', VERSIONS_MOTEURS.site),
      properties: [
        { name: 'rjs:workspace', value: 'interne' },
        { name: 'rjs:portee', value: 'runtime' },
        { name: 'rjs:extraction', value: 'boite-noire' },
      ],
    },
    {
      type: 'library',
      'bom-ref': `interne:@rjs/moteur-financement@${VERSIONS_MOTEURS.financement}`,
      name: '@rjs/moteur-financement',
      version: VERSIONS_MOTEURS.financement,
      scope: 'required',
      description: 'Moteur de Financement RJS Forecast — moteur PostgreSQL 17 autonome pour enveloppes.',
      purl: purlNpm('@rjs/moteur-financement', VERSIONS_MOTEURS.financement),
      properties: [
        { name: 'rjs:workspace', value: 'interne' },
        { name: 'rjs:portee', value: 'runtime' },
        { name: 'rjs:extraction', value: 'boite-noire' },
      ],
    },
    {
      type: 'library',
      'bom-ref': `interne:@rjs/forecast-chub-sdk@${pkgRoot.version}`,
      name: '@rjs/forecast-chub-sdk',
      version: pkgRoot.version,
      scope: 'required',
      description: `SDK client CHUB zéro-dépendance (protocole ${CHUB_PROTOCOL_VERSION}).`,
      purl: purlNpm('@rjs/forecast-chub-sdk', pkgRoot.version),
      properties: [
        { name: 'rjs:workspace', value: 'interne' },
        { name: 'rjs:portee', value: 'runtime' },
        { name: 'rjs:protocole-chub', value: CHUB_PROTOCOL_VERSION },
      ],
    },
  ];

  const depsRacine = lireDependancesLock(join(ROOT, 'package-lock.json'), 'racine');
  const depsWeb = lireDependancesLock(join(ROOT, 'web/package-lock.json'), 'web');
  const components = [...internes, ...depsRacine, ...depsWeb].sort((a, b) => a['bom-ref'].localeCompare(b['bom-ref'], 'en'));

  const empreinte = createHash('sha256')
    .update(JSON.stringify(components.map((c) => c['bom-ref'])))
    .digest('hex')
    .slice(0, 32);
  const serialNumber = deterministe
    ? `urn:uuid:${empreinte.slice(0, 8)}-${empreinte.slice(8, 12)}-4${empreinte.slice(13, 16)}-8${empreinte.slice(17, 20)}-${empreinte.slice(20, 32)}`
    : `urn:uuid:${randomUUID()}`;

  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber,
    version: 1,
    metadata: {
      timestamp: horodatage,
      tools: {
        components: [
          {
            type: 'application',
            name: 'rjs-generer-sbom',
            version: pkgRoot.version,
          },
        ],
      },
      component: {
        type: 'application',
        'bom-ref': `rjs-forecast-socle@${pkgRoot.version}`,
        name: pkgRoot.name,
        version: pkgRoot.version,
        description: pkgRoot.description,
        purl: purlNpm(pkgRoot.name, pkgRoot.version),
        properties: [
          { name: 'rjs:moteur-site', value: VERSIONS_MOTEURS.site },
          { name: 'rjs:moteur-financement', value: VERSIONS_MOTEURS.financement },
          { name: 'rjs:chub-protocole', value: CHUB_PROTOCOL_VERSION },
          { name: 'rjs:web-angular', value: pkgWeb.dependencies?.['@angular/core'] ?? 'inconnu' },
          { name: 'rjs:node-requis', value: pkgRoot.engines?.node ?? '>=22' },
        ],
      },
    },
    components,
    dependencies: [
      {
        ref: `rjs-forecast-socle@${pkgRoot.version}`,
        dependsOn: [
          ...internes.map((c) => c['bom-ref']),
          ...depsRacine.filter((c) => c.properties.some((p) => p.name === 'rjs:portee' && p.value === 'runtime')).map((c) => c['bom-ref']),
        ],
      },
    ],
  };
}

/** Valide la structure CycloneDX 1.5 et la présence des composants attendus. */
export function verifierSbom(bom) {
  const erreurs = [];
  if (bom?.bomFormat !== 'CycloneDX') erreurs.push('bomFormat doit valoir "CycloneDX".');
  if (bom?.specVersion !== '1.5') erreurs.push('specVersion doit valoir "1.5".');
  if (!/^urn:uuid:[0-9a-f-]{36}$/i.test(String(bom?.serialNumber ?? ''))) erreurs.push('serialNumber URN UUID invalide.');
  if (bom?.metadata?.component?.name !== 'rjs-forecast-socle') erreurs.push('Composant racine rjs-forecast-socle absent.');
  if (!Array.isArray(bom?.components) || bom.components.length === 0) {
    erreurs.push('Liste components vide.');
    return { ok: false, erreurs, resume: { total: 0, internes: 0, racine: 0, web: 0 } };
  }

  const refs = new Set();
  const noms = new Set();
  let internes = 0;
  let racine = 0;
  let web = 0;
  for (const c of bom.components) {
    if (!c['bom-ref'] || !c.name || !c.version || !c.purl || !c.type) {
      erreurs.push(`Composant incomplet : ${JSON.stringify(c?.name ?? c)}`);
    }
    if (refs.has(c['bom-ref'])) erreurs.push(`bom-ref dupliqué : ${c['bom-ref']}`);
    refs.add(c['bom-ref']);
    noms.add(c.name);
    const ws = c.properties?.find((p) => p.name === 'rjs:workspace')?.value;
    if (ws === 'interne') internes += 1;
    else if (ws === 'racine') racine += 1;
    else if (ws === 'web') web += 1;
  }

  for (const requis of ['@rjs/moteur-site', '@rjs/moteur-financement', '@rjs/forecast-chub-sdk', 'pg']) {
    if (!noms.has(requis)) erreurs.push(`Composant obligatoire absent du SBOM : ${requis}`);
  }
  return { ok: erreurs.length === 0, erreurs, resume: { total: bom.components.length, internes, racine, web } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const verifier = process.argv.includes('--verifier');
  const idxSortie = process.argv.indexOf('--sortie');
  const sortie = idxSortie > 0 && process.argv[idxSortie + 1] ? resolve(process.argv[idxSortie + 1]) : DEFAULT_OUT;
  const bom = genererSbom({ deterministe: verifier });
  const bilan = verifierSbom(bom);
  if (!bilan.ok) {
    console.error('✗ SBOM CycloneDX 1.5 invalide :');
    for (const e of bilan.erreurs) console.error(`  - ${e}`);
    process.exit(1);
  }
  if (verifier) {
    console.log(`✓ SBOM CycloneDX 1.5 conforme : ${bilan.resume.total} composants (${bilan.resume.internes} @rjs/* internes, ${bilan.resume.racine} racine, ${bilan.resume.web} web).`);
  } else {
    mkdirSync(dirname(sortie), { recursive: true });
    writeFileSync(sortie, JSON.stringify(bom, null, 2) + '\n', 'utf8');
    console.log(`✓ SBOM CycloneDX 1.5 écrit dans ${sortie} (${bilan.resume.total} composants).`);
  }
}
