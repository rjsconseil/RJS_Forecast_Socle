// Lectures BPM — historique et impact, budget type, échéances, événements et directives, vision et projection,
// aperçu d'une saisie (aucune mutation).
import { fail } from '../../socle/errors.mjs';
import { entierBorne, entierBorneArrondi, isCalendarDate, nombreDAdresse, oneOf } from '../../socle/validation.mjs';
import { anneeDe } from '../../socle/clock.mjs';
import { CADENCES, PER_YEAR, monthlyAverageCents } from '../budget/api.mjs';
import { addDays, today, periodContaining, periodByIndex } from '../budget/api.mjs';
import { percent } from '../patrimoine/api.mjs';
import { projectFundingSource } from '../budget/api.mjs';
import { cents, sum } from './format.mjs';
import { RESULT, queryMoney } from './reads-shared.mjs';
import { agregat, calcul } from '../../socle/calc/catalogue/index.mjs';
import { seuilEnVigueur } from '../../socle/seuils.mjs';
import { idCycleOf } from './cycle-ids.mjs';
import { clePaiements } from './lectures.mjs';

/** `h` : outils du module BPM ; `kit` : contexte commun des lectures (reads.mjs). */
export function createOutlookReads(socle, h, kit) {
  const { om, metrics } = socle;
  const { budget, base, contextOf, decorate, summary } = kit;

  // ---------- historique et impact ----------

  function history(ctx, { before, limit = 6 } = {}) {
    const b = base(ctx);
    if (!b.cs) return { context: contextOf(b), rows: [], total: 0, nextBefore: null };
    const page = b.cs.page({ before: nombreDAdresse(before, undefined), limit: entierBorne(limit, 6, 1, 120) });
    const rows = page.periods.map((p) => {
      const { figures } = h.figuresFor(b.state, b.userId, ['bpm.revenus', 'bpm.charges', RESULT, 'bpm.patrimoineFinPeriode', 'bpm.soldeAttendu'], { periodKey: p.key });
      const c = p.closureId ? b.state.closures[p.closureId] : null;
      return {
        periodKey: p.key,
        index: p.index,
        label: p.label,
        start: p.start,
        end: p.end,
        status: p.status,
        recorded: !!c,
        receivedCents: cents(figures['bpm.revenus'].value),
        spentCents: cents(figures['bpm.charges'].value),
        netCents: cents(figures[RESULT].value),
        expectedCents: c ? null : cents(figures['bpm.soldeAttendu'].value),
        patrimoineCents: cents(figures['bpm.patrimoineFinPeriode'].value),
        patrimoineKind: c ? 'après clôture (enregistré)' : 'estimation',
        capitalizedCents: c ? c.resultCents : null,
        closureId: c?.id ?? null,
      };
    });
    return { context: contextOf(b), rows, total: page.total, nextBefore: page.nextBefore };
  }

  function impact(ctx, { period } = {}) {
    const b = base(ctx, { periodKey: period });
    if (!b.period) fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période à lire.', { field: 'period' });
    const { start, end } = b.period;
    const rows = b.budgets.map((x) => {
      const payment = socle.lecture(b.state, 'payments').get(clePaiements(b.cycle?.id, x.id, start, end));
      const real = payment ? null : budget().budgetLines(b.state, [x.id], { from: start, to: end, by: 'realized' });
      const plan = budget().budgetLines(b.state, [x.id], { from: start, to: end, by: 'planned' }).filter((l) => !l.settled);
      const inc = payment?.receivedCents ?? sum(real.filter((l) => l.direction === 'income'), (l) => l.realizedCents);
      const chg = payment?.spentCents ?? sum(real.filter((l) => l.direction === 'charge'), (l) => l.realizedCents);
      const toRec = sum(plan.filter((l) => l.direction === 'income'), (l) => l.plannedCents);
      const toPay = sum(plan.filter((l) => l.direction === 'charge'), (l) => l.plannedCents);
      return { budgetId: x.id, name: x.name, role: x.role, receivedCents: inc, spentCents: chg, netCents: payment?.netCents ?? (inc - chg), toReceiveCents: toRec, toPayCents: toPay, expectedNetCents: inc - chg + toRec - toPay };
    });
    return {
      context: contextOf(b, 'consolidated'),
      rows,
      consolidated: { status: 'not-defined', reason: 'Financement père/enfants non défini (choix ouvert) : chaque Budget est présenté une fois, sans total consolidé.' },
    };
  }

  // ---------- budget type, échéances, événements, directives ----------

  function settledInCycle(b, r) {
    if (!b.period) return [];
    const { start, end } = b.period;
    return (r.settlementIds ?? [])
      .map((id) => b.state.operations[id])
      .filter((o) => o?.status === 'realized' && (o.accountingDate ?? o.realizedDate) >= start && (o.accountingDate ?? o.realizedDate) <= end)
      .map((o) => ({ operationId: o.id, label: o.label, occurrenceDate: o.occurrenceDate, realizedDate: o.realizedDate, realizedCents: o.realizedAmountCents }))
      .sort((x, y) => x.occurrenceDate.localeCompare(y.occurrenceDate));
  }

  /** Opérations récurrentes actives du budget de vie et leurs moyennes mensuelles (source des chiffres du budget récurrent). */
  function recurringAverages(ctx) {
    const b = base(ctx);
    const { recs, incomeCents, chargeCents } = budget().recurringAveragesOf(b.state, b.userId, b.comp.budgetId);
    const lines = recs.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((r) => budget().recurrenceView(b.state, r));
    return { b, recs: lines, incomeCents, chargeCents };
  }

  function budgetType(ctx) {
    const { b, recs, incomeCents, chargeCents } = recurringAverages(ctx);
    // Les trois chiffres passent par le moteur (Réglage du site › Calculs de base) : même valeur, formule réglable.
    const f = h.figuresFor(b.state, b.userId, ['bpm.entreesType', 'bpm.chargesType', 'bpm.soldeType'], {}).figures;
    const centsOf = (k, fallback) => (f[k]?.value === null || f[k]?.value === undefined ? fallback : Math.round(f[k].value * 100));
    const income = centsOf('bpm.entreesType', incomeCents);
    const charge = centsOf('bpm.chargesType', chargeCents);
    return {
      context: contextOf(b),
      label: 'Moyennes mensuelles des opérations récurrentes actives (une moyenne ne remplace pas les échéances réelles)',
      // Échéances déjà réglées qui comptent dans le cycle en cours (date comptable, à défaut date de règlement) :
      // la page peut proposer de les corriger avec la ligne (`alsoSettled` de la modification).
      lines: recs.map((r) => ({ ...r, monthlyAverageCents: socle.lecture(b.state, 'monthly').get(r.id)?.monthlyAverageCents ?? monthlyAverageCents(r.amountCents, r.cadence), settledInCycle: settledInCycle(b, r) })),
      averageIncomeCents: income,
      averageChargeCents: charge,
      averageNetCents: centsOf('bpm.soldeType', income - charge),
      empty: recs.length === 0,
    };
  }

  function due(ctx) {
    const b = base(ctx);
    const now = today();
    // Les échéances non réglées des périodes closes (douze derniers mois) restent visibles, à part :
    // elles ne comptent pas dans le solde net à traiter, qui ne porte que sur les périodes ouvertes.
    const open = b.cs ? b.cs.firstOpen.start : addDays(now, -366);
    const from = open < addDays(now, -366) ? open : addDays(now, -366);
    const lines = budget()
      .budgetLines(b.state, b.budgets.map((x) => x.id), { from: from < addDays(now, -730) ? addDays(now, -730) : from, to: now, by: 'planned' })
      .filter((l) => !l.settled)
      .map((l) => decorate(b, l));
    const pending = lines.filter((l) => l.status !== 'unrealized');
    const unrealized = lines.filter((l) => l.status === 'unrealized');
    return {
      context: contextOf(b, 'consolidated'),
      lines,
      totalCents: agregat('budget.soldePrevu', pending),
      unrealizedCount: unrealized.length,
      unrealizedNetCents: agregat('budget.nonRealiseSigne', unrealized),
    };
  }

  const visionOf = (state, comp) => ({ ...socle.modules.patrimoine.projectionSettingsOf(state, comp.patrimoineId), ...socle.modules.budget.objectivesOf(state, comp.budgetId) });
  const goalsOf = (state, userId) => socle.modules.patrimoine.goalsOf(state, userId);
  function events(ctx) {
    const b = base(ctx);
    const v = visionOf(b.state, b.comp);
    const now = today();
    return {
      context: contextOf(b),
      assumptions: [`Inflation ${v.inflationPct} % par an (${v.inflationSource})`, 'Provision = coût futur ÷ périodes mensuelles restantes'],
      rows: socle.modules.patrimoine.goalProvisions(goalsOf(b.state, b.userId), v.inflationPct, now),
    };
  }

  function surplusProgress(b, v) {
    if (!v.surplus) return null;
    return socle.modules.budget.surplusProgress(b.state, b.comp.budgetId, b.cycle?.id);
  }

  function directives(ctx) {
    const s = summary(ctx);
    const b = base(ctx);
    const v = visionOf(b.state, b.comp);
    const ev = events(ctx);
    const surplus = surplusProgress(b, v);
    const caps = Object.values(b.state.budgets[b.comp.budgetId].capsCents ?? {});
    const expected = s.figures['bpm.soldeAttendu'].valueCents;
    const savings = surplus ? surplus.perPeriodCents : v.savingsTargetCents;
    const provisions = agregat('cycle.provisionsDesObjectifs', ev.rows);
    const available = calcul('cycle.disponibleDeLaPeriode', { attendu: expected, epargne: savings, provisions });
    const end = s.context.period?.end;
    const daysLeft = end ? Math.max(1, Math.round((Date.parse(end) - Date.parse(today())) / 86400000) + 1) : null;
    const weeks = daysLeft ? Math.max(1, Math.ceil(daysLeft / 7)) : null;
    const item = (key, label, value, reason, assumptions) => ({ key, label, valueCents: value, computable: value !== null, reason: value === null ? reason : null, assumptions });
    return {
      context: s.context,
      items: [
        item('savings', 'Épargne nécessaire par période', savings ?? null, 'Aucun objectif d’excédent ni épargne visée renseignés', surplus ? [`Objectif d’excédent ${surplus.targetCents / 100} € sur ${surplus.periods} périodes`] : ['Épargne visée saisie']),
        item('provisions', 'Provisions indicatives par période', provisions, null, ev.assumptions),
        item('cap', 'Plafond de dépenses (somme des plafonds)', caps.length ? agregat('cycle.sommeDesPlafonds', caps) : null, 'Aucun plafond par centre renseigné', ['Plafonds facultatifs par centre']),
        item('available', 'Disponible sur la période', available, expected === null ? 'Solde attendu inconnu' : 'Épargne nécessaire inconnue', ['Disponible = solde attendu − épargne nécessaire − provisions']),
        item('weekly', 'Montant indicatif par semaine', calcul('cycle.disponibleParSemaine', { disponible: available, semaines: weeks }), 'Disponible non calculable', [`${weeks ?? '?'} semaine(s) restantes dans la période`]),
      ],
      // Le plan de l'objectif d'excédent est lu par la page projet de vie ; la page des directives garde sa forme.
      surplus: surplus && Object.fromEntries(Object.entries(surplus).filter(([k]) => k !== 'plan')),
    };
  }

  // ---------- projection et simulation ----------

  function savingsProjection(b, v, { horizonYears, ratePct, inflationPct }) {
    const last = h.closuresOf(b.state, b.cycle?.id).at(-1);
    const patrimoine = b.state.patrimoines[b.comp.patrimoineId];
    const startDate = last?.periodEnd ?? patrimoine.openingDate ?? today();
    let startCents = patrimoine.openingStockCents ?? null;
    const anchor = b.cycle?.anchorDay ?? 1;
    // Le cycle d'où part la projection : celui qui suit le dernier cycle clos (sinon le premier). Son point de départ est
    // le chiffre « Point de départ du cycle » (bpm.patrimoineConstitue), le même que partout ailleurs.
    const startPeriod = last ? periodByIndex(periodContaining(last.periodStart, anchor).index + 1, anchor) : b.cs?.first ?? null;
    const startIdCycle = startPeriod && b.cycle ? idCycleOf(b.state, b.cycle, startPeriod) : null;
    if (last) {
      const next = startPeriod && b.cs?.find(startPeriod.key);
      const departure = next ? metrics.evaluate(h.metricContext(b.state, b.userId, { periodKey: next.key }), 'bpm.patrimoineConstitue').value : null;
      const accounting = h.metricContext(b.state, b.userId, { periodKey: last.periodKey });
      startCents = departure !== null ? cents(departure) : last.bilan?.patrimoine?.stockAfterCents ??
        cents(metrics.evaluate({ ...accounting, asOf: startDate }, 'bpm.patrimoineDisponible').value);
    }
    const startingPeriod = periodContaining(startDate, anchor);
    const first = Math.max(startingPeriod.index, b.cs?.first.index ?? startingPeriod.index);
    const checkpoints = [startDate];
    for (let year = 1; year <= horizonYears; year++) {
      const ymd = `${anneeDe(startDate) + year}${startDate.slice(4)}`;
      checkpoints.push(last ? periodByIndex(startingPeriod.index + 12 * year, anchor).end
        : isCalendarDate(ymd) ? ymd : ymd.slice(0, -2) + '28');
    }
    const cycleEnds = [];
    for (let index = first; ; index++) {
      const { end } = periodByIndex(index, anchor);
      if (end > checkpoints.at(-1)) break;
      if (end > startDate) cycleEnds.push(end);
    }
    return {
      basis: 'savings-goal', horizonYears, ratePct: ratePct ?? 0, inflationPct, inflationSource: v.inflationSource,
      contributionCents: v.savingsTargetCents, contributionSource: 'Objectif d’épargne', cadence: 'monthly', perYear: 12,
      startCents, startDate, startPeriodKey: last?.periodKey ?? null, startIdCycle,
      stockReason: startCents === null ? 'Patrimoine de départ à renseigner.' : null,
      timeline: { startDate, cycleEnds, checkpoints },
    };
  }

  function hypotheses(b, q = {}) {
    const v = visionOf(b.state, b.comp);
    const horizonYears = entierBorneArrondi(q.horizon, v.horizonYears, seuilEnVigueur('borneHorizon').min, seuilEnVigueur('borneHorizon').max);
    const ratePct = q.rate !== undefined && q.rate !== '' ? percent('rate', q.rate, seuilEnVigueur('borneRendement')) : v.annualReturnPct;
    const inflationPct = q.inflation !== undefined && q.inflation !== '' ? percent('inflation', q.inflation, seuilEnVigueur('borneInflation')) : v.inflationPct;
    if (q.basis === 'savings-goal') return savingsProjection(b, v, { horizonYears, ratePct, inflationPct });
    const stock = metrics.evaluate(h.metricContext(b.state, b.userId, {}), 'bpm.patrimoineDisponible');
    let contributionCents = v.contributionCents;
    let contributionSource = 'Apport saisi';
    let cadence = v.contributionCadence ?? 'monthly';
    if (q.contribution !== undefined && q.contribution !== '') {
      contributionCents = queryMoney('contribution', q.contribution, { signed: true });
      contributionSource = 'Apport de la simulation';
    } else if (contributionCents === null) {
      const bt = budgetType({ userId: b.userId });
      contributionCents = bt.empty ? 0 : bt.averageNetCents;
      contributionSource = bt.empty ? 'Aucun apport : budget type vide' : 'Moyenne mensuelle du budget type';
      cadence = 'monthly';
    }
    return { horizonYears, ratePct, inflationPct, inflationSource: v.inflationSource, contributionCents, contributionSource, cadence, perYear: PER_YEAR[cadence], startCents: cents(stock.value), stockReason: stock.unavailableReason ?? null };
  }

  function projection(ctx, q = {}) {
    const b = base(ctx);
    const { timeline, ...hy } = hypotheses(b, q);
    const goals = goalsOf(b.state, b.userId).map((g) => ({ id: g.id, label: g.label, type: g.type, date: g.date, targetTodayCents: g.targetTodayCents }));
    const startYear = anneeDe(hy.startDate ?? today());
    // Cibles en euros actuels : somme des montants visés, servie même sans projection possible.
    const goalsTargetTodayCents = agregat('patrimoine.ciblesDesObjectifs', goals);
    if (hy.contributionCents === null || hy.ratePct === null) {
      const reason = hy.contributionCents === null ? 'Fixez votre objectif d’épargne par cycle pour calculer la projection.' : 'Rendement annuel à renseigner dans les hypothèses de projection.';
      return { context: contextOf(b), hypotheses: hy, status: 'missing-hypothesis', reason, reasonTarget: { kind: 'page', page: 'objectif' }, rows: [], goals: [], goalsTargetTodayCents };
    }
    const extraCents = q.extra !== undefined && q.extra !== '' ? queryMoney('extra', q.extra, { signed: true }) : 0;
    const run = (contribution) => socle.modules.patrimoine.project({ startCents: hy.startCents, startYear, horizonYears: hy.horizonYears, ratePct: hy.ratePct, inflationPct: hy.inflationPct, contributionCents: contribution, perYear: hy.perYear, goals, timeline });
    const result = run(hy.contributionCents + extraCents);
    const out = { context: contextOf(b), hypotheses: { ...hy, extraCents, proposedContributionCents: (hy.contributionCents ?? 0) + extraCents }, label: 'Estimation', ...result, goalsTargetTodayCents };
    if (extraCents) {
      const baseline = run(hy.contributionCents);
      out.baseline = { rows: baseline.rows, keyFigures: baseline.keyFigures };
      out.difference = result.rows.map((r, i) => ({ year: r.year, nominalCents: r.nominalCents - baseline.rows[i].nominalCents, realCents: r.realCents - baseline.rows[i].realCents }));
    }
    // Comparaison des apports : moyenne réelle des clôtures (≥ 2), mêmes autres hypothèses.
    const closures = h.closuresOf(b.state, b.cycle?.id);
    if (closures.length >= 2 && hy.contributionSource !== 'Moyenne réelle des clôtures') {
      const avg = Math.round(sum(closures, (c) => c.resultCents) / closures.length);
      const alt = timeline ? run(avg) : socle.modules.patrimoine.project({ startCents: hy.startCents, startYear, horizonYears: hy.horizonYears, ratePct: hy.ratePct, inflationPct: hy.inflationPct, contributionCents: avg, perYear: 12, goals });
      out.comparison = { label: 'Apport fondé sur la moyenne réelle des clôtures', contributionCents: avg, closures: closures.length, rows: alt.rows, keyFigures: alt.keyFigures };
    } else {
      out.comparison = { label: 'Comparaison indisponible', reason: 'Au moins deux clôtures sont nécessaires.' };
    }
    return out;
  }

  // ---------- aperçu d'une saisie (aucune mutation) ----------

  /** Même constructeur Budget que l'écriture, sur une copie de l'état, puis mêmes métriques que la synthèse (audit ARCH-01). */
  async function previewEntry(ctx, input = {}) {
    let b = base(ctx);
    const cadence = oneOf('cadence', input.cadence, ['once', ...CADENCES], 'once');
    const entry = { ...input, label: input.label || 'Aperçu', budgetId: input.budgetId || b.comp.budgetId };
    const { draft } = await om.simulate('previewEntry', ctx, entry, (tx) => (cadence === 'once' ? budget().buildOperation(tx, entry) : budget().buildRecurrence(tx, entry)));
    const project = b.state.budgets[entry.budgetId];
    const source = project?.role === 'standard' ? projectFundingSource(entry, project) : 'cycle';
    const accountingDate = input.accountingDate || input.realizedDate || input.date || input.firstDate;
    // Une validation d'octobre doit montrer octobre, même si le formulaire est ouvert en novembre.
    if (cadence === 'once' && source === 'cycle' && b.cycle?.state === 'active' && accountingDate && accountingDate <= today()) {
      const target = periodContaining(accountingDate, b.cycle.anchorDay);
      if (b.cs.find(target.key)) b = base(ctx, { periodKey: target.key });
    }
    if (!b.period && source !== 'patrimoine') fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période pour l’aperçu.');
    const keys = ['bpm.soldeAttendu', RESULT, 'bpm.patrimoineDisponible'];
    const read = (state) => {
      const { figures } = h.figuresFor(state, b.userId, keys, { periodKey: b.period?.key });
      const [expectedCents, netCents, stock] = keys.map((k) => cents(figures[k].value));
      return { netCents, expectedCents, stockCents: stock, stockEstimateCents: stock === null || expectedCents === null ? null : stock + expectedCents };
    };
    const before = read(b.state);
    return {
      context: contextOf(b),
      mutation: false,
      source,
      accountingDate,
      before,
      after: read(draft),
      note: before.stockEstimateCents === null && before.expectedCents !== null ? 'Stock à renseigner : estimation du Patrimoine non calculable.' : null,
    };
  }

  return { history, impact, budgetType, recurringAverages, due, visionOf, goalsOf, events, surplusProgress, directives, projection, previewEntry };
}
