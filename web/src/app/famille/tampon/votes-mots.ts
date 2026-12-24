// Un vote, en mots : où il en est pour la personne connectée, sa règle, et ce que sa voix pèse. Rien ne se compte ici :
// les voix, la participation, l'égalité et le délai viennent de la base.
import { formatNumber } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import type { Membre, Option, Sujet } from './famille-modeles';

const t = texteDuSite;
/** Le dessin de chaque avis, partout le même. */
export const SIGNES_DES_AVIS: Readonly<Record<string, string>> = { coup_de_coeur: '❤️', pour: '👍', neutre: '🤷', reserve: '👎', veto_motive: '✋' };
/** Les groupes d'une page de votes, dans l'ordre où on les lit : d'abord ce qui dépend de moi. */
export const GROUPES_DE_VOTES = ['a_toi', 'a_decider', 'en_attente', 'clos'] as const;
export type GroupeDeVotes = (typeof GROUPES_DE_VOTES)[number];
export interface EtatDuSujet { cle: GroupeDeVotes; texte: string; ton: 'attente' | 'succes' | 'neutre' }

const enLice = (s: Sujet) => s.options.some((o) => o.statut !== 'ecartee');
/** Un vote attend la personne tant qu'elle participe au projet, que le délai court et qu'elle n'a rien choisi. */
export const attendMonVote = (s: Sujet, participe: boolean): boolean => participe && s.statut === 'ouvert' && !s.delaiPasse && !s.monBulletin.length && enLice(s);
/** Tout le monde a répondu, ou le délai est passé : il ne manque que la décision d'un parent. */
const attendUneDecision = (s: Sujet): boolean => s.statut === 'ouvert' && enLice(s) && (s.delaiPasse || (s.votants > 0 && !s.sansVote.length));

export function etatDuSujet(s: Sujet, participe: boolean, parent: boolean): EtatDuSujet {
  if (s.statut !== 'ouvert') return { cle: 'clos', texte: t('libelle.famille.vote.etat-decide'), ton: 'succes' };
  if (attendMonVote(s, participe)) return { cle: 'a_toi', texte: t('libelle.famille.vote.etat-a-toi'), ton: 'attente' };
  if (attendUneDecision(s)) return { cle: parent ? 'a_decider' : 'en_attente', texte: t('libelle.famille.vote.etat-pret'), ton: 'attente' };
  if (s.monBulletin.length) return { cle: 'en_attente', texte: t('libelle.famille.vote.etat-vote'), ton: 'succes' };
  return { cle: 'en_attente', texte: t('libelle.famille.vote.etat-ouvert'), ton: 'neutre' };
}

/** Ce que chacun fait, selon la façon de voter. */
export const REGLES_DU_VOTE: Readonly<Record<string, string>> = {
  unique: 'libelle.famille.vote.regle-unique', approbation: 'libelle.famille.vote.regle-approbation',
  notes: 'libelle.famille.vote.regle-notes', classement: 'libelle.famille.vote.regle-classement',
};
/** Comment on vote et qui décide, en deux ou trois phrases. */
export const reglesDuVote = (s: Sujet): string => [
  REGLES_DU_VOTE[s.mode] ? t(REGLES_DU_VOTE[s.mode]) : '', s.quorum ? t('libelle.famille.vote.regle-quorum', { quorum: s.quorum }) : '',
  t(s.consultatif ? 'libelle.famille.aide.consultatif' : 'libelle.famille.vote.regle-decision'), s.cache ? t('libelle.famille.aide.secret') : '',
].filter(Boolean).join(' ');

/** Ce que pèse ma voix, quand ce n'est pas évident : qui ne vote pas sait pourquoi, un enfant sait à quoi sert son vote. */
export function maVoix(s: Sujet, participe: boolean, moi: Pick<Membre, 'poidsVote'> | null, parent: boolean): string | null {
  if (!participe) return t('libelle.famille.vote.voix-hors-projet');
  if (s.delaiPasse) return t('libelle.famille.vote.voix-delai-passe');
  if (parent || !moi) return null;
  if (s.consultatif) return t('libelle.famille.vote.voix-consultative');
  if (moi.poidsVote === 0) return t('libelle.famille.vote.voix-sans-poids');
  return moi.poidsVote === 1 ? t('libelle.famille.vote.voix-comme-une-autre') : t('libelle.famille.vote.voix-poids', { nombre: moi.poidsVote });
}

/** « 4,5 » : la note moyenne calculée par la base en centièmes. */
export const noteSurCinq = (o: Option): string => formatNumber((o.scoreCentiemes ?? 0) / 100, 1, 0);
