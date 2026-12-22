#!/usr/bin/env node
// CODE D'INSTALLATION DE LA BASE — commandes (npm run base:<commande>) :
//   installer      installe une base vide (adresse : --url, sinon SOCLE_PG_URL, sinon api/data/site.env) ;
//   mettre-a-jour  sauvegarde la base, en installe une neuve avec les scripts à jour, y recharge les données, vérifie,
//                  puis échange les deux bases : la neuve prend le nom de l'ancienne, l'ancienne est gardée sous le nom
//                  « <nom>_avant_<AAAAMMJJ_HHMM> ». Le site doit être arrêté (aucune autre connexion). --sans-bascule :
//                  tout sauf l'échange (la base neuve reste sous le nom « <nom>_neuve ») ;
//   sauvegarder    sauvegarde (.dump + empreinte) dans base-de-donnees/sauvegardes/ (hors Git), puis copie hors du poste ;
//   copier         copie hors du poste les sauvegardes qui n'y sont pas encore (SOCLE_SAUVEGARDE_EXTERNE) ;
//                  --dossier <chemin> : celles d'un autre dossier, rangées à part dans le sous-dossier « anciennes » ;
//   eprouver       sauvegarde, copie, restaure la copie dans une base jetable et compare chaque table à l'original ;
//   verifier       la base est-elle installée par les scripts à jour ? tables, colonnes, garanties, objets, liens, cache ;
//   preparer       prépare les résultats des lots CL/MB/MP en mode 'enregistrer' pour un jour (défaut : aujourd'hui) ;
//   nettoyer       purge PARAM_lancements (> --retention-jours, défaut 30) et les lignes de cache des profils disparus.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adresseDuSite, memeBase } from '../moteur/m_base_essai.mjs';
import { installer, planDInstallation } from '../moteur/m_installer.mjs';
import { nettoyerCache, preparer } from '../moteur/m_preparer.mjs';
import { rechargerDepuis } from '../moteur/m_recharger.mjs';
import { CLE_VERSION, versionInstallation } from '../moteur/m_version.mjs';
import { avecBase, avecClient, copierHorsDuPoste, eprouver, horodatage, nomDeBase, sauvegarder } from './sauvegarde.mjs';

const SITE_ENV = fileURLToPath(new URL('../../api/data/site.env', import.meta.url));
const [commande, ...args] = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? (args[i + 1] ?? true) : null; };

function adresse() {
  const url = option('url') || process.env.SOCLE_PG_URL || adresseDuSite();
  if (!url) throw new Error('Adresse de la base inconnue : --url, SOCLE_PG_URL ou api/data/site.env.');
  return url;
}
const masquer = (url) => url.replace(/\/\/[^@/]*@/, '//***@');
const qi = (s) => `"${s.replace(/"/g, '""')}"`;

/** Dossier du disque externe : l'environnement, sinon api/data/site.env, celui-ci pour la seule base du site. */
function dossierExterne(url) {
  if (process.env.SOCLE_SAUVEGARDE_EXTERNE) return process.env.SOCLE_SAUVEGARDE_EXTERNE;
  if (!existsSync(SITE_ENV) || !memeBase(url, adresseDuSite())) return null;
  return /^\s*SOCLE_SAUVEGARDE_EXTERNE\s*=\s*(.*?)\s*$/m.exec(readFileSync(SITE_ENV, 'utf8'))?.[1] || null;
}

/** Sauvegarde, puis copie hors du poste. Une copie impossible est signalée sans faire échouer la sauvegarde. */
async function sauvegarderEtCopier(url, etiquette) {
  const sauvegarde = await sauvegarder(url, etiquette);
  const copieExterne = await copierHorsDuPoste(dossierExterne(url));
  if (copieExterne.etat !== 'a-jour') console.warn(`⚠ Sauvegarde seulement sur ce poste. ${copieExterne.message}`);
  return { ...sauvegarde, copieExterne };
}

