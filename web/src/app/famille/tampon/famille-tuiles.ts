// Les tuiles de chiffres clés et les parts d'une répartition : chaque valeur vient telle quelle de la base, on ne fait que la nommer.
import type { Params } from '@angular/router';
import { cents, percentText } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { MetricTile } from '../../shared/metric-tiles.component';
import type { ArgentDePoche, BudgetType, ChiffresLot, ChiffresProjet, Cycle, PartDuPoste, Patrimoine, Projet, Regroupement, SyntheseProjets, TotalPlafonds } from './famille-modeles';
import { teinteDe, type Portrait } from './famille-portraits';

const t = texteDuSite;

/** Une part d'un tout : son nom, son montant venu de la base et sa teinte. `part` (en %) ne s'affiche que si la base la donne. */
export interface PartDeRepartition {
  cle: string; libelle: string; montantCents: number | null; ton: TonDeRepartition; part?: number | null; lien?: string; requete?: Params;
}
export type TonDeRepartition = 'regle' | 'engage' | 'reserve' | 'libre' | 'depasse' | 't1' | 't2' | 't3' | 't4' | 't5' | 't6' | 't7' | 't8';
/** Les teintes d'une liste dont les parts n'ont pas de sens propre (postes, personnes, projets), dans l'ordre. */
export const TEINTES: readonly TonDeRepartition[] = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];

/** Les plafonds d'un cycle : ce qui est dépensé, ce qui va l'être, ce qui reste, et les postes qui demandent de l'attention. */
export function tuilesDesPlafonds(p: TotalPlafonds, c: Cycle): MetricTile[] {
  const surveiller = t('libelle.famille.tuile.a-surveiller', { nombre: p.aSurveiller });
  return [
    { id: 'depense', label: t('libelle.quotidien.indicateurs.depense'), value: cents(p.regleCents), note: t('libelle.famille.tuile.sur-les-plafonds', { montant: p.plafondCents }) },
    { id: 'a-payer', label: t('libelle.quotidien.gestion.a-payer'), value: cents(p.aReglerCents), note: t(p.aReglerCents ? 'libelle.famille.tuile.avant-la-fin-du-cycle' : 'libelle.famille.tuile.tout-est-paye') },
    { id: 'reste', label: t('libelle.famille.tuile.reste-a-depenser'), value: cents(p.resteCents), tone: p.resteCents < 0 ? 'danger' : 'success', emphasis: true, note: c.clos ? t('libelle.famille.tuile.cycle-clos') : t('libelle.famille.cycle.jours-restants', { nombre: c.joursRestants, total: c.joursTotal }) },
    p.depasses
      ? { id: 'alerte', label: t('libelle.famille.tuile.postes-en-alerte'), value: t('libelle.famille.tuile.depasses', { nombre: p.depasses }), tone: 'danger', note: p.aSurveiller ? surveiller : t('libelle.famille.tuile.depasses-de', { montant: p.depassementCents }) }
      : p.aSurveiller
        ? { id: 'alerte', label: t('libelle.famille.tuile.postes-en-alerte'), value: t('libelle.famille.tuile.a-surveiller-seuls', { nombre: p.aSurveiller }), tone: 'warning', note: t('libelle.famille.tuile.aucun-depasse') }
        : { id: 'alerte', label: t('libelle.famille.tuile.postes-en-alerte'), value: t('libelle.famille.tuile.aucun'), tone: 'success', note: t('libelle.famille.cloture.postes-tenus') },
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
  ...((c.depassementCents ?? 0) > 0 ? [] : [{ cle: 'libre', libelle: t('libelle.bpm.funding-dialogs.disponible-a-repartir'), montantCents: c.disponibleCents, ton: 'libre' as const }]),
];

/** Où en est un lot : réglé, engagé, puis ce qui reste libre. Un lot dépassé n'a plus rien de libre. */
export const partsDuLot = (l: ChiffresLot): PartDeRepartition[] => [
  { cle: 'regle', libelle: t('libelle.patrimoine.situation.regle'), montantCents: l.regleCents, ton: 'regle' },
  { cle: 'engage', libelle: t('libelle.famille.tuile.a-regler-titre'), montantCents: l.engageCents, ton: (l.depassementCents ?? 0) > 0 ? 'depasse' : 'engage' },
  { cle: 'libre', libelle: t('libelle.famille.effet.lot-reste'), montantCents: l.libreCents, ton: 'libre' },
];

/** D'où vient l'argent d'un projet : ce que chaque source apporte, ce qu'elle a déjà payé et ce qui lui reste. La cagnotte se remplit à mesure : elle dit aussi ce qui y est versé. */
export interface SourceDuProjet { cle: string; enveloppeCents: number | null; regleCents: number | null; resteCents: number | null; note?: string }
export const sourcesDuProjet = ({ enveloppeCycleCents, enveloppePatrimoineCents, enveloppeCagnotteCents, chiffres: c }: Projet): SourceDuProjet[] => [
  { cle: 'cycle', enveloppeCents: enveloppeCycleCents, regleCents: c.regleCycleCents, resteCents: c.resteCycleCents, note: c.accordeCents ? t('libelle.famille.finances.plus-accorde', { montant: c.accordeCents }) : undefined },
  { cle: 'patrimoine', enveloppeCents: enveloppePatrimoineCents, regleCents: c.reglePatrimoineCents, resteCents: c.restePatrimoineCents },
  { cle: 'cagnotte', enveloppeCents: enveloppeCagnotteCents, regleCents: c.regleCagnotteCents, resteCents: c.resteCagnotteCents, note: t('libelle.famille.projet.cagnotte', { verse: c.cagnotteVerseeCents, solde: c.cagnotteSoldeCents }) },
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
    ...((c.depassementCents ?? 0) > 0 ? [{ cle: 'depasse', libelle: t('libelle.famille.projet.depasse'), montantCents: c.depassementCents, ton: 'danger' as const, note: t('libelle.famille.argent.a-trancher') }] : []),
  ];
}

