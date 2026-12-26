#!/usr/bin/env node
// Empaqueteur autonome des deux moteurs RJS Forecast en paquets npm indépendants et hermétiques :
//   - @rjs/moteur-site        (Moteur M_ : base-de-donnees/moteur + api/src/moteur + shared/moteur)
//   - @rjs/moteur-financement (Moteur F_ : f_moteur/api + f_moteur/base-de-donnees + f_moteur/shared)
//
// Zéro code mutualisé entre les deux paquets : chaque paquet sort d'un bloc avec son package.json,
// ses exports ESM stricts et son unique dépendance runtime (`pg`).
//
// Usage :
//   npm run moteurs:empaqueter                       construit les 2 paquets dans .livraison/moteurs/
//   npm run moteurs:empaqueter -- --tarballs         produit aussi les archives .tgz via npm pack
//   npm run moteurs:empaqueter -- --verifier         construit en /tmp et vérifie l'isolation hermétique
//   npm run moteurs:empaqueter -- --sortie <dossier> choisit le dossier de destination
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { M_ENGINE_VERSION } from '../api/src/moteur/m_manifeste_moteur.mjs';
import { F_ENGINE_VERSION } from '../f_moteur/shared/f_manifest.mjs';

/** Versions des deux moteurs autonomes, exposées pour l'inventaire SBOM sans multiplier les appelants directs. */
export const VERSIONS_MOTEURS = Object.freeze({
  site: M_ENGINE_VERSION,
  financement: F_ENGINE_VERSION,
});

const ROOT = resolve(import.meta.dirname, '..');

function lireVersionPg() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  return pkg.dependencies?.pg ?? '^8.23.1';
}

function listerFichiers(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.DS_Store' || e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) listerFichiers(p, acc);
    else acc.push(p);
  }
  return acc;
}

function filtrerCopieSite(src) {
  return !src.endsWith('.DS_Store')
    && !src.endsWith('/base-de-donnees/moteur/m_installer.mjs')
    && !src.endsWith('/base-de-donnees/moteur/m_base_essai.mjs');
}

function filtrerCopie(src) {
  return !src.endsWith('.DS_Store');
}

