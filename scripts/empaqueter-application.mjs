#!/usr/bin/env node
// Empaqueteur d'application N3 souveraine RJS Forecast (`npm run app:empaqueter`).
//
// Collecte de façon déterministe tous les fichiers appartenant à une application inscrite dans
// `shared/applications/<id>.json`, calcule l'empreinte SHA-256 de chaque fichier, détecte les
// cadres partagés requis (ex. `web/src/app/suite-cadre`) et génère un paquet autonome portable
// (`manifeste-app.json` + `fichiers/...` + archive `.tgz` optionnelle).
//
// Usage :
//   npm run app:empaqueter -- --id programme
//   npm run app:empaqueter -- --id programme --tarball
//   npm run app:empaqueter -- --id programme --verifier
//   npm run app:empaqueter -- --id financer --sortie /tmp/paquets
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { normaliserFiche } from '../m_moteur/shared/m_registrations.mjs';
import {
  construireCarteOutilDepuisFiche,
  PROTOCOLE_OUTILS_VERSION,
  PROTOCOLE_PAQUET_APP_SCHEMA,
} from '../shared/produit/protocole-outils.mjs';

const ROOT = resolve(import.meta.dirname, '..');

/** Chemins socle / partagés qui ne doivent jamais entrer dans le périmètre d'un paquet N3. */
const PREFIXES_PROTEGES = Object.freeze([
  'm_moteur/base-de-donnees/',
  'm_moteur/api/',
  'm_moteur/shared/',
  'web/src/app/suite-cadre/',
  'web/src/app/core/',
  'web/src/app/chub/',
  'web/src/app/platform/',
  'web/src/app/shared/',
  'web/src/app/home/',
  'web/src/app/admin/',
  'docs/Documentation_Officielle/',
]);

