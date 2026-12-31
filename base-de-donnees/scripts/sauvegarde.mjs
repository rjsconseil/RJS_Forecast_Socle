// CODE D'INSTALLATION DE LA BASE — SAUVEGARDES : un seul format (.dump de pg_dump + empreinte .sha256, relu par
// deploy/restore-pg.sh), la copie hors du poste et l'épreuve de restauration.
//
// La copie part vers SOCLE_SAUVEGARDE_EXTERNE (ex. /Volumes/Sauvegardes/Forecast), un dossier d'un disque externe
// CHIFFRÉ. Elle est refusée si le disque est absent, si le dossier est sur le disque du poste ou si le chiffrement
// n'est pas constaté. Un disque débranché ne bloque jamais une sauvegarde : la copie suivante rattrape le retard.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync, copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync,
  statSync, writeFileSync,
} from 'node:fs';
import { basename, delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { adresseDuSite, memeBase } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

export const SAUVEGARDES = fileURLToPath(new URL('../sauvegardes/', import.meta.url));
const SITE_ENV = fileURLToPath(new URL('../../api/data/site.env', import.meta.url));
const RESTAURER = fileURLToPath(new URL('../../deploy/restore-pg.sh', import.meta.url));

export const nomDeBase = (url) => decodeURIComponent(new URL(url).pathname.slice(1));
export const avecBase = (url, nom) => { const u = new URL(url); u.pathname = '/' + encodeURIComponent(nom); return u.href; };
export const horodatage = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
const qi = (s) => `"${s.replace(/"/g, '""')}"`;

export async function avecClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

async function empreinte(fichier) {
  const h = createHash('sha256');
  for await (const morceau of createReadStream(fichier)) h.update(morceau);
  return h.digest('hex');
}
const empreinteNotee = (fichier) => (existsSync(`${fichier}.sha256`)
  ? readFileSync(`${fichier}.sha256`, 'utf8').trim().split(/\s+/)[0] : null);
const noterEmpreinte = (fichier, sha, nom = basename(fichier)) =>
  writeFileSync(`${fichier}.sha256`, `${sha}  ${nom}\n`, { mode: 0o600 });

/** Un réglage des sauvegardes : l'environnement, sinon api/data/site.env, celui-ci pour la seule base du site. */
export function reglageDeSauvegarde(nom, url) {
  if (process.env[nom]) return process.env[nom];
  if (!existsSync(SITE_ENV) || !memeBase(url, adresseDuSite())) return null;
  return new RegExp(`^\\s*${nom}\\s*=\\s*(.*?)\\s*$`, 'm').exec(readFileSync(SITE_ENV, 'utf8'))?.[1] || null;
}

/** `SOCLE_SAUVEGARDES=non` : rien ne sauvegarde plus cette base sans une demande explicite (`-- --forcer`). */
export const sauvegardesCoupees = (url) => /^(?:non|0|off|false)$/i.test(reglageDeSauvegarde('SOCLE_SAUVEGARDES', url) ?? '');

/** Sauvegarde la base : fichier .dump compressé et empreinte, lisibles du seul propriétaire, posés une fois complets. */
export async function sauvegarder(url, etiquette = 'sauvegarde', { dossier = SAUVEGARDES, instantane = null, structureSeule = false } = {}) {
  mkdirSync(dossier, { recursive: true });
  const nom = `${nomDeBase(url)}-${etiquette}-${horodatage()}.dump`;
  const fichier = join(dossier, nom);
  if (existsSync(fichier)) throw new Error(`Sauvegarde déjà présente : ${fichier}`);
  const temporaire = mkdtempSync(join(dossier, '.sauvegarde-'));
  try {
    const brut = join(temporaire, nom);
    execFileSync(process.env.PG_DUMP || 'pg_dump', ['--format=custom', '--no-owner', '--no-privileges', '--file', brut,
      ...(structureSeule ? ['--schema-only'] : []), ...(instantane ? [`--snapshot=${instantane}`] : []), '--dbname', url], { stdio: 'inherit' });
    chmodSync(brut, 0o600);
    const sha256 = await empreinte(brut);
    noterEmpreinte(brut, sha256);
    renameSync(`${brut}.sha256`, `${fichier}.sha256`);
    renameSync(brut, fichier);
    return { fichier, octets: statSync(fichier).size, sha256 };
  } finally {
    rmSync(temporaire, { recursive: true, force: true });
  }
}

/** Fiche du volume donnée par macOS (diskutil), pour le point de montage qui porte ce chemin. */
function ficheDuVolume(chemin) {
  let montage = resolve(chemin);
  while (dirname(montage) !== montage && statSync(dirname(montage)).dev === statSync(montage).dev) montage = dirname(montage);
  const r = spawnSync('diskutil', ['info', '-plist', montage], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
}
// Seule la clé FileVault prouve un mot de passe : Encryption vaut aussi true sur un volume interne sans FileVault.
export const ficheDitChiffre = (fiche) => /<key>FileVault<\/key>\s*<true\/>/.test(fiche);
// Une image disque montée se dit externe, mais son fichier est sur le poste.
export const ficheDitExterne = (fiche) => /<key>Internal<\/key>\s*<false\/>/.test(fiche)
  && !/<key>BusProtocol<\/key>\s*<string>Disk Image<\/string>/.test(fiche);

/** Sur Mac, le système dit si le volume est chiffré. Ailleurs, l'exploitant l'affirme (SOCLE_SAUVEGARDE_EXTERNE_CHIFFREE=1). */
const volumeChiffre = (chemin) => (process.platform === 'darwin'
  ? ficheDitChiffre(ficheDuVolume(chemin)) : process.env.SOCLE_SAUVEGARDE_EXTERNE_CHIFFREE === '1');

/** Un autre volume ne suffit pas sur Mac : le disque interne en porte plusieurs. */
const surUnAutreDisque = (chemin, reference) => statSync(chemin).dev !== statSync(reference).dev
  && (process.platform !== 'darwin' || ficheDitExterne(ficheDuVolume(chemin)));

/**
 * Copie hors du poste toutes les sauvegardes qui n'y sont pas encore, puis relit chaque copie pour en contrôler
 * l'empreinte. Rend { etat, … } : non-configuree | disque-absent | refusee | echec | a-jour.
 */
export async function copierHorsDuPoste(externe, {
  dossier = SAUVEGARDES, sousDossier = null, chiffre = volumeChiffre, autreDisque = surUnAutreDisque,
} = {}) {
  if (!externe) return { etat: 'non-configuree', message: 'SOCLE_SAUVEGARDE_EXTERNE est absente : aucune copie hors du poste.' };
  try {
    if (!isAbsolute(externe)) return { etat: 'refusee', message: 'SOCLE_SAUVEGARDE_EXTERNE doit être un chemin absolu.' };
    // Le dossier du disque doit déjà exister : le créer écrirait sur le poste quand le disque est débranché.
    if (!existsSync(externe)) return { etat: 'disque-absent', message: `Dossier introuvable : ${externe}. Brancher le disque, puis npm run base:copier.` };
    if (!autreDisque(externe, dossier)) return { etat: 'refusee', message: `${externe} n'est pas sur un disque externe : même disque que les sauvegardes.` };
    if (!chiffre(externe)) return { etat: 'refusee', message: `Le disque de ${externe} n'est pas chiffré, ou son chiffrement n'a pas pu être constaté.` };
    const destination = sousDossier ? join(externe, sousDossier) : externe;
    mkdirSync(destination, { recursive: true });
    const copiees = [];
    const alterees = [];
    const noms = readdirSync(dossier).filter((n) => /\.(?:dump|sql)$/.test(n)).sort();
    for (const nom of noms) {
      const source = join(dossier, nom);
      const cible = join(destination, nom);
      const attendue = empreinteNotee(source);
      if (existsSync(cible) && empreinteNotee(cible) && (!attendue || attendue === empreinteNotee(cible))
        && statSync(cible).size === statSync(source).size) continue;
      const sha = await empreinte(source);
      if (attendue && attendue !== sha) { alterees.push(nom); continue; }
      const partiel = `${cible}.partiel`;
      copyFileSync(source, partiel);
      chmodSync(partiel, 0o600);
      if (await empreinte(partiel) !== sha) { rmSync(partiel, { force: true }); throw new Error(`Copie infidèle : ${nom}`); }
      noterEmpreinte(cible, sha);
      renameSync(partiel, cible);
      copiees.push(nom);
    }
    if (alterees.length) return { etat: 'echec', message: `Sauvegardes altérées sur le poste, non copiées : ${alterees.join(', ')}`, copiees };
    return { etat: 'a-jour', dossier: destination, sauvegardes: noms.length, copiees };
  } catch (err) {
    return { etat: 'echec', message: err.message };
  }
}

/** Nombre de lignes et empreinte du contenu de chaque table et valeur de chaque séquence, indépendants de l'ordre physique. */
async function releverContenu(client) {
  // Toutes les tables ordinaires des schémas du site : ce sont elles que pg_dump emporte avec leurs données.
  const { rows: tables } = await client.query(`
    SELECT n.nspname AS schema, c.relname AS nom, c.relkind AS sorte
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r', 'S') AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
    ORDER BY n.nspname, c.relname`);
  const releve = {};
  for (const t of tables) {
    const table = `${qi(t.schema)}.${qi(t.nom)}`;
    const { rows: [r] } = await client.query(t.sorte === 'S'
      ? `SELECT last_value::text AS lignes, is_called::text AS contenu FROM ${table}`
      : `SELECT count(*)::text AS lignes, coalesce(md5(string_agg(e, '' ORDER BY e COLLATE "C")), '') AS contenu
         FROM (SELECT md5(x::text) AS e FROM ${table} AS x) AS empreintes`);
    releve[`${t.schema}.${t.nom}`] = `${r.lignes}|${r.contenu}`;
  }
  return releve;
}

/**
 * Épreuve de restauration : sauvegarde la base, copie hors du poste, restaure LA COPIE dans une base jetable et compare
 * chaque table à l'original, lu dans le même instantané que la sauvegarde. Le site peut rester ouvert. La base jetable
 * est supprimée à la fin ; la base d'origine n'est que lue. `surLaCopie(adresse)` : contrôles à faire sur la base
 * restaurée avant sa suppression ; son résultat est rendu dans `controle`.
 */
export async function eprouver(url, {
  externe = null, dossier = SAUVEGARDES, copier = copierHorsDuPoste, etiquette = 'epreuve', surLaCopie = null,
} = {}) {
  const maintenance = avecBase(url, 'postgres');
  const essai = `essai_restauration_${horodatage()}_${process.pid}`;
  const { origine, sauvegarde } = await avecClient(url, async (c) => {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: [{ instantane }] } = await c.query('SELECT pg_export_snapshot() AS instantane');
    const faite = await sauvegarder(url, etiquette, { dossier, instantane });
    const contenu = await releverContenu(c);
    await c.query('COMMIT');
    return { origine: contenu, sauvegarde: faite };
  });
  const copie = await copier(externe, { dossier });
  if (externe && copie.etat !== 'a-jour') throw new Error(`Copie hors du poste : ${copie.message}`);
  const fichier = externe ? join(externe, basename(sauvegarde.fichier)) : sauvegarde.fichier;
  await avecClient(maintenance, (c) => c.query(`CREATE DATABASE ${qi(essai)} TEMPLATE template0`));
  try {
    // psql et pg_restore de la même version que PG_DUMP quand celui-ci est donné par son chemin.
    const outils = process.env.PG_DUMP && isAbsolute(process.env.PG_DUMP) ? dirname(process.env.PG_DUMP) + delimiter : '';
    const r = spawnSync('bash', [RESTAURER, fichier], {
      encoding: 'utf8', env: { ...process.env, PATH: outils + process.env.PATH, TARGET_PG_URL: avecBase(url, essai) },
    });
    if (r.status !== 0) throw new Error(`Restauration en échec : ${(r.stderr || r.stdout || '').trim().split('\n').slice(-5).join('\n')}`);
    const restauree = await avecClient(avecBase(url, essai), releverContenu);
    const ecarts = [...new Set([...Object.keys(origine), ...Object.keys(restauree)])].filter((t) => origine[t] !== restauree[t]);
    if (ecarts.length) throw new Error(`Restauration différente de l'original : ${ecarts.join(', ')}`);
    const controle = surLaCopie ? await surLaCopie(avecBase(url, essai)) : null;
    return {
      reussie: true, restaureeDepuis: fichier, tablesEtSequencesIdentiques: Object.keys(origine).length, sauvegarde, copieExterne: copie,
      ...(controle ? { controle } : {}),
    };
  } finally {
    await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${qi(essai)}`));
  }
}
