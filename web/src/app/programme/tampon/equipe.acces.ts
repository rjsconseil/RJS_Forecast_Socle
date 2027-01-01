import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';

export type RoleEquipe = 'parent_pilote' | 'co_pilote' | 'membre_contributeur' | 'observateur';
export type PresenceEquipe = 'actif' | 'invite' | 'retire';

export interface MembreEquipe {
  readonly id: string;
  readonly revision: number;
  readonly nom: string;
  readonly role: RoleEquipe;
  readonly statut: PresenceEquipe;
  readonly moi: boolean;
  /** Le code à transmettre ; donné aux seuls pilotes, tant que l'invitation attend. */
  readonly codeInvitation: string | null;
}

export interface Equipe {
  readonly nom: string;
  /** Vrai pour un pilote : il invite, retire et change les rôles. */
  readonly pilote: boolean;
  readonly membres: readonly MembreEquipe[];
}

interface LectureEspace { readonly foyer: { readonly nom: string } | null; readonly droits: { readonly configurer: boolean } | null }

/**
 * L'équipe de la Jambe 2. Ses membres, leurs invitations et leurs rôles sont ceux de l'espace partagé que Budget Famille a
 * éprouvé : les mêmes demandes, servies ici par la Jambe 2 sur ses propres données.
 */
const JAMBE = { jambe: 'jambe2' } as const;

@Injectable({ providedIn: 'root' })
export class EquipeAcces {
  private readonly chub = inject(ChubClient);

  /** L'équipe ouverte ; null pour un compte qui travaille seul. */
  async lire(): Promise<Equipe | null> {
    const espace = await this.chub.lireDonnees<LectureEspace>('CHUB.FAMILLE.FOYER.LIRE', undefined, undefined, JAMBE);
    if (!espace.foyer) return null;
    const { membres } = await this.chub.lireDonnees<{ membres: MembreEquipe[] }>('CHUB.FAMILLE.MEMBRES.LIRE', undefined, undefined, JAMBE);
    return { nom: espace.foyer.nom, pilote: Boolean(espace.droits?.configurer), membres };
  }

  ouvrir(nom: string, monNom: string): Promise<unknown> {
    return this.chub.executerDonnees('CHUB.FAMILLE.FOYER.CREER', { nom, pilote: { nom: monNom } }, undefined, JAMBE);
  }

  rejoindre(code: string): Promise<unknown> {
    return this.chub.executerDonnees('CHUB.FAMILLE.MEMBRES.REJOINDRE', { code }, undefined, JAMBE);
  }

  inviter(nom: string, role: RoleEquipe): Promise<unknown> {
    return this.chub.executerDonnees('CHUB.FAMILLE.MEMBRES.INVITER', { nom, role }, undefined, JAMBE);
  }

  modifier(m: MembreEquipe, changement: { nom?: string; role?: RoleEquipe; statut?: 'retire' | 'invite' }): Promise<unknown> {
    return this.chub.executerDonnees('CHUB.FAMILLE.MEMBRES.MODIFIER', { id: m.id, ...changement }, { expectedRevision: m.revision }, JAMBE);
  }
}
