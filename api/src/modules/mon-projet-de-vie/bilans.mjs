// Bilans des cycles budgétaires (docs/archives/historique-2026-11/LORE-BPM.md) : pour chaque période du cycle, tous les faits
// (entrées, dépenses par nature, résultat, patrimoine avant et après, projets de la vie, postes,
// plafonds, échéances, décisions) et les faits marquants qui s'en dégagent.
// - À la clôture, le bilan est ENREGISTRÉ dans la clôture : il ne change plus ensuite (source « enregistré »).
// - Une période close avant les bilans est recalculée avec les données actuelles (source « recalculé »).
// - La période en cours ou terminée non close est un bilan provisoire (source « provisoire »).
// Les dépenses des projets de la vie comptent dans le cycle où elles sont réglées : chaque bilan dit ce
// que chaque projet a coûté au cycle, donc au patrimoine qui reçoit son résultat.
// Aucune lecture n'écrit. Tous les chiffres des bilans sont calculés par la base (procédures PROC_CL_bilans,
// PROC_CL_bilans_projets, PROC_CL_bilans_postes, PROC_CL_bilans_totaux, PROC_CL_bilans_registre, voir
// base-de-donnees/objets/12-bilans.sql), lus par les lectures nommées `bilans`, `bilansProjets`, `bilansPostes`,
// `bilansTotaux` et `bilansRegistre`. Le site compose les faits et leurs textes à partir de ces lignes et des
// métriques administrées du cycle (Réglages › Calculs de base).
import { DomainError, fail } from '../../../../m_moteur/api/m_errors.mjs';
import { NATURES, NATURE_LABEL } from './natures.mjs';
import { cents, plural } from './format.mjs';
import { closureSnapshotOf, frozenSavingsTargetOf } from './composition.mjs';
import { centsInsecables, nombre } from '../../../../m_moteur/api/m_settings/m_number_format.mjs';
import { calcul } from '../../produit/calculs/index.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { CODES_LISTES } from '../../../../shared/produit/listes.mjs';

export const BILAN_VERSION = 1;
const RESULT = 'bpm.resultatPeriode';
const FIGURES = ['bpm.revenus', 'bpm.charges', 'bpm.chargesProjets', RESULT, 'bpm.tauxEpargne', 'bpm.resultatPrevu', 'bpm.patrimoineConstitue'];
const MAX_PERIODS = 36;

const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);
const eur = (c) => (c === null || c === undefined ? 'inconnu' : centsInsecables(c));
const signed = (c) => (c > 0 ? '+' : c < 0 ? '−' : '') + eur(Math.abs(c ?? 0));
const num = (v) => nombre(v, 3);
/** Ordre des lignes d'une lecture : leur rang calculé par la base. */
const parRang = (x, y) => x.rang - y.rang;
/** Ce qu'il a manqué pour atteindre l'épargne visée. */
const manque = (vise, resultat) => vise - resultat;
/** Part consommée pure sur les dépenses du cycle (dépenses totales moins contributions aux actifs). */
const partConsommee = (depense, investi) => Math.max(0, depense - investi);
/** Agrégation pure des contributions par actif. */
function grouperContributionsActifs(lignes) {
  const parActif = new Map();
  for (const l of lignes) {
    const cur = parActif.get(l.assetId) ?? { assetId: l.assetId, label: l.assetLabel, amountCents: 0, count: 0 };
    cur.amountCents += l.amountCents;
    cur.count += 1;
    parActif.set(l.assetId, cur);
  }
  return [...parActif.values()].sort((a, b) => b.amountCents - a.amountCents || a.assetId.localeCompare(b.assetId));
}

/**
 * Patrimoine d'un bilan, d'après les chiffres administrés du cycle : stock après la période (formule
 * patrimoine.stockApres) et progression vers l'objectif avant et après (formule patrimoine.progression).
 */
