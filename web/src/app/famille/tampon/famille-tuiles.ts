// Les tuiles de chiffres clés en haut des pages : chaque valeur vient telle quelle de la base, on ne fait que la nommer.
import { cents, percentText } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { MetricTile } from '../../shared/metric-tiles.component';
import type { PartDeRepartition } from '../composants/famille-repartition';
import type { ChiffresLot, ChiffresProjet, Cycle, Projet, SyntheseProjets, TotalPlafonds } from './famille-modeles';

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
    { id: 'regle', label: t('libelle.patrimoine.situation.regle'), value: cents(s.regleCents), note: t('libelle.famille.tuile.consomme', { part: percentText(s.partConsommee) }) },
    { id: 'engage', label: t('libelle.famille.tuile.a-regler-titre'), value: cents(s.engageCents), note: t('libelle.famille.tuile.non-regle', { montant: s.nonRegleCents }) },
    { id: 'disponible', label: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), value: cents(s.disponibleCents), tone: s.disponibleCents < 0 ? 'danger' : 'success', note: t('libelle.famille.projet.disponible-aide') },
  ];
}

/** Où en est l'argent d'un projet, part par part. Une enveloppe dépassée n'a plus rien de libre : la barre s'arrête à ce qui est pris. */
export const partsDeLEnveloppe = (c: ChiffresProjet): PartDeRepartition[] => [
  { cle: 'regle', libelle: t('libelle.patrimoine.situation.regle'), montantCents: c.regleCents, ton: 'regle' },
  { cle: 'engage', libelle: t('libelle.famille.tuile.a-regler-titre'), montantCents: c.engageCents, ton: 'engage' },
  { cle: 'reserve', libelle: t('libelle.famille.projet.reserve'), montantCents: c.resteReserveCents, ton: 'reserve' },
  ...(c.depassementCents > 0 ? [] : [{ cle: 'libre', libelle: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), montantCents: c.disponibleCents, ton: 'libre' as const }]),
];

/** Où en est un lot : réglé, engagé, puis ce qui reste libre. Un lot dépassé n'a plus rien de libre. */
export const partsDuLot = (l: ChiffresLot): PartDeRepartition[] => [
  { cle: 'regle', libelle: t('libelle.patrimoine.situation.regle'), montantCents: l.regleCents, ton: 'regle' },
  { cle: 'engage', libelle: t('libelle.famille.tuile.a-regler-titre'), montantCents: l.engageCents, ton: l.depassementCents > 0 ? 'depasse' : 'engage' },
  { cle: 'libre', libelle: t('libelle.famille.effet.lot-reste'), montantCents: l.libreCents, ton: 'libre' },
];

/** D'où vient l'argent d'un projet : ce que chaque source apporte, ce qu'elle a déjà payé et ce qui lui reste. La cagnotte se remplit à mesure : elle dit plutôt ce que chacun a versé. */
export interface SourceDuProjet { cle: string; enveloppeCents: number; regleCents: number; resteCents: number | null; note?: string }
export const sourcesDuProjet = ({ enveloppeCycleCents, enveloppePatrimoineCents, enveloppeCagnotteCents, chiffres: c }: Projet): SourceDuProjet[] => [
  { cle: 'cycle', enveloppeCents: enveloppeCycleCents, regleCents: c.regleCycleCents, resteCents: c.resteCycleCents, note: c.accordeCents ? t('libelle.famille.finances.plus-accorde', { montant: c.accordeCents }) : undefined },
  { cle: 'patrimoine', enveloppeCents: enveloppePatrimoineCents, regleCents: c.reglePatrimoineCents, resteCents: c.restePatrimoineCents },
  { cle: 'cagnotte', enveloppeCents: enveloppeCagnotteCents, regleCents: c.regleCagnotteCents, resteCents: null, note: t('libelle.famille.projet.cagnotte', { verse: c.cagnotteVerseeCents, solde: c.cagnotteSoldeCents }) },
].filter((s) => s.enveloppeCents || s.regleCents || s.cle === 'cycle');

/** Une part de l'argent d'un projet, avec ce qu'elle veut dire. */
export interface LigneDArgent { cle: string; libelle: string; montantCents: number | null; note: string; ton?: 'danger' }
/** L'enveloppe d'un projet, puis chacune de ses parts expliquée. Un dépassement remplace ce qui resterait à répartir. */
export function argentDuProjet(c: ChiffresProjet): LigneDArgent[] {
  const notes: Record<string, string> = {
    regle: t('libelle.famille.argent.deja-paye'), reserve: t('libelle.famille.argent.pas-depense'), libre: t('libelle.famille.projet.disponible-aide'),
    engage: c.prochaineCents === null ? t('libelle.famille.argent.rien-a-payer') : t('libelle.famille.argent.prochaine', { montant: c.prochaineCents, date: c.prochaineDate ?? '' }),
  };
  return [
    { cle: 'enveloppe', libelle: t('libelle.famille.projet.enveloppe'), montantCents: c.enveloppeCents, note: c.accordeCents ? t('libelle.famille.projet.dont-accorde', { montant: c.accordeCents }) : t('libelle.famille.tuile.part', { part: percentText(c.partConsommee) }) },
    ...partsDeLEnveloppe(c).map(({ cle, libelle, montantCents }) => ({ cle, libelle, montantCents, note: notes[cle] })),
    ...(c.depassementCents > 0 ? [{ cle: 'depasse', libelle: t('libelle.famille.projet.depasse'), montantCents: c.depassementCents, ton: 'danger' as const, note: t('libelle.famille.argent.a-trancher') }] : []),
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
