#!/usr/bin/env node
// Contrôle de synchronisation déterministe du corpus de documentation officielle (4 manuels PDF fondateurs).
// Garantit en CI (< 100 ms, sans Chrome) qu'aucune source sous `docs/Documentation_Officielle/99_Sources/`
// n'a divergé des PDF canoniques sous `docs/Documentation_Officielle/02_Architecture/`.
//
// Usage :
//   npm run docs:officielle:verifier      vérifie empreintes sources, PDF, versions et plan.json
//   npm run docs:officielle:construire    reconstruit les 4 PDF (0 défaut exigé) puis met à jour le manifeste
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const DOC_ROOT = join(ROOT, 'docs/Documentation_Officielle');
const SOURCES_ROOT = join(DOC_ROOT, '99_Sources');
const MANIFESTE_PATH = join(SOURCES_ROOT, 'manifeste-corpus.json');
const CONSTRUIRE_SCRIPT = join(SOURCES_ROOT, 'outils/construire.mjs');

export const MANUELS_OFFICIELS = [
  '1-moteur-du-site',
  '2-moteur-de-financement',
  '3-architecture-plateforme',
  '4-guide-developpeur-parametreur',
];

function listerFichiersTri(dossier, { ignorer = new Set() } = {}, acc = []) {
  if (!existsSync(dossier)) return acc;
  const entrees = readdirSync(dossier, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const e of entrees) {
    if (e.name === '.DS_Store' || ignorer.has(e.name)) continue;
    const complet = join(dossier, e.name);
    if (e.isDirectory()) listerFichiersTri(complet, { ignorer }, acc);
    else acc.push(complet);
  }
  return acc;
}

/** Calcule l'empreinte SHA-256 déterministe des sources d'un manuel (chapitres + document.mjs + outils + schémas). */
export function calculerEmpreinteSources(cle, { racineSources = SOURCES_ROOT } = {}) {
  const hash = createHash('sha256');
  const dossiers = [
    join(racineSources, cle),
    join(racineSources, 'outils'),
    join(racineSources, 'schemas'),
  ];
  const ignorer = new Set(['plan.json', 'manifeste-corpus.json']);
  const fichiers = [];
  for (const d of dossiers) listerFichiersTri(d, { ignorer }, fichiers);
  fichiers.sort((a, b) => relative(racineSources, a).localeCompare(relative(racineSources, b), 'en'));
  for (const f of fichiers) {
    const rel = relative(racineSources, f).replaceAll('\\', '/');
    hash.update(rel);
    hash.update('\0');
    hash.update(readFileSync(f));
    hash.update('\0');
  }
  return hash.digest('hex');
}

/** Calcule l'empreinte SHA-256 d'un fichier binaire (PDF). */
export function calculerEmpreinteFichier(chemin) {
  return createHash('sha256').update(readFileSync(chemin)).digest('hex');
}

async function lireFiche(cle, { racineSources = SOURCES_ROOT } = {}) {
  const chemin = join(racineSources, cle, 'document.mjs');
  const mod = await import(`${pathToFileURL(chemin).href}?t=${Date.now()}`);
  return mod.default;
}

/** Construit l'objet manifeste à partir de l'état courant des sources, plans et PDF sur disque. */
export async function construireManifeste({ racineDocs = DOC_ROOT } = {}) {
  const racineSources = join(racineDocs, '99_Sources');
  const manuels = [];
  for (const cle of MANUELS_OFFICIELS) {
    const fiche = await lireFiche(cle, { racineSources });
    const relPdf = `${fiche.dossier}/${fiche.fichier}.pdf`;
    const cheminPdf = join(racineDocs, relPdf);
    const cheminPlan = join(racineSources, cle, 'plan.json');
    if (!existsSync(cheminPdf)) throw new Error(`PDF manquant pour ${cle} : ${relPdf}`);
    if (!existsSync(cheminPlan)) throw new Error(`plan.json manquant pour ${cle} : ${cheminPlan}`);
    const plan = JSON.parse(readFileSync(cheminPlan, 'utf8'));
    manuels.push({
      cle,
      reference: fiche.reference,
      titre: fiche.titre,
      version: fiche.version,
      etat: fiche.etat,
      date: fiche.date,
      pdf: relPdf,
      pages: plan.pages,
      figures: plan.figures?.length ?? 0,
      taillePdf: statSync(cheminPdf).size,
      empreinteSources: calculerEmpreinteSources(cle, { racineSources }),
      empreintePdf: calculerEmpreinteFichier(cheminPdf),
    });
  }
  return {
    schema: 'rjs-corpus-officiel-v1',
    manuels,
  };
}