const DOSSIERS_CADRES_PARTAGES = Object.freeze([
  { id: 'suite-cadre', chemin: 'web/src/app/suite-cadre', motif: /['"]\.\.?\/(?:\.\.\/)*suite-cadre(?:\/|['"])/ },
]);

function versPosix(chemin) {
  return chemin.split(sep).join('/');
}

function sha256Fichier(cheminAbsolu) {
  return createHash('sha256').update(readFileSync(cheminAbsolu)).digest('hex');
}

function listerFichiersRecursif(dossierAbsolu, racine, acc) {
  if (!existsSync(dossierAbsolu)) return;
  for (const entree of readdirSync(dossierAbsolu, { withFileTypes: true })) {
    if (entree.name === '.DS_Store' || entree.name === 'node_modules') continue;
    const complet = join(dossierAbsolu, entree.name);
    if (entree.isDirectory()) {
      listerFichiersRecursif(complet, racine, acc);
    } else if (entree.isFile()) {
      acc.add(versPosix(relative(racine, complet)));
    }
  }
}

function cheminDepuisPiece(piece) {
  if (!piece || typeof piece !== 'string') return null;
  return piece.split('#')[0].trim() || null;
}

function verifierCheminSure(cheminRelatif) {
  const norm = versPosix(cheminRelatif).replace(/^\/+/, '');
  if (!norm || norm.includes('..') || norm.startsWith('/')) {
    throw new Error(`Chemin relatif interdit dans un paquet N3 : « ${cheminRelatif} ».`);
  }
  for (const protege of PREFIXES_PROTEGES) {
    if (norm.startsWith(protege)) {
      throw new Error(`Le fichier « ${norm} » appartient au socle protégé (${protege}) et ne peut pas entrer dans un paquet N3.`);
    }
  }
  return norm;
}

/** Lit la fiche `shared/applications/<id>.json` dans `racine` et la valide par `normaliserFiche`. */
export function chargerFicheApplication(id, { racine = ROOT } = {}) {
  const propre = String(id ?? '').trim().toLowerCase();
  if (!propre) throw new Error('Identifiant d’application (--id) obligatoire.');
  const relFiche = `shared/applications/${propre}.json`;
  const absFiche = join(racine, relFiche);
  if (!existsSync(absFiche)) {
    throw new Error(`Fiche d’application introuvable : ${relFiche}`);
  }
  const brute = JSON.parse(readFileSync(absFiche, 'utf8'));
  const fiche = normaliserFiche(brute, propre, relFiche);
  return { fiche, ficheBrute: brute, relFiche };
}

/**
 * Résout de manière déterministe l'ensemble des fichiers appartenant exclusivement à une application N3.
 * Retourne des chemins relatifs POSIX triés.
 */
export function collecterFichiersApplication(fiche, { racine = ROOT } = {}) {
  const ensemble = new Set();
  const ajouterFichier = (rel) => {
    const propre = cheminDepuisPiece(rel);
    if (!propre) return;
    const abs = join(racine, propre);
    if (existsSync(abs) && statSync(abs).isFile()) {
      ensemble.add(verifierCheminSure(propre));
    }
  };
  const ajouterDossierSiExclusif = (relDossier, prefixeParentAutorise) => {
    const norm = versPosix(relDossier).replace(/\/+$/, '');
    if (!norm.startsWith(prefixeParentAutorise) || norm === prefixeParentAutorise.replace(/\/$/, '')) return;
    const abs = join(racine, norm);
    if (existsSync(abs) && statSync(abs).isDirectory()) {
      const locaux = new Set();
      listerFichiersRecursif(abs, racine, locaux);
      for (const f of locaux) ensemble.add(verifierCheminSure(f));
    }
  };

  // 1. Fiche d'inscription
  ajouterFichier(fiche.fiche ?? `shared/applications/${fiche.id}.json`);

  // 2. Module serveur N3 (tout le dossier dédié `api/src/modules/<id>/`)
  ajouterFichier(fiche.module);
  ajouterDossierSiExclusif(dirname(fiche.module), 'api/src/modules/');

  // 3. Fichiers explicitement référencés par la fiche (demandes, états, calculs, champs, SQL, installation, essais)
  ajouterFichier(fiche.demandes);
  ajouterFichier(fiche.etats);
  ajouterFichier(fiche.champs);
  ajouterFichier(fiche.calculs?.fichier);
  for (const s of fiche.sql ?? []) ajouterFichier(s);
  for (const inst of fiche.installation ?? []) ajouterFichier(inst);
  for (const essai of Object.values(fiche.essais ?? {})) ajouterFichier(essai);

  // 4. Textes RJSF TM dédiés à l'application (`api/src/produit/textes/contenus/<id|code>/`)
  const slugsTextes = new Set([fiche.id, ...(fiche.interfaces ?? []).map((i) => i.code)]);
  for (const slug of slugsTextes) {
    ajouterDossierSiExclusif(`api/src/produit/textes/contenus/${slug}`, 'api/src/produit/textes/contenus/');
  }

  // 5. Interface Angular dédiée (tout le dossier `web/src/app/<dossierApp>/`)
  for (const iface of fiche.interfaces ?? []) {
    const sitePath = cheminDepuisPiece(iface.site);
    if (!sitePath) continue;
    ajouterFichier(sitePath);
    const dossierApp = versPosix(dirname(sitePath));
    // Remonte si le fichier `.application.ts` est directement sous `web/src/app/<app>/`
    const parties = dossierApp.split('/');
    if (parties.length >= 4 && parties.slice(0, 3).join('/') === 'web/src/app') {
      ajouterDossierSiExclusif(parties.slice(0, 4).join('/'), 'web/src/app/');
    }
  }

  return [...ensemble].sort((a, b) => a.localeCompare(b, 'en'));
}

/** Détecte les cadres partagés (ex. Cadre 1 `suite-cadre`) consommés par les fichiers front de l'application. */
export function detecterCadresPartages(fichiersRelatifs, { racine = ROOT } = {}) {
  const trouves = new Set();
  for (const rel of fichiersRelatifs) {
    if (!rel.startsWith('web/src/app/') || !rel.endsWith('.ts')) continue;
    const texte = readFileSync(join(racine, rel), 'utf8');
    for (const cadre of DOSSIERS_CADRES_PARTAGES) {
      if (cadre.motif.test(texte)) trouves.add(cadre.chemin);
    }
  }
  return [...trouves].sort();
}

function plageSemver(version, defaut = '1.3.0') {
  const propre = String(version ?? defaut).trim();
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(propre);
  if (!match) return `>=${defaut} <2.0.0`;
  const major = Number(match[1]);
  return `>=${match[1]}.${match[2]}.${match[3]} <${major + 1}.0.0`;
}

/**
 * Lit statiquement les services N2 déclarés (`servicesAppeles: [...]`) dans les sources de l'application,
 * sans jamais charger ni importer un module métier ou le moteur de Financement.
 */
function extraireServicesN2(fiche, fichiersRelatifs, { racine = ROOT } = {}) {
  const candidats = [
    fiche.module,
    ...(fiche.installation ?? []),
    ...fichiersRelatifs.filter((f) => f.startsWith('api/src/modules/') && f.endsWith('.mjs')),
  ].map(cheminDepuisPiece).filter(Boolean);
  const vus = new Set();
  for (const rel of candidats) {
    if (vus.has(rel)) continue;
    vus.add(rel);
    const abs = join(racine, rel);
    if (!existsSync(abs) || !statSync(abs).isFile()) continue;
    const src = readFileSync(abs, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    const m = /\bservicesAppeles\s*:\s*\[([^\]]*)\]/.exec(src);
    if (m) {
      const liste = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1].trim()).filter(Boolean);
      return [...new Set(liste)];
    }
  }
  return [];
}