function patrimoineDuBilan({ stockBeforeCents, capitalizedCents, flowCents, objectiveCents, projectsCents, withdrawnCents }) {
  const stockAfterCents = calcul('patrimoine.stockApres', { stockAvant: stockBeforeCents, resultat: flowCents, preleve: withdrawnCents });
  return {
    stockBeforeCents,
    capitalizedCents,
    stockAfterCents,
    objectiveCents,
    progressBeforePct: calcul('patrimoine.progression', { stock: stockBeforeCents ?? 0, objectif: objectiveCents }),
    progressAfterPct: calcul('patrimoine.progression', { stock: stockAfterCents, objectif: objectiveCents }),
    // Sans les projets de la vie du cycle, le résultat versé aurait été plus élevé de ce montant.
    projectsCents,
    // Dépenses des projets hors cycle, prélevées directement sur le patrimoine pendant la période.
    withdrawnCents,
  };
}

/** La ligne d'une lecture des bilans, ou l'erreur explicite d'un lot que la base n'a pas calculé. */
function ligneDe(lecture, cle, nom) {
  const ligne = lecture.get(cle);
  if (!ligne) throw new DomainError('LOTS_ABSENTS', `Le bilan ${cle} n'a pas été calculé par la base pour cet état.`, { lecture: nom, cle });
  return ligne;
}

/**
 * @param socle socle complet
 * @param h     outils du module BPM : requireComposition, cycleState, figuresFor
 * @param reads lectures communes (registre, contexte)
 */
