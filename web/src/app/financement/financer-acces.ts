import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';

/** Un organe du moteur de Financement, tel que le moteur se décrit (f_moteur, F_EXT_L_describe). */
export interface OrganeDuMoteur {
  code: string;
  id: string;
  part: 'general' | 'forecast';
  label: string;
  purpose: string;
  pistons?: {
    stages: string[];
    sockets: { name: string; plugged: boolean }[];
    guards: { name: string; label: string }[];
    hooks: { name: string; label: string }[];
    levers: { name: string; method?: string; path?: string; label: string }[];
  };
}

export interface DescriptionDuMoteur {
  version: string;
  parts: { id: 'general' | 'forecast'; label: string; purpose: string }[];
  organs: OrganeDuMoteur[];
}

export interface RegleApplication {
  appId: string;
  libelle: string;
  valeur: unknown;
  surcharge: boolean;
}

export interface RegleFinancement {
  key: string;
  label: string;
  description: string;
  type: string;
  valeurDefaut: unknown;
  choiceLabels: Record<string, string> | null;
  parApplication: RegleApplication[];
}

export interface ReglesFinancement {
  cibles: { targetType: string; label?: string; module?: string }[];
  parametres: RegleFinancement[];
}

export interface SourceEnveloppe {
  id: string;
  source: string;
  allocatedCents: number;
  paidCents: number;
  remainingCents: number;
}

export interface EnveloppeVue {
  id: string;
  targetType: string;
  cible: string | null;
  status: string;
  statusLabel: string;
  fundingSource?: string;
  projectKind?: string;
  shared: boolean;
  amountCents: number | null;
  ceilingCents: number | null;
  engagedCents: number | null;
  paidCents: number | null;
  availableCents: number | null;
  state: string;
}

export interface DetailEnveloppe {
  envelope: { id: string; revision?: number; targetType: string; status: string; fundingSource: string; amountCents: number | null };
  target: { title?: string; label?: string } | null;
  figures: {
    statusLabel: string;
    ceilingCents: number | null;
    sharesCents: number | null;
    engagedCents: number | null;
    paidCents: number | null;
    availableCents: number | null;
    remainingCents: number | null;
  };
  sources?: SourceEnveloppe[];
  overruns: { id: string; status?: string; revision?: number; amountCents: number; statusLabel: string; reasonLabel: string }[];
  requests: { id: string; status?: string; revision?: number; requesterId: string; amountCents: number; statusLabel: string }[];
  returns: { id: string; revision?: number; label: string; amountCents: number; active: boolean; triggered: boolean }[];
}

export interface ResultatArbitrageDepassement {
  overrun: { id: string; status: string; statusLabel: string; revision: number; amountCents: number };
  request: { id: string; status: string; statusLabel: string } | null;
  notice: string | null;
}

export interface ResultatArbitrageDemande {
  request: { id: string; status: string; statusLabel: string; revision: number; amountCents: number };
  overrun: { id: string; status: string; statusLabel: string } | null;
}

export interface ResultatFacturationDepassements {
  billedIds: string[];
  envelopeIds: string[];
}

export interface ResultatDeclenchementRetour {
  returnItem: { id: string; triggered: boolean; revision: number };
  effects: unknown[];
}

export interface ResultatCycleEnveloppe {
  envelope: { id: string; status: string; revision: number };
}

export interface ApercuAbandonEnveloppe {
  envelopeId: string;
  status: string;
  statusLabel: string;
  target: { title?: string; label?: string } | null;
  abandonPreview: {
    allocationBeforeCents: number | null;
    allocationAfterCents: number | null;
    releasedCents: number | null;
    cancelledOverrunCount: number;
    cancelledRequestCount: number;
    refusedPendingOverrunCount: number;
    cancelledReturnCount: number;
  };
}

/** Le seul passage entre l'application Financement et le serveur : tout part au bus CHUB, sous une demande `CHUB.FINANCER.*`. */
@Injectable({ providedIn: 'root' })
export class FinancerAcces {
  private readonly chub = inject(ChubClient);

