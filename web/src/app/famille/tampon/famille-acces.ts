import { Injectable, inject } from '@angular/core';
import { ChubClient, type ChubContexte, type ChubDemande } from '../../chub/chub-client.service';
import { CHUB_CONTRATS } from '../../chub/chub-contrats.gen';
import type { ContexteTechniqueEntrant } from '../../platform/tampon';
import type { LecturesFamille } from './famille-modeles';

export type Entree = Record<string, unknown>;
export type DemandeFamille = Extract<ChubDemande, `CHUB.FAMILLE.${string}`>;

/** Le seul passage entre Budget Famille et le serveur : tout part au bus CHUB, sous une demande `CHUB.FAMILLE.*`. */
@Injectable({ providedIn: 'root' })
export class FamilleAcces {
  private readonly chub = inject(ChubClient);

  lire<D extends keyof LecturesFamille>(demande: D, entree?: Entree): Promise<LecturesFamille[D]> {
    return this.chub.lireDonnees<LecturesFamille[D]>(demande, entree);
  }

  /** L'effet d'un geste avant de le valider : le serveur applique ses règles et n'écrit rien. */
  apercevoir<T>(demande: DemandeFamille, entree: Entree): Promise<T> {
    return this.chub.apercevoirDonnees<T>(demande, entree);
  }

  /** Une commande. La clé d'envoi n'accompagne que les demandes qui la lisent (créations, votes, arbitrages). */
  executer<T>(demande: DemandeFamille, entree: Entree, technique: ContexteTechniqueEntrant, contexte: ChubContexte = {}): Promise<T> {
    const { requestKey, expectedRevision } = technique;
    return this.chub.executerDonnees<T>(demande, entree, {
      ...contexte,
      ...(CHUB_CONTRATS[demande].idempotence ? { requestKey } : {}),
      ...(expectedRevision === undefined ? {} : { expectedRevision }),
    }, { autoKey: false });
  }

  async telecharger(demande: DemandeFamille, entree: Entree): Promise<void> {
    this.chub.declencherTelechargement(await this.chub.telecharger(demande, entree));
  }
}
