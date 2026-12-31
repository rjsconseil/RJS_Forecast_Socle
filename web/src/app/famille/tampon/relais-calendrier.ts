// Le calendrier du foyer : la vue, le jour choisi et les filtres vivent dans l'adresse ; le serveur rend les événements et les totaux.
import { computed, inject } from '@angular/core';
import { dateEnClair } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { lienVers, type LienFamille } from '../famille-parcours';
import { FamilleFoyer } from './famille-foyer';
import { avancer, jourLocal, joursDe, periodeDe, titreDe, type VueDuCalendrier } from './famille-jours';
import type { Evenement, PeriodeTotalisee } from './famille-modeles';
import { relaisLecture } from './famille-relais';

/** Les quatre familles d'événements : elles font la légende du calendrier et ses filtres. */
export const GENRES = ['argent', 'faire', 'votes', 'reperes'] as const;
export type GenreDEvenement = typeof GENRES[number];
const GENRE_DU_TYPE: Record<string, GenreDEvenement> = {
  recette: 'argent', depense: 'argent', versement: 'argent', remboursement: 'argent', tache: 'faire', jalon: 'faire', activite: 'faire', vote: 'votes', fin_cycle: 'reperes', objectif: 'reperes',
};
const ICONE_DU_TYPE: Record<string, string> = {
  recette: 'entree', depense: 'depense', versement: 'financement', remboursement: 'reglements', tache: 'taches', jalon: 'epingle', activite: 'calendrier', vote: 'votes', fin_cycle: 'recapitulatif', objectif: 'objectif',
};
const CIBLE_DU_TYPE: Record<string, string> = { fin_cycle: 'cycle', tache: 'jalon', jalon: 'jalon', activite: 'jalon', vote: 'sujet', objectif: 'objectif' };

/** Un événement prêt à montrer : son nom, sa famille, son pictogramme, et la page qui le gère. */
export interface EvenementVue extends Evenement, LienFamille { nom: string; genre: GenreDEvenement; icone: string }
const evenementVu = (e: Evenement): EvenementVue => ({
  ...e, ...lienVers(CIBLE_DU_TYPE[e.type] ?? 'mouvement', e.cibleId, e.projetId), nom: e.type === 'fin_cycle' ? texteDuSite('libelle.famille.calendrier.fin-du-mois') : e.libelle,
  genre: GENRE_DU_TYPE[e.type] ?? 'reperes', icone: ICONE_DU_TYPE[e.type] ?? 'calendrier',
});
/** Une tâche concerne la personne qui en a la charge, un paiement celle qui le paie ; ce qui n'est à personne concerne tout le monde. */
const concerne = (e: EvenementVue, membre: string): boolean => (e.genre === 'argent' ? e.payeurId === membre || e.membreId === membre || (!e.payeurId && !e.membreId) : !e.membreId || e.membreId === membre);

export interface JourDuCalendrier { jour: string; numero: string; horsMois: boolean; aujourdhui: boolean; choisi: boolean; evenements: EvenementVue[]; total: PeriodeTotalisee | null }
/** `avant` : un mois antérieur au début du suivi, dont il n'y a rien à dire. */
export interface MoisDuCalendrier { mois: string; nom: string; courant: boolean; avant: boolean; evenements: EvenementVue[]; total: PeriodeTotalisee | null }

export function relaisCalendrier() {
  const ctx = inject(TamponContextePage), foyer = inject(FamilleFoyer);
  const lue = ctx.q('vue'), jourLu = ctx.q('jour'), genreLu = ctx.q('genre'), membre = ctx.q('membre');
  const vue = computed<VueDuCalendrier>(() => (lue() === 'semaine' || lue() === 'annee' ? lue() as VueDuCalendrier : 'mois'));
  const jour = computed(() => jourLu() || jourLocal());
  const genre = computed(() => GENRES.find((g) => g === genreLu()) ?? null);
  const relais = relaisLecture('CHUB.FAMILLE.CALENDRIER.LIRE', () => ({ ...periodeDe(vue(), jour()) }), (brut) => ({ ...brut, evenements: brut.evenements.map(evenementVu) }));

  /** Les événements de la période que les deux filtres gardent. */
  const visibles = computed(() => (relais.vue().donnees?.evenements ?? []).filter((e) => (!genre() || e.genre === genre()) && (!membre() || concerne(e, membre()))));
  const totalDe = (id: string) => relais.vue().donnees?.periodes.find((p) => p.id === id) ?? null;
  const duJour = (j: string) => visibles().filter((e) => e.date === j);
  const jours = computed((): JourDuCalendrier[] => {
    const lu = relais.vue().donnees;
    return !lu || vue() === 'annee' ? [] : joursDe(lu).map((j) => ({
      jour: j, numero: String(Number(j.slice(8))), horsMois: vue() === 'mois' && !j.startsWith(jour().slice(0, 7)), aujourdhui: j === lu.aujourdhui, choisi: j === jour(), evenements: duJour(j), total: totalDe(`jour|${j}`),
    }));
  });
  /** Les douze mois de l'année, chacun avec ses temps forts : les étapes, les activités, les votes et les objectifs. */
  const mois = computed((): MoisDuCalendrier[] => {
    const lu = relais.vue().donnees;
    if (!lu || vue() !== 'annee') return [];
    const annee = jour().slice(0, 4), debut = foyer.foyer()?.demarrage.slice(0, 7) ?? '';
    return Array.from({ length: 12 }, (_, rang) => `${annee}-${String(rang + 1).padStart(2, '0')}`).map((m) => ({
      mois: m, nom: dateEnClair(m, 'mois', { majuscule: true }), courant: lu.aujourdhui.startsWith(m), avant: m < debut, evenements: visibles().filter((e) => e.date.startsWith(m)), total: totalDe(`mois|${m}-01`),
    }));
  });
  return {
    vue, jour, genre, membre, relais, jours, mois,
    titre: computed(() => titreDe(vue(), jour())),
    /** Ce que contient le jour choisi, et ce qui vient après lui dans la période affichée. */
    choisi: computed(() => ({ jour: jour(), evenements: duJour(jour()), total: totalDe(`jour|${jour()}`) })),
    ensuite: computed(() => visibles().filter((e) => e.date > jour() && !e.fait).slice(0, 6)),
    /** Le total de la période affichée : la semaine, le mois ou l'année. */
    total: computed(() => totalDe({ semaine: `semaine|${periodeDe('semaine', jour()).debut}`, mois: `mois|${jour().slice(0, 7)}-01`, annee: `annee|${jour().slice(0, 4)}-01-01` }[vue()])),
    voir: (v: VueDuCalendrier, j?: string) => ctx.setQuery({ vue: v === 'mois' ? null : v, ...(j ? { jour: j } : {}) }),
    filtrer: (g: GenreDEvenement | null) => ctx.setQuery({ genre: g }),
    pour: (m: string | null) => ctx.setQuery({ membre: m }),
    choisir: (j: string) => ctx.setQuery({ jour: j }),
    avancer: (sens: number) => ctx.setQuery({ jour: avancer(vue(), jour(), sens) }),
    revenir: () => ctx.setQuery({ jour: null }),
  };
}
