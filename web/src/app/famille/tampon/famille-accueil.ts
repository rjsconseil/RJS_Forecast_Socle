import { Injectable, computed, inject } from '@angular/core';
import { cents } from '../../core/format';
import { texteDuSite } from '../../core/textes';
import { lienVers, type LienFamille } from '../famille-parcours';
import { FamilleFoyer } from './famille-foyer';
import { etapeQuiPresse, etapesVues } from './famille-etapes';
import { moisDuCycle } from './famille-jours';
import type { Attente } from './famille-modeles';
import { avecLien, relaisLecture } from './famille-relais';
import { texteDuCode } from './famille-textes';

/** Ce qui presse le plus dans le foyer, prêt à afficher. */
export interface PrioriteDuFoyer extends LienFamille { ton: 'danger' | 'attente'; titre: string; detail: string }

/** Une question qui attend à la fois un avis et un vote ne compte qu'une fois : le vote passe devant. */
export function parSujet(attentes: readonly Attente[]): (Attente & { vote: boolean })[] {
  const sujets = new Map<string, Attente & { vote: boolean }>();
  for (const a of attentes) {
    const deja = sujets.get(a.sujetId);
    sujets.set(a.sujetId, { ...(deja ?? a), vote: a.type === 'vote' || !!deja?.vote, relance: a.relance || !!deja?.relance });
  }
  return [...sujets.values()];
}

/** La synthèse du foyer, lue une fois par le cadre : l'accueil l'affiche en entier, les autres pages en tirent la priorité et les liens. */
@Injectable()
export class FamilleAccueil {
  private readonly foyer = inject(FamilleFoyer);
  readonly relais = relaisLecture('CHUB.FAMILLE.COCKPIT.LIRE', () => (this.foyer.foyer() ? {} : null), (brut) => {
    const etapes = etapesVues(brut.etapes);
    return { ...brut, etapes, presse: etapeQuiPresse(etapes), alertes: avecLien(brut.alertes), attentes: parSujet(brut.attentes).map((a) => ({ ...a, ...lienVers('sujet', a.sujetId, a.projetId) })) };
  });
  /** Ce qui presse le plus : un avis attendu de la personne, sinon le premier point d'attention du foyer ; `null` si tout est à jour. */
  readonly priorite = computed((): PrioriteDuFoyer | null => {
    const lu = this.relais.vue().donnees;
    const [attente] = lu?.attentes ?? [], [alerte] = lu?.alertes ?? [];
    if (attente) return { ton: 'attente', titre: attente.sujet, detail: `${texteDuSite(attente.vote ? 'libelle.famille.cockpit.vote-attendu' : 'libelle.famille.cockpit.avis-attendu')} · ${attente.projet}`, lien: attente.lien, requete: attente.requete };
    if (!alerte) return null;
    const montant = alerte.montantCents === null ? '' : ` · ${cents(alerte.montantCents)}`;
    return {
      ton: alerte.niveau === 'rouge' ? 'danger' : 'attente', titre: alerte.type === 'cloture' ? moisDuCycle(alerte.libelle) : alerte.libelle,
      detail: texteDuCode('alerte', alerte.type) + montant, lien: alerte.lien, requete: alerte.requete,
    };
  });
}
