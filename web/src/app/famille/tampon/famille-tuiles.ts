// Les tuiles de chiffres clés en haut des pages : chaque valeur vient telle quelle de la base, on ne fait que la nommer.
import { cents, percentText } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { MetricTile } from '../../shared/metric-tiles.component';
import type { ArgentDePoche, ChiffresProjet, Cycle, Regroupement, SyntheseProjets, TotalPlafonds } from './famille-modeles';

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

/** Le registre d'un cycle : ce qui est arrivé, ce qui est parti, ce qu'il en reste ; dessous, ce qui doit encore bouger. */
export function tuilesDesMouvements(c: Cycle, b: Regroupement): MetricTile[] {
  return [
    { id: 'recu', symbol: 'income', label: t('libelle.quotidien.indicateurs.recu'), value: cents(b.revenusRecusCents), tone: 'success', note: b.aRecevoirCents ? t('libelle.famille.tuile.reste-a-recevoir', { montant: b.aRecevoirCents }) : t('libelle.famille.tuile.tout-est-recu') },
    { id: 'depense', symbol: 'expense', label: t('libelle.quotidien.indicateurs.depense'), value: cents(b.depensesRegleesCents), tone: 'danger', note: b.aReglerCents ? t('libelle.famille.tuile.reste-a-payer', { montant: b.aReglerCents }) : t('libelle.famille.tuile.tout-est-paye') },
    { id: 'resultat', symbol: 'balance', label: t(c.clos ? 'libelle.bpm.bpm-screens.resultat-du-cycle' : 'libelle.famille.chiffre.solde-realise'), value: cents(c.soldeRealiseCents ?? null), tone: (c.soldeRealiseCents ?? 0) < 0 ? 'danger' : 'success', emphasis: true, note: c.clos ? t('libelle.famille.tuile.cycle-clos') : t('libelle.famille.tuile.prevu-en-fin-de-cycle', { montant: b.soldeProjeteCents }) },
  ];
}

/** Pour qui ne voit pas le budget : son argent de poche, ce qu'il en a dépensé et ce qu'il lui reste. */
export function tuilesDeLaPoche(p: ArgentDePoche): MetricTile[] {
  return [
    { id: 'poche', symbol: 'income', label: t('libelle.famille.champ.argent-de-poche-active'), value: cents(p.pocheCents), note: t('libelle.famille.tuile.pour-ce-cycle') },
    { id: 'depense', symbol: 'expense', label: t('libelle.quotidien.indicateurs.depense'), value: cents(p.pocheDepenseCents), note: t('libelle.famille.tuile.avec-ma-poche') },
    { id: 'reste', symbol: 'balance', label: t('libelle.famille.tuile.il-me-reste'), value: cents(p.pocheResteCents), tone: p.pocheResteCents < 0 ? 'danger' : 'success', emphasis: true },
  ];
}
