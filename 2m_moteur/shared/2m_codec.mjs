// MOTEUR 2IAM (2M6) — Codec pur JS de la grammaire ID 2IAM auto-délimitée, couple id2IAM / numSeq et checksum Σ(seq).
// Zéro dépendance externe (uniquement `node:crypto`), 100 % paritaire avec les fonctions SQL `"2M_FUNC_valider_id_2iam"`
// et `"2M_FUNC_checksum_seq"`.
import { createHash } from 'node:crypto';

export const _2M_SENTINEL_ID = 'SENTINELLE_0';
export const _2M_MAX_SEQUENCE = 999_999_999;

const _2M_ESPACE_RE = /^[A-Z0-9]{2}$/;
const _2M_TRIGRAMME_RE = /^[A-Z0-9]{3}$/;
const _2M_ATTRIBUT_RE = /^[A-Za-z0-9_]+$/;
const _2M_ID_SPLIT_RE = /^([A-Z0-9]{2})([A-Z0-9]{3})([0-9]{2,10})(END|AND)(.*)$/;

/**
 * Encode un entier de séquence (0..999_999_999) au format auto-délimité 2IAM :
 * la valeur suivie de son propre nombre de chiffres (0 -> "01", 9 -> "91", 10 -> "102", 100 -> "1003").
 * @param {number} valeur
 * @returns {string}
 */
export function _2m_encodeSeqPart(valeur) {
  if (!Number.isSafeInteger(valeur) || valeur < 0 || valeur > _2M_MAX_SEQUENCE) {
    throw new RangeError(`Séquence 2IAM hors bornes (0..${_2M_MAX_SEQUENCE}) : ${valeur}`);
  }
  const digits = String(valeur);
  return `${digits}${digits.length}`;
}

/**
 * Décode et valide strictement la portion de séquence auto-délimitée d'un ID 2IAM.
 * Refuse tout zéro en tête illicite pour d >= 2 (ex. "012") ou toute incohérence longueur/dernier chiffre.
 * @param {string} brut
 * @returns {Readonly<{ valeur: number, chiffres: number, brut: string }> | null}
 */
export function _2m_decodeSeqPart(brut) {
  if (typeof brut !== 'string' || !/^[0-9]{2,10}$/.test(brut)) return null;
  const chiffres = Number(brut.at(-1));
  if (chiffres < 1 || chiffres > 9 || brut.length !== chiffres + 1) return null;
  const corps = brut.slice(0, chiffres);
  if (chiffres >= 2 && corps.startsWith('0')) return null;
  return Object.freeze({ valeur: Number(corps), chiffres, brut });
}

/**
 * Analyse et valide un identifiant 2IAM complet (`<ESP2><TRI3><SEQ_AUTO><END|AND[ATTR]>`).
 * @param {string} id
 * @returns {Readonly<{ id: string, espace: string, trigramme: string, sequence: number, chiffres: number, sequenceBrute: string, terminateur: 'END' | 'AND', attribut: string | null }> | null}
 */
export function _2m_parseId2iam(id) {
  if (typeof id !== 'string') return null;
  const match = _2M_ID_SPLIT_RE.exec(id);
  if (!match) return null;
  const [, espace, trigramme, seqBrut, terminateur, reste] = match;
  const seq = _2m_decodeSeqPart(seqBrut);
  if (!seq) return null;
  if (terminateur === 'END') {
    if (reste !== '') return null;
    return Object.freeze({
      id,
      espace,
      trigramme,
      sequence: seq.valeur,
      chiffres: seq.chiffres,
      sequenceBrute: seq.brut,
      terminateur: 'END',
      attribut: null,
    });
  }
  if (!_2M_ATTRIBUT_RE.test(reste)) return null;
  return Object.freeze({
    id,
    espace,
    trigramme,
    sequence: seq.valeur,
    chiffres: seq.chiffres,
    sequenceBrute: seq.brut,
    terminateur: 'AND',
    attribut: reste,
  });
}

/** Vrai si `id` respecte intégralement la grammaire 2IAM auto-délimitée. */
export function _2m_isValidId2iam(id) {
  return _2m_parseId2iam(id) !== null;
}

/**
 * Construit un identifiant 2IAM canonique validé à partir de ses composantes.
 * @param {{ espace: string, trigramme: string, sequence: number, attribut?: string | null }} spec
 * @returns {string}
 */