/** Déduit statiquement le préfixe CHUB canonique (`CHUB.<DOMAINE>.`) depuis le fichier `fiche.demandes`. */
function deduireChubPrefix(fiche, { racine = ROOT } = {}) {
  const rel = cheminDepuisPiece(fiche.demandes);
  if (!rel) return null;
  const abs = join(racine, rel);
  if (existsSync(abs) && statSync(abs).isFile()) {
    const src = readFileSync(abs, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/[^\n]*/g, '');
    const explicites = [...src.matchAll(/\bdemande\s*:\s*['"](CHUB\.[^'"]+)['"]/g)].map((m) => m[1]);
    if (explicites.length > 0) {
      const prefixes = new Set(
        explicites
          .map((code) => {
            const p = /^CHUB\.([^.]+)\./.exec(code);
            return p ? `CHUB.${p[1]}.` : 'CHUB.';
          }),
      );
      return prefixes.size === 1 ? [...prefixes][0] : 'CHUB.';
    }
  }
  return `CHUB.${fiche.id.toUpperCase().replaceAll('-', '_')}.`;
}

/** Empaquète une application N3 dans `dest` (dossier autonome + manifeste SHA-256 + tarball optionnel). */
export function empaqueterApplication({
  id,
  sortie,
  racine = ROOT,
  tarball = false,
  version = null,
} = {}) {
  const { fiche, ficheBrute } = chargerFicheApplication(id, { racine });
  const pkgRacine = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8'));
  const versionApp = version || pkgRacine.version || '1.0.0';

  const fichiersRelatifs = collecterFichiersApplication(fiche, { racine });
  if (fichiersRelatifs.length === 0) {
    throw new Error(`Aucun fichier collecté pour l’application « ${fiche.id} ».`);
  }
  const cadresPartages = detecterCadresPartages(fichiersRelatifs, { racine });
  const carteOutil = construireCarteOutilDepuisFiche(fiche, { version: versionApp });

  const dossierPaquet = join(sortie, fiche.id);
  const dossierFichiers = join(dossierPaquet, 'fichiers');
  rmSync(dossierPaquet, { recursive: true, force: true });
  mkdirSync(dossierFichiers, { recursive: true });

  const entrees = [];
  let octetsTotal = 0;
  for (const rel of fichiersRelatifs) {
    const src = join(racine, rel);
    const dst = join(dossierFichiers, rel);
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst);
    const taille = statSync(src).size;
    octetsTotal += taille;
    entrees.push({
      chemin: rel,
      octets: taille,
      sha256: sha256Fichier(src),
    });
  }

  const empreinteGlobale = createHash('sha256')
    .update(entrees.map((e) => `${e.chemin}:${e.sha256}`).join('\n'))
    .digest('hex');

  const servicesN2 = extraireServicesN2(fiche, fichiersRelatifs, { racine });
  const requires = {
    socle: plageSemver(pkgRacine.version ?? '1.3.0'),
    moteurSite: '>=3.0.0 <4.0.0',
    moteurFinancement: '>=1.0.0 <2.0.0',
    chubProtocol: '1.0.0',
    servicesN2,
    groupesN3Optionnels: [],
  };
  const database = {
    schema: fiche.moteur === 'principal' ? 'public' : (fiche.categorie === 'programme' ? 'Program' : 'Operations'),
    prefix: fiche.section?.prefix ?? null,
    proceduresPrefix: fiche.section?.prefix ? `PROC_${fiche.section.prefix}_` : null,
  };
  const chubPrefix = deduireChubPrefix(fiche, { racine });
  const basePath = fiche.interfaces?.[0]?.basePath ?? carteOutil.routePath ?? `/${fiche.id}`;

  const manifeste = {
    schema: PROTOCOLE_PAQUET_APP_SCHEMA,
    protocoleOutils: PROTOCOLE_OUTILS_VERSION,
    id: fiche.id,
    libelle: fiche.libelle,
    version: versionApp,
    socleVersion: pkgRacine.version ?? '1.0.0',
    categorie: fiche.categorie,
    moteur: fiche.moteur,
    requires,
    database,
    chubPrefix,
    basePath,
    cadresPartages,
    carteOutil,
    fiche: ficheBrute,
    empreinteGlobale,
    octetsTotal,
    fichiers: entrees,
  };

  writeFileSync(join(dossierPaquet, 'manifeste-app.json'), JSON.stringify(manifeste, null, 2) + '\n', 'utf8');
  writeFileSync(
    join(dossierPaquet, 'README.md'),
    [
      `# Paquet d'application N3 — ${fiche.libelle} (\`${fiche.id}\` v${versionApp})`,
      '',
      `- **Schéma paquet** : \`${PROTOCOLE_PAQUET_APP_SCHEMA}\``,
      `- **Protocole inter-outils** : \`${PROTOCOLE_OUTILS_VERSION}\``,
      `- **Catégorie / Moteur** : \`${fiche.categorie}\` / \`${fiche.moteur}\``,
      `- **Fichiers empaquetés** : ${entrees.length} (${octetsTotal} octets)`,
      `- **Empreinte globale SHA-256** : \`${empreinteGlobale}\``,
      ...(cadresPartages.length ? [`- **Cadres partagés requis** : ${cadresPartages.map((c) => `\`${c}\``).join(', ')}`] : []),
      '',
      '## Installation dans un socle RJS Forecast',
      '```bash',
      `npm run app:installer -- --paquet <dossier/${fiche.id}> --dry-run`,
      `npm run app:installer -- --paquet <dossier/${fiche.id}>`,
      '```',
      '',
    ].join('\n'),
    'utf8',
  );

  let archive = null;
  if (tarball) {
    archive = join(sortie, `${fiche.id}-${versionApp}.tgz`);
    execFileSync('tar', ['-czf', archive, '-C', sortie, fiche.id]);
  }

  return { dossierPaquet, manifeste, archive };
}

