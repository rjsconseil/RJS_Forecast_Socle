import type { ClosingActions, ClosingChecks, ClosingJourney, ClosingPoint } from '../../../platform/connexion';

/** Un point du cycle tel que le rend le serveur. */
export const point = (id: string, label: string, over: Partial<ClosingPoint> = {}): ClosingPoint => ({
  id, lineId: id, kind: 'line', group: 'charges', blocking: false, lineKind: 'occurrence', operationId: null, recurrenceId: `rec_${id}`, occurrenceDate: '2026-11-07', revision: null,
  label, detail: 'Alimentation', direction: 'charge', plannedDate: '2026-11-07', plannedCents: 35000, realizedDate: null, realizedCents: null,
  costCenterLabel: 'Alimentation', cadenceLabel: 'Mensuelle', project: null, status: 'late', statusLabel: 'En retard', state: 'open',
  openedOn: '2026-11-01', closedAt: null, closedOn: null, outcome: null, outcomeLabel: null, inheritedFrom: null, deferTo: null, ...over,
});
export const targets = [{ key: '2026-12', label: 'Décembre 2026', start: '2026-12-01' }, { key: '2027-01', label: 'Janvier 2027', start: '2027-01-01' }, { key: '2027-02', label: 'Février 2027', start: '2027-02-01' }];

/** Actions du cycle : une catégorie détaillée par le journal, une reconstituée depuis les données. */
export const actions: ClosingActions = {
  total: 3, entries: 2, lastAt: '2026-11-22T14:35:00.000Z', firstAt: '2026-11-05T09:00:00.000Z',
  source: { journalFrom: '2026-11-06T12:55:35.651Z', complete: false },
  categories: [
    { key: 'daily', label: 'Argent du quotidien', part: 'quotidien', text: 'Dépenses et entrées du budget du projet de vie.', count: 2, entries: 1, realizedCents: -35000, lastAt: '2026-11-22T14:35:00.000Z', items: [
      { category: 'daily', command: 'settleOccurrence', verb: 'Échéance réglée', label: 'Alimentation', detail: 'Alimentation · payée le 7 nov. 2026', at: '2026-11-22T14:35:00.000Z', firstAt: '2026-11-22T14:30:00.000Z', count: 2, source: 'journal', objectId: 'op_1', amountCents: 35000, direction: 'charge', effect: 'realized', target: { kind: 'line', id: 'op_1', coreProjectId: null } },
    ] },
    { key: 'caps', label: 'Plafonds et postes', part: 'quotidien', text: 'Plafonds des postes.', count: 1, entries: 1, realizedCents: 0, lastAt: '2026-11-05T09:00:00.000Z', items: [
      { category: 'caps', command: 'setCaps', verb: 'Plafonds des postes fixés', label: 'Plafonds des postes', detail: '3 postes plafonnés', at: '2026-11-05T09:00:00.000Z', firstAt: '2026-11-05T09:00:00.000Z', count: 1, source: 'objects', objectId: 'bud_1', amountCents: null, direction: null, effect: 'setting', target: { kind: 'caps' } },
    ] },
  ],
};
/** Contrôles de cohérence : un bloquant (avec sa résolution), un bon, un à voir. */
export const checks: ClosingChecks = {
  items: [
    {
      key: 'points', level: 'blocking', label: 'Points du cycle traités', state: 'fail', value: '3 / 5', text: '2 points ouverts.', target: 'closing-path-title',
      resolution: {
        problem: '2 points restent ouverts.', why: 'Chaque évènement du cycle doit être réglé, écarté ou reporté.',
        steps: [{ text: 'Validez chaque point ouvert dans « À valider ».', target: { kind: 'section', id: 'closing-path-title' } }, { text: 'Réglez les échéances du cycle.', target: { kind: 'page', path: 'echeances' } }],
        progress: { done: 3, total: 5 },
      },
      items: [{ id: 'alim', label: 'Alimentation', detail: 'En retard', amountCents: -35000, target: { kind: 'line', id: 'alim', coreProjectId: null, page: 'echeances' } }],
    },
    { key: 'integrity', level: 'blocking', label: 'Données intègres', state: 'ok', value: 'Aucune anomalie', text: 'Références cohérentes.', items: [], target: null },
    {
      key: 'caps', level: 'warning', label: 'Plafonds respectés', state: 'warn', value: '1 poste au-delà', text: 'Dépassement constaté.', target: null,
      resolution: { problem: '1 poste dépasse son plafond.', why: 'Un dépassement entame l’épargne.', steps: [{ text: 'Relevez le plafond du poste.', target: { kind: 'page', path: 'plafonds' } }], progress: { done: 2, total: 3 } },
      items: [{ id: 'std:alimentation', label: 'Alimentation', detail: '789,50 € engagés pour 770,00 €', amountCents: -1950, target: { kind: 'center', ref: 'std:alimentation' } }],
    },
  ],
  ok: 1, warn: 1, fail: 1, later: 0, total: 3, blocking: ['Points du cycle traités'],
};

