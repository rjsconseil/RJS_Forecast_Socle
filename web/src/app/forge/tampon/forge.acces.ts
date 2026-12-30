import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import { FORGE_SEQ } from './forge.seq-2iam';
import type {
  ConformiteGlobale,
  ForgeApplicationItem,
  ForgeChubApplyResponse,
  ForgeChubConfigPayload,
  ForgeChubDryRunResponse,
  ForgeChubParametresResponse,
  ForgeCoherenceIdsResponse,
  ForgeDryRunResult,
  ForgeIdsListResponse,
  ForgeIdsSyncResponse,
  ForgeMajCodeIdsResponse,
  ForgeSpecPayload,
  ForgeVueGlobale,
  ForgeWriteResult,
  Log2iamEntry,
  Manuel2iamResponse,
  TransverseN2Item,
} from './forge.types';

/**
 * Passerelle CHUB unique de « Forge Forecast » (Frontière #1 · Anneau 1 pur).
 * 100 % des appels transitent par `ChubClient` sous des intentions `CHUB.DEV.*`,
 * avec des références de déclencheur exprimées exclusivement en séquences `1..94`.
 */
@Injectable({ providedIn: 'root' })
export class ForgeAcces {
  private readonly chub = inject(ChubClient);

  vueGlobale(params: { forcer?: boolean; triggerUiId?: string } = {}): Promise<ForgeVueGlobale> {
    const query: Record<string, string> = {};
    if (params.forcer) query['forcer'] = '1';
    if (params.triggerUiId) query['triggerUiId'] = params.triggerUiId;
    return this.chub.lireDonnees<ForgeVueGlobale>('CHUB.DEV.VUE.LIRE', query);
  }

  detailApplication(code: string): Promise<{ application: ForgeApplicationItem; manuel2iam: Manuel2iamResponse | null }> {
    return this.chub.lireDonnees('CHUB.DEV.APPS.DETAIL', { code });
  }

  listerTransverses(): Promise<{ sourceCache: string; total: number; items: readonly TransverseN2Item[] }> {
    return this.chub.lireDonnees('CHUB.DEV.TRANSVERSES.LISTER');
  }

  simulerApplication(payload: ForgeSpecPayload): Promise<ForgeDryRunResult> {
    return this.chub.executerDonnees<ForgeDryRunResult>('CHUB.DEV.APPS.SIMULER', { ...payload });
  }

  creerApplication(payload: ForgeSpecPayload): Promise<ForgeWriteResult> {
    return this.chub.executerDonnees<ForgeWriteResult>('CHUB.DEV.APPS.CREER', { ...payload });
  }

  modifierApplication(code: string, payload: ForgeSpecPayload): Promise<ForgeWriteResult> {
    return this.chub.executerDonnees<ForgeWriteResult>('CHUB.DEV.APPS.MODIFIER', { ...payload, code });
  }

  verifierConformite(code?: string | null, triggerUiId: string = FORGE_SEQ.ACT_VERIFIER_CONFORMITE): Promise<ConformiteGlobale> {
    return this.chub.executerDonnees<ConformiteGlobale>('CHUB.DEV.CONFORMITE.VERIFIER', {
      ...(code ? { code } : {}),
      _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_CATALOGUE, actorType: 'humain' },
    });
  }

  lireManuel2iam(appCode = 'forge'): Promise<Manuel2iamResponse> {
    return this.chub.lireDonnees<Manuel2iamResponse>('CHUB.DEV.MANUEL_2IAM.LIRE', { appCode });
  }

  listerIds2iam(): Promise<ForgeIdsListResponse> {
    return this.chub.lireDonnees<ForgeIdsListResponse>('CHUB.DEV.IDS.LISTER');
  }

  synchroniserIdsJson(triggerUiId: string = FORGE_SEQ.ACT_SYNCHRO_IDS_JSON): Promise<ForgeIdsSyncResponse> {
    return this.chub.executerDonnees<ForgeIdsSyncResponse>('CHUB.DEV.IDS.SYNCHRONISER_JSON', {
      _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
  }

  appliquerMajCodeIds(triggerUiId: string = FORGE_SEQ.ACT_MAJ_CODE_IDS): Promise<ForgeMajCodeIdsResponse> {
    return this.chub.executerDonnees<ForgeMajCodeIdsResponse>('CHUB.DEV.MAJ_IDS.APPLIQUER', {
      _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
  }

  verifierCoherenceIds(triggerUiId: string = FORGE_SEQ.ACT_VERIFIER_COHERENCE_IDS): Promise<ForgeCoherenceIdsResponse> {
    return this.chub.executerDonnees<ForgeCoherenceIdsResponse>('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', {
      _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
  }

  lireLogs2iam(filtres: {
    backendActionId?: string;
    triggerUiId?: string;
    runId?: string;
    appCode?: string;
    limite?: number;
  } = {}): Promise<{ source: string; total: number; items: readonly Log2iamEntry[] }> {
    const query: Record<string, string> = {};
    if (filtres.backendActionId) query['backendActionId'] = filtres.backendActionId;
    if (filtres.triggerUiId) query['triggerUiId'] = filtres.triggerUiId;
    if (filtres.runId) query['runId'] = filtres.runId;
    if (filtres.appCode) query['appCode'] = filtres.appCode;
    if (filtres.limite) query['limite'] = String(filtres.limite);
    return this.chub.lireDonnees('CHUB.DEV.LOGS_2IAM.LIRE', query);
  }

  lireParametresChub(filtres: {
    categorie?: string;
    origine?: string;
    amont?: string;
    aval?: string;
    q?: string;
  } = {}): Promise<ForgeChubParametresResponse> {
    const query: Record<string, string> = {};
    if (filtres.categorie) query['categorie'] = filtres.categorie;
    if (filtres.origine) query['origine'] = filtres.origine;
    if (filtres.amont) query['amont'] = filtres.amont;
    if (filtres.aval) query['aval'] = filtres.aval;
    if (filtres.q) query['q'] = filtres.q;
    return this.chub.lireDonnees<ForgeChubParametresResponse>('CHUB.DEV.CHUB.PARAMETRES.LIRE', query);
  }

  simulerParametresChub(payload: ForgeChubConfigPayload): Promise<ForgeChubDryRunResponse> {
    return this.chub.executerDonnees<ForgeChubDryRunResponse>('CHUB.DEV.CHUB.PARAMETRES.SIMULER', { ...payload });
  }

  appliquerParametresChub(payload: ForgeChubConfigPayload): Promise<ForgeChubApplyResponse> {
    return this.chub.executerDonnees<ForgeChubApplyResponse>('CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', { ...payload });
  }
}
