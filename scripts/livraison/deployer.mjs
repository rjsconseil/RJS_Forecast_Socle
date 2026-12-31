#!/usr/bin/env node
// Déploiement unifié, sécurisé et réversible (Lot S2 · Axe 1.3) :
// déploie une version certifiée depuis le poste local (.livraison/ certifiée par `livrer:certifier-installation`)
// OU depuis le dépôt GitHub mis à jour, vers le Mac local (`--cible mac`) OU tout serveur Linux compatible
// (`--cible serveur` : systemd + Nginx/Caddy + PostgreSQL 16+ via SSH).
//
//   npm run livrer:deployer -- --source github --cible mac [--dossier ~/Developer/RJS_Forecast_Socle] [--ref main]
//   npm run livrer:deployer -- --source local  --cible mac --paquet .livraison [--dossier ...]
//   npm run livrer:deployer -- --source local  --cible serveur --hote user@srv --dossier /opt/rjs-forecast --paquet .livraison
//   npm run livrer:deployer -- --source github --cible serveur --hote user@srv --dossier /opt/rjs-forecast [--ref main] [--url-publique https://...]
//   Options : --a-blanc (dry-run), --attestation <fichier>, --sans-build, --json
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, openSync, readFileSync, realpathSync, statfsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireAttestation, sha256Fichier, verifierAttestation } from './attestation.mjs';

export const RACINE = fileURLToPath(new URL('../..', import.meta.url));
export const MIN_NODE = '22.22.0';
export const MIN_PG_MAJOR = 16;
export const MIN_DISQUE_MO = 512;

const METACARACTERES_SHELL_RE = /[\s'"`$;|&<>(){}[\]\\!*?#~%\r\n\x00-\x1F\x7F]/;

/** Échappe strictement une chaîne pour interpolation bash/SSH POSIX entre guillemets simples. */
export function quoteSh(valeur) {
  return `'${String(valeur ?? '').replaceAll("'", "'\\''")}'`;
}

/** Valide strictement le chemin du dossier cible de déploiement (absolu, normalisé, sans `..` ni métacaractère shell). */
export function validerDossierDeploiement(dossier) {
  const brut = String(dossier ?? '');
  if (!brut || !brut.startsWith('/') || brut === '/') {
    throw new Error('--dossier : chemin absolu normalisé requis.');
  }
  if (!/^[\/A-Za-z0-9._-]+$/.test(brut)) {
    throw new Error(`--dossier invalide (caractères non autorisés) : « ${brut} ».`);
  }
  const segments = brut.slice(1).split('/');
  if (segments.some((s) => s === '' || s === '.' || s === '..')) {
    throw new Error(`--dossier invalide (segment vide ou relatif interdit) : « ${brut} ».`);
  }
  if (resolve(brut) !== brut) {
    throw new Error('--dossier : chemin absolu normalisé requis.');
  }
  return brut;
}

/** Valide strictement l'URL publique (protocole http:/https:, `new URL`, zéro métacaractère shell). */
export function validerUrlPublique(urlPublique) {
  const brut = String(urlPublique ?? '').trim();
  if (!brut) {
    throw new Error('--url-publique : URL non vide requise.');
  }
  if (METACARACTERES_SHELL_RE.test(brut)) {
    throw new Error(`--url-publique invalide (métacaractère shell interdit) : « ${brut} ».`);
  }
  let parsed;
  try {
    parsed = new URL(brut);
  } catch {
    throw new Error(`--url-publique invalide : « ${brut} ».`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`--url-publique : protocole http:// ou https:// requis (reçu ${parsed.protocol}).`);
  }
  if (!parsed.hostname || parsed.username || parsed.password) {
    throw new Error(`--url-publique invalide : « ${brut} ».`);
  }
  return parsed.href.replace(/\/+$/, '');
}

/** Compare deux versions semver `a.b.c` : rend -1, 0 ou 1. */
export function comparerSemver(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0) ? 1 : -1;
  }
  return 0;
}

/** Analyse un numéro majeur PostgreSQL depuis la sortie de `psql --version` ou `SHOW server_version`. */
export function extraireMajeurPg(texte) {
  const m = /\b(\d+)(?:\.\d+)?/.exec(String(texte ?? ''));
  return m ? Number.parseInt(m[1], 10) : null;
}

/** Parse un fichier `site.env` simple (KEY=VALUE) sans exécuter de shell. */
export function lireSiteEnv(chemin) {
  if (!existsSync(chemin)) return {};
  const out = {};
  for (const ligne of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
    const propre = ligne.trim();
    if (!propre || propre.startsWith('#')) continue;
    const eq = propre.indexOf('=');
    if (eq <= 0) continue;
    const cle = propre.slice(0, eq).trim();
    let val = propre.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[cle] = val;
  }
  return out;
}

