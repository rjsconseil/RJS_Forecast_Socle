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

export interface EnveloppeVue {
  id: string;
  targetType: string;
  cible: string | null;
  status: string;
  statusLabel: string;
  shared: boolean;
  amountCents: number | null;
  ceilingCents: number | null;
  engagedCents: number | null;
  paidCents: number | null;
  availableCents: number | null;
  state: string;
}

export interface DetailEnveloppe {
  envelope: { id: string; targetType: string; status: string; fundingSource: string; amountCents: number | null };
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
  overruns: { id: string; amountCents: number; statusLabel: string; reasonLabel: string }[];
  requests: { id: string; requesterId: string; amountCents: number; statusLabel: string }[];
  returns: { id: string; label: string; amountCents: number; active: boolean; triggered: boolean }[];
}

/** Le seul passage entre l'application Financement et le serveur : tout part au bus CHUB, sous une demande `CHUB.FINANCER.*`. */
@Injectable({ providedIn: 'root' })
export class FinancerAcces {
  private readonly chub = inject(ChubClient);

  moteur(): Promise<DescriptionDuMoteur> {
    return this.chub.lireDonnees<DescriptionDuMoteur>('CHUB.FINANCER.MOTEUR.LIRE');
  }

  enveloppes(): Promise<{ enveloppes: EnveloppeVue[] }> {
    return this.chub.lireDonnees<{ enveloppes: EnveloppeVue[] }>('CHUB.FINANCER.ENVELOPPES.LISTER');
  }

  enveloppe(id: string): Promise<DetailEnveloppe> {
    return this.chub.lireDonnees<DetailEnveloppe>('CHUB.FINANCER.ENVELOPPES.LIRE', { id });
  }
}
