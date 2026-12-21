// Registre extensible des types d'objets financés et des périodes de facturation.
// Sens unique (P1) : Financement n'a aucune connaissance statique des domaines consommateurs (Projets de la vie,
// Projet de vie, ou futurs domaines). Chaque consommateur peut brancher un adaptateur via l'extension
// `financementTargets` et une résolution de période via `financementPeriod`.
import { fail } from '../../moteur/m_erreurs.mjs';
import { FINANCEMENT_PERIOD_EXTENSION, FINANCEMENT_TARGET_EXTENSION } from './api.mjs';

const TARGET_TYPE_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

/** Valide un nom de `targetType` (identifiant technique court, extensible à tout objet éligible). */
export function validateTargetType(value, field = 'targetType') {
  if (typeof value !== 'string' || !TARGET_TYPE_RE.test(value.trim())) {
    fail('VALIDATION', `Le champ ${field} doit être un type de cible valide (lettres, chiffres, - ou _).`, { field });
  }
  return value.trim();
}

/**
 * Adaptateurs de cibles déclarés par les modules via l'extension `financementTargets`.
 * Format retourné par une extension : `{ [targetType]: { label, resolveTarget?, syncEnvelope?,
 * onRequestApproved?, onReturnTriggered?, onEnvelopeAbandoned?, onEnvelopeClosed? } }`.
 */
export function registeredTargets(socle) {
  const out = new Map();
  for (const provide of socle.registry.extensions(FINANCEMENT_TARGET_EXTENSION)) {
    const entries = provide(socle) ?? {};
    for (const [targetType, raw] of Object.entries(entries)) {
      validateTargetType(targetType, 'targetType');
      if (out.has(targetType)) throw new Error(`${FINANCEMENT_TARGET_EXTENSION}.${targetType} : cible déclarée deux fois.`);
      out.set(targetType, Object.freeze({
        targetType,
        label: typeof raw?.label === 'string' && raw.label.trim() ? raw.label.trim() : targetType,
        resolveTarget: typeof raw?.resolveTarget === 'function' ? raw.resolveTarget : null,
        syncEnvelope: typeof raw?.syncEnvelope === 'function' ? raw.syncEnvelope : null,
        onRequestApproved: typeof raw?.onRequestApproved === 'function' ? raw.onRequestApproved : null,
        onReturnTriggered: typeof raw?.onReturnTriggered === 'function' ? raw.onReturnTriggered : null,
        onEnvelopeAbandoned: typeof raw?.onEnvelopeAbandoned === 'function' ? raw.onEnvelopeAbandoned : null,
        onEnvelopeClosed: typeof raw?.onEnvelopeClosed === 'function' ? raw.onEnvelopeClosed : null,
      }));
    }
  }
  return out;
}

/** Adaptateur enregistré pour un `targetType`, ou `null` pour une cible purement générique. */
export function targetAdapterOf(socle, targetType) {
  return registeredTargets(socle).get(targetType) ?? null;
}

/** Période de facturation qui contient `ymd`, fournie par l'extension `financementPeriod` (ou `null`). */
export function periodOf(socle, state, userId, ymd) {
  for (const ext of socle.registry.extensions(FINANCEMENT_PERIOD_EXTENSION)) {
    const p = ext(state, userId, ymd, socle);
    if (p) return p;
  }
  return null;
}
