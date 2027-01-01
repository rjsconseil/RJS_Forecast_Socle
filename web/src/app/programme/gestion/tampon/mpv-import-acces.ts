import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../../chub/chub-client.service';
import { newRequestKey } from '../../../core/api-error';

export interface LigneImportBancaire {
  numero: number;
  date: string;
  direction: 'charge' | 'income';
  label: string;
  amount: number;
  amountCents: number;
  costCenterRef: string | null;
  categorieSource?: 'csv' | 'regle' | 'historique' | 'mot_cle' | 'defaut';
  fitId: string | null;
  fingerprint: string;
  estDoublon: boolean;
  doublonType?: 'exact' | 'fitId' | 'lot' | 'flou' | null;
  doublonOperationId: string | null;
  doublonProbable?: boolean;
  doublonProbableOperationId?: string | null;
  doublonEcartJours?: number | null;
  selectionnee: boolean;
}

export interface ApercuImportBancaire {
  format: 'csv' | 'ofx';
  budgetId: string;
  lignes: LigneImportBancaire[];
  totaux: {
    total: number;
    nouvelles: number;
    doublons: number;
    doublonsProbables?: number;
    autoCategorisees?: number;
    invalides: number;
    totalChargesCents: number;
    totalRevenusCents: number;
  };
  erreurs: { ligne: number; message: string }[];
  postes: { ref: string; label: string; direction: 'charge' | 'income' }[];
}

export interface ResultatImportBancaire {
  replayed: boolean;
  budgetId: string;
  createdCount: number;
  skippedDuplicatesCount: number;
  operationIds: string[];
}

/** Accès CHUB dédié à l'import bancaire CSV / OFX (Zone Tampon basse de Mon projet de vie). */
@Injectable({ providedIn: 'root' })
export class MpvImportAcces {
  private readonly chub = inject(ChubClient);

  apercevoir(entree: { contenu: string; format?: 'auto' | 'csv' | 'ofx'; budgetId?: string }): Promise<ApercuImportBancaire> {
    return this.chub.apercevoirDonnees<ApercuImportBancaire>('CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', entree);
  }

  executer(entree: {
    budgetId?: string;
    ignorerDoublons?: boolean;
    lignes: { date: string; direction: 'charge' | 'income'; label: string; amount: number; costCenterRef: string | null; fitId: string | null; malgreDoublon?: boolean }[];
  }): Promise<ResultatImportBancaire> {
    return this.chub.executerDonnees<ResultatImportBancaire>(
      'CHUB.MOUVEMENTS.IMPORT.EXECUTER',
      entree,
      { requestKey: newRequestKey() },
    );
  }
}
