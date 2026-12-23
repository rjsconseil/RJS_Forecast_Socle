import { inject } from '@angular/core';
import { BpmPageContext } from '../../platform/page-context';
import type { Jalon, LectureProjet, Sujet } from './famille-modeles';
import { relaisLecture } from './famille-relais';

export function relaisProjets() {
  return relaisLecture('CHUB.FAMILLE.PROJETS.LISTER', () => ({}), (brut) => ({
    enCours: brut.projets.filter((p) => !['termine', 'abandonne'].includes(p.statut)), finis: brut.projets.filter((p) => ['termine', 'abandonne'].includes(p.statut)),
  }));
}

export interface JourDuProgramme { jour: string | null; etapes: Jalon[] }
/** Le programme jour par jour ; ce qui n'a pas encore de date vient à la fin. */
function programme(jalons: readonly Jalon[]): JourDuProgramme[] {
  const jours = [...new Set(jalons.map((j) => j.jour))].sort((a, b) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)));
  return jours.map((jour) => ({ jour, etapes: jalons.filter((j) => j.jour === jour).sort((a, b) => (a.heure ?? '').localeCompare(b.heure ?? '')) }));
}
const rangement = (sujets: readonly Sujet[]) => ({ ouverts: sujets.filter((s) => s.statut === 'ouvert'), clos: sujets.filter((s) => s.statut !== 'ouvert') });
export type ProjetVue = ReturnType<typeof projeterProjet>;
const projeterProjet = (brut: LectureProjet) => ({
  ...brut, programme: programme(brut.jalons), votes: rangement(brut.sujets), actif: !['termine', 'abandonne'].includes(brut.projet.statut),
  demandes: brut.depassements.filter((d) => d.statut === 'demande'), decidees: brut.depassements.filter((d) => d.statut !== 'demande'),
});

export function relaisProjet() {
  const ctx = inject(BpmPageContext);
  return relaisLecture('CHUB.FAMILLE.PROJETS.LIRE', () => { const id = ctx.params().get('id'); return id ? { id } : null; }, projeterProjet);
}
