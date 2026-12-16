// Repères financiers et actions des pages du projet de vie.
// Fonctions pures : aucun appel, aucun état ; les montants restent ceux de l'API (centimes).
import { BpmLifeManagement, LifeHealth, LifeNature, LifeVoletKey } from '../data/bpm-life.models';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { cents, percentText, shortDate, signedCents } from '../../../core/format';
import { FUNDING } from '../ui/project-funding';
import { LifeGauge, LifeGaugeTone, LifeGaugeValue } from './life-gauge';

export type VoletAction = 'entry-income' | 'entry-charge';

export interface VoletLink {
  label: string;
  link?: string;
  fragment?: string;
  queryParams?: Record<string, string>;
  action?: VoletAction;
}

export interface VoletView {
  key: LifeVoletKey;
  index: number;
  title: string;
  link: VoletLink;
  health: LifeHealth;
  healthLabel: string;
  tag: string;
  description: string;
  facts: (LifeGaugeValue & { note?: string })[];
  gauge: LifeGauge;
  /** Jauge sans objet (aucun projet…) : la carte reste courte au lieu d'afficher des zéros. */
  hideGauge?: boolean;
  alert: string | null;
  disclosure: { label: string; summary: string };
  primary: VoletLink;
  actions: VoletLink[];
  figures: (LifeGaugeValue & { pending?: boolean })[];
}

export const HEALTH_TONE: Record<LifeHealth, LifeGaugeTone> = { ok: 'green', watch: 'orange', alert: 'red', unknown: 'unknown' };

const ratio = (part: number | null | undefined, whole: number | null | undefined) =>
  part === null || part === undefined || !whole || whole <= 0 ? null : Math.round((part / whole) * 1000) / 10;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const listOf = (labels: string[]) =>
  !labels.length ? texteDuSite('libelle.bpm.life-volets.aucun-poste-pour-linstant') : labels.length === 1 ? labels[0].toLowerCase() : `${labels.slice(0, -1).join(', ').toLowerCase()} et ${labels.at(-1)!.toLowerCase()}`;

type CycleFlows = NonNullable<BpmLifeManagement['cycle']['flows']>;

/** Légende du cycle : les avances (réglées au cycle précédent) sont nommées, sinon le solde paraît inexpliqué. */
function cycleCaption(f: CycleFlows): string {
  const parts = [`À recevoir ${cents(f.toReceiveCents)}`, `À payer ${cents(f.toPayCents)}`, texteDuSite('libelle.bpm.life-volets.budget-initial-montant', { montant: signedCents(f.initialBudgetCents) })];
  if (f.advanceReceivedCents) parts.push(`Reçu d’avance ${cents(f.advanceReceivedCents)}`);
  if (f.advancePaidCents) parts.push(`Payé d’avance ${cents(f.advancePaidCents)}`);
  if (f.advanceReceivedCents || f.advancePaidCents) parts.push(texteDuSite('libelle.bpm.life-volets.avances-comprises-montant', { montant: signedCents(f.balancedCents) }));
  if (f.incomeGapCents) parts.push(texteDuSite('libelle.bpm.life-volets.ecart-recu-prevu-montant', { montant: signedCents(f.incomeGapCents) }));
  if (f.unrealizedIncomeCents) parts.push(texteDuSite('libelle.bpm.life-volets.jamais-recu-montant', { montant: cents(f.unrealizedIncomeCents) }));
  if (f.unrealizedChargeCents) parts.push(texteDuSite('libelle.bpm.life-volets.jamais-regle-montant', { montant: cents(f.unrealizedChargeCents) }));
  return parts.join(' · ');
}

