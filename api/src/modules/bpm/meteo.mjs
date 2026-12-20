// Météo BPM : l'état du moment des trois sections MPV, lu dans les lectures existantes.
// - « Mon projet de vie » : les volets du projet de vie (cycle, charges, projets financés, résultats, patrimoine)
//   et les échéances à régler.
// - « Gestion de projet » : enveloppes, décisions, tâches en retard ou bloquées, temps des tâches, avancement.
// Chaque signal a un état (ok, watch, alert, unknown) ; la météo d'un ensemble de signaux suit une seule règle
// (WEATHER_RULE). S'y ajoutent les prévisions (ce qui arrive dans les prochains jours, selon l'horizon réglé) et les tendances (la
// météo de chaque cycle passé, d'après son bilan). Aucune lecture n'écrit ; aucun montant n'est recalculé.
import { addDays } from '../budget/api.mjs';
import { plural } from './format.mjs';
import { listeSysteme } from '../../socle/listes-systeme.mjs';
import { centsInsecables } from '../../socle/format-chiffres.mjs';
import { agregat } from '../../socle/calc/catalogue/index.mjs';
import { texteDuSite } from '../../socle/rjsf-texte/index.mjs';
import { evaluerDiagnostic } from '../../../../shared/diagnostics.mjs';

/** Montant signé d'un flux : une entrée en positif, une dépense en négatif. */
const fluxSigne = (entree, c) => (c === null ? null : entree ? c : -c);
/** Patrimoine après les achats et gains annoncés (null si le patrimoine est inconnu). */
const patrimoineApres = (stock, aRecevoir, aRegler) => (stock === null ? null : stock + aRecevoir - aRegler);
/** Ce qui reste à constituer vers le cap patrimonial (jamais négatif). */
const resteVersLeCap = (cap, stock) => Math.max(0, cap - stock);

