// Langage de formule côté serveur : réexporte le moteur partagé `shared/calc/formula.mjs` (REV-08)
// en traduisant les erreurs de syntaxe en `DomainError('FORMULA_INVALID')`.
import { fail } from '../errors.mjs';
import {
  FORMULA_FUNCTIONS,
  FormulaSyntaxError,
  evaluate,
  parseFormula as parseSharedFormula,
  referencesOf,
  substitute,
} from '../../../../shared/calc/formula.mjs';

export { FORMULA_FUNCTIONS, evaluate, referencesOf, substitute };

export function parseFormula(src) {
  try {
    return parseSharedFormula(src);
  } catch (err) {
    if (err instanceof FormulaSyntaxError) fail('FORMULA_INVALID', err.message);
    throw err;
  }
}