/** Vérifie la synchronisation complète sources ↔ manifeste ↔ plan.json ↔ PDF. */
export async function verifierDocsOfficielles({ racineDocs = DOC_ROOT } = {}) {
  const racineSources = join(racineDocs, '99_Sources');
  const cheminManifeste = join(racineSources, 'manifeste-corpus.json');
  const anomalies = [];
  if (!existsSync(cheminManifeste)) {
    return {
      ok: false,
      anomalies: [`Manifeste introuvable : ${relative(ROOT, cheminManifeste)} (exécuter npm run docs:officielle:construire).`],
      manuels: [],
    };
  }
  const manifeste = JSON.parse(readFileSync(cheminManifeste, 'utf8'));
  const parCle = new Map((manifeste.manuels ?? []).map((m) => [m.cle, m]));
  const manuelsVerifies = [];

  for (const cle of MANUELS_OFFICIELS) {
    const attendu = parCle.get(cle);
    if (!attendu) {
      anomalies.push(`${cle} : absent de manifeste-corpus.json.`);
      continue;
    }
    const fiche = await lireFiche(cle, { racineSources });
    const relPdf = `${fiche.dossier}/${fiche.fichier}.pdf`;
    const cheminPdf = join(racineDocs, relPdf);
    const cheminPlan = join(racineSources, cle, 'plan.json');

    if (fiche.version !== attendu.version) {
      anomalies.push(`${cle} : version document.mjs (${fiche.version}) != manifeste (${attendu.version}).`);
    }
    if (fiche.reference !== attendu.reference) {
      anomalies.push(`${cle} : référence (${fiche.reference}) != manifeste (${attendu.reference}).`);
    }
    if (!existsSync(cheminPdf)) {
      anomalies.push(`${cle} : PDF introuvable (${relPdf}).`);
      continue;
    }
    if (!existsSync(cheminPlan)) {
      anomalies.push(`${cle} : plan.json introuvable.`);
    } else {
      const plan = JSON.parse(readFileSync(cheminPlan, 'utf8'));
      if (plan.version !== fiche.version) {
        anomalies.push(`${cle} : plan.json version (${plan.version}) != document.mjs (${fiche.version}).`);
      }
    }

    const empreinteSourcesActuelle = calculerEmpreinteSources(cle, { racineSources });
    if (empreinteSourcesActuelle !== attendu.empreinteSources) {
      anomalies.push(`${cle} (${fiche.reference}) : sources modifiées sans reconstruction PDF (lancer npm run docs:officielle:construire).`);
    }
    const empreintePdfActuelle = calculerEmpreinteFichier(cheminPdf);
    if (empreintePdfActuelle !== attendu.empreintePdf) {
      anomalies.push(`${cle} (${fiche.reference}) : PDF désynchronisé du manifeste (lancer npm run docs:officielle:construire).`);
    }
    manuelsVerifies.push({
      cle,
      reference: fiche.reference,
      version: fiche.version,
      pages: attendu.pages,
      pdf: relPdf,
    });
  }

  return { ok: anomalies.length === 0, anomalies, manuels: manuelsVerifies };
}

/** Reconstruit les 4 PDF officiels via construire.mjs (0 défaut exigé) et enregistre le manifeste. */
export async function reconstruireDocsOfficielles() {
  for (const cle of MANUELS_OFFICIELS) {
    console.log(`→ Construction ${cle}…`);
    execFileSync(process.execPath, [CONSTRUIRE_SCRIPT, cle], { cwd: ROOT, stdio: 'inherit' });
  }
  const manifeste = await construireManifeste();
  writeFileSync(MANIFESTE_PATH, JSON.stringify(manifeste, null, 2) + '\n', 'utf8');
  return manifeste;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const construire = process.argv.includes('--construire');
  if (construire) {
    const manifeste = await reconstruireDocsOfficielles();
    console.log(`✓ Manifeste du corpus officiel mis à jour (${manifeste.manuels.length} manuels) : ${relative(ROOT, MANIFESTE_PATH)}`);
    const verif = await verifierDocsOfficielles();
    if (!verif.ok) {
      for (const a of verif.anomalies) console.error(`✗ ${a}`);
      process.exit(1);
    }
    console.log('✓ Vérification post-construction : 100 % synchronisé.');
  } else {
    const verif = await verifierDocsOfficielles();
    if (!verif.ok) {
      console.error('✗ Corpus officiel désynchronisé :');
      for (const a of verif.anomalies) console.error(`  - ${a}`);
      process.exit(1);
    }
    const resume = verif.manuels.map((m) => `${m.reference} v${m.version} (${m.pages} p.)`).join(', ');
    console.log(`✓ Corpus officiel synchronisé (sources ↔ PDF ↔ plan.json) : ${resume}.`);
  }
}
