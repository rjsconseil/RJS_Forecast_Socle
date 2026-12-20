// Projets de la vie dans l'application BPM (niveau 3) : lectures de présentation (fiches, synthèses, contrôles de fin
// de cycle), composition des créations et enchaînement des commandes. Les règles et commandes du financement
// (enveloppe, parts des tâches, retours, demandes, dépassements, facturation) sont celles du middleware Budget
// (`../budget/funding.mjs`) ; BPM lui fournit la période du cycle (extension `fundingPeriod`).
//
// Les projets et les tâches restent ceux du noyau, seule source : leur création passe par le noyau. BPM les lit,
// les rattache et change leur état par les commandes du noyau ; il ne duplique aucune donnée de financement. Les créations depuis BPM composent les builders du
// noyau et du middleware Budget en une seule écriture Object Management.
//
// L'attribution des enveloppes et des parts réserve des moyens sans opération financière.
// Seuls les flux des tâches validés sont imputés au cycle ou au patrimoine, selon chaque opération.
import { predicatDeGroupe } from '../../../../shared/etats.mjs';
import { evaluerDiagnostic } from './diagnostic.mjs';
import { projectChecks, periodPaidCents } from '../budget/api.mjs';
import { objectsWith, tous } from '../../socle/indexes.mjs';
import { fail } from '../../socle/errors.mjs';
import { money, text } from '../../socle/validation.mjs';
import { CADENCE_LABEL } from '../budget/api.mjs';
import {
  abandonPlan, abandonPreview, allocationDateOf, fmt, fundingFigures, inRegime, isAbandoned, isValidatedMove, openRequest, OVERRUN_STATUS, overrunsOf, overrunView, requestsOf, requestView, standardOfProject, taskFunding,
} from '../budget/api.mjs';
import { addDays, periodContaining, today } from '../budget/api.mjs';

export { inRegime, isValidatedCharge, isValidatedRefund, isValidatedMove, projectMoveCents, OVERRUN_REASONS, OVERRUN_STATUS, countsInCycle, drawsOnPatrimoine, fundingSourceOf } from '../budget/api.mjs';
import { countsInCycle, drawsOnPatrimoine } from '../budget/api.mjs';
import { cents } from './format.mjs';

const accorde = predicatDeGroupe('FN_envelope_overruns', 'status', 'accorde');
const enAttente = predicatDeGroupe('FN_envelope_overruns', 'status', 'en_attente');
const facturable = (x, jour) => accorde(x.status) && (!x.billingDate || x.billingDate <= jour);
const niveauxControle = Object.freeze({ watch: 'warning', alert: 'warning', unknown: 'info', ok: 'ok' });

const compositionOf = (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId)[0] ?? null;
const cycleOf = (state, compositionId) => objectsWith(state.cycleLinks, 'bpmCompositionId', compositionId)[0] ?? null;

/** Chiffres d'un projet standard : ceux du financement (middleware Budget), plus le réglé de la période du cycle. */
export function projectBudget(state, b, now = today()) {
  const fig = fundingFigures(state, b, now);
  const comp = compositionOf(state, b.userId);
  const cycle = comp ? cycleOf(state, comp.id) : null;
  const period = cycle?.state === 'active' ? periodContaining(now, cycle.anchorDay) : null;
  fig.periodPaidCents = periodPaidCents(state, b, period);
  return fig;
}

