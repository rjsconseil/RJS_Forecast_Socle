// Gestion du projet de vie : lecture de pilotage du projet unique du user, celui qui englobe tous les autres.
// Six volets : le cycle en cours (budget de la période cyclique), les charges indispensables, les charges
// courantes (la vie de tous les jours, hors projet précis), les projets de la vie financés, les résultats des
// cycles et l'objectif d'excédent, le patrimoine qui s'accumule.
// Lecture seule. Chaque montant vient des métriques administrées (mêmes chiffres que le tableau de bord) ou des
// lignes du registre (`budgetLines`) : Σ dépensé des natures + charges des projets = « Dépensé » (`bpm.charges`),
// Σ « à payer » des natures = « À payer » (`bpm.resteAPayer`).
// L'usage de l'excédent capitalisé (placements, affectations) n'est pas géré ici : il relève d'un module à venir.
import { linkedProjectBudgets, monthlyAverageCents } from '../budget/api.mjs';
import { isNearCap } from '../budget/api.mjs';
import { jaugesOf, seuilOf } from '../../socle/seuils.mjs';
import { centerRefOf, essentialRefsOf, ESSENTIALS_PARAMETER, NATURE_LABEL, natureOf } from './natures.mjs';
import { addDays, today } from '../budget/api.mjs';
import { frozenSavingsTargetOf } from './composition.mjs';
import { cents, sum } from './format.mjs';
import { listeSysteme } from '../../socle/listes-systeme.mjs';
import { centsInsecables } from '../../socle/format-chiffres.mjs';
import { agregat, calcul } from '../../socle/calc/catalogue/index.mjs';
import { texteDuSite } from '../../socle/rjsf-texte/index.mjs';
import { parcoursOf } from './parcours.mjs';

const RESULT = 'bpm.resultatPeriode';
const KEYS = [
  'bpm.revenus', 'bpm.charges', 'bpm.chargesProjets', 'bpm.revenusProjets', RESULT, 'bpm.resteARecevoir', 'bpm.resteAPayer', 'bpm.soldeAttendu', 'bpm.resultatPrevu',
  'bpm.recuAvance', 'bpm.payeAvance', 'bpm.soldeAvecAvances', 'bpm.revenusPrevus',
  'bpm.tauxEpargne', 'bpm.consommationCharges', 'bpm.patrimoineConstitue', 'bpm.patrimoineDisponible', 'bpm.patrimoineFinPeriode', 'bpm.progressionObjectif', 'bpm.resteObjectif',
];
const OPEN = ['late', 'due', 'pending'];
const eur = (c) => centsInsecables(c);
const signed = (c) => (c > 0 ? '+' : '') + eur(c);
/** Libellés des états d'un signal : liste système réglable, la même pour le projet de vie et la météo. */
export const HEALTH_LABEL = listeSysteme('signaux.sante');
/**
 * Un solde prévu sous le budget initial n'alerte qu'au-delà d'une tolérance [P] : 2 % des revenus prévus, 10 € au moins.
 * Les petits écarts de réalisation (courses à 94 € au lieu de 85 €) ne changent pas l'état du cycle.
 */
const INITIAL_GAP_PCT = 2;
const INITIAL_GAP_MIN_CENTS = 1000;
export const SURPLUS_USE_NOTE = 'L’usage de l’excédent capitalisé (placements, affectations) relève d’un module à venir : cette page constate ce qui s’accumule et pilote ce qui l’alimente.';

const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const pct = (part, whole) => (whole > 0 && part !== null ? Math.round((part / whole) * 1000) / 10 : null);
const pad = (n) => String(n).padStart(2, '0');
const addMonthsKey = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
};
const health = (state, alert = null) => ({ health: state, healthLabel: HEALTH_LABEL[state], alert });

/** Ligne réduite pour l'affichage (le détail complet se lit par `/api/bpm/lines/:id`). */
const lineOf = (l, essentials) => ({
  id: l.id,
  label: l.label,
  direction: l.direction,
  nature: natureOf(l, essentials),
  plannedDate: l.plannedDate,
  plannedCents: l.plannedCents,
  realizedDate: l.realizedDate ?? null,
  realizedCents: l.realizedCents ?? null,
  settled: !!l.settled,
  status: l.status,
  statusLabel: l.statusLabel,
  costCenterRef: centerRefOf(l),
  costCenterLabel: l.costCenterLabel ?? null,
  cadenceLabel: l.cadenceLabel ?? null,
});

