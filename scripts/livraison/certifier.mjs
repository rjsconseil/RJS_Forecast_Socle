#!/usr/bin/env node
// Pipeline unique de certification de session (Lot S1 · Axe 1) : porté et maintenu par le code du dépôt,
// exécutable à l'identique en local (worktree de travail) et en CI GitHub.
//
//   npm run livrer:certifier                 certification complète (sécurité, garde-fous, base vierge, API, site, seeds, E2E)
//   npm run livrer:certifier -- --clean-room ajoute la certification boîte noire (archive git, migration témoin, boot prod, attestation SHA-256)
//   npm run livrer:certifier -- --rapide     boucle rapide (sécurité, garde-fous statiques, lint)
//   npm run livrer:certifier -- --securite   contrôles de sécurité uniquement (garde site.env, 0 secret suivi, audit prod)
//   npm run livrer:certifier -- --sans-e2e   tout sauf les parcours Chromium E2E
//   npm run livrer:certifier -- --json       affiche le bilan structuré JSON en fin de passe
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = fileURLToPath(new URL('../..', import.meta.url));

/** Motifs de fichiers sensibles ou reliquats interdits dans l'index Git (`git ls-files`). */
const MOTIFS_INTERDITS = [
  { nom: 'fichier d’environnement', test: (f) => /(?:^|\/)(?:\.env(?:\.[^/]+)?|site\.env)$/.test(f) && !/\.example$/i.test(f) },
  { nom: 'clé privée ou certificat', test: (f) => /\.(?:pem|key|p12|pfx)$/i.test(f) || /(?:^|\/)id_(?:rsa|ed25519|ecdsa)(?:\.pub)?$/.test(f) },
  { nom: 'sauvegarde SQL locale', test: (f) => /(?:(?:^|\/)(?:sauvegardes|backups)\/.+\.sql(?:\.gz)?|\.dump)(?:\.sha256)?$/i.test(f) },
  { nom: 'base locale SQLite', test: (f) => /\.(?:sqlite|sqlite3|db)$/i.test(f) },
];

/** Vérifie qu'aucun fichier sensible ou secret n'est suivi par Git. */
export function verifierFichiersSuivis(fichiers) {
  const anomalies = [];
  for (const f of fichiers) {
    for (const m of MOTIFS_INTERDITS) {
      if (m.test(f)) anomalies.push(`${f} (${m.nom})`);
    }
  }
  return anomalies;
}

