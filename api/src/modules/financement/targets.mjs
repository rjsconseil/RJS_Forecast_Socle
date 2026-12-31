// Registre extensible des cibles financées et des périodes de facturation : délègue à l'organe M8 (`m_envelopes/m_rules.mjs`).
import { FINANCEMENT_PERIOD_EXTENSION, FINANCEMENT_TARGET_EXTENSION } from './api.mjs';
import {
  M_EXT_T_envelope,
  m_collectEnvelopeTargets,
  m_envelopePeriod,
  m_validateEnvelopeTargetType as validateTargetType,
} from '../../../../m_moteur/api/m_envelopes/m_rules.mjs';

export { validateTargetType };

/** Adaptateur N2 RJS Forecast ↔ moteur M8 (`awaiting-life` ↔ `awaiting-funder`, `time-left`/`time-spent` ↔ `remaining`/`spent`). */
export const M_EXT_T_projectEnvelope = M_EXT_T_envelope({
  statutAttenteFinanceur: 'awaiting-life',
  modeRestant: 'time-left',
  modeConsomme: 'time-spent',
});

export const registeredTargets = (socle) => m_collectEnvelopeTargets(socle, FINANCEMENT_TARGET_EXTENSION);
export const targetAdapterOf = (socle, targetType) => registeredTargets(socle).get(targetType) ?? null;
export const periodOf = (socle, state, userId, ymd) => m_envelopePeriod(socle, state, userId, ymd, FINANCEMENT_PERIOD_EXTENSION);
