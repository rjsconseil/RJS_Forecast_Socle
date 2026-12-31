/** Copie un texte dans le presse-papiers ; faux si le navigateur ne le permet pas (rien n'est alors à annoncer). */
export async function copierTexte(texte: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}
