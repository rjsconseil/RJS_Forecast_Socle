// MOTEUR 2IAM (2M7) — Générateur, validateur et restaurateur déterministe de `2iam-mapping.lock.json`.
// Le lockfile est strictement ordonné (`seqCode ASC`), protégé par le checksum cryptographique `Σ(seq)` + SHA-256
// et permet de reconstruire intégralement `"2M_seq_mapping"` (sentinelle 0 + actifs + archives tombstone) à l'identique.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { _2M_SENTINEL_ID, _2m_checksumSeq, _2m_isValidId2iam } from '../../shared/2m_codec.mjs';
import { _2m_createProjection } from '../2m_mapping/2m_projection.mjs';

export const _2M_LOCKFILE_SCHEMA = '2iam-mapping-lock-v1';

/**
 * Construit l'objet déterministe d'un `2iam-mapping.lock.json` et son JSON canonique (sans horodatage volatil
 * afin que deux exports d'un même état produisent un fichier bit-à-bit identique).
 */
export function _2m_buildLockfile({ projet, sequences, checksumBase = null }) {
  const ordered = [...sequences]
    .map((s) => ({
      seqCode: Number(s.seqCode ?? s.seq_code),
      id2iam: String(s.id2iam ?? s.id_2iam),
      statut: String(s.statut),
      fichierSource: s.fichierSource ?? s.fichier_source ?? null,
    }))
    .sort((a, b) => a.seqCode - b.seqCode);

  const actifs = ordered.filter((e) => e.seqCode >= 1 && e.statut === 'actif').map((e) => e.seqCode);
  const archives = ordered.filter((e) => e.seqCode >= 1 && e.statut === 'archive');
  const computed = _2m_checksumSeq(actifs);

  if (checksumBase && checksumBase.checksumSha256 !== computed.checksumSha256) {
    throw new Error(
      `Divergence checksum Σ(seq) avant export lockfile : base=${checksumBase.checksumSha256}, calculé=${computed.checksumSha256}.`,
    );
  }

  const maxSeq = ordered.reduce((acc, e) => Math.max(acc, e.seqCode), 0);
  const lock = {
    schema: _2M_LOCKFILE_SCHEMA,
    idProjet: projet.idProjet ?? projet.id_projet,
    nomProjet: projet.nomProjet ?? projet.nom_projet,
    modeAttribut: projet.modeAttribut ?? projet.mode_attribut ?? 'sequence',
    prochainSeq: Math.max(Number(projet.prochainSeq ?? projet.prochain_seq ?? 1), maxSeq + 1),
    checksum: {
      nbActifs: computed.nbActifs,
      nbArchives: archives.length,
      sommeSeq: computed.sommeSeq,
      minSeq: computed.minSeq,
      maxSeq: computed.maxSeq,
      checksumSha256: computed.checksumSha256,
    },
    entries: ordered,
  };

  const json = `${JSON.stringify(lock, null, 2)}\n`;
  const sha256Fichier = createHash('sha256').update(json, 'utf8').digest('hex');
  return Object.freeze({ lock, json, sha256Fichier });
}

/**
 * Parse et valide intégralement un `2iam-mapping.lock.json` (objet, texte JSON ou chemin fichier)
 * en contrôlant sa sentinelle 0, l'unicité, la grammaire de chaque `id_2iam` et son checksum SHA-256 `Σ(seq)`.
 * @param {string | Record<string, any>} source
 * @param {(code: string, key: string, details?: object) => never} [fail]
 */
export function _2m_parseLockfile(source, fail = null) {
  const reject = (reason) => {
    if (fail) fail('VALIDATION', 'reconciliation.lockfileInvalid', { reason });
    throw new Error(`Lockfile 2IAM invalide : ${reason}`);
  };

  let raw = source;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    try {
      raw = trimmed.startsWith('{') ? JSON.parse(trimmed) : JSON.parse(readFileSync(source, 'utf8'));
    } catch (cause) {
      reject(`JSON illisible (${cause.message})`);
    }
  }
  if (!raw || typeof raw !== 'object') reject('objet JSON attendu.');
  if (raw.schema !== _2M_LOCKFILE_SCHEMA) reject(`schéma attendu « ${_2M_LOCKFILE_SCHEMA} », reçu « ${raw.schema} ».`);
  if (typeof raw.idProjet !== 'string' || !raw.idProjet.trim()) reject('idProjet obligatoire.');
  if (typeof raw.nomProjet !== 'string' || !raw.nomProjet.trim()) reject('nomProjet obligatoire.');
  if (!Array.isArray(raw.entries) || raw.entries.length === 0) reject('tableau entries non vide attendu (sentinelle 0 incluse).');

  const seenSeq = new Set();
  const seenId = new Set();
  let hasSentinel = false;
  const seqsActifs = [];
  let nbArchives = 0;

  for (const entry of raw.entries) {
    const seq = entry?.seqCode;
    const id2iam = entry?.id2iam;
    const statut = entry?.statut;
    if (!Number.isSafeInteger(seq) || seq < 0) reject(`seqCode invalide : ${seq}.`);
    if (seenSeq.has(seq)) reject(`doublon seqCode : ${seq}.`);
    seenSeq.add(seq);
    if (typeof id2iam !== 'string' || !id2iam) reject(`id2iam manquant pour seqCode=${seq}.`);
    if (seenId.has(id2iam)) reject(`doublon id2iam : ${id2iam}.`);
    seenId.add(id2iam);

    if (seq === 0) {
      if (id2iam !== _2M_SENTINEL_ID || statut !== 'sentinelle') {
        reject(`sentinelle 0 corrompue (${id2iam} / ${statut}).`);
      }
      hasSentinel = true;
    } else {
      if (!_2m_isValidId2iam(id2iam)) reject(`id2iam non conforme pour seqCode=${seq} : « ${id2iam} ».`);
      if (statut !== 'actif' && statut !== 'archive') reject(`statut invalide pour seqCode=${seq} : « ${statut} ».`);
      if (statut === 'actif') seqsActifs.push(seq);
      else nbArchives += 1;
    }
  }

  if (!hasSentinel) reject('sentinelle 0 absente du lockfile.');

  const computed = _2m_checksumSeq(seqsActifs);
  const declared = raw.checksum ?? {};
  if (
    declared.checksumSha256 !== computed.checksumSha256
    || Number(declared.sommeSeq) !== computed.sommeSeq
    || Number(declared.nbActifs) !== computed.nbActifs
    || Number(declared.nbArchives ?? 0) !== nbArchives
  ) {
    reject(
      `empreinte Σ(seq) corrompue (attendu ${declared.checksumSha256} / Σ=${declared.sommeSeq}, calculé ${computed.checksumSha256} / Σ=${computed.sommeSeq}).`,
    );
  }

  return Object.freeze({
    ...raw,
    entries: Object.freeze(raw.entries.map((e) => Object.freeze({ ...e }))),
    checksum: Object.freeze({ ...computed, nbArchives }),
  });
}

/** Écrit un lockfile JSON canonique sur disque en créant les dossiers parents si nécessaire. */
export function _2m_writeLockfile(cheminFichier, json) {
  mkdirSync(dirname(cheminFichier), { recursive: true });
  writeFileSync(cheminFichier, json, 'utf8');
}

/** Construit directement une projection RAM `entries[0..N]` en O(1) à partir d'un lockfile validé (0 requête PG). */
export function _2m_projectionFromLockfile(source) {
  const lock = _2m_parseLockfile(source);
  return _2m_createProjection({
    idProjet: lock.idProjet,
    rows: lock.entries,
    checksum: lock.checksum,
  });
}
