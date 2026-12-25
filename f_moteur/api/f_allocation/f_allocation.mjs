// MOTEUR DE FINANCEMENT F8 — Répartition : ce que chaque sous-élément et chaque source d'une enveloppe a reçu, dépensé et garde.
import { f_pick } from '../../shared/f_fields.mjs';

const F_ITEM_FIGURES = [
  'requesterType', 'requesterId', 'shareCents', 'engagedCents', 'paidCents', 'openCents', 'unbounded', 'paidBeforeCents', 'restMode', 'restCents',
  'spentCostCents', 'remainingCents', 'cashRemainingCents', 'over', 'unusedCents', 'requestCents', 'hasCharges', 'hasPaidBefore', 'notPlannedCents',
  'budgetGaugeCents', 'effectiveSpentCents', 'computedGaugeCents',
];

export function f_mount({ calculations }) {
  const itemsOf = (view, envelopeId) => calculations.reading(view, 'items').by('envelopeId', envelopeId);
  return {
    /** Une ligne par sous-élément déclaré, dépensé ou demandeur. */
    itemsOf,
    itemOf: (view, envelopeId, itemId) => calculations.reading(view, 'items').get(`${envelopeId}|${itemId}`),
    /** Les chiffres de chaque sous-élément, par identifiant. */
    byRequester: (view, envelopeId) => Object.fromEntries(itemsOf(view, envelopeId).map((item) => [item.requesterId, f_pick(item, F_ITEM_FIGURES)])),
    /** Une ligne par source : ce qu'elle apporte, ce qui y est pris, ce qu'il en reste. */
    sourcesOf: (view, envelopeId) => calculations.reading(view, 'sources').by('envelopeId', envelopeId),
  };
}