/**
 * @param h       helpers du module BPM : figuresFor, closuresOf, closingOf
 * @param reads   lectures communes (`reads.mjs`) : base, contextOf, decorate, budgetType, directives, visionOf, surplusProgress
 * @param projects lectures des projets de la vie (`projects.mjs`) : overview
 */
/** Éléments du calendrier Budget/Patrimoine qui portent des règlements à faire. */
const DUE_ELEMENTS = new Set(['revenu', 'revenu-recurrent', 'depense', 'depense-recurrente', 'reglement-projet']);

export function createLife(socle, h, reads, projects, calendar = () => socle.modules.calendar) {
  const budget = () => socle.modules.budget;

  /**
   * @param periodKey période lue (AAAA-MM) ; absente = période courante. Les volets suivent la période lue ;
   *   les commandes du jour (échéances à régler, clôtures, décisions, facturation) restent celles d'aujourd'hui.
   */
  function lifeManagement(ctx, { periodKey } = {}) {
    const b = reads.base(ctx, { periodKey });
    const { state, userId, comp, cycle, cs, period } = b;
    const now = today();
    const isCurrent = !!period && !!cs && period.key === cs.current.key;
    // Échéances ouvertes qui concernent la période lue : la période courante reprend aussi les retards
    // des périodes non closes qui la précèdent ; une autre période ne lit que ses propres dates.
    const inReading = (l) => !!period && l.plannedDate <= period.end && (isCurrent || l.plannedDate >= period.start);
    const essentials = essentialRefsOf(socle, state);
    const jauges = jaugesOf(socle, state);
    // Un cycle atteint son épargne visée à partir de la part réglée (Réglages › Seuils et règles, 100 % d'origine).
    const atteinte = seuilOf(socle.parameters, state, 'epargneAtteinte');
    const reaches = (resultCents, targetCents) => resultCents * 100 >= targetCents * atteinte;
    const { figures } = h.figuresFor(state, userId, KEYS, { periodKey: period?.key });
    const f = (k) => cents(figures[k]?.value);
    const core = state.coreProjects[comp.coreProjectId];
    const pat = state.patrimoines[comp.patrimoineId];
    const v = reads.visionOf(state, comp);
    const closures = h.closuresOf(state, cycle?.id);

    // ---------- lignes du budget de vie ----------
    const lifeLines = (from, to, by) => budget().budgetLines(state, [comp.budgetId], { from, to, by });
    const planned = period ? lifeLines(period.start, period.end, 'planned').map((l) => reads.decorate(b, l)) : [];
    const realized = period ? lifeLines(period.start, period.end, 'realized') : [];
    // Échéances ouvertes : en retard depuis la première période non close, et celles des 7 prochains jours.
    const openFrom = cs ? (cs.firstOpen.start < now ? cs.firstOpen.start : now) : now;
    // Le calendrier dit quels règlements tombent dans la fenêtre (seule source des dates) ; BPM les décore.
    const dueIds = new Set(calendar().events(ctx, 'budgetPatrimoine', { from: openFrom, to: addDays(now, 7) })
      .filter((e) => DUE_ELEMENTS.has(e.element) && !e.done).map((e) => e.objectId));
    const open = lifeLines(openFrom, addDays(now, 7), 'planned')
      .filter((l) => !l.settled && dueIds.has(l.id))
      .map((l) => reads.decorate(b, l))
      .filter((l) => OPEN.includes(l.status))
      .sort((x, y) => x.plannedDate.localeCompare(y.plannedDate) || x.label.localeCompare(y.label));

    // Dépenses et recettes des tâches à traiter depuis le projet de vie.
    const projectBudgets = linkedProjectBudgets(state, comp.budgetId);
    const projectOpen = (projectBudgets.length ? budget().budgetLines(state, projectBudgets.map((x) => x.id), { from: openFrom, to: addDays(now, 7), by: 'planned' }) : [])
      .filter((l) => !l.settled && dueIds.has(l.id))
      .map((l) => reads.decorateProjectLine(b, l))
      .filter((l) => OPEN.includes(l.status))
      .map((l) => {
        const pb = state.budgets[l.budgetId];
        const funded = Number.isInteger(pb?.allocationCents) && typeof pb?.allocationDate === 'string';
        return { ...lineOf(l, essentials), nature: null, project: { ...l.project, funded, taskTitle: l.taskTitle ?? null } };
      });

    // ---------- volet 1 : cycle en cours ----------
    const expected = f('bpm.soldeAttendu');
    const initialBudgetCents = f('bpm.resultatPrevu');
    const incomes = planned.filter((l) => l.direction === 'income');
    const lateIncome = open.filter((l) => inReading(l) && l.direction === 'income' && l.status === 'late');
    const closure = period ? closures.find((c) => c.periodKey === period.key) ?? null : null;
    const unrealized = planned.filter((l) => !l.settled && l.status === 'unrealized');
    const toCloseCount = cs ? Math.max(0, cs.current.index - cs.firstOpen.index) : 0;
    const total = period ? days(period.start, period.end) + 1 : null;
    const elapsed = period ? Math.min(Math.max(days(period.start, now) + 1, 0), total) : null;
    const cycleBlock = {
      key: 'cycle',
      label: !period || isCurrent ? 'Cycle en cours' : closure ? 'Cycle clôturé' : period.status === 'ended' ? 'Cycle terminé' : 'Cycle consulté',
      reading: !period ? null : isCurrent ? 'current' : closure ? 'closed' : 'ended',
      closedResultCents: closure?.resultCents ?? null,
      status: cs ? 'active' : 'to_configure',
      anchorDay: cycle?.anchorDay ?? null,
      startDate: cycle?.startDate ?? null,
      period: period ? { key: period.key, label: period.label, start: period.start, end: period.end, status: period.status } : null,
      days: period ? { total, elapsed, left: total - elapsed, elapsedPct: pct(elapsed, total) } : null,
      closedCount: closures.length,
      toCloseCount,
      flows: period
        ? {
            receivedCents: f('bpm.revenus'),
            toReceiveCents: f('bpm.resteARecevoir'),
            paidCents: f('bpm.charges'),
            toPayCents: f('bpm.resteAPayer'),
            netCents: f(RESULT),
            expectedCents: expected,
            initialBudgetCents,
            gapToInitialCents: calcul('cycle.ecartAuBudgetInitial', { attendu: expected, initial: initialBudgetCents }),
            savingsRatePct: figures['bpm.tauxEpargne']?.value ?? null,
            consumptionPct: figures['bpm.consommationCharges']?.value ?? null,
            projectsPaidCents: f('bpm.chargesProjets'),
            projectsIncomeCents: f('bpm.revenusProjets'),
            incomeCount: incomes.length,
            receivedCount: incomes.filter((l) => l.settled).length,
            // Reçu − prévu sur les entrées du cycle déjà reçues (facture payée en partie, salaire ajusté…).
            incomeGapCents: sum(incomes.filter((l) => l.settled), (l) => (l.realizedCents ?? l.plannedCents) - l.plannedCents),
            // Réglé d'avance : prévu dans ce cycle, réglé dans un cycle antérieur (déjà dans son résultat).
            advanceReceivedCents: f('bpm.recuAvance'),
            advanceReceivedCount: incomes.filter((l) => l.settled && l.realizedDate < period.start).length,
            advancePaidCents: f('bpm.payeAvance'),
            balancedCents: f('bpm.soldeAvecAvances'),
            // Restées sans règlement à la clôture : hors du résultat capitalisé, un règlement tardif compte à sa date réelle.
            unrealizedIncomeCents: sum(unrealized.filter((l) => l.direction === 'income'), (l) => l.plannedCents),
            unrealizedIncomeCount: unrealized.filter((l) => l.direction === 'income').length,
            unrealizedChargeCents: sum(unrealized.filter((l) => l.direction === 'charge'), (l) => l.plannedCents),
            unrealizedChargeCount: unrealized.filter((l) => l.direction === 'charge').length,
            lateIncomeCents: sum(lateIncome, (l) => l.plannedCents),
            lateIncomeCount: lateIncome.length,
            nextIncome: (() => {
              const n = incomes.filter((l) => ['due', 'pending'].includes(l.status)).sort((x, y) => x.plannedDate.localeCompare(y.plannedDate))[0];
              return n ? lineOf(n, essentials) : null;
            })(),
            incomeLines: incomes.map((l) => lineOf(l, essentials)),
          }
        : null,
    };
    // Un solde négatif peut venir d'entrées de ce cycle reçues au cycle précédent : le dire plutôt qu'alerter à tort.
    function advanceExplains(exp) {
      const adv = f('bpm.recuAvance') ?? 0;
      const balanced = f('bpm.soldeAvecAvances');
      if (adv > 0 && balanced !== null && balanced >= 0)
        return health('watch', texteDuSite('message.sante.solde.avance', { avance: adv, solde: signed(balanced) }));
      if (adv > 0) return health('alert', texteDuSite('message.sante.solde.negatifAvance', { avance: adv }));
      return health('alert', texteDuSite('message.sante.solde.negatif'));
    }
    function unrealizedText(ls) {
      const inc = ls.filter((l) => l.direction === 'income');
      const chg = ls.filter((l) => l.direction === 'charge');
      const parts = [
        inc.length ? `${inc.length} entrée(s) jamais reçue(s) (${eur(sum(inc, (l) => l.plannedCents))})` : null,
        chg.length ? `${chg.length} charge(s) jamais réglée(s) (${eur(sum(chg, (l) => l.plannedCents))})` : null,
      ].filter(Boolean);
      return `Cycle clôturé avec ${parts.join(' et ')} : hors de son résultat. Un règlement tardif comptera à sa date réelle, depuis « Échéances à traiter ».`;
    }
    Object.assign(
      cycleBlock,
      !cs
        ? health('unknown', 'Cycle à configurer : renseignez le jour d’ancrage pour suivre la période.')
        : closure
          ? closure.resultCents < 0
            ? health('watch', texteDuSite('message.sante.cycle.negatif'))
            : unrealized.length
              ? health('watch', unrealizedText(unrealized))
              : health('ok')
          : expected !== null && expected < 0
          ? advanceExplains(expected)
          : lateIncome.length
            ? health('watch', texteDuSite('message.sante.entrees.retard', { nombre: lateIncome.length }))
            : !isCurrent && period.status === 'ended'
              ? health('watch', texteDuSite('message.sante.periode.aCloturer'))
              : expected !== null && initialBudgetCents !== null && initialBudgetCents - expected > Math.max(INITIAL_GAP_MIN_CENTS, Math.round(((f('bpm.revenusPrevus') ?? 0) * INITIAL_GAP_PCT) / 100))
                ? health('watch', texteDuSite('message.sante.solde.sousBudget', { ecart: initialBudgetCents - expected }))
                : health('ok'),
    );

    // ---------- volets 2 et 3 : charges indispensables et courantes ----------
    const chargeCenters = budget().costCentersOf(state, userId).filter((c) => c.direction === 'charge');
    const caps = state.budgets[comp.budgetId].capsCents ?? {};
    const bt = reads.budgetType(ctx);
    const directives = Object.fromEntries(reads.directives(ctx).items.map((i) => [i.key, i]));
    const totalPaid = f('bpm.charges');

    function natureBlock(n) {
      const isN = (l) => l.direction === 'charge' && natureOf(l, essentials) === n;
      const centers = chargeCenters.filter((c) => essentials.has(c.ref) === (n === 'indispensable'));
      const paidLines = realized.filter(isN);
      const plannedLines = planned.filter(isN);
      const openLines = plannedLines.filter((l) => OPEN.includes(l.status));
      const late = open.filter((l) => inReading(l) && isN(l) && l.status === 'late');
      const due = open.filter((l) => inReading(l) && isN(l) && l.status === 'due');
      const refs = [...new Set([...centers.map((c) => c.ref), ...paidLines.map(centerRefOf), ...plannedLines.map(centerRefOf)])];
      const rows = refs
        .map((ref) => {
          const c = chargeCenters.find((x) => x.ref === ref);
          const of = (ls) => ls.filter((l) => centerRefOf(l) === ref);
          const paidCents = sum(of(paidLines), (l) => l.realizedCents);
          const toPayCents = sum(of(openLines), (l) => l.plannedCents);
          const capCents = caps[ref] ?? null;
          return {
            ref,
            label: c?.label ?? `${ref.replace(/^std:/, '')} (retiré)`,
            paidCents,
            toPayCents,
            plannedCents: sum(of(plannedLines), (l) => l.plannedCents),
            capCents,
            marginCents: capCents === null ? null : capCents - paidCents - toPayCents,
            over: capCents !== null && paidCents + toPayCents > capCents,
            near: isNearCap(capCents, paidCents + toPayCents, jauges),
            lateCount: of(late).length,
            lineCount: of(plannedLines).length,
          };
        })
        .filter((r) => r.paidCents || r.toPayCents || r.plannedCents || r.capCents !== null);
      const capped = rows.filter((r) => r.capCents !== null);
      const capCents = capped.length ? sum(capped, (r) => r.capCents) : null;
      const marginCents = capped.length ? sum(capped, (r) => r.marginCents) : null;
      const overCount = capped.filter((r) => r.over).length;
      const nearCap = capped.some((r) => r.near);
      const overText = (kind) => `${overCount} poste(s) ${kind} au-delà de leur plafond${isCurrent ? '' : ' sur cette période'}.`;
      const paidCents = sum(paidLines, (l) => l.realizedCents);
      const plannedCents = sum(plannedLines, (l) => l.plannedCents);
      const next = openLines.filter((l) => ['due', 'pending'].includes(l.status)).sort((x, y) => x.plannedDate.localeCompare(y.plannedDate))[0] ?? null;
      const block = {
        key: n,
        label: NATURE_LABEL[n],
        centers: centers.map((c) => ({ ref: c.ref, label: c.label })),
        paidCents,
        toPayCents: sum(openLines, (l) => l.plannedCents),
        plannedCents,
        consumedPct: pct(paidCents, plannedCents),
        // Ce qui explique Prévu ≠ Réglé + Reste : montants réglés différents du prévu, règlements d'échéances d'autres cycles.
        realizationGapCents: sum(plannedLines.filter((l) => l.settled), (l) => (l.realizedCents ?? l.plannedCents) - l.plannedCents),
        otherCyclePaidCents: period ? sum(paidLines.filter((l) => l.plannedDate < period.start || l.plannedDate > period.end), (l) => l.realizedCents) : 0,
        shareOfPaidPct: pct(paidCents, totalPaid),
        lateCents: sum(late, (l) => l.plannedCents),
        lateCount: late.length,
        dueTodayCount: due.length,
        settledCount: plannedLines.filter((l) => l.settled).length,
        lineCount: plannedLines.length,
        capCents,
        marginCents,
        overCount,
        monthlyAverageCents: sum(bt.lines.filter((r) => r.direction === 'charge' && essentials.has(r.costCenterRef) === (n === 'indispensable')), (r) => monthlyAverageCents(r.amountCents, r.cadence)),
        next: next ? lineOf(next, essentials) : null,
        rows,
        lines: plannedLines.map((l) => lineOf(l, essentials)),
      };
      if (!period) return { ...block, ...health('unknown', 'Cycle à configurer : aucune période à lire.') };
      if (n === 'indispensable') {
        return {
          ...block,
          ...(late.length
            ? health('alert', texteDuSite('message.sante.indispensables.retard', { nombre: late.length }))
            : overCount
              ? health('alert', overText('indispensable(s)'))
              : due.length || nearCap
                ? health('watch', due.length ? texteDuSite('message.sante.indispensables.aujourdhui', { nombre: due.length }) : texteDuSite('message.sante.indispensables.plafond'))
                : !plannedLines.length && !paidCents
                  ? health('unknown', 'Aucune charge indispensable prévue : complétez le budget type (loyer, courses, transport…).')
                  : health('ok')),
        };
      }
      // Charges courantes : ce qui reste pour profiter de la vie de tous les jours, une fois l'essentiel assuré.
      // Repère du cycle en cours seulement : une période passée n'a plus de disponible à dépenser.
      const available = isCurrent ? directives.available ?? null : { valueCents: null, reason: 'Repère calculé pour le cycle en cours uniquement.' };
      return {
        ...block,
        availableCents: available?.valueCents ?? null,
        availableReason: available?.reason ?? null,
        weeklyCents: isCurrent ? directives.weekly?.valueCents ?? null : null,
        ...(overCount
          ? health('alert', overText('courant(s)'))
          : late.length
            ? health('watch', texteDuSite('message.sante.courantes.retard', { nombre: late.length }))
            : available?.valueCents !== null && available?.valueCents !== undefined && available.valueCents < 0
              ? health('watch', texteDuSite('message.sante.courantes.disponible'))
              : nearCap
                ? health('watch', texteDuSite('message.sante.courantes.plafond'))
                : health('ok')),
      };
    }

    const indispensable = natureBlock('indispensable');
    const courante = natureBlock('courante');

    // ---------- volet 4 : projets de la vie financés ----------
    const ov = projects.overview(ctx);
    // Les décisions et enveloppes sont pilotées aujourd'hui ; le réglé de chaque projet,
    // comme le total du volet, doit suivre la période consultée dans cette page.
    const projectPaidLines = period ? reads.validatedProjectLines(b, { from: period.start, to: period.end, by: 'realized' }) : [];
    const list = ov.projects.map((p) => ({
      budgetId: p.budget.budgetId,
      coreProjectId: p.budget.coreProjectId,
      name: p.project?.title ?? p.budget.name,
      status: p.view?.status ?? null,
      statusLabel: p.view?.statusLabel ?? null,
      regime: p.budget.regime,
      fundingSource: p.budget.fundingSource,
      allocationCents: p.budget.allocationCents,
      paidCents: p.budget.paidCents,
      remainingCents: p.budget.remainingCents,
      periodPaidCents: period ? sum(projectPaidLines.filter((l) => l.budgetId === p.budget.budgetId), (l) => l.realizedCents) : null,
      state: p.budget.state,
      pendingOverrun: !!p.budget.pendingOverrun,
    }));
    const life = ov.life;
    // Une demande de part « en attente du projet de vie » est déjà présente comme dépassement à autoriser : comptée une fois.
    const taskRequests = life.taskRequests.filter((x) => x.status === 'pending');
    const unfundedCount = list.filter((p) => !p.regime).length;
    const projectsBlock = {
      key: 'projets',
      label: 'Projets financés',
      projectCount: life.projectCount,
      fundedCount: life.fundedCount,
      unfundedCount,
      allocatedCents: life.allocatedCents,
      paidCents: life.paidCents,
      remainingCents: life.remainingCents,
      availableCents: life.availableCents,
      approvedOverrunCents: life.approvedOverrunCents,
      // Réglé par les projets financés par le patrimoine (hors cycle).
      paidFromWealthCents: agregat('projets.regleHorsCycle', list),
      periodPaidCents: period ? f('bpm.chargesProjets') : null,
      pendingRequests: life.pendingRequests,
      taskRequestCount: taskRequests.length,
      taskRequests: taskRequests.map((x) => ({ id: x.id, coreProjectId: x.coreProjectId, budgetName: x.budgetName, taskTitle: x.taskTitle, amountCents: x.amountCents, grantedCents: x.grantedCents })),
      billable: life.billable,
      billableCents: life.billableCents,
      nextBillingDate: life.nextBillingDate,
      deficitCount: life.deficitCount,
      projects: list,
      // Financement des projets fils cycle par cycle, lu dans l'interface commune (variante non standard du budget).
      funding: ov.lifeProject.budget?.life?.funding ?? null,
      ...(life.pendingRequests.length || taskRequests.length
        ? health('alert', texteDuSite('message.sante.projets.decisions', { nombre: life.pendingRequests.length + taskRequests.length }))
        : life.billable.length
          ? health('watch', texteDuSite('message.sante.projets.aFacturer', { nombre: life.billable.length }))
          : life.deficitCount
            ? health('watch', texteDuSite('message.sante.projets.deficit', { nombre: life.deficitCount }))
            : unfundedCount
              ? health('watch', texteDuSite('message.sante.projets.sansBudget', { nombre: unfundedCount }))
              : health('ok')),
    };

    // ---------- volet 5 : résultats des cycles et objectif d'excédent ----------
    const surplus = reads.surplusProgress(b, v);
    const targetOf = (key) => (surplus && key >= surplus.startKey ? surplus.perPeriodCents : v.savingsTargetCents ?? null);
    // Un cycle clos se juge sur l'épargne visée figée à sa clôture (hors objectif d'excédent, qui a son propre plan).
    const closedTargetOf = (c) => {
      if (surplus && c.periodKey >= surplus.startKey) return surplus.perPeriodCents;
      const frozen = frozenSavingsTargetOf(c);
      return frozen === undefined ? v.savingsTargetCents ?? null : frozen;
    };
    const rows = closures
      .map((c) => {
        const target = closedTargetOf(c);
        return { closureId: c.id, idCycle: c.idCycle ?? null, periodKey: c.periodKey, periodLabel: c.periodLabel ?? c.periodKey, periodStart: c.periodStart, periodEnd: c.periodEnd, resultCents: c.resultCents, closedAt: c.createdAt, targetCents: target, meetsTarget: target === null ? null : reaches(c.resultCents, target) };
      })
      .reverse();
    const results = rows.map((r) => r.resultCents);
    const best = rows.length ? rows.reduce((a, r) => (r.resultCents > a.resultCents ? r : a)) : null;
    const worst = rows.length ? rows.reduce((a, r) => (r.resultCents < a.resultCents ? r : a)) : null;
    const plan = surplus
      ? (() => {
          const targetToDate = calcul('cycle.objectifADate', { parPeriode: surplus.perPeriodCents, periodesCloses: surplus.closedPeriods });
          const remainingPeriods = Math.max(surplus.periods - surplus.closedPeriods, 0);
          const remainingCents = calcul('cycle.resteAConstituer', { objectif: surplus.targetCents, cumul: surplus.cumulatedCents });
          return {
            ...surplus,
            endKey: addMonthsKey(surplus.startKey, surplus.periods - 1),
            targetToDateCents: targetToDate,
            gapCents: calcul('cycle.ecartALObjectif', { cumul: surplus.cumulatedCents, objectifADate: targetToDate }),
            onTrack: surplus.cumulatedCents >= targetToDate,
            remainingPeriods,
            remainingCents,
            requiredPerPeriodCents: calcul('cycle.requisParPeriode', { reste: remainingCents, periodesRestantes: remainingPeriods }),
            reached: surplus.cumulatedCents >= surplus.targetCents,
          };
        })()
      : null;
    const currentTarget = period ? targetOf(period.key) : null;
    const closing = cs && cs.firstOpen.status === 'ended' ? h.closingOf(state, userId, cs.firstOpen, cs) : null;
    const last = rows[0] ?? null;
    const resultsBlock = {
      key: 'resultats',
      label: 'Résultats des cycles',
      rows,
      count: rows.length,
      positiveCount: results.filter((x) => x > 0).length,
      negativeCount: results.filter((x) => x < 0).length,
      zeroCount: results.filter((x) => x === 0).length,
      metCount: rows.filter((r) => r.meetsTarget).length,
      totalCents: agregat('cycle.totalDesResultats', results),
      averageCents: calcul('cycle.moyenneDesResultats', { total: agregat('cycle.totalDesResultats', results), cycles: rows.length }),
      best,
      worst,
      last,
      savingsTargetCents: v.savingsTargetCents,
      surplus: plan,
      current: period ? { periodKey: period.key, expectedCents: expected, targetCents: currentTarget, meetsTarget: currentTarget === null || expected === null ? null : reaches(expected, currentTarget) } : null,
      toCloseCount,
      firstOpen: cs ? { key: cs.firstOpen.key, label: cs.firstOpen.label, start: cs.firstOpen.start, end: cs.firstOpen.end, status: cs.firstOpen.status } : null,
      closing,
      surplusUseNote: SURPLUS_USE_NOTE,
      ...(toCloseCount
        ? health('alert', texteDuSite('message.sante.resultats.aCloturer', { nombre: toCloseCount }))
        : plan && !plan.onTrack
          ? health('watch', texteDuSite('message.sante.resultats.retard'))
          : last && last.resultCents < 0
            ? health('watch', texteDuSite('message.sante.resultats.dernierNegatif'))
            : !plan && v.savingsTargetCents === null
              ? health(
                  'unknown',
                  rows.length
                    // Sans objectif, les clôtures se lisent quand même : les dire avant d'inviter à fixer un repère.
                    ? `${rows.length} cycle(s) clôturé(s), cumul ${signed(sum(results, (x) => x))}${results.some((x) => x < 0) ? `, dont ${results.filter((x) => x < 0).length} négatif(s)` : ''} : fixez un objectif d’excédent ou une épargne visée dans la vision pour les mesurer.`
                    : 'Aucun objectif d’excédent ni épargne visée : fixez-en un dans la vision.',
                )
              : health('ok')),
    };

    // ---------- volet 6 : patrimoine du projet de vie ----------
    const stock = f('bpm.patrimoineDisponible');
    const after = f('bpm.patrimoineFinPeriode');
    const effect = period ? f(RESULT) : null;
    const patrimoineBlock = {
      key: 'patrimoine',
      label: 'Patrimoine accumulé',
      patrimoineId: pat.id,
      stockCents: stock,
      stockReason: figures['bpm.patrimoineDisponible']?.unavailableReason ?? null,
      effectCents: effect,
      afterCents: after,
      expectedAfterCents: calcul('patrimoine.attenduApresCloture', { stock, attendu: expected }),
      objectiveCents: pat.objectiveCents ?? null,
      progressPct: figures['bpm.progressionObjectif']?.value ?? null,
      remainingCents: pat.objectiveCents === null || pat.objectiveCents === undefined ? null : f('bpm.resteObjectif'),
      openingStockCents: pat.openingStockCents ?? null,
      openingDate: pat.openingDate ?? null,
      capitalizedCents: sum(closures, (c) => c.resultCents),
      capitalizationCount: closures.length,
      // Ce que les projets financés par le patrimoine ont prélevé (revenus de leurs tâches déduits) : l'entrée
      // `projets.prelevementsCumules` du patrimoine à date, lue telle que la formule l'a employée.
      wealthChargeCents: cents(figures['bpm.patrimoineDisponible']?.inputs?.find((i) => i.name === 'projets.prelevementsCumules')?.value ?? null),
      surplusUseNote: SURPLUS_USE_NOTE,
      ...(stock === null
        ? health('unknown', 'Stock d’ouverture à renseigner pour suivre le patrimoine.')
        : stock < 0
          // Patrimoine négatif : une simple information (modèle du 10/12/2026), jamais une alerte : l'appli constate.
          ? health('watch', texteDuSite('message.sante.patrimoine.negatif'))
          : effect !== null && effect < 0
            ? health('watch', closure ? 'Ce cycle clôturé a fait baisser le patrimoine.' : 'Ce cycle fait baisser le patrimoine à ce jour.')
            : pat.objectiveCents === null || pat.objectiveCents === undefined
              ? health('watch', texteDuSite('message.sante.patrimoine.sansObjectif'))
              : health('ok')),
    };

    const volets = [cycleBlock, indispensable, courante, projectsBlock, resultsBlock, patrimoineBlock];
    const counts = { ok: 0, watch: 0, alert: 0, unknown: 0 };
    for (const x of volets) counts[x.health] += 1;

    const budgetTypeBlock = {
      empty: bt.empty,
      averageIncomeCents: bt.averageIncomeCents,
      averageChargeCents: bt.averageChargeCents,
      averageNetCents: bt.averageNetCents,
      byNature: { indispensable: indispensable.monthlyAverageCents, courante: courante.monthlyAverageCents },
    };
    const dueSoon = {
      from: openFrom,
      to: addDays(now, 7),
      lines: [...open.map((l) => lineOf(l, essentials)), ...projectOpen].sort((x, y) => x.plannedDate.localeCompare(y.plannedDate) || x.label.localeCompare(y.label)),
      lateCount: open.filter((l) => l.status === 'late').length + projectOpen.filter((l) => l.status === 'late').length,
      projectCount: projectOpen.length,
    };

    return {
      context: reads.contextOf(b),
      lifeProject: {
        coreProjectId: comp.coreProjectId,
        title: core?.title ?? 'Projet de vie',
        description: core?.description ?? null,
        budgetId: comp.budgetId,
        patrimoineId: comp.patrimoineId,
        compositionId: comp.id,
      },
      pilot: { volets: volets.map((x) => ({ key: x.key ?? null, label: x.label, health: x.health, healthLabel: x.healthLabel, alert: x.alert })), counts },
      cycle: cycleBlock,
      natures: { indispensable, courante },
      projects: projectsBlock,
      results: resultsBlock,
      patrimoine: patrimoineBlock,
      budgetType: budgetTypeBlock,
      directives: {
        savingsCents: directives.savings?.valueCents ?? null,
        provisionsCents: directives.provisions?.valueCents ?? null,
        availableCents: directives.available?.valueCents ?? null,
        weeklyCents: directives.weekly?.valueCents ?? null,
      },
      dueSoon,
      // Le parcours du cycle (cinq étapes, leur état et la prochaine à faire) : lu tel quel par les écrans.
      parcours: parcoursOf(
        { cycle: cycleBlock, natures: { indispensable, courante }, projects: projectsBlock, results: resultsBlock, patrimoine: patrimoineBlock, budgetType: budgetTypeBlock, dueSoon },
        { clotureProche: seuilOf(socle.parameters, state, 'clotureProche') },
      ),
      essentials: { parameter: ESSENTIALS_PARAMETER, refs: [...essentials], labels: chargeCenters.filter((c) => essentials.has(c.ref)).map((c) => c.label) },
    };
  }

  return { lifeManagement };
}