/** Analyse les arguments CLI de deployer.mjs et valide les combinaisons autorisées. */
export function analyserArgumentsDeploiement(argv = []) {
  const options = new Set(['--source', '--cible', '--dossier', '--hote', '--url-publique', '--instances-api', '--ref', '--paquet', '--attestation', '--repo-url']);
  const lus = new Set();
  for (let i = 0; i < argv.length; i++) {
    const nom = argv[i];
    if (lus.has(nom)) throw new Error(`Option dupliquée : ${nom}`);
    lus.add(nom);
    if (options.has(nom)) {
      if (!argv[++i] || argv[i].startsWith('-')) throw new Error(`Valeur manquante ou invalide : ${nom}`);
    } else if (!['--a-blanc', '--dry-run', '--sans-build', '--json'].includes(nom)) {
      throw new Error(`Option inconnue : ${nom}`);
    }
  }
  const valeur = (drapeau, defaut = null) => {
    const i = argv.indexOf(drapeau);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : defaut;
  };
  const source = valeur('--source', 'github');
  const cible = valeur('--cible', 'mac');
  if (!['local', 'github'].includes(source)) {
    throw new Error(`--source invalide : « ${source} » (attendu : local | github).`);
  }
  if (!['mac', 'serveur'].includes(cible)) {
    throw new Error(`--cible invalide : « ${cible} » (attendu : mac | serveur).`);
  }
  const dossierDefaut = cible === 'mac' ? join(homedir(), 'Developer/RJS_Forecast_Socle') : '/opt/rjs-forecast';
  const hote = valeur('--hote', null);
  const aBlanc = argv.includes('--a-blanc') || argv.includes('--dry-run');
  if (cible === 'serveur' && !hote && !aBlanc) {
    throw new Error('--hote <utilisateur@serveur> est requis pour --cible serveur (hors --a-blanc).');
  }
  const dossier = valeur('--dossier', dossierDefaut);
  const instancesApi = valeur('--instances-api', '3410,3411').split(',').map(p => p.trim());
  if (new Set(instancesApi).size !== instancesApi.length || instancesApi.some(p => !/^[1-9]\d{0,4}$/.test(p) || Number(p) > 65535)) {
    throw new Error('--instances-api : ports distincts de 1 à 65535 requis.');
  }
  if (hote && !/^(?:[\w.][\w.-]*@)?[\w][\w.-]*$/.test(hote)) throw new Error('--hote invalide.');
  const dossierValide = validerDossierDeploiement(dossier);
  const urlPubliqueBrute = valeur('--url-publique', null);
  const urlPublique = urlPubliqueBrute ? validerUrlPublique(urlPubliqueBrute) : null;
  return {
    source,
    cible,
    ref: valeur('--ref', 'main'),
    paquet: resolve(valeur('--paquet', join(RACINE, '.livraison'))),
    attestation: valeur('--attestation', null) ? resolve(valeur('--attestation')) : null,
    dossier: dossierValide,
    hote: hote || 'rjs@serveur.exemple',
    repoUrl: valeur('--repo-url', null),
    urlPublique,
    instancesApi,
    aBlanc,
    sansBuild: argv.includes('--sans-build'),
    enJson: argv.includes('--json'),
  };
}

function commandeDisponible(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  return { ok: res.status === 0, sortie: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() };
}

/**
 * Contrôle préalable (`preflight`) : vérifie que le poste ou la cible égale ou dépasse les caractéristiques
 * minimales du poste de développement (Node ≥ 22.22, PostgreSQL ≥ 16, pg_dump, psql, git, tar, espace disque, site.env).
 */
export function executerPreflight(opts, { env = process.env } = {}) {
  const controles = [];
  const ajouter = (id, ok, detail) => controles.push({ id, ok, detail });

  // 1. Node.js
  const nodeOk = comparerSemver(process.versions.node, MIN_NODE) >= 0;
  ajouter('node', nodeOk, `Node ${process.versions.node} (requis >= ${MIN_NODE})`);

  // 2. Outils système indispensables
  for (const outil of ['git', 'tar', 'psql', 'pg_dump']) {
    const r = commandeDisponible(outil, ['--version']);
    ajouter(outil, r.ok, r.ok ? r.sortie.split('\n')[0] : `${outil} introuvable dans PATH`);
    if (outil === 'psql' && r.ok) {
      const maj = extraireMajeurPg(r.sortie);
      ajouter('postgresql-version', maj !== null && maj >= MIN_PG_MAJOR, `PostgreSQL client ${maj ?? '?'} (requis >= ${MIN_PG_MAJOR})`);
    }
  }

  // 3. SSH/SCP requis uniquement pour un déploiement réel vers serveur distant
  if (opts.cible === 'serveur' && !opts.aBlanc) {
    for (const outil of ['ssh', 'scp']) {
      const r = commandeDisponible('/bin/sh', ['-c', 'command -v "$1"', 'controle', outil]);
      ajouter(outil, r.ok, r.ok ? r.sortie.split('\n')[0] : `${outil} introuvable`);
    }
  }

  // 4. Espace disque libre local (ou sur la cible Mac)
  const dossierDisque = opts.cible === 'mac' && existsSync(opts.dossier) ? opts.dossier : RACINE;
  try {
    const st = statfsSync(dossierDisque);
    const libreMo = Math.floor((Number(st.bavail) * Number(st.bsize)) / (1024 * 1024));
    ajouter('disque', libreMo >= MIN_DISQUE_MO, `${libreMo} Mo disponibles (requis >= ${MIN_DISQUE_MO} Mo)`);
  } catch (err) {
    ajouter('disque', false, `Impossible de lire l’espace disque : ${err.message}`);
  }

  // 5. Configuration site.env sur cible Mac
  if (opts.cible === 'mac') {
    const dossierOk = existsSync(opts.dossier);
    ajouter('dossier-cible', dossierOk, dossierOk ? opts.dossier : `Dossier cible introuvable : ${opts.dossier}`);
    const siteEnvPath = join(opts.dossier, 'api/data/site.env');
    const siteEnv = lireSiteEnv(siteEnvPath);
    const pgUrl = siteEnv.SOCLE_PG_URL;
    ajouter('site-env', Boolean(pgUrl), pgUrl ? `api/data/site.env détecté (SOCLE_PG_URL configurée)` : `SOCLE_PG_URL absente dans ${siteEnvPath}`);
  }

  return { ok: controles.every((c) => c.ok), controles };
}