function cycleVolet(d: BpmLifeManagement): VoletView {
  const c = d.cycle;
  const f = c.flows;
  const p = c.period;
  const kept = f ? ratio(f.netCents, f.receivedCents) : null;
  return {
    key: 'cycle',
    index: 1,
    title: p ? c.label : 'Cycle à configurer',
    link: { label: texteDuSite('libelle.bpm.life-volets.tableau-de-bord'), link: '/tableau-de-bord' },
    health: c.health,
    healthLabel: c.healthLabel,
    tag: !p ? 'Jour d’ancrage à choisir' : c.reading === 'closed' ? `${p.label} · clôturé` : c.reading === 'ended' ? `${p.label} · à clôturer` : texteDuSite('libelle.bpm.life-volets.libelle-cloture-le-date', { libelle: p.label, date: shortDate(p.end) }),
    description: texteDuSite('libelle.bpm.life-volets.ce-qui-entre-ce-qui-sort'),
    facts: [
      { label: texteDuSite('libelle.bpm.life-cycle-summary.jours-restants'), value: c.days ? `${c.days.left}` : '—', note: c.days ? `sur ${c.days.total} jours` : 'Cycle à configurer' },
      {
        label: texteDuSite('libelle.bpm.life-volets.entrees-recues'),
        value: f ? `${f.receivedCount} / ${f.incomeCount}` : '—',
        note: [
          f?.nextIncome ? `Prochaine : ${shortDate(f.nextIncome.plannedDate)}` : f?.incomeCount ? texteDuSite('libelle.bpm.life-volets.toutes-recues') : texteDuSite('libelle.bpm.life-volets.aucune-entree-prevue'),
          f?.advanceReceivedCount ? `dont ${count(f.advanceReceivedCount, 'reçue', 'reçues')} d’avance` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      },
      { label: 'Taux d’épargne', value: percentText(f?.savingsRatePct ?? null), note: texteDuSite('libelle.bpm.life-volets.part-des-entrees-conservee') },
    ],
    gauge: {
      heading: texteDuSite('libelle.bpm.life-volets.budget-du-cycle'),
      signal: c.healthLabel,
      tone: HEALTH_TONE[c.health],
      first: { label: 'Reçu', value: cents(f?.receivedCents), amountCents: f?.receivedCents, flow: 'income' },
      middle: { label: 'Dépensé', value: cents(f?.paidCents), amountCents: f?.paidCents, flow: 'expense', kind: 'spend' },
      last: c.reading === 'closed' ? { label: texteDuSite('libelle.bpm.life-cycle-summary.resultat-cloture'), value: signedCents(c.closedResultCents), amountCents: c.closedResultCents } : { label: texteDuSite('libelle.bpm.life-cycle-summary.solde-prevu-a-la-cloture'), value: signedCents(f?.expectedCents), amountCents: f?.expectedCents },
      meter: {
        percent: kept === null ? null : Math.max(0, kept),
        label: `${percentText(kept, 0)} conservé`,
        aria: kept === null ? texteDuSite('libelle.bpm.life-volets.aucune-entree-recue') : texteDuSite('libelle.bpm.life-volets.pourcentage-des-entrees-recues-restent-apres', { pourcentage: percentText(kept, 0) }),
      },
      caption: f ? cycleCaption(f) : null,
      band: c.days
        ? { label: texteDuSite('libelle.bpm.life-volets.periode-ecoulee'), value: `${c.days.elapsed}`, unit: 'j', sub: `sur ${c.days.total} j`, percent: c.days.elapsedPct, percentLabel: percentText(c.days.elapsedPct, 0), tone: 'blue' }
        : { label: texteDuSite('libelle.bpm.life-volets.periode-ecoulee'), value: '—', percent: null, percentLabel: 'À configurer', tone: 'unknown', note: texteDuSite('libelle.bpm.life-volets.choisissez-le-jour-dancrage-du-cycle') },
    },
    alert: c.alert,
    disclosure: {
      label: texteDuSite('libelle.bpm.life-volets.entrees-ecarts-du-cycle'),
      summary: f ? texteDuSite('libelle.bpm.life-volets.entrees-prevues-ecart-au-budget-initial', { nombre: f.incomeCount, montant: signedCents(f.gapToInitialCents) }) : 'Cycle à configurer',
    },
    primary: { label: texteDuSite('libelle.bpm.life-volets.ouvrir-le-tableau-de-bord'), link: '/tableau-de-bord' },
    actions: [
      { label: texteDuSite('libelle.bpm.operation-editor.saisir-une-entree'), action: 'entry-income' },
      { label: texteDuSite('libelle.bpm.bpm.screens.preparer-le-budget-type'), link: '/projet-de-vie/budget-type' },
      { label: texteDuSite('libelle.bpm.life-volets.registre-des-flux'), link: '/tableau-de-bord/entrees' },
      { label: texteDuSite('libelle.bpm.bpm.screens.ancrage-du-cycle'), link: '/app/reglages/cycle' },
    ],
    figures: [
      { label: 'À recevoir', value: cents(f?.toReceiveCents), amountCents: f?.toReceiveCents, flow: 'income' },
      c.reading === 'closed'
        ? { label: texteDuSite('libelle.bpm.life-volets.jamais-recues'), value: `${f?.unrealizedIncomeCount ?? 0}`, pending: (f?.unrealizedIncomeCount ?? 0) > 0 }
        : { label: texteDuSite('libelle.bpm.life-volets.entrees-en-retard'), value: `${f?.lateIncomeCount ?? 0}`, pending: (f?.lateIncomeCount ?? 0) > 0 },
    ],
  };
}

/** Légende des charges : plafonds, puis ce qui explique que Prévu ≠ Réglé + Reste à payer. */
function natureCaption(x: LifeNature): string {
  const overCenters = x.rows.filter((r) => r.over).length;
  const parts = [
    x.capCents === null
      ? texteDuSite('libelle.bpm.center.aucun-plafond')
      : `Plafonds ${cents(x.capCents)} · marge ${signedCents(x.marginCents)}${overCenters ? ` · ${count(overCenters, 'poste dépassé', 'postes dépassés')}` : ''}`,
  ];
  if (x.realizationGapCents) parts.push(texteDuSite('libelle.bpm.life-volets.ecart-regle-prevu-montant', { montant: signedCents(x.realizationGapCents) }));
  if (x.otherCyclePaidCents) parts.push(texteDuSite('libelle.bpm.life-volets.dont-montant-regles-pour-un-autre', { montant: cents(x.otherCyclePaidCents) }));
  return parts.join(' · ');
}

function natureVolet(x: LifeNature): VoletView {
  const essential = x.key === 'indispensable';
  const settled = ratio(x.settledCount, x.lineCount);
  return {
    key: x.key,
    index: essential ? 2 : 3,
    title: x.label,
    link: { label: x.label, link: '/depenses/registre', queryParams: { nature: x.key } },
    health: x.health,
    healthLabel: x.healthLabel,
    tag: count(x.centers.length, 'poste'),
    description: essential ? texteDuSite('libelle.bpm.life-volets.ce-quil-faut-payer-pour-vivre') : texteDuSite('libelle.bpm.life-volets.la-vie-de-tous-les-jours'),
    facts: essential
      ? [
          { label: texteDuSite('libelle.bpm.life-volets.montant-en-retard'), value: cents(x.lateCents), amountCents: x.lateCents, amountTone: x.lateCents ? 'danger' : 'info', note: x.lateCount ? count(x.lateCount, 'échéance') : texteDuSite('libelle.bpm.life-volets.aucun-retard') },
          { label: texteDuSite('libelle.bpm.life-volets.prochaine-echeance'), value: x.next ? shortDate(x.next.plannedDate) : '—', note: x.next ? `${x.next.label} · ${cents(x.next.plannedCents)}` : texteDuSite('libelle.bpm.life-volets.rien-a-venir-dans-le-cycle') },
          { label: texteDuSite('libelle.site.cycle-test.moyenne-mensuelle'), value: cents(x.monthlyAverageCents), amountCents: x.monthlyAverageCents, amountTone: 'info', note: texteDuSite('libelle.bpm.act-budget-type.budget-type') },
        ]
      : [
          { label: texteDuSite('libelle.bpm.life-volets.disponible-pour-profiter'), value: signedCents(x.availableCents ?? null), amountCents: x.availableCents ?? null, note: x.availableCents === null || x.availableCents === undefined ? (x.availableReason ?? texteDuSite('libelle.bpm.act-guidance.non-calculable')) : texteDuSite('libelle.bpm.life-volets.apres-epargne-visee-et-provisions') },
          { label: texteDuSite('libelle.bpm.objectives.par-semaine'), value: cents(x.weeklyCents ?? null), amountCents: x.weeklyCents ?? null, note: texteDuSite('libelle.bpm.life-volets.montant-indicatif') },
          { label: texteDuSite('libelle.site.cycle-test.moyenne-mensuelle'), value: cents(x.monthlyAverageCents), amountCents: x.monthlyAverageCents, amountTone: 'info', note: texteDuSite('libelle.bpm.act-budget-type.budget-type') },
        ],
    gauge: {
      heading: texteDuSite('libelle.bpm.life-volets.paiements-du-cycle'),
      signal: x.healthLabel,
      tone: HEALTH_TONE[x.health],
      first: { label: 'Prévu', value: cents(x.plannedCents), amountCents: x.plannedCents, flow: 'expense' },
      middle: { label: essential ? 'Réglé' : 'Dépensé', value: cents(x.paidCents), amountCents: x.paidCents, flow: 'expense', kind: 'spend' },
      last: { label: 'Reste à payer', value: cents(x.toPayCents), amountCents: x.toPayCents, flow: 'expense' },
      meter: {
        percent: x.consumedPct,
        label: `${percentText(x.consumedPct, 0)} réglé`,
        aria: x.consumedPct === null ? texteDuSite('libelle.bpm.life-volets.aucune-charge-prevue') : texteDuSite('libelle.bpm.life-volets.pourcentage-du-prevu-est-regle', { pourcentage: percentText(x.consumedPct, 0) }),
      },
      caption: natureCaption(x),
      band: essential
        ? { label: texteDuSite('libelle.bpm.life-volets.echeances-reglees'), value: `${x.settledCount}`, sub: `sur ${x.lineCount}`, percent: settled, percentLabel: settled === null ? texteDuSite('libelle.bpm.life-volets.aucune-echeance') : percentText(settled, 0), tone: x.lateCount ? 'yellow' : 'green' }
        : { label: texteDuSite('libelle.bpm.life-volets.part-des-depenses-du-cycle'), value: percentText(x.shareOfPaidPct, 0), sub: texteDuSite('libelle.bpm.life-volets.du-depense-total'), percent: x.shareOfPaidPct, percentLabel: x.shareOfPaidPct === null ? texteDuSite('libelle.bpm.life-volets.rien-de-depense') : percentText(x.shareOfPaidPct, 0), tone: 'blue' },
    },
    alert: x.alert,
    disclosure: { label: 'Postes & échéances', summary: texteDuSite('libelle.bpm.life-volets.postes-echeances-dans-le-cycle', { liste: capitalize(listOf(x.centers.map((c) => c.label))), nombre: x.lineCount }) },
    primary: { label: essential ? texteDuSite('libelle.bpm.life-volets.ouvrir-les-depenses-indispensables') : texteDuSite('libelle.bpm.life-volets.ouvrir-les-depenses-courantes'), link: '/depenses/registre', queryParams: { nature: x.key } },
    actions: [
      { label: texteDuSite('libelle.bpm.operation-editor.saisir-une-depense'), action: 'entry-charge' },
      { label: texteDuSite('libelle.bpm.life-volets.echeances-en-retard'), link: '/depenses/registre', queryParams: { nature: x.key, status: 'late' } },
      { label: texteDuSite('libelle.bpm.life-volets.plafonds-des-postes'), link: '/plafonds' },
      essential ? { label: 'Échéances à traiter', link: '/projet-de-vie/echeances' } : { label: texteDuSite('libelle.bpm.life-volets.fixer-les-objectifs'), link: '/vision/reperes', fragment: 'objectifs-budgetaires' },
    ],
    figures: essential
      ? [
          { label: texteDuSite('libelle.bpm.life-volets.echeances-en-retard'), value: `${x.lateCount}`, pending: x.lateCount > 0 },
          { label: texteDuSite('libelle.bpm.life-volets.a-regler-aujourdhui'), value: `${x.dueTodayCount}`, pending: x.dueTodayCount > 0 },
        ]
      : [
          { label: texteDuSite('libelle.bpm.life-volets.disponible-pour-profiter'), value: signedCents(x.availableCents ?? null), amountCents: x.availableCents ?? null },
          { label: texteDuSite('libelle.bpm.objectives.par-semaine'), value: cents(x.weeklyCents ?? null), amountCents: x.weeklyCents ?? null },
        ],
  };
}

function projectsVolet(d: BpmLifeManagement): VoletView {
  const p = d.projects;
  const decisions = p.pendingRequests.length + p.taskRequestCount;
  const remaining = ratio(p.remainingCents, p.allocatedCents + p.approvedOverrunCents);
  const funded = ratio(p.fundedCount, p.projectCount);
  return {
    key: 'projets',
    index: 4,
    title: p.label,
    link: { label: texteDuSite('libelle.bpm.bpm.screens.projets-de-la-vie'), link: '/projet-de-vie/projets' },
    health: p.health,
    healthLabel: p.healthLabel,
    tag: `${p.fundedCount} / ${p.projectCount} financé${p.fundedCount > 1 ? 's' : ''}`,
    description: p.projectCount
      ? texteDuSite('libelle.bpm.life-volets.les-enveloppes-des-autres-projets-leurs')
      : texteDuSite('libelle.bpm.life-volets.aucun-projet-de-la-vie-pour'),
    facts: !p.projectCount ? [{ label: texteDuSite('libelle.bpm.bpm.screens.projets-de-la-vie'), value: '0', note: texteDuSite('libelle.bpm.life-volets.creer-un-projet-pour-lui-attribuer') }] : [
      { label: texteDuSite('libelle.bpm.bpm.screens.projets-finances'), value: `${p.fundedCount} / ${p.projectCount}`, note: p.unfundedCount ? texteDuSite('libelle.bpm.life-volets.nombre-sans-enveloppe', { nombre: p.unfundedCount }) : p.projectCount ? texteDuSite('libelle.bpm.life-volets.tous-dotes-dune-enveloppe') : texteDuSite('libelle.bpm.life-volets.aucun-projet') },
      { label: texteDuSite('libelle.bpm.life-volets.regle-valide-ce-cycle'), value: cents(p.periodPaidCents), amountCents: p.periodPaidCents, flow: 'expense', note: texteDuSite('libelle.bpm.life-volets.compte-dans-le-depense') },
      {
        label: texteDuSite('libelle.bpm.life-management.decisions-attendues'),
        value: `${decisions}`,
        note: p.billable.length ? `${cents(p.billableCents)} à facturer` : p.nextBillingDate ? texteDuSite('libelle.bpm.life-volets.facturation-le-date', { date: shortDate(p.nextBillingDate) }) : 'Rien à facturer',
      },
    ],
    gauge: {
      heading: texteDuSite('libelle.bpm.life-volets.enveloppes-des-projets'),
      signal: p.healthLabel,
      tone: HEALTH_TONE[p.health],
      first: { label: FUNDING.envelopes, value: cents(p.allocatedCents), amountCents: p.allocatedCents, amountTone: 'info' },
      middle: { label: FUNDING.paidOnEnvelopes, value: cents(p.paidCents), amountCents: p.paidCents, flow: 'expense', kind: 'spend' },
      last: { label: FUNDING.remaining, value: cents(p.remainingCents), amountCents: p.remainingCents },
      meter: { percent: remaining, label: `${percentText(remaining, 0)} restant`, aria: remaining === null ? texteDuSite('libelle.bpm.life-volets.aucune-enveloppe-attribuee') : texteDuSite('libelle.bpm.life-volets.pourcentage-des-enveloppes-restent-a-consommer', { pourcentage: percentText(remaining, 0) }) },
      caption: p.approvedOverrunCents ? texteDuSite('libelle.bpm.life-volets.dont-montant-de-depassement-autorise-montant2', { montant: cents(p.approvedOverrunCents), montantB: cents(p.availableCents) }) : texteDuSite('libelle.bpm.life-volets.montant-a-repartir-entre-les-taches', { montant: cents(p.availableCents) }),
      band: { label: texteDuSite('libelle.bpm.bpm.screens.projets-finances'), value: `${p.fundedCount}`, sub: `sur ${p.projectCount}`, percent: funded, percentLabel: funded === null ? texteDuSite('libelle.bpm.life-volets.aucun-projet') : percentText(funded, 0), tone: p.unfundedCount ? 'yellow' : 'green' },
    },
    hideGauge: !p.projectCount,
    alert: p.alert,
    disclosure: { label: 'Projets & décisions', summary: `${count(p.projectCount, 'projet')} · ${count(decisions, 'décision attendue', 'décisions attendues')}` },
    // Parcours le plus courant d'abord : décider ce qui attend, sinon piloter les projets.
    primary: !p.projectCount
      ? { label: texteDuSite('libelle.bpm.life-volets.creer-un-projet-de-la-vie'), link: '/app/gestion-projet/nouveau' }
      : decisions > 0
        ? { label: texteDuSite('libelle.bpm.life-volets.accorder-ou-refuser-nombre', { nombre: decisions }), link: '/projet-de-vie/financement', fragment: 'project-decisions-title' }
        : { label: texteDuSite('libelle.bpm.life-volets.ouvrir-les-projets'), link: '/projet-de-vie/projets' },
    actions: !p.projectCount ? [] : [
      decisions > 0 ? { label: texteDuSite('libelle.bpm.life-volets.ouvrir-les-projets'), link: '/projet-de-vie/projets' } : { label: texteDuSite('libelle.bpm.life-volets.ouvrir-les-demandes'), link: '/projet-de-vie/financement', fragment: 'project-decisions-title' },
      { label: texteDuSite('libelle.bpm.life-volets.depenses-des-projets-a-regler'), link: '/projet-de-vie/echeances', fragment: 'life-due' },
      { label: texteDuSite('libelle.bpm.life-volets.attribuer-une-enveloppe'), link: '/projet-de-vie/financement', queryParams: { filter: 'unfunded' } },
      { label: texteDuSite('libelle.bpm.life-volets.taches-des-projets'), link: '/app/taches' },
    ],
    figures: !p.projectCount ? [] : [
      { label: 'À facturer', value: cents(p.billableCents), amountCents: p.billableCents, amountTone: 'warning', pending: p.billable.length > 0 },
      { label: texteDuSite('libelle.bpm.life-management.decisions-attendues'), value: `${decisions}`, pending: decisions > 0 },
    ],
  };
}

function resultsGauge(d: BpmLifeManagement): Omit<LifeGauge, 'band'> {
  const r = d.results;
  const s = r.surplus;
  const base = { signal: r.healthLabel, tone: HEALTH_TONE[r.health] };
  if (s) {
    return {
      ...base,
      heading: 'Objectif d’excédent',
      first: { label: 'Objectif', value: cents(s.targetCents), amountCents: s.targetCents, amountTone: 'info' },
      middle: { label: 'Cumulé', value: signedCents(s.cumulatedCents), amountCents: s.cumulatedCents, kind: s.cumulatedCents >= 0 ? 'gain' : 'spend' },
      last: { label: 'Reste à dégager', value: cents(s.remainingCents), amountCents: s.remainingCents, amountTone: 'warning' },
      meter: { percent: s.progressPct, label: `${percentText(s.progressPct, 0)} atteint`, aria: s.progressPct === null ? 'Objectif d’excédent à fixer' : texteDuSite('libelle.bpm.life-volets.pourcentage-de-lobjectif-dexcedent-atteint', { pourcentage: percentText(s.progressPct, 0) }) },
      caption: texteDuSite(s.onTrack ? 'libelle.bpm.life-volets.par-cycle-en-avance' : 'libelle.bpm.life-volets.par-cycle-en-retard', { montant: cents(s.perPeriodCents), debut: s.startKey, fin: s.endKey, ecart: cents(Math.abs(s.gapCents)) }),
    };
  }
  if (r.savingsTargetCents !== null) {
    const met = ratio(r.metCount, r.count);
    return {
      ...base,
      heading: texteDuSite('libelle.bpm.life-volets.epargne-visee'),
      first: { label: texteDuSite('libelle.bpm.life-volets.visee-par-cycle'), value: cents(r.savingsTargetCents), amountCents: r.savingsTargetCents, amountTone: 'info' },
      middle: { label: texteDuSite('libelle.bpm.life-volets.cumul-des-resultats'), value: signedCents(r.totalCents), amountCents: r.totalCents, kind: r.totalCents >= 0 ? 'gain' : 'spend' },
      last: { label: texteDuSite('libelle.bpm.life-volets.moyenne-par-cycle'), value: signedCents(r.averageCents), amountCents: r.averageCents },
      meter: { percent: met, label: `${percentText(met, 0)} à l’objectif`, aria: met === null ? texteDuSite('libelle.bpm.life-volets.aucun-cycle-cloture') : texteDuSite('libelle.bpm.life-volets.pourcentage-des-cycles-atteignent-lepargne-visee', { pourcentage: percentText(met, 0) }) },
      caption: texteDuSite('libelle.bpm.life-volets.un-objectif-dexcedent-sur-plusieurs-cycles'),
    };
  }
  const positive = ratio(r.positiveCount, r.count);
  return {
    ...base,
    heading: texteDuSite('libelle.bpm.life-volets.resultats-des-cycles'),
    first: { label: texteDuSite('libelle.bpm.life-volets.cumul-des-resultats'), value: signedCents(r.totalCents), amountCents: r.totalCents },
    middle: { label: texteDuSite('libelle.bpm.life-volets.meilleur-cycle'), value: signedCents(r.best?.resultCents ?? null), amountCents: r.best?.resultCents ?? null, kind: 'gain' },
    last: { label: texteDuSite('libelle.bpm.life-volets.moins-bon-cycle'), value: signedCents(r.worst?.resultCents ?? null), amountCents: r.worst?.resultCents ?? null },
    meter: { percent: positive, label: `${percentText(positive, 0)} positifs`, aria: positive === null ? texteDuSite('libelle.bpm.life-volets.aucun-cycle-cloture') : texteDuSite('libelle.bpm.life-volets.pourcentage-des-cycles-clotures-sont-positifs', { pourcentage: percentText(positive, 0) }) },
    caption: texteDuSite('libelle.bpm.life-volets.fixez-un-objectif-dexcedent-dans-patrimoine'),
  };
}

export function resultsVolet(d: BpmLifeManagement): VoletView {
  const r = d.results;
  const cur = r.current;
  const reached = cur && cur.targetCents ? ratio(cur.expectedCents, cur.targetCents) : null;
  const closable = !!r.closing?.possible && !!r.firstOpen;
  const history: VoletLink = { label: texteDuSite('libelle.bpm.life-volets.comparer-les-periodes'), link: '/tableau-de-bord', fragment: 'bm-history' };
  return {
    key: 'resultats',
    index: 5,
    title: r.label,
    link: { label: texteDuSite('libelle.bpm.life-volets.historique-des-cycles'), link: '/tableau-de-bord', fragment: 'bm-history' },
    health: r.health,
    healthLabel: r.healthLabel,
    tag: count(r.count, texteDuSite('libelle.bpm.life-volets.cycle-cloture'), texteDuSite('libelle.bpm.life-volets.cycles-clotures')),
    description: texteDuSite('libelle.bpm.life-volets.chaque-cloture-verse-son-resultat-positif'),
    facts: [
      { label: texteDuSite('libelle.bpm.life-volets.cycles-positifs'), value: `${r.positiveCount} / ${r.count}`, note: r.negativeCount ? count(r.negativeCount, 'négatif', 'négatifs') : r.count ? texteDuSite('libelle.bpm.life-volets.aucun-negatif') : texteDuSite('libelle.bpm.life-volets.aucun-cycle-cloture') },
      { label: texteDuSite('libelle.bpm.life-volets.moyenne-par-cycle'), value: signedCents(r.averageCents), amountCents: r.averageCents, note: texteDuSite('libelle.bpm.life-volets.resultats-capitalises') },
      { label: texteDuSite('libelle.bpm.life-volets.dernier-resultat'), value: signedCents(r.last?.resultCents ?? null), amountCents: r.last?.resultCents ?? null, note: r.last?.periodLabel ?? texteDuSite('libelle.bpm.life-volets.aucune-cloture') },
    ],
    gauge: {
      ...resultsGauge(d),
      band: cur
        ? {
            label: d.cycle.reading === 'current' ? texteDuSite('libelle.bpm.life-volets.cycle-en-cours') : texteDuSite('libelle.bpm.life-volets.cycle-lu', { libelle: d.cycle.period?.label ?? '' }),
            value: signedCents(cur.expectedCents), amountCents: cur.expectedCents,
            sub: cur.targetCents === null ? 'prévu à la clôture' : `prévu · objectif ${cents(cur.targetCents)}`,
            percent: reached,
            percentLabel: cur.targetCents === null ? texteDuSite('libelle.bpm.objectives.sans-objectif') : cur.meetsTarget ? texteDuSite('libelle.bpm.life-volets.objectif-tenu') : 'Sous l’objectif',
            tone: cur.targetCents === null ? 'unknown' : cur.meetsTarget ? 'green' : 'yellow',
            note: r.surplus && !r.surplus.reached && r.surplus.requiredPerPeriodCents !== null ? texteDuSite('libelle.bpm.life-volets.pour-atteindre-lobjectif-montant-par-cycle', { montant: cents(r.surplus.requiredPerPeriodCents) }) : null,
          }
        : null,
    },
    alert: r.alert,
    disclosure: { label: texteDuSite('libelle.bpm.life-volets.resultats-cycle-par-cycle'), summary: `${count(r.count, 'clôture')} · cumul ${signedCents(r.totalCents)}` },
    primary: closable ? { label: texteDuSite('libelle.bpm.life-volets.preparer-la-cloture-libelle', { libelle: r.firstOpen!.label }), link: '/projet-de-vie/cloture', fragment: 'life-closing-title' } : history,
    actions: [
      { label: 'Objectif d’excédent', link: '/vision/reperes', fragment: 'objectifs-budgetaires' },
      closable ? history : { label: texteDuSite('libelle.bpm.life-volets.preparer-la-cloture'), link: '/projet-de-vie/cloture', fragment: 'life-closing-title' },
      { label: texteDuSite('libelle.bpm.life-volets.epargne-visee'), link: '/vision/reperes', fragment: 'epargne' },
      { label: texteDuSite('libelle.bpm.life-volets.projection-du-patrimoine'), link: '/vision/projection' },
    ],
    figures: [
      { label: 'À clôturer', value: `${r.toCloseCount}`, pending: r.toCloseCount > 0 },
      { label: 'Cycles à l’objectif', value: `${r.metCount} / ${r.count}` },
    ],
  };
}

function patrimoineVolet(d: BpmLifeManagement): VoletView {
  const p = d.patrimoine;
  const reached = p.objectiveCents !== null && p.stockCents !== null && p.progressPct !== null && p.progressPct >= 100;
  return {
    key: 'patrimoine',
    index: 6,
    title: p.label,
    link: { label: texteDuSite('libelle.bpm.life-volets.cap-patrimonial'), link: '/vision/reperes', fragment: 'cap-patrimonial' },
    health: p.health,
    healthLabel: p.healthLabel,
    tag: texteDuSite('libelle.bpm.life-volets.patrimoine-unique'),
    description: texteDuSite('libelle.bpm.life-volets.le-stock-douverture-et-les-resultats'),
    facts: [
      { label: 'Stock d’ouverture', value: cents(p.openingStockCents), amountCents: p.openingStockCents, note: p.openingDate ? `au ${shortDate(p.openingDate)}` : 'Date à renseigner' },
      { label: texteDuSite('libelle.bpm.life-volets.resultats-capitalises'), value: signedCents(p.capitalizedCents), amountCents: p.capitalizedCents, note: count(p.capitalizationCount, 'clôture') },
      { label: texteDuSite('libelle.bpm.dashboard-parts.objectif-de-stock'), value: cents(p.objectiveCents), amountCents: p.objectiveCents, amountTone: 'info', note: p.objectiveCents === null ? 'À fixer' : p.progressPct === null ? texteDuSite('libelle.bpm.life-volets.avancement-a-mesurer-stock-inconnu') : `${percentText(p.progressPct, 0)} atteint` },
    ],
    gauge: {
      heading: texteDuSite('libelle.bpm.life-volets.stock-enregistre-et-estimation'),
      signal: p.healthLabel,
      tone: HEALTH_TONE[p.health],
      first: { label: texteDuSite('libelle.bpm.dashboard-parts.stock-enregistre'), value: cents(p.stockCents), amountCents: p.stockCents },
      middle: { label: texteDuSite('libelle.bpm.life-volets.effet-du-cycle'), value: signedCents(p.effectCents), amountCents: p.effectCents, kind: (p.effectCents ?? 0) >= 0 ? 'gain' : 'spend' },
      last: { label: texteDuSite('libelle.bpm.life-volets.estimation-apres-le-cycle'), value: cents(p.afterCents), amountCents: p.afterCents },
      meter: { percent: p.progressPct, label: `${percentText(p.progressPct, 0)} de l’objectif`, aria: p.progressPct !== null ? texteDuSite('libelle.bpm.life-volets.pourcentage-de-lobjectif-de-stock', { pourcentage: percentText(p.progressPct, 0) }) : p.objectiveCents !== null && p.stockCents === null ? 'Stock d’ouverture à renseigner' : texteDuSite('libelle.bpm.life-volets.objectif-de-stock-a-fixer') },
      caption: p.expectedAfterCents !== null ? texteDuSite('libelle.bpm.life-volets.si-tout-le-prevu-se-realise', { montant: cents(p.expectedAfterCents) }) : null,
      band:
        p.objectiveCents !== null
          ? p.progressPct === null
            ? { label: texteDuSite('libelle.bpm.life-volets.reste-pour-lobjectif'), value: cents(p.remainingCents), amountCents: p.remainingCents, sub: `objectif ${cents(p.objectiveCents)}`, percent: null, percentLabel: 'À mesurer', tone: 'unknown', note: texteDuSite('libelle.bpm.life-volets.renseignez-le-stock-douverture-lavancement-se') }
            : reached
              ? { label: texteDuSite('libelle.bpm.life-volets.objectif-atteint'), value: signedCents(p.stockCents! - p.objectiveCents), amountCents: p.stockCents! - p.objectiveCents, sub: texteDuSite('libelle.bpm.life-volets.au-dela-de-lobjectif-de-montant', { montant: cents(p.objectiveCents) }), percent: p.progressPct, percentLabel: percentText(p.progressPct, 0), tone: 'green', note: texteDuSite('libelle.bpm.life-volets.le-cap-est-franchi-fixez-un') }
              : { label: texteDuSite('libelle.bpm.life-volets.reste-pour-lobjectif'), value: cents(p.remainingCents), amountCents: p.remainingCents, sub: `objectif ${cents(p.objectiveCents)}`, percent: p.progressPct, percentLabel: percentText(p.progressPct, 0), tone: 'green' }
          : { label: texteDuSite('libelle.bpm.dashboard-parts.objectif-de-stock'), value: 'À fixer', percent: null, percentLabel: texteDuSite('libelle.bpm.objectives.sans-objectif'), tone: 'unknown', note: texteDuSite('libelle.bpm.life-volets.fixez-un-cap-dans-la-page') },
    },
    alert: p.alert,
    disclosure: { label: 'Accumulation & capitalisations', summary: `${count(p.capitalizationCount, 'capitalisation')} · stock ${cents(p.stockCents)}` },
    primary: { label: texteDuSite('libelle.bpm.life-volets.cap-patrimonial'), link: '/vision/reperes', fragment: 'cap-patrimonial' },
    actions: [
      { label: texteDuSite('libelle.bpm.life-volets.projeter-le-patrimoine'), link: '/vision/projection' },
      { label: texteDuSite('libelle.bpm.life-volets.objectifs-de-vie'), link: '/vision', fragment: 'life-dated-goals' },
      { label: texteDuSite('libelle.bpm.life-volets.ouvrir-les-resultats-capitalises'), link: '/projet-de-vie/bilans', fragment: 'bl-history-title' },
      { label: texteDuSite('libelle.bpm.life-volets.calendrier-budgetaire'), link: '/calendrier-budget' },
    ],
    figures: [
      reached ? { label: texteDuSite('libelle.bpm.life-volets.au-dela-de-lobjectif'), value: signedCents(p.stockCents! - p.objectiveCents!), amountCents: p.stockCents! - p.objectiveCents! } : { label: texteDuSite('libelle.bpm.life-volets.reste-pour-lobjectif'), value: cents(p.remainingCents), amountCents: p.remainingCents, amountTone: 'warning' },
      { label: 'Capitalisations', value: `${p.capitalizationCount}` },
    ],
  };
}

/** Les six volets du projet de vie, dans l'ordre de pilotage. */
export function lifeVolet(key: LifeVoletKey, d: BpmLifeManagement): VoletView {
  switch (key) {
    case 'cycle': return cycleVolet(d);
    case 'indispensable':
    case 'courante': return natureVolet(d.natures[key]);
    case 'projets': return projectsVolet(d);
    case 'resultats': return resultsVolet(d);
    case 'patrimoine': return patrimoineVolet(d);
  }
}

export function lifeVolets(d: BpmLifeManagement): VoletView[] {
  return [cycleVolet(d), natureVolet(d.natures.indispensable), natureVolet(d.natures.courante), projectsVolet(d), resultsVolet(d), patrimoineVolet(d)];
}

/** Commandes « Préparer la clôture » en attente : décisions du budget de vie, facturation, périodes à clôturer. */
export const followCount = (d: BpmLifeManagement) => d.projects.pendingRequests.length + d.projects.taskRequestCount + (d.projects.billable.length ? 1 : 0) + d.results.toCloseCount;
