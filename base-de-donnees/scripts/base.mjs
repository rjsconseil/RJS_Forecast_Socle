#!/usr/bin/env node
// CODE D'INSTALLATION DE LA BASE — commandes (npm run base:<commande>) :
//   installer      installe une base vide (adresse : --url, sinon SOCLE_PG_URL, sinon api/data/site.env) ;
//   mettre-a-jour  sauvegarde la base, en installe une neuve avec les scripts à jour, y recharge les données, vérifie,
//                  puis échange les deux bases : la neuve prend le nom de l'ancienne, l'ancienne est gardée sous le nom
//                  « <nom>_avant_<AAAAMMJJ_HHMM> ». Le site doit être arrêté (aucune autre connexion). --sans-bascule :
//                  tout sauf l'échange (la base neuve reste sous le nom « <nom>_neuve ») ;
//   renommer-moteur  mise à niveau SUR PLACE d'une base aux anciens noms français du moteur : sauvegarde, puis renomme les objets
//                  en une transaction, sans recopier de données (base de plusieurs Go), et compare à une base modèle avant de
//                  valider. Au premier écart, rien n'est changé. Le site doit être arrêté ;
//   sauvegarder    sauvegarde (.dump + empreinte) dans base-de-donnees/sauvegardes/ (hors Git), puis copie hors du poste ;
//   copier         copie hors du poste les sauvegardes qui n'y sont pas encore (SOCLE_SAUVEGARDE_EXTERNE) ;
//                  --dossier <chemin> : celles d'un autre dossier, rangées à part dans le sous-dossier « anciennes » ;
//   SOCLE_SAUVEGARDES=non (environnement ou api/data/site.env) coupe toutes les sauvegardes : « sauvegarder » et « eprouver » sont
//                  refusées, les mises à jour continuent sans sauvegarde. --forcer : en faire une quand même ;
//   eprouver       sauvegarde, copie, restaure la copie dans une base jetable et compare chaque table à l'original ;
//   verifier       la base est-elle installée par les scripts à jour ? tables, colonnes, garanties, objets, liens, cache ;
//   preparer       prépare les résultats des lots CL/MB/MP en mode 'enregistrer' pour un jour (défaut : aujourd'hui) ;
//   installer-chub installe la pile des CHUB déclarés dans la topologie (--chub <id> : un seul) : leur schéma, leur moteur et leur
//                  propre moteur de Financement. Un CHUB déjà installé est seulement vérifié, jamais réécrit ;
//   nettoyer       purge PARAM_lancements (> --retention-jours, défaut 30) et les lignes de cache des profils disparus.
import { resolve } from 'node:path';
import { adresseDuSite } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { m_urlWithSchema } from '../../m_moteur/base-de-donnees/m_standalone.mjs';
import { nettoyerCache, preparer } from '../../m_moteur/base-de-donnees/m_prepare.mjs';
import { rechargerDepuis } from '../installation/recharger.mjs';
import { installerMoteurExploitation, verifierMoteurExploitation } from '../installation/programme-exploitation.mjs';
import { installerMoteur2iam, verifierMoteur2iam } from '../installation/moteur-2iam.mjs';
import { detacherHoteSecondaireFinancement, installerFinancementAutonome, verifierIntegriteFinancement } from '../installation/financement.mjs';
import { CLE_VERSION, versionInstallation } from '../../m_moteur/base-de-donnees/m_version.mjs';
import { avecBase, avecClient, copierHorsDuPoste, eprouver, horodatage, nomDeBase, reglageDeSauvegarde, sauvegarder, sauvegardesCoupees } from './sauvegarde.mjs';
import { chargerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { chubStores, installChub, reloadChubs } from './chubs.mjs';
import { renameEngine, schemasToRename, structure } from '../installation/rename-engine.mjs';
import { verifier } from './verifier.mjs';

const [commande, ...args] = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? (args[i + 1] ?? true) : null; };

function adresse() {
  const url = option('url') || process.env.SOCLE_PG_URL || adresseDuSite();
  if (!url) throw new Error('Adresse de la base inconnue : --url, SOCLE_PG_URL ou api/data/site.env.');
  return url;
}
const masquer = (url) => url.replace(/\/\/[^@/]*@/, '//***@');
const qi = (s) => `"${s.replace(/"/g, '""')}"`;

const dossierExterne = (url) => reglageDeSauvegarde('SOCLE_SAUVEGARDE_EXTERNE', url);
const coupees = (url) => sauvegardesCoupees(url) && !option('forcer');

/**
 * Sauvegarde, puis copie hors du poste. Une copie impossible est signalée sans faire échouer la sauvegarde. Sauvegardes
 * coupées par réglage : la mise à jour continue sans filet, et le dit.
 */
