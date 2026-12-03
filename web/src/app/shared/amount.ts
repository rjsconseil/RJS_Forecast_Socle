import { cents as centsText } from '../core/format';
/** Lit un montant en euros et retourne les centimes, sans arrondir une troisième décimale. */
export function parseAmount(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents <= 100_000_000_000 ? cents : null;
}

export function parseSignedAmount(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && Math.abs(cents) <= 100_000_000_000 ? cents : null;
}

/**
 * Le montant lisible du site, selon les formats réglés : l'espace fine insécable des milliers devient une espace
 * insécable (l'espace fine disparaît presque dans le texte courant) ; le moins est typographique.
 */
export const formatMoney = (value: number) => centsText(value).replace(/\u202f/g, '\u00a0');
