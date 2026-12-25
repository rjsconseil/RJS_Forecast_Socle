// Les tuiles de l'enveloppe d'un projet (fiche projet) : lecture pure des chiffres renvoyés par l'API.
import { cents } from '../../../core/format';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { displayDate } from '../../../projects/workspace-parts';
import type { MetricTile } from '../../../shared/metric-tiles.component';
import type { BpmProjectDetail } from '../../../platform/connexion';
import { FUNDING } from '../ui/project-funding';

export function projectBudgetTiles(b: NonNullable<BpmProjectDetail['budget']>): MetricTile[] {
  // Variante non standard (projet de vie) : mêmes tuiles, lues sur les ressources du cycle en cours.
  if (b.kind === 'life') {
    return [
      {
        id: 'envelope',
        label: texteDuSite('libelle.bpm.project-budget-tiles.entrees-prevues-du-cycle'),
        symbol: 'income',
        value: b.regime ? cents(b.allocationCents) : 'Cycle à configurer',
      amountCents: b.allocationCents,
        note: b.life?.period
          ? texteDuSite('libelle.bpm.project-budget-tiles.ressources-du-budget-du-projet-de', { libelle: b.life.period.label })
          : texteDuSite('libelle.bpm.project-budget-tiles.ressources-du-budget-du-projet-de-2'),
      },
      {
        id: 'paid',
        label: texteDuSite('libelle.bpm.project-budget-tiles.depense-du-cycle'),
        symbol: 'expense',
        value: cents(b.paidCents),
      amountCents: b.paidCents,
        tone: 'danger',
        note: texteDuSite('libelle.bpm.project-budget-tiles.dont-remontes-par-ses-projets', { montant: cents(b.life?.projectsPaidCents ?? 0) }),
      },
      {
        id: 'remaining',
        label: texteDuSite('libelle.bpm.project-budget-tiles.reste-sur-les-entrees'),
        value: cents(b.remainingCents),
      amountCents: b.remainingCents,
        tone: b.remainingCents === null ? null : b.remainingCents < 0 ? 'danger' : 'success',
        note: texteDuSite('libelle.bpm.project-budget-tiles.entrees-prevues-depense'),
      },
      {
        id: 'toPay',
        label: 'Encore à régler',
        symbol: 'expense',
        value: cents(b.toPayCents),
      amountCents: b.toPayCents,
        tone: 'warning',
        note: texteDuSite('libelle.bpm.project-budget-tiles.charges-prevues-du-cycle-non-reglees'),
      },
    ];
  }
  return [
    {
      id: 'envelope',
      label: FUNDING.envelope,
      value: b.regime ? cents(b.allocationCents) : 'À attribuer',
      amountCents: b.allocationCents,
      tone: 'accent',
      note: !b.regime
        ? texteDuSite('libelle.bpm.project-budget-tiles.sans-enveloppe-ses-depenses-restent-hors')
        : b.approvedOverrunCents
          ? texteDuSite('libelle.bpm.project-budget-tiles.depuis-le-date-montant-de-depassement', { date: displayDate(b.allocationDate!), montant: cents(b.approvedOverrunCents) })
          : texteDuSite('libelle.bpm.project-budget-tiles.par-le-projet-de-vie-le', { date: displayDate(b.allocationDate!) }),
    },
    {
      id: 'paid',
      label: b.regime ? FUNDING.paidOnEnvelope : FUNDING.paidOutside,
      symbol: 'expense',
      value: cents(b.paidCents),
      amountCents: b.paidCents,
      tone: 'danger',
      note: !b.regime
        ? texteDuSite('libelle.bpm.project-budget-tiles.reglements-valides-non-comptes-dans-le')
        : b.paidBeforeAllocationCents
          ? texteDuSite('libelle.bpm.project-budget-tiles.depuis-lattribution-montant-regles-avant-hors', { montant: cents(b.paidBeforeAllocationCents) })
          : texteDuSite('libelle.bpm.project-budget-tiles.reglements-valides-depuis-lattribution'),
    },
    {
      id: 'remaining',
      label: FUNDING.remaining,
      value: b.regime ? cents(b.remainingCents) : '—',
      amountCents: b.remainingCents,
      valueState: !b.regime ? 'unknown' : b.remainingCents === 0 ? 'zero' : 'ok',
      tone: b.remainingCents === null ? null : b.remainingCents < 0 ? 'danger' : 'success',
      note: b.regime
        ? texteDuSite('libelle.bpm.project-budget-tiles.enveloppe-regle-sur-lenveloppe')
        : texteDuSite('libelle.bpm.project-budget-tiles.attribuez-une-enveloppe-pour-suivre-le'),
    },
    ...(b.regime
      ? [
          {
            id: 'available',
            label: FUNDING.toShare,
            value: cents(b.availableCents),
            amountCents: b.availableCents,
            valueState: (b.availableCents === null ? 'unknown' : b.availableCents === 0 ? 'zero' : 'ok') as 'unknown' | 'zero' | 'ok',
            tone: (b.availableCents === null ? null : b.availableCents < 0 ? 'danger' : 'accent') as 'danger' | 'accent' | null,
            note: texteDuSite('libelle.bpm.project-budget-tiles.disponible-a-repartir-aide'),
          },
        ]
      : []),
    {
      id: 'toPay',
      label: FUNDING.toPay,
      symbol: 'expense',
      value: cents(b.toPayCents),
      amountCents: b.toPayCents,
      tone: 'warning',
      note: texteDuSite('libelle.bpm.project-budget-tiles.depenses-engagees-non-reglees'),
    },
    ...(b.spread
      ? [
          {
            id: 'spread',
            label: texteDuSite('libelle.bpm.project-budget-tiles.etalement-titre'),
            value: cents(b.spread.provisionedCents),
            amountCents: b.spread.provisionedCents,
            tone: 'accent' as const,
            note: texteDuSite('libelle.bpm.project-budget-tiles.etalement-note', {
              parCycle: cents(b.spread.periodProvisionCents),
              reserve: cents(b.spread.earmarkedCents),
              periodes: b.spread.periods,
            }),
          },
        ]
      : []),
  ];
}
