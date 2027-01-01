#!/usr/bin/env node
// Contrôle du corpus de documentation officielle V3 (les onze documents de `99_Sources/outils/corpus.mjs`).
// Garantit en CI (< 1 s, sans Chrome) qu'aucune source n'a divergé de son PDF, qu'aucun document ne renvoie vers une
// référence qui n'existe pas, que les liens Markdown du dépôt vers la documentation sont valides, et qu'aucun
// document hors liste ne s'est glissé dans le dossier officiel.
//
// Usage :
//   npm run docs:officielle:verifier      vérifie empreintes, versions, renvois, liens et liste des fichiers
//   npm run docs:officielle:construire    reconstruit tous les PDF (0 défaut exigé) puis met à jour les deux manifestes
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CORPUS, PLATEFORME } from '../docs/Documentation_Officielle/99_Sources/outils/corpus.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DOC_ROOT = join(ROOT, 'docs/Documentation_Officielle');
const SOURCES_ROOT = join(DOC_ROOT, '99_Sources');
const MANIFESTE_PATH = join(SOURCES_ROOT, 'manifeste-corpus.json');
const CONSTRUIRE_SCRIPT = join(SOURCES_ROOT, 'outils/construire.mjs');

const MANIFESTE_OUTILS_PATH = join(SOURCES_ROOT, 'manifeste-outils.json');

/** Les documents officiels, dans l'ordre de lecture : une seule liste, `outils/corpus.mjs`. */
export const MANUELS_OFFICIELS = CORPUS.map((d) => d.cle);

/** Les seuls fichiers admis à côté des PDF : le repérage, le répertoire des objets et le mot d'accueil. */
export const CLASSEURS_OFFICIELS = Object.freeze([
  '00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx',
  '8_Repertoires/RJSF-RP-01_Repertoire-des-objets.xlsx',
  'LISEZ-MOI.md',
]);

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
      theme: CORPUS.find((d) => d.cle === cle).theme,
      remplace: CORPUS.find((d) => d.cle === cle).remplace,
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

/** Outils à l'écran → chapitre du document V3 qui les décrit (lu par /programme/portail et `ops-savoir`). */
const OUTILS = [
  ['OUT-MNT-01', 'maintenance', 'Installation, Déploiement & Configuration', '/exploitation/installation', 'Operations', 'CHUB.EXP.INSTALL.*', 'me-01-installation-deploiement', '01-choisir-sa-methode.md'],
  ['OUT-MNT-02', 'maintenance', 'Catalogue & Distribution Applications N3', '/exploitation/catalogue-n3', 'Operations', 'CHUB.EXP.DISTRIB.*', 'me-01-installation-deploiement', '09-automatiser.md'],
  ['OUT-MNT-03', 'maintenance', 'Administration Base, Moteurs & Socle', '/admin', 'public', 'CHUB.ADMIN.*', 'me-02-exploitation-supervision', '04-administrer.md'],
  ['OUT-MCO-01', 'mco', 'Nuits, Sauvegardes, Rituels & Secrets', '/exploitation/mco', 'Operations', 'CHUB.EXP.MCO.*', 'me-02-exploitation-supervision', '02-le-travail-de-la-nuit.md'],
  ['OUT-MCO-02', 'mco', 'Incidents & 12 Runbooks I-01..I-12', '/exploitation/incidents', 'Operations', 'CHUB.EXP.INCIDENTS.*', 'me-02-exploitation-supervision', '06-les-douze-incidents.md'],
  ['OUT-MCO-03', 'mco', 'Ordonnanceur MCO, Tickets & Base de connaissance', '/programme/exploitation', 'Program + Operations', 'CHUB.PRG.{MCO,TICKETS,KB}.*', 'me-02-exploitation-supervision', '10-les-outils-de-la-jambe-2.md'],
  ['OUT-SUP-01', 'supervision', 'Supervision, Métriques & Alertes', '/exploitation/supervision', 'Operations', 'CHUB.EXP.SUPERVISION.*', 'me-02-exploitation-supervision', '08-surveiller.md'],
  ['OUT-SUP-02', 'supervision', 'Disponibilité, Sondes & SLO', '/exploitation/disponibilite', 'Operations', 'CHUB.EXP.SUPERVISION.{SONDES,SLO}.*', 'me-02-exploitation-supervision', '08-surveiller.md'],
  ['OUT-SUP-03', 'supervision', 'Performances, Références & Capacité', '/exploitation/performances', 'Operations', 'CHUB.EXP.PERF.*', 'me-02-exploitation-supervision', '09-performances-et-taille.md'],
];

/** Construit le manifeste des outils à partir du manifeste du corpus : chaque outil pointe vers son chapitre et son PDF. */
export function construireManifesteOutils(manifeste, { racineDocs = DOC_ROOT } = {}) {
  const parCle = new Map(manifeste.manuels.map((m) => [m.cle, m]));
  return {
    schema: 'rjs-documentation-outils-v3',
    versionPlateforme: PLATEFORME,
    commitReference: '',
    familles: [],
    documents: OUTILS.map(([code, famille, titre, routeApp, schemaPg, chubPrefix, cle, chapitre]) => {
      const m = parCle.get(cle);
      const source = `99_Sources/${cle}/${chapitre}`;
      return {
        cle: code, reference: code, famille, titre, routeApp, schemaPg, chubPrefix,
        dossierOutil: m.pdf.split('/')[0], moteur: code === 'OUT-MNT-03' ? 'principal' : 'exploitation', statut: 'operationnel',
        source, pdf: m.pdf, version: m.version, pages: m.pages,
        empreinteSource: calculerEmpreinteFichier(join(racineDocs, source)), empreintePdf: m.empreintePdf,
      };
    }),
  };
}

