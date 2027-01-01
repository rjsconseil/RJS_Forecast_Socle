/** Signe de chaque terme d'une formule faite d'additions et de soustractions ; `null` pour toute autre formule. */
export function signesDeLaFormule(formule: string | null | undefined): Map<string, '+' | '−'> | null {
  const texte = (formule ?? '').replace(/\s+/g, '');
  if (!/^[+-]?[\p{L}_][\p{L}\d_.]*([+-][\p{L}_][\p{L}\d_.]*)*$/u.test(texte)) return null;
  return new Map([...texte.matchAll(/([+-]?)([\p{L}_][\p{L}\d_.]*)/gu)].map(([, signe, nom]) => [nom, signe === '-' ? '−' : '+']));
}
