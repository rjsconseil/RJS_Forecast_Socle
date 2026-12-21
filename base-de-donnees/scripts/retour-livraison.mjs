// Préparation commune aux deux cibles. Le retour automatique n'est permis que pendant
// cette phase, services arrêtés. Après leur ouverture, une reprise est toujours manuelle.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const racine = fileURLToPath(new URL('../..', import.meta.url));
const empreinte = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const versionValide = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);

export function verifierEtat(etat, statut, versionAttendue = '', avant = false) {
  if (!etat?.installee || !versionValide(etat.version) || !versionValide(etat.versionDesScripts)
      || (versionAttendue && etat.versionDesScripts !== versionAttendue)
      || etat.garantiesNonValidees !== 0 || etat.liensCasses !== 0 || !Array.isArray(etat.tablesManquantes)) {
    throw new Error('Base non vérifiable, endommagée ou version différente du paquet certifié.');
  }
  if (avant && statut === 1 && etat.aJour === false && etat.version !== etat.versionDesScripts) return 'migrer';
  if (statut !== 0 || etat.aJour !== true || etat.version !== etat.versionDesScripts || etat.tablesManquantes.length) {
    throw new Error('Contrôle de base non conforme.');
  }
  return 'conforme';
}

function commande(nom, avant = false) {
  const res = spawnSync(process.execPath, ['base-de-donnees/scripts/base.mjs', nom], {
    cwd: racine, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024,
  });
  if (res.status !== 0 && !(avant && res.status === 1)) {
    throw new Error(`Échec de base:${nom}. Vérifier la cible et ses sauvegardes avant toute reprise.`);
  }
  const debut = res.stdout.indexOf('{');
  if (debut < 0) throw new Error(`Rapport absent pour base:${nom}.`);
  return { etat: JSON.parse(res.stdout.slice(debut)), statut: res.status };
}

async function avecBase(adresse, fn) {
  const client = new pg.Client({ connectionString: adresse, connectionTimeoutMillis: 5000 });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

// Cette empreinte n'est jamais enregistrée sur disque. Elle appartient à cette tentative seule.
export async function releverCible(adresse, archive = false) {
  const url = new URL(adresse);
  const base = url.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(base) || base.length > (archive ? 63 : 43) || /^(postgres|template[01])$/i.test(base)
    || ['options', 'database', 'dbname'].some(k => url.searchParams.has(k))) throw new Error('Cible de migration ambiguë.');
  return avecBase(adresse, async client => {
    const { rows: [p] } = await client.query(`SELECT to_regclass('"M_store"') IS NOT NULL AS m`);
    const prefix = p.m ? 'M' : 'PARAM';
    const { rows: [r] } = await client.query(`
      SELECT current_database() AS base, oid, current_user AS role,
        (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND backend_type = 'client backend') AS sessions,
        (SELECT value FROM "${prefix}_store" WHERE key = '@installation') AS version,
        (SELECT max(seq) FROM "${prefix}_journal") AS seq,
        (SELECT count(*) FROM "${prefix}_journal") AS lignes,
        (SELECT json_agg(p ORDER BY p.user_id) FROM
          (SELECT user_id, revision::text, updated_at FROM "${prefix}_partitions") p) AS revisions,
        (SELECT ARRAY[tup_inserted::text, tup_updated::text, tup_deleted::text, stats_reset::text]::text FROM pg_stat_database WHERE datname = current_database()) AS compteurs
      FROM pg_database WHERE datname = current_database()`);
    if (r.base !== base || r.sessions !== 0) throw new Error('Mauvaise base ou connexions encore actives.');
    return { base, oid: r.oid, adresse: empreinte(url.href), role: r.role, version: JSON.parse(r.version),
      historique: empreinte([r.seq, r.lignes, r.revisions]), compteurs: r.compteurs };
  });
}

export async function revenirAvantOuverture(adresse, avant, apres, ancienne) {
  const url = new URL(adresse);
  if (avant.adresse !== empreinte(url.href) || apres.adresse !== avant.adresse || avant.oid === apres.oid
    || avant.role !== apres.role || avant.historique !== apres.historique || avant.base !== apres.base
    || !ancienne?.startsWith(avant.base + '_avant_') || !/^[a-zA-Z0-9_]+_avant_\d{8}_\d{4}$/.test(ancienne)) {
    throw new Error('Retour refusé : cible ou historique divergent.');
  }
  const actuel = await releverCible(adresse);
  if (empreinte(actuel) !== empreinte(apres)) throw new Error('Retour refusé : base modifiée depuis la migration.');
  url.pathname = '/' + ancienne;
  const origine = await releverCible(url.href, true);
  if (['version', 'historique', 'compteurs', 'oid', 'role'].some(cle => origine[cle] !== avant[cle])) {
    throw new Error('Retour refusé : la base précédente a été modifiée.');
  }
  const echec = avant.base + '_echec_' + apres.oid;
  url.pathname = '/postgres';
  await avecBase(url.href, async c => {
    await c.query('BEGIN');
    try {
      const { rows } = await c.query(`SELECT datname, oid FROM pg_database WHERE
        ((datname = $1 AND oid = $2) OR (datname = $3 AND oid = $4)) AND datallowconn`,
        [ancienne, avant.oid, avant.base, apres.oid]);
      if (rows.length !== 2) throw new Error('Retour refusé : bases PostgreSQL différentes.');
      // PostgreSQL interdit chaque renommage si une autre session utilise la base.
      await c.query(`ALTER DATABASE "${avant.base}" RENAME TO "${echec}"`);
      await c.query(`ALTER DATABASE "${ancienne}" RENAME TO "${avant.base}"`);
      await c.query('COMMIT');
    } catch (err) { await c.query('ROLLBACK'); throw err; }
  });
  return echec;
}

async function preparerLivraison(versionAttendue) {
  const adresse = process.env.SOCLE_PG_URL;
  const avant = commande('verifier', true);
  const migrer = verifierEtat(avant.etat, avant.statut, versionAttendue, true) === 'migrer';
  let originale, migree, ancienne;
  if (migrer) {
    originale = await releverCible(adresse);
    if (originale.version !== avant.etat.version) throw new Error('La base a changé pendant la vérification.');
    ancienne = commande('mettre-a-jour').etat.ancienneGardeeSous;
    migree = await releverCible(adresse);
    console.error(`Base précédente conservée sous ${ancienne}.`);
  }
  try {
    const controle = commande('verifier');
    verifierEtat(controle.etat, controle.statut, avant.etat.versionDesScripts);
    commande('preparer');
    return { version: controle.etat.version, ancienneGardeeSous: ancienne ?? null };
  } catch (err) {
    if (migree) {
      const echec = await revenirAvantOuverture(adresse, originale, migree, ancienne);
      console.error(`Base précédente rétablie. Candidat conservé sous ${echec}.`);
    }
    throw err;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await preparerLivraison(process.argv[2]))); }
  catch (err) { console.error(err.message); process.exitCode = 1; }
}
