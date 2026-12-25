// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, et tout futur domaine financé).
import { listeSysteme } from '../../moteur/m_reglages/m_listes_systeme.mjs';
import { codesDe, ETATS, estDansGroupe, libellesDe, PREDICATS_ETATS, valeursDeGroupe } from '../../../../shared/produit/etats.mjs';
import { financementReglesEnveloppe } from './parametres.mjs';

export const ENVELOPE_STATUSES = codesDe('statutEnveloppe');
export const ENVELOPE_TARGET_TYPES = Object.freeze(['coreProject']);
/** Les sources qu'une enveloppe peut avoir à elle seule ; `multi` se déduit des montants de `sources`. */
export const FUNDING_SOURCES = valeursDeGroupe('M_envelopes', 'fundingSource', 'seule');
export const TASK_COST_MODES = codesDe('modeCoutTache');
export const PROJECT_KINDS = codesDe('natureProjet');
export const OVERRUN_STATUSES = codesDe('statutDepassement');
export const OVERRUN_REASONS = codesDe('raisonDepassement');
export const REQUEST_STATUSES = codesDe('statutDemande');
export const RETURN_CADENCES = codesDe('cadenceRetour');

export const ENVELOPE_STATUS_LABELS = libellesDe('statutEnveloppe');
export const OVERRUN_REASON_LABELS = libellesDe('raisonDepassement');
export const OVERRUN_STATUS_LABELS = libellesDe('statutDepassement');

/** Table vivante des libellés de statuts de demandes (Réglages › Listes système). */
export const REQUEST_STATUS_LABELS = listeSysteme('demandes.statut');

/** Extensions consommées par le middleware Financement (sens unique : Financement ignore ses consommateurs). */
export const FINANCEMENT_TARGET_EXTENSION = 'financementTargets';
export const FINANCEMENT_PERIOD_EXTENSION = 'financementPeriod';

/** Enveloppe en régime : montant attribué et date d'attribution présents (miroir exact de FUNC_FN_enveloppe_en_regime). */
export const inEnvelopeRegime = (envelope) => envelope?.amountCents != null && envelope?.allocationDate != null;

/** Une enveloppe qui réunit plusieurs sources : ce que chacune apporte est dans `envelope.sources`. */
export const isMultiSource = (envelope) => envelope?.fundingSource === ETATS.source.multi;

/** Source de financement normalisée d'une enveloppe : le cycle par défaut. */
export const envelopeSourceOf = (envelope) =>
  (isMultiSource(envelope) || envelope?.fundingSource === ETATS.source.patrimoine ? envelope.fundingSource : ETATS.source.cycle);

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

/** Mode de coût des sous-éléments (`'time-spent'` ou `'time-left'` par défaut). */
export const taskCostModeOf = (envelope) => envelopeRulesOf(envelope).taskCostMode;

export const isEnvelopeActive = (envelope) => PREDICATS_ETATS.estEnveloppeActive(envelope?.status) && !envelope?.abandonedAt;
export const isEnvelopeAbandoned = (envelope) => envelope?.status === ETATS.statutEnveloppe.abandoned || Boolean(envelope?.abandonedAt);
export const isEnvelopeReleased = (envelope) => envelope?.status === ETATS.statutEnveloppe.released;
/** Libérée ou abandonnée : elle n'accepte plus de changement, et peut être reprise. */
export const isEnvelopeStopped = (envelope) => estDansGroupe('M_envelopes', 'status', envelope?.status, 'arretee') || isEnvelopeAbandoned(envelope);
export const isEnvelopeClosed = (envelope) => PREDICATS_ETATS.estEnveloppeTerminee(envelope?.status);
export const isOpenRequest = (request) => PREDICATS_ETATS.estDemandeOuverte(request?.status);
export const isRequestPending = (request) => request?.status === ETATS.statutDemande.pending;
export const isRequestAwaitingLife = (request) => request?.status === ETATS.statutDemande.awaitingLife;
export const isOverrunPending = (overrun) => PREDICATS_ETATS.estDepassementEnAttente(overrun?.status);
export const isOverrunApproved = (overrun) => PREDICATS_ETATS.estDepassementAccorde(overrun?.status);
export const isOverrunBilled = (overrun) => PREDICATS_ETATS.estDepassementFacture(overrun?.status);
export const isOverrunEngaged = (overrun) => PREDICATS_ETATS.estDepassementEngage(overrun?.status);
export const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
export const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);

const plus = (a, b) => a + b;
/** Le montant d'une enveloppe à plusieurs sources : la somme de ce que chacune apporte, en centimes. */
export const totalDesSources = (sources) => Object.values(sources).reduce(plus, 0);
/** Les apports d'une enveloppe, une source complétée de cette somme. */
export const avecApport = (sources, source, cents) => ({ ...sources, [source]: plus(sources[source] ?? 0, cents) });

/** Les règles d'une enveloppe qui se répondent par oui ou non. */
export const REGLES_OUI_NON = new Set(['taskFundingRequired', 'essential', 'allowMultiplePendingOverruns', 'allowZeroAllocation', 'releaseOnInactive']);
