// Gestion du projet de vie : lecture de pilotage du projet unique du user, celui qui englobe tous les autres.
// Six volets : le cycle en cours (budget de la période cyclique), les charges indispensables, les charges
// courantes (la vie de tous les jours, hors projet précis), les projets de la vie financés, les résultats des
// cycles et l'objectif d'excédent, le patrimoine qui s'accumule.
// Lecture seule. Chaque montant vient des métriques administrées (mêmes chiffres que le tableau de bord) ou des
// lignes du registre (`budgetLines`) : Σ dépensé des natures + charges des projets = « Dépensé » (`bpm.charges`),
// Σ « à payer » des natures = « À payer » (`bpm.resteAPayer`).
// L'usage de l'excédent capitalisé (placements, affectations) n'est pas géré ici : il relève d'un module à venir.
import { inRegime, linkedProjectBudgets } from '../budget/api.mjs';
import { isNearCap } from '../budget/api.mjs';
import { jaugesOf, seuilOf } from '../../socle/seuils.mjs';
import { centerRefOf, essentialRefsOf, ESSENTIALS_PARAMETER, NATURE_LABEL, natureOf } from './natures.mjs';
import { addDays, today } from '../budget/api.mjs';
import { cents } from './format.mjs';
import { calcul } from '../../socle/calc/catalogue/index.mjs';
import { texteDuSite } from '../../socle/rjsf-texte/index.mjs';
import { evaluerDiagnostic } from '../../../../shared/diagnostics.mjs';
import { parcoursOf } from './parcours.mjs';
import {
  atteint, DUE_ELEMENTS, eur, health, HEALTH_LABEL, joursDeLaPeriode, KEYS, lineOf, manqueSurLeBudgetInitial, OPEN,
  pct, RESULT, signed, SURPLUS_USE_NOTE,
} from './life-helpers.mjs';
export { HEALTH_LABEL, SURPLUS_USE_NOTE };