export function _2m_formatId2iam({ espace, trigramme, sequence, attribut = null }) {
  const esp = String(espace ?? '').trim().toUpperCase();
  const tri = String(trigramme ?? '').trim().toUpperCase();
  if (!_2M_ESPACE_RE.test(esp)) throw new Error(`Espace 2IAM invalide (2 caractères alphanumériques majuscules attendus) : « ${espace} ».`);
  if (!_2M_TRIGRAMME_RE.test(tri)) throw new Error(`Trigramme 2IAM invalide (3 caractères alphanumériques majuscules attendus) : « ${trigramme} ».`);
  const seqPart = _2m_encodeSeqPart(sequence);
  if (attribut === null || attribut === undefined || String(attribut).trim() === '') {
    return `${esp}${tri}${seqPart}END`;
  }
  const attr = String(attribut).trim();
  if (!_2M_ATTRIBUT_RE.test(attr)) {
    throw new Error(`Attribut 2IAM invalide (caractères alphanumériques et _ uniquement) : « ${attribut} ».`);
  }
  return `${esp}${tri}${seqPart}AND${attr}`;
}

/**
 * Valide et normalise un couple `id2IAM / numSeq` (objet `{ id2iam, seqCode }` ou chaîne `"id2IAM / numSeq"`).
 * Accepte la sentinelle `0` uniquement associée à `SENTINELLE_0`.
 * @param {string | { id2iam?: string, id_2iam?: string, seqCode?: number, seq_code?: number }} input
 * @returns {Readonly<{ id2iam: string, seqCode: number, estSentinelle: boolean, couple: string, parsed: ReturnType<typeof _2m_parseId2iam> }> | null}
 */
export function _2m_parseCouple(input) {
  let id2iam;
  let seqCode;
  if (typeof input === 'string') {
    const parts = input.split('/').map((s) => s.trim());
    if (parts.length !== 2 || !/^\d+$/.test(parts[1])) return null;
    id2iam = parts[0];
    seqCode = Number(parts[1]);
  } else if (input && typeof input === 'object') {
    id2iam = input.id2iam ?? input.id_2iam;
    seqCode = input.seqCode ?? input.seq_code;
  } else {
    return null;
  }
  if (typeof id2iam !== 'string' || !Number.isSafeInteger(seqCode) || seqCode < 0) return null;
  if (seqCode === 0) {
    if (id2iam !== _2M_SENTINEL_ID) return null;
    return Object.freeze({
      id2iam,
      seqCode: 0,
      estSentinelle: true,
      couple: `${id2iam} / 0`,
      parsed: null,
    });
  }
  const parsed = _2m_parseId2iam(id2iam);
  if (!parsed) return null;
  return Object.freeze({
    id2iam,
    seqCode,
    estSentinelle: false,
    couple: `${id2iam} / ${seqCode}`,
    parsed,
  });
}

/**
 * Calcule l'empreinte d'invariance `Σ(seq)` + SHA-256 canonique sur un ensemble de numéros de séquence actifs (`>= 1`).
 * Produit exactement le même `checksumSha256` que la fonction PostgreSQL `"2M_FUNC_checksum_seq"`.
 * @param {Iterable<number>} seqs
 * @returns {Readonly<{ nbActifs: number, sommeSeq: number, minSeq: number | null, maxSeq: number | null, checksumSha256: string }>}
 */
export function _2m_checksumSeq(seqs) {
  const actifs = [];
  for (const raw of seqs ?? []) {
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n < 1) {
      throw new RangeError(`Numéro de séquence actif invalide (>= 1 attendu) : ${raw}`);
    }
    actifs.push(n);
  }
  actifs.sort((a, b) => a - b);
  let sommeSeq = 0;
  for (let i = 0; i < actifs.length; i += 1) {
    if (i > 0 && actifs[i] === actifs[i - 1]) {
      throw new Error(`Doublon détecté dans l’ensemble de séquences : ${actifs[i]}.`);
    }
    sommeSeq += actifs[i];
  }
  const payload = actifs.join(',');
  const checksumSha256 = createHash('sha256').update(payload, 'utf8').digest('hex');
  return Object.freeze({
    nbActifs: actifs.length,
    sommeSeq,
    minSeq: actifs.length ? actifs[0] : null,
    maxSeq: actifs.length ? actifs[actifs.length - 1] : null,
    checksumSha256,
  });
}
