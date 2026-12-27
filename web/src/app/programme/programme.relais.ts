import { Injectable, inject, signal } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';
import { traduireErreurTampon } from '../platform/tampon';

export interface CockpitApercu {
  initialise: boolean;
  syntheseProgramme?: {
    livrablesTotal: number;
    livrablesPretsPromotion: number;
    decisionsEnAttente: number;
  } | null;
  statsExploitation?: {
    ticketsOuverts: number;
    kbPublies: number;
    mcoTauxReussitePct: number;
    outilsOperationnels: number;
  };
}

/** Zone Tampon (Frontière #1) de Pilotage Programme : 100 % CHUB, zéro HttpClient/fetch. */
@Injectable()
export class ProgrammeRelais {
  private readonly chub = inject(ChubClient);
  readonly cockpit = signal<CockpitApercu | null>(null);
  readonly erreur = signal<string | null>(null);

  async charger(): Promise<void> {
    this.erreur.set(null);
    try {
      const data = await this.chub.lireDonnees<CockpitApercu>('CHUB.PRG.COCKPIT.LIRE');
      this.cockpit.set(data);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async initialiser(): Promise<void> {
    this.erreur.set(null);
    try {
      await this.chub.executerDonnees('CHUB.PRG.EXPLOITATION.INITIALISER', {});
      await this.charger();
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }
}