/**
 * Valide et prépare la source de déploiement (`local` via attestation + archive SHA-256, ou `github` via ref/commit).
 */
export async function preparerSource(opts, { racine = RACINE } = {}) {
  if (opts.source === 'local') {
    const cheminAttestation = opts.attestation || join(opts.paquet, 'attestation-livraison.json');
    if (!existsSync(cheminAttestation)) {
      throw new Error(`Attestation locale introuvable : ${cheminAttestation}. Lancez d’abord « npm run livrer:certifier-installation ».`);
    }
    const attestation = lireAttestation(cheminAttestation);
    const cheminArchive = join(dirname(cheminAttestation), attestation.archive?.fichier ?? '');
    const verif = await verifierAttestation(attestation, { cheminArchive });
    if (!verif.ok) {
      throw new Error(`Paquet local refusé (intégrité SHA-256 / attestation) :\n- ${verif.erreurs.join('\n- ')}`);
    }
    return {
      mode: 'local',
      commit: attestation.commit,
      versionInstallation: attestation.versionInstallation,
      cheminAttestation,
      cheminArchive,
      sha256Archive: attestation.archive.sha256,
      attestationVerifiee: true,
    };
  }

  // Source GitHub : résout l'URL du dépôt et le commit visé, et vérifie l'attestation si fournie.
  const repoUrl = opts.repoUrl
    || execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: racine, encoding: 'utf8' }).trim();
  let commit = null;
  if (!opts.aBlanc) {
    execFileSync('git', ['fetch', '--', repoUrl, opts.ref], { cwd: racine, stdio: 'pipe' });
    commit = execFileSync('git', ['rev-parse', 'FETCH_HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
  } else {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
  }
  let attestationVerifiee = false;
  let versionInstallation = null;
  if (opts.attestation) {
    if (!existsSync(opts.attestation)) throw new Error(`Attestation introuvable : ${opts.attestation}`);
    const att = lireAttestation(opts.attestation);
    const verif = await verifierAttestation(att, { commitAttendu: commit });
    if (!verif.ok) throw new Error(`Attestation GitHub refusée :\n- ${verif.erreurs.join('\n- ')}`);
    attestationVerifiee = true;
    versionInstallation = att.versionInstallation;
  }
  return {
    mode: 'github',
    repoUrl,
    ref: opts.ref,
    commit,
    versionInstallation,
    cheminAttestation: opts.attestation,
    cheminArchive: null,
    sha256Archive: null,
    attestationVerifiee,
  };
}

/**
 * Construit le script bash idempotent et réversible exécuté sur un serveur web Linux (`systemd` + PostgreSQL 16+).
 * Pure et testable sans serveur SSH.
 */
export function genererScriptServeurLinux(opts, source) {
  if (source.mode === 'github' && !/^(?:https:\/\/[\w.-]+\/|git@[\w.-]+:|ssh:\/\/(?:[\w.-]+@)?[\w.-]+(?::\d+)?\/)[\w./-]+$/.test(source.repoUrl)) {
    throw new Error('Le dépôt doit être une URL HTTPS ou SSH sans secret.');
  }
  const dossier = validerDossierDeploiement(opts.dossier);
  const urlPublique = opts.urlPublique ? validerUrlPublique(opts.urlPublique) : null;
  const instancesApi = Array.isArray(opts.instancesApi) ? opts.instancesApi.map((p) => String(p).trim()) : [];
  if (instancesApi.length === 0 || new Set(instancesApi).size !== instancesApi.length || instancesApi.some((p) => !/^[1-9]\d{0,4}$/.test(p) || Number(p) > 65535)) {
    throw new Error('--instances-api : ports distincts de 1 à 65535 requis.');
  }
  const commitBrut = String(source.commit || '00000000').trim();
  if (!/^[0-9a-f]{7,64}$/i.test(commitBrut)) {
    throw new Error(`Commit invalide pour le déploiement serveur : « ${commitBrut} ».`);
  }
  const shaCourt = commitBrut.slice(0, 8);
  const servicesApi = instancesApi.map((p) => `rjs-forecast-api@${p}`).join(' ');
  const blocSource = source.mode === 'local'
    ? [
        `ARCHIVE_DISTANTE=${quoteSh(`${dossier}/releases/.incoming-${shaCourt}.tar.gz`)}`,
        `ATTENDU_SHA=${quoteSh(source.sha256Archive ?? '')}`,
        `REEL_SHA="$(sha256sum "$ARCHIVE_DISTANTE" | awk '{print $1}')"`,
        `[ "$REEL_SHA" = "$ATTENDU_SHA" ] || { echo "SHA-256 divergent sur le serveur ($REEL_SHA != $ATTENDU_SHA)" >&2; exit 1; }`,
        `tar -xzf "$ARCHIVE_DISTANTE" -C "$RELEASE_DIR"`,
        `rm -f "$ARCHIVE_DISTANTE"`,
      ]
    : [
        `REPO_CACHE=${quoteSh(`${dossier}/shared/repo.git`)}`,
        `if [ ! -d "$REPO_CACHE" ]; then git clone --mirror ${quoteSh(source.repoUrl)} "$REPO_CACHE"; else git --git-dir="$REPO_CACHE" fetch --prune origin; fi`,
        `git --git-dir="$REPO_CACHE" archive ${quoteSh(commitBrut)} | tar -x -C "$RELEASE_DIR"`,
      ];

  const blocUrlPublique = urlPublique
    ? `node ${quoteSh(`${dossier}/current/scripts/deploy-check.mjs`)} ${quoteSh(urlPublique)}`
    : '# Ajoutez --url-publique https://votre-domaine pour contrôler aussi les en-têtes TLS/CSP publics';

  return [
    '#!/usr/bin/env bash',
    'set -Eeuo pipefail',
    `BASE_DIR=${quoteSh(dossier)}`,
    `SHA_COURT=${quoteSh(shaCourt)}`,
    `STAMP="$(date -u +%Y%m%dT%H%M%SZ)"`,
    'RELEASE_DIR="$BASE_DIR/releases/${STAMP}_${SHA_COURT}_$$"',
    `SERVICES_API=${quoteSh(servicesApi)}`,
    '',
    '# 1. Preflight serveur (Node >= 22.22, PostgreSQL >= 16, systemd, site.env)',
    'node -e "const [M,m]=process.versions.node.split(\'.\').map(Number); if(M<22||(M===22&&m<22)) process.exit(1)"',
    'for outil in psql pg_dump systemctl flock curl npm; do command -v "$outil" >/dev/null; done',
    'exec 9>"$BASE_DIR/.deploiement.lock"',
    'flock -n 9 || { echo "Déploiement concurrent" >&2; exit 1; }',
    `[ "$(df -Pk "$BASE_DIR" | awk 'NR == 2 { print $4 }')" -ge ${MIN_DISQUE_MO * 1024} ] || { echo "Espace disque insuffisant" >&2; exit 1; }`,
    'PREV_LINK=""',
    'if [ -L "$BASE_DIR/current" ]; then PREV_LINK="$(readlink -e "$BASE_DIR/current")"; [[ "$PREV_LINK" == "$BASE_DIR/releases/"* ]]; else [ ! -e "$BASE_DIR/current" ]; fi',
    'for service in rjs-forecast-site $SERVICES_API; do',
    '  [ "$(systemctl show "$service" -p WorkingDirectory --value)" = "$BASE_DIR/current" ] || { echo "Unité hors cible : $service" >&2; exit 1; }',
    'done',
    '[ -f "$BASE_DIR/shared/api/data/site.env" ] || { echo "site.env manquant dans $BASE_DIR/shared/api/data/site.env" >&2; exit 1; }',
    'CONFIG="$BASE_DIR/shared/api/data/site.env"',
    'SOCLE_PG_URL="$(env -u SOCLE_PG_URL node --env-file="$CONFIG" -p "process.env.SOCLE_PG_URL || String()")"',
    'export SOCLE_PG_URL',
    '[ -n "$SOCLE_PG_URL" ]',
    'PG_NUM="$(psql -X "$SOCLE_PG_URL" -Atc "SHOW server_version_num")"',
    '[ "$PG_NUM" -ge 160000 ] || { echo "PostgreSQL >= 16 requis (trouvé $PG_NUM)" >&2; exit 1; }',
    '',
    '# 2. Préparation de la release isolée',
    'mkdir -p "$BASE_DIR/releases" "$BASE_DIR/shared/sauvegardes"',
    'mkdir "$RELEASE_DIR"',
    ...blocSource,
    'rm -rf "$RELEASE_DIR/api/data" "$RELEASE_DIR/base-de-donnees/sauvegardes"',
    'ln -sfn "$BASE_DIR/shared/api/data" "$RELEASE_DIR/api/data"',
    'ln -sfn "$BASE_DIR/shared/sauvegardes" "$RELEASE_DIR/base-de-donnees/sauvegardes"',
    'cd "$RELEASE_DIR"',
    'npm ci --include=dev --prefer-offline --no-audit --no-fund',
    'npm ci --prefix web --include=dev --prefer-offline --no-audit --no-fund',
    opts.sansBuild ? '# Build ignoré (--sans-build)' : 'npm run build',
    'node scripts/deploy-check.mjs',
    '',
    '# 3. Sauvegarde horodatée avant bascule',
    'npm run base:sauvegarder',
    '',
    '# 4. Retour limité à une version compatible avec la base active.',
    'basculer() {',
    '  ln -sfn "$1" "$BASE_DIR/.current.$$"',
    '  mv -Tf "$BASE_DIR/.current.$$" "$BASE_DIR/current"',
    '}',
    'rollback() {',
    '  trap - ERR',
    '  echo "Déploiement en échec, vérification du retour vers $PREV_LINK" >&2',
    '  sudo systemctl stop rjs-forecast-site $SERVICES_API',
    '  if [ -n "$PREV_LINK" ]; then',
    '    cd "$PREV_LINK"',
    '    npm run base:verifier || { echo "Reprise manuelle nécessaire, base conservée" >&2; exit 1; }',
    '    basculer "$PREV_LINK"',
    '    sudo systemctl start $SERVICES_API rjs-forecast-site',
    '  fi',
    '  exit 1',
    '}',
    'sudo systemctl stop rjs-forecast-site $SERVICES_API',
    'trap rollback ERR',
    '# 5. base:verifier → base:mettre-a-jour si nécessaire → base:verifier → base:preparer',
    `node base-de-donnees/scripts/retour-livraison.mjs ${quoteSh(source.versionInstallation ?? '')}`,
    'basculer "$RELEASE_DIR"',
    'sudo systemctl start $SERVICES_API rjs-forecast-site',
    '',
    '# 6. Sondes de santé après redémarrage',
    'SITE_PORT="$(env -u SOCLE_SITE_PORT node --env-file="$CONFIG" -p "process.env.SOCLE_SITE_PORT || 4300")"',
    'for i in $(seq 1 30); do curl -fsS --max-time 5 "http://127.0.0.1:${SITE_PORT}/healthz" >/dev/null && break; sleep 1; done',
    'curl -fsS --max-time 5 "http://127.0.0.1:${SITE_PORT}/healthz" >/dev/null',
    'curl -fsS --max-time 5 "http://127.0.0.1:${SITE_PORT}/api/health" >/dev/null',
    'curl -fsS --max-time 5 "http://127.0.0.1:${SITE_PORT}/" >/dev/null',
    ...instancesApi.map(port => `curl -fsS --max-time 5 ${quoteSh(`http://127.0.0.1:${port}/api/health`)} >/dev/null`),
    'test "$(psql -X "$SOCLE_PG_URL" -Atc \'SELECT CASE WHEN (SELECT count(*) FROM "M_procedures") > 0 AND (SELECT count(*) FROM "M_readings") > 0 AND (SELECT coalesce(array_length(tables_lues, 1), 0) FROM "M_FUNC_sql_graph"($$SELECT * FROM "FUNC_CL_periodes"($1, $2)$$)) > 0 AND (SELECT count(*) FROM "M_VIEW_guarantees" WHERE NOT validee) = 0 AND (SELECT count(*) FROM "M_VIEW_orphans") = 0 THEN 1 ELSE 0 END\')" = "1"',
    blocUrlPublique,
    'trap - ERR',
    'echo "✓ Déploiement serveur Linux réussi : $RELEASE_DIR"',
  ].join('\n');
}

function extraireJson(sortie) {
  const debut = sortie.indexOf('{');
  const fin = sortie.lastIndexOf('}');
  if (debut < 0 || fin <= debut) return null;
  try { return JSON.parse(sortie.slice(debut, fin + 1)); } catch { return null; }
}

function executerDans(cwd, cmd, args, env) {
  const res = spawnSync(cmd, args, { cwd, env, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
  if (res.status !== 0) {
    const extrait = `${res.stderr ?? ''}\n${res.stdout ?? ''}`.trim().split('\n').slice(-20).join('\n');
    const detail = extrait.replace(/(?:postgres(?:ql)?|https?):\/\/[^\s]+/gi, '[adresse masquée]');
    throw new Error(`Commande en échec (${res.status}) : ${cmd} ${args[0]}\n${detail}`);
  }
  return res.stdout ?? '';
}

function pidsSurPorts(ports) {
  const pids = new Set();
  for (const port of ports) {
    const res = spawnSync('lsof', ['-t', `-iTCP:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    if (res.error || ![0, 1].includes(res.status)) throw new Error("Impossible de contrôler les ports avec lsof.");
    if (res.status === 0) {
      for (const l of (res.stdout ?? '').split(/\s+/).filter(Boolean)) {
        const n = Number.parseInt(l, 10);
        if (Number.isInteger(n) && n > 1) pids.add(n);
      }
    }
  }
  return [...pids];
}

async function arreterServeurMac(ports, dossier) {
  const initiaux = pidsSurPorts(ports);
  if (!initiaux.length) return { arretes: [] };
  const racine = realpathSync(dossier);
  // Contrôler tous les propriétaires avant d'envoyer le premier signal. Ne jamais tuer un groupe partagé.
  for (const pid of initiaux) {
    const commande = execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' });
    const cwd = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
    const chemin = cwd.split('\n').find(l => l.startsWith('n'))?.slice(1);
    if (chemin !== racine || !['api/src/server.mjs', 'scripts/site-server.mjs'].some(script =>
      commande.includes(join(dossier, script)) || commande.includes(join(racine, script)))) {
      throw new Error(`Port occupé par un processus étranger au site cible (PID ${pid}). Aucun arrêt.`);
    }
  }
  for (const pid of initiaux) {
    try { process.kill(pid, 'SIGTERM'); } catch (err) { if (err.code !== 'ESRCH') throw err; }
  }
  const limite = Date.now() + 12000;
  while (Date.now() < limite) {
    if (pidsSurPorts(ports).length === 0) return { arretes: initiaux };
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Impossible de libérer les ports ${ports.join(', ')} sans arrêt forcé.`);
}

export function sonderBasePostDemarrage(pgUrl) {
  const debut = Date.now();
  const res = spawnSync(
    'psql',
    [
      '-X', pgUrl, '-Atc',
      `SELECT (SELECT count(*)::int FROM "M_procedures") || '|' || (SELECT count(*)::int FROM "M_readings") || '|' || (SELECT coalesce(array_length(tables_lues, 1), 0) FROM "M_FUNC_sql_graph"($$SELECT * FROM "FUNC_CL_periodes"($1, $2)$$)) || '|' || (SELECT count(*)::int FROM "M_VIEW_guarantees" WHERE NOT validee) || '|' || (SELECT count(*)::int FROM "M_VIEW_orphans")`,
    ],
    { encoding: 'utf8', timeout: 5000 },
  );
  if (res.status !== 0) {
    throw new Error(`Sonde SQL post-démarrage en échec : ${(res.stderr || res.stdout || '').trim()}`);
  }
  const [procedures, lectures, grapheTables, garantiesKo, orphelins] = (res.stdout ?? '').trim().split('|').map((v) => Number.parseInt(v, 10));
  if (!(procedures > 0) || !(lectures > 0) || !(grapheTables > 0) || garantiesKo !== 0 || orphelins !== 0) {
    throw new Error(`Sonde SQL post-démarrage invalide : procedures=${procedures}, lectures=${lectures}, grapheTables=${grapheTables}, garantiesKo=${garantiesKo}, orphelins=${orphelins}.`);
  }
  return { sqlProbeMs: Date.now() - debut, procedures, lectures, grapheTables, garantiesKo, orphelins };
}

async function demarrerServeurMacDetache(dossier, envProd, ports) {
  const logPath = join(tmpdir(), 'rjs-forecast-prod.log');
  const fd = openSync(logPath, 'a');
  const child = spawn('npm', ['run', 'start:production'], {
    cwd: dossier,
    env: envProd,
    detached: true,
    stdio: ['ignore', fd, fd],
  });
  child.unref();
  const portSite = ports[1];
  const portApi = ports[0];
  const baseSite = `http://127.0.0.1:${portSite}`;
  const baseApi = `http://127.0.0.1:${portApi}`;
  const limite = Date.now() + 30000;
  let dernierErreur = 'serveur non prêt';
  while (Date.now() < limite) {
    try {
      const [rApi, rSite, rHz] = await Promise.all([
        fetch(`${baseApi}/api/health`, { signal: AbortSignal.timeout(2000) }),
        fetch(`${baseSite}/`, { signal: AbortSignal.timeout(2000) }),
        fetch(`${baseSite}/healthz`, { signal: AbortSignal.timeout(2000) }),
      ]);
      if (rApi.status === 200 && rSite.status === 200 && rHz.status === 200) {
        const ecoute = pidsSurPorts(ports);
        const sondeSql = envProd.SOCLE_PG_URL ? sonderBasePostDemarrage(envProd.SOCLE_PG_URL) : null;
        return { pidParent: child.pid, pidsEcoute: ecoute, logPath, apiHttp: 200, siteHttp: 200, healthzHttp: 200, sondeSql };
      }
      dernierErreur = `HTTP api=${rApi.status} site=${rSite.status} healthz=${rHz.status}`;
    } catch (err) {
      dernierErreur = err.message;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Sondes post-démarrage en échec après 30 s (${dernierErreur}). Voir ${logPath}`);
}

/** Exécute le déploiement sur cible Mac avec sauvegarde, migration éventuelle, sondes et rollback automatique. */
async function deployerSurMac(opts, source, { env = process.env } = {}) {
  const dossier = opts.dossier;
  const siteEnv = lireSiteEnv(join(dossier, 'api/data/site.env'));
  const envProd = { ...env, ...siteEnv };
  const portApi = Number(envProd.J1_API_PORT ?? 3410);
  const portSite = Number(envProd.SOCLE_SITE_PORT ?? 4300);
  const ports = [portApi, portSite];
  if (portApi === portSite || ports.some(p => !Number.isInteger(p) || p < 1 || p > 65535)) {
    throw new Error('Ports site et API invalides.');
  }
  const etapes = [];
  const noter = (id, ok, detail) => etapes.push({ id, ok, detail });

  const commitPrecedent = existsSync(join(dossier, '.git'))
    ? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dossier, encoding: 'utf8' }).trim()
    : null;
  const lockRootAvant = existsSync(join(dossier, 'package-lock.json')) ? await sha256Fichier(join(dossier, 'package-lock.json')) : null;
  const lockWebAvant = existsSync(join(dossier, 'web/package-lock.json')) ? await sha256Fichier(join(dossier, 'web/package-lock.json')) : null;

  if (opts.aBlanc) {
    return {
      ok: true,
      aBlanc: true,
      cible: 'mac',
      dossier,
      commitPrecedent,
      commitCible: source.commit,
      etapesPlanifiees: [
        'sauvegarde-base (npm run base:sauvegarder)',
        `arret-serveur (ports ${ports.join(', ')})`,
        source.mode === 'github' ? `mise-a-jour-code (git merge --ff-only ${source.commit})` : `mise-a-jour-code (archive certifiée ${source.sha256Archive.slice(0, 12)}…)`,
        'dependances-et-build (npm ci si lockfile modifié + npm run build)',
        'base-mettre-a-jour-si-necessaire (base:verifier → base:mettre-a-jour → base:verifier → base:preparer)',
        `demarrage-detache-et-sondes (/healthz, /api/health, / sur ports ${ports.join(', ')})`,
      ],
    };
  }

  const pg = spawnSync('psql', ['-X', envProd.SOCLE_PG_URL, '-Atc', 'SHOW server_version_num'], { encoding: 'utf8' });
  if (pg.status !== 0 || !(Number(pg.stdout) >= MIN_PG_MAJOR * 10000)) throw new Error('Cible PostgreSQL inaccessible ou trop ancienne.');
  if (commitPrecedent && executerDans(dossier, 'git', ['status', '--porcelain', '--untracked-files=no'], envProd).trim()) {
    throw new Error('Le dossier cible contient des modifications suivies. Déploiement interrompu.');
  }
  if (source.mode === 'github') {
    if (!commitPrecedent) throw new Error('Dossier cible sans dépôt Git.');
    executerDans(dossier, 'git', ['fetch', '--', source.repoUrl, source.commit], envProd);
    executerDans(dossier, 'git', ['merge-base', '--is-ancestor', commitPrecedent, source.commit], envProd);
  }

  // 1. Sauvegarde horodatée avant toute écriture
  if (/^(?:non|0|off|false)$/i.test(envProd.SOCLE_SAUVEGARDES ?? '')) {
    noter('sauvegarde', true, { coupee: true, message: 'SOCLE_SAUVEGARDES=non : aucune sauvegarde avant ce déploiement.' });
  } else {
    const infoSauv = extraireJson(executerDans(dossier, 'npm', ['run', 'base:sauvegarder'], envProd));
    noter('sauvegarde', true, infoSauv ?? { ok: true });
  }

  // 2. Arrêt propre du serveur en cours
  const arret = await arreterServeurMac(ports, dossier);
  noter('arret-serveur', true, arret);

  let baseBasculee = null;
  try {
    // 3. Mise à jour du code (GitHub ou archive locale certifiée)
    if (source.mode === 'github') {
      executerDans(dossier, 'git', ['merge', '--ff-only', source.commit], envProd);
      const nouveauCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dossier, encoding: 'utf8' }).trim();
      if (nouveauCommit !== source.commit) throw new Error('Le commit installé diffère de la source.');
      noter('code', true, { mode: 'github', commitPrecedent, commit: nouveauCommit });
    } else {
      // Vérification SHA-256 déjà faite par preparerSource ; extraction préservant .git, api/data et sauvegardes.
      executerDans(dossier, 'tar', ['-xzf', source.cheminArchive, '-C', dossier], envProd);
      noter('code', true, { mode: 'local', commitPrecedent, commit: source.commit, sha256Archive: source.sha256Archive });
    }

    // 4. Dépendances (uniquement si lockfile modifié ou node_modules absent) + build de production
    const lockRootApres = existsSync(join(dossier, 'package-lock.json')) ? await sha256Fichier(join(dossier, 'package-lock.json')) : null;
    const lockWebApres = existsSync(join(dossier, 'web/package-lock.json')) ? await sha256Fichier(join(dossier, 'web/package-lock.json')) : null;
    const npmCiEffectues = [];
    if (!existsSync(join(dossier, 'node_modules')) || lockRootAvant !== lockRootApres) {
      executerDans(dossier, 'npm', ['ci', '--include=dev', '--prefer-offline', '--no-audit', '--no-fund'], envProd);
      npmCiEffectues.push('racine');
    }
    if (!existsSync(join(dossier, 'web/node_modules')) || lockWebAvant !== lockWebApres) {
      executerDans(dossier, 'npm', ['ci', '--include=dev', '--prefix', 'web', '--prefer-offline', '--no-audit', '--no-fund'], envProd);
      npmCiEffectues.push('web');
    }
    if (!opts.sansBuild) {
      executerDans(dossier, 'npm', ['run', 'build'], envProd);
    }
    noter('build', true, { npmCiEffectues, build: !opts.sansBuild });

    // 5. Base de données : base:verifier → base:mettre-a-jour uniquement si @installation a changé → base:preparer
    baseBasculee = extraireJson(executerDans(dossier, process.execPath, [
      'base-de-donnees/scripts/retour-livraison.mjs', source.versionInstallation ?? '',
    ], envProd));
    noter('base-verifier-preparer', true, baseBasculee);

    // 6. Démarrage détaché + sondes HTTP
    const demarrage = await demarrerServeurMacDetache(dossier, envProd, ports);
    noter('demarrage-sondes', true, demarrage);

    return { ok: true, aBlanc: false, cible: 'mac', dossier, commitPrecedent, commitCible: source.commit, etapes };
  } catch (err) {
    // Rollback automatique en cas d'échec
    const rollback = { declenche: true, erreurOrigine: err.message, actions: [] };
    try {
      await arreterServeurMac(ports, dossier);
      if (baseBasculee?.ancienneGardeeSous) {
        throw new Error(`Reprise manuelle après ouverture aux écritures. Ancienne base : ${baseBasculee.ancienneGardeeSous}`);
      }
      if (!commitPrecedent || source.mode !== 'github') throw new Error('Reprise manuelle du paquet local nécessaire.');
      const courant = executerDans(dossier, 'git', ['rev-parse', 'HEAD'], envProd).trim();
      if (![source.commit, commitPrecedent].includes(courant)) throw new Error('Le dépôt a changé durant le déploiement.');
      executerDans(dossier, 'git', ['reset', '--keep', commitPrecedent], envProd);
      rollback.actions.push(`Code précédent rétabli : ${commitPrecedent}`);
      for (const prefix of [[], ['--prefix', 'web']]) {
        executerDans(dossier, 'npm', ['ci', ...prefix, '--include=dev', '--prefer-offline', '--no-audit', '--no-fund'], envProd);
      }
      executerDans(dossier, 'npm', ['run', 'base:verifier'], envProd);
      executerDans(dossier, 'npm', ['run', 'build'], envProd);
      if (arret.arretes.length) {
        await demarrerServeurMacDetache(dossier, envProd, ports);
        rollback.actions.push('Serveur précédent relancé et vérifié.');
      }
    } catch (e) {
      rollback.actions.push(`Reprise interrompue : ${e.message}`);
    }
    throw Object.assign(new Error(`Déploiement Mac en échec : ${err.message}\n${rollback.actions.join('\n')}`), { rollback, etapes });
  }
}

/** Exécute (ou simule à blanc) le déploiement sur serveur web Linux via SSH. */
async function deployerSurServeur(opts, source) {
  const script = genererScriptServeurLinux(opts, source);
  if (opts.aBlanc) {
    return {
      ok: true,
      aBlanc: true,
      cible: 'serveur',
      hote: opts.hote,
      dossier: opts.dossier,
      commitCible: source.commit,
      sha256Archive: source.sha256Archive,
      scriptLignes: script.split('\n').length,
      script,
    };
  }
  const dossier = validerDossierDeploiement(opts.dossier);
  if (!/^(?:[\w.][\w.-]*@)?[\w][\w.-]*$/.test(String(opts.hote ?? ''))) {
    throw new Error('--hote invalide.');
  }
  const shaCourt = String(source.commit || '00000000').trim().slice(0, 8);
  if (!/^[0-9a-f]{7,8}$/i.test(shaCourt)) {
    throw new Error(`Commit invalide : « ${source.commit} ».`);
  }
  if (source.mode === 'local') {
    const releasesDist = `${dossier}/releases`;
    const archiveDist = `${releasesDist}/.incoming-${shaCourt}.tar.gz`;
    execFileSync('ssh', [opts.hote, `mkdir -p ${quoteSh(releasesDist)}`], { stdio: 'inherit' });
    execFileSync('scp', [source.cheminArchive, `${opts.hote}:${archiveDist}`], { stdio: 'inherit' });
  }
  const res = spawnSync('ssh', [opts.hote, 'bash -s'], { input: script, encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'] });
  if (res.status !== 0) throw new Error(`Déploiement SSH sur ${opts.hote} en échec (code ${res.status}).`);
  return { ok: true, aBlanc: false, cible: 'serveur', hote: opts.hote, dossier: opts.dossier, commitCible: source.commit };
}

export async function executerDeploiement(argv = process.argv.slice(2), { racine = RACINE, env = process.env } = {}) {
  const opts = analyserArgumentsDeploiement(argv);
  const preflight = executerPreflight(opts, { env });
  if (!preflight.ok) {
    const ko = preflight.controles.filter((c) => !c.ok).map((c) => `${c.id} : ${c.detail}`);
    throw new Error(`Preflight en échec :\n- ${ko.join('\n- ')}`);
  }
  const source = await preparerSource(opts, { racine });
  const resultat = opts.cible === 'mac'
    ? await deployerSurMac(opts, source, { env })
    : await deployerSurServeur(opts, source);
  return { opts, preflight, source, resultat };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const bilan = await executerDeploiement();
    console.log(`✓ Preflight OK (${bilan.preflight.controles.length} contrôles)`);
    console.log(`✓ Source ${bilan.source.mode} validée (commit ${(bilan.source.commit ?? '').slice(0, 8)}${bilan.source.attestationVerifiee ? ', attestation SHA-256 vérifiée' : ''})`);
    console.log(`✓ Déploiement ${bilan.opts.aBlanc ? 'à blanc ' : ''}${bilan.opts.cible} réussi.`);
    if (bilan.opts.enJson) {
      const resume = {
        ok: true,
        aBlanc: bilan.opts.aBlanc,
        source: bilan.source,
        preflight: bilan.preflight,
        resultat: bilan.resultat,
      };
      console.log(JSON.stringify(resume, null, 2));
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exitCode = 1;
  }
}