async function verifier(url) {
  const attendu = versionInstallation();
  const plan = await planDInstallation();
  return avecClient(url, async (c) => {
    const hasM = Boolean((await c.query(`SELECT to_regclass('"M_store"') AS t`)).rows[0].t);
    const hasParam = !hasM && Boolean((await c.query(`SELECT to_regclass('"PARAM_store"') AS t`)).rows[0].t);
    if (!hasM && !hasParam) return { installee: false, message: 'Base non installée.' };
    const p = hasM ? 'M' : 'PARAM';
    const vueGar = hasM ? '"M_VIEW_garanties"' : '"VIEW_PARAM_garanties"';
    const vueOrph = hasM ? '"M_VIEW_orphelins"' : '"VIEW_PARAM_orphelins"';
    const version = (await c.query(`SELECT value FROM "${p}_store" WHERE key = $1`, [CLE_VERSION])).rows[0]?.value;
    const tables = new Set((await c.query(`SELECT table_name FROM "${p}_tables"`)).rows.map((r) => r.table_name));
    const manquantes = hasM ? plan.filter((t) => !tables.has(t.table)).map((t) => t.table) : [];
    const compte = async (sql) => (await c.query(sql)).rows[0].n;
    const { rows: [cacheStat] } = await c.query(`
      SELECT
        (SELECT count(*)::int FROM "${p}_empreintes") AS empreintes,
        (SELECT count(*)::int FROM "${p}_lancements") AS lancements,
        coalesce((SELECT sum(n_dead_tup)::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${p}_empreintes', '${p}_lancements', 'M_versions'))), 0) AS "tuplesMorts",
        coalesce((SELECT sum(pg_total_relation_size(relid))::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${p}_empreintes', '${p}_lancements', 'M_versions'))), 0) AS "tailleOctets"`);
    return {
      installee: true,
      aJour: hasM && version ? JSON.parse(version) === attendu : false,
      version: version ? JSON.parse(version) : null,
      versionDesScripts: attendu,
      tablesManquantes: manquantes,
      colonnes: await compte(`SELECT count(*)::int AS n FROM "${p}_colonnes"`),
      objetsSql: await compte(`SELECT count(*)::int AS n FROM "${p}_objets_sql"`),
      lectures: await compte(`SELECT count(*)::int AS n FROM "${p}_lectures"`),
      garanties: await compte(`SELECT count(*)::int AS n FROM ${vueGar}`),
      garantiesNonValidees: await compte(`SELECT count(*)::int AS n FROM ${vueGar} WHERE NOT validee`),
      liensCasses: await compte(`SELECT count(*)::int AS n FROM ${vueOrph}`),
      cache: {
        empreintes: cacheStat.empreintes,
        lancements: cacheStat.lancements,
        tuplesMorts: Number(cacheStat.tuplesMorts),
        tailleOctets: Number(cacheStat.tailleOctets),
      },
    };
  });
}

async function mettreAJour(url) {
  const nom = nomDeBase(url);
  const neuve = `${nom}_neuve`;
  const maintenance = avecBase(url, 'postgres');
  // Le site doit être arrêté : personne d'autre ne doit écrire pendant la copie, ni être connecté à l'échange.
  const autres = await avecClient(url, async (c) => (await c.query(
    'SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()')).rows[0].n);
  if (autres) throw new Error(`${autres} autre(s) connexion(s) à « ${nom} » : arrête le site avant la mise à jour.`);
  const sauvegarde = await sauvegarderEtCopier(url, 'avant-mise-a-jour');
  console.log(`Sauvegarde : ${sauvegarde.fichier} (${sauvegarde.octets} octets)`);
  await avecClient(maintenance, async (c) => {
    if ((await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [neuve])).rowCount) {
      throw new Error(`La base « ${neuve} » existe déjà (mise à jour précédente interrompue ?) : la supprimer ou la renommer d'abord.`);
    }
    await c.query(`CREATE DATABASE ${qi(neuve)} TEMPLATE template0`);
  });
  let compteRendu;
  try {
    compteRendu = await installer(avecBase(url, neuve), { recharger: (client, plan) => rechargerDepuis(url, client, plan) });
  } catch (err) {
    await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${qi(neuve)}`));
    throw err;
  }
  const controle = await verifier(avecBase(url, neuve));
  if (!controle.aJour || controle.tablesManquantes.length) throw new Error(`Base neuve incomplète : ${JSON.stringify(controle)}`);
  let gardee = null;
  if (!option('sans-bascule')) {
    gardee = `${nom}_avant_${horodatage().slice(0, 13)}`;
    await avecClient(maintenance, async (c) => {
      await c.query(`ALTER DATABASE ${qi(nom)} RENAME TO ${qi(gardee)}`);
      await c.query(`ALTER DATABASE ${qi(neuve)} RENAME TO ${qi(nom)}`);
    });
  }
  return { base: nom, neuve: gardee ? nom : neuve, ancienneGardeeSous: gardee, sauvegarde: sauvegarde.fichier, copieExterne: sauvegarde.copieExterne, ...compteRendu, controle };
}

try {
  const url = adresse();
  let resultat;
  if (commande === 'installer') resultat = await installer(url);
  else if (commande === 'mettre-a-jour') resultat = await mettreAJour(url);
  else if (commande === 'sauvegarder') resultat = await sauvegarderEtCopier(url);
  else if (commande === 'copier') {
    const dossier = option('dossier');
    resultat = await copierHorsDuPoste(dossierExterne(url), dossier ? { dossier: resolve(dossier), sousDossier: 'anciennes' } : {});
    if (resultat.etat !== 'a-jour') process.exitCode = 1;
  } else if (commande === 'eprouver') resultat = await eprouver(url, { externe: dossierExterne(url) });
  else if (commande === 'verifier') {
    resultat = await verifier(url);
    if (!resultat.aJour || resultat.tablesManquantes?.length) process.exitCode = 1;
  } else if (commande === 'preparer') {
    resultat = await preparer(url, { jour: option('jour') || undefined, profil: option('profil') || null });
  } else if (commande === 'nettoyer') {
    resultat = await nettoyerCache(url, { retentionJours: option('retention-jours') ?? 30 });
  } else {
    console.error('Commandes : installer | mettre-a-jour [--sans-bascule] | sauvegarder | copier [--dossier <chemin>] | eprouver | verifier | preparer [--jour AAAA-MM-JJ] [--profil id] | nettoyer [--retention-jours 30]  (option --url <adresse>)');
    process.exit(2);
  }
  console.log(`Base : ${masquer(url)}`);
  console.log(JSON.stringify(resultat, null, 2));
} catch (err) {
  console.error(`Échec : ${err.message}`);
  process.exitCode = 1;
}