  moteur(): Promise<DescriptionDuMoteur> {
    return this.chub.lireDonnees<DescriptionDuMoteur>('CHUB.FINANCER.MOTEUR.LIRE');
  }

  regles(): Promise<ReglesFinancement> {
    return this.chub.lireDonnees<ReglesFinancement>('CHUB.FINANCER.REGLES.LIRE');
  }

  enveloppes(): Promise<{ enveloppes: EnveloppeVue[] }> {
    return this.chub.lireDonnees<{ enveloppes: EnveloppeVue[] }>('CHUB.FINANCER.ENVELOPPES.LISTER');
  }

  enveloppe(id: string): Promise<DetailEnveloppe> {
    return this.chub.lireDonnees<DetailEnveloppe>('CHUB.FINANCER.ENVELOPPES.LIRE', { id });
  }

  apercuAbandon(id: string): Promise<ApercuAbandonEnveloppe> {
    return this.chub.apercevoirDonnees<ApercuAbandonEnveloppe>('CHUB.FINANCER.ENVELOPPES.APERCU_ABANDON', { id });
  }

  arbitrerDepassement(
    id: string,
    decision: 'approve' | 'refuse' | 'cancel',
    expectedRevision?: number,
  ): Promise<ResultatArbitrageDepassement> {
    return this.chub.executerDonnees<ResultatArbitrageDepassement>(
      'CHUB.FINANCER.DEPASSEMENTS.ARBITRER',
      { id, decision, ...(expectedRevision ? { expectedRevision } : {}) },
    );
  }

  facturerDepassements(envelopeId?: string): Promise<ResultatFacturationDepassements> {
    return this.chub.executerDonnees<ResultatFacturationDepassements>(
      'CHUB.FINANCER.DEPASSEMENTS.FACTURER',
      envelopeId ? { envelopeId } : {},
    );
  }

  arbitrerDemande(
    id: string,
    decision: 'approve' | 'refuse' | 'cancel',
    expectedRevision?: number,
    expectedEnvelopeRevision?: number,
  ): Promise<ResultatArbitrageDemande> {
    return this.chub.executerDonnees<ResultatArbitrageDemande>('CHUB.FINANCER.DEMANDES.ARBITRER', {
      id,
      decision,
      ...(expectedRevision ? { expectedRevision } : {}),
      ...(expectedEnvelopeRevision ? { expectedEnvelopeRevision } : {}),
    });
  }

  declencherRetour(id: string, expectedRevision?: number): Promise<ResultatDeclenchementRetour> {
    return this.chub.executerDonnees<ResultatDeclenchementRetour>('CHUB.FINANCER.RETOURS.DECLENCHER', {
      id,
      ...(expectedRevision ? { expectedRevision } : {}),
    });
  }

  libererEnveloppe(id: string, expectedRevision?: number): Promise<ResultatCycleEnveloppe> {
    return this.chub.executerDonnees<ResultatCycleEnveloppe>('CHUB.FINANCER.ENVELOPPES.LIBERER', {
      id,
      ...(expectedRevision ? { expectedRevision } : {}),
    });
  }

  reprendreEnveloppe(id: string, expectedRevision?: number): Promise<ResultatCycleEnveloppe> {
    return this.chub.executerDonnees<ResultatCycleEnveloppe>('CHUB.FINANCER.ENVELOPPES.REPRENDRE', {
      id,
      ...(expectedRevision ? { expectedRevision } : {}),
    });
  }

  cloturerEnveloppe(id: string, expectedRevision?: number): Promise<ResultatCycleEnveloppe> {
    return this.chub.executerDonnees<ResultatCycleEnveloppe>('CHUB.FINANCER.ENVELOPPES.CLOTURER', {
      id,
      ...(expectedRevision ? { expectedRevision } : {}),
    });
  }
}