async function sauvegarderEtCopier(url, etiquette) {
  if (coupees(url)) {
    console.warn('⚠ Aucune sauvegarde avant cette opération : SOCLE_SAUVEGARDES=non. Ajouter -- --forcer pour en faire une.');
    return { fichier: null, octets: 0, copieExterne: null };
  }
  const sauvegarde = await sauvegarder(url, etiquette);
  const copieExterne = await copierHorsDuPoste(dossierExterne(url));
  if (copieExterne.etat !== 'a-jour') console.warn(`⚠ Sauvegarde seulement sur ce poste. ${copieExterne.message}`);
  return { ...sauvegarde, copieExterne };
}

/** Une sauvegarde demandée alors qu'elles sont coupées est refusée, jamais annoncée comme faite. */
function exigerSauvegardes(url) {
  if (coupees(url)) throw new Error('Les sauvegardes de cette base sont coupées (SOCLE_SAUVEGARDES=non). Ajouter -- --forcer pour en faire une quand même.');
}

/** Le site doit être arrêté : personne d'autre ne doit écrire, ni être connecté. */
async function exigerSiteArrete(url) {
  const autres = await avecClient(url, async (c) => (await c.query(
    'SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()')).rows[0].n);
  if (autres) throw new Error(`${autres} autre(s) connexion(s) à « ${nomDeBase(url)} » : arrête le site avant la mise à jour.`);
}

