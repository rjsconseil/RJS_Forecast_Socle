// Registre extensible des cibles financées et des périodes de facturation : délègue à l'organe M8 (`m_enveloppes/m_regles.mjs`).
import { FINANCEMENT_PERIOD_EXTENSION, FINANCEMENT_TARGET_EXTENSION } from './api.mjs';
import {
  M_EXT_T_enveloppe,
  m_collecterCiblesEnveloppes,
  m_periodeEnveloppe,
  m_validerTypeCibleEnveloppe as validateTargetType,
} from '../../moteur/m_enveloppes/m_regles.mjs';

export { validateTargetType };

/** Adaptateur N2 RJS Forecast ↔ moteur M8 (`awaiting-life` ↔ `awaiting-funder`, `time-left`/`time-spent` ↔ `remaining`/`spent`). */
export const M_EXT_T_enveloppeProjet = M_EXT_T_enveloppe({
  statutAttenteFinanceur: 'awaiting-life',
  modeRestant: 'time-left',
  modeConsomme: 'time-spent',
});

export const registeredTargets = (socle) => m_collecterCiblesEnveloppes(socle, FINANCEMENT_TARGET_EXTENSION);
export const targetAdapterOf = (socle, targetType) => registeredTargets(socle).get(targetType) ?? null;
export const periodOf = (socle, state, userId, ymd) => m_periodeEnveloppe(socle, state, userId, ymd, FINANCEMENT_PERIOD_EXTENSION);
