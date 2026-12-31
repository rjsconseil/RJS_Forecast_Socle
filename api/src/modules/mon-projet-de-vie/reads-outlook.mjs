// Lectures BPM — historique et impact, budget type, échéances, événements et directives, vision et projection,
// aperçu d'une saisie (aucune mutation).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { entierBorne, entierBorneArrondi, isCalendarDate, nombreDAdresse, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { anneeDe, joursRestants } from '../../../../m_moteur/api/m_clock.mjs';
import { CADENCES, PER_YEAR, monthlyAverageCents } from '../budget/api.mjs';
import { addDays, idCycleOf, today, periodContaining, periodByIndex } from '../budget/api.mjs';
import { openingStockCentsOf, percent } from '../patrimoine/api.mjs';
import { budgetOfEnvelope, operationAccountingDateOf, operationRealizedDateOf, projectFundingSource } from '../budget/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { cents, euros, plural } from './format.mjs';
import { RESULT, queryMoney } from './reads-shared.mjs';
import { agregat, calcul } from '../../produit/calculs/index.mjs';
import { seuilEnVigueur } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { cleImpact } from './lectures.mjs';

/**
 * Repères de dépense de la période (directives) à partir de chiffres déjà connus : provisions des objectifs datés
 * (cycle.provisionsDesObjectifs), disponible (cycle.disponibleDeLaPeriode) et montant par semaine sur les semaines
 * qui restent jusqu'à la fin de la période (cycle.disponibleParSemaine).
 */
export function reperesDeDepense({ attendu, epargneVisee, objectifs, fin, jour }) {
  const provisions = agregat('cycle.provisionsDesObjectifs', objectifs);
  const disponible = calcul('cycle.disponibleDeLaPeriode', { attendu, epargne: epargneVisee, provisions });
  const semaines = fin ? Math.max(1, Math.ceil(Math.max(1, joursRestants(fin, jour)) / 7)) : null;
  return { provisions, disponible, semaines, parSemaine: calcul('cycle.disponibleParSemaine', { disponible, semaines }) };
}

/**
 * Jalons d'une projection de l'épargne (dates seules) : un point par an depuis la date de départ (fin du cycle de la
 * même rang douze périodes plus tard quand un cycle est clos, sinon même jour l'année suivante, 28 si le jour manque),
 * et la fin de chaque période du cycle entre le départ et le dernier jalon.
 */
export function jalonsDeProjection({ startDate, anchor, horizonYears, depuisUnCycleClos, premierIndex }) {
  const startingPeriod = periodContaining(startDate, anchor);
  const first = Math.max(startingPeriod.index, premierIndex ?? startingPeriod.index);
  const checkpoints = [startDate];
  for (let year = 1; year <= horizonYears; year++) {
    const ymd = `${anneeDe(startDate) + year}${startDate.slice(4)}`;
    checkpoints.push(depuisUnCycleClos ? periodByIndex(startingPeriod.index + 12 * year, anchor).end
      : isCalendarDate(ymd) ? ymd : ymd.slice(0, -2) + '28');
  }
  const cycleEnds = [];
  for (let index = first; ; index++) {
    const { end } = periodByIndex(index, anchor);
    if (end > checkpoints.at(-1)) break;
    if (end > startDate) cycleEnds.push(end);
  }
  return { startDate, cycleEnds, checkpoints };
}

/** Période qui suit celle d'une date, dans un cycle d'ancrage donné. */
export const periodeSuivante = (ymd, anchor) => periodByIndex(periodContaining(ymd, anchor).index + 1, anchor);

/** Liste des `count` périodes futures suivant `currentIndex` (dates et clés de cycle pures). */
export function periodesFutures(currentIndex, count, anchor) {
  const out = [];
  for (let i = 1; i <= count; i++) out.push(periodByIndex(currentIndex + i, anchor));
  return out;
}

