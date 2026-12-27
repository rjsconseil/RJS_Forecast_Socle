// Lecture seule sécurisée sur disque pour la synchronisation des manifestes documentaires,
// du bilan de nuit local (`api/data/nuit.json`) et de la capture de santé live du processus.
// Aucune écriture disque, aucune exécution shell arbitraire.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RACINE = resolve(import.meta.dirname, '../../../..');
const MANIFESTE_EXPLOITATION = join(RACINE, 'docs/Documentation_Exploitation/sources/manifeste-exploitation.json');
const MANIFESTE_OFFICIEL = join(RACINE, 'docs/Documentation_Officielle/sources/manifeste-corpus.json');

function sha256Fichier(relPath) {
  if (!relPath || typeof relPath !== 'string') return '';
  const full = resolve(RACINE, relPath);
  if (!full.startsWith(RACINE + '/') || !existsSync(full)) return '';
  try {
    return createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 16);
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

/**
 * Inspecte en lecture seule les manifestes Exploitation & Officiel + les fichiers référencés par chaque livrable.
 * Ne jette jamais d'erreur si `docs/Documentation_Exploitation` n'est pas présent (ex. environnement CI propre).
 */
export function inspecterCorpusDisque(livrables) {
  const manExp = lireJsonSiPresent(MANIFESTE_EXPLOITATION);
  const manOff = lireJsonSiPresent(MANIFESTE_OFFICIEL);
  const indexExp = new Map();
  for (const doc of manExp?.documents ?? []) {
    if (doc.code) indexExp.set(doc.code, doc);
  }
  const codesOfficiels = new Set((manOff?.documents ?? []).map((d) => d.code).filter(Boolean));

  const resultats = [];
  for (const liv of livrables) {
    const shaSource = sha256Fichier(liv.sourcePath);
    const shaPdf = sha256Fichier(liv.pdfPath);
    const entryExp = indexExp.get(liv.code) ?? null;
    const estOfficiel = codesOfficiels.has(liv.code);

    let syncStatus = 'absent_local';
    if (estOfficiel) {
      syncStatus = 'promu';
    } else if (liv.deliverableType === 'document_pdf') {
      if (shaSource && shaPdf) {
        const sourceChanged = Boolean(liv.sha256Source && liv.sha256Source !== shaSource);
        const pdfSame = Boolean(liv.sha256Pdf && liv.sha256Pdf === shaPdf);
        syncStatus = sourceChanged && pdfSame ? 'derive' : 'synchronise';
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
