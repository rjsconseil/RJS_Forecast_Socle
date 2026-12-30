// Lecture seule sécurisée sur disque pour la synchronisation des manifestes documentaires,
// du bilan de nuit local (`api/data/nuit.json`), la capture live du processus,
// et l'exécution strictement encadrée (liste blanche fermée, zéro shell arbitraire) des tâches MCO.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const RACINE = resolve(import.meta.dirname, '../../../..');
const MANIFESTE_EXPLOITATION = join(RACINE, 'docs/Documentation_Exploitation/sources/manifeste-exploitation.json');
const MANIFESTE_OFFICIEL = join(RACINE, 'docs/Documentation_Officielle/99_Sources/manifeste-corpus.json');

/** Liste blanche STRICTEMENT FERMÉE des commandes MCO exécutables depuis le poste de commandement (aucun shell libre). */
export const COMMANDES_MCO_AUTORISEES = Object.freeze({
  'base:verifier': Object.freeze({ bin: 'npm', args: ['run', 'base:verifier'], libelle: 'Vérification intégrité base' }),
  'base:sauvegarder': Object.freeze({ bin: 'npm', args: ['run', 'base:sauvegarder'], libelle: 'Sauvegarde PostgreSQL' }),
  'base:preparer': Object.freeze({ bin: 'npm', args: ['run', 'base:preparer'], libelle: 'Préchauffage caches SQL' }),
  'base:nettoyer': Object.freeze({ bin: 'npm', args: ['run', 'base:nettoyer'], libelle: 'Nettoyage cache M_lancements' }),
  nuit: Object.freeze({ bin: 'npm', args: ['run', 'nuit'], libelle: 'Travail de nuit complet' }),
  'docs:officielle:verifier': Object.freeze({ bin: 'npm', args: ['run', 'docs:officielle:verifier'], libelle: 'Contrôle corpus officiel' }),
  'sbom:generer': Object.freeze({ bin: 'npm', args: ['run', 'sbom:generer', '--', '--verifier'], libelle: 'Audit SBOM CycloneDX 1.5' }),
});

function sha256Complet(relPath) {
  if (!relPath || typeof relPath !== 'string') return '';
  const full = resolve(RACINE, relPath);
  if (!full.startsWith(RACINE + '/') || !existsSync(full)) return '';
  try {
    return createHash('sha256').update(readFileSync(full)).digest('hex');
  } catch {
    return '';
  }
}

function lireJsonSiPresent(chemin) {
  if (!existsSync(chemin)) return null;
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch {
    return null;
  }
}

