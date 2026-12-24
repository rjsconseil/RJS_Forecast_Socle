// L'épargne et les bilans, dits en mots : la raison d'un état, un mois, un virement, ce que quelques euros changeraient.
// Les chiffres viennent de la base ; ici, on choisit la phrase qui les explique, lisible à 8 comme à 80 ans.
import { dateEnClair } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { CycleAClore, EssaiObjectif, Equilibre, LecturePatrimoine, Objectif, SuiviCycle } from './famille-modeles';
import { texteDuCode } from './famille-textes';

const t = texteDuSite;

/** « août 2027 » : le mois où un objectif se remplit. */
export const moisDuJour = (jour: string): string => dateEnClair(jour, 'moisAnnee');
/** « novembre » : le mois d'un cycle, dans une phrase. */
export const moisSeul = (cle: string): string => dateEnClair(cle + '-01', 'mois');
/** Le nom d'une nature de dépense ; ce que les projets dépensent sans poste a le sien. */
export const nomDeLaNature = (cle: string): string => (cle === 'projets' ? texteDuCode('nature', cle) : texteDuCode('groupe', cle));

// ---------- objectifs ----------

export type TonDEtat = 'succes' | 'attente' | 'danger' | 'neutre';
const TONS: Record<string, TonDEtat> = { en_bonne_voie: 'succes', a_surveiller: 'attente', en_retard: 'danger', atteint: 'succes', abandonne: 'neutre' };
export const tonDeLObjectif = (etat: string): TonDEtat => TONS[etat] ?? 'neutre';

type ValeursDeRaison = Record<'rythme' | 'manque' | 'reste' | 'retard' | 'dernier' | 'mois', string | number | null>;
const RAISONS: Record<string, (v: ValeursDeRaison) => string> = {
  rien: () => t('libelle.famille.objectif.raison.rien'),
  demarre: () => t('libelle.famille.objectif.raison.demarre'),
  proche: (v) => t('libelle.famille.objectif.raison.proche', { reste: v.reste }),
  arret: (v) => t('libelle.famille.objectif.raison.arret', { dernier: v.dernier }),
  avance: (v) => t('libelle.famille.objectif.raison.avance', { rythme: v.rythme }),
  tient: (v) => t('libelle.famille.objectif.raison.tient', { mois: v.mois }),
  court: (v) => t('libelle.famille.objectif.raison.court', { manque: v.manque }),
  trop_court: (v) => t('libelle.famille.objectif.raison.trop-court', { retard: v.retard }),
  date_passee: (v) => t('libelle.famille.objectif.raison.date-passee', { reste: v.reste }),
  reuni: () => t('libelle.famille.objectif.raison.reuni'),
  atteint: () => t('libelle.famille.objectif.raison.atteint'),
  abandonne: () => t('libelle.famille.objectif.raison.abandonne'),
};
/** Pourquoi un objectif est dans cet état, en une phrase. */
export function raisonDeLObjectif({ suivi, chiffres }: Pick<Objectif, 'suivi' | 'chiffres'>): string {
  const dire = RAISONS[suivi.raison];
  return dire
    ? dire({ rythme: suivi.rythmeCents, manque: suivi.manqueCents, reste: chiffres.resteCents, retard: suivi.moisDeRetard, dernier: suivi.dernierLe, mois: suivi.atteintLe ? moisDuJour(suivi.atteintLe) : '' })
    : '';
}

/** Un essai part du rythme tenu ; un objectif qui n'en a pas encore part de zéro, et on parle alors du versement entier. */
export const sansRythme = (o: Pick<Objectif, 'suivi'>): boolean => !o.suivi.rythmeCents;
/** « Avec 50 € de plus par cycle, il est atteint en mai 2027 : 3 mois plus tôt. » */
export function effetDeLEssai(o: Pick<Objectif, 'suivi'>, e: EssaiObjectif): string {
  const mois = moisDuJour(e.atteintLe);
  if (sansRythme(o)) return t(e.tenu ? 'libelle.famille.objectif.essai.depart-tenu' : 'libelle.famille.objectif.essai.depart', { rythme: e.parCycleCents, mois });
  if (e.tenu && o.suivi.etat !== 'en_bonne_voie') return t('libelle.famille.objectif.essai.tenu', { plus: e.plusCents, mois });
  return t(e.moisGagnes ? 'libelle.famille.objectif.essai.gagne' : 'libelle.famille.objectif.essai.sans-gain', { plus: e.plusCents, mois, nombre: e.moisGagnes });
}
/** Les essais à proposer : aucun quand quelques euros de plus ne changent rien au mois où l'objectif se remplit. */
export function essaisUtiles(o: Pick<Objectif, 'essais'>): EssaiObjectif[] { return o.essais.some((e) => e.moisGagnes !== 0) ? o.essais : []; }

const URGENCE = ['en_retard', 'a_surveiller'];
/** L'objectif qui a le plus besoin d'un coup de pouce : le plus en retard, puis la date la plus proche ; `null` si tout avance. */
export function objectifQuiPresse(objectifs: readonly Objectif[]): Objectif | null {
  const rang = (o: Objectif) => URGENCE.indexOf(o.suivi.etat);
  const date = (o: Objectif) => o.echeance ?? '9999-12-31';
  return objectifs.filter((o) => rang(o) >= 0 && o.echeance).sort((a, b) => rang(a) - rang(b) || date(a).localeCompare(date(b)))[0] ?? null;
}
/** Le prochain objectif à se remplir, si la base sait le dire. */
export const prochainObjectif = ({ objectifs, visees }: Pick<LecturePatrimoine, 'objectifs' | 'visees'>): Objectif | null => objectifs.find((o) => o.id === visees.prochainId) ?? null;

// ---------- cycles ----------

/** « Clore novembre · 2 points restants » : le bouton qui mène à la clôture. */
export const invitationAClore = (c: CycleAClore): string =>
  c.restants ? t('libelle.famille.cloture.inviter', { mois: moisSeul(c.cle), nombre: c.restants }) : t('libelle.famille.cloture.inviter-pret', { mois: moisSeul(c.cle) });

const PALIERS: Record<string, string> = {
  fragile: 'libelle.famille.palier.fragile.phrase',
  a_renforcer: 'libelle.famille.palier.a-renforcer.phrase',
  solide: 'libelle.famille.palier.solide.phrase',
};
/** Ce que veulent dire les mois que l'épargne couvre. */
export const phraseDuPalier = ({ palier }: SuiviCycle): string => (palier && PALIERS[palier] ? t(PALIERS[palier]) : '');

/** « … rend 42 € au pot commun » : la fin de la phrase, après le visage et le prénom de celui qui rend. */
export function phraseDuVirement(e: Equilibre): string {
  return t(e.versId === null ? 'libelle.famille.virement.au-pot' : 'libelle.famille.virement.a-quelqu-un', { vers: e.vers, montant: e.montantCents });
}
