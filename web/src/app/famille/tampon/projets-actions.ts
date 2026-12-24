// La prochaine chose à faire dans un projet. La base la choisit (`projet.actions`, la plus pressante d'abord) ; ici on la
// met en mots et on dit où elle se fait. La carte, la fiche, la priorité et l'accueil lisent la même.
import type { Params } from '@angular/router';
import { texteDuSite } from '../../core/textes';
import type { TonDePriorite } from '../composants/famille-priorite';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import type { ActionDeProjet, Projet } from './famille-modeles';

/** Une action prête à montrer : `titre` nomme le geste et son objet, `verbe` seul suffit quand l'objet se lit déjà à côté. */
export interface ActionVue { cle: string; titre: string; verbe: string; objet?: string; detail: string; ton: TonDePriorite; lien: string; requete: Params }
type Mots = Pick<ActionVue, 'verbe' | 'objet' | 'detail' | 'ton' | 'requete'> & { lien?: string };

const t = texteDuSite;
const DU_PLUS_PRESSANT = ['voter', 'retard', 'arbitrer', 'decider', 'revoir', 'enveloppe', 'premiere_tache', 'payer', 'tache', 'avis', 'terminer'];
const vote = (a: ActionDeProjet): Params => ({ onglet: 'votes', sujet: a.cibleId });

const EN_MOTS: Record<string, (a: ActionDeProjet) => Mots> = {
  voter: (a) => ({ verbe: t('libelle.famille.vote.voter'), objet: a.libelle, detail: a.date ? t('libelle.famille.action.vote-avant', { date: a.date }) : t('libelle.famille.cockpit.vote-attendu'), ton: 'attente', requete: vote(a) }),
  avis: (a) => ({ verbe: t('libelle.famille.geste.donner-mon-avis'), objet: a.libelle, detail: a.date ? t('libelle.famille.action.avis-avant', { date: a.date }) : t('libelle.famille.cockpit.avis-attendu'), ton: 'attente', requete: vote(a) }),
  decider: (a) => ({ verbe: t('libelle.famille.action.decider'), objet: a.libelle, detail: t('libelle.famille.action.decider-detail'), ton: 'attente', requete: vote(a) }),
  retard: (a) => a.nombre > 1
    ? { verbe: t('libelle.famille.action.rattraper', { nombre: a.nombre }), detail: t('libelle.famille.action.retard-detail', { tache: a.libelle, date: a.date ?? '' }), ton: 'danger', requete: { echeance: 'retard' } }
    : { verbe: t('libelle.famille.action.rattraper-une'), objet: a.libelle, detail: t('libelle.famille.action.prevue-le', { date: a.date ?? '' }), ton: 'danger', requete: { tache: a.cibleId } },
  arbitrer: (a) => ({ verbe: t('libelle.famille.action.repondre', { montant: a.montantCents ?? 0 }), detail: a.libelle, ton: 'attente', requete: { onglet: 'finances' } }),
  revoir: (a) => ({ verbe: t('libelle.projets.liste.revoir-le-budget'), detail: t('libelle.famille.effet.enveloppe-depassee', { montant: a.montantCents ?? 0 }), ton: 'danger', requete: { onglet: 'finances' } }),
  enveloppe: () => ({ verbe: t('libelle.famille.action.enveloppe'), detail: t('libelle.famille.action.enveloppe-detail'), ton: 'info', requete: { onglet: 'finances' } }),
  premiere_tache: () => ({ verbe: t('libelle.famille.action.premiere-tache'), detail: t('libelle.famille.action.premiere-tache-detail'), ton: 'info', requete: {} }),
  payer: (a) => ({ verbe: t('libelle.famille.action.payer'), objet: a.libelle, detail: t('libelle.famille.action.payer-detail', { montant: a.montantCents ?? 0, date: a.date ?? '' }), ton: 'attente', requete: { fiche: a.cibleId }, lien: familleUrl('mouvements') }),
  tache: (a) => ({ verbe: t('libelle.famille.action.avancer'), objet: a.libelle, detail: a.date ? t('libelle.famille.action.prevue-le', { date: a.date }) : t('libelle.famille.action.sans-date'), ton: 'info', requete: { tache: a.cibleId } }),
  terminer: () => ({ verbe: t('libelle.famille.action.terminer'), detail: t('libelle.famille.action.terminer-detail'), ton: 'succes', requete: {} }),
};

/** Une action de la base, en mots. */
export function enAction(p: Projet, action: ActionDeProjet): ActionVue {
  const { lien, ...mots } = EN_MOTS[action.action](action);
  return { cle: action.action, titre: mots.objet ? `${mots.verbe} · ${mots.objet}` : mots.verbe, lien: lien ?? familleProjetUrl(p.id), ...mots };
}
/** Ce qu'il y a de plus utile à faire dans un projet, ou `null` quand rien n'attend la personne. */
export const actionDuProjet = (p: Projet): ActionVue | null => (p.actions[0] ? enAction(p, p.actions[0]) : null);

/** Parmi plusieurs projets, celui dont l'action presse le plus, dans l'ordre que la base a choisi. */
export function projetQuiPresse(projets: readonly Projet[]): { projet: Projet; action: ActionVue } | null {
  const rang = (p: Projet) => DU_PLUS_PRESSANT.indexOf(p.actions[0].action);
  const [projet] = projets.filter((p) => p.actions.length).sort((a, b) => rang(a) - rang(b) || (a.actions[0].date ?? '9').localeCompare(b.actions[0].date ?? '9'));
  return projet ? { projet, action: enAction(projet, projet.actions[0]) } : null;
}
/** Une action qui ne peut pas attendre : elle prend la priorité et le bouton du titre. */
export const presse = (a: ActionVue | null | undefined): boolean => !!a && a.cle !== 'tache';
