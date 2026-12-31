// Utilitaires purs et lectures disque sûres (lecture seule stricte, ZÉRO exécution shell arbitraire)
// pour l'application N3 « Suite Exploitation » (`exp`, Lot B / EXP-P1).
// Aucun accès à l'état métier (`state`/`draft`/`tx`/`om`/`ctx`) dans ce fichier : fonctions pures uniquement.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RACINE = resolve(import.meta.dirname, '../../../..');
const PACKAGE_JSON = join(RACINE, 'package.json');
const SITE_ENV = join(RACINE, 'api/data/site.env');

const MODES_CIBLES_VALIDES = new Set(['mac-launchd', 'linux-systemd', 'docker-compose', 'kubernetes']);
const ENVIRONNEMENTS_VALIDES = new Set(['local', 'staging', 'production', 'prod']);
const MOTIFS_SECRETS_INTERDITS = [
  /SOCLE_AUTH_SECRET\s*[:=]\s*\S+/i,
  /SOCLE_METRICS_TOKEN\s*[:=]\s*\S+/i,
  /^\s*password\s*:\s*["']?[^\s"'#]+/im,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

function lireJsonSiPresent(chemin) {
  if (!existsSync(chemin)) return null;
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch {
    return null;
  }
}

/** Calcule une date civile ISO +N jours (fonction pure sans données métier). */
export function dateDansJours(isoDate, jours) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Prochaine échéance d'un rituel MCO selon sa cadence (RJSF-ME-02 §2). */
export function prochaineEcheanceRituel(cadence, jourIso) {
  const delais = { quotidien: 1, hebdomadaire: 7, mensuel: 30, trimestriel: 90 };
  const j = delais[cadence] ?? 7;
  return dateDansJours(jourIso, j);
}

/** Prochaine date de rotation recommandée d'un secret (90 j auth/metrics/pg, 60 j TLS). */
export function prochaineRotationSecret(secretCategory, jourIso) {
  const delais = {
    SOCLE_AUTH_SECRET: 90,
    SOCLE_METRICS_TOKEN: 90,
    PG_PASSWORD: 90,
    TLS_CERT: 60,
  };
  return dateDansJours(jourIso, delais[secretCategory] ?? 90);
}

/** Lit une valeur scalaire YAML simple (`cle: valeur`) dans un bloc (fonction pure sans dépendance externe). */
function valeurYaml(texte, cle) {
  const re = new RegExp(`^\\s*${cle}\\s*:\\s*([^#\\n]+)`, 'm');
  const m = re.exec(texte);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

/**
 * Valide structurellement un manifeste déclaratif `forecast-instance.yaml` (`RJSF-PE-01 §2.3`).
 * Refuse catégoriquement tout secret en clair dans le YAML.
 */
export function validerManifesteYaml(yamlContent) {
  const src = String(yamlContent ?? '');
  const errors = [];

  if (!src.trim()) {
    errors.push('Le contenu YAML du manifeste est vide.');
    return { valid: false, errors };
  }

  for (const motif of MOTIFS_SECRETS_INTERDITS) {
    if (motif.test(src)) {
      errors.push('Secret en clair détecté dans le manifeste YAML : aucun secret ne doit jamais figurer dans forecast-instance.yaml.');
      break;
    }
  }

  const apiVersion = valeurYaml(src, 'apiVersion');
  if (apiVersion !== 'forecast.rjs/v1') {
    errors.push('Champ requis « apiVersion: forecast.rjs/v1 » manquant ou invalide.');
  }

  const kindVal = valeurYaml(src, 'kind');
  if (kindVal !== 'Instance') {
    errors.push('Champ requis « kind: Instance » manquant ou invalide.');
  }

  if (!/^\s*metadata\s*:/m.test(src)) errors.push('Section requise « metadata: » manquante.');
  if (!valeurYaml(src, 'name')) errors.push('Champ requis « metadata.name » manquant.');

  const env = valeurYaml(src, 'environment');
  if (!env || !ENVIRONNEMENTS_VALIDES.has(env)) {
    errors.push('Champ « metadata.environment » manquant ou invalide (attendu : local, staging ou production).');
  }

  if (!/^\s*target\s*:/m.test(src)) errors.push('Section requise « target: » manquante.');
  const mode = valeurYaml(src, 'mode');
  if (!mode || !MODES_CIBLES_VALIDES.has(mode)) {
    errors.push('Champ « target.mode » invalide (attendu : mac-launchd, linux-systemd, docker-compose ou kubernetes).');
  }

  if (!/^\s*database\s*:/m.test(src)) errors.push('Section requise « database: » manquante.');
  const engine = valeurYaml(src, 'engine');
  if (engine && engine !== 'postgresql-17') {
    errors.push('Champ « database.engine » non supporté (seul postgresql-17 est certifié).');
  }

  if (!/^\s*backup\s*:/m.test(src)) errors.push('Section requise « database.backup: » manquante.');

  return { valid: errors.length === 0, errors };
}

/** Lit en lecture seule les nuits enregistrées dans `SOCLE_ETAT_NUIT` ou `api/data/nuit.json`. */
export function lireNuitsLocales() {
  const chemin = process.env.SOCLE_ETAT_NUIT || join(RACINE, 'api/data/nuit.json');
  const data = lireJsonSiPresent(chemin);
  const nuitsBrutes = Array.isArray(data?.nuits) ? data.nuits : [];
  const nuits = nuitsBrutes.map((n) => ({
    ranAt: n.le ?? null,
    durationMs: n.dureeMs ?? 0,
    nightState: n.etat === 'ok' || n.etat === 'anomalies' || n.etat === 'echec' ? n.etat : 'anomalies',
    backupFile: n.sauvegarde?.fichier ?? '',
    backupBytes: n.sauvegarde?.octets ?? 0,
    restoreOk: Boolean(n.restauration?.reussie),
    checksCount: n.integrite?.controles ?? 0,
    anomaliesCount: Array.isArray(n.integrite?.anomalies) ? n.integrite.anomalies.length : 0,
    details: {
      rotation: n.rotation ?? null,
      preparation: n.preparation ?? null,
      erreurs: Array.isArray(n.erreurs) ? n.erreurs : [],
    },
  }));
  return { present: Boolean(data), nuits };
}

/** Mesure pure du processus Node courant (sans accès à l'état métier). */
export function mesurerProcessusLocal() {
  const mem = process.memoryUsage();
  const rssMb = Math.round(mem.rss / (1024 * 1024));
  const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));
  const uptimeSeconds = Math.floor(process.uptime());
  return { rssMb, heapUsedMb, uptimeSeconds, nodeVersion: process.version };
}

/**
 * Exécute uniquement des vérifications locales sûres en lecture seule (aucune commande shell arbitraire) :
 *   1. Runtime Node.js ;
 *   2. Mémoire RSS du processus API ;
 *   3. Manifeste package.json ;
 *   4. Présence et intégrité du dernier bilan `nuit.json` ;
 *   5. Vérification du schéma PostgreSQL Moteur #2 (transmise en paramètre pur).
 */
export function executerVerificationsLocalesSures({ tablesOperations = 0, anomaliesDb = 0 } = {}) {
  const proc = mesurerProcessusLocal();
  const pkg = lireJsonSiPresent(PACKAGE_JSON);
  const nuit = lireNuitsLocales();
  // Les nuits sont notées de la plus récente à la plus ancienne.
  const derniereNuit = nuit.nuits[0] ?? null;
  const siteEnvPresent = existsSync(SITE_ENV);

  const checks = [
    {
      code: 'node_runtime',
      ok: Boolean(proc.nodeVersion),
      detail: `Runtime Node.js ${proc.nodeVersion} (uptime ${proc.uptimeSeconds} s)`,
    },
    {
      code: 'process_memory',
      ok: proc.rssMb < 1024,
      detail: `RSS ${proc.rssMb} Mo · Heap ${proc.heapUsedMb} Mo`,
    },
    {
      code: 'package_manifest',
      ok: Boolean(pkg?.version),
      detail: `Version applicative ${pkg?.version ?? 'inconnue'}`,
    },
    {
      code: 'nuit_json',
      ok: Boolean(derniereNuit && derniereNuit.nightState !== 'echec'),
      detail: derniereNuit
        ? `Dernière nuit ${derniereNuit.ranAt ?? 'inconnue'} — état ${derniereNuit.nightState} (${derniereNuit.anomaliesCount} anomalie(s))`
        : 'Aucun bilan nuit.json local détecté',
    },
    {
      code: 'moteur2_operations',
      ok: tablesOperations > 0 && anomaliesDb === 0,
      detail: `${tablesOperations} collections Operations vérifiées (${anomaliesDb} anomalie(s))`,
    },
  ];

  const passedCount = checks.filter((c) => c.ok).length;
  const failedCount = checks.length - passedCount;
  const status = failedCount === 0 ? 'ok' : (checks.some((c) => !c.ok && c.code === 'moteur2_operations') ? 'fail' : 'warning');
  const empreinteSource = JSON.stringify({ checks, appVersion: pkg?.version ?? '', siteEnvPresent });
  const attestationSha256 = createHash('sha256').update(empreinteSource).digest('hex').slice(0, 16);

  return {
    status,
    passedCount,
    failedCount,
    attestationSha256,
    summary: `Contrôle local lecture seule : ${passedCount}/${checks.length} vérifications conformes (${status}).`,
    details: {
      checks,
      nodeVersion: proc.nodeVersion,
      rssMb: proc.rssMb,
      appVersion: pkg?.version ?? 'inconnue',
      siteEnvPresent,
    },
  };
}

/** Génère un rapport post-mortem Markdown déterministe et exportable. */
export function genererPostmortemMarkdown(ticket, runbook, instance) {
  const etapes = Array.isArray(ticket.completedSteps) ? ticket.completedSteps : [];
  const lignesEtapes = etapes.length
    ? etapes.map((e) => `- [x] Étape ${e.stepIndex} (${e.at ?? 'horodatage absent'}) — ${e.label}${e.note ? ` : ${e.note}` : ''}`).join('\n')
    : '- Aucune étape consignée.';

  return [
    `# Post-mortem ${ticket.code} — ${ticket.title}`,
    '',
    `- **Type** : ${ticket.isDrill ? 'Exercice Game Day' : 'Incident réel'}`,
    `- **Gravité** : ${ticket.severity}`,
    `- **Statut** : ${ticket.status}`,
    `- **Instance** : ${instance ? `${instance.code} (${instance.label})` : ticket.instanceId}`,
    `- **Runbook** : ${runbook ? `${runbook.code} — ${runbook.category}` : (ticket.runbookCode || 'Aucun')}`,
    `- **Ouvert le** : ${ticket.openedAt ?? '—'}`,
    `- **Résolu le** : ${ticket.resolvedAt ?? '—'}`,
    `- **Clos le** : ${ticket.closedAt ?? '—'}`,
    '',
    '## Symptôme observé',
    ticket.symptom || runbook?.symptom || 'Non renseigné.',
    '',
    ...(runbook ? ['## Cause probable (référentiel runbook)', runbook.probableCause, ''] : []),
    '## Chronologie des étapes exécutées',
    lignesEtapes,
    '',
    '## Analyse & Actions préventives',
    ticket.postmortem || 'Post-mortem en cours de rédaction.',
    '',
  ].join('\n');
}