/** Attendu après la clôture : patrimoine à date plus solde attendu, deux chiffres déjà lus (figés à la clôture). */
export const attenduApresCloture = (stock, attendu) => calcul('patrimoine.attenduApresCloture', { stock, attendu });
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
    const essentials = essentialRefsOf(socle, state);
    const jauges = jaugesOf(socle, state);
    // Un cycle atteint son épargne visée à partir de la part réglée (Réglages › Seuils et règles, 100 % d'origine).
    const atteinte = seuilOf(socle.parameters, state, 'epargneAtteinte');
    const { figures } = h.figuresFor(state, userId, KEYS, { periodKey: period?.key });
    const f = (k) => cents(figures[k]?.value);
    const core = state.coreProjects[comp.coreProjectId];
    const pat = state.patrimoines[comp.patrimoineId];
    const v = reads.visionOf(state, comp);
    const closures = h.closuresOf(state, cycle?.id);
    const totals = socle.lecture(state, 'cycles').get(cycle?.id);
    // Chiffres de la page calculés par la base (14-projet-de-vie.sql) : cycle de la période lue, charges par nature
    // et par poste, échéances à traiter.
    const cy = period ? socle.lecture(state, 'vieCycle').get(period.key) ?? null : null;
    const natures = socle.lecture(state, 'vieNatures');
    const aTraiter = socle.lecture(state, 'vieATraiter').get('a-traiter') ?? null;
    const resultats = socle.lecture(state, 'vieResultats');
    const vieProjets = socle.lecture(state, 'vieProjets');

    // ---------- lignes du budget de vie ----------
    const lifeLines = (from, to, by) => budget().budgetLines(state, [comp.budgetId], { from, to, by });
    const planned = period ? lifeLines(period.start, period.end, 'planned').map((l) => reads.decorate(b, l)) : [];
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
        const funded = inRegime(pb, state);
        return { ...lineOf(l, essentials), nature: null, project: { ...l.project, funded, taskTitle: l.taskTitle ?? null } };
      });

    // ---------- volet 1 : cycle en cours ----------
    const expected = f('bpm.soldeAttendu');
    const initialBudgetCents = f('bpm.resultatPrevu');
    const incomes = planned.filter((l) => l.direction === 'income');
    const closure = period ? closures.find((c) => c.periodKey === period.key) ?? null : null;
    const unrealized = planned.filter((l) => !l.settled && l.status === 'unrealized');
    const toCloseCount = cs ? cy?.toCloseCount ?? 0 : 0;
    const cycleBlock = {
      key: 'cycle',
      label: !period || isCurrent ? 'Cycle en cours' : closure ? 'Cycle clôturé' : period.status === 'ended' ? 'Cycle terminé' : 'Cycle consulté',
      reading: !period ? null : isCurrent ? 'current' : closure ? 'closed' : 'ended',
      closedResultCents: closure?.resultCents ?? null,
      status: cs ? 'active' : 'to_configure',
      anchorDay: cycle?.anchorDay ?? null,
      startDate: cycle?.startDate ?? null,
      period: period ? { key: period.key, label: period.label, start: period.start, end: period.end, status: period.status } : null,
      days: period ? joursDeLaPeriode(period.start, period.end, now) : null,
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
            gapToInitialCents: f('bpm.ecartResultat'),
            savingsRatePct: figures['bpm.tauxEpargne']?.value ?? null,
            consumptionPct: figures['bpm.consommationCharges']?.value ?? null,
            projectsPaidCents: f('bpm.chargesProjets'),
            projectsIncomeCents: f('bpm.revenusProjets'),
            incomeCount: cy?.incomeCount ?? 0,
            receivedCount: cy?.receivedCount ?? 0,
            // Reçu − prévu sur les entrées du cycle déjà reçues (facture payée en partie, salaire ajusté…).
            incomeGapCents: cy?.incomeGapCents ?? 0,
            // Réglé d'avance : prévu dans ce cycle, réglé dans un cycle antérieur (déjà dans son résultat).
            advanceReceivedCents: f('bpm.recuAvance'),
            advanceReceivedCount: cy?.advanceReceivedCount ?? 0,
            advancePaidCents: f('bpm.payeAvance'),
            balancedCents: f('bpm.soldeAvecAvances'),
            // Restées sans règlement à la clôture : hors du résultat capitalisé, un règlement tardif compte à sa date réelle.
            unrealizedIncomeCents: cy?.unrealizedIncomeCents ?? 0,
            unrealizedIncomeCount: cy?.unrealizedIncomeCount ?? 0,
            unrealizedChargeCents: cy?.unrealizedChargeCents ?? 0,
            unrealizedChargeCount: cy?.unrealizedChargeCount ?? 0,
            lateIncomeCents: cy?.lateIncomeCents ?? 0,
            lateIncomeCount: cy?.lateIncomeCount ?? 0,
            nextIncome: (() => {
              const n = incomes.filter((l) => ['due', 'pending'].includes(l.status)).sort((x, y) => x.plannedDate.localeCompare(y.plannedDate))[0];
              return n ? lineOf(n, essentials) : null;
            })(),
            incomeLines: incomes.map((l) => lineOf(l, essentials)),
          }
        : null,
    };
    const santeDe = (domaine, propositions) => {
      const diag = evaluerDiagnostic(domaine, propositions);
      return health(diag.ton, diag.texte);
    };
    // Un solde négatif peut venir d'entrées de ce cycle reçues au cycle précédent : le dire plutôt qu'alerter à tort.
    const adv = f('bpm.recuAvance') ?? 0;
    const balanced = f('bpm.soldeAvecAvances');
    const ecartInitial = manqueSurLeBudgetInitial(f('bpm.ecartResultat'), f('bpm.revenusPrevus'));
    Object.assign(
      cycleBlock,
      santeDe('sante.cycle', [
        { cle: 'sante.cycle.aConfigurer', si: !cs, texte: () => texteDuSite('message.sante.cycle.aConfigurer') },
        { cle: 'sante.cycle.negatif', si: Boolean(closure && closure.resultCents < 0), texte: () => texteDuSite('message.sante.cycle.negatif') },
        { cle: 'sante.cycle.nonRealiseesDeux', si: Boolean(closure && unrealized.length && cy?.unrealizedIncomeCount && cy?.unrealizedChargeCount), texte: () => texteDuSite('message.sante.cycle.nonRealiseesDeux', { entrees: cy.unrealizedIncomeCount, montantEntrees: eur(cy.unrealizedIncomeCents), charges: cy.unrealizedChargeCount, montantCharges: eur(cy.unrealizedChargeCents) }) },
        { cle: 'sante.cycle.nonRealiseesEntrees', si: Boolean(closure && unrealized.length && cy?.unrealizedIncomeCount), texte: () => texteDuSite('message.sante.cycle.nonRealiseesEntrees', { nombre: cy.unrealizedIncomeCount, montant: eur(cy.unrealizedIncomeCents) }) },
        { cle: 'sante.cycle.nonRealiseesCharges', si: Boolean(closure && unrealized.length && cy?.unrealizedChargeCount), texte: () => texteDuSite('message.sante.cycle.nonRealiseesCharges', { nombre: cy.unrealizedChargeCount, montant: eur(cy.unrealizedChargeCents) }) },
        { cle: 'sante.cycle.clotureOk', si: Boolean(closure) },
        { cle: 'sante.cycle.soldeAvance', si: expected !== null && expected < 0 && adv > 0 && balanced !== null && balanced >= 0, texte: () => texteDuSite('message.sante.solde.avance', { avance: adv, solde: signed(balanced) }) },
        { cle: 'sante.cycle.soldeNegatifAvance', si: expected !== null && expected < 0 && adv > 0, texte: () => texteDuSite('message.sante.solde.negatifAvance', { avance: adv }) },
        { cle: 'sante.cycle.soldeNegatif', si: expected !== null && expected < 0, texte: () => texteDuSite('message.sante.solde.negatif') },
        { cle: 'sante.cycle.entreesRetard', si: Boolean(cy?.lateIncomeCount), texte: () => texteDuSite('message.sante.entrees.retard', { nombre: cy.lateIncomeCount }) },
        { cle: 'sante.cycle.periodeACloturer', si: !isCurrent && period?.status === 'ended', texte: () => texteDuSite('message.sante.periode.aCloturer') },
        { cle: 'sante.cycle.soldeSousBudget', si: ecartInitial !== null, texte: () => texteDuSite('message.sante.solde.sousBudget', { ecart: ecartInitial }) },
        { cle: 'sante.cycle.ok', si: true },
      ]),
    );

    // ---------- volets 2 et 3 : charges indispensables et courantes ----------
    const chargeCenters = budget().costCentersOf(state, userId).filter((c) => c.direction === 'charge');
    const bt = reads.budgetType(ctx);
    const directives = Object.fromEntries(reads.directives(ctx).items.map((i) => [i.key, i]));
    const totalPaid = f('bpm.charges');

    function natureBlock(n) {
      const isN = (l) => l.direction === 'charge' && natureOf(l, essentials) === n;
      const centers = chargeCenters.filter((c) => essentials.has(c.ref) === (n === 'indispensable'));
      const plannedLines = planned.filter(isN);
      const openLines = plannedLines.filter((l) => OPEN.includes(l.status));
      // Chiffres de la nature et de ses postes : calculés par la base, présentés ici dans l'ordre des postes.
      const t = period ? natures.get(`${period.key}|${n}|`) ?? null : null;
      const parPoste = new Map((period ? natures.par('periodKey', period.key) : []).filter((r) => r.nature === n && r.ref !== null).map((r) => [r.ref, r]));
      const refs = [...new Set([...centers.map((c) => c.ref), ...plannedLines.map(centerRefOf), ...parPoste.keys()])];
      const rows = refs
        .filter((ref) => parPoste.has(ref))
        .map((ref) => {
          const r = parPoste.get(ref);
          const c = chargeCenters.find((x) => x.ref === ref);
          return {
            ref,
            label: c?.label ?? `${ref.replace(/^std:/, '')} (retiré)`,
            paidCents: r.paidCents,
            toPayCents: r.toPayCents,
            plannedCents: r.plannedCents,
            capCents: r.capCents,
            marginCents: r.marginCents,
            over: r.over,
            near: isNearCap(r.capCents, r.engagedCents, jauges),
            lateCount: r.lateCount,
            lineCount: r.lineCount,
          };
        });
      const overCount = t?.overCount ?? 0;
      const nearCap = rows.some((r) => r.capCents !== null && r.near);
      const paidCents = t?.paidCents ?? 0;
      const plannedCents = t?.plannedCents ?? 0;
      const next = openLines.filter((l) => ['due', 'pending'].includes(l.status)).sort((x, y) => x.plannedDate.localeCompare(y.plannedDate))[0] ?? null;
      const block = {
        key: n,
        label: NATURE_LABEL[n],
        centers: centers.map((c) => ({ ref: c.ref, label: c.label })),
        paidCents,
        toPayCents: t?.toPayCents ?? 0,
        plannedCents,
        consumedPct: pct(paidCents, plannedCents),
        // Ce qui explique Prévu ≠ Réglé + Reste : montants réglés différents du prévu, règlements d'échéances d'autres cycles.
        realizationGapCents: t?.realizationGapCents ?? 0,
        otherCyclePaidCents: t?.otherCyclePaidCents ?? 0,
        shareOfPaidPct: pct(paidCents, totalPaid),
        lateCents: t?.lateCents ?? 0,
        lateCount: t?.lateCount ?? 0,
        dueTodayCount: t?.dueTodayCount ?? 0,
        settledCount: t?.settledCount ?? 0,
        lineCount: t?.lineCount ?? 0,
        capCents: t?.capCents ?? null,
        marginCents: t?.marginCents ?? null,
        overCount,
        monthlyAverageCents: natures.get(`moyenne|${n}`)?.monthlyAverageCents ?? 0,
        next: next ? lineOf(next, essentials) : null,
        rows,
        lines: plannedLines.map((l) => lineOf(l, essentials)),
      };
      if (n === 'indispensable') {
        return {
          ...block,
          ...santeDe('sante.indispensables', [
            { cle: 'sante.indispensables.sansPeriode', si: !period, texte: () => texteDuSite('message.sante.indispensables.sansPeriode') },
            { cle: 'sante.indispensables.retard', si: Boolean(block.lateCount), texte: () => texteDuSite('message.sante.indispensables.retard', { nombre: block.lateCount }) },
            { cle: 'sante.indispensables.plafondDepasse', si: Boolean(overCount && isCurrent), texte: () => texteDuSite('message.sante.indispensables.plafondDepasse', { nombre: overCount }) },
            { cle: 'sante.indispensables.plafondDepassePeriode', si: Boolean(overCount && !isCurrent), texte: () => texteDuSite('message.sante.indispensables.plafondDepassePeriode', { nombre: overCount }) },
            { cle: 'sante.indispensables.aujourdhui', si: Boolean(block.dueTodayCount), texte: () => texteDuSite('message.sante.indispensables.aujourdhui', { nombre: block.dueTodayCount }) },
            { cle: 'sante.indispensables.plafond', si: nearCap, texte: () => texteDuSite('message.sante.indispensables.plafond') },
            { cle: 'sante.indispensables.aucune', si: !plannedLines.length && !paidCents, texte: () => texteDuSite('message.sante.indispensables.aucune') },
            { cle: 'sante.indispensables.ok', si: true },
          ]),
        };
      }
      if (!period) {
        return {
          ...block,
          ...santeDe('sante.courantes', [
            { cle: 'sante.courantes.sansPeriode', si: true, texte: () => texteDuSite('message.sante.indispensables.sansPeriode') },
          ]),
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
        ...santeDe('sante.courantes', [
          { cle: 'sante.courantes.plafondDepasse', si: Boolean(overCount && isCurrent), texte: () => texteDuSite('message.sante.courantes.plafondDepasse', { nombre: overCount }) },
          { cle: 'sante.courantes.plafondDepassePeriode', si: Boolean(overCount && !isCurrent), texte: () => texteDuSite('message.sante.courantes.plafondDepassePeriode', { nombre: overCount }) },
          { cle: 'sante.courantes.retard', si: Boolean(block.lateCount), texte: () => texteDuSite('message.sante.courantes.retard', { nombre: block.lateCount }) },
          { cle: 'sante.courantes.disponible', si: available?.valueCents !== null && available?.valueCents !== undefined && available.valueCents < 0, texte: () => texteDuSite('message.sante.courantes.disponible') },
          { cle: 'sante.courantes.plafond', si: nearCap, texte: () => texteDuSite('message.sante.courantes.plafond') },
          { cle: 'sante.courantes.ok', si: true },
        ]),
      };
    }

    const indispensable = natureBlock('indispensable');
    const courante = natureBlock('courante');

    // ---------- volet 4 : projets de la vie financés ----------
    const ov = projects.overview(ctx);
    // Les décisions et enveloppes sont pilotées aujourd'hui ; le réglé de chaque projet,
    // comme le total du volet, doit suivre la période consultée dans cette page.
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
      periodPaidCents: period ? vieProjets.get(`${period.key}|${p.budget.budgetId}`)?.periodPaidCents ?? 0 : null,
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
      paidFromWealthCents: vieProjets.get(`patrimoine|${comp.budgetId}`)?.paidFromWealthCents ?? 0,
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
      ...santeDe('sante.projets', [
        { cle: 'sante.projets.decisions', si: Boolean(life.pendingRequests.length || taskRequests.length), texte: () => texteDuSite('message.sante.projets.decisions', { nombre: life.pendingRequests.length + taskRequests.length }) },
        { cle: 'sante.projets.aFacturer', si: Boolean(life.billable.length), texte: () => texteDuSite('message.sante.projets.aFacturer', { nombre: life.billable.length }) },
        { cle: 'sante.projets.deficit', si: Boolean(life.deficitCount), texte: () => texteDuSite('message.sante.projets.deficit', { nombre: life.deficitCount }) },
        { cle: 'sante.projets.sansBudget', si: Boolean(unfundedCount), texte: () => texteDuSite('message.sante.projets.sansBudget', { nombre: unfundedCount }) },
        { cle: 'sante.projets.ok', si: true },
      ]),
    };

    // ---------- volet 5 : résultats des cycles et objectif d'excédent ----------
    const surplus = reads.surplusProgress(b, v);
    const targetOf = (key) => (surplus && key >= surplus.startKey ? surplus.perPeriodCents : v.savingsTargetCents ?? null);
    // Un cycle clos se juge sur l'épargne visée figée à sa clôture (hors objectif d'excédent, qui a son propre plan) :
    // la base rend l'épargne visée de chaque clôture et si elle est atteinte, puis les totaux de la liaison.
    const rows = closures
      .map((c) => {
        const r = resultats.get(c.id);
        return { closureId: c.id, idCycle: c.idCycle ?? null, periodKey: c.periodKey, periodLabel: c.periodLabel ?? c.periodKey, periodStart: c.periodStart, periodEnd: c.periodEnd, resultCents: c.resultCents, closedAt: c.createdAt, targetCents: r?.targetCents ?? null, meetsTarget: r?.meetsTarget ?? null };
      })
      .reverse();
    const tot = resultats.get(`total|${cycle?.id}`) ?? null;
    const best = totals ? rows.find(r => r.resultCents === totals.bestCents) ?? null : null;
    const worst = totals ? rows.find(r => r.resultCents === totals.worstCents) ?? null : null;
    // Plan de l'objectif d'excédent : calculé par la base avec sa progression (objectif à date, reste, requis…).
    const plan = surplus ? (({ plan: p, ...rest }) => ({ ...rest, ...p }))(surplus) : null;
    const currentTarget = period ? targetOf(period.key) : null;
    const closing = cs && cs.firstOpen.status === 'ended' ? h.closingOf(state, userId, cs.firstOpen, cs) : null;
    const last = rows[0] ?? null;
    const resultsBlock = {
      key: 'resultats',
      label: 'Résultats des cycles',
      rows,
      count: rows.length,
      positiveCount: totals?.positiveCount ?? 0,
      negativeCount: totals?.negativeCount ?? 0,
      zeroCount: totals?.zeroCount ?? 0,
      metCount: tot?.metCount ?? 0,
      totalCents: tot?.totalCents ?? 0,
      averageCents: tot?.averageCents ?? null,
      best,
      worst,
      last,
      savingsTargetCents: v.savingsTargetCents,
      surplus: plan,
      current: period ? { periodKey: period.key, expectedCents: expected, targetCents: currentTarget, meetsTarget: currentTarget === null || expected === null ? null : atteint(expected, currentTarget, atteinte) } : null,
      toCloseCount,
      firstOpen: cs ? { key: cs.firstOpen.key, label: cs.firstOpen.label, start: cs.firstOpen.start, end: cs.firstOpen.end, status: cs.firstOpen.status } : null,
      closing,
      surplusUseNote: SURPLUS_USE_NOTE,
      ...santeDe('sante.resultats', [
        { cle: 'sante.resultats.aCloturer', si: Boolean(toCloseCount), texte: () => texteDuSite('message.sante.resultats.aCloturer', { nombre: toCloseCount }) },
        { cle: 'sante.resultats.retard', si: Boolean(plan && !plan.onTrack), texte: () => texteDuSite('message.sante.resultats.retard') },
        { cle: 'sante.resultats.dernierNegatif', si: Boolean(last && last.resultCents < 0), texte: () => texteDuSite('message.sante.resultats.dernierNegatif') },
        { cle: 'sante.resultats.sansObjectifClosNegatifs', si: Boolean(!plan && v.savingsTargetCents === null && rows.length && totals?.negativeCount), texte: () => texteDuSite('message.sante.resultats.sansObjectifClosNegatifs', { nombre: rows.length, cumul: signed(totals?.cumulativeCents ?? 0), negatifs: totals.negativeCount }) },
        { cle: 'sante.resultats.sansObjectifClos', si: Boolean(!plan && v.savingsTargetCents === null && rows.length), texte: () => texteDuSite('message.sante.resultats.sansObjectifClos', { nombre: rows.length, cumul: signed(totals?.cumulativeCents ?? 0) }) },
        { cle: 'sante.resultats.sansObjectif', si: Boolean(!plan && v.savingsTargetCents === null), texte: () => texteDuSite('message.sante.resultats.sansObjectif') },
        { cle: 'sante.resultats.ok', si: true },
      ]),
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
      // Deux chiffres enregistrés à la clôture pour une période close (stock et solde attendu) : la somme suit ces
      // valeurs figées, elle reste au moteur des chiffres jusqu'à ce que les chiffres enregistrés passent en base.
      expectedAfterCents: attenduApresCloture(stock, expected),
      objectiveCents: pat.objectiveCents ?? null,
      progressPct: figures['bpm.progressionObjectif']?.value ?? null,
      remainingCents: pat.objectiveCents === null || pat.objectiveCents === undefined ? null : f('bpm.resteObjectif'),
      openingStockCents: pat.openingStockCents ?? null,
      openingDate: pat.openingDate ?? null,
      capitalizedCents: totals?.cumulativeCents ?? 0,
      capitalizationCount: closures.length,
      // Ce que les projets financés par le patrimoine ont prélevé (revenus de leurs tâches déduits) : l'entrée
      // `projets.prelevementsCumules` du patrimoine à date, lue telle que la formule l'a employée.
      wealthChargeCents: cents(figures['bpm.patrimoineDisponible']?.inputs?.find((i) => i.name === 'projets.prelevementsCumules')?.value ?? null),
      surplusUseNote: SURPLUS_USE_NOTE,
      ...santeDe('sante.patrimoine', [
        { cle: 'sante.patrimoine.sansStock', si: stock === null, texte: () => texteDuSite('message.sante.patrimoine.sansStock') },
        // Patrimoine négatif : une simple information (modèle du 10/12/2026), jamais une alerte : l'appli constate.
        { cle: 'sante.patrimoine.negatif', si: stock < 0, texte: () => texteDuSite('message.sante.patrimoine.negatif') },
        { cle: 'sante.patrimoine.baisseCloture', si: Boolean(effect !== null && effect < 0 && closure), texte: () => texteDuSite('message.sante.patrimoine.baisseCloture') },
        { cle: 'sante.patrimoine.baisseEnCours', si: Boolean(effect !== null && effect < 0 && !closure), texte: () => texteDuSite('message.sante.patrimoine.baisseEnCours') },
        { cle: 'sante.patrimoine.sansObjectif', si: pat.objectiveCents === null || pat.objectiveCents === undefined, texte: () => texteDuSite('message.sante.patrimoine.sansObjectif') },
        { cle: 'sante.patrimoine.ok', si: true },
      ]),
    };

    const volets = [cycleBlock, indispensable, courante, projectsBlock, resultsBlock, patrimoineBlock];
    const counts = Object.fromEntries(['ok', 'watch', 'alert', 'unknown'].map((k) => [k, volets.filter((x) => x.health === k).length]));

    const budgetTypeBlock = {
      empty: bt.empty,
      averageIncomeCents: bt.averageIncomeCents,
      averageChargeCents: bt.averageChargeCents,
      averageNetCents: bt.averageNetCents,
      byNature: { indispensable: indispensable.monthlyAverageCents, courante: courante.monthlyAverageCents },
    };
    // Le calendrier ajoute des occurrences virtuelles et les projets à la file du budget de vie.
    const dueLines = [...open.map(l => lineOf(l, essentials)), ...projectOpen];
    const dueSoon = {
      incomeCount: aTraiter?.incomeCount ?? 0, chargeCount: aTraiter?.chargeCount ?? 0,
      incomeCents: aTraiter?.incomeCents ?? 0, chargeCents: aTraiter?.chargeCents ?? 0,
      from: openFrom,
      to: addDays(now, 7),
      lines: dueLines.sort((x, y) => x.plannedDate.localeCompare(y.plannedDate) || x.label.localeCompare(y.label)),
      lateCount: aTraiter?.lateCount ?? 0,
      projectCount: aTraiter?.projectCount ?? 0,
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
