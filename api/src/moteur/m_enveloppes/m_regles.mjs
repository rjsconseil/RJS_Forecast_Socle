// MOTEUR M8 — Primitives agnostiques d'enveloppes, d'allocation et traducteur `M_EXT_T_enveloppe`.
// 100 % pur moteur : aucun littéral produit ('cycle', 'patrimoine', 'awaiting-life', 'time-left', 'time-spent')
// dans la logique de base ; les modules métier adaptent leurs termes via `M_EXT_T_enveloppe`.
import { fail } from '../m_erreurs.mjs';

export const M_ENVELOPE_MODES = Object.freeze(['remaining', 'spent']);
export const M_REQUEST_STATUS_AWAITING_FUNDER = 'awaiting-funder';

const M_TARGET_TYPE_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

/** Enveloppe en régime : montant attribué et date d'attribution présents. */
export const m_enveloppeEnRegime = (envelope) => envelope?.amountCents != null && envelope?.allocationDate != null;

/** Valide un nom technique de `targetType` (extensible à tout domaine). */
export function m_validerTypeCibleEnveloppe(value, field = 'targetType') {
  if (typeof value !== 'string' || !M_TARGET_TYPE_RE.test(value.trim())) {
    fail('VALIDATION', `Le champ ${field} doit être un type de cible valide (lettres, chiffres, - ou _).`, { field });
  }
  return value.trim();
}

/**
 * Construit un adaptateur bidirectionnel `M_EXT_T_enveloppe` entre le vocabulaire générique M8
 * (`'awaiting-funder'`, `'remaining'`, `'spent'`) et le vocabulaire d'un produit / middleware N2
 * (ex. RJS Forecast : `'awaiting-life'`, `'time-left'`, `'time-spent'`).
 */
export function M_EXT_T_enveloppe({
  statutAttenteFinanceur = M_REQUEST_STATUS_AWAITING_FUNDER,
  modeRestant = 'remaining',
  modeConsomme = 'spent',
} = {}) {
  const versMoteurMode = (m) => (m === modeConsomme || m === 'spent' ? 'spent' : 'remaining');
  const versProduitMode = (m) => (m === 'spent' || m === modeConsomme ? modeConsomme : modeRestant);
  const versMoteurStatutDemande = (s) => (s === statutAttenteFinanceur ? M_REQUEST_STATUS_AWAITING_FUNDER : s);
  const versProduitStatutDemande = (s) => (s === M_REQUEST_STATUS_AWAITING_FUNDER ? statutAttenteFinanceur : s);
  return Object.freeze({
    versMoteurMode,
    versProduitMode,
    versMoteurStatutDemande,
    versProduitStatutDemande,
  });
}

/**
 * Collecte les adaptateurs de cibles déclarés par les modules via une extension (ex. `financementTargets`).
 */
export function m_collecterCiblesEnveloppes(socle, extensionName = 'financementTargets') {
  const out = new Map();
  for (const provide of socle.registry.extensions(extensionName)) {
    const entries = provide(socle) ?? {};
    for (const [targetType, raw] of Object.entries(entries)) {
      m_validerTypeCibleEnveloppe(targetType, 'targetType');
      if (out.has(targetType)) throw new Error(`${extensionName}.${targetType} : cible déclarée deux fois.`);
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

/** Résout la période contenant `ymd` via l'extension déclarée (ex. `financementPeriod`). */
export function m_periodeEnveloppe(socle, state, userId, ymd, extensionName = 'financementPeriod') {
  for (const ext of socle.registry.extensions(extensionName)) {
    const p = ext(state, userId, ymd, socle);
    if (p) return p;
  }
  return null;
}