function parserArgs(argv) {
  const opts = { id: null, sortie: join(ROOT, '.livraison/applications'), tarball: false, verifier: false, version: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--id') opts.id = argv[++i] ?? null;
    else if (a === '--sortie') opts.sortie = resolve(argv[++i] ?? opts.sortie);
    else if (a === '--version') opts.version = argv[++i] ?? null;
    else if (a === '--tarball') opts.tarball = true;
    else if (a === '--verifier') opts.verifier = true;
    else if (a === '--help' || a === '-h') opts.aide = true;
    else throw new Error(`Option inconnue : ${a}`);
  }
  return opts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const opts = parserArgs(process.argv.slice(2));
    if (opts.aide || !opts.id) {
      console.log(`Usage :
  npm run app:empaqueter -- --id <application> [--tarball] [--verifier] [--sortie <dossier>] [--version <X.Y.Z>]`);
      process.exit(opts.aide ? 0 : 1);
    }
    const sortie = opts.verifier ? mkdtempSync(join(tmpdir(), 'rjs-app-pkg-')) : opts.sortie;
    try {
      const res = empaqueterApplication({
        id: opts.id,
        sortie,
        tarball: opts.tarball,
        version: opts.version,
      });
      const { manifeste } = res;
      console.log(`✓ Paquet N3 « ${manifeste.libelle} » (${manifeste.id}@${manifeste.version}) : ${manifeste.fichiers.length} fichiers (${manifeste.octetsTotal} octets), SHA-256 ${manifeste.empreinteGlobale.slice(0, 16)}….`);
      if (manifeste.cadresPartages.length) {
        console.log(`  Cadres partagés requis : ${manifeste.cadresPartages.join(', ')}`);
      }
      if (!opts.verifier) console.log(`  Dossier : ${res.dossierPaquet}`);
      if (res.archive) console.log(`  Archive : ${res.archive}`);
    } finally {
      if (opts.verifier) rmSync(sortie, { recursive: true, force: true });
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}
