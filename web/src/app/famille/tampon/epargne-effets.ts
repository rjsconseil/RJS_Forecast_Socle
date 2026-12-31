// Ce que changerait un geste d'épargne, avant de le valider : les mêmes chiffres de la base, avant et après, et la phrase
// qui les explique. Rien n'est calculé ici.
import { cents, plageDeDates } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import { moisSeul, raisonDeLObjectif } from './epargne-mots';
import type { Effets, LigneDeResume, LigneEffet } from './famille-formulaire';
import type { ApercuEpargne, ApercuObjectif, ApercuPhoto, LectureCloture, Objectif } from './famille-modeles';
import { texteDuCode } from './famille-textes';

const t = texteDuSite;
const ligne = (libelle: string, avantCents: number | null, apresCents: number | null): LigneEffet => ({ libelle, avantCents, apresCents });

/** Bouger l'épargne : le total, la part libre, puis l'objectif et ce qu'il devient. */
export function effetsDeLEpargne({ refus, avant, apres }: ApercuEpargne, nomDe: (id: string) => string): Effets {
  const objectif = apres.objectif;
  const nom = objectif ? nomDe(objectif.id) : '';
  // L'argent d'un objectif déjà fêté sert à ce pour quoi il était prévu : on ne lui redemande rien.
  const sert = avant.objectif?.suivi.raison === 'atteint';
  return {
    lignes: [
      ligne(t('libelle.famille.patrimoine.stock'), avant.patrimoine.stockCents, apres.patrimoine.stockCents), ligne(t('libelle.famille.patrimoine.libre'), avant.patrimoine.libreCents, apres.patrimoine.libreCents),
      ...(objectif && avant.objectif ? [
        ligne(t('libelle.famille.epargne.effet.range', { nom }), avant.objectif.placeCents, objectif.placeCents), ...(sert ? [] : [ligne(t('libelle.famille.objectif.reste'), avant.objectif.resteCents, objectif.resteCents)]),
      ] : []),
    ],
    notes: !objectif || refus ? [] : sert ? [t('libelle.famille.epargne.effet.sert', { nom })] : [
      ...(objectif.cyclePresent?.tenu && !avant.objectif?.cyclePresent?.tenu ? [t('libelle.famille.epargne.effet.cycle-tenu', { nom })] : []),
      t('libelle.famille.epargne.effet.etat', { nom, etat: texteDuCode('etatObjectif', objectif.suivi.etat).toLocaleLowerCase('fr'), raison: raisonDeLObjectif({ suivi: objectif.suivi, chiffres: objectif }) }),
    ],
    alertes: refus ? [refusDeLEpargne(refus, avant, nom)] : [],
  };
}
function refusDeLEpargne(refus: string, avant: ApercuEpargne['avant'], nom: string): string {
  if (refus === 'epargne') return t('libelle.famille.epargne.refus.epargne', { montant: avant.patrimoine.stockCents });
  if (refus === 'libre') return t('libelle.famille.epargne.refus.libre', { montant: avant.patrimoine.libreCents });
  return t('libelle.famille.epargne.refus.objectif', { nom, montant: avant.objectif?.placeCents ?? 0 });
}

/** Créer ou changer un objectif : le rythme qu'il demande, à côté de ce que la famille met de côté d'habitude. */
export function effetsDeLObjectif(a: ApercuObjectif, present: Objectif | null): Effets {
  const notes = [
    a.resteCents === 0 ? t('libelle.famille.objectif.effet.deja-la')
      : a.parCycleCents !== null ? t('libelle.famille.objectif.effet.rythme', { montant: a.parCycleCents, nombre: a.cyclesAvantLaDate })
      : !a.passee ? t('libelle.famille.objectif.effet.sans-date') : '',
    a.habitudeCents ? t('libelle.famille.objectif.effet.habitude', { montant: a.habitudeCents }) : '',
  ].filter(Boolean);
  return {
    lignes: [
      ...(present ? [ligne(t('libelle.famille.objectif.effet.a-reunir'), present.chiffres.resteCents, a.resteCents)] : []),
      ligne(t('libelle.famille.objectif.effet.effort'), a.effortPresentCents, a.effortTotalCents),
    ],
    notes,
    alertes: [
      ...(a.passee ? [t('libelle.famille.objectif.effet.passee')] : []),
      ...(a.habitudeCents !== null && a.effortTotalCents > a.habitudeCents ? [t('libelle.famille.objectif.effet.trop')] : []),
    ],
  };
}

/** Ce qu'une photo gardera : le cycle de ce jour, ses comptes, et combien de choses y figurent. */
export function resumeDeLaPhoto(a: ApercuPhoto | null): LigneDeResume[] {
  if (!a) return [];
  return [
    { libelle: t('libelle.bpm.posting-impact.axe-cycle'), valeur: plageDeDates(a.cycle.debut, a.cycle.fin, 'jourMoisAnnee') },
    { libelle: t('libelle.quotidien.indicateurs.recu'), valeur: cents(a.revenusCents) }, { libelle: t('libelle.quotidien.indicateurs.depense'), valeur: cents(a.depensesCents) },
    { libelle: t('libelle.astra.etat-du-site.resultat'), valeur: cents(a.soldeCents), ton: a.soldeCents < 0 ? 'danger' : 'succes' }, { libelle: t('libelle.famille.patrimoine.stock'), valeur: cents(a.stockCents) },
    { libelle: t('libelle.famille.photo.contenu'), valeur: t('libelle.famille.photo.contenu.nombre', { postes: a.postes, membres: a.membres, projets: a.projets, objectifs: a.objectifs }) },
  ];
}

/** Clore un cycle : ce qui va se passer, dit avant. */
export function resumeDeLaCloture(d: LectureCloture): LigneDeResume[] {
  const { resultatCents, suivi, suivant } = d;
  return [
    { libelle: t(resultatCents < 0 ? 'libelle.famille.cloture.va-prendre' : 'libelle.famille.cloture.va-verser'), valeur: cents(Math.abs(resultatCents)), ton: resultatCents < 0 ? 'danger' : 'succes' },
    ...(suivi.apresClotureCents !== null ? [{ libelle: t('libelle.famille.cloture.epargne-apres'), valeur: cents(suivi.apresClotureCents) }] : []),
    { libelle: t('libelle.famille.cloture.va-figer'), valeur: t('libelle.famille.cloture.va-figer.valeur') },
    ...(suivant ? [{ libelle: t('libelle.famille.cloture.va-suivre'), valeur: t('libelle.famille.cloture.va-suivre.valeur', { mois: moisSeul(suivant.cle) }) }] : []),
  ];
}
