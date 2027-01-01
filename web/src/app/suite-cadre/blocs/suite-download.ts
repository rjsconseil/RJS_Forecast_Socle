/** Remet un fichier à la personne. Faux si le navigateur ne le permet pas : il n'y a alors rien à annoncer. */
export function telechargerFichier(nom: string, contenu: string, type = 'text/markdown'): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
  const url = URL.createObjectURL(new Blob([contenu], { type: `${type};charset=utf-8` }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  lien.click();
  URL.revokeObjectURL(url);
  return true;
}
