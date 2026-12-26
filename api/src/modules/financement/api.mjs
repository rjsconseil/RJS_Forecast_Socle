// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, et tout futur domaine financé).
import { codesDe, ETATS, PREDICATS_ETATS, valeursDeGroupe } from '../../../../shared/produit/etats.mjs';
import { financementReglesEnveloppe } from './parametres.mjs';

export const ENVELOPE_STATUSES = codesDe('statutEnveloppe');
/** Les sources qu'une enveloppe peut avoir à elle seule ; `multi` se déduit des montants de `sources`. */
export const FUNDING_SOURCES = valeursDeGroupe('M_envelopes', 'fundingSource', 'seule');
export const TASK_COST_MODES = codesDe('modeCoutTache');
export const PROJECT_KINDS = codesDe('natureProjet');
export const OVERRUN_STATUSES = codesDe('statutDepassement');
export const OVERRUN_REASONS = codesDe('raisonDepassement');
export const REQUEST_STATUSES = codesDe('statutDemande');
export const RETURN_CADENCES = codesDe('cadenceRetour');

/** Extensions consommées par le middleware Financement (sens unique : Financement ignore ses consommateurs). */
export const FINANCEMENT_TARGET_EXTENSION = 'financementTargets';
export const FINANCEMENT_PERIOD_EXTENSION = 'financementPeriod';

/** Source de financement normalisée d'une enveloppe : le cycle par défaut. */
export const envelopeSourceOf = (envelope) =>
  (envelope?.fundingSource === ETATS.source.multi || envelope?.fundingSource === ETATS.source.patrimoine
    ? envelope.fundingSource
    : ETATS.source.cycle);

/** Les comportements d'une enveloppe et leur valeur quand elle n'en a pas reçu : les règles d'enveloppe (`FN_envelope_rules`). */
export const ENVELOPE_BEHAVIOURS = Object.freeze(Object.fromEntries(financementReglesEnveloppe.map((p) => [p.key.slice('financement.'.length), p.default])));

/** Règles d'une enveloppe (table détail N2 `FN_envelope_rules`, champ `envelope.rules`) : ses sous-éléments et ses comportements. */
export function envelopeRulesOf(envelope) {
  const src = envelope?.rules ?? envelope ?? {};
  return {
    taskFundingRequired: Boolean(src.taskFundingRequired),
    taskCostMode: TASK_COST_MODES.includes(src.taskCostMode) ? src.taskCostMode : ETATS.modeCoutTache.timeLeft,
    hourlyRateCents: src.hourlyRateCents ?? null,
    essential: src.essential === true,
    projectKind: PROJECT_KINDS.includes(src.projectKind) ? src.projectKind : ETATS.natureProjet.consumption,
    ...Object.fromEntries(Object.entries(ENVELOPE_BEHAVIOURS).map(([nom, defaut]) => [nom, src[nom] ?? defaut])),
  };
}

export const isEnvelopeAbandoned = (envelope) => envelope?.status === ETATS.statutEnveloppe.abandoned || Boolean(envelope?.abandonedAt);
export const isOpenRequest = (request) => PREDICATS_ETATS.estDemandeOuverte(request?.status);
export const isRequestPending = (request) => request?.status === ETATS.statutDemande.pending;
export const isRequestAwaitingLife = (request) => request?.status === ETATS.statutDemande.awaitingLife;
export const isOverrunPending = (overrun) => PREDICATS_ETATS.estDepassementEnAttente(overrun?.status);
export const isOverrunApproved = (overrun) => PREDICATS_ETATS.estDepassementAccorde(overrun?.status);
export const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
export const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);
