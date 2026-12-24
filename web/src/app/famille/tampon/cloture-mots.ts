// La clôture d'un cycle, dite en mots : où en est chaque étape, ce qui manque encore, et le jour où l'on pourra clore.
// Les états et les nombres viennent de la base ; ici, on choisit la phrase.
import { texteDuSite } from '../../core/textes';
import { moisSeul, phraseDuVirement } from './epargne-mots';
import { jourLocal } from './famille-jours';
import type { EtapeDeCloture, LectureCloture } from './famille-modeles';
import { texteDuCode } from './famille-textes';

const t = texteDuSite;

export type TonDEtape = 'succes' | 'info' | 'attente' | 'neutre';
const TONS: Record<string, TonDEtape> = { a_jour: 'succes', a_surveiller: 'info', a_faire: 'attente' };
/** Les mêmes tons que le mois pas à pas de l'accueil : vert, bleu pour un conseil, orange pour ce qui reste à faire. */
export const tonDeLEtape = (etat: string): TonDEtape => TONS[etat] ?? 'neutre';

/** Le cycle qu'il faut clore avant celui-ci, s'il y en a un. */
export const aCloreAvant = (d: LectureCloture): { cle: string } | null => (d.aFermer[0] && d.aFermer[0].cle < d.cycle.cle ? d.aFermer[0] : null);
/** Le jour proposé pour noter un geste dans un cycle : son dernier jour, ou aujourd'hui tant qu'il n'est pas fini. */
export const jourDansLeCycle = ({ fin }: { fin: string }): string => (fin < jourLocal() ? fin : jourLocal());

/** Le nom d'une étape ; la dernière nomme le mois qu'on ferme. */
export const nomDeLEtape = (cle: string, cycle: string): string => (cle === 'clore' ? t('libelle.famille.cloture.inviter-pret', { mois: moisSeul(cycle) }) : texteDuCode('etape', cle));

const PHRASES: Record<string, (d: LectureCloture, e: EtapeDeCloture) => string> = {
  verifier: (d, e) => (d.cycle.clos ? t('libelle.famille.cloture.verifier.clos') : e.nombre ? t('libelle.famille.cloture.verifier.reste', { nombre: e.nombre }) : t('libelle.famille.cloture.verifier.bien')),
  regler: (d, e) => {
    if (e.nombre) return t(d.cycle.phase === 'passe' ? 'libelle.famille.cloture.regler.reste' : 'libelle.famille.cloture.regler.en-cours', { nombre: e.nombre });
    return d.suivi.points ? t('libelle.famille.cloture.regler.bien', { nombre: d.suivi.points }) : t('libelle.famille.cloture.regler.rien');
  },
  partager: (d, e) => {
    const [premier] = d.equilibre;
    if (!premier) return t('libelle.famille.cloture.partager.bien');
    if (d.cycle.clos) return t('libelle.famille.cloture.partager.clos', { nombre: d.equilibre.length });
    const debut = `${premier.de ?? t('libelle.famille.vide.pot-commun')} ${phraseDuVirement(premier)}`;
    return e.nombre > 1 ? t('libelle.famille.cloture.partager.reste', { premier: debut, nombre: d.equilibre.slice(1).length }) : `${debut}.`;
  },
  epargner: (d) => {
    if (!d.objectifs.length || !d.visee?.viseeCents) return t('libelle.famille.cloture.epargner.rien');
    if (!d.visee.manqueCents) return t('libelle.famille.cloture.epargner.bien');
    return t(d.cycle.clos ? 'libelle.famille.cloture.epargner.clos' : 'libelle.famille.cloture.epargner.encore', { montant: d.visee.manqueCents });
  },
  clore: (d) => phraseDuCycle(d),
};
/** Où en est une étape, en une phrase. */
export const phraseDeLEtape = (d: LectureCloture, e: EtapeDeCloture): string => PHRASES[e.cle]?.(d, e) ?? '';

/** Où en est le cycle entier : clos, prêt, bloqué par quelques points, ou pas encore fini. */
export function phraseDuCycle(d: LectureCloture): string {
  const mois = moisSeul(d.cycle.cle), avant = aCloreAvant(d);
  if (d.cycle.clos) return t('libelle.famille.cloture.phrase.clos');
  if (d.pret) return t('libelle.famille.cloture.phrase.pret', { mois });
  if (d.cycle.phase !== 'passe') return t('libelle.famille.cloture.phrase.en-cours', { fin: d.cycle.fin });
  if (d.suivi.restants) return t('libelle.famille.cloture.phrase.reste', { nombre: d.suivi.restants, mois });
  return avant ? t('libelle.famille.cloture.phrase.avant', { mois: moisSeul(avant.cle) }) : '';
}