/** Noms des temps : liste système « Temps de la météo » (Réglages › Formats et listes), lus à chaque emploi. */
const TEMPS = listeSysteme('meteo.temps');
const temps = (key, symbol, rank) => ({ key, get label() { return TEMPS[key]; }, symbol, rank });
export const WEATHERS = {
  soleil: temps('soleil', '☀', 0),
  eclaircies: temps('eclaircies', '⛅', 1),
  nuages: temps('nuages', '☁', 2),
  orage: temps('orage', '⛈', 3),
};
/** Seuils d'origine de la météo (Réglages › Paramètres du site › Seuils et règles les remplacent). */
export const METEO_SEUILS = Object.freeze({ meteoOrage: 2, horizonPrevisions: 30, horizonObjectifs: 365, epargneAtteinte: 100 });
const NOMBRES = ['Zéro', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix'];
/** La règle de la météo, d'après le nombre d'alertes qui fait l'orage (cadre unique PARAM_diagnostics). */
export function weatherRule(orage = METEO_SEUILS.meteoOrage) {
  const regleOrage = evaluerDiagnostic('meteo.temps', [
    { cle: 'meteo.temps.orageUn', si: orage === 1, texte: () => texteDuSite('meteo.regle.orageUn') },
    { cle: 'meteo.temps.oragePlusieurs', si: orage !== 1, texte: () => texteDuSite('meteo.regle.oragePlusieurs', { seuil: NOMBRES[orage] ?? orage }) },
  ]);
  const regleNuages = orage <= 1 ? null : evaluerDiagnostic('meteo.temps', [
    { cle: 'meteo.temps.nuagesUn', si: orage === 2, texte: () => texteDuSite('meteo.regle.nuagesUn') },
    { cle: 'meteo.temps.nuagesDeux', si: orage === 3, texte: () => texteDuSite('meteo.regle.nuagesDeux') },
    { cle: 'meteo.temps.nuagesPlusieurs', si: orage > 3, texte: () => texteDuSite('meteo.regle.nuagesPlusieurs', { max: NOMBRES[orage - 1]?.toLowerCase() ?? orage - 1 }) },
  ]);
  return [
    { weather: 'orage', when: regleOrage.texte },
    ...(regleNuages ? [{ weather: 'nuages', when: regleNuages.texte }] : []),
    { weather: 'eclaircies', when: texteDuSite('meteo.regle.eclaircies') },
    { weather: 'soleil', when: texteDuSite('meteo.regle.soleil') },
  ];
}
export const WEATHER_RULE = weatherRule();
const HEALTH_LABEL = listeSysteme('signaux.sante');

const eur = (c) => (c === null || c === undefined ? '—' : centsInsecables(c));

/**
 * La météo d'un cycle d'après son bilan : orage si déficitaire, nuages à l'équilibre, éclaircies sous l'épargne visée
 * (seuil epargneAtteinte, en %), soleil au-delà ; aucune pour un cycle sans entrée ni dépense.
 */
function meteoDuCycle({ receivedCents, spentCents, resultCents }, vise, seuil) {
  if (!receivedCents && !spentCents) return null;
  const r = resultCents ?? 0;
  return r < 0 ? 'orage' : r === 0 ? 'nuages' : vise !== null && r * 100 < vise * seuil ? 'eclaircies' : 'soleil';
}

/** La météo d'un ensemble de signaux, d'après la règle (`orage` : nombre d'alertes qui fait l'orage). */
export function weatherOf(signals, orage = METEO_SEUILS.meteoOrage) {
  const count = (h) => signals.filter((s) => s.health === h).length;
  const counts = { ok: count('ok'), watch: count('watch'), alert: count('alert'), unknown: count('unknown') };
  const key = counts.alert >= orage ? 'orage' : counts.alert > 0 ? 'nuages' : counts.watch + counts.unknown > 0 ? 'eclaircies' : 'soleil';
  return { ...WEATHERS[key], counts };
}

const signal = (key, label, health, figure, text, link, action, extra = {}) => ({ key, label, health, healthLabel: HEALTH_LABEL[health], figure, text, link, action, ...extra });
const worst = (...hs) => ['alert', 'watch', 'unknown', 'ok'].find((h) => hs.includes(h)) ?? 'ok';

/**
 * @param bpm les lectures du module BPM : life, projects, bilans, reads
 */
/** Éléments du calendrier Budget/Patrimoine lus par les prévisions, et leur genre dans la Météo. */
const FORECAST_KINDS = {
  revenu: 'flux', 'revenu-recurrent': 'flux', depense: 'flux', 'depense-recurrente': 'flux', 'reglement-projet': 'flux',
  'tache-echeance': 'tache', 'fin-periode': 'cycle', 'decision-enveloppes': 'decision',
};
const detailOf = (event, ...labels) => labels.map((label) => event.details.find((d) => d.label === label)?.value).filter(Boolean).join(' · ') || null;
const splitLink = (link) => {
  if (!link) return { link: null, query: undefined };
  const [path, search] = link.split('?');
  return { link: path, query: search ? Object.fromEntries(new URLSearchParams(search)) : undefined };
};

export function createMeteo({ life, projects, bilans, reads, calendar, seuils = () => METEO_SEUILS }) {
  /** Section 01 : les volets du projet de vie, dans l'ordre de leur lecture, puis les échéances. */
  function lifeSignals(l) {
    const v = Object.fromEntries(l.pilot.volets.map((x) => [x.key, x]));
    const f = l.cycle.flows ?? {};
    const out = [];
    const volet = (key, figure, link, action, okText, target = null) => {
      const x = v[key];
      if (x) out.push(signal(key, x.label, x.health, figure, x.alert ?? okText, link, action, { target }));
    };
    volet('cycle', l.cycle.days ? `Reste ${eur(f.netCents)} · jour ${l.cycle.days.elapsed} sur ${l.cycle.days.total}` : 'Cycle à configurer', '/projet-de-vie/cloture', 'Ouvrir le cycle',
      texteDuSite('meteo.cycle.etat', { cycle: l.cycle.period?.label ?? 'Cycle à configurer', recu: eur(f.receivedCents), depense: eur(f.paidCents) }),
      { kind: 'page', page: 'cloture' });
    for (const key of ['indispensable', 'courante']) {
      const n = l.natures[key];
      volet(key, `${eur(n.paidCents)} réglés${n.toPayCents ? ` · ${eur(n.toPayCents)} à régler` : ''}`, key === 'indispensable' ? '/projet-de-vie/budget-type' : '/plafonds',
        key === 'indispensable' ? 'Ouvrir le budget type' : 'Ouvrir les plafonds',
        n.capCents ? texteDuSite('meteo.plafond.marge', { plafond: eur(n.capCents), marge: eur(n.marginCents) }) : texteDuSite('meteo.plafond.sans'),
        { kind: 'page', page: key === 'indispensable' ? 'budget' : 'plafonds' });
    }
    const p = l.projects;
    volet('projets', `${eur(p.paidCents)} réglés sur ${eur(p.allocatedCents)}`, '/projet-de-vie/projets', 'Ouvrir les projets de la vie',
      `${plural(p.projectCount, 'projet')} de la vie, ${plural(p.fundedCount, 'financé')}.`,
      { kind: 'page', page: 'projets' });
    const r = l.results;
    volet('resultats', r.toCloseCount ? `${plural(r.toCloseCount, 'cycle')} à clôturer` : `${plural(r.count, 'cycle clos', 'cycles clos')}`,
      r.toCloseCount ? '/projet-de-vie/cloture' : '/projet-de-vie/bilans', r.toCloseCount ? 'Clôturer un cycle' : 'Ouvrir les bilans',
      r.count ? texteDuSite('meteo.resultats.moyen', { montant: eur(r.averageCents) }) : texteDuSite('meteo.resultats.aucun'),
      { kind: 'page', page: r.toCloseCount ? 'cloture' : 'bilans' });
    const d = l.dueSoon;
    const soon = d.lines.length - d.lateCount;
    const echeancesDiag = evaluerDiagnostic('meteo.projet-de-vie', [
      { cle: 'meteo.projet-de-vie.echeancesRetardEtSemaine', si: Boolean(d.lateCount && soon), texte: () => texteDuSite('meteo.echeances.retardEtSemaine', { nombre: d.lateCount, autres: soon }) },
      { cle: 'meteo.projet-de-vie.echeancesRetard', si: Boolean(d.lateCount), texte: () => texteDuSite('meteo.echeances.retard', { nombre: d.lateCount }) },
      { cle: 'meteo.projet-de-vie.echeancesSemaine', si: Boolean(soon), texte: () => texteDuSite('meteo.echeances.semaine', { nombre: soon }) },
      { cle: 'meteo.projet-de-vie.echeancesAucune', si: true, texte: () => texteDuSite('meteo.echeances.aucune') },
    ]);
    out.push(signal('echeances', 'Échéances à régler', echeancesDiag.ton,
      d.lateCount ? `${plural(d.lateCount, 'retard')}` : soon ? `${soon} sous 7 jours` : 'Rien à régler',
      echeancesDiag.texte,
      '/projet-de-vie/echeances', 'Régler les échéances', { target: { kind: 'page', page: 'echeances' } }));
    return out;
  }

  function wealthSignals(ctx, l) {
    const w = l.patrimoine;
    const movements = reads.projectFlows(ctx, { source: 'patrimoine' });
    const after = patrimoineApres(w.stockCents, movements.totals.pendingReceivedCents, movements.totals.pendingPaidCents);
    return [
      signal('stock', 'Patrimoine à date', w.stockCents === null ? 'unknown' : w.stockCents < 0 ? 'watch' : 'ok', eur(w.stockCents), texteDuSite('meteo.patrimoine.stock'), '/vision', 'Ouvrir le patrimoine', { target: { kind: 'page', page: 'patrimoine' } }),
      signal('mouvements', 'Achats et gains annoncés', after === null ? 'unknown' : after < 0 ? 'alert' : movements.pending.length ? 'watch' : 'ok', `${eur(movements.totals.pendingPaidCents)} à régler`, texteDuSite('meteo.patrimoine.mouvements', { aRecevoir: eur(movements.totals.pendingReceivedCents), apres: eur(after) }), '/vision', 'Ouvrir les projets sur le patrimoine', { fragment: 'wealth-project-flows', target: { kind: 'page', page: 'patrimoine', fragment: 'wealth-project-flows' } }),
      signal('cap', 'Cap patrimonial', w.objectiveCents == null ? 'unknown' : 'ok', w.objectiveCents == null ? 'À fixer' : eur(w.objectiveCents), w.objectiveCents == null ? texteDuSite('meteo.cap.aFixer') : w.stockCents === null ? texteDuSite('meteo.cap.stockInconnu') : texteDuSite('meteo.cap.reste', { reste: eur(resteVersLeCap(w.objectiveCents, w.stockCents)) }), '/vision/reperes', 'Fixer le cap patrimonial', { target: { kind: 'page', page: 'objectif' } }),
    ];
  }

  /** La météo d'un projet de la vie : son enveloppe, ses tâches, son temps. */
  function projectWeather(entry, tasks, now, orage) {
    const b = entry.budget ?? {};
    const mine = tasks.filter((t) => t.task.projectId === entry.project.id);
    const open = mine.filter((t) => t.task.status !== 'done');
    const late = open.filter((t) => t.task.dueDate && t.task.dueDate < now);
    const blocked = open.filter((t) => t.task.status === 'blocked');
    const over = mine.filter((t) => t.budget?.over);
    const noEstimate = open.filter((t) => t.budget?.shareCents !== null && t.budget?.shareCents !== undefined && !t.task.plannedHours);
    const signals = [
      signal('enveloppe', 'Enveloppe', b.deficit ? 'alert' : b.pendingOverrun ? 'watch' : b.allocationCents === null || b.allocationCents === undefined ? 'unknown' : 'ok',
        b.allocationCents === null || b.allocationCents === undefined ? 'À attribuer' : `Reste ${eur(b.remainingCents)}`,
        b.deficit ? texteDuSite('meteo.projet.enveloppeDepassee') : b.pendingOverrun ? texteDuSite('meteo.projet.depassementEnAttente') : '', null, null),
      signal('retard', 'Tâches en retard', late.length ? 'alert' : 'ok', String(late.length), '', null, null),
      signal('parts', 'Parts dépassées', over.length ? 'alert' : 'ok', String(over.length), '', null, null),
      signal('bloquees', 'Tâches bloquées', blocked.length ? 'watch' : 'ok', String(blocked.length), '', null, null),
      signal('estimation', 'Temps à estimer', noEstimate.length ? 'unknown' : 'ok', String(noEstimate.length), '', null, null),
      signal('vide', 'Tâches', mine.length ? 'ok' : 'watch', String(mine.length), mine.length ? '' : texteDuSite('meteo.projet.sansTache'), null, null),
    ];
    const reasons = signals.filter((s) => s.health !== 'ok').map((s) => (s.text || `${s.label} : ${s.figure}`));
    return {
      projectId: entry.project.id,
      title: entry.project.title,
      status: entry.view.status,
      statusLabel: entry.view.statusLabel,
      completionPercent: entry.view.completionPercent,
      taskCount: mine.length,
      fundingSource: b.fundingSource ?? 'cycle',
      allocationCents: b.allocationCents ?? null,
      remainingCents: b.remainingCents ?? null,
      weather: weatherOf(signals, orage),
      reasons,
    };
  }

  /** Section 02 : la gestion de projet, d'après le tableau des projets et celui des tâches. */
  function projectSignals(ov, tv, now, orage) {
    const list = ov.projects.filter((x) => x.role !== 'life' && !x.budget?.abandoned);
    const tasks = tv.tasks.filter((t) => t.projectRole !== 'life');
    const open = tasks.filter((t) => t.task.status !== 'done');
    const deficits = list.filter((x) => x.budget?.deficit);
    const overruns = list.filter((x) => x.budget?.pendingOverrun);
    const unfunded = list.filter((x) => x.budget?.allocationCents === null || x.budget?.allocationCents === undefined);
    const funded = list.filter((x) => x.budget?.allocationCents !== null && x.budget?.allocationCents !== undefined);
    const decisions = [...(ov.life?.pendingRequests ?? []), ...(ov.life?.taskRequests ?? [])].length;
    const late = open.filter((t) => t.task.dueDate && t.task.dueDate < now);
    const week = open.filter((t) => t.task.dueDate && t.task.dueDate >= now && t.task.dueDate <= addDays(now, 7));
    const blocked = open.filter((t) => t.task.status === 'blocked');
    const over = tasks.filter((t) => t.budget?.over);
    const noEstimate = open.filter((t) => t.budget?.shareCents !== null && t.budget?.shareCents !== undefined && !t.task.plannedHours);
    const empty = list.filter((x) => !x.view.taskIds.length);
    const done = tasks.filter((t) => t.task.status === 'done').length;

    const retardsDiag = evaluerDiagnostic('meteo.projets', [
      { cle: 'meteo.projets.tachesEnRetard', si: Boolean(late.length), texte: () => texteDuSite('meteo.taches.enRetard', { taches: `${late.slice(0, 3).map((t) => t.task.title).join(', ')}${late.length > 3 ? '…' : ''}` }) },
      { cle: 'meteo.projets.tachesSemaine', si: Boolean(week.length), texte: () => texteDuSite('meteo.taches.semaine', { nombre: week.length }) },
      { cle: 'meteo.projets.tachesDansLesTemps', si: true, texte: () => texteDuSite('meteo.taches.dansLesTemps') },
    ]);
    const signals = [
      signal('enveloppes', 'Enveloppes des projets', deficits.length ? 'alert' : overruns.length ? 'watch' : unfunded.length ? 'unknown' : 'ok',
        `${funded.length} sur ${list.length} financé(s)`,
        deficits.length ? `${plural(deficits.length, 'projet')} au-delà de l’enveloppe : ${deficits.map((x) => x.project.title).join(', ')}.`
          : overruns.length ? `${plural(overruns.length, 'dépassement')} en attente de décision.`
            : unfunded.length ? `${plural(unfunded.length, 'projet')} sans enveloppe : ${unfunded.map((x) => x.project.title).join(', ')}.` : 'Chaque projet tient dans son enveloppe.',
        '/app/gestion-projet/financement', 'Ouvrir le financement', { target: { kind: 'page', page: 'financement' } }),
      signal('decisions', 'Décisions à prendre', decisions ? 'watch' : 'ok', decisions ? plural(decisions, 'demande') : 'Aucune',
        decisions ? `${plural(decisions, 'demande')} de part ou de dépassement attend(ent) votre accord.` : 'Aucune demande en attente.',
        '/app/gestion-projet/financement', 'Accorder ou refuser', { fragment: 'project-decisions-title', target: { kind: 'decisions', fragment: 'project-decisions-title' } }),
      signal('retards', 'Tâches en retard', retardsDiag.ton,
        late.length ? `${plural(late.length, 'tâche')} en retard` : week.length ? `${week.length} à rendre sous 7 jours` : 'Aucun retard',
        retardsDiag.texte,
        '/app/taches', 'Ouvrir les tâches', { target: { kind: 'page', page: 'taches' } }),
      signal('bloquees', 'Tâches bloquées', blocked.length >= 3 ? 'alert' : blocked.length ? 'watch' : 'ok', blocked.length ? plural(blocked.length, 'tâche') : 'Aucune',
        blocked.length ? `Bloquées : ${blocked.slice(0, 3).map((t) => t.task.title).join(', ')}${blocked.length > 3 ? '…' : ''}.` : 'Rien ne bloque le travail.',
        '/app/taches', 'Avancer les tâches', { target: { kind: 'page', page: 'taches' } }),
      signal('temps', 'Temps et parts des tâches', over.length ? 'alert' : noEstimate.length ? 'unknown' : 'ok',
        over.length ? `${plural(over.length, 'part')} dépassée(s)` : noEstimate.length ? `${noEstimate.length} à estimer` : 'Dans les temps',
        over.length ? `Au-delà de leur part (temps ou achats) : ${over.slice(0, 3).map((t) => t.task.title).join(', ')}${over.length > 3 ? '…' : ''}.`
          : noEstimate.length ? `${plural(noEstimate.length, 'tâche')} avec une part mais sans temps prévu : leur budget restant est inconnu.` : 'Chaque tâche avec une part a son temps prévu et le respecte.',
        '/app/taches', 'Ouvrir les tâches', { target: { kind: 'page', page: 'taches' } }),
      signal('avancement', 'Avancement', empty.length ? 'watch' : 'ok', `${done} sur ${tasks.length} tâche(s) terminée(s)`,
        empty.length ? `${plural(empty.length, 'projet')} sans tâche : ${empty.map((x) => x.project.title).join(', ')}.` : list.length ? 'Chaque projet a au moins une tâche.' : 'Aucun projet de la vie pour l’instant.',
        '/projet-de-vie/projets', 'Ouvrir les projets de la vie', { target: { kind: 'page', page: 'projets' } }),
    ];
    const perProject = list.map((x) => projectWeather(x, tasks, now, orage)).sort((a, b) => b.weather.rank - a.weather.rank || a.title.localeCompare(b.title));
    return { signals, projects: perProject };
  }

  /**
   * Ce qui arrive dans les 30 prochains jours, et les objectifs datés de l'année. Les dates viennent du calendrier
   * Budget/Patrimoine (seule source des événements datés du projet de vie) : la Météo choisit ce qu'elle en garde
   * (ce qui reste à régler ou à faire) et le présente, sans recalculer aucune date.
   */
  function forecast(ctx, l, now, s) {
    const to = addDays(now, s.horizonPrevisions);
    // Fenêtre la plus large que le calendrier accepte : une tâche ou un règlement de projet en retard reste
    // annoncé ; les règlements du quotidien, eux, partent de la première période ouverte.
    const events = calendar().events(ctx, 'budgetPatrimoine', { from: addDays(to, -399), to });
    const openFrom = l.dueSoon.from ?? now;
    const items = [];
    for (const e of events) {
      const genre = FORECAST_KINDS[e.element];
      if (!genre || e.done || e.status === 'unrealized') continue;
      const late = e.date < now;
      const { link, query } = splitLink(e.link);
      const target = e.target ?? null;
      if (genre === 'flux') {
        const project = e.element === 'reglement-projet';
        if (!project && e.date < openFrom) continue;
        const incoming = e.direction === 'entree';
        items.push({ id: e.objectId, date: e.date, kind: incoming ? 'entree' : 'depense', label: e.title,
          detail: project ? detailOf(e, 'Projet', 'Tâche', 'Financement') : (detailOf(e, 'Poste') ?? detailOf(e, 'Centre de coût')), // vocabulaire: ancien libellé (calendrier réglé avant le 3/12/2026)
          amountCents: fluxSigne(incoming, e.amountCents), late, link, query, target,
          fundingSource: project && detailOf(e, 'Financement') === 'Patrimoine' ? 'patrimoine' : 'cycle' });
      } else if (genre === 'tache') {
        items.push({ date: e.date, kind: 'tache', label: e.title, detail: e.groupLabel ? `Projet « ${e.groupLabel} »` : null, amountCents: null, late, link, query, target });
      } else if (genre === 'cycle') {
        // Seule la fin du cycle en cours est annoncée ; une période terminée non close relève de la Clôture.
        if (e.date < now) continue;
        const current = e.date === l.cycle.period?.end;
        items.push({ date: e.date, kind: 'cycle', label: current ? `Fin du cycle ${l.cycle.period.label}` : e.title, detail: texteDuSite('meteo.cycle.cloture'),
          amountCents: current ? l.cycle.flows.expectedCents ?? null : null, late: false, link, query, target });
      } else {
        items.push({ date: e.date, kind: 'decision', label: e.title, detail: detailOf(e, 'Décision'), amountCents: null, late, link, query, target });
      }
    }
    items.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
    const horizon = (days) => {
      const lim = addDays(now, days);
      const xs = items.filter((x) => x.date <= lim && x.amountCents !== null && x.kind !== 'cycle');
      return {
        days,
        incomingCents: agregat('budget.entreesAttendues', xs),
        outgoingCents: agregat('budget.sortiesAttendues', xs),
        tasks: items.filter((x) => x.kind === 'tache' && x.date <= lim).length,
      };
    };
    // Objectifs datés : les dates viennent du calendrier du patrimoine, les montants des lectures BPM.
    const goalsTo = addDays(now, s.horizonObjectifs);
    const dated = new Set(calendar().events(ctx, 'patrimoine', { from: addDays(goalsTo, -399), to: goalsTo })
      .filter((e) => e.element === 'objectif').map((e) => e.objectId));
    const goals = reads.events(ctx).rows.filter((g) => dated.has(g.goalId))
      .map((g) => ({ date: g.date, label: g.label, futureCostCents: g.futureCostCents, provisionPerPeriodCents: g.provisionPerPeriodCents }));
    return { from: now, to, lateCount: items.filter((x) => x.late).length, items, horizons: [horizon(7), horizon(s.horizonPrevisions)], goals, cycleDaysLeft: l.cycle.days?.left ?? null };
  }

  /** La météo de chaque cycle, d'après son bilan : résultat positif, nul ou négatif, et l'épargne visée. */
  function trends(ctx, l, s) {
    const list = bilans.list(ctx);
    const target = l.results.savingsTargetCents ?? null;
    const rows = list.bilans.map((b) => {
      // Chaque cycle se juge sur son épargne visée (figée à la clôture pour un cycle clos).
      const key = meteoDuCycle(b, b.savingsTargetCents !== undefined ? b.savingsTargetCents : target, s.epargneAtteinte);
      return {
        period: b.period, status: b.status, source: b.source, receivedCents: b.receivedCents, spentCents: b.spentCents, resultCents: b.resultCents,
        projectsCents: b.projectsCents, withdrawnCents: b.withdrawnCents, stockAfterCents: b.stockAfterCents,
        weather: key ? WEATHERS[key] : null, headline: b.highlights[0]?.title ?? null,
      };
    });
    const tally = Object.fromEntries(Object.keys(WEATHERS).map((k) => [k, rows.filter((x) => x.weather?.key === k).length]));
    // Moyennes des trois derniers résultats des cycles clos qui ont eu des flux, et des trois précédents : base.
    const { recentAverageCents, previousAverageCents, direction } = bilans.tendance(ctx);
    return { savingsTargetCents: target, rows, tally, direction, recentAverageCents, previousAverageCents, totals: list.totals };
  }

  /** La météo complète : les deux sections, la météo d'ensemble, les prévisions et les tendances. */
  function report(ctx) {
    const l = life.lifeManagement(ctx, {});
    const ov = projects.overview(ctx);
    const tv = projects.tasksOverview(ctx);
    const now = l.context.calculationDate;
    const s = seuils(ctx);
    const one = lifeSignals(l);
    const two = projectSignals(ov, tv, now, s.meteoOrage);
    const three = wealthSignals(ctx, l);
    const sections = [
      { key: 'projet-de-vie', label: 'Mon projet de vie', link: '/meteo/projet-de-vie', home: '/projet-de-vie', target: { kind: 'page', page: 'meteo-projet-de-vie' }, homeTarget: { kind: 'page', page: 'home' }, weather: weatherOf(one, s.meteoOrage), signals: one },
      { key: 'gestion-de-projet', label: 'Gestion de projet', link: '/meteo/gestion-de-projet', home: '/projet-de-vie/projets', target: { kind: 'page', page: 'meteo-gestion-de-projet' }, homeTarget: { kind: 'page', page: 'projets' }, weather: weatherOf(two.signals, s.meteoOrage), signals: two.signals, projects: two.projects },
      { key: 'patrimoine', label: 'Patrimoine', link: '/meteo/patrimoine', home: '/vision', target: { kind: 'page', page: 'meteo-patrimoine' }, homeTarget: { kind: 'page', page: 'patrimoine' }, weather: weatherOf(three, s.meteoOrage), signals: three },
    ];
    const all = [...one, ...two.signals, ...three];
    const overall = weatherOf(all, s.meteoOrage);
    const alerts = all.filter((s) => s.health === 'alert');
    return {
      context: { ...l.context, today: now },
      overall: { ...overall, worst: worst(...all.map((s) => s.health)), headline: alerts.length ? alerts.map((s) => s.label).join(' · ') : null },
      sections,
      forecast: forecast(ctx, l, now, s),
      trends: trends(ctx, l, s),
      legend: { weathers: Object.values(WEATHERS), rule: weatherRule(s.meteoOrage), health: HEALTH_LABEL },
    };
  }

  return { report };
}
