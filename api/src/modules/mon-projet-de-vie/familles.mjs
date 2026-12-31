// Classement de tous les éléments du budget (modèle de Roosevelt, 10/12/2026) : chaque élément du budget du cycle tombe
// dans UNE case, et une seule, pour pouvoir agir plus tard sur une partie du budget selon sa case.
// - Dépenses : 4 familles, qui forment ensemble tout le budget des dépenses (un partage complet, pas un ratio à atteindre) :
//   récurrente ou non (elle vient d'une échéance récurrente, ou non) × essentielle ou non (une charge d'un poste
//   indispensable, `bpm.chargesIndispensables`, ou d'un projet de la vie marqué essentiel ; non essentielle sinon).
// - Revenus : base récurrente (une échéance récurrente) ou ponctuels.
// Les libellés sont réglés dans Réglages › Formats et listes (liste système `budget.famille`).
import { objectById } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { essentialOf } from '../budget/api.mjs';
import { listeSysteme } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { natureOf } from './natures.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';

export const FAMILLES_DEPENSES = ['depense.recurrente.essentielle', 'depense.recurrente.non-essentielle', 'depense.ponctuelle.essentielle', 'depense.ponctuelle.non-essentielle'];
export const FAMILLES_REVENUS = ['revenu.recurrent', 'revenu.ponctuel'];
export const FAMILLES = [...FAMILLES_REVENUS, ...FAMILLES_DEPENSES];
export const FAMILLE_LABEL = listeSysteme('budget.famille');

/** Vrai si la ligne vient d'une échéance récurrente (occurrence attendue ou réglée). */
export const estRecurrente = (line) => Boolean(line.recurrenceId);

/** Vrai si une dépense est essentielle : poste indispensable, ou projet de la vie marqué essentiel. */
export function estEssentielle(line, essentials, state) {
  const nature = line.nature ?? natureOf(line, essentials);
  if (nature === 'indispensable') return true;
  if (nature === 'projet') return essentialOf(state, objectById(state?.budgets, line.budgetId));
  return false;
}

/** La case d'un élément du budget : toujours une, et une seule, parmi FAMILLES. */
export function familleOf(line, essentials, state) {
  const recurrente = estRecurrente(line);
  if (line.direction !== ETATS.sens.charge) return recurrente ? 'revenu.recurrent' : 'revenu.ponctuel';
  const essentielle = estEssentielle(line, essentials, state);
  return `depense.${recurrente ? 'recurrente' : 'ponctuelle'}.${essentielle ? 'essentielle' : 'non-essentielle'}`;
}
