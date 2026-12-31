// Authentification à deux facteurs TOTP (RFC 6238 / RFC 4226) + codes de secours à usage unique.
// Zéro dépendance externe : repose uniquement sur `node:crypto` (HMAC-SHA1, SHA-256, timingSafeEqual).
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const BACKUP_CODE_COUNT = 8;

/** Encode un Buffer en Base32 RFC 4648 (sans bourrage `=`, standard pour les applications d'authentification). */
export function base32Encode(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

/** Décode une chaîne Base32 RFC 4648 (insensible à la casse, espaces et tirets ignorés) en Buffer. */
export function base32Decode(encoded) {
  const clean = String(encoded ?? '').toUpperCase().replace(/[\s=-]+/g, '');
  if (!clean) return Buffer.alloc(0);
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error(`Caractère Base32 invalide : ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Génère un secret TOTP aléatoire de 160 bits encodé en Base32 (32 caractères). */
export function generateTotpSecret(bytes = 20) {
  return base32Encode(randomBytes(bytes));
}

/** Calcule le code TOTP RFC 6238 à 6 chiffres pour un instant donné (ms). */
export function totpCode(secretBase32, timestampMs = Date.now(), {
  stepSeconds = TOTP_STEP_SECONDS,
  digits = TOTP_DIGITS,
} = {}) {
  const key = base32Decode(secretBase32);
  if (!key.length) throw new Error('Secret TOTP vide.');
  const counter = BigInt(Math.floor(timestampMs / 1000 / stepSeconds));
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(counter, 0);
  const digest = createHmac('sha1', key).update(counterBuf).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24)
    | ((digest[offset + 1] & 0xff) << 16)
    | ((digest[offset + 2] & 0xff) << 8)
    | (digest[offset + 3] & 0xff);
  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, '0');
}

/** Vérifie un code TOTP en temps constant sur une fenêtre de `±window` pas de 30 s (tolérance d'horloge). */
export function verifyTotpCode(secretBase32, code, timestampMs = Date.now(), {
  window = 1,
  stepSeconds = TOTP_STEP_SECONDS,
  digits = TOTP_DIGITS,
} = {}) {
  const clean = String(code ?? '').replace(/[\s-]+/g, '');
  if (!new RegExp(`^\\d{${digits}}$`).test(clean)) return false;
  const given = Buffer.from(clean, 'utf8');
  let matched = false;
  for (let delta = -window; delta <= window; delta += 1) {
    const candidate = Buffer.from(totpCode(secretBase32, timestampMs + delta * stepSeconds * 1000, { stepSeconds, digits }), 'utf8');
    if (candidate.length === given.length && timingSafeEqual(candidate, given)) {
      matched = true;
    }
  }
  return matched;
}

/** Construit l'URI standard `otpauth://totp/...` scannable par les applications d'authentification. */
export function otpauthUri({ secret, account, issuer = 'RJS Forecast' }) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Génère des codes de secours lisibles à usage unique (`XXXX-XXXX`). */
export function generateBackupCodes(count = BACKUP_CODE_COUNT) {
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const raw = base32Encode(randomBytes(5)).slice(0, 8);
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

/** Empreinte SHA-256 d'un code de secours normalisé (jamais stocké en clair). */
export function hashBackupCode(code) {
  const normalized = String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return createHash('sha256').update(normalized).digest('hex');
}

/** Vérifie un code de secours contre les empreintes enregistrées et retourne la liste restante sans le code consommé. */
export function consumeBackupCode(code, hashes = []) {
  if (!Array.isArray(hashes) || !hashes.length) return { ok: false, remainingHashes: hashes ?? [] };
  const normalized = String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length < 6) return { ok: false, remainingHashes: hashes };
  const given = Buffer.from(hashBackupCode(normalized), 'hex');
  let matchedIndex = -1;
  for (let i = 0; i < hashes.length; i += 1) {
    const expected = Buffer.from(String(hashes[i] ?? ''), 'hex');
    if (expected.length === given.length && timingSafeEqual(expected, given)) {
      matchedIndex = i;
    }
  }
  if (matchedIndex < 0) return { ok: false, remainingHashes: hashes };
  return {
    ok: true,
    remainingHashes: hashes.filter((_, idx) => idx !== matchedIndex),
  };
}
