// Les tuiles de chiffres clés en haut des pages : chaque valeur vient telle quelle de la base, on ne fait que la nommer.
import { cents, percentText } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { MetricTile } from '../../shared/metric-tiles.component';
import type { ChiffresProjet, Cycle, Patrimoine, SyntheseProjets, TotalPlafonds } from './famille-modeles';

const t = texteDuSite;

export function tuilesDesPlafonds(p: TotalPlafonds): MetricTile[] {
  return [
    { id: 'plafonds', label: t('libelle.famille.tuile.plafonds'), value: cents(p.plafondCents), note: t('libelle.famille.tuile.plafonds-nombre', { nombre: p.plafonnes }) },
    { id: 'consomme', label: t('libelle.commun.consomme'), value: cents(p.consommeCents), note: t('libelle.famille.plafonds.part', { part: percentText(p.partConsommee) }) },
    p.depasses
      ? { id: 'ecart', label: t('libelle.budget.plafonds.plafonds-depasses'), value: String(p.depasses), tone: 'danger', note: t('libelle.famille.tuile.depasses-de', { montant: p.depassementCents }) }
      : { id: 'ecart', label: t('libelle.famille.plafond.reste'), value: cents(p.resteCents), tone: 'success', note: t('libelle.famille.tuile.aucun-depasse') },
  ];
}

export function tuilesDesProjets(s: SyntheseProjets): MetricTile[] {
  return [
    { id: 'enveloppes', label: t('libelle.quotidien.vues.enveloppes-des-projets'), value: cents(s.enveloppeCents), note: t('libelle.famille.tuile.projets', { nombre: s.projets }) },
    { id: 'regle', label: t('libelle.patrimoine.situation.regle'), value: cents(s.regleCents), note: t('libelle.famille.tuile.a-regler', { montant: s.engageCents }) },
    { id: 'disponible', label: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), value: cents(s.disponibleCents), tone: s.disponibleCents < 0 ? 'danger' : 'success', note: t('libelle.famille.tuile.consomme', { part: percentText(s.partConsommee) }) },
    { id: 'avancement', label: t('libelle.commun.avancement'), value: s.avancement === null ? '—' : percentText(s.avancement), note: t('libelle.famille.tuile.etapes', { faites: s.etapesFaites, total: s.etapesTotal }) },
  ];
}

/** Les quatre chiffres d'un projet : ce qu'il a, ce qui est payé, ce qui reste à payer et ce qui n'est promis à personne. */
export function tuilesDuProjet(c: ChiffresProjet): MetricTile[] {
  return [
    { id: 'enveloppe', label: t('libelle.famille.projet.enveloppe'), value: cents(c.enveloppeCents), note: c.accordeCents ? t('libelle.famille.projet.dont-accorde', { montant: c.accordeCents }) : t('libelle.famille.tuile.part', { part: percentText(c.partConsommee) }) },
    { id: 'regle', label: t('libelle.patrimoine.situation.regle'), value: cents(c.regleCents), note: c.prochaineCents === null ? '' : t('libelle.famille.tuile.prochaine', { montant: c.prochaineCents }) },
    { id: 'engage', label: t('libelle.famille.tuile.a-regler-titre'), value: cents(c.engageCents), note: t('libelle.famille.tuile.non-regle', { montant: c.nonRegleCents }) },
    { id: 'disponible', label: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), value: cents(c.disponibleCents), tone: c.disponibleCents < 0 ? 'danger' : 'success', emphasis: true, note: t('libelle.famille.projet.disponible-aide') },
  ];
}

/** Les trois chiffres d'un cycle : ce qui entre, ce qui sort, ce qui doit rester. */
export function tuilesDuCycle(c: Cycle): MetricTile[] {
  return [
    { id: 'revenus', symbol: 'income', label: t('libelle.famille.chiffre.revenus-attendus'), value: cents(c.revenusAttendusCents ?? null), tone: 'success', note: t('libelle.famille.tuile.deja-recu', { montant: c.revenusRecusCents ?? 0 }) },
    { id: 'depenses', symbol: 'expense', label: t('libelle.bpm.bpm-screens.depenses-du-cycle'), value: cents(c.depensesTotalCents ?? null), tone: 'danger', note: t('libelle.famille.tuile.deja-regle', { montant: c.depensesRegleesCents ?? 0 }) },
    { id: 'solde', symbol: 'balance', label: t('libelle.famille.chiffre.solde-prevu'), value: cents(c.soldeProjeteCents), tone: c.soldeProjeteCents < 0 ? 'danger' : 'success', emphasis: true, note: t('libelle.famille.cycle.jours-restants', { nombre: c.joursRestants, total: c.joursTotal }) },
  ];
}

/** Un chiffre de l'accueil : `titre` et `aide` sont des clés de texte ; l'aide s'ouvre au point d'interrogation. */
export interface Repere { titre: string; aide: string; montantCents: number; ton: 'danger' | 'succes' | null; detail?: string }
/** Les chiffres clés de l'accueil : l'épargne libre, ce qui est gardé pour les projets et ce qui reste dans les limites du mois. */
export function reperesDuFoyer({ patrimoine: p, plafonds: l }: { patrimoine: Patrimoine | null; plafonds: TotalPlafonds | null }): Repere[] {
  return [
    ...(p?.stockCents || p?.reserveCents ? [
      { titre: 'libelle.famille.chiffre.epargne-libre', aide: 'libelle.famille.aide.epargne-libre', montantCents: p.libreCents, ton: p.libreCents < 0 ? 'danger' as const : 'succes' as const },
      { titre: 'libelle.famille.accueil.reserve-aux-projets', aide: 'libelle.famille.aide.reserve-aux-projets', montantCents: p.reserveCents, ton: null },
    ] : []),
    ...(l?.plafonnes ? [{
      titre: 'libelle.famille.accueil.reste-dans-les-limites', aide: 'libelle.famille.aide.reste-dans-les-limites', montantCents: l.resteCents, ton: null,
      detail: l.depasses ? t('libelle.famille.accueil.limites-depassees', { nombre: l.depasses }) : undefined,
    }] : []),
  ];
}
