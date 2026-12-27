#!/usr/bin/env node
// Installateur et désinstallateur symétrique d'applications N3 RJS Forecast :
//   - `npm run app:installer -- --paquet <dossier> [--cible <racine>] [--dry-run] [--remplacer]`
//   - `npm run app:desinstaller -- --id <application> [--cible <racine>] [--confirmer]`
//
// Garanties :
//   1. Vérification SHA-256 intégrale fichier par fichier + contrôle d'absence de fichier clandestin ;
//   2. Validation stricte de la fiche contre `normaliserFiche` et `verifierEnsemble` (0 collision d'ID, ordre, préfixe ou route) ;
//   3. Désinstallation en 2 temps (simulation par défaut, suppression effective uniquement avec `--confirmer`) ;
//   4. Protection absolue de l'interface standard (`role === 'standard'`) et des dossiers socle/moteurs.
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { normaliserFiche, verifierEnsemble } from '../shared/moteur/m_inscriptions.mjs';
import { PROTOCOLE_PAQUET_APP_SCHEMA, validerCarteOutil } from '../shared/produit/protocole-outils.mjs';
import { chargerFicheApplication, collecterFichiersApplication } from './empaqueter-application.mjs';

const ROOT = resolve(import.meta.dirname, '..');

function versPosix(chemin) {
  return chemin.split(sep).join('/');
}

function sha256Fichier(cheminAbsolu) {
  return createHash('sha256').update(readFileSync(cheminAbsolu)).digest('hex');
}

function listerFichiersDansDossier(dossierAbsolu, baseAbsolue, acc = []) {
  if (!existsSync(dossierAbsolu)) return acc;
  for (const entree of readdirSync(dossierAbsolu, { withFileTypes: true })) {
    if (entree.name === '.DS_Store') continue;
    const complet = join(dossierAbsolu, entree.name);
    if (entree.isDirectory()) listerFichiersDansDossier(complet, baseAbsolue, acc);
    else if (entree.isFile()) acc.push(versPosix(relative(baseAbsolue, complet)));
  }
  return acc;
}

function lireFichesCible(cible, { exclureId = null } = {}) {
  const dossier = join(cible, 'shared/applications');
  if (!existsSync(dossier)) return [];
  const fiches = [];
  for (const nom of readdirSync(dossier).filter((f) => f.endsWith('.json')).sort()) {
    const id = nom.slice(0, -'.json'.length);
    if (exclureId && id === exclureId) continue;
    const brute = JSON.parse(readFileSync(join(dossier, nom), 'utf8'));
    fiches.push(normaliserFiche(brute, id, `shared/applications/${nom}`));
  }
  return fiches;
}

/** Contrôle l'intégrité cryptographique (SHA-256) et la structure d'un paquet N3 avant toute installation. */
export function verifierPaquetApplication(dossierPaquet) {
  const erreurs = [];
  const absPaquet = resolve(dossierPaquet);
  const cheminManifeste = join(absPaquet, 'manifeste-app.json');
  const dossierFichiers = join(absPaquet, 'fichiers');

  if (!existsSync(cheminManifeste)) {
    return { ok: false, erreurs: [`Manifeste introuvable : ${cheminManifeste}`], manifeste: null, fiche: null };
  }
  if (!existsSync(dossierFichiers)) {
    return { ok: false, erreurs: [`Dossier fichiers/ introuvable dans ${absPaquet}`], manifeste: null, fiche: null };
  }

  let manifeste;
  try {
    manifeste = JSON.parse(readFileSync(cheminManifeste, 'utf8'));
  } catch (err) {
    return { ok: false, erreurs: [`manifeste-app.json illisible : ${err.message}`], manifeste: null, fiche: null };
  }

  if (manifeste.schema !== PROTOCOLE_PAQUET_APP_SCHEMA) {
    erreurs.push(`Schéma paquet invalide (« ${manifeste.schema ?? ''} » : attendu « ${PROTOCOLE_PAQUET_APP_SCHEMA} »).`);
  }

  let fiche = null;
  try {
    fiche = normaliserFiche(manifeste.fiche, manifeste.id, `shared/applications/${manifeste.id}.json`);
  } catch (err) {
    erreurs.push(err.message);
  }

  if (manifeste.carteOutil) {
    const bilanCarte = validerCarteOutil(manifeste.carteOutil);
    if (!bilanCarte.ok) {
      erreurs.push(`Carte d’outil invalide : ${bilanCarte.erreurs.join(' ; ')}`);
    }
  }

  if (!Array.isArray(manifeste.fichiers) || manifeste.fichiers.length === 0) {
    erreurs.push('La liste manifeste.fichiers est vide.');
    return { ok: false, erreurs, manifeste, fiche };
  }

  const declares = new Set();
  for (const entree of manifeste.fichiers) {
    const rel = String(entree?.chemin ?? '');
    if (!rel || rel.includes('..') || rel.startsWith('/')) {
      erreurs.push(`Chemin suspect dans le manifeste : « ${rel} ».`);
      continue;
    }
    declares.add(rel);
    const absFichier = resolve(dossierFichiers, rel);
    if (!absFichier.startsWith(dossierFichiers + sep)) {
      erreurs.push(`Échappement de chemin détecté : « ${rel} ».`);
      continue;
    }
    if (!existsSync(absFichier)) {
      erreurs.push(`Fichier manquant dans le paquet : ${rel}`);
      continue;
    }
    const taille = statSync(absFichier).size;
    if (taille !== entree.octets) {
      erreurs.push(`Taille modifiée pour ${rel} (attendu ${entree.octets}, trouvé ${taille}).`);
    }
    const digest = sha256Fichier(absFichier);
    if (digest !== entree.sha256) {
      erreurs.push(`Empreinte SHA-256 invalide pour ${rel} (altération détectée).`);
    }
  }

  const presents = listerFichiersDansDossier(dossierFichiers, dossierFichiers);
  for (const rel of presents) {
    if (!declares.has(rel)) {
      erreurs.push(`Fichier non déclaré présent dans le paquet : ${rel}`);
    }
  }

  const empreinteCalculee = createHash('sha256')
    .update(manifeste.fichiers.map((e) => `${e.chemin}:${e.sha256}`).join('\n'))
    .digest('hex');
  if (manifeste.empreinteGlobale && empreinteCalculee !== manifeste.empreinteGlobale) {
    erreurs.push('Empreinte globale du manifeste incohérente.');
  }

  return { ok: erreurs.length === 0, erreurs, manifeste, fiche };
}