/** Masque toute URL PostgreSQL ou jeton sensible dans une sortie de commande avant stockage en base. */
export function masquerSecretsSortie(texte) {
  return String(texte ?? '')
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgres://***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1***')
    .replace(/(SOCLE_(?:AUTH_SECRET|METRICS_TOKEN|PG_URL)\w*\s*=\s*)[^\s'"]+/gi, '$1***')
    .trim()
    .slice(0, 1500);
}

/** Résout une clé de commande MCO autorisée à partir d'une clé directe ou d'un `commandHint` (`npm run <cle>`). */
export function resoudreCleCommandeMco(indice) {
  const brut = String(indice ?? '').trim();
  if (!brut) return null;
  if (Object.hasOwn(COMMANDES_MCO_AUTORISEES, brut)) return brut;
  const match = brut.match(/^npm\s+run\s+([a-z0-9:_-]+)(?:\s+--\s+--verifier)?$/i);
  if (match && Object.hasOwn(COMMANDES_MCO_AUTORISEES, match[1])) {
    return match[1];
  }
  return null;
}

/**
 * Exécute de façon sûre une commande MCO appartenant à `COMMANDES_MCO_AUTORISEES` via `execFile` (sans shell).
 * En mode `dryRun: true`, renvoie le plan vérifié sans lancer de sous-processus.
 */
export async function executerCommandeMcoWhitelist(cleBrute, { dryRun = false, timeoutMs = 20000 } = {}) {
  const cle = resoudreCleCommandeMco(cleBrute);
  if (!cle) return null;
  const spec = COMMANDES_MCO_AUTORISEES[cle];
  if (dryRun) {
    return {
      commandKey: cle,
      outcome: 'ok',
      exitCode: 0,
      durationMs: 0,
      summary: `[simulation] ${spec.libelle} (${spec.bin} ${spec.args.join(' ')})`,
      output: '',
    };
  }
  const debut = Date.now();
  try {
    const { stdout, stderr } = await execFileAsync(spec.bin, spec.args, {
      cwd: RACINE,
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      shell: false,
    });
    const durationMs = Math.max(0, Date.now() - debut);
    const sortie = masquerSecretsSortie([stdout, stderr].filter(Boolean).join('\n'));
    return {
      commandKey: cle,
      outcome: 'ok',
      exitCode: 0,
      durationMs,
      summary: `${spec.libelle} réussie (${durationMs} ms).`,
      output: sortie,
    };
  } catch (err) {
    const durationMs = Math.max(0, Date.now() - debut);
    const sortie = masquerSecretsSortie([err?.stdout, err?.stderr, err?.message].filter(Boolean).join('\n'));
    const code = /^\d+$/.test(String(err?.code ?? '')) ? err.code : 1;
    return {
      commandKey: cle,
      outcome: 'fail',
      exitCode: code,
      durationMs,
      summary: `${spec.libelle} en échec (code ${code}, ${durationMs} ms).`,
      output: sortie,
    };
  }
}

/**
 * Inspecte en lecture seule les manifestes Exploitation & Officiel + les fichiers référencés par chaque livrable.
 * Ne jette jamais d'erreur si `docs/Documentation_Exploitation` n'est pas présent (ex. environnement CI propre).
 */
export function inspecterCorpusDisque(livrables) {
  const manExp = lireJsonSiPresent(MANIFESTE_EXPLOITATION);
  const manOff = lireJsonSiPresent(MANIFESTE_OFFICIEL);
  const indexExp = new Map();
  for (const doc of manExp?.documents ?? []) {
    const ref = doc.reference || doc.code;
    if (ref) indexExp.set(ref, doc);
  }
  const codesOfficiels = new Set((manOff?.documents ?? []).map((d) => d.reference || d.code).filter(Boolean));

  const resultats = [];
  for (const liv of livrables) {
    const entryExp = indexExp.get(liv.code) ?? null;
    const shaSourceFull = sha256Complet(liv.sourcePath);
    const shaPdfFull = sha256Complet(liv.pdfPath);
    const shaSource = shaSourceFull ? shaSourceFull.slice(0, 16) : '';
    const shaPdf = shaPdfFull ? shaPdfFull.slice(0, 16) : '';
    const estOfficiel = codesOfficiels.has(liv.code);

    let syncStatus = 'absent_local';
    if (estOfficiel) {
      syncStatus = 'promu';
    } else if (liv.deliverableType === 'document_pdf') {
      if (shaSource && shaPdf) {
        const deriveManifeste = Boolean(
          entryExp
          && ((entryExp.empreinteSource && entryExp.empreinteSource !== shaSourceFull)
            || (entryExp.empreintePdf && entryExp.empreintePdf !== shaPdfFull)),
        );
        const sourceChanged = Boolean(liv.sha256Source && liv.sha256Source !== shaSource);
        const pdfSame = Boolean(liv.sha256Pdf && liv.sha256Pdf === shaPdf);
        syncStatus = deriveManifeste || (sourceChanged && pdfSame) ? 'derive' : 'synchronise';
      } else if (shaSource && !shaPdf) {
        syncStatus = 'derive';
      } else {
        syncStatus = 'absent_local';
      }
    } else if (shaSource) {
      syncStatus = 'synchronise';
    }

    resultats.push({
      id: liv.id,
      code: liv.code,
      syncStatus,
      sha256Source: shaSource,
      sha256Pdf: shaPdf,
      pagesCount: entryExp?.pages ?? liv.pagesCount ?? 0,
    });
  }

  return {
    manifesteExploitationPresent: Boolean(manExp),
    manifesteOfficielPresent: Boolean(manOff),
    resultats,
  };
}

/** Lit en lecture seule le dernier bilan de nuit local (`SOCLE_ETAT_NUIT` ou `api/data/nuit.json`). */
export function lireDerniereNuit() {
  const chemin = process.env.SOCLE_ETAT_NUIT || join(RACINE, 'api/data/nuit.json');
  const data = lireJsonSiPresent(chemin);
  const derniere = Array.isArray(data?.nuits) ? data.nuits.at(-1) ?? null : null;
  if (!derniere) return null;
  return {
    le: derniere.le ?? null,
    etat: derniere.etat ?? 'inconnu',
    dureeMs: derniere.dureeMs ?? 0,
    anomalies: derniere.integrite?.anomalies?.length ?? 0,
    sauvegarde: derniere.sauvegarde?.fichier ?? null,
    restaurationReussie: Boolean(derniere.restauration?.reussie),
  };
}

/** Capture les métriques système instantanées (fonction pure sans accès état métier). */
export function mesurerProcessusLive() {
  const mem = process.memoryUsage();
  const rssMb = Math.round(mem.rss / (1024 * 1024));
  const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));
  const uptimeSeconds = Math.floor(process.uptime());
  return { rssMb, heapUsedMb, uptimeSeconds, nodeVersion: process.version };
}

/** Calcule une date civile +N jours (fonction pure sans données métier). */
export function dateDansJours(isoDate, jours) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Échéance suivante d'une tâche MCO selon sa cadence (fonction pure). */
export function prochaineEcheanceMco(cadence, jourIso) {
  const delais = { quotidien: 1, hebdomadaire: 7, mensuel: 30, trimestriel: 90, ponctuel: 0 };
  const j = delais[cadence] ?? 7;
  return j > 0 ? dateDansJours(jourIso, j) : null;
}
