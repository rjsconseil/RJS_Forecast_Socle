// Lectures des plafonds de BPM : un plafond par poste de dépense, revue des dépassements, alertes d'une saisie et
// aperçu avant écriture. Mêmes lignes que le registre (budgetLines, dépenses validées des tâches) ; aucune lecture n'écrit.
// BPM ne lit pas les catégories de dépense du middleware Budget (abandonnées le 22 nov. 2026, à reprendre quand cette
// classification sera mûre) : leurs données restent conservées, mais aucun plafond ni aucune alerte ne les compte.
import { DomainError, fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, money, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { CADENCES, PER_YEAR, STD, monthlyAverageCents, occurrenceDates, operationAccountingDateOf, operationRealizedDateOf, periodContaining, projectFundingSource, today } from '../budget/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { cents } from './format.mjs';
import { jaugesOf } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { clePoste } from './lectures.mjs';

/** Mois entiers écoulés entre deux dates (AAAA-MM-JJ), jamais négatif. */
export function moisEcoules(from, to) {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.max(0, (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0));
}

/**
 * Faits d'une charge tirés de sa définition récurrente seule : rang de l'échéance depuis la première date, montant par
 * an et moyenne mensuelle (conversions selon la cadence). Sans définition récurrente : rien.
 */
export function faitsDeRecurrence(rec, dateDeLaLigne) {
  if (!rec) return { rank: null, perYearCents: null, monthlyCents: null };
  return {
    rank: occurrenceDates(rec, rec.firstDate, dateDeLaLigne).length,
    perYearCents: rec.amountCents * PER_YEAR[rec.cadence],
    monthlyCents: monthlyAverageCents(rec.amountCents, rec.cadence),
  };
}

/**
 * Postes du budget de vie d'une période lue, calculés par la base (lecture `postes`, procédure PROC_MB_postes) :
 * ceux d'un sens, dans l'ordre des postes (standards, puis ceux du profil, puis les postes retirés).
 */
export function postesDe(socle, b, direction) {
  const lignes = socle.lecture(b.state, 'postes').par('periodKey', b.period.key).filter((r) => r.direction === direction);
  if (!lignes.length) throw new DomainError('LOTS_ABSENTS', `Les postes de la période ${b.period.key} n'ont pas été calculés par la base.`, { lecture: 'postes', periodKey: b.period.key });
  return lignes.sort((x, y) => x.ordre - y.ordre);
}

/** Un poste d'une période lue (lecture `postes`), ou null. */
export const posteDe = (socle, b, ref, direction) => socle.lecture(b.state, 'postes').get(clePoste(b.period.key, ref, direction)) ?? null;

/** Totaux des postes d'une période lue, calculés par la base (lecture `postesTotaux`, procédure PROC_MB_postes_totaux). */
export function totauxDe(socle, b) {
  const t = socle.lecture(b.state, 'postesTotaux').get(b.period.key);
  if (!t) throw new DomainError('LOTS_ABSENTS', `Les totaux des postes de la période ${b.period.key} n'ont pas été calculés par la base.`, { lecture: 'postesTotaux', periodKey: b.period.key });
  return t;
}

/** @param tools les lectures communes de reads.mjs dont les plafonds ont besoin. */
export function createCapsReads(socle, h, { budget, base, contextOf, statusOf, decorate, validatedProjectLines }) {
  const { om } = socle;
  const capBrief = (r) => ({ capCents: r.capCents, engagedCents: r.engagedCents, paidCents: r.paidCents, paidOverCents: r.paidOverCents, marginCents: r.marginCents, usedPct: r.usedPct, over: r.over, near: r.near, level: r.level });
  const capsBrief = (report) => ({
    centers: Object.fromEntries(report.centers.map((c) => [c.ref, capBrief(c)])),
    overCount: report.overCount,
    levels: report.levels,
  });

  // Une échéance non réglée d'une période close reste dans l'historique, mais n'est
  // plus un engagement à payer. Même sélection que les postes et les flux de période.
  const capPlannedLines = (b, lines) => lines.filter((l) => statusOf(b.state, b.cycle, l) !== 'unrealized');

  /**
   * Plafonds qui valent pour la période lue : ceux figés par sa clôture (`CL_closure_caps`), sinon ceux du budget de
   * vie (`MB_budget_caps`). Un dépassement constaté dans un cycle clos ne change donc plus quand le plafond change ensuite.
   */
  function capsOfPeriod(b) {
    const closure = b.period ? h.closuresOf(b.state, b.cycle?.id).find((c) => c.periodKey === b.period.key) : null;
    return closure?.capsFrozen ? h.closureCapsMapOf(b.state, closure.id) : budget().capsMapOf(b.state, b.comp.budgetId);
  }

  /** Plafonds de la période lue, poste par poste : même périmètre que les centres (budget de vie + charges de projet validées). */
  function capsRead(b, { withLines = false } = {}) {
    const { start, end } = b.period;
    const realized = [...budget().budgetLines(b.state, [b.comp.budgetId], { from: start, to: end, by: 'realized' }), ...validatedProjectLines(b, { from: start, to: end, by: 'realized' })];
    const planned = capPlannedLines(b, budget().budgetLines(b.state, [b.comp.budgetId], { from: start, to: end, by: 'planned' }));
    return budget().capReport({
      centers: budget().costCentersOf(b.state, b.userId),
      caps: capsOfPeriod(b),
      realized,
      planned,
      withLines,
      levels: jaugesOf(socle, b.state),
    });
  }

  /**
   * Revue des plafonds de la période : chaque poste avec son plafond, et les charges qui,
   * ensemble, forment son engagé (même calcul que les alertes). Chaque charge porte sa récurrence et son
   * antériorité, pour décider de ce qu'on peut retirer — la décision reste à l'utilisateur.
   */
  function capsReview(ctx, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    if (!b.period) fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période à lire.', { field: 'period' });
    const report = capsRead(b, { withLines: true });
    const life = om.get(b.state, 'budget', b.comp.budgetId);
    const { start, end } = b.period;
    const now = today();
    const projectIds = new Set(validatedProjectLines(b, { from: start, to: end, by: 'realized' }).map((l) => l.id));
    const charges = new Map();
    const chargeOf = (c) => {
      const l = c.line;
      if (!charges.has(l.id)) {
        const v = decorate(b, l);
        const rec = l.recurrenceId ? om.get(b.state, 'recurrence', l.recurrenceId) : null;
        const origin = rec?.firstDate ?? l.plannedDate;
        const project = projectIds.has(l.id) ? b.budgets.find((x) => x.id === l.budgetId) ?? null : null;
        charges.set(l.id, {
          ...v,
          projectCharge: !!project,
          project: project ? { budgetId: project.id, coreProjectId: project.coreProjectId, name: project.name } : null,
          engagedCents: c.engagedCents,
          engagedDate: c.engagedDate,
          engagedAs: c.engagedAs,
          origin,
          sinceMonths: moisEcoules(origin, now < origin ? origin : now),
          newThisPeriod: origin >= start && origin <= end,
          ...faitsDeRecurrence(rec, l.occurrenceDate ?? l.plannedDate),
        });
      }
      return l.id;
    };
    const row = ({ lines, ...r }) => ({ ...r, chargeIds: lines.sort((x, y) => y.engagedCents - x.engagedCents).map(chargeOf) });
    const centers = report.centers.map(row);
    // Postes plafonnés, dépassements à compenser et marge restante : totaux de la période calculés par la base.
    const t = totauxDe(socle, b);
    const { figures } = h.figuresFor(b.state, b.userId, ['bpm.soldeAttendu', 'bpm.resultatPrevu'], { periodKey: b.period.key });
    return {
      context: contextOf(b),
      lifeBudget: { budgetId: life.id, revision: life.revision, capsCents: budget().capsMapOf(b.state, life.id) },
      centers,
      charges: Object.fromEntries(charges),
      totals: {
        cappedCount: t.cappedCount,
        overCount: report.overCount,
        // À compenser sur les autres postes : la somme des dépassements des postes plafonnés.
        toCompensateCents: t.toCompensateCents,
        // Marge restante sous les plafonds respectés.
        headroomCents: t.headroomCents,
        expectedCents: cents(figures['bpm.soldeAttendu'].value),
        initialCents: cents(figures['bpm.resultatPrevu'].value),
        // Lecture d'une période terminée ou close : un bilan, plus un budget à piloter (messages au passé, aucun nouvel achat).
        reading: b.period.status ?? 'current',
        closedResultCents: b.period.closureId ? (om.get(b.state, 'closure', b.period.closureId)?.resultCents ?? null) : null,
      },
    };
  }

  /** Lecture des plafonds de la période : tous les postes de dépense, avec ou sans plafond (jamais bloquants). */
  function spendingCaps(ctx, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    const life = om.get(b.state, 'budget', b.comp.budgetId);
    const { centers, overCount, alerts } = b.period ? capsRead(b) : { centers: [], overCount: 0, alerts: [] };
    const figures = b.period ? h.figuresFor(b.state, b.userId, ['bpm.plafondsTotal', 'bpm.plafondsEngage'], { periodKey: b.period.key }).figures : {};
    // Sans chiffre du moteur : les totaux des postes plafonnés de la période (base), aucun sans période.
    const t = b.period ? totauxDe(socle, b) : { capTotalCents: 0, engagedTotalCents: 0 };
    const total = (key, field) => (figures[key]?.value == null ? t[field] : cents(figures[key].value));
    const categoriesActives = socle.profilApplication(b.state).budget['budget.categoriesChargesActives'] === true;
    return {
      context: contextOf(b),
      lifeBudget: { budgetId: life.id, revision: life.revision, capsCents: budget().capsMapOf(b.state, life.id) },
      centers,
      ...(categoriesActives ? { categories: budget().categoriesOf(b.state, b.userId).map((k) => budget().categoryView(b.state, k)) } : {}),
      overCount,
      alerts,
      // Seuils des niveaux de consommation (Budget, seule source) : la fenêtre du plafond colore avec eux.
      levels: jaugesOf(socle, b.state),
      // Totaux des postes plafonnés, servis par le moteur (Réglage du site › Calculs de base).
      figures,
      capCents: total('bpm.plafondsTotal', 'capTotalCents'),
      engagedCents: total('bpm.plafondsEngage', 'engagedTotalCents'),
    };
  }

  /**
   * Alertes de plafond touchées par une dépense, dans la période de sa date (lecture après écriture).
   * Les périodes futures sont calculées directement ; aucune limite de pagination historique.
   */
  function capAlertsFor(ctx, { date: d, costCenterRef, direction }) {
    if (direction !== ETATS.sens.charge || !d) return [];
    const b = base(ctx);
    if (!b.cs) return [];
    const period = periodContaining(d, b.cycle.anchorDay, b.cycle.frequency);
    if (period.index < b.cs.first.index) return [];
    // Aucun plafond posé sur ce poste dans la période : aucune alerte de dépassement possible (évite un scan O(N) inutile).
    if (capsOfPeriod({ ...b, period })[costCenterRef] == null) return [];
    const report = capsRead({ ...b, period });
    return report.alerts.filter((a) => a.ref === costCenterRef);
  }

  /**
   * Aperçu : mêmes lignes Budget et mêmes plafonds, la saisie écrite puis annulée en base (les lots de l'état simulé
   * sont relus par la base) ; rien n'est enregistré.
   */
  async function previewCaps(ctx, input = {}) {
    const b = base(ctx);
    if (!b.cs) fail('FORBIDDEN_BY_RULE', 'Configurez le cycle avant de consulter les plafonds.');
    const direction = oneOf('direction', input.direction, [ETATS.sens.income, ETATS.sens.charge]);
    const ponctuelle = ETATS.cadenceRetour.once;
    const cadence = oneOf('cadence', input.cadence, [ponctuelle, ...CADENCES], ponctuelle);
    const recurring = cadence !== ponctuelle;
    const kind = recurring ? 'recurrence' : 'operation';
    const original = input.replaceId ? om.owned(b.state, kind, input.replaceId, b.userId) : null;
    const recurrence = input.settle && input.recurrenceId ? om.owned(b.state, 'recurrence', input.recurrenceId, b.userId) : null;
    const budgetId = original?.budgetId ?? recurrence?.budgetId ?? input.budgetId ?? b.comp.budgetId;
    om.owned(b.state, 'budget', budgetId, b.userId);
    const ref = input.costCenterRef ?? `${STD}divers`;
    const amountCents = money('amount', input.amount, { positive: true });
    const d = date(recurring ? 'firstDate' : 'date', recurring ? input.firstDate : input.date, { required: true });
    const item = {
      ...recurrence, ...original, id: original?.id ?? om.newId(kind), kind, userId: b.userId, budgetId,
      direction, label: input.label || 'Aperçu', amountCents,
      costCenterId: ref.startsWith(STD) ? null : ref,
      standardCostCenter: ref.startsWith(STD) ? ref.slice(STD.length) : null,
      taskId: input.taskId ?? original?.taskId ?? recurrence?.taskId ?? null,
      fundingSource: input.fundingSource ?? original?.fundingSource ?? recurrence?.fundingSource,
    };
    if (recurring) Object.assign(item, { cadence, firstDate: d, endDate: date('endDate', input.endDate) });
    else {
      // Règlement d'une échéance : l'opération reprend la définition sans ses champs propres de récurrence.
      for (const champ of ['cadence', 'firstDate', 'endDate', 'cancelledAt']) delete item[champ];
      const estRegle = PREDICATS_ETATS.estMouvementRegle(input.status);
      Object.assign(item, {
        date: d, status: original?.status ?? input.status ?? ETATS.statutMouvement.planned,
        accountingDate: input.accountingDate ?? operationAccountingDateOf(original),
        realizedDate: operationRealizedDateOf(original) ?? (estRegle ? date('realizedDate', input.realizedDate ?? d, { required: true }) : null),
        realizedAmountCents: original?.realizedAmountCents ?? (estRegle ? money('realizedAmount', input.realizedAmount ?? input.amount, { positive: true }) : null),
      });
    }
    if (input.settle) {
      item.status = ETATS.statutMouvement.realized;
      item.realizedDate = date('realizedDate', input.realizedDate ?? d, { required: true });
      item.realizedAmountCents = money('realizedAmount', input.realizedAmount ?? input.amount, { positive: true });
      if (recurrence) Object.assign(item, { recurrenceId: recurrence.id, occurrenceDate: date('occurrenceDate', input.occurrenceDate, { required: true }) });
    }
    // Une définition récurrente passée est évaluée sur la période actuelle ; une saisie future sur sa première période.
    const effectiveDate = recurring ? (d > b.cs.current.start ? d : b.cs.current.start) : operationAccountingDateOf(item) ?? operationRealizedDateOf(item) ?? d;
    const period = periodContaining(effectiveDate, b.cycle.anchorDay, b.cycle.frequency);
    const table = recurring ? 'recurrences' : 'operations';
    const { base: beforeState, draft: state } = await om.simulate(
      'previewCaps',
      ctx,
      input,
      (tx) => { tx.draft[table][item.id] = item; },
      { noms: ['periodes', 'echeances', 'postings'] },
    );
    const bBefore = { ...b, state: beforeState, period };
    const before = capsRead(bBefore);
    const relevant = (r) => ({ center: r.centers.find((c) => c.ref === ref) ?? null });
    if (budgetId !== b.comp.budgetId && projectFundingSource(item, om.get(beforeState, 'budget', budgetId), beforeState) === ETATS.source.patrimoine) return { mutation: false, period, before: relevant(before), after: relevant(before), alerts: [], note: 'Ce flux sera imputé au patrimoine après validation, hors plafonds du cycle.' };
    let after = capsRead({ ...b, state, period });
    // Pour un projet, anticiper la charge avant sa validation dans le budget de vie.
    if (budgetId !== b.comp.budgetId) {
      const window = { from: period.start, to: period.end };
      const candidate = l => recurring ? l.recurrenceId === item.id : l.operationId === item.id;
      const keep = l => !candidate(l);
      const realized = [...budget().budgetLines(beforeState, [b.comp.budgetId], { ...window, by: 'realized' }), ...validatedProjectLines(bBefore, { ...window, by: 'realized' }).filter(keep), ...budget().budgetLines(state, [budgetId], { ...window, by: 'realized' }).filter(candidate)];
      const planned = capPlannedLines({ ...b, state }, [...budget().budgetLines(beforeState, [b.comp.budgetId], { ...window, by: 'planned' }), ...budget().budgetLines(state, [budgetId], { ...window, by: 'planned' }).filter(candidate)]);
      after = budget().capReport({ centers: budget().costCentersOf(state, b.userId), caps: budget().capsMapOf(state, b.comp.budgetId), realized, planned, levels: jaugesOf(socle, state) });
    }
    return { mutation: false, period, before: relevant(before), after: relevant(after),
      alerts: direction === ETATS.sens.charge ? after.alerts.filter((a) => a.ref === ref) : [],
      note: budgetId !== b.comp.budgetId ? 'Impact estimé après validation de la charge du projet.' : null };
  }

  /** Flux d'une période : réalisé à sa date réelle, échéances non réglées à leur date prévue.
   * Le registre garde sa sélection par date prévue ; ces listes expliquent les chiffres des postes et revenus.
   */
  /**
   * Totaux des postes plafonnés de la période lue (source des chiffres `bpm.plafondsTotal` et `bpm.plafondsEngage`) :
   * même lecture que la page Plafonds, sans passer par le moteur (le moteur les lit ici).
   */
  function capTotals(ctx, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    if (!b.period) return null;
    const capped = capsRead(b).centers.filter((c) => c.capCents !== null && c.capCents !== undefined);
    const t = totauxDe(socle, b);
    return {
      period: b.period,
      capped: capped.map((c) => ({ ref: c.ref, label: c.label, capCents: c.capCents, engagedCents: c.engagedCents })),
      capCents: t.capTotalCents,
      engagedCents: t.engagedTotalCents,
    };
  }

  return { capsBrief, capsRead, capsReview, spendingCaps, capAlertsFor, previewCaps, capTotals };
}