/** Période du cycle de l'application qui contient une date : fournie aux middlewares Budget et Financement pour dater la facturation. */
export const projectExtensions = {
  fundingPeriod(state, userId, ymd) {
    const comp = compositionOf(state, userId);
    const cycle = comp ? cycleOf(state, comp.id) : null;
    return cycle?.state === 'active' ? periodContaining(ymd, cycle.anchorDay) : null;
  },
  financementPeriod(state, userId, ymd) {
    const comp = compositionOf(state, userId);
    const cycle = comp ? cycleOf(state, comp.id) : null;
    return cycle?.state === 'active' ? periodContaining(ymd, cycle.anchorDay) : null;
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
 */
export function lifeProjectBudget(state, comp, { figures, period, children, overruns, synthese = null, funding = null, now = today() }) {
  const lifeB = state.budgets[comp.budgetId];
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
  const pat = state.patrimoines[comp.patrimoineId];
  return {
    budgetId: lifeB.id,
    envelopeId: null,
    kind: 'life',
    // Le budget de vie est le cycle lui-même : ses ressources et ses dépenses sont celles des cycles.
    fundingSource: 'cycle',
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
    taskCost: { mode: 'time-left', hourlyRateCents: null },
    life: {
      unique: true,
      compositionId: comp.id,
      lifeProjectId: comp.coreProjectId,
      patrimoineId: comp.patrimoineId,
      patrimoine: { stockCents: c('bpm.patrimoineDisponible'), objectiveCents: pat?.objectiveCents ?? null, openingStockCents: pat?.openingStockCents ?? null },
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
    montant: fmt(fig.pendingOverrun.amountCents), projet: state.budgets[fig.pendingOverrun.budgetId]?.name ?? '',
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
/** `lecture` : la lecture nommée du socle (socle.lecture), pour les imputations et les dépassements préparés en base. */
export function lifeFunding(state, children, cs, { lecture, vie = null } = {}) {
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
      .filter((x) => x.status !== 'refused')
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

/** Variables des chiffres du budget de vie apportées par les projets. */
/**
 * Service des projets de l'application BPM.
 * @param socle socle complet
 * @param h     helpers du module BPM : requireComposition, cycleState
 */
export function createProjects(socle, h) {
  const { om } = socle;
  const core = () => socle.modules.core;
  const budgetModule = () => socle.modules.budget;
  const funding = () => socle.modules.budget.funding;

  /** Budget standard du user, enfant de son budget de vie. */
  function standardOf(state, userId, budgetId) {
    const b = om.owned(state, 'budget', budgetId, userId);
    const comp = compositionOf(state, userId);
    if (b.role === 'life' && b.id === comp?.budgetId) fail('FORBIDDEN_BY_RULE', 'Le budget de vie est non standard : ses ressources sont les entrées du cycle et il finance ses projets fils ; il ne reçoit ni enveloppe, ni part de tâche, ni dépassement.', { field: 'budgetId', budgetId, kind: 'life' });
    if (b.role !== 'standard' || b.parentBudgetId !== comp?.budgetId) fail('INCOMPATIBLE_REFERENCE', 'Ce Budget n’est pas un projet standard de votre budget de vie.', { field: 'budgetId', budgetId });
    return b;
  }


  // ---------- lectures ----------

  function contextOf(state, userId, comp) {
    const user = state.users[userId];
    const cs = h.cycleState(state, cycleOf(state, comp.id));
    return {
      user: { id: user.id, label: user.label, userType: user.userType },
      lifeBudget: { budgetId: comp.budgetId, name: 'Budget du projet de vie', coreProjectId: comp.coreProjectId },
      period: cs ? { key: cs.current.key, label: cs.current.label, start: cs.current.start, end: cs.current.end } : null,
      cycleState: cs ? 'active' : 'to_configure',
      calculationDate: today(),
      revision: state.revision,
      unit: 'centimes (EUR)',
    };
  }

  /** Projets du budget de vie : le projet de vie (racine) et ses projets standards, seulement ceux du user. */
  function budgetedProjects(state, comp) {
    const standards = om
      .list(state, 'budget', (b) => b.role === 'standard' && b.parentBudgetId === comp.budgetId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return { standards, projectIds: new Set([comp.coreProjectId, ...standards.map((b) => b.coreProjectId)]) };
  }

  function lifeSummary(state, comp, standards, now) {
    const figs = standards.map((b) => projectBudget(state, b, now));
    const overruns = standards.flatMap((b) => overrunsOf(state, b.id));
    const billable = overruns.filter((x) => facturable(x, now));
    // Sommes des projets de la vie : calculées par la base (15-projets-finances.sql, lecture `vieSynthese`).
    const t = socle.lecture(state, 'vieSynthese').get(comp.budgetId) ?? null;
    return {
      budgetId: comp.budgetId,
      projectCount: standards.length,
      fundedCount: figs.filter((f) => f.regime).length,
      allocatedCents: t?.allocatedCents ?? 0,
      paidCents: t?.paidCents ?? 0,
      approvedOverrunCents: t?.approvedOverrunCents ?? 0,
      sharesCents: t?.sharesCents ?? 0,
      availableCents: t?.availableCents ?? 0,
      remainingCents: t?.remainingCents ?? 0,
      periodPaidCents: t ? t.periodPaidCents : null,
      taskRequests: standards.flatMap((b) => requestsOf(state, b.id).filter(openRequest).map((x) => requestView(state, x))),
      deficitCount: figs.filter((f) => f.deficit).length,
      pendingRequests: overruns.filter((x) => enAttente(x.status)).map((x) => overrunView(state, x)),
      billable: billable.map((x) => overrunView(state, x)),
      billableCents: t?.billableCents ?? 0,
      nextBillingDate: overruns.filter((x) => accorde(x.status) && x.billingDate > now).map((x) => x.billingDate).sort()[0] ?? null,
    };
  }

  /** Chiffres du budget de vie dans l'interface d'un projet (variante non standard), sur le cycle en cours. */
  function lifeFigures(state, comp, standards, now) {
    const cs = h.cycleState(state, cycleOf(state, comp.id));
    const { figures } = h.figuresFor(state, comp.userId, LIFE_BUDGET_KEYS, {});
    const children = standards.map((b) => projectBudget(state, b, now));
    const overruns = standards.flatMap((b) => overrunsOf(state, b.id));
    const synthese = socle.lecture(state, 'vieSynthese').get(comp.budgetId) ?? null;
    const fig = lifeProjectBudget(state, comp, { figures, period: cs?.current ?? null, children, overruns, synthese, funding: lifeFunding(state, children, cs, { lecture: socle.lecture, vie: comp.budgetId }), now });
    return { fig, cs, synthese };
  }

  const projectCard = (state, projectId, role, fig) => ({ ...core().projectSummary(state, projectId), role, budget: fig });

  /** Tableau des projets BPM : projet de vie et projets standards du user, avec leur budget. */
  function overview(ctx) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    const { standards, projectIds } = budgetedProjects(state, comp);
    const roots = new Set([...tous(state.budgets).map((b) => b.coreProjectId), ...tous(state.patrimoines).map((p) => p.coreProjectId)]);
    return {
      context: contextOf(state, userId, comp),
      lifeProject: projectCard(state, comp.coreProjectId, 'life', lifeFigures(state, comp, standards, now).fig),
      life: lifeSummary(state, comp, standards, now),
      projects: standards.map((b) => projectCard(state, b.coreProjectId, 'standard', projectBudget(state, b, now))),
      // Projets du noyau que le budget de vie peut financer : ni racine d'un Budget ou d'un Patrimoine, ni déjà budgétés.
      candidates: om
        .list(state, 'coreProject', (p) => p.userId === userId && !roots.has(p.id) && !projectIds.has(p.id))
        .sort((a, b) => a.title.localeCompare(b.title, 'fr'))
        .map((p) => ({ projectId: p.id, title: p.title, taskCount: objectsWith(state.tasks, 'projectId', p.id).length })),
    };
  }

  /** Vue d'une tâche pour BPM : vue du noyau, projet, part, engagé, réglé et retour. */
  function taskCard(state, t, figsByProject) {
    const view = core().readTask({ userId: t.userId }, t.id);
    const fig = t.projectId ? figsByProject.get(t.projectId) : null;
    const f = fig ? taskFunding(state, fig, t.id) : null;
    const ret = fig?.returns[t.id] ?? null;
    return {
      ...view,
      projectRole: fig ? 'standard' : t.projectId && figsByProject.lifeRoot === t.projectId ? 'life' : null,
      budgetId: fig?.budgetId ?? null,
      budget: fig
        ? {
            ...f,
            return: ret ? { ...ret, cadenceLabel: CADENCE_LABEL[ret.cadence] } : null,
            request: requestsOf(state, fig.budgetId).filter((x) => x.requesterId === t.id && openRequest(x)).map((x) => requestView(state, x))[0] ?? null,
          }
        : null,
    };
  }

  function figuresByProject(state, standards, comp, now) {
    const m = new Map(standards.map((b) => [b.coreProjectId, projectBudget(state, b, now)]));
    m.lifeRoot = comp.coreProjectId;
    return m;
  }

  /** Tâches des projets du budget de vie, et tâches du noyau qu'on peut y rattacher. */
  function tasksOverview(ctx) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    const { standards, projectIds } = budgetedProjects(state, comp);
    const figs = figuresByProject(state, standards, comp, now);
    const mine = om.list(state, 'task', (t) => t.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      context: contextOf(state, userId, comp),
      projects: [
        { projectId: comp.coreProjectId, title: state.coreProjects[comp.coreProjectId]?.title ?? 'Projet de vie', role: 'life', budgetId: comp.budgetId },
        ...standards.map((b) => ({ projectId: b.coreProjectId, title: state.coreProjects[b.coreProjectId]?.title ?? b.name, role: 'standard', budgetId: b.id })),
      ],
      tasks: mine.filter((t) => projectIds.has(t.projectId)).map((t) => taskCard(state, t, figs)),
      attachable: mine.filter((t) => !projectIds.has(t.projectId)).map((t) => taskCard(state, t, figs)),
    };
  }

  /** Fiche BPM d'un projet : projet du noyau, budget, tâches, charges, dépassements et contrôles de fin de cycle. */
  function projectDetail(ctx, coreProjectId) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    om.owned(state, 'coreProject', coreProjectId, userId);
    const { standards, projectIds } = budgetedProjects(state, comp);
    if (!projectIds.has(coreProjectId)) fail('NOT_FOUND', 'Ce projet n’appartient pas à votre budget de vie : budgétez-le d’abord depuis Projets.', { coreProjectId });
    const figs = figuresByProject(state, standards, comp, now);
    const b = standards.find((x) => x.coreProjectId === coreProjectId) ?? null;
    // Même interface pour les deux variantes : `budget.kind` dit si le projet est standard ou le projet de vie (non standard).
    const lf = b ? null : lifeFigures(state, comp, standards, now);
    const fig = b ? figs.get(coreProjectId) : lf.fig;
    const tasks = om.list(state, 'task', (t) => t.projectId === coreProjectId).sort((a, c) => a.createdAt.localeCompare(c.createdAt));
    const out = {
      context: contextOf(state, userId, comp),
      role: b ? 'standard' : 'life',
      project: core().projectSummary(state, coreProjectId),
      budget: fig,
      tasks: tasks.map((t) => taskCard(state, t, figs)),
      attachable: om
        .list(state, 'task', (t) => t.userId === userId && !projectIds.has(t.projectId))
        .sort((a, c) => a.createdAt.localeCompare(c.createdAt))
        .map((t) => taskCard(state, t, figs)),
      // Projet de vie : il porte les dépassements et les demandes de tous ses projets fils, qu'il décide.
      overruns: (b ? overrunsOf(state, b.id) : standards.flatMap((x) => overrunsOf(state, x.id))).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map((x) => overrunView(state, x)),
      checks: b ? cycleChecks(state, b, fig) : lifeChecks(state, fig, { toCloseCount: lf.cs ? lf.cs.current.index - lf.cs.firstOpen.index : 0, billableCents: lf.synthese?.billableCents ?? 0, now }),
      requests: (b ? requestsOf(state, b.id) : standards.flatMap((x) => requestsOf(state, x.id))).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map((x) => requestView(state, x)),
      charges: [],
      // Ce qu'un abandon changerait, présenté avant confirmation ; null pour le projet de vie ou un projet déjà abandonné.
      abandon: b && !isAbandoned(b, state) ? abandonPreview(abandonPlan(state, b, now)) : null,
      life: null,
    };
    if (b) {
      const lines = budgetModule().budgetLines(state, [b.id], { from: addDays(now, -365), to: addDays(now, 365), by: 'planned' });
      const allocDate = allocationDateOf(state, b);
      const bInRegime = inRegime(b, state);
      // Les remboursements reçus figurent avec les dépenses de leur tâche : ils s'en déduisent (`refund`).
      out.charges = lines
        .filter((l) => l.direction === 'charge' || (l.direction === 'income' && l.kind === 'operation'))
        .map((l) => {
          const v = budgetModule().lineView(state, l);
          const validated = l.operationId ? isValidatedMove(state.operations[l.operationId], b, state) : false;
          return { ...v, refund: l.direction === 'income', validated, beforeAllocation: l.settled && !validated && bInRegime && allocDate != null && (l.accountingDate ?? l.realizedDate) < allocDate };
        });
    } else {
      // Charges propres du budget de vie sur le cycle en cours (les projets fils gardent les leurs).
      const p = lf.cs?.current;
      if (p) out.charges = budgetModule().budgetLines(state, [comp.budgetId], { from: p.start, to: p.end, by: 'planned' }).filter((l) => l.direction === 'charge').map((l) => ({ ...budgetModule().lineView(state, l), validated: l.settled, beforeAllocation: false }));
      out.life = {
        ...lifeSummary(state, comp, standards, now),
        projects: standards.map((x) => ({ projectId: x.coreProjectId, title: state.coreProjects[x.coreProjectId]?.title ?? x.name, budget: figs.get(x.coreProjectId) })),
      };
    }
    return out;
  }

  // ---------- commandes ----------

  /** Un projet BPM est toujours associé à son propre Budget standard ; le financement et les tâches peuvent suivre. */
  async function createProject(ctx, input = {}) {
    const r = await om.command('createBpmProject', ctx, input, (tx) => {
      const comp = compositionOf(tx.draft, tx.userId);
      if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de créer un projet.');
      const p = core().buildProject(tx, input, {
        envelope: {
          funderType: 'budget',
          funderId: comp.budgetId,
          fundingSource: input.fundingSource ?? 'cycle',
          taskFundingRequired: true,
          taskCostMode: input.taskCostMode ?? 'time-left',
          hourlyRate: input.hourlyRate,
          essential: input.essential ?? false,
        },
      });
      // Taux horaire et calcul du budget des tâches, facultatifs dès la création (budget consommé = taux × heures).
      const hourlyRateCents = money('hourlyRate', input.hourlyRate, { nullable: true, positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '' });
      const b = budgetModule().buildStandardBudget(tx, { coreProjectId: p.id, parentBudgetId: comp.budgetId, name: p.title, hourlyRateCents, taskCostMode: input.taskCostMode ?? null, essential: input.essential ?? false });
      // Les projets historiques restent lisibles ; les nouveaux parcours financent leurs dépenses par tâche.
      funding().startTaskFunding(tx, b, money('amount', input.amount, { nullable: true }), input.fundingSource ?? 'cycle');
      return { coreProjectId: p.id, budgetId: b.id };
    }, { creation: true });
    return { ...r, detail: projectDetail(ctx, r.coreProjectId) };
  }

  /** La tâche peut être préparée seule ; le tronc principal n'est pas une destination du parcours BPM. */
  async function createTask(ctx, input = {}) {
    const r = await om.command('createBpmTask', ctx, input, (tx) => {
      const comp = compositionOf(tx.draft, tx.userId);
      if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer.');
      const projectId = input.projectId || null;
      if (projectId) {
        const b = standardOfProject(tx.draft, projectId);
        if (!b) fail('INCOMPATIBLE_REFERENCE', 'Choisissez un projet de la vie, ou préparez la tâche sans projet.', { field: 'projectId' });
        if (isAbandoned(b, tx.draft)) fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » est abandonné : reprenez-le avant d’y créer une tâche.`, { field: 'projectId', reason: 'abandoned' });
        standardOf(tx.draft, tx.userId, b.id);
      }
      return { taskId: core().buildTask(tx, { ...input, projectId }).id };
    }, { creation: true });
    return { ...r, ...core().readTask(ctx, r.taskId) };
  }

  /** Budgéter un projet du noyau : il devient un projet standard du budget de vie (le projet reste celui du noyau). */
  async function adoptProject(ctx, input = {}) {
    const r = await om.command(
      'adoptProject',
      ctx,
      input,
      (tx) => {
        const comp = compositionOf(tx.draft, tx.userId);
        if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de budgéter un projet.');
        const p = om.owned(tx.draft, 'coreProject', input.coreProjectId, tx.userId);
        if (p.id === comp.coreProjectId) fail('FORBIDDEN_BY_RULE', 'Le projet de vie est la racine du budget de vie : il ne devient pas un projet standard.', { field: 'coreProjectId' });
        if (om.by(tx.draft, 'patrimoine', 'coreProjectId', p.id).length) fail('FORBIDDEN_BY_RULE', 'Ce projet est la racine d’un Patrimoine.', { field: 'coreProjectId' });
        const name = text('name', input.name, { max: 200 }) || p.title;
        const b = budgetModule().buildStandardBudget(tx, { coreProjectId: p.id, parentBudgetId: comp.budgetId, name });
        return { budgetId: b.id, coreProjectId: p.id };
      },
      { creation: true },
    );
    return { ...r, detail: projectDetail(ctx, r.coreProjectId) };
  }

  // ---------- commandes du financement : exécutées par le middleware Budget, rendues avec la fiche du projet ----------

  const detailOf = (ctx, budgetId) => projectDetail(ctx, socle.stateOf(ctx).budgets[budgetId].coreProjectId);

  async function requestTaskBudget(ctx, budgetId, taskId, input = {}) {
    return funding().requestTaskBudget(ctx, budgetId, taskId, input);
  }
  async function decideTaskBudget(ctx, id, input = {}) {
    const r = await funding().decideTaskBudget(ctx, id, input);
    return { ...r, detail: detailOf(ctx, r.request.budgetId) };
  }
  async function allocate(ctx, budgetId, input = {}) {
    await funding().allocate(ctx, budgetId, input);
    return detailOf(ctx, budgetId);
  }
  async function setTaskShare(ctx, budgetId, taskId, input = {}) {
    const r = await funding().setTaskShare(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), overrunCents: r.overrunCents };
  }
  async function releaseTaskShare(ctx, budgetId, taskId, input = {}) {
    const r = await funding().releaseTaskShare(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), released: { releasedCents: r.releasedCents, shareCents: r.shareCents, taskTitle: r.taskTitle } };
  }
  async function setTaskCost(ctx, budgetId, input = {}) {
    await funding().setTaskCost(ctx, budgetId, input);
    return detailOf(ctx, budgetId);
  }
  async function setTaskReturn(ctx, budgetId, taskId, input = {}) {
    const r = await funding().setTaskReturn(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), effects: r.effects };
  }
  async function requestOverrun(ctx, budgetId, input = {}) {
    const r = await funding().requestOverrun(ctx, budgetId, input);
    return { ...r, detail: detailOf(ctx, budgetId) };
  }
  async function decideOverrun(ctx, id, input = {}) {
    const r = await funding().decideOverrun(ctx, id, input);
    return { ...r, detail: detailOf(ctx, r.overrun.budgetId) };
  }
  /** Abandon d'un projet de la vie : enveloppe ramenée au réglé, prévu annulé ; rendu avec la fiche à jour. */
  async function abandonProject(ctx, budgetId, input = {}) {
    const r = await funding().abandonProject(ctx, budgetId, input);
    return { abandonment: r.abandonment, detail: detailOf(ctx, budgetId) };
  }
  async function resumeProject(ctx, budgetId, input = {}) {
    await funding().resumeProject(ctx, budgetId, input);
    return { detail: detailOf(ctx, budgetId) };
  }
  /** Fin de cycle : facturation par le middleware, puis contrôles de fin de cycle de chaque projet concerné. */
  async function billOverruns(ctx, input = {}) {
    const r = await funding().billOverruns(ctx, input);
    const state = socle.stateOf(ctx);
    return {
      projects: r.budgetIds.map((id) => {
        const b = state.budgets[id];
        const fig = projectBudget(state, b);
        return { budgetId: id, name: b.name, coreProjectId: b.coreProjectId, allocationCents: fig.allocationCents, billedOverrunCents: fig.billedOverrunCents, checks: cycleChecks(state, b, fig) };
      }),
    };
  }

  return { overview, tasksOverview, projectDetail, createProject, createTask, requestTaskBudget, decideTaskBudget, adoptProject, allocate, setTaskShare, releaseTaskShare, setTaskCost, setTaskReturn, requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject };
}