/** Installe un paquet N3 vérifié dans un dépôt cible `cible` (ou simule en `--dry-run`). */
export function installerApplication({
  paquet,
  cible = ROOT,
  dryRun = false,
  remplacer = false,
} = {}) {
  if (!paquet) throw new Error('Chemin du paquet (--paquet) obligatoire.');
  const absPaquet = resolve(paquet);
  const absCible = resolve(cible);

  const verification = verifierPaquetApplication(absPaquet);
  if (!verification.ok) {
    throw new Error(`Paquet N3 invalide :\n- ${verification.erreurs.join('\n- ')}`);
  }

  const { manifeste, fiche } = verification;
  const existantes = lireFichesCible(absCible, { exclureId: remplacer ? fiche.id : null });
  verifierEnsemble([...existantes, fiche]);

  const avertissements = [];
  if (existsSync(join(absCible, 'web/src/app'))) {
    for (const cadre of manifeste.cadresPartages ?? []) {
      if (!existsSync(join(absCible, cadre))) {
        avertissements.push(`Cadre partagé requis absent de la cible : ${cadre}`);
      }
    }
  }

  if (!remplacer) {
    const conflits = [];
    for (const entree of manifeste.fichiers) {
      if (existsSync(join(absCible, entree.chemin))) conflits.push(entree.chemin);
    }
    if (conflits.length > 0) {
      throw new Error(`Fichier(s) déjà présent(s) (ajoutez --remplacer pour mettre à jour) : ${conflits.slice(0, 5).join(', ')}`);
    }
  }

  const dossierFichiers = join(absPaquet, 'fichiers');
  const copies = [];
  if (!dryRun) {
    for (const entree of manifeste.fichiers) {
      const dst = join(absCible, entree.chemin);
      mkdirSync(dirname(dst), { recursive: true });
      cpSync(join(dossierFichiers, entree.chemin), dst);
      copies.push(entree.chemin);
    }
  }

  const aSql = (fiche.sql?.length ?? 0) > 0
    || (fiche.installation ?? []).some((p) => p.endsWith('.sql'));

  return {
    id: fiche.id,
    libelle: fiche.libelle,
    version: manifeste.version,
    dryRun: Boolean(dryRun),
    remplacer: Boolean(remplacer),
    fichiers: manifeste.fichiers.map((e) => e.chemin),
    copies,
    avertissements,
    prochainesEtapes: [
      'npm run chub:contrats',
      'npm run chub:schemas',
      'npm run textes:site',
      ...(aSql ? ['npm run base:mettre-a-jour'] : []),
      'npm run build',
      'npm run check',
    ],
  };
}

function nettoyerDossiersVides(depuisAbsolu, limiteAbsolue, supprimes) {
  let courant = depuisAbsolu;
  while (courant.startsWith(limiteAbsolue + sep)) {
    if (!existsSync(courant)) {
      courant = dirname(courant);
      continue;
    }
    const enfants = readdirSync(courant).filter((n) => n !== '.DS_Store');
    if (enfants.length > 0) break;
    const dsStore = join(courant, '.DS_Store');
    if (existsSync(dsStore)) rmSync(dsStore, { force: true });
    rmdirSync(courant);
    supprimes.push(versPosix(relative(limiteAbsolue, courant)));
    courant = dirname(courant);
  }
}