/** Une référence citée par un document doit exister ; un fichier posé dans le dossier officiel doit être dans la liste. */
function verifierContenuCorpus(racineDocs) {
  const anomalies = [];
  const connues = new Set([...CORPUS.map((d) => d.reference), 'RJSF-RP-01', ...CORPUS.flatMap((d) => d.remplace)]);
  for (const cle of MANUELS_OFFICIELS) {
    for (const f of listerFichiersTri(join(racineDocs, '99_Sources', cle)).filter((x) => x.endsWith('.md'))) {
      const texte = readFileSync(f, 'utf8');
      const nom = relative(racineDocs, f).replaceAll('\\', '/');
      for (const ref of new Set(texte.match(/\bRJSF-(?!TM\b)[A-Z0-9]+(?:-[A-Z0-9]+)*-\d{2}\b/g) ?? [])) {
        if (!connues.has(ref)) anomalies.push(`${nom} : renvoi vers ${ref}, qui n'existe pas dans le corpus.`);
      }
      for (const [, court] of texte.matchAll(/(?<![A-Z0-9-])((?:DA|MR|MD|ME|MA|ST|RP)-\d{2})(?!-)\b/g)) {
        if (!connues.has(`RJSF-${court}`)) anomalies.push(`${nom} : renvoi vers ${court}, qui n'existe pas dans le corpus.`);
      }
    }
  }
  const admis = new Set([...CORPUS.map((d) => `${d.dossier}/${d.fichier}.pdf`), ...CLASSEURS_OFFICIELS]);
  const presents = listerFichiersTri(racineDocs, { ignorer: new Set(['99_Sources']) }).map((f) => relative(racineDocs, f).replaceAll('\\', '/'));
  for (const rel of presents) if (!admis.has(rel)) anomalies.push(`${rel} : fichier hors de la liste officielle (outils/corpus.mjs).`);
  for (const rel of CLASSEURS_OFFICIELS) if (!presents.includes(rel)) anomalies.push(`${rel} : fichier officiel manquant (lancer npm run docs:officielle:repertoire).`);
  return anomalies;
}

/** Tout lien Markdown du dépôt qui mène dans la documentation officielle doit mener à un fichier présent. */
function verifierLiensDepot(racineDocs) {
  const racine = resolve(racineDocs, '../..');
  const anomalies = [];
  const fichiers = [join(racine, 'README.md'), join(racine, 'CLAUDE.md'), join(racineDocs, 'LISEZ-MOI.md'),
    ...listerFichiersTri(join(racine, 'docs'), { ignorer: new Set(['Documentation_Officielle', 'archives']) }).filter((f) => f.endsWith('.md'))];
  for (const f of fichiers) {
    if (!existsSync(f)) continue;
    for (const [, lien] of readFileSync(f, 'utf8').matchAll(/\]\(([^)#\s]+)/g)) {
      if (/^[a-z]+:/i.test(lien)) continue;
      const cible = resolve(f, '..', decodeURI(lien));
      if (cible.startsWith(racineDocs) && !existsSync(cible)) anomalies.push(`${relative(racine, f)} : lien mort vers ${lien}.`);
    }
  }
  return anomalies;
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

  const cheminOutils = join(racineSources, 'manifeste-outils.json');
  const outilsAttendus = manuelsVerifies.length === MANUELS_OFFICIELS.length ? JSON.stringify(construireManifesteOutils(manifeste, { racineDocs })) : null;
  if (outilsAttendus && (!existsSync(cheminOutils) || JSON.stringify(JSON.parse(readFileSync(cheminOutils, 'utf8'))) !== outilsAttendus)) {
    anomalies.push('manifeste-outils.json ne suit plus le corpus (lancer npm run docs:officielle:construire).');
  }
  anomalies.push(...verifierContenuCorpus(racineDocs), ...verifierLiensDepot(racineDocs));
  return { ok: anomalies.length === 0, anomalies, manuels: manuelsVerifies };
}

/** Reconstruit tous les PDF officiels via construire.mjs (0 défaut exigé) et enregistre les deux manifestes. */
export async function reconstruireDocsOfficielles() {
  for (const cle of MANUELS_OFFICIELS) {
    console.log(`→ Construction ${cle}…`);
    execFileSync(process.execPath, [CONSTRUIRE_SCRIPT, cle], { cwd: ROOT, stdio: 'inherit' });
  }
  const manifeste = await construireManifeste();
  writeFileSync(MANIFESTE_PATH, JSON.stringify(manifeste, null, 2) + '\n', 'utf8');
  writeFileSync(MANIFESTE_OUTILS_PATH, JSON.stringify(construireManifesteOutils(manifeste), null, 2) + '\n', 'utf8');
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
    console.log(`✓ Corpus officiel synchronisé (sources, PDF, renvois et liens) : ${resume}.`);
  }
}