/** Collecte les fichiers Markdown vivants (hors archives et dossiers historiques) et vérifie leurs liens locaux. */
export function verifierLiensDocs(racine = RACINE) {
  const fichiers = [];
  for (const fixe of ['README.md', 'CLAUDE.md', 'web/README.md', 'base-de-donnees/README.md']) {
    const p = join(racine, fixe);
    if (existsSync(p)) fichiers.push(p);
  }
  const parcourir = (dossier) => {
    if (!existsSync(dossier)) return;
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const p = join(dossier, e.name);
      const rel = relative(racine, p).split('\\').join('/');
      if (e.isDirectory()) {
        if (rel === 'docs/archives' || rel === 'docs/reference/dossier-codex-v0.1') continue;
        parcourir(p);
      } else if (e.name.endsWith('.md')) {
        fichiers.push(p);
      }
    }
  };
  parcourir(join(racine, 'docs'));

  const casses = [];
  for (const fichier of fichiers) {
    const brut = readFileSync(fichier, 'utf8').replace(/```[\s\S]*?```/g, '');
    const relFichier = relative(racine, fichier).split('\\').join('/');
    for (const m of brut.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
      const lien = m[1].replace(/^<|>$/g, '');
      if (!lien || /^(?:https?:|mailto:|#)/i.test(lien)) continue;
      const chemin = decodeURIComponent(lien.split('#')[0].split('?')[0]);
      if (!chemin) continue;
      const cible = resolve(dirname(fichier), chemin);
      if (!existsSync(cible)) casses.push(`${relFichier} → ${lien}`);
    }
  }
  return { fichiers: fichiers.length, casses };
}

/** Vérifie que l'environnement de travail est isolé du site réel (règle d'or : jamais depuis RJS_Forecast_Socle). */
export function verifierEnvironnementTravail({ racine = RACINE, env = process.env, exigerBaseEssai = true } = {}) {
  const problemes = [];
  const siteEnv = join(racine, 'api/data/site.env');
  if (existsSync(siteEnv)) {
    problemes.push(`api/data/site.env détecté dans ${racine} : ne jamais lancer la certification depuis le dossier du site réel.`);
  }
  if (exigerBaseEssai) {
    const url = URL.parse(env.SOCLE_PG_URL_ESSAIS ?? '');
    if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !/^\/[a-zA-Z0-9_-]+$/.test(url.pathname)
      || ['database', 'dbname'].some(k => url.searchParams.has(k))
      || /^\/(?:postgres|template[01]|rjs_forecast(?:_avant_.*)?)$/i.test(url.pathname)) {
      problemes.push('Renseigner SOCLE_PG_URL_ESSAIS avec une base PostgreSQL dédiée aux essais.');
    }
  }
  const deployCheck = join(racine, 'scripts/deploy-check.mjs');
  if (!existsSync(deployCheck)) {
    problemes.push('scripts/deploy-check.mjs introuvable.');
  } else {
    const contenu = readFileSync(deployCheck, 'utf8');
    for (const garde of ['SOCLE_AUTH', 'SOCLE_COOKIE_SECURE', 'SOCLE_ALLOWED_HOSTS', 'J1_ENABLE_RECETTE_RESET']) {
      if (!contenu.includes(garde)) problemes.push(`scripts/deploy-check.mjs ne vérifie plus ${garde}.`);
    }
  }
  return problemes;
}

/** Construit la liste ordonnée des commandes à exécuter selon les options demandées. */
export function construirePlanPhases({ rapide = false, securiteSeulement = false, sansE2e = false, cleanRoom = false, baseRef = 'origin/main' } = {}) {
  const phases = [
    { id: 'securite', titre: 'Sécurité (isolement site.env, 0 secret suivi, audit dépendances)', interne: 'securite' },
  ];
  if (securiteSeulement) return phases;

  phases.push({
    id: 'garde-fous',
    titre: 'Garde-fous statiques, contrat et lint',
    commandes: [
      ['npm', ['run', 'mode', '--', '--base', baseRef]],
      ['npm', ['run', 'api:check']],
      ['npm', ['run', 'contrat']],
      ['npm', ['run', 'bible:chiffres', '--', '--verifier']],
      ['npm', ['run', 'vocabulaire', '--', '--verifier']],
      ['npm', ['run', 'controle:moteur', '--', '--verifier']],
      ['npm', ['run', 'controle:chub', '--', '--verifier']],
      ['npm', ['run', 'controle:multi-chub']],
      ['npm', ['run', 'controle:acces', '--', '--verifier']],
      ['npm', ['run', 'controle:etats', '--', '--verifier']],
      ['npm', ['run', 'controle:procedures', '--', '--verifier']],
      ['npm', ['run', 'controle:calculs', '--', '--verifier']],
      ['npm', ['run', 'controle:calculs-js', '--', '--verifier']],
      ['npm', ['run', 'controle:carte', '--', '--verifier']],
      ['npm', ['run', 'controle:couleurs', '--', '--verifier']],
      ['npm', ['run', 'controle:formats', '--', '--verifier']],
      ['npm', ['run', 'controle:listes', '--', '--verifier']],
      ['npm', ['run', 'controle:noms', '--', '--verifier']],
      ['npm', ['run', 'controle:pilotage', '--', '--verifier']],
      ['npm', ['run', 'controle:seuils', '--', '--verifier']],
      ['npm', ['run', 'controle:textes', '--', '--verifier']],
      ['npm', ['run', 'styles:audit']],
      ['npm', ['run', 'styles:extract', '--', '--check']],
      ['npm', ['run', 'lint']],
    ],
  });
  if (rapide) return phases;

  phases.push(
    { id: 'base-vierge', titre: 'Installation base vierge (installer + verifier + champs)', interne: 'base-vierge' },
    { id: 'api', titre: 'Tests API et plancher de couverture', commandes: [['npm', ['run', 'test:api:coverage']]] },
    { id: 'site', titre: 'Tests Site (Vitest) et build de production', commandes: [['npm', ['run', 'test:web']], ['npm', ['run', 'build']]] },
    {
      id: 'recette-e2e',
      titre: sansE2e ? 'Jeux d’essai (sans E2E)' : 'Jeux d’essai et E2E Chromium (manifeste autonome)',
      commandes: sansE2e
        ? [['npm', ['run', 'seeds:check']]]
        : [
            ['npm', ['run', 'seeds:check']],
            ['npm', ['run', 'e2e:auth'], { SOCLE_USE_MANIFEST: '1' }],
            ['npm', ['run', 'e2e:ci'], { SOCLE_USE_MANIFEST: '1' }],
          ],
    },
  );
  if (cleanRoom) {
    phases.push({
      id: 'clean-room',
      titre: 'Certification boîte noire (clean-room + attestation SHA-256)',
      commandes: [
        ['npm', ['run', 'livrer:certifier-installation', ...(sansE2e ? ['--', '--sans-e2e'] : [])]],
      ],
    });
  }
  return phases;
}