/**
 * Désinstalle proprement une application N3 en 2 temps :
 *   - sans `confirmer: true` : inventorie exactement les fichiers concernés sans rien supprimer ;
 *   - avec `confirmer: true` : supprime 100 % des fichiers de l'application et élague les dossiers vides.
 */
export function desinstallerApplication({
  id,
  cible = ROOT,
  confirmer = false,
} = {}) {
  const absCible = resolve(cible);
  const { fiche } = chargerFicheApplication(id, { racine: absCible });

  if ((fiche.interfaces ?? []).some((i) => i.role === 'standard')) {
    throw new Error(`Refus de désinstallation : « ${fiche.id} » porte l’interface standard du socle.`);
  }

  const fichiers = collecterFichiersApplication(fiche, { racine: absCible });
  const fichiersSupprimes = [];
  const dossiersSupprimes = [];

  if (confirmer) {
    const parentsAInspecter = new Set();
    for (const rel of fichiers) {
      const abs = resolve(absCible, rel);
      if (!abs.startsWith(absCible + sep)) {
        throw new Error(`Chemin hors cible refusé à la suppression : ${rel}`);
      }
      if (existsSync(abs)) {
        rmSync(abs, { force: true });
        fichiersSupprimes.push(rel);
        parentsAInspecter.add(dirname(abs));
      }
    }
    // Élague les dossiers vides laissés par l'application (du plus profond au plus haut)
    const tries = [...parentsAInspecter].sort((a, b) => b.length - a.length);
    for (const parent of tries) {
      nettoyerDossiersVides(parent, absCible, dossiersSupprimes);
    }
  }

  return {
    id: fiche.id,
    libelle: fiche.libelle,
    applique: Boolean(confirmer),
    fichiers,
    fichiersSupprimes,
    dossiersSupprimes,
    avertissementBase: fiche.section || fiche.moteur !== 'principal'
      ? `Les données PostgreSQL (moteur « ${fiche.moteur} »${fiche.section ? `, préfixe ${fiche.section.prefix}_` : ''}) sont conservées par sécurité ; archivez ou purgez-les explicitement si nécessaire.`
      : null,
    prochainesEtapes: [
      'npm run chub:contrats',
      'npm run chub:schemas',
      'npm run textes:site',
      'npm run build',
      'npm run check',
    ],
  };
}

function parserArgs(argv) {
  const [commande, ...reste] = argv;
  const opts = { commande, paquet: null, id: null, cible: ROOT, dryRun: false, remplacer: false, confirmer: false, aide: false };
  for (let i = 0; i < reste.length; i += 1) {
    const a = reste[i];
    if (a === '--paquet') opts.paquet = reste[++i] ?? null;
    else if (a === '--id') opts.id = reste[++i] ?? null;
    else if (a === '--cible') opts.cible = resolve(reste[++i] ?? ROOT);
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--remplacer') opts.remplacer = true;
    else if (a === '--confirmer') opts.confirmer = true;
    else if (a === '--help' || a === '-h') opts.aide = true;
    else throw new Error(`Option inconnue : ${a}`);
  }
  return opts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const opts = parserArgs(process.argv.slice(2));
    if (opts.aide || (opts.commande !== 'installer' && opts.commande !== 'desinstaller')) {
      console.log(`Usage :
  npm run app:installer -- --paquet <dossier> [--cible <racine>] [--dry-run] [--remplacer]
  npm run app:desinstaller -- --id <application> [--cible <racine>] [--confirmer]`);
      process.exit(opts.aide ? 0 : 1);
    }

    if (opts.commande === 'installer') {
      const res = installerApplication(opts);
      const prefixe = res.dryRun ? '[dry-run] ' : '';
      console.log(`✓ ${prefixe}Application N3 « ${res.libelle} » (${res.id}@${res.version}) : ${res.fichiers.length} fichier(s) vérifiés par SHA-256.`);
      for (const w of res.avertissements) console.warn(`⚠ ${w}`);
      console.log('\nÉtapes suivantes :');
      for (const cmd of res.prochainesEtapes) console.log(`  ${cmd}`);
    } else {
      const res = desinstallerApplication(opts);
      if (!res.applique) {
        console.log(`[dry-run] Désinstallation simulée de « ${res.libelle} » (${res.id}) : ${res.fichiers.length} fichier(s) seraient supprimés.`);
        for (const f of res.fichiers.slice(0, 15)) console.log(`  - ${f}`);
        if (res.fichiers.length > 15) console.log(`  … et ${res.fichiers.length - 15} autre(s).`);
        console.log('Relancez avec --confirmer pour appliquer la suppression.');
      } else {
        console.log(`✓ Application « ${res.libelle} » (${res.id}) désinstallée : ${res.fichiersSupprimes.length} fichier(s) supprimé(s), ${res.dossiersSupprimes.length} dossier(s) vide(s) nettoyé(s).`);
      }
      if (res.avertissementBase) console.log(`ℹ ${res.avertissementBase}`);
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}