/** Lecture du parcours : clôture de novembre ouverte, une charge et une décision restant à traiter. */
export const journey = (over: Partial<ClosingJourney> = {}): ClosingJourney => ({
  context: { user: { id: 'usr_test', label: 'Camille', userType: 'individual' }, scope: 'principal', scopeLabel: '', budgets: [], period: null, calculationDate: '2026-12-02', revision: 1, unit: 'centimes (EUR)' } as never,
  phase: 'to_close',
  period: { key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30', status: 'ended' },
  next: { key: '2026-12', label: 'Décembre 2026', start: '2026-12-01', end: '2026-12-31' },
  opensOn: '2026-12-01',
  days: { total: 30, elapsed: 30, left: 0 },
  backlog: 1,
  lock: { enabled: true, active: true, from: '2026-12-01', message: 'Novembre 2026 est terminé et attend sa clôture : Décembre 2026 démarrera à sa clôture.' },
  closingMode: { active: true, message: 'Novembre 2026 est en clôture : ses points sont figés.' },
  percent: 50, done: 3, total: 6,
  counts: { total: 6, open: 3, closed: 3, deferred: 0, later: 0, inherited: 0 },
  criteria: [
    { key: 'income', label: 'Entrées reçues', done: 1, total: 1, state: 'done', remaining: null },
    { key: 'charges', label: 'Charges réglées', done: 2, total: 3, state: 'todo', remaining: '1 charge à régler ou décider' },
    { key: 'projects', label: 'Flux des projets imputés au cycle', done: 0, total: 0, state: 'none', remaining: null },
    { key: 'decisions', label: 'Décisions de financement', done: 0, total: 1, state: 'todo', remaining: '1 décision à prendre ou reporter' },
  ],
  points: [
    point('alim', 'Alimentation'),
    point('overrun:ovr_1', 'Dépassement à autoriser · Cuisine', { kind: 'decision', group: 'decisions', lineId: null, lineKind: undefined, status: 'awaiting', statusLabel: 'Décision du budget de vie attendue', plannedDate: '2026-11-10', plannedCents: 15000, detail: 'Cuisine' }),
    point('loyer', 'Loyer', { state: 'closed', status: 'settled', statusLabel: 'Réglé', closedAt: '2026-11-02T08:15:00.000Z', closedOn: '2026-11-02', outcome: 'settled', outcomeLabel: 'Payée le 2 nov. 2026', realizedCents: 70000 }),
  ],
  targets,
  netCents: 130000,
  closing: { possible: true, reason: null, preview: { periodKey: '2026-11', periodLabel: 'Novembre 2026', capitalizationDate: '2026-11-30', resultCents: 130000, stockBefore: 1000, stockAfter: 2300, conditions: [] } },
  canClose: false,
  remaining: ['1 charge à régler ou décider', '1 décision à prendre ou reporter'],
  impacts: {
    incomeCents: 200000, chargeCents: 90000,
    next: { key: '2026-12', label: 'Décembre 2026', start: '2026-12-01', end: '2026-12-31' },
    capitalization: { resultCents: 130000, stockBefore: 1000, stockAfter: 2300, date: '2026-11-30', provisional: false },
    recurring: { count: 6, incomeCents: 200000, chargeCents: 90000 },
    planned: { count: 0, incomeCents: 0, chargeCents: 0 },
    projects: { count: 0, incomeCents: 0, chargeCents: 0 },
    deferred: { count: 1, incomeCents: 0, chargeCents: 12000, intoNext: { count: 0, incomeCents: 0, chargeCents: 0 }, byCycle: [
      { key: '2027-02', label: 'Février 2027', start: '2027-02-01', count: 1, incomeCents: 0, chargeCents: 12000, points: [{ id: 'carreaux', label: 'Carreaux', group: 'projects', direction: 'charge', plannedCents: 12000, project: 'Cuisine' }] },
    ] },
    decisions: { count: 1, points: [{ id: 'overrun:ovr_1', label: 'Dépassement à autoriser · Cuisine', project: 'Cuisine', plannedCents: 15000, state: 'open' }] },
    balanceCents: 110000,
    opensEntries: true,
  },
  actions,
  checks,
  lastClosure: null,
  ...over,
});

/** Demande de dépassement du projet « Cuisine », telle que la rend la fiche du projet. */
export const overrun = {
  id: 'ovr_1', revision: 2, budgetId: 'bud_c', taskId: null, reason: 'reglement', reasonLabel: 'Règlement au-delà de l’enveloppe', amountCents: 15000, note: null,
  status: 'pending', statusLabel: 'En attente', requestedAt: '2026-11-10', decidedAt: null, billingDate: null, periodKey: null, billedAt: null,
  taskTitle: null, budgetName: 'Cuisine', coreProjectId: 'prj_c',
};

/** Plafonds du cycle : le poste Alimentation au-delà du sien. */
export const caps = {
  context: { period: { key: '2026-11', label: 'Novembre 2026' } },
  lifeBudget: { budgetId: 'bud_vie', revision: 3, capsCents: { 'std:alimentation': 77000 } },
  centers: [{ ref: 'std:alimentation', label: 'Alimentation', standard: true, paidCents: 21950, toPayCents: 57000, engagedCents: 78950, capCents: 77000, marginCents: -1950, usedPct: 103, over: true, near: false, level: 'over', lineCount: 3 }],
  overCount: 1, alerts: [], levels: { mid: 50, high: 80, near: 90 },
};

export const bilan = {
  context: null,
  bilan: {
    source: 'provisoire', status: 'ended', period: { key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30' },
    flows: { receivedCents: 200000, spentCents: 70000, resultCents: 130000, savingsRatePct: 65, plannedResultCents: 110000, savingsTargetCents: null, receivedCount: 1, paidCount: 2 },
    natures: [{ key: 'indispensable', label: 'Indispensables', paidCents: 70000, count: 2, sharePct: 100 }],
    highlights: [{ kind: 'result', tone: 'positive', title: 'Cycle excédentaire à ce jour', text: '+1 300,00 € à verser au patrimoine.' }],
  },
};