/** Formate un bilan lisible des phases exécutées. */
export function formaterRapport(resultats, { dureeTotaleMs }) {
  const lignes = resultats.map((r) => `${r.ok ? '✓' : '✗'} [${r.id}] ${r.titre} (${(r.dureeMs / 1000).toFixed(1)} s)${r.detail ? ` — ${r.detail}` : ''}`);
  const ok = resultats.every((r) => r.ok);
  lignes.push(`${ok ? '✓' : '✗'} Certification ${ok ? 'réussie' : 'en échec'} en ${(dureeTotaleMs / 1000).toFixed(1)} s.`);
  return lignes.join('\n');
}

/** Une panne du registre ou une erreur npm ne constitue jamais une preuve d'audit. */
export function verifierAuditNpm(res, dossier) {
  try {
    const { high, critical } = JSON.parse(res.stdout).metadata.vulnerabilities;
    if ([high, critical].every(n => Number.isInteger(n) && n >= 0)) {
      if (high + critical > 0) return `npm audit (${dossier}) : ${high} high, ${critical} critical`;
      if (res.status === 0) return null;
    }
  } catch { /* sortie vide ou non JSON */ }
  return `npm audit (${dossier}) non concluant (code ${res.status ?? res.error?.code ?? 'inconnu'}). Vérifier le registre npm.`;
}

async function executerPhaseSecurite({ racine, env, exigerBaseEssai }) {
  const problemes = verifierEnvironnementTravail({ racine, env, exigerBaseEssai });
  const suivis = execFileSync('git', ['ls-files', '-z'], { cwd: racine, encoding: 'utf8' }).split('\0').filter(Boolean);
  for (const anomalie of verifierFichiersSuivis(suivis)) problemes.push(`Fichier sensible suivi par Git : ${anomalie}`);
  const { fichiers: nbDocs, casses } = verifierLiensDocs(racine);
  for (const lien of casses) problemes.push(`Lien Markdown local cassé : ${lien}`);
  for (const [dossier, cwd] of [['racine', racine], ['web', join(racine, 'web')]]) {
    const audit = spawnSync('npm', ['audit', '--omit=dev', '--audit-level=high', '--json'], { cwd, env, encoding: 'utf8' });
    const probleme = verifierAuditNpm(audit, dossier);
    if (probleme) problemes.push(probleme);
  }
  if (problemes.length) throw new Error(problemes.join('\n'));
  return `${suivis.length} fichiers suivis, ${nbDocs} docs vérifiées (0 lien cassé), 0 vulnérabilité high/critical`;
}

