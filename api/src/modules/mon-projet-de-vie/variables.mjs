// Données sources des chiffres que les écrans calculaient eux-mêmes (budget récurrent, plafonds, projets de la vie).
// Chaque variable relit la même lecture que la page ; les chiffres affichés passent ensuite par le moteur
// (métriques `bpm.*` de metrics.mjs), donc par Réglage du site › Calculs de base.

import { ETATS } from '../../../../shared/produit/etats.mjs';

const euros = (cents) => (cents === null || cents === undefined ? null : cents / 100);
const userCtx = (ctx) => ({ userId: ctx.userId });

/** Une lecture BPM qui échoue (profil sans budget de vie, cycle à configurer) rend un chiffre inconnu, jamais 0. */
function guarded(ctx, read, note) {
  if (!ctx.userId) return { value: null, sources: [], note: 'Aucun utilisateur dans le contexte' };
  try {
    return read();
  } catch (error) {
    return { value: null, sources: [], note: `${note} : ${error.message}` };
  }
}

function recurring(ctx, socle, direction) {
  return guarded(ctx, () => {
    const { recs, incomeCents, chargeCents } = ctx.budgetId
      ? socle.modules.budget.recurringAveragesOf(ctx.state, ctx.userId, ctx.budgetId)
      : socle.modules['mon-projet-de-vie'].reads.recurringAverages(userCtx(ctx));
    const lines = recs.filter((r) => r.direction === direction);
    return {
      value: euros(direction === ETATS.sens.income ? incomeCents : chargeCents),
      sources: lines.map((r) => ({ id: r.id, kind: 'recurrence', label: r.label, amount: euros(r.amountCents), date: r.startDate ?? null, status: r.cadence })),
      note: lines.length ? null : 'Aucune opération récurrente active',
    };
  }, 'Budget récurrent illisible');
}

function caps(ctx, socle, field) {
  return guarded(ctx, () => {
    const t = socle.modules['mon-projet-de-vie'].reads.capTotals(userCtx(ctx), { period: ctx.period?.key });
    if (!t) return { value: null, sources: [], note: 'Aucune période : cycle à configurer' };
    return {
      value: euros(t[field]),
      sources: t.capped.map((c) => ({ id: c.ref, kind: 'poste', label: c.label, amount: euros(field === 'capCents' ? c.capCents : c.engagedCents), date: null })),
      note: t.capped.length ? null : 'Aucun poste plafonné',
    };
  }, 'Plafonds illisibles');
}

function life(ctx, socle, field) {
  return guarded(ctx, () => {
    const o = socle.modules['mon-projet-de-vie'].projects.overview(userCtx(ctx));
    const perProject = { allocatedCents: 'allocationCents' }[field] ?? field;
    const sources = o.projects.map((p) => ({ id: p.project.id, kind: 'projet', label: p.project.title, amount: euros(p.budget?.[perProject] ?? null), date: null }));
    return { value: euros(o.life[field] ?? 0), sources, note: o.projects.length ? null : 'Aucun projet de la vie' };
  }, 'Projets illisibles');
}

export const BPM_VARIABLES = [
  { name: 'budget.entreesMensuelles', label: 'Entrées récurrentes par mois', unit: 'EUR', description: 'Moyenne mensuelle des entrées récurrentes actives du budget de vie (page Budget récurrent).', resolve: (ctx, socle) => recurring(ctx, socle, ETATS.sens.income) },
  { name: 'budget.chargesMensuelles', label: 'Charges récurrentes par mois', unit: 'EUR', description: 'Moyenne mensuelle des charges récurrentes actives du budget de vie (page Budget récurrent).', resolve: (ctx, socle) => recurring(ctx, socle, ETATS.sens.charge) },
  { name: 'plafonds.total', label: 'Plafonds des postes plafonnés', unit: 'EUR', description: 'Somme des plafonds qui valent pour la période (figés à la clôture pour un cycle clos).', resolve: (ctx, socle) => caps(ctx, socle, 'capCents') },
  { name: 'plafonds.engage', label: 'Engagé sur les postes plafonnés', unit: 'EUR', description: 'Payé et encore à payer de la période sur les postes qui ont un plafond.', resolve: (ctx, socle) => caps(ctx, socle, 'engagedCents') },
  { name: 'projets.enveloppes', label: 'Enveloppes des projets de la vie', unit: 'EUR', description: 'Somme des enveloppes attribuées aux projets de la vie.', resolve: (ctx, socle) => life(ctx, socle, 'allocatedCents') },
  { name: 'projets.partsAccordees', label: 'Parts accordées aux tâches', unit: 'EUR', description: 'Somme des parts d’enveloppe accordées aux tâches des projets de la vie.', resolve: (ctx, socle) => life(ctx, socle, 'sharesCents') },
  { name: 'projets.regleEnveloppes', label: 'Réglé sur les enveloppes', unit: 'EUR', description: 'Dépenses réglées sur les enveloppes des projets de la vie.', resolve: (ctx, socle) => life(ctx, socle, 'paidCents') },
];
