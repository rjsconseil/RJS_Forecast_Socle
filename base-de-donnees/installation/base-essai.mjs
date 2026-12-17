// CODE D'INSTALLATION DE LA BASE — BASES D'ESSAI : un schéma PostgreSQL jetable pour les tests, les jeux d'essai, les e2e et
// les contrôles qui ouvrent un socle. Jamais la base du site réel (incident du 28/11/2026).
//
// Adresse : `SOCLE_PG_URL_ESSAIS`, sinon `SOCLE_PG_URL` posée par l'appelant (la CI fournit une base de test).
// Chaque base d'essai est un schéma neuf `essai_<hasard>` de cette base, désigné par le `search_path` de l'adresse
// rendue, INSTALLÉ par l'installateur de la base (installer.mjs) comme une base réelle : chaque test
// rejoue donc toute l'installation. `supprimer()` l'efface, et tous ceux de ce processus sont effacés à sa sortie.
// Refus : si l'adresse désigne la même base (hôte, port, nom) que la configuration du site (api/data/site.env).
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const SITE_ENV = new URL('../../api/data/site.env', import.meta.url).pathname;

/** Hôte, port et nom de base d'une adresse PostgreSQL (sans utilisateur, mot de passe ni options). */
export function memeBase(a, b) {
  if (!a || !b) return false;
  try {
    const x = new URL(a);
    const y = new URL(b);
    const port = (u) => u.port || '5432';
    const hote = (u) => (u.hostname || 'localhost').replace(/^127\.0\.0\.1$|^\[::1\]$/, 'localhost');
    return hote(x) === hote(y) && port(x) === port(y) && x.pathname === y.pathname;
  } catch {
    return a === b;
  }
}

/** L'adresse PostgreSQL du site réel (api/data/site.env), ou null. */
export function adresseDuSite() {
  if (!existsSync(SITE_ENV)) return null;
  const m = /^\s*SOCLE_PG_URL\s*=\s*(.*?)\s*$/m.exec(readFileSync(SITE_ENV, 'utf8'));
  return m?.[1] || null;
}

/** L'adresse de la base qui accueille les schémas d'essai ; erreur explicite si elle manque ou si c'est le site réel. */
export function adresseDesEssais() {
  const url = process.env.SOCLE_PG_URL_ESSAIS || process.env.SOCLE_PG_URL;
  if (!url) {
    throw new Error("Base d'essai : fixer SOCLE_PG_URL_ESSAIS (ou SOCLE_PG_URL) sur une base PostgreSQL de test, jamais celle du site.");
  }
  if (memeBase(url, adresseDuSite())) {
    throw new Error("Base d'essai refusée : c'est la base du site réel (api/data/site.env). Utiliser une base de test (SOCLE_PG_URL_ESSAIS).");
  }
  return url;
}

const OUVERTS = new Set();

async function executer(url, sql) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

let nettoyage = false;
function nettoyerALaSortie() {
  if (nettoyage) return;
  nettoyage = true;
  process.once('beforeExit', async () => {
    for (const essai of [...OUVERTS]) await essai.supprimer().catch(() => {});
  });
}

/**
 * Ouvre un schéma d'essai neuf et l'installe pour les modules donnés (par défaut tous ceux du site), ou pour une
 * liste explicite de collections. `installer: false` : schéma laissé vide (essais de l'installateur lui-même).
 * @param {{ modules?: object[], collections?: string[], installer?: boolean }} [options]
 * @returns {Promise<{ url: string, schema: string, supprimer: () => Promise<void> }>}
 */
export async function ouvrirBaseEssai({ modules, collections, installer = true } = {}) {
  const base = adresseDesEssais();
  const schema = 'essai_' + randomUUID().replaceAll('-', '');
  const racine = new URL(base);
  racine.searchParams.delete('options');
  await executer(racine.href, `CREATE SCHEMA "${schema}"`);
  const url = new URL(racine.href);
  url.searchParams.set('options', `-c search_path=${schema}`);
  const essai = {
    url: url.href,
    schema,
    async supprimer() {
      if (!OUVERTS.delete(essai)) return;
      await executer(racine.href, `DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    },
  };
  OUVERTS.add(essai);
  nettoyerALaSortie();
  if (installer) {
    const { installer: installerBase } = await import('./installer.mjs');
    await installerBase(essai.url, { modules, collections });
  }
  return essai;
}

/**
 * Reprend un schéma d'essai déjà ouvert par un autre processus (son adresse complète, `search_path` compris), par
 * exemple pour écrire un jeu d'essai dans la base d'une API de recette. Refusé si c'est la base du site réel.
 * `supprimer()` ne fait rien : le schéma appartient à celui qui l'a ouvert.
 */
export function reprendreBaseEssai(url) {
  if (memeBase(url, adresseDuSite())) {
    throw new Error("Base d'essai refusée : c'est la base du site réel (api/data/site.env).");
  }
  const schema = /search_path=([A-Za-z0-9_]+)/.exec(decodeURIComponent(new URL(url).searchParams.get('options') ?? ''))?.[1];
  if (!schema?.startsWith('essai_')) throw new Error("Base d'essai : l'adresse doit désigner un schéma essai_… (option search_path).");
  return { url, schema, async supprimer() {} };
}