async function executerPhaseBaseVierge({ racine, env }) {
  const baseUrl = env.SOCLE_PG_URL_ESSAIS;
  const u = new URL(baseUrl);
  u.searchParams.delete('options');
  const nom = `socle_certif_${process.pid}_${Date.now()}`;
  const adminUrl = new URL(u.href);
  adminUrl.pathname = '/postgres';
  const cibleUrl = new URL(u.href);
  cibleUrl.pathname = `/${nom}`;
  const pg = (await import('pg')).default;
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${nom}" TEMPLATE template0`);
    try {
      for (const args of [
        ['run', 'base:installer', '--', '--url', cibleUrl.href],
        ['run', 'base:verifier', '--', '--url', cibleUrl.href],
        ['run', 'base:champs', '--', '--verifier', '--url', cibleUrl.href],
      ]) {
        const res = spawnSync('npm', ['--silent', ...args], { cwd: racine, env, encoding: 'utf8' });
        if (res.status !== 0) throw new Error(`Échec : npm run ${args[1]}`);
      }
      return `base vierge ${nom} installée, vérifiée et dictionnaire aligné`;
    } finally {
      await admin.query(`DROP DATABASE IF EXISTS "${nom}" WITH (FORCE)`);
    }
  } finally {
    await admin.end();
  }
}

export async function executerCertification(argv = process.argv.slice(2), { racine = RACINE, env = process.env } = {}) {
  const rapide = argv.includes('--rapide');
  const securiteSeulement = argv.includes('--securite');
  const sansE2e = argv.includes('--sans-e2e');
  const cleanRoom = argv.includes('--clean-room');
  const enJson = argv.includes('--json');
  const idxBase = argv.indexOf('--base');
  const baseRef = idxBase >= 0 && argv[idxBase + 1] ? argv[idxBase + 1] : 'origin/main';

  const phases = construirePlanPhases({ rapide, securiteSeulement, sansE2e, cleanRoom, baseRef });
  const debutTotal = performance.now();
  const resultats = [];
  for (const phase of phases) {
    const debut = performance.now();
    try {
      let detail = '';
      if (phase.interne === 'securite') {
        // Le mode rapide exécute aussi le contrat des écritures sur une base jetable.
        detail = await executerPhaseSecurite({ racine, env, exigerBaseEssai: !securiteSeulement });
      } else if (phase.interne === 'base-vierge') {
        detail = await executerPhaseBaseVierge({ racine, env });
      } else {
        for (const [cmd, args, extraEnv] of phase.commandes) {
          const res = spawnSync(cmd, args, { cwd: racine, env: { ...env, ...(extraEnv ?? {}) }, stdio: 'inherit' });
          if (res.status !== 0) throw new Error(`Commande en échec (${res.status}) : ${cmd} ${args.join(' ')}`);
        }
        detail = `${phase.commandes.length} contrôle(s)`;
      }
      resultats.push({ id: phase.id, titre: phase.titre, ok: true, dureeMs: performance.now() - debut, detail });
    } catch (err) {
      resultats.push({ id: phase.id, titre: phase.titre, ok: false, dureeMs: performance.now() - debut, detail: err.message });
      break;
    }
  }
  const dureeTotaleMs = performance.now() - debutTotal;
  const ok = resultats.every((r) => r.ok);
  const rapport = formaterRapport(resultats, { dureeTotaleMs });
  return { ok, dureeTotaleMs, resultats, rapport, enJson };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bilan = await executerCertification();
  console.log(`\n${bilan.rapport}`);
  if (bilan.enJson) console.log(JSON.stringify({ ok: bilan.ok, dureeTotaleMs: Math.round(bilan.dureeTotaleMs), phases: bilan.resultats }, null, 2));
  if (!bilan.ok) process.exitCode = 1;
}