export function createBilans(socle, h, reads) {
  /** Tous les faits d'une période : chiffres calculés par la base, métriques administrées du cycle. */
  function build(ctx, period, snapshot) {
    const key = period.key;
    const b = reads.base(ctx, { periodKey: key }, snapshot?.state);
    const { state, userId, comp } = b;
    const row = ligneDe(socle.lecture(state, 'bilans'), key, 'bilans');
    const register = reads.registerOf(b, { dateBasis: 'realized', groupBy: 'none' });
    const figures = snapshot?.figures ?? h.figuresFor(state, userId, FIGURES, { periodKey: key }).figures;
    const fig = (k) => cents(figures[k]?.value);
    const spentCents = fig('bpm.charges');
    const receivedCents = fig('bpm.revenus');
    const resultCents = fig(RESULT);
    // À la clôture, le versement confirmé est déjà connu et la clôture n'a pas encore d'identifiant.
    const closure = snapshot ? { id: null, resultCents: snapshot.resultCents } : period.closureId ? socle.om.get(state, 'closure', period.closureId) : null;

    // Dépenses par nature : indispensables, courantes, projets de la vie.
    const natures = NATURES.map((n) => ({ key: n, label: NATURE_LABEL[n], paidCents: row[`${n}PaidCents`], count: row[`${n}Count`], sharePct: pct(row[`${n}PaidCents`], spentCents) }));

    // Projets de la vie : ce que chacun a coûté au cycle (ou prélevé sur le patrimoine), son enveloppe, son cumul.
    const projects = [...socle.lecture(state, 'bilansProjets').par('periodKey', key)]
      .filter((p) => !p.recorded)
      .sort(parRang)
      .map((p) => ({
        fundingSource: p.fundingSource,
        budgetId: p.budgetId,
        coreProjectId: p.coreProjectId,
        name: p.name,
        paidCents: p.paidCents,
        paymentCount: p.paymentCount,
        allocationCents: p.allocationCents,
        allocationDate: p.allocationDate,
        allocatedInPeriod: p.allocatedInPeriod,
        paidToDateCents: p.paidToDateCents,
      }));

    // Postes : les cinq qui ont le plus dépensé (hors projets), ceux des projets, puis les plafonds dépassés.
    const postes = [...socle.lecture(state, 'bilansPostes').par('periodKey', key)].sort(parRang);
    const centers = postes.filter((c) => c.sorte === 'vie').map((c) => ({ ref: c.ref, label: c.label, paidCents: c.paidCents }));
    const projectCenters = postes.filter((c) => c.sorte === 'projet').map((c) => ({ ref: c.ref, label: c.label, paidCents: c.paidCents, projects: c.projects }));
    const over = postes.filter((c) => c.sorte === 'depassement').map((c) => ({ level: 'Poste', ref: c.ref, label: c.label, capCents: c.capCents, paidCents: c.paidCents, overCents: c.overCents }));

    // Patrimoine : stock avant la période, résultat versé (ou prévu), stock après, objectif.
    const pat = socle.om.get(state, 'patrimoine', comp.patrimoineId);
    const patrimoine = {
      ...patrimoineDuBilan({
        stockBeforeCents: closureSnapshotOf(state, closure)?.stockBeforeCents ?? closure?.stockBeforeCents ?? fig('bpm.patrimoineConstitue'),
        capitalizedCents: closure ? closure.resultCents : null,
        flowCents: closure ? closure.resultCents : resultCents,
        objectiveCents: pat?.objectiveCents ?? null,
        projectsCents: row.projectsCents,
        withdrawnCents: row.withdrawnCents,
      }),
      ...(snapshot?.provisions ? snapshot.provisions : {}),
    };
    // Cycle clos : l'épargne visée figée à sa clôture ; sinon celle en vigueur.
    const frozenTarget = frozenSavingsTargetOf(closure, state);
    const savingsTargetCents = frozenTarget !== undefined ? frozenTarget : socle.modules.budget.objectivesOf(state, comp.budgetId).savingsTargetCents ?? null;

    // Contributions aux actifs depuis le cycle (MQ_operations.assetId IS NOT NULL) : uniquement quand > 0.
    let investments = null;
    if (row.investedCents > 0) {
      const lignesInvest = register.lines
        .filter((l) => l.direction === ETATS.sens.charge && l.settled)
        .map((l) => {
          const op = l.operationId ? socle.om.get(state, 'operation', l.operationId) : null;
          if (!op?.assetId) return null;
          const ast = socle.om.get(state, 'asset', op.assetId);
          return { assetId: op.assetId, assetLabel: ast?.label ?? op.label, amountCents: l.realizedCents ?? op.realizedAmountCents ?? 0 };
        })
        .filter(Boolean);
      investments = {
        totalCents: row.investedCents,
        count: row.investedCount,
        consumedCents: partConsommee(spentCents, row.investedCents),
        byAsset: grouperContributionsActifs(lignesInvest),
      };
    }

    const facts = {
      version: BILAN_VERSION,
      period: { key, label: period.label, start: period.start, end: period.end },
      flows: {
        receivedCents,
        spentCents,
        resultCents,
        savingsRatePct: figures['bpm.tauxEpargne']?.value ?? null,
        plannedResultCents: fig('bpm.resultatPrevu'),
        savingsTargetCents,
        receivedCount: row.receivedCount,
        paidCount: row.paidCount,
      },
      ...(investments ? { investments } : {}),
      natures,
      projects,
      // Notification bancaire sans incidence sur le résultat de cette période.
      paymentTrace: register.paymentTrace ?? [],
      announcementTrace: register.announcementTrace ?? [],
      centers,
      projectCenters,
      caps: { overCount: row.capsOverCount, overCents: row.capsOverCents, over },
      deadlines: {
        unrealizedCount: row.unrealizedCount,
        unrealizedCents: row.unrealizedCents,
        openCount: row.openCount,
        openCents: row.openCents,
      },
      biggest: row.biggestLabel !== null ? { label: row.biggestLabel, cents: row.biggestCents, date: row.biggestDate, project: row.biggestProject } : null,
      decisions: {
        sharesGranted: row.sharesGranted,
        sharesGrantedCents: row.sharesGrantedCents,
        sharesRefused: row.sharesRefused,
        overrunsApproved: row.overrunsApproved,
        overrunsApprovedCents: row.overrunsApprovedCents,
        overrunsBilledCents: row.overrunsBilledCents,
      },
      patrimoine,
    };
    // Résultats des autres cycles clos : leur nombre, le meilleur et le plus faible (record du cycle).
    const autres = { count: row.otherClosedCount, best: row.otherBestCents, worst: row.otherWorstCents, total: row.closedCount };
    return { ...facts, highlights: highlightsOf(facts, { autres, closure, status: period.status }) };
  }

  /** Les faits marquants : ce qu'un regard rapide doit retenir du cycle, du plus important au moins important. */
  function highlightsOf(f, { autres, closure, status }) {
    const out = [];
    const add = (kind, tone, title, text) => out.push({ kind, tone, title, text });
    const r = closure ? closure.resultCents : f.flows.resultCents;
    const final = !!closure;
    if (r !== null) {
      if (r > 0) add('result', 'positive', final ? 'Cycle excédentaire' : 'Cycle excédentaire à ce jour', `${signed(r)} ${final ? 'versés' : 'à verser'} au patrimoine${f.flows.savingsRatePct !== null ? `, soit ${num(f.flows.savingsRatePct)} % des entrées conservées` : ''}.`);
      else if (r < 0) add('result', 'negative', final ? 'Cycle déficitaire' : 'Cycle déficitaire à ce jour', `${signed(r)} ${final ? 'retirés' : 'à retirer'} du patrimoine : les dépenses ont dépassé les entrées.`);
      else add('result', 'neutral', 'Cycle à l’équilibre', 'Les entrées ont couvert exactement les dépenses : le patrimoine ne bouge pas.');
    }
    if (final && autres.count >= 2) {
      if (closure.resultCents > autres.best) add('record', 'positive', 'Meilleur résultat', `Le meilleur résultat de tous vos cycles clos (${autres.total}).`);
      if (closure.resultCents < autres.worst) add('record', 'warning', 'Résultat le plus faible', `Le plus faible résultat de tous vos cycles clos (${autres.total}).`);
    }
    if (f.flows.savingsTargetCents && r !== null) {
      if (r >= f.flows.savingsTargetCents) add('savings', 'positive', 'Épargne visée atteinte', `${eur(r)} pour ${eur(f.flows.savingsTargetCents)} visés.`);
      else add('savings', 'warning', 'Épargne visée manquée', `Il a manqué ${eur(manque(f.flows.savingsTargetCents, r))} pour atteindre les ${eur(f.flows.savingsTargetCents)} visés.`);
    }
    if (f.paymentTrace?.length) add('payment-trace', 'neutral', 'Paiements imputés à un autre cycle', f.paymentTrace.map(l => `${l.label} : ${eur(l.realizedCents)}, paiement le ${l.realizedDate}, imputation le ${l.accountingDate}`).join(' ; ') + '. Ces notifications ne sont pas comptées une seconde fois dans ce cycle.');
    const p = f.patrimoine;
    if (p.projectsCents > 0) {
      const top = f.projects[0];
      const share = f.natures.find((n) => n.key === 'projet')?.sharePct;
      add('projects', 'neutral', 'Ce que les projets ont coûté au cycle', `${eur(p.projectsCents)} réglés pour vos projets de la vie${share !== null && share !== undefined ? ` (${num(share)} % du dépensé)` : ''}${top ? `, dont ${eur(top.paidCents)} pour « ${top.name} »` : ''}. Sans eux, le patrimoine aurait reçu ${eur(p.projectsCents)} de plus.`);
    }
    if (p.withdrawnCents) {
      const top = f.projects.filter((x) => x.fundingSource === ETATS.source.patrimoine).sort((x, y) => y.paidCents - x.paidCents)[0];
      add('withdrawal', 'neutral', 'Prélevé sur le patrimoine', `${eur(p.withdrawnCents)} réglés par vos projets hors cycle${top ? `, dont ${eur(top.paidCents)} pour « ${top.name} »` : ''} : ils ne touchent pas au résultat du cycle.`);
    }
    if (p.epargneAffecteeProjetsCents > 0) {
      const dot = p.provisionsDotationPeriodeCents > 0 ? `, dont ${eur(p.provisionsDotationPeriodeCents)} provisionnés sur ce cycle` : '';
      add('provisions', 'neutral', 'Épargne affectée aux projets étalés', `${eur(p.epargneAffecteeProjetsCents)} réservés au sein du patrimoine pour vos enveloppes étalées${dot} (libérés automatiquement au fil des règlements).`);
    }
    if (f.investments?.totalCents > 0) {
      const detail = f.investments.byAsset.map((a) => `${a.label} (${eur(a.amountCents)})`).join(', ');
      add('investments', 'neutral', 'Contributions aux actifs patrimoniaux', `${eur(f.investments.totalCents)} investis depuis ce cycle${detail ? ` : ${detail}` : ''} (consommé hors actifs : ${eur(f.investments.consumedCents)}). Cette contribution réduit la capitalisation liquide et est compensée par la valeur des actifs au patrimoine.`);
    }
    for (const x of f.projects.filter((x) => x.allocatedInPeriod)) add('allocation', 'neutral', 'Enveloppe attribuée', `${x.allocationCents !== null ? eur(x.allocationCents) : 'Une enveloppe'} réservés pour « ${x.name} »${x.allocationDate ? ` le ${x.allocationDate.split('-').reverse().join('/')}` : ''}.`);
    if (f.caps.overCount) {
      const n = f.caps.overCount;
      add('caps', 'negative', `${n} poste${n > 1 ? 's' : ''} en dépassement de plafond`, f.caps.over.map((o) => `« ${o.label} » en dépassement de ${eur(o.overCents)} (plafond ${eur(o.capCents)})`).join(' ; ') + '.');
    }
    if (p.objectiveCents && p.progressBeforePct !== null && p.progressAfterPct !== null) {
      const step = [25, 50, 75, 100].find((s) => p.progressBeforePct < s && p.progressAfterPct >= s);
      if (step) add('milestone', 'positive', step === 100 ? 'Objectif de patrimoine atteint' : `${step} % de l’objectif de patrimoine`, `Le patrimoine passe à ${eur(p.stockAfterCents)} sur ${eur(p.objectiveCents)} visés.`);
    }
    if (f.decisions.sharesGranted || f.decisions.overrunsApproved) add('decisions', 'neutral', 'Décisions de financement', [f.decisions.sharesGranted ? `${plural(f.decisions.sharesGranted, 'part accordée', 'parts accordées')} pour ${eur(f.decisions.sharesGrantedCents)}` : '', f.decisions.overrunsApproved ? `${plural(f.decisions.overrunsApproved, 'dépassement accordé', 'dépassements accordés')} pour ${eur(f.decisions.overrunsApprovedCents)}` : ''].filter(Boolean).join(' · ') + '.');
    if (f.biggest) add('biggest', 'neutral', 'Plus grosse dépense', `« ${f.biggest.label} », ${eur(f.biggest.cents)}${f.biggest.project ? ` pour le projet « ${f.biggest.project} »` : ''}.`);
    if (final && f.deadlines.unrealizedCount) add('unrealized', 'warning', 'Échéances jamais réglées', `${plural(f.deadlines.unrealizedCount, 'échéance prévue n’a pas eu lieu', 'échéances prévues n’ont pas eu lieu')} (${signed(f.deadlines.unrealizedCents)} au net).`);
    if (!final && status !== CODES_LISTES['bilans.statut'].closed && f.deadlines.openCount) add('open', 'warning', 'Échéances encore ouvertes', `${plural(f.deadlines.openCount, 'échéance')} à régler avant la clôture (${signed(f.deadlines.openCents)} au net).`);
    return out;
  }

  /** Le bilan d'une période : enregistré à la clôture (M_snapshots), recalculé pour une clôture ancienne, provisoire sinon. */
  function bilanOf(ctx, period) {
    const state = socle.stateOf(ctx);
    const closure = period.closureId ? socle.om.get(state, 'closure', period.closureId) : null;
    const recorded = closureSnapshotOf(state, closure)?.bilan ?? closure?.bilan;
    if (recorded) return { ...recorded, status: CODES_LISTES['bilans.statut'].closed, source: 'enregistré', closureId: closure.id, closedAt: closure.createdAt };
    return { ...build(ctx, period), status: period.status, source: closure ? 'recalculé' : 'provisoire', closureId: closure?.id ?? null, closedAt: closure?.createdAt ?? null };
  }

  function periodsOf(ctx) {
    const { cycle } = h.requireComposition(socle.stateOf(ctx), ctx);
    const cs = cycle ? h.cycleState(socle.stateOf(ctx), cycle) : null;
    if (!cs) return [];
    return cs.page({ limit: MAX_PERIODS }).periods.filter((p) => p.status !== 'future');
  }

  const summaryOf = (x) => ({
    period: x.period,
    status: x.status,
    source: x.source,
    closedAt: x.closedAt,
    receivedCents: x.flows.receivedCents,
    spentCents: x.flows.spentCents,
    resultCents: x.patrimoine.capitalizedCents ?? x.flows.resultCents,
    savingsTargetCents: x.flows.savingsTargetCents ?? null,
    projectsCents: x.patrimoine.projectsCents,
    withdrawnCents: x.patrimoine.withdrawnCents ?? 0,
    stockAfterCents: x.patrimoine.stockAfterCents,
    highlights: x.highlights.slice(0, 3),
    highlightCount: x.highlights.length,
  });

  return {
    build,

    /** Le bilan à enregistrer dans une clôture : le résultat est celui qui est versé au patrimoine. */
    forClosure(tx, period, resultCents, figures, provisions = null) {
      return build(tx, period, { state: tx.before, resultCents, figures, provisions });
    },

    /** Tous les bilans, du plus récent au plus ancien, et ce que chaque projet a coûté à chaque cycle. */
    list(ctx) {
      const b = reads.base(ctx);
      const bilans = periodsOf(ctx).map((p) => bilanOf(ctx, p)).sort((x, y) => y.period.start.localeCompare(x.period.start));
      // Les cycles où chaque projet a réglé quelque chose, du plus récent au plus ancien.
      const cycles = new Map();
      for (const x of bilans) {
        for (const p of x.projects) {
          if (!cycles.has(p.budgetId)) cycles.set(p.budgetId, []);
          if (p.paidCents) cycles.get(p.budgetId).push({ periodKey: x.period.key, label: x.period.label, paidCents: p.paidCents, status: x.status });
        }
      }
      // Totaux des bilans et réglé de chaque projet sur les cycles clos et ouverts : calculés par la base.
      const t = b.cycle ? socle.lecture(b.state, 'bilansTotaux').get(b.cycle.id) : undefined;
      const registre = [...socle.lecture(b.state, 'bilansRegistre').toutes().values()].sort(parRang);
      return {
        context: reads.contextOf(b),
        bilans: bilans.map(summaryOf),
        totals: {
          closedCount: t?.closedCount ?? 0,
          capitalizedCents: t?.capitalizedCents ?? 0,
          // Les dépenses des projets déjà passées par des cycles clos : ce qu'elles ont retenu du patrimoine.
          projectsClosedCents: t?.projectsClosedCents ?? 0,
          // Les dépenses des projets hors cycle, prélevées sur le patrimoine (toutes périodes lues).
          withdrawnCents: t?.withdrawnCents ?? 0,
          projectsRetainedCents: t?.projectsRetainedCents ?? 0,
        },
        projects: registre.map((r) => ({
          budgetId: r.budgetId,
          coreProjectId: r.coreProjectId,
          name: r.name,
          fundingSource: r.fundingSource,
          allocationCents: r.allocationCents,
          cycles: cycles.get(r.budgetId) ?? [],
          closedCents: r.closedCents,
          provisionalCents: r.provisionalCents,
        })),
      };
    },

    /** Tendance des résultats des cycles clos (météo) : moyennes des trois derniers et des trois précédents, base. */
    tendance(ctx) {
      const b = reads.base(ctx);
      const t = b.cycle ? socle.lecture(b.state, 'bilansTotaux').get(b.cycle.id) : undefined;
      return { recentAverageCents: t?.recentAverageCents ?? null, previousAverageCents: t?.previousAverageCents ?? null, direction: t?.direction ?? null };
    },

    /** Le bilan complet d'une période du cycle. */
    detail(ctx, periodKey) {
      const periods = periodsOf(ctx);
      // « current » : la période en cours (la plus récente lisible).
      const period = periodKey === 'current' ? periods.find((p) => p.status === 'current') ?? periods.at(-1) : periods.find((p) => p.key === periodKey);
      if (!period) fail('NOT_FOUND', 'Aucun bilan pour cette période.', { periodKey });
      const b = reads.base(ctx, { periodKey: period.key });
      const bilan = bilanOf(ctx, period);
      const frozen = bilan.source === 'enregistré' && socle.lecture(b.state, 'allocations').get(bilan.closureId);
      // Un bilan recalculé ou provisoire : projets dotés dans la période, comptés par la base (lecture bilans).
      const dotes = frozen || ligneDe(socle.lecture(b.state, 'bilans'), period.key, 'bilans');
      return { context: reads.contextOf(b), bilan: { ...bilan, allocatedCount: dotes.allocatedCount, allocatedCents: dotes.allocatedCents, allocatedNames: dotes.allocatedNames } };
    },
  };
}
