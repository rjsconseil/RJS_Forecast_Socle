#!/usr/bin/env node
// Installateur et désinstallateur symétrique d'applications N3 RJS Forecast :
//   - `npm run app:installer -- --paquet <dossier|archive.tgz> [--cible <racine>] [--dry-run] [--remplacer]`
//   - `npm run app:desinstaller -- --id <application> [--cible <racine>] [--confirmer] [--purger-donnees --schema <sch> --tables <t1,t2>]`
//
// Garanties :
//   1. Vérification SHA-256 intégrale fichier par fichier + contrôle d'absence de fichier clandestin
//      (accepte un dossier extrait ou directement une archive `.tgz` / `.tar.gz` avec nettoyage temp en `finally`) ;
//   2. Validation stricte de la fiche contre `normaliserFiche` et `verifierEnsemble` (0 collision d'ID, ordre, préfixe ou route) ;
//   3. Désinstallation en 2 temps :
//      - Temps 1 : simulation par défaut, retrait fichiers uniquement avec `--confirmer` (données PG conservées) ;
//      - Temps 2 (`--purger-donnees` + `--confirmer`) : exécute `DROP TABLE "<schema>"."<table>" RESTRICT`
//        (sans suppression en cascade : PostgreSQL lève `SQLSTATE 2BP01` si un objet étranger en dépend) ;
//   4. Protection absolue de l'interface standard (`role === 'standard'`) et des dossiers/tables socle et moteurs.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import pg from 'pg';
import { normaliserFiche, verifierEnsemble } from '../m_moteur/shared/m_registrations.mjs';
import { PROTOCOLE_PAQUET_APP_SCHEMA, validerCarteOutil } from '../shared/produit/protocole-outils.mjs';
import { chargerFicheApplication, collecterFichiersApplication } from './empaqueter-application.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const IDENT_SQL_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const PREFIXE_TABLE_PROTEGEE_RE = /^(?:M|SY|REG|F|2M)_/;

function versPosix(chemin) {
  return chemin.split(sep).join('/');
}

function sha256Fichier(cheminAbsolu) {
  return createHash('sha256').update(readFileSync(cheminAbsolu)).digest('hex');
}

function estArchiveTarGz(chemin) {
  return /\.(?:tgz|tar\.gz)$/i.test(String(chemin ?? '').trim());
}

function citerIdentSql(ident) {
  return `"${String(ident).replaceAll('"', '""')}"`;
}

function validerIdentSql(valeur, quoi) {
  if (typeof valeur !== 'string' || !IDENT_SQL_RE.test(valeur)) {
    throw new Error(`${quoi} invalide : « ${valeur} » (attendu : identifiant SQL alphanumérique).`);
  }
  return valeur;
}

/**
 * Exécute `fn(dossierPaquet)` sur un dossier de paquet ou une archive `.tgz`/`.tar.gz` extraite
 * dans un répertoire temporaire sécurisé, nettoyé systématiquement dans `finally`.
 */
function avecDossierPaquet(paquet, fn) {
  const absPaquet = resolve(paquet);
  if (!estArchiveTarGz(absPaquet)) {
    return fn(absPaquet);
  }
  if (!existsSync(absPaquet) || !statSync(absPaquet).isFile()) {
    throw new Error(`Archive de paquet introuvable : ${absPaquet}`);
  }
  const listeVerbose = execFileSync('tar', ['-tvzf', absPaquet], { encoding: 'utf8' });
  for (const ligne of listeVerbose.split('\n').map((l) => l.trimEnd()).filter(Boolean)) {
    if (/^[lhcbps]/.test(ligne) || !/^[-d]/.test(ligne)) {
      throw new Error(`Entrée non autorisée dans l’archive (symlink, hardlink ou périphérique interdit) : « ${ligne} ».`);
    }
  }
  const listeBrute = execFileSync('tar', ['-tzf', absPaquet], { encoding: 'utf8' });
  for (const entree of listeBrute.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const norm = entree.replaceAll('\\', '/');
    if (norm.startsWith('/') || norm.split('/').includes('..')) {
      throw new Error(`Chemin dangereux refusé dans l’archive : « ${entree} ».`);
    }
  }
  const dirTemp = mkdtempSync(join(tmpdir(), 'rjs-app-tgz-'));
  try {
    execFileSync('tar', ['-xzf', absPaquet, '-C', dirTemp]);
    let dossierResolu = null;
    if (existsSync(join(dirTemp, 'manifeste-app.json'))) {
      dossierResolu = dirTemp;
    } else {
      for (const item of readdirSync(dirTemp, { withFileTypes: true })) {
        if (!item.isDirectory() || item.name.startsWith('.')) continue;
        const candidat = join(dirTemp, item.name);
        if (existsSync(join(candidat, 'manifeste-app.json'))) {
          dossierResolu = candidat;
          break;
        }
      }
    }
    if (!dossierResolu) {
      throw new Error(`Archive invalide : manifeste-app.json introuvable dans ${absPaquet}`);
    }
    return fn(dossierResolu);
  } finally {
    rmSync(dirTemp, { recursive: true, force: true });
  }
}

