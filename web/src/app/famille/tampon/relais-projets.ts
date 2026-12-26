import { computed, inject } from '@angular/core';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { jourLocal } from './famille-jours';
import { FamilleFoyer } from './famille-foyer';
import type { Groupe, Jalon, LectureProjet, Mouvement, Nomme, Projet, Sujet } from './famille-modeles';
import { relaisLecture } from './famille-relais';
import { presse, projetQuiPresse } from './projets-actions';
import { GROUPES_DE_VOTES, attendMonVote, etatDuSujet } from './votes-mots';

export * from './projets-actions';
export * from './votes-mots';

/** Une colonne d'un tableau par statut : le statut, sa teinte et les objets qui s'y trouvent. */
export interface Colonne<T> { statut: string; teinte: 'todo' | 'blocked' | 'doing' | 'done'; objets: T[] }
const parStatut = <T extends { statut: string }>(objets: readonly T[], colonnes: readonly [statut: string, teinte: Colonne<T>['teinte']][]): Colonne<T>[] =>
  colonnes.map(([statut, teinte]) => ({ statut, teinte, objets: objets.filter((o) => o.statut === statut) }));
export const STATUTS_DE_PROJET: readonly [string, Colonne<Projet>['teinte']][] = [['ideation', 'todo'], ['preparation', 'blocked'], ['en_cours', 'doing'], ['termine', 'done']];
export const colonnesDeTaches = <T extends Jalon>(taches: readonly T[]) => parStatut(taches, [['a_faire', 'todo'], ['en_cours', 'doing'], ['fait', 'done']]);

/** Un sous-total de la base, par son axe et sa clé. */
export const groupeDe = (groupes: readonly Groupe[], axe: string, cle = 'tout'): Groupe | null => groupes.find((g) => g.axe === axe && g.cle === cle) ?? null;

const HORS_COURSE = ['termine', 'abandonne'];
/** Quand un projet commence : dans le mois, plus tard, ou sans date. Un projet commencé reste parmi les proches. */
const QUAND: Record<string, (p: Projet) => boolean> = {
  proche: (p) => p.debut !== null && (p.chiffres.joursAvantDepart ?? 0) <= 30,
  loin: (p) => (p.chiffres.joursAvantDepart ?? 0) > 30,
  sans_date: (p) => p.debut === null,
};

/** Tous les projets du foyer ; l'adresse garde le statut, la personne, la date et la façon de les montrer. */
export function relaisProjets() {
  const ctx = inject(TamponContextePage);
  const statut = ctx.q('statut'), membre = ctx.q('membre'), quand = ctx.q('quand'), vueChoisie = ctx.q('vue');
  const relais = relaisLecture('CHUB.FAMILLE.PROJETS.LISTER');
  const vue = computed(() => {
    const lu = relais.vue().donnees;
    if (!lu) return null;
    const retenus = lu.projets.filter((p) => (!membre() || p.participantIds.includes(membre())) && (QUAND[quand()]?.(p) ?? true));
    const urgent = projetQuiPresse(lu.projets);
    return {
      nombre: lu.projets.length, synthese: lu.synthese, ensemble: groupeDe(lu.groupes, 'ensemble'), enVie: lu.projets.filter((p) => !HORS_COURSE.includes(p.statut)).length,
      parStatut: [...STATUTS_DE_PROJET.map(([cle, teinte]) => ({ cle, teinte })), { cle: 'abandonne', teinte: undefined }].map((s) => ({ ...s, nombre: groupeDe(lu.groupes, 'projets', s.cle)?.nombre ?? 0 })),
      colonnes: parStatut(retenus, STATUTS_DE_PROJET), montres: retenus.filter((p) => (statut() ? p.statut === statut() : !HORS_COURSE.includes(p.statut))),
      finis: retenus.filter((p) => p.statut === 'termine').length, participants: [...new Set(lu.projets.flatMap((p) => p.participantIds))],
      suite: urgent, urgent: urgent && presse(urgent.action) ? urgent : null,
    };
  });
  const enCartes = computed(() => vueChoisie() === 'cartes' || !!statut());
  const filtre = computed(() => !!(statut() || membre() || quand()));
  return { relais, vue, statut, membre, quand, enCartes, filtre };
}