async function renommerMoteur(url) {
  const nom = nomDeBase(url);
  const modele = `${nom}_modele`;
  const maintenance = avecBase(url, 'postgres');
  await exigerSiteArrete(url);
  const schemas = await avecClient(url, schemasToRename);
  if (!schemas.length) return { base: nom, renamed: false, message: 'Aucun ancien nom du moteur dans cette base.' };
  // --sans-sauvegarde ou sauvegardes coupées : seule l'ancienne structure est gardée (quelques Mo), sans aucune donnée.
  const sauvegarde = args.includes('--sans-sauvegarde') || coupees(url)
    ? await sauvegarder(url, 'structure-avant-renommage', { structureSeule: true })
    : await sauvegarderEtCopier(url, 'avant-renommage');
  console.log(`Sauvegarde : ${sauvegarde.fichier} (${sauvegarde.octets} octets)`);
  await avecClient(maintenance, async (c) => {
    if ((await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [modele])).rowCount) throw new Error(`La base « ${modele} » existe déjà : la supprimer ou la renommer d'abord.`);
    await c.query(`CREATE DATABASE ${qi(modele)} TEMPLATE template0`);
  });
  let bilan;
  try {
    // La base modèle est vide : elle donne la structure attendue, puis disparaît.
    await installer(avecBase(url, modele));
    for (const store of chubStores(chargerTopologie(), { principalUrl: adresse() })) {
      if (schemas.includes(store.chub.schema)) await installChub({ ...store, database: avecBase(url, modele), url: m_urlWithSchema(avecBase(url, modele), store.chub.schema) });
    }
    const attendue = await avecClient(avecBase(url, modele), structure);
    bilan = await avecClient(url, (c) => renameEngine(c, attendue));
  } finally {
    await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${qi(modele)}`));
  }
  const controle = await verifier(url);
  if (!controle.aJour) process.exitCode = 1;
  return { base: nom, ...bilan, sauvegarde: sauvegarde.fichier, copieExterne: sauvegarde.copieExterne, controle };
}

async function mettreAJour(url) {
  const nom = nomDeBase(url);
  const neuve = `${nom}_neuve`;
  const maintenance = avecBase(url, 'postgres');
  await exigerSiteArrete(url);
  const sauvegarde = await sauvegarderEtCopier(url, 'avant-mise-a-jour');
  if (sauvegarde.fichier) console.log(`Sauvegarde : ${sauvegarde.fichier} (${sauvegarde.octets} octets)`);
  await avecClient(maintenance, async (c) => {
    if ((await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [neuve])).rowCount) {
      throw new Error(`La base « ${neuve} » existe déjà (mise à jour précédente interrompue ?) : la supprimer ou la renommer d'abord.`);
    }
    await c.query(`CREATE DATABASE ${qi(neuve)} TEMPLATE template0`);
  });
  let compteRendu;
  try {
    // Une base peut porter le site, d'autres CHUB, ou les deux : chacun est réinstallé avec ses données.
    const chubs = chubStores(chargerTopologie(), { principalUrl: adresse() });
    const siteInstalle = await avecClient(url, async (c) => (await c.query(`SELECT to_regclass('"M_store"') IS NOT NULL OR to_regclass('"PARAM_store"') IS NOT NULL AS ok`)).rows[0].ok);
    compteRendu = siteInstalle ? await installer(avecBase(url, neuve), {
      ancienneUrl: url,
      recharger: (client, plan) => rechargerDepuis(url, client, plan),
    }) : {};
    const chubsRecharges = await reloadChubs(chubs, { oldDatabase: url, newDatabase: avecBase(url, neuve) });
    if (!siteInstalle && !chubsRecharges.length) throw new Error('Rien à mettre à jour : ni le site ni un CHUB de la topologie dans cette base.');
    compteRendu = { ...compteRendu, ...(chubsRecharges.length ? { chubs: chubsRecharges } : {}), siteInstalle };
  } catch (err) {
    await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${qi(neuve)}`));
    throw err;
  }
  const controle = compteRendu.siteInstalle ? await verifier(avecBase(url, neuve)) : null;
  if (controle && (!controle.aJour || controle.tablesManquantes.length)) throw new Error(`Base neuve incomplète : ${JSON.stringify(controle)}`);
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
  else if (commande === 'installer-chub') {
    const demande = option('chub');
    const stores = chubStores(chargerTopologie(), { principalUrl: url }).filter((s) => !demande || s.chub.id === demande);
    if (!stores.length) throw new Error(demande ? `Le CHUB « ${demande} » n’est pas dans la topologie.` : 'Aucun autre CHUB dans la topologie.');
    resultat = [];
    for (const store of stores) resultat.push(await installChub(store));
    if (resultat.some((r) => !r.check.aJour)) process.exitCode = 1;
  }
  else if (commande === 'installer-jambe2') resultat = await installerMoteurExploitation(url, { hostSchema: 'public' });
  else if (commande === 'installer-2iam') {
    const ver = versionInstallation();
    const lit = `'${ver.replaceAll("'", "''")}'`;
    resultat = await avecClient(url, async (c) => {
      const inst = await installerMoteur2iam(c, { hostSchema: 'public', force: Boolean(option('force')) });
      for (const sch of ['public', 'Program']) {
        const hasStore = Boolean((await c.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${qi(sch)}."M_store"`])).rows[0]?.ok);
        if (!hasStore) continue;
        await c.query(`INSERT INTO ${qi(sch)}."M_store" (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [CLE_VERSION, JSON.stringify(ver)]);
        await c.query(`CREATE OR REPLACE FUNCTION ${qi(sch)}."M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${lit}::text $$`);
      }
      const verif = await verifierMoteur2iam(c, 'public');
      return { version: ver, installation: inst, verification: verif };
    });
  }
  else if (commande === 'installer-financement') {
    const schemaCible = option('schema') || 'Financement';
    resultat = await avecClient(url, async (c) => {
      const inst = await installerFinancementAutonome(c, {
        schema: schemaCible,
        force: Boolean(option('force')),
        hostSchema: option('host-schema') || 'public',
        synchroniserHote: !option('sans-synchro'),
      });
      return inst;
    });
  }
  else if (commande === 'detacher-financement-jambe2') {
    resultat = await avecClient(url, async (c) => {
      const detache = await detacherHoteSecondaireFinancement(c, { primarySchema: 'public', secondarySchema: 'Program' });
      return detache;
    });
  }
  else if (commande === 'verifier-jambe2') {
    resultat = await avecClient(url, async (c) => {
      const m2 = await verifierMoteurExploitation(c, 'public');
      const fin = await verifierIntegriteFinancement(c, 'public');
      return {
        ...m2,
        financementJambe1: { schema: fin.schema, anomalies: fin.anomalies },
        aJour: Boolean(m2.installe && m2.anomalies === 0 && m2.financementDetache && fin.anomalies === 0),
      };
    });
    if (!resultat.aJour) process.exitCode = 1;
  }
  else if (commande === 'renommer-moteur') resultat = await renommerMoteur(url);
  else if (commande === 'mettre-a-jour') resultat = await mettreAJour(url);
  else if (commande === 'sauvegarder') { exigerSauvegardes(url); resultat = await sauvegarderEtCopier(url); }
  else if (commande === 'copier') {
    const dossier = option('dossier');
    resultat = await copierHorsDuPoste(dossierExterne(url), dossier ? { dossier: resolve(dossier), sousDossier: 'anciennes' } : {});
    if (resultat.etat !== 'a-jour') process.exitCode = 1;
  } else if (commande === 'eprouver') { exigerSauvegardes(url); resultat = await eprouver(url, { externe: dossierExterne(url) }); }
  else if (commande === 'verifier') {
    resultat = await verifier(url);
    if (!resultat.aJour || resultat.tablesManquantes?.length) process.exitCode = 1;
  } else if (commande === 'preparer') {
    resultat = await preparer(url, { jour: option('jour') || undefined, profil: option('profil') || null });
  } else if (commande === 'nettoyer') {
    resultat = await nettoyerCache(url, { retentionJours: option('retention-jours') ?? 30 });
  } else {
    console.error('Commandes : installer | installer-chub [--chub <id>] | mettre-a-jour [--sans-bascule] | renommer-moteur [--sans-sauvegarde] | sauvegarder | copier [--dossier <chemin>] | eprouver | verifier | preparer [--jour AAAA-MM-JJ] [--profil id] | nettoyer [--retention-jours 30]  (option --url <adresse>)');
    process.exit(2);
  }
  console.log(`Base : ${masquer(url)}`);
  console.log(JSON.stringify(resultat, null, 2));
} catch (err) {
  console.error(`Échec : ${err.message}`);
  process.exitCode = 1;
}
