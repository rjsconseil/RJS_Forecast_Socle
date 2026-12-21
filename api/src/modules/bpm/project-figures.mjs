// Chiffres des projets, contrôles de cycle et synthèse du financement du budget de vie.
import { ETATS, PREDICATS_ETATS } from '../../../../shared/moteur/m_etats.mjs';
import { openingStockCentsOf } from '../patrimoine/api.mjs';
import { evaluerDiagnostic } from './diagnostic.mjs';
import { projectChecks,
  periodPaidCents,
  fmt,
  fundingFigures,
  inRegime,
  OVERRUN_STATUS,
  overrunsOf,
  periodContaining,
  today,
  countsInCycle,
  drawsOnPatrimoine } from '../budget/api.mjs';
import { objectById, objectsWith } from '../../moteur/m_stockage/m_index_memoire.mjs';
import { cents } from './format.mjs';

export const accorde = PREDICATS_ETATS.estDepassementAccorde;
export const enAttente = PREDICATS_ETATS.estDepassementEnAttente;
export const facturable = (x, jour) => accorde(x.status) && (!x.billingDate || x.billingDate <= jour);
const niveauxControle = Object.freeze({ watch: 'warning', alert: 'warning', unknown: 'info', ok: 'ok' });

export const compositionOf = (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId)[0] ?? null;
export const cycleOf = (state, compositionId) => objectsWith(state.cycleLinks, 'bpmCompositionId', compositionId)[0] ?? null;

/** Chiffres d'un projet standard : ceux du financement (middleware Budget), plus le réglé de la période du cycle. */
export function projectBudget(state, b, now = today()) {
  const fig = fundingFigures(state, b);
  const comp = compositionOf(state, b.userId);
  const cycle = comp ? cycleOf(state, comp.id) : null;
  const period = PREDICATS_ETATS.estCycleActif(cycle?.state) ? periodContaining(now, cycle.anchorDay) : null;
  return Object.assign(fig, { periodPaidCents: periodPaidCents(state, b, period) });
}

/** Période du cycle de l'application qui contient une date : fournie aux middlewares Budget et Financement pour dater la facturation. */
export const projectExtensions = {
  fundingPeriod(state, userId, ymd) {
    const comp = compositionOf(state, userId);
    const cycle = comp ? cycleOf(state, comp.id) : null;
    return PREDICATS_ETATS.estCycleActif(cycle?.state) ? periodContaining(ymd, cycle.anchorDay) : null;
  },
  financementPeriod(state, userId, ymd) {
    const comp = compositionOf(state, userId);
    const cycle = comp ? cycleOf(state, comp.id) : null;
    return PREDICATS_ETATS.estCycleActif(cycle?.state) ? periodContaining(ymd, cycle.anchorDay) : null;
  },
};

/** Métriques du cycle en cours lues pour la variante non standard (budget de vie). */
export const LIFE_BUDGET_KEYS = [
  'bpm.revenusPrevus', 'bpm.chargesPrevues', 'bpm.resultatPrevu', 'bpm.charges', 'bpm.chargesProjets',
  'bpm.resteAPayer', 'bpm.soldeAttendu', 'bpm.patrimoineConstitue', 'bpm.patrimoineDisponible',
  'bpm.engageBudgetVie', 'bpm.resteBudgetVie', 'bpm.nonEngageBudgetVie', 'bpm.chargesHorsParts',
];

/**
 * Variante non standard de `projectBudget` : le budget de vie, unique par user, rattaché au projet de vie unique et
 * au patrimoine, lu avec la même interface qu'un projet standard, sur le cycle en cours [P] :
 * - budget attribué / plafond = entrées prévues du cycle (ses ressources ; il ne reçoit pas d'enveloppe) ;
 * - ventilation (`shares`, `sharesCents`) = enveloppes attribuées à ses projets fils, comme un projet ventile sur ses tâches ;
 * - disponible = budget initial du cycle (entrées prévues − charges prévues) ;
 * - engagé = charges prévues du budget de vie + charges validées des projets ; réglé = Dépensé du cycle ;
 * - dépassements = ceux de ses projets fils, qu'il décide et qui lui sont facturés en fin de cycle ;
 * - `life` = accès au projet de vie, au patrimoine, au cycle et à tous ses budgets fils (avec leurs propres chiffres).
 * @param {{figures: Record<string,{value:number|null}>, period: object|null, children: object[], overruns: object[],
 *   synthese?: {lifeSharesCents: number, lifeApprovedOverrunCents: number, lifeBilledOverrunCents: number,
 *     lifePendingRequestsCents: number}|null, funding?: object|null, now?: string}} options
 */