/** Les trois chiffres d'un cycle : ce qui entre, ce qui sort, ce qui doit rester. */
export function tuilesDuCycle(c: Cycle): MetricTile[] {
  return [
    { id: 'revenus', symbol: 'income', label: t('libelle.famille.chiffre.revenus-attendus'), value: cents(c.revenusAttendusCents ?? null), tone: 'success', note: t('libelle.famille.tuile.deja-recu', { montant: c.revenusRecusCents ?? 0 }) },
    { id: 'depenses', symbol: 'expense', label: t('libelle.bpm.bpm-screens.depenses-du-cycle'), value: cents(c.depensesTotalCents ?? null), tone: 'danger', note: t('libelle.famille.tuile.deja-regle', { montant: c.depensesRegleesCents ?? 0 }) },
    { id: 'solde', symbol: 'balance', label: t(c.clos ? 'libelle.bpm.bpm-screens.resultat-du-cycle' : 'libelle.famille.chiffre.solde-prevu'), value: cents(c.soldeProjeteCents), tone: c.soldeProjeteCents < 0 ? 'danger' : 'success', emphasis: true, note: c.clos ? t('libelle.famille.tuile.cycle-clos') : t('libelle.famille.cycle.jours-restants', { nombre: c.joursRestants, total: c.joursTotal }) },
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

/** Qui paie un poste, dans la couleur de chacun ; le pot commun n'est la couleur de personne. */
export const partsDesPersonnes = (payeurs: readonly PartDuPoste[], portrait: (membreId: string | null) => Portrait): PartDeRepartition[] => payeurs.map((p) => {
  const { nom, couleur } = portrait(p.membreId);
  return { cle: p.membreId ?? 'commun', libelle: nom || t('libelle.famille.vide.pot-commun'), montantCents: p.montantCents, part: p.part, ton: couleur ? teinteDe(couleur) : 'libre' };
});

/** Un mois type : ce qui rentre, ce qui sort et ce qu'il en reste, en moyenne. */
export function tuilesDuMoisType(b: BudgetType): MetricTile[] {
  return [
    { id: 'entrees', symbol: 'income', label: t('libelle.famille.tuile.entrees-du-mois'), value: cents(b.entreesCents), tone: 'success', note: t('libelle.famille.tuile.en-moyenne') },
    { id: 'charges', symbol: 'expense', label: t('libelle.famille.tuile.charges-du-mois'), value: cents(b.chargesCents), tone: 'danger', note: b.partCharges === null ? t('libelle.famille.tuile.en-moyenne') : t('libelle.famille.tuile.part-des-charges', { part: percentText(b.partCharges) }) },
    { id: 'solde', symbol: 'balance', label: t('libelle.famille.tuile.solde-du-mois'), value: cents(b.soldeCents), tone: b.soldeCents < 0 ? 'danger' : 'success', emphasis: true, note: t('libelle.famille.tuile.pour-le-reste') },
  ];
}
