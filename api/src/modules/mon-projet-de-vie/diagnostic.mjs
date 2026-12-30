// Un seul branchement du moteur métier au moteur de textes de l'interface courante.
// Les domaines et les clés de texte restent dans le catalogue partagé, jamais dans les pages.
import { evaluerDiagnostic as evaluer, regleDeDiagnostic } from '../../../../shared/produit/diagnostics.mjs';
import { calcul } from '../../produit/calculs/index.mjs';
import { texteDuSite } from '../../../../m_moteur/api/m_services/m_text/m_index.mjs';

export function evaluerDiagnostic(domaine, propositions) {
  return evaluer(domaine, propositions, texteDuSite);
}

/** Texte d'une règle unique quand le contexte de l'écran a déjà déterminé la situation. */
export function texteDiagnostic(cle, parametres) {
  const regle = regleDeDiagnostic(cle);
  return regle.actif && regle.cleTexte ? texteDuSite(regle.cleTexte, parametres) : '';
}

/** Rattache le diagnostic à la formule administrée indiquée par son catalogue. */
export function calculDiagnostic(cle, valeurs) {
  const { formule } = regleDeDiagnostic(cle);
  if (!formule) throw new Error('PARAM_diagnostics : formule absente pour ' + cle);
  return calcul(formule, valeurs);
}