function listerFichiersDansDossier(dossierAbsolu, baseAbsolue, acc = []) {
  if (!existsSync(dossierAbsolu)) return acc;
  for (const entree of readdirSync(dossierAbsolu, { withFileTypes: true })) {
    if (entree.name === '.DS_Store') continue;
    const complet = join(dossierAbsolu, entree.name);
    if (entree.isSymbolicLink()) acc.push(versPosix(relative(baseAbsolue, complet)));
    else if (entree.isDirectory()) listerFichiersDansDossier(complet, baseAbsolue, acc);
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

function verifierDossierPaquet(absPaquet) {
  const erreurs = [];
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
    const lst = lstatSync(absFichier);
    if (lst.isSymbolicLink() || !lst.isFile()) {
      erreurs.push(`Lien symbolique ou fichier non régulier refusé dans le paquet : ${rel}`);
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

/** Contrôle l'intégrité cryptographique (SHA-256) et la structure d'un paquet N3 (dossier ou `.tgz`). */
export function verifierPaquetApplication(dossierOuArchive) {
  return avecDossierPaquet(dossierOuArchive, verifierDossierPaquet);
}

/** Installe un paquet N3 vérifié (dossier ou `.tgz`/`.tar.gz`) dans un dépôt cible `cible` (ou simule en `--dry-run`). */
export function installerApplication({
  paquet,
  cible = ROOT,
  dryRun = false,
  remplacer = false,
} = {}) {
  if (!paquet) throw new Error('Chemin du paquet (--paquet) obligatoire.');
  const absCible = resolve(cible);

  return avecDossierPaquet(paquet, (absPaquet) => {
    const verification = verifierDossierPaquet(absPaquet);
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

    const dossierFichiers = resolve(absPaquet, 'fichiers');
    const ciblesResolues = manifeste.fichiers.map((entree) => {
      const src = resolve(dossierFichiers, entree.chemin);
      const dst = resolve(absCible, entree.chemin);
      if (!src.startsWith(dossierFichiers + sep)) {
        throw new Error(`Chemin source hors confinement refusé : « ${entree.chemin} ».`);
      }
      if (!dst.startsWith(absCible + sep)) {
        throw new Error(`Chemin cible hors confinement refusé : « ${entree.chemin} ».`);
      }
      return { entree, src, dst };
    });

    if (!remplacer) {
      const conflits = [];
      for (const { entree, dst } of ciblesResolues) {
        if (existsSync(dst)) conflits.push(entree.chemin);
      }
      if (conflits.length > 0) {
        throw new Error(`Fichier(s) déjà présent(s) (ajoutez --remplacer pour mettre à jour) : ${conflits.slice(0, 5).join(', ')}`);
      }
    }

    const copies = [];
    if (!dryRun) {
      for (const { entree, src, dst } of ciblesResolues) {
        const lstSrc = lstatSync(src);
        if (lstSrc.isSymbolicLink() || !lstSrc.isFile()) {
          throw new Error(`Lien symbolique ou fichier non régulier refusé à la copie : « ${entree.chemin} ».`);
        }
        if (existsSync(dst) && lstatSync(dst).isSymbolicLink()) {
          throw new Error(`Destination lien symbolique refusée : « ${entree.chemin} ».`);
        }
        mkdirSync(dirname(dst), { recursive: true });
        cpSync(src, dst);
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
  });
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
 * Désinstalle proprement une application N3 en 2 temps (Temps 1 : fichiers uniquement, données conservées) :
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
      ? `Les données PostgreSQL (moteur « ${fiche.moteur} »${fiche.section ? `, préfixe ${fiche.section.prefix}_` : ''}) sont conservées par sécurité ; archivez ou purgez-les explicitement (--purger-donnees --confirmer) si nécessaire.`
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

/**
 * Temps 2 explicite de désinstallation : purge les tables PostgreSQL d'une application avec
 * `DROP TABLE "<schema>"."<table>" RESTRICT` (aucune suppression en cascade : PostgreSQL lève
 * `SQLSTATE 2BP01` si une vue, une clé étrangère ou tout objet étranger dépend de l'une des tables).
 */
export async function purgerDonneesApplication({
  tables = [],
  schema = 'public',
  pgUrl = process.env.SOCLE_PG_URL ?? process.env.SOCLE_PG_URL_ESSAIS,
  confirmer = false,
} = {}) {
  const schemaPropre = validerIdentSql(schema, 'Schéma PostgreSQL');
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new Error('Liste de tables (--tables) obligatoire pour la purge Temps 2.');
  }
  for (const t of tables) {
    if (typeof t === 'string' && PREFIXE_TABLE_PROTEGEE_RE.test(t)) {
      throw new Error(`Refus de purge Temps 2 : la table « ${t} » appartient au socle protégé.`);
    }
  }
  const tablesUniques = [...new Set(tables.map((t) => validerIdentSql(t, 'Nom de table')))];
  for (const t of tablesUniques) {
    if (PREFIXE_TABLE_PROTEGEE_RE.test(t)) {
      throw new Error(`Refus de purge Temps 2 : la table « ${t} » appartient au socle protégé.`);
    }
  }
  if (!confirmer) {
    throw new Error('Purge Temps 2 refusée : la confirmation explicite (--confirmer) est obligatoire avant tout DROP TABLE RESTRICT.');
  }
  if (!pgUrl || typeof pgUrl !== 'string') {
    throw new Error('Adresse PostgreSQL (pgUrl ou SOCLE_PG_URL) obligatoire pour la purge Temps 2.');
  }

  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    const existantes = [];
    const tablesAbsentes = [];
    for (const table of tablesUniques) {
      const { rows: [r] } = await client.query(
        `SELECT EXISTS (
           SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = $1 AND c.relname = $2 AND c.relkind IN ('r', 'p')
         ) AS ok`,
        [schemaPropre, table],
      );
      if (r.ok) existantes.push(table);
      else tablesAbsentes.push(table);
    }

    let restants = existantes.map((table) => ({
      table,
      sql: `DROP TABLE ${citerIdentSql(schemaPropre)}.${citerIdentSql(table)} RESTRICT`,
    }));
    const tablesSupprimees = [];

    while (restants.length > 0) {
      const suivants = [];
      let progres = false;
      for (const item of restants) {
        await client.query('SAVEPOINT rjs_purge_table');
        try {
          await client.query(item.sql);
          await client.query('RELEASE SAVEPOINT rjs_purge_table');
          tablesSupprimees.push(item.table);
          progres = true;
        } catch (err) {
          await client.query('ROLLBACK TO SAVEPOINT rjs_purge_table');
          await client.query('RELEASE SAVEPOINT rjs_purge_table');
          if (err?.code === '2BP01') {
            suivants.push(item);
          } else {
            throw err;
          }
        }
      }
      if (!progres) {
        // Dépendance étrangère réelle : exécuter hors SAVEPOINT pour propager l'erreur exacte SQLSTATE 2BP01.
        await client.query(suivants[0].sql);
      }
      restants = suivants;
    }

    await client.query('COMMIT');
    return {
      applique: true,
      schema: schemaPropre,
      tables: tablesUniques,
      tablesSupprimees,
      tablesAbsentes,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

async function decouvrirTablesPrefixe({ pgUrl, schema, prefix }) {
  const schemaPropre = validerIdentSql(schema, 'Schéma PostgreSQL');
  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename LIKE $2 ORDER BY tablename`,
      [schemaPropre, `${prefix}\\_%`],
    );
    return rows.map((r) => r.tablename);
  } finally {
    await client.end();
  }
}

function parserArgs(argv) {
  const [commande, ...reste] = argv;
  const opts = {
    commande,
    paquet: null,
    id: null,
    cible: ROOT,
    dryRun: false,
    remplacer: false,
    confirmer: false,
    purgerDonnees: false,
    schema: null,
    tables: [],
    pgUrl: null,
    aide: false,
  };
  for (let i = 0; i < reste.length; i += 1) {
    const a = reste[i];
    if (a === '--paquet') opts.paquet = reste[++i] ?? null;
    else if (a === '--id') opts.id = reste[++i] ?? null;
    else if (a === '--cible') opts.cible = resolve(reste[++i] ?? ROOT);
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--remplacer') opts.remplacer = true;
    else if (a === '--confirmer') opts.confirmer = true;
    else if (a === '--purger-donnees') opts.purgerDonnees = true;
    else if (a === '--schema') opts.schema = reste[++i] ?? null;
    else if (a === '--tables') {
      const brut = String(reste[++i] ?? '');
      opts.tables = brut.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--pg-url') opts.pgUrl = reste[++i] ?? null;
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
  npm run app:installer -- --paquet <dossier|archive.tgz> [--cible <racine>] [--dry-run] [--remplacer]
  npm run app:desinstaller -- --id <application> [--cible <racine>] [--confirmer] [--purger-donnees --schema <schema> --tables <t1,t2> [--pg-url <url>]]`);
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
      if (opts.purgerDonnees && !opts.confirmer) {
        throw new Error('Option --purger-donnees (Temps 2) refusée : ajoutez --confirmer pour exécuter DROP TABLE RESTRICT.');
      }
      let ficheConnue = null;
      if (opts.id && existsSync(join(opts.cible, `shared/applications/${opts.id}.json`))) {
        ficheConnue = chargerFicheApplication(opts.id, { racine: opts.cible }).fiche;
        const res = desinstallerApplication(opts);
        if (!res.applique) {
          console.log(`[dry-run] Désinstallation simulée de « ${res.libelle} » (${res.id}) : ${res.fichiers.length} fichier(s) seraient supprimés.`);
          for (const f of res.fichiers.slice(0, 15)) console.log(`  - ${f}`);
          if (res.fichiers.length > 15) console.log(`  … et ${res.fichiers.length - 15} autre(s).`);
          console.log('Relancez avec --confirmer pour appliquer la suppression.');
        } else {
          console.log(`✓ Application « ${res.libelle} » (${res.id}) désinstallée : ${res.fichiersSupprimes.length} fichier(s) supprimé(s), ${res.dossiersSupprimes.length} dossier(s) vide(s) nettoyé(s).`);
        }
        if (res.avertissementBase && !opts.purgerDonnees) console.log(`ℹ ${res.avertissementBase}`);
      } else if (!opts.purgerDonnees) {
        // Laisse `desinstallerApplication` remonter l'erreur canonique sur fiche introuvable.
        desinstallerApplication(opts);
      }

      if (opts.purgerDonnees) {
        const pgUrl = opts.pgUrl || process.env.SOCLE_PG_URL || process.env.SOCLE_PG_URL_ESSAIS;
        const schema = opts.schema
          || (ficheConnue
            ? (ficheConnue.moteur === 'principal' ? 'public' : (ficheConnue.categorie === 'programme' ? 'Program' : 'Operations'))
            : 'public');
        let tables = opts.tables;
        if (tables.length === 0 && ficheConnue?.section?.prefix && pgUrl) {
          tables = await decouvrirTablesPrefixe({ pgUrl, schema, prefix: ficheConnue.section.prefix });
        }
        const purge = await purgerDonneesApplication({
          tables,
          schema,
          pgUrl,
          confirmer: opts.confirmer,
        });
        console.log(`✓ Purge Temps 2 (DROP TABLE RESTRICT) sur "${purge.schema}" : ${purge.tablesSupprimees.length} table(s) supprimée(s).`);
      }
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}