export function lifeProjectBudget(state, comp, { figures, period, children, overruns, synthese = null, funding = null, now = today() }) {
  const lifeB = objectById(state.budgets, comp.budgetId);
  const c = (k) => cents(figures[k]?.value);
  const regime = !!period;
  const planned = c('bpm.revenusPrevus');
  const projectsPaid = c('bpm.chargesProjets') ?? 0;
  const paid = c('bpm.charges') ?? 0;
  const expected = c('bpm.soldeAttendu');
  const approved = overruns.filter((x) => accorde(x.status));
  const pending = overruns.find((x) => enAttente(x.status)) ?? null;
  const funded = children.filter((f) => f.regime);
  const shares = Object.fromEntries(funded.map((f) => [f.budgetId, f.allocationCents]));
  // Sommes des projets fils (parts, dépassements, demandes) : calculées par la base (15-projets-finances.sql) ;
  // engagé, reste, non engagé et charges hors parts : chiffres du cycle en cours (Réglages › Calculs de base).
  const sharesCents = synthese?.lifeSharesCents ?? 0;
  const engaged = regime ? c('bpm.engageBudgetVie') : 0;
  const billing = approved.map((x) => x.billingDate).filter(Boolean).sort();
  const pat = objectById(state.patrimoines, comp.patrimoineId);
  return {
    budgetId: lifeB.id,
    envelopeId: null,
    kind: 'life',
    // Le budget de vie est le cycle lui-même : ses ressources et ses dépenses sont celles des cycles.
    fundingSource: ETATS.source.cycle,
    fundingSourceLocked: true,
    nonStandard: true,
    name: 'Budget du projet de vie',
    coreProjectId: comp.coreProjectId,
    parentBudgetId: null,
    revision: lifeB.revision,
    regime,
    taskFundingRequired: false,
    // Le budget de vie n'est pas un projet de la vie : ses charges sont essentielles selon leur poste.
    essential: false,
    allocationCents: regime ? planned : null,
    allocationDate: period?.start ?? null,
    initialAllocationCents: regime ? planned : null,
    approvedOverrunCents: synthese?.lifeApprovedOverrunCents ?? 0,
    billedOverrunCents: synthese?.lifeBilledOverrunCents ?? 0,
    pendingOverrun: pending,
    ceilingCents: regime ? planned : null,
    sharesCents,
    availableCents: regime ? c('bpm.resultatPrevu') : null,
    engagedCents: engaged,
    paidCents: paid,
    remainingCents: regime ? c('bpm.resteBudgetVie') : null,
    toPayCents: c('bpm.resteAPayer') ?? 0,
    uncommittedCents: regime ? c('bpm.nonEngageBudgetVie') : null,
    periodPaidCents: regime ? paid : null,
    pendingRequestsCents: synthese?.lifePendingRequestsCents ?? 0,
    paidBeforeAllocationCents: 0,
    unsharedChargesCents: c('bpm.chargesHorsParts'),
    state: !regime ? 'unallocated' : expected !== null && expected < 0 ? 'deficit' : planned !== null && engaged > planned ? 'at-risk' : 'ok',
    deficit: expected !== null && expected < 0,
    nextBillingDate: billing.find((d) => d > now) ?? billing[0] ?? null,
    byTask: {},
    beforeByTask: {},
    shares,
    returns: {},
    // Le projet de vie ne s'abandonne pas : il porte le cycle et le patrimoine.
    abandoned: null,
    // Ses tâches suivent le calcul par défaut du budget restant (selon le temps restant) : pas de taux horaire.
    taskCost: { mode: ETATS.modeCoutTache.timeLeft, hourlyRateCents: null },
    life: {
      unique: true,
      compositionId: comp.id,
      lifeProjectId: comp.coreProjectId,
      patrimoineId: comp.patrimoineId,
      patrimoine: { stockCents: c('bpm.patrimoineDisponible'), objectiveCents: pat?.objectiveCents ?? null, openingStockCents: openingStockCentsOf(pat) },
      period: period ? { key: period.key, label: period.label, start: period.start, end: period.end } : null,
      expectedCents: expected,
      projectsPaidCents: regime ? projectsPaid : null,
      childCount: children.length,
      fundedCount: funded.length,
      children,
      funding,
    },
  };
}