/** Apport proposé et écarts année par année entre une projection et sa projection de référence. */
export const apportPropose = (apportCents, extraCents) => (apportCents ?? 0) + extraCents;
export const ecartsDeProjection = (rows, reference) =>
  rows.map((r, i) => ({ year: r.year, nominalCents: r.nominalCents - reference[i].nominalCents, realCents: r.realCents - reference[i].realCents }));

/** Solde moyen du budget type quand le moteur ne le donne pas : entrées moins charges moyennes (budget.solde). */
export const soldeMoyen = (entreesCents, chargesCents) => calcul('budget.solde', { entrees: entreesCents, charges: chargesCents });

/** Estimation du patrimoine après la période : stock à date plus solde attendu (inconnue si l'un manque). */
export const estimationDuStock = (stockCents, attenduCents) => (stockCents === null || attenduCents === null ? null : stockCents + attenduCents);

/** Somme pure d'un champ entier sur une liste de lignes déjà calculées par la base. */
const sommeChamp = (lignes, champ) => lignes.reduce((acc, r) => acc + (r[champ] ?? 0), 0);

/** `h` : outils du module BPM ; `kit` : contexte commun des lectures (reads.mjs). */
export function createOutlookReads(socle, h, kit) {
  const { om, metrics } = socle;
  const { budget, base, contextOf, decorate, summary } = kit;

  // ---------- historique et impact ----------

  function history(ctx, { before, limit = 6, future = 0 } = {}) {
    const b = base(ctx);
    const futureCount = entierBorne(future, 0, 0, 24);
    if (!b.cs) {
      return {
        context: contextOf(b),
        rows: [],
        total: 0,
        nextBefore: null,
        ...(futureCount ? { futureRows: [] } : {}),
      };
    }
    const page = b.cs.page({ before: nombreDAdresse(before, undefined), limit: entierBorne(limit, 6, 1, 120) });
    const rows = page.periods.map((p) => {
      const { figures } = h.figuresFor(b.state, b.userId, ['bpm.revenus', 'bpm.charges', RESULT, 'bpm.patrimoineFinPeriode', 'bpm.soldeAttendu'], { periodKey: p.key });
      const c = p.closureId ? om.get(b.state, 'closure', p.closureId) : null;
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
    const futureRows = futureCount
      ? periodesFutures(b.cs.current.index, futureCount, b.cycle.anchorDay).map((raw) => {
          const p = b.cs.decorate(raw);
          return {
            periodKey: p.key,
            index: p.index,
            label: p.label,
            start: p.start,
            end: p.end,
            status: 'future',
            recorded: false,
            receivedCents: null,
            spentCents: null,
            netCents: null,
            expectedCents: null,
            patrimoineCents: null,
            patrimoineKind: 'à venir',
            capitalizedCents: null,
            closureId: null,
          };
        })
      : null;
    return {
      context: contextOf(b),
      rows,
      total: page.total,
      nextBefore: page.nextBefore,
      ...(futureRows ? { futureRows } : {}),
    };
  }

  function impact(ctx, { period } = {}) {
    const b = base(ctx, { periodKey: period });
    if (!b.period) fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période à lire.', { field: 'period' });
    // Sommes de chaque budget dans la période : calculées par la base (lecture `impactBudgets`).
    const lecture = socle.lecture(b.state, 'impactBudgets');
    const rows = b.budgets.map((x) => {
      const r = lecture.get(cleImpact(b.period.key, x.id));
      if (!r) fail('LOTS_ABSENTS', `L'impact du budget ${x.id} n'a pas été calculé par la base pour la période ${b.period.key}.`, { lecture: 'impactBudgets' });
      return { budgetId: x.id, name: x.name, role: x.role, receivedCents: r.receivedCents, spentCents: r.spentCents, netCents: r.netCents, toReceiveCents: r.toReceiveCents, toPayCents: r.toPayCents, expectedNetCents: r.expectedNetCents };
    });
    const consolidationActive = socle.profilApplication(b.state).budget['budget.consolidationActive'] === true;
    let consolidated = { status: 'not-defined', reason: 'Financement père/enfants non défini (choix ouvert) : chaque Budget est présenté une fois, sans total consolidé.' };
    if (consolidationActive) {
      const c = socle.lecture(b.state, 'impactConsolidation').get(b.period.key);
      if (!c) fail('LOTS_ABSENTS', `La consolidation multi-budgets n'a pas été calculée par la base pour la période ${b.period.key}.`, { lecture: 'impactConsolidation' });
      consolidated = {
        status: 'defined',
        bankTreasury: {
          dateBasis: 'realizedDate',
          receivedCents: c.bankReceivedCents,
          spentCents: c.bankSpentCents,
          netCents: c.bankNetCents,
          toReceiveCents: c.bankToReceiveCents,
          toPayCents: c.bankToPayCents,
          expectedNetCents: c.bankExpectedNetCents,
        },
        cycleAccounting: {
          dateBasis: 'accountingDate',
          receivedCents: c.cycleReceivedCents,
          spentCents: c.cycleSpentCents,
          netCents: c.cycleNetCents,
          toReceiveCents: c.cycleToReceiveCents,
          toPayCents: c.cycleToPayCents,
          expectedNetCents: c.cycleExpectedNetCents,
          patrimoineWithdrawnCents: c.patrimoineWithdrawnCents,
        },
        excluded: {
          count: c.excludedCount,
          budgetIds: c.excludedBudgetIds ?? [],
          netCents: c.excludedNetCents,
          reason: 'Projets de la vie sans enveloppe attribuée (exclus de la consolidation comptable du cycle).',
        },
      };
    }
    return {
      context: contextOf(b, 'consolidated'),
      rows,
      consolidated,
    };
  }

  // ---------- budget type, échéances, événements, directives ----------

  function settledInCycle(b, r) {
    if (!b.period) return [];
    const { start, end } = b.period;
    return (r.settlementIds ?? [])
      .map((id) => om.get(b.state, 'operation', id))
      .filter((o) => {
        const d = operationAccountingDateOf(o) ?? operationRealizedDateOf(o);
        return PREDICATS_ETATS.estMouvementRegle(o?.status) && d >= start && d <= end;
      })
      .map((o) => ({ operationId: o.id, label: o.label, occurrenceDate: o.occurrenceDate, realizedDate: operationRealizedDateOf(o), realizedCents: o.realizedAmountCents }))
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
    const centsOf = (k, fallback) => (f[k]?.value === null || f[k]?.value === undefined ? fallback : cents(f[k].value));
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
      averageNetCents: centsOf('bpm.soldeType', soldeMoyen(income, charge)),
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
    // Solde à traiter et échéances non réalisées : calculés par la base (lecture `perspectives`).
    const p = socle.lecture(b.state, 'perspectives').get(b.comp.budgetId);
    if (!p) fail('LOTS_ABSENTS', 'Les échéances à régler n\'ont pas été calculées par la base.', { lecture: 'perspectives' });
    return {
      context: contextOf(b, 'consolidated'),
      lines,
      totalCents: p.dueTotalCents,
      unrealizedCount: p.dueUnrealizedCount,
      unrealizedNetCents: p.dueUnrealizedNetCents,
    };
  }

  const visionOf = (state, comp) => ({ ...socle.modules.patrimoine.projectionSettingsOf(state, comp.patrimoineId), ...socle.modules.budget.objectivesOf(state, comp.budgetId) });
  const goalsOf = (state, userId) => socle.modules.patrimoine.goalsOf(state, userId);
  function events(ctx, { periodKey } = {}) {
    const b = base(ctx, { periodKey });
    const v = visionOf(b.state, b.comp);
    const asOf = periodKey && b.period ? b.period.end : today();
    return {
      context: contextOf(b),
      assumptions: [`Inflation ${v.inflationPct} % par an (${v.inflationSource})`, 'Provision = coût futur ÷ périodes mensuelles restantes'],
      rows: socle.modules.patrimoine.goalProvisions(goalsOf(b.state, b.userId), v.inflationPct, asOf),
    };
  }

  function surplusProgress(b, v) {
    if (!v.surplus) return null;
    return socle.modules.budget.surplusProgress(b.state, b.comp.budgetId, b.cycle?.id);
  }

  function directives(ctx, { periodKey } = {}) {
    const s = summary(ctx, { periodKey });
    const b = base(ctx, { periodKey });
    const v = visionOf(b.state, b.comp);
    const ev = events(ctx, { periodKey });
    const surplus = surplusProgress(b, v);
    // Somme des plafonds du budget de vie : calculée par la base (lecture `perspectives`).
    const p = socle.lecture(b.state, 'perspectives').get(b.comp.budgetId);
    const expected = s.figures['bpm.soldeAttendu'].valueCents;
    const savings = surplus ? surplus.perPeriodCents : v.savingsTargetCents;
    const refDay = periodKey && b.period && b.period.end < today() ? b.period.start : today();
    const etalementActif = socle.modules.financement.etalementActif(b.state);
    let spreadProvisions = null;
    let objectifsPourDirectives = ev.rows;
    let provisionsAssumptions = ev.assumptions;
    if (etalementActif) {
      const clePeriode = b.period?.key ?? null;
      const toutesEtalees = [...socle.lecture(b.state, 'fnEnveloppes').toutes().values()]
        .filter((e) => e.provisionPeriods != null && e.regime && !e.released)
        .map((e) => {
          const proj = budgetOfEnvelope(b.state, e.id);
          return {
            envelopeId: e.id,
            budgetId: proj?.id ?? null,
            name: proj?.name ?? e.id,
            fundingSource: e.fundingSource,
            provisionPeriods: e.provisionPeriods,
            provisionPerPeriodCents: e.provisionPerPeriodCents,
            provisionStartKey: e.provisionStartKey ?? null,
            provisionedCents: e.provisionedCents ?? 0,
            earmarkedCents: e.earmarkedCents ?? 0,
            periodProvisionCents: (!e.provisionStartKey || !clePeriode || e.provisionStartKey <= clePeriode) ? (e.periodProvisionCents ?? 0) : 0,
          };
        });
      const actives = toutesEtalees.filter((e) => e.periodProvisionCents > 0);
      const totalCents = sommeChamp(actives, 'periodProvisionCents');
      const earmarkedTotalCents = sommeChamp(toutesEtalees, 'earmarkedCents');
      spreadProvisions = { totalCents, earmarkedTotalCents, envelopes: actives };
      if (actives.length) {
        objectifsPourDirectives = [...ev.rows, ...actives.map((e) => ({ provisionPerPeriodCents: e.periodProvisionCents }))];
        provisionsAssumptions = [...ev.assumptions, 'Inclut l’étalement multi-cycles des enveloppes actives'];
      }
    }
    const { provisions, disponible: available, semaines: weeks, parSemaine } = reperesDeDepense({ attendu: expected, epargneVisee: savings, objectifs: objectifsPourDirectives, fin: s.context.period?.end, jour: refDay });
    const item = (key, label, value, reason, assumptions) => ({ key, label, valueCents: value, computable: value !== null, reason: value === null ? reason : null, assumptions });
    return {
      context: s.context,
      items: [
        item('savings', 'Épargne nécessaire par période', savings ?? null, 'Aucun objectif d’excédent ni épargne visée renseignés', surplus ? [`Objectif d’excédent ${euros(surplus.targetCents)} € sur ${surplus.periods} périodes`] : ['Épargne visée saisie']),
        item('provisions', 'Provisions indicatives par période', provisions, null, provisionsAssumptions),
        item('cap', 'Plafond de dépenses (somme des plafonds)', p?.capsSumCents ?? null, 'Aucun plafond par centre renseigné', ['Plafonds facultatifs par centre']),
        item('available', 'Disponible sur la période', available, expected === null ? 'Solde attendu inconnu' : 'Épargne nécessaire inconnue', ['Disponible = solde attendu − épargne nécessaire − provisions']),
        item('weekly', 'Montant indicatif par semaine', parSemaine, 'Disponible non calculable', [weeks === null || weeks === undefined ? 'Semaines restantes inconnues' : `${plural(weeks, 'semaine restante', 'semaines restantes')} dans la période`]),
      ],
      // Le plan de l'objectif d'excédent est lu par la page projet de vie ; la page des directives garde sa forme.
      surplus: surplus && Object.fromEntries(Object.entries(surplus).filter(([k]) => k !== 'plan')),
      ...(spreadProvisions ? { spreadProvisions } : {}),
    };
  }

  // ---------- projection et simulation ----------

  function savingsProjection(b, v, { horizonYears, ratePct, inflationPct }) {
    const last = h.closuresOf(b.state, b.cycle?.id).at(-1);
    const patrimoine = om.get(b.state, 'patrimoine', b.comp.patrimoineId);
    const startDate = last?.periodEnd ?? patrimoine.openingDate ?? today();
    let startCents = openingStockCentsOf(patrimoine);
    const anchor = b.cycle?.anchorDay ?? 1;
    // Le cycle d'où part la projection : celui qui suit le dernier cycle clos (sinon le premier). Son point de départ est
    // le chiffre « Point de départ du cycle » (bpm.patrimoineConstitue), le même que partout ailleurs.
    const startPeriod = last ? periodeSuivante(last.periodStart, anchor) : b.cs?.first ?? null;
    const startIdCycle = startPeriod && b.cycle ? idCycleOf(b.state, b.cycle, startPeriod) : null;
    if (last) {
      const next = startPeriod && b.cs?.find(startPeriod.key);
      const departure = next ? metrics.evaluate(h.metricContext(b.state, b.userId, { periodKey: next.key }), 'bpm.patrimoineConstitue').value : null;
      const accounting = h.metricContext(b.state, b.userId, { periodKey: last.periodKey });
      const snap = h.closureSnapshotOf?.(b.state, last);
      startCents = departure !== null ? cents(departure) : snap?.stockAfterCents ?? last.stockAfterCents ?? snap?.bilan?.patrimoine?.stockAfterCents ?? last.bilan?.patrimoine?.stockAfterCents ??
        cents(metrics.evaluate({ ...accounting, asOf: startDate }, 'bpm.patrimoineDisponible').value);
    }
    const timeline = jalonsDeProjection({ startDate, anchor, horizonYears, depuisUnCycleClos: !!last, premierIndex: b.cs?.first.index });
    return {
      basis: 'savings-goal', horizonYears, ratePct: ratePct ?? 0, inflationPct, inflationSource: v.inflationSource,
      contributionCents: v.savingsTargetCents, contributionSource: 'Objectif d’épargne', cadence: 'monthly', perYear: 12,
      startCents, startDate, startPeriodKey: last?.periodKey ?? null, startIdCycle,
      stockReason: startCents === null ? 'Patrimoine de départ à renseigner.' : null,
      timeline,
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
    // (calculée par la base : lecture `perspectives`).
    const goalsTargetTodayCents = socle.lecture(b.state, 'perspectives').get(b.comp.budgetId)?.goalsTargetTodayCents ?? 0;
    if (hy.contributionCents === null || hy.ratePct === null) {
      const reason = hy.contributionCents === null ? 'Fixez votre objectif d’épargne par cycle pour calculer la projection.' : 'Rendement annuel à renseigner dans les hypothèses de projection.';
      return { context: contextOf(b), hypotheses: hy, status: 'missing-hypothesis', reason, reasonTarget: { kind: 'page', page: 'objectif' }, rows: [], goals: [], goalsTargetTodayCents };
    }
    const extraCents = q.extra !== undefined && q.extra !== '' ? queryMoney('extra', q.extra, { signed: true }) : 0;
    const assets = socle.modules.patrimoine.assetsForProjection(b.state, b.userId);
    const run = (contribution) => socle.modules.patrimoine.project({ startCents: hy.startCents, startYear, horizonYears: hy.horizonYears, ratePct: hy.ratePct, inflationPct: hy.inflationPct, contributionCents: contribution, perYear: hy.perYear, goals, assets, timeline });
    const result = run(apportPropose(hy.contributionCents, extraCents));
    const out = { context: contextOf(b), hypotheses: { ...hy, extraCents, proposedContributionCents: apportPropose(hy.contributionCents, extraCents) }, label: 'Estimation', ...result, goalsTargetTodayCents };
    if (extraCents) {
      const baseline = run(hy.contributionCents);
      out.baseline = { rows: baseline.rows, keyFigures: baseline.keyFigures };
      out.difference = ecartsDeProjection(result.rows, baseline.rows);
    }
    // Comparaison des apports : moyenne réelle des clôtures (≥ 2), mêmes autres hypothèses.
    const closures = h.closuresOf(b.state, b.cycle?.id);
    if (closures.length >= 2 && hy.contributionSource !== 'Moyenne réelle des clôtures') {
      // Résultat moyen des clôtures du cycle : calculé par la base (lecture `cycles`).
      const avg = socle.lecture(b.state, 'cycles').get(b.cycle.id)?.averageCents ?? null;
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
    const ponctuelle = ETATS.cadenceRetour.once;
    const cadence = oneOf('cadence', input.cadence, [ponctuelle, ...CADENCES], ponctuelle);
    const entry = { ...input, label: input.label || 'Aperçu', budgetId: input.budgetId || b.comp.budgetId };
    const LOTS_APERCU = ['periodes', 'echeances', 'sommesPeriodes', 'running'];
    const keys = ['bpm.soldeAttendu', RESULT, 'bpm.patrimoineDisponible'];
    const simuler = (noms) => om.simulate(
      'previewEntry',
      ctx,
      entry,
      (tx) => (cadence === ponctuelle ? budget().buildOperation(tx, entry) : budget().buildRecurrence(tx, entry)),
      { noms },
    );
    const evaluer = (beforeState, draft) => {
      const project = om.get(beforeState, 'budget', entry.budgetId);
      const source = PREDICATS_ETATS.estBudgetDeProjet(project?.role) ? projectFundingSource(entry, project, beforeState) : ETATS.source.cycle;
      const accountingDate = input.accountingDate || input.realizedDate || input.date || input.firstDate;
      b = base(ctx, {}, beforeState);
      // Une validation d'octobre doit montrer octobre, même si le formulaire est ouvert en novembre.
      if (cadence === ponctuelle && source === ETATS.source.cycle && PREDICATS_ETATS.estCycleActif(b.cycle?.state) && accountingDate && accountingDate <= today()) {
        const target = periodContaining(accountingDate, b.cycle.anchorDay, b.cycle.frequency);
        if (b.cs.find(target.key)) b = base(ctx, { periodKey: target.key }, beforeState);
      }
      if (!b.period && source !== ETATS.source.patrimoine) fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période pour l’aperçu.');
      const read = (state) => {
        const { figures } = h.figuresFor(state, b.userId, keys, { periodKey: b.period?.key });
        const [expectedCents, netCents, stock] = keys.map((k) => cents(figures[k].value));
        return { netCents, expectedCents, stockCents: stock, stockEstimateCents: estimationDuStock(stock, expectedCents) };
      };
      const before = read(beforeState);
      return {
        context: contextOf(b),
        mutation: false,
        source,
        accountingDate,
        before,
        after: read(draft),
        note: before.stockEstimateCents === null && before.expectedCents !== null ? 'Stock à renseigner : estimation du Patrimoine non calculable.' : null,
      };
    };
    try {
      const { base: beforeState, draft } = await simuler(LOTS_APERCU);
      return evaluer(beforeState, draft);
    } catch (err) {
      if (err?.code === 'LOTS_ABSENTS') {
        const { base: beforeState, draft } = await simuler(null);
        return evaluer(beforeState, draft);
      }
      throw err;
    }
  }

  return { history, impact, budgetType, recurringAverages, due, visionOf, goalsOf, events, surplusProgress, directives, projection, previewEntry };
}