/** Construit le paquet autonome `@rjs/moteur-site` dans `dest`. */
export function empaqueterMoteurSite(dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const rel of ['base-de-donnees/moteur', 'api/src/moteur', 'shared/moteur']) {
    const cible = join(dest, rel);
    mkdirSync(dirname(cible), { recursive: true });
    cpSync(join(ROOT, rel), cible, { recursive: true, filter: filtrerCopieSite });
  }
  const pgVersion = lireVersionPg();
  const manifest = {
    name: '@rjs/moteur-site',
    version: M_ENGINE_VERSION,
    description: 'Moteur du site RJS Forecast (M_ / m_shell / M_EXT_) — cœur PostgreSQL 17 et enveloppe JS autonome.',
    type: 'module',
    license: 'UNLICENSED',
    private: true,
    engines: { node: '>=22.0.0' },
    exports: {
      '.': './api/src/moteur/m_index.mjs',
      './autonome': './base-de-donnees/moteur/m_autonome.mjs',
      './manifeste': './api/src/moteur/m_manifeste_moteur.mjs',
      './http': './api/src/moteur/m_services/m_http.mjs',
      './chub': './api/src/moteur/m_services/m_chub_bus.mjs',
      './chub-client': './api/src/moteur/m_services/m_chub_client.mjs',
      './chub-schemas': './api/src/moteur/m_services/m_chub_schemas.mjs',
      './shared/*': './shared/moteur/*.mjs',
    },
    dependencies: { pg: pgVersion },
    files: ['base-de-donnees/moteur', 'api/src/moteur', 'shared/moteur', 'README.md'],
  };
  writeFileSync(join(dest, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  writeFileSync(
    join(dest, 'README.md'),
    `# @rjs/moteur-site (${M_ENGINE_VERSION})\n\nPaquet autonome du Moteur du site RJS Forecast (\`M_\` / \`m_shell\` / \`M_EXT_\`).\n\n## Points d'entrée\n- \`@rjs/moteur-site/autonome\` : \`m_installerAutonome\`, \`m_rechargerDepuis\`, \`m_desinstallerAutonome\`\n- \`@rjs/moteur-site\` : \`createSocle\` / \`m_creerMoteur\`\n- \`@rjs/moteur-site/chub\` & \`@rjs/moteur-site/chub-client\` : bus et client CHUB\n`,
    'utf8',
  );
  return { dir: dest, manifest, fichiers: listerFichiers(dest).length };
}

/** Construit le paquet autonome `@rjs/moteur-financement` dans `dest`. */
export function empaqueterMoteurFinancement(dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const rel of ['api', 'base-de-donnees', 'shared']) {
    const cible = join(dest, rel);
    mkdirSync(dirname(cible), { recursive: true });
    cpSync(join(ROOT, 'f_moteur', rel), cible, { recursive: true, filter: filtrerCopie });
  }
  const pgVersion = lireVersionPg();
  const manifest = {
    name: '@rjs/moteur-financement',
    version: F_ENGINE_VERSION,
    description: 'Moteur de Financement RJS Forecast — moteur PostgreSQL 17 autonome pour enveloppes et allocations.',
    type: 'module',
    license: 'UNLICENSED',
    private: true,
    engines: { node: '>=22.0.0' },
    exports: {
      '.': './api/f_engine.mjs',
      './installer': './base-de-donnees/f_installer.mjs',
      './assembly': './shared/f_assembly.mjs',
      './manifest': './shared/f_manifest.mjs',
      './names': './base-de-donnees/f_names.mjs',
      './script': './base-de-donnees/f_script.mjs',
    },
    dependencies: { pg: pgVersion },
    files: ['api', 'base-de-donnees', 'shared', 'README.md'],
  };
  writeFileSync(join(dest, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  writeFileSync(
    join(dest, 'README.md'),
    `# @rjs/moteur-financement (${F_ENGINE_VERSION})\n\nPaquet autonome du Moteur de Financement RJS Forecast.\n\n## Points d'entrée\n- \`@rjs/moteur-financement/assembly\` : \`f_assemble\`\n- \`@rjs/moteur-financement/installer\` : \`f_install\`, \`f_uninstall\`\n- \`@rjs/moteur-financement\` : \`f_createEngine\`\n`,
    'utf8',
  );
  return { dir: dest, manifest, fichiers: listerFichiers(dest).length };
}

/** Vérifie qu'aucun import relatif d'un paquet ne s'échappe hors du paquet et qu'aucune fuite M_ ↔ F_ n'existe. */
export function verifierIsolationPaquet(dir, { nom, motifsInterdits = [] }) {
  const anomalies = [];
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    if (String(target).includes('*')) continue;
    if (!existsSync(join(dir, target))) anomalies.push(`${nom} : export ${subpath} introuvable (${target})`);
  }
  const importRe = /(?:^\s*(?:import|export)\b[^;\n]*?\bfrom\s*|^\s*import\s*|\bimport\s*\()\s*['"](\.[^'"]+)['"]/gm;
  for (const fichier of listerFichiers(dir)) {
    if (!fichier.endsWith('.mjs')) continue;
    const rel = relative(dir, fichier);
    const sansCommentaires = readFileSync(fichier, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const m of sansCommentaires.matchAll(importRe)) {
      const resolu = resolve(dirname(fichier), m[1]);
      if (!resolu.startsWith(dir + '/') && resolu !== dir) {
        anomalies.push(`${nom} : import hors paquet dans ${rel} → ${m[1]}`);
      } else if (!existsSync(resolu)) {
        anomalies.push(`${nom} : import cassé dans ${rel} → ${m[1]}`);
      }
      for (const { label, re } of motifsInterdits) {
        if (re.test(m[1])) anomalies.push(`${nom} : import interdit (${label}) dans ${rel} → ${m[1]}`);
      }
    }
  }
  return anomalies;
}

/** Empaquète les deux moteurs, vérifie leur isolation hermétique, et produit optionnellement les tarballs `.tgz`. */
export function empaqueterTousLesMoteurs({ sortie, tarballs = false } = {}) {
  const dirSite = join(sortie, 'moteur-site');
  const dirFin = join(sortie, 'moteur-financement');
  const site = empaqueterMoteurSite(dirSite);
  const fin = empaqueterMoteurFinancement(dirFin);

  const anomalies = [
    ...verifierIsolationPaquet(dirSite, {
      nom: '@rjs/moteur-site',
      motifsInterdits: [{ label: 'f_moteur', re: /\bf_moteur\b|\/f_engine\.mjs/ }],
    }),
    ...verifierIsolationPaquet(dirFin, {
      nom: '@rjs/moteur-financement',
      motifsInterdits: [{ label: 'moteur M_', re: /\/m_index\.mjs|\/m_autonome\.mjs|base-de-donnees\/moteur/ }],
    }),
  ];
  if (anomalies.length) {
    throw new Error(`Isolation des paquets moteurs rompue :\n- ${anomalies.join('\n- ')}`);
  }

  const archives = [];
  if (tarballs) {
    const dirTarballs = join(sortie, 'tarballs');
    mkdirSync(dirTarballs, { recursive: true });
    for (const dir of [dirSite, dirFin]) {
      const out = execFileSync('npm', ['pack', '--pack-destination', dirTarballs], { cwd: dir, encoding: 'utf8' }).trim();
      archives.push(join(dirTarballs, out.split('\n').pop().trim()));
    }
  }
  return { site, fin, archives };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const verifier = process.argv.includes('--verifier');
  const tarballs = process.argv.includes('--tarballs');
  const idxSortie = process.argv.indexOf('--sortie');
  const sortie = verifier
    ? mkdtempSync(join(tmpdir(), 'rjs-moteurs-pkg-'))
    : idxSortie > 0 && process.argv[idxSortie + 1]
      ? resolve(process.argv[idxSortie + 1])
      : join(ROOT, '.livraison/moteurs');
  try {
    const res = empaqueterTousLesMoteurs({ sortie, tarballs });
    console.log(`✓ @rjs/moteur-site (${res.site.manifest.version}) : ${res.site.fichiers} fichiers, 0 import hors paquet, 0 lien moteur financement.`);
    console.log(`✓ @rjs/moteur-financement (${res.fin.manifest.version}) : ${res.fin.fichiers} fichiers, 0 import hors paquet, 0 lien moteur site.`);
    if (res.archives.length) console.log(`✓ Tarballs générés :\n  - ${res.archives.join('\n  - ')}`);
  } finally {
    if (verifier) rmSync(sortie, { recursive: true, force: true });
  }
}
