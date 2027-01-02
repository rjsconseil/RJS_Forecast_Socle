import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type { EffectiveParameter, MesDroitsReglages } from '../../core/models';

/** Les réglages de Programme vivent dans la base de la Jambe 2 : chaque demande la nomme, sans quoi la façade sert la Jambe 1. */
const JAMBE = { jambe: 'jambe2' } as const;

@Injectable({ providedIn: 'root' })
export class ReglagesAcces {
  private readonly chub = inject(ChubClient);

  lister(): Promise<EffectiveParameter[]> {
    return this.chub.lireDonnees<EffectiveParameter[]>('CHUB.ADMIN.PARAMETRES.LISTER', undefined, undefined, JAMBE);
  }

  droits(): Promise<MesDroitsReglages> {
    return this.chub.lireDonnees<MesDroitsReglages>('CHUB.REGLAGES.MES_DROITS.LIRE', undefined, undefined, JAMBE);
  }

  regler(key: string, value: unknown, expectedRevision: number, note?: string): Promise<{ parameter: EffectiveParameter }> {
    return this.chub.executerDonnees('CHUB.ADMIN.PARAMETRE.MODIFIER', { key, value, ...(note ? { note } : {}) }, { expectedRevision }, { ...JAMBE, autoKey: false });
  }

  retablir(key: string, expectedRevision: number): Promise<{ parameter: EffectiveParameter }> {
    return this.chub.executerDonnees('CHUB.ADMIN.PARAMETRE.REINITIALISER', { key }, { expectedRevision }, { ...JAMBE, autoKey: false });
  }
}