/**
 * Contrôles de fin de cycle d'un projet en régime : le budget attribué correspond-il à la somme des parts, et les
 * charges des tâches sont-elles planifiées avec des montants et des récurrences à jour ? Lecture seule.
 */
export function cycleChecks(state, b, fig = projectBudget(state, b)) {
  return projectChecks(state, b, fig, projectExtensions.fundingPeriod(state, b.userId, today()));
}

/**
 * Contrôles de fin de cycle de la variante non standard (budget de vie) : mêmes codes de lecture que `cycleChecks`,
 * appliqués à ses projets fils (financement, dépassements à décider ou à facturer) et à son cycle.
 */
export function lifeChecks(state, fig, { toCloseCount = 0, billableCents = 0, now = today() } = {}) {
  const out = [];
  const life = fig.life;
  // Une règle gagnante par point de contrôle. Code, priorité, niveau et texte ont la même source
  // pour le bilan, le diagnostic de financement et l'inventaire des textes de l'interface.
  function controler(...propositions) {
    const d = evaluerDiagnostic('controles.budget-de-vie', propositions);
    if (d) out.push({ code: d.code, level: niveauxControle[d.ton], taskId: null, message: d.texte });
  }
  controler(
    { cle: 'controles.budget-de-vie.cycleAConfigurer', si: !fig.regime },
    { cle: 'controles.budget-de-vie.cycleACloturer', si: toCloseCount, parametres: () => ({
      periodes: toCloseCount + (toCloseCount > 1 ? ' périodes terminées' : ' période terminée'),
    }) },
    { cle: 'controles.budget-de-vie.cycleEnCours', si: true, parametres: () => ({ cycle: life.period.label }) },
  );
  if (!fig.regime) return out;
  controler(
    { cle: 'controles.budget-de-vie.soldeNegatif', si: fig.deficit, parametres: () => ({ solde: fmt(life.expectedCents) }) },
    { cle: 'controles.budget-de-vie.soldeAttendu', si: true, parametres: () => ({ solde: fmt(life.expectedCents ?? 0) }) },
  );
  const unfunded = life.children.filter((c) => !c.regime);
  controler(
    { cle: 'controles.budget-de-vie.enveloppesSans', si: unfunded.length, parametres: () => ({
      projets: unfunded.length > 1 ? unfunded.length + ' projets rattachés' : '1 projet rattaché',
      noms: unfunded.map((c) => '« ' + c.name + ' »').join(', '),
    }) },
    { cle: 'controles.budget-de-vie.enveloppesAttribuees', si: true, parametres: () => ({
      projets: life.fundedCount + (life.fundedCount > 1 ? ' projets' : ' projet'), montant: fmt(fig.sharesCents),
    }) },
  );
  controler({ cle: 'controles.budget-de-vie.depassementADecider', si: fig.pendingOverrun, parametres: () => ({
    montant: fmt(fig.pendingOverrun.amountCents), projet: objectById(state.budgets, fig.pendingOverrun.budgetId)?.name ?? '',
  }) });
  controler({ cle: 'controles.budget-de-vie.depassementAFacturer',
    si: () => life.children.some((c) => overrunsOf(state, c.budgetId).some((x) => facturable(x, now))),
    parametres: () => ({ montant: fmt(billableCents) }),
  });
  for (const c of life.children) {
    controler({ cle: 'controles.budget-de-vie.enveloppeDepassee', si: c.regime && c.paidCents > c.ceilingCents,
      parametres: () => ({ projet: c.name, regle: fmt(c.paidCents), enveloppe: fmt(c.ceilingCents) }),
    });
  }
  controler({ cle: 'controles.budget-de-vie.demandesAttente', si: fig.pendingRequestsCents,
    parametres: () => ({ montant: fmt(fig.pendingRequestsCents) }),
  });
  return out;
}

