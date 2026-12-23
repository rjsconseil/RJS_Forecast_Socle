import { computed, inject } from '@angular/core';
import { BpmPageContext } from '../../platform/page-context';
import { lienVers, type LienFamille } from '../famille-parcours';
import { avancer, jourLocal, joursDe, periodeDe, titreDe, type VueDuCalendrier } from './famille-jours';
import type { Evenement } from './famille-modeles';
import { avecLien, relaisLecture, renseignes } from './famille-relais';

export function relaisCockpit() {
  return relaisLecture('CHUB.FAMILLE.COCKPIT.LIRE', () => ({}), (brut) => ({
    ...brut, alertes: avecLien(brut.alertes), attentes: brut.attentes.map((a) => ({ ...a, ...lienVers('sujet', a.sujetId, a.projetId) })),
  }));
}

export function relaisMembres() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.MEMBRES.LIRE', () => renseignes({ cycle: cycle() }), (brut) => ({
    ...brut, contributeurs: brut.membres.filter((m) => m.contribue && m.statut === 'actif'),
    partis: brut.membres.filter((m) => m.statut === 'retire'), presents: brut.membres.filter((m) => m.statut !== 'retire'),
  }));
}

export type EvenementVue = Evenement & LienFamille;
export interface JourDuCalendrier { jour: string; horsMois: boolean; aujourdhui: boolean; evenements: EvenementVue[] }
export interface MoisDuCalendrier { mois: string; evenements: EvenementVue[] }

/** Un événement mène à l'objet qu'il annonce. */
const cibleDe = (e: Evenement): LienFamille => {
  const type = { fin_cycle: 'cycle', tache: 'jalon', jalon: 'jalon', activite: 'jalon', vote: 'sujet', objectif: 'objectif' }[e.type] ?? 'mouvement';
  return lienVers(type, e.cibleId, e.projetId);
};

/** Le calendrier : la vue et le jour vivent dans l'adresse, le serveur rend les événements de la période. */
export function relaisCalendrier() {
  const ctx = inject(BpmPageContext);
  const lue = ctx.q('vue'), jourLu = ctx.q('jour');
  const vue = computed<VueDuCalendrier>(() => (lue() === 'semaine' || lue() === 'annee' ? lue() as VueDuCalendrier : 'mois'));
  const jour = computed(() => jourLu() || jourLocal());
  const relais = relaisLecture('CHUB.FAMILLE.CALENDRIER.LIRE', () => ({ ...periodeDe(vue(), jour()) }), (brut) => {
    const evenements = brut.evenements.map((e): EvenementVue => ({ ...e, ...cibleDe(e) }));
    const mois = [...new Set(evenements.map((e) => e.date.slice(0, 7)))];
    return {
      evenements,
      jours: joursDe(brut).map((j): JourDuCalendrier => ({ jour: j, horsMois: !j.startsWith(jour().slice(0, 7)), aujourdhui: j === brut.aujourdhui, evenements: evenements.filter((e) => e.date === j) })),
      mois: mois.map((m): MoisDuCalendrier => ({ mois: m, evenements: evenements.filter((e) => e.date.startsWith(m)) })),
    };
  });
  return {
    vue, relais, titre: computed(() => titreDe(vue(), jour())),
    choisir: (v: VueDuCalendrier) => ctx.setQuery({ vue: v === 'mois' ? null : v }),
    avancer: (sens: number) => ctx.setQuery({ jour: avancer(vue(), jour(), sens) }),
    revenir: () => ctx.setQuery({ jour: null }),
  };
}