/** Un jour du programme : ses étapes, ce qui se paie ce jour-là, et ses sous-totaux de la base. `jour` est vide tant qu'aucune date n'est choisie. */
export interface JourDuProgramme { cle: string; jour: string | null; etapes: Jalon[]; mouvements: Mouvement[]; total: Groupe | null }
const SANS_DATE = 'sans_date';
/** Un moment du programme : ce qui est derrière nous, les préparatifs, les jours du projet, la suite, puis ce qui n'a pas encore de date. */
export interface PeriodeDuProgramme { cle: (typeof PERIODES)[number]; jours: JourDuProgramme[] }
const PERIODES = ['passe', 'avant', 'pendant', 'apres', SANS_DATE] as const;
/** Un jour passé n'est derrière nous que si tout y est fait et réglé : ce qui traîne reste avec les préparatifs. */
const periodeDuJour = ({ jour, etapes, mouvements }: JourDuProgramme, { debut, fin }: Projet, aujourdhui: string): PeriodeDuProgramme['cle'] => {
  if (!jour) return SANS_DATE;
  if (jour < aujourdhui && etapes.every((e) => e.statut === 'fait') && mouvements.every((m) => m.etat === 'regle')) return 'passe';
  if (!debut || jour < debut) return 'avant';
  return jour <= (fin ?? debut) ? 'pendant' : 'apres';
};
/** Le programme, période par période puis jour par jour. `aReserver` ne garde que ce qui n'est pas encore pris. */
export function programmeDuProjet(d: LectureProjet, aReserver: boolean): PeriodeDuProgramme[] {
  const jours = joursDuProgramme(d, aReserver), aujourdhui = jourLocal();
  return PERIODES.map((cle) => ({ cle, jours: jours.filter((j) => periodeDuJour(j, d.projet, aujourdhui) === cle) })).filter((p) => p.jours.length);
}
function joursDuProgramme(d: LectureProjet, aReserver: boolean): JourDuProgramme[] {
  const etapes = d.jalons.filter((e) => !aReserver || e.aReserver), mouvements = aReserver ? [] : d.mouvements;
  const cles = [...new Set([...etapes.map((e) => e.jour ?? SANS_DATE), ...mouvements.map((m) => m.dateCompte)])].sort();
  return cles.map((cle) => ({
    cle, jour: cle === SANS_DATE ? null : cle, etapes: etapes.filter((e) => (e.jour ?? SANS_DATE) === cle).sort((a, b) => (a.heure ?? '').localeCompare(b.heure ?? '')),
    mouvements: mouvements.filter((m) => m.dateCompte === cle), total: aReserver ? null : groupeDe(d.groupes, 'jour', cle),
  }));
}
const rangement = (sujets: readonly Sujet[]) => ({ ouverts: sujets.filter((s) => s.statut === 'ouvert'), clos: sujets.filter((s) => s.statut !== 'ouvert') });
export type ProjetVue = ReturnType<typeof projeterProjet>;
const projeterProjet = (brut: LectureProjet) => ({
  ...brut, votes: rangement(brut.sujets), actif: !HORS_COURSE.includes(brut.projet.statut),
  attendus: brut.sujets.filter((s) => attendMonVote(s, brut.participe)),
  demandes: brut.depassements.filter((d) => d.statut === 'demande'), decidees: brut.depassements.filter((d) => d.statut !== 'demande'),
});

export function relaisProjet() {
  const ctx = inject(TamponContextePage);
  return relaisLecture('CHUB.FAMILLE.PROJETS.LIRE', () => { const id = ctx.params().get('id'); return id ? { id } : null; }, projeterProjet);
}

/** Les tâches de tous les projets en cours ; l'adresse choisit le projet et le texte cherché. */
export function relaisTaches() {
  const ctx = inject(TamponContextePage);
  const projet = ctx.q('projet'), texte = ctx.q('texte');
  const relais = relaisLecture('CHUB.FAMILLE.JALONS.LISTER');
  const vue = computed(() => {
    const lu = relais.vue().donnees;
    if (!lu) return null;
    const cherche = texte().trim().toLocaleLowerCase('fr');
    const contient = (t: Jalon) => !cherche || [t.titre, t.note ?? ''].some((mot) => mot.toLocaleLowerCase('fr').includes(cherche));
    return { ...lu, nombre: lu.taches.length, taches: lu.taches.filter((t) => (!projet() || t.projetId === projet()) && contient(t)), ensemble: groupeDe(lu.groupes, 'ensemble') };
  });
  return { relais, vue, projet, texte, reduite: computed(() => !!(projet() || texte())) };
}

/** Un vote et ce qu'il faut de son projet pour l'afficher. */
export interface VoteVu { sujet: Sujet & { projet?: string }; participe: boolean; lots: readonly Nomme[] }
/** Des votes rangés par groupe : à toi, à décider, en attente des autres, décidés. Un groupe vide ne s'affiche pas. */
export const rangerLesVotes = (votes: readonly VoteVu[], parent: boolean) => {
  const range = votes.map((v) => ({ ...v, groupe: etatDuSujet(v.sujet, v.participe, parent).cle }));
  return GROUPES_DE_VOTES.map((cle) => ({ cle, votes: range.filter((v) => v.groupe === cle) }));
};

/** Tous les votes des projets en cours ; l'adresse garde le projet, le groupe et la question ouverte. */
export function relaisVotes() {
  const ctx = inject(TamponContextePage), foyer = inject(FamilleFoyer);
  const projet = ctx.q('projet'), etat = ctx.q('etat'), sujet = ctx.q('sujet');
  const relais = relaisLecture('CHUB.FAMILLE.SUJETS.LISTER');
  const vue = computed(() => {
    const lu = relais.vue().donnees;
    if (!lu) return null;
    const projets = new Map(lu.projets.map((p) => [p.id, p]));
    const votes: VoteVu[] = lu.sujets.map((s) => ({ sujet: s, participe: projets.get(s.projetId)?.participe ?? false, lots: projets.get(s.projetId)?.lots ?? [] }));
    const retenus = votes.filter((v) => !projet() || v.sujet.projetId === projet());
    return { projets: lu.projets, nombre: votes.length, votes: retenus, groupes: rangerLesVotes(retenus, foyer.droits().gerer) };
  });
  return { relais, vue, projet, etat, sujet };
}

const STATUTS_DE_TACHE = ['a_faire', 'en_cours', 'fait'];
/** Où une tâche peut aller : partout ailleurs, si la personne a le droit de la modifier. */
export const statutsDeTache = (t: Jalon): readonly string[] => (t.modifiable ? STATUTS_DE_TACHE.filter((s) => s !== t.statut) : []);