/**
 * Financement des projets fils par le budget de vie, cycle par cycle [P] : enveloppe attribuée (et sa période),
 * dépassements par période de décision, charges validées remontées au budget de vie par période.
 */
/** @param {{lecture: Function, vie?: string|null}} options Lecture nommée des imputations et dépassements préparés en base. */
export function lifeFunding(state, children, cs, { lecture, vie = null }) {
  if (!cs) return { periods: [], rows: [], totals: { byPeriod: {}, paidCents: 0, allocatedCents: 0, approvedOverrunCents: 0, billedOverrunCents: 0, overrunCents: 0 } };
  // Périodes du financement : les 12 dernières du cycle jusqu'à la courante, choisies par la base (lignes de total
  // de `vieFinancement`), relues avec le jour d'ancrage du cycle.
  const parPeriode = lecture(state, 'vieFinancement');
  const periods = [...parPeriode.toutes().values()]
    .filter((r) => r.budgetId === null)
    .map((r) => cs.find(r.periodKey))
    .filter(Boolean)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((p) => ({ key: p.key, label: p.label, start: p.start, end: p.end, status: p.status }));
  const keyOf = (ymd) => (ymd ? periods.find((p) => ymd >= p.start && ymd <= p.end)?.key ?? null : null);
  // Dépenses validées de chaque projet imputées au cycle, par période, et totaux : calculés par la base
  // (15-projets-finances.sql, lectures `vieFinancement` et `vieSynthese`).
  const synthese = lecture(state, 'vieSynthese').get(vie) ?? null;
  const rows = children.map((c) => {
    const byPeriod = Object.fromEntries(periods.map((p) => [p.key, parPeriode.get(`${c.budgetId}|${p.key}`)?.cents ?? 0]));
    const overruns = overrunsOf(state, c.budgetId)
      .filter((x) => x.status !== ETATS.statutDepassement.refused)
      .map((x) => ({ id: x.id, status: x.status, statusLabel: OVERRUN_STATUS[x.status], amountCents: x.amountCents, periodKey: x.periodKey ?? keyOf(x.decidedAt ?? x.requestedAt), billingDate: x.billingDate }));
    return {
      budgetId: c.budgetId,
      coreProjectId: c.coreProjectId,
      name: c.name,
      regime: c.regime,
      state: c.state,
      allocationCents: c.allocationCents,
      initialAllocationCents: c.initialAllocationCents,
      allocationDate: c.allocationDate,
      allocationPeriodKey: keyOf(c.allocationDate),
      approvedOverrunCents: c.approvedOverrunCents,
      billedOverrunCents: c.billedOverrunCents,
      pendingOverrunCents: lecture(state, 'overruns').get(c.budgetId)?.pendingOverrunCents ?? 0,
      paidCents: c.regime ? c.paidCents : 0,
      remainingCents: c.remainingCents,
      byPeriod,
      overruns,
    };
  });
  const byPeriod = Object.fromEntries(periods.map((p) => [p.key, parPeriode.get(`total|${p.key}`)?.cents ?? 0]));
  return {
    periods,
    rows,
    totals: {
      byPeriod,
      paidCents: synthese?.paidCents ?? 0,
      allocatedCents: synthese?.allocatedCents ?? 0,
      approvedOverrunCents: synthese?.approvedOverrunCents ?? 0,
      billedOverrunCents: synthese?.billedOverrunCents ?? 0,
      overrunCents: synthese?.overrunCents ?? 0,
    },
  };
}

/** Projets standards du budget de vie auxquels un montant est attribué (régime des charges de projet). */
/** Projets financés par le cycle : leurs dépenses validées comptent dans le cycle où elles sont réglées. */
export const cycleStandardsOf = (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', lifeBudgetId).filter((b) => countsInCycle(b, state));
/** Projets financés par le patrimoine : leurs dépenses validées sont prélevées sur le patrimoine, hors cycle. */
export const patrimoineStandardsOf = (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', lifeBudgetId).filter((b) => drawsOnPatrimoine(b, state));
export const fundedStandardsOf = (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', lifeBudgetId).filter((b) => inRegime(b, state));

/** Compatibilité de lecture : les réservations n'apparaissent plus parmi les flux. */
export function specialProjectLines() { return []; }
