// Codes numérotés des fiches d'exploitation (tickets, incidents, tâches, risques, articles). Module pur partagé.

/**
 * Code suivant d'une suite numérotée (`TCK-012`) : le plus grand numéro présent + 1. Compter les lignes donnait un code
 * déjà pris dès qu'un code avait été saisi à la main ou qu'une ligne avait été supprimée.
 * @param {string} prefixe @param {Array<{ code?: string }>} existants
 */
export const codeSuivant = (prefixe, existants) => {
  let dernier = 0;
  for (const { code } of existants) {
    const suffixe = String(code ?? '').startsWith(`${prefixe}-`) ? String(code).slice(prefixe.length + 1) : '';
    if (/^\d{1,9}$/.test(suffixe)) dernier = Math.max(dernier, Number(suffixe));
  }
  return `${prefixe}-${String(dernier + 1).padStart(3, '0')}`;
};
