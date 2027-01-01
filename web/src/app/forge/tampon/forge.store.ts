import { Injectable, computed, inject, signal } from '@angular/core';
import { SuiteLinks, type Rjs2iamActionResult, type SuiteToastNotice } from '../../suite-cadre';
import { ForgeAcces } from './forge.acces';
import { FORGE_SEQ } from './forge.seq-2iam';
import type {
  ConformiteGlobale,
  ForgeApplicationItem,
  ForgeChubApplyResponse,
  ForgeChubConfigPayload,
  ForgeChubDryRunResponse,
  ForgeChubParametresResponse,
  ForgeDryRunResult,
  ForgeIdsListResponse,
  ForgeSpecPayload,
  ForgeVueGlobale,
  Log2iamEntry,
  Manuel2iamResponse,
} from './forge.types';

const parseSeq = (v: string | null | undefined): number | null => {
  if (!v || !/^[1-9][0-9]*$/.test(v.trim())) return null;
  return Number.parseInt(v.trim(), 10);
};

/**
 * Zone Tampon centrale de « Forge Forecast » (Frontière #1 · Anneau 1 pur).
 *   - Porte 100 % des états réactifs et des appels CHUB (`ForgeAcces`) ;
 *   - Maintient un registre en mémoire des derniers statuts de sortie indexé à la fois par `seqCode`
 *     (`'46'`) et par `triggerUiId` canonique afin d'assurer la rétrocompatibilité totale ;
 *   - Permet de basculer directement vers le journal Back-Office en utilisant `backendActionId` ou `runId`.
 */
@Injectable()
export class ForgeStore {
  private readonly acces = inject(ForgeAcces);
  private readonly liens = inject(SuiteLinks);

  readonly vue = signal<ForgeVueGlobale | null>(null);
  readonly manuel = signal<Manuel2iamResponse | null>(null);
  readonly idsBase = signal<ForgeIdsListResponse | null>(null);
  readonly logs = signal<readonly Log2iamEntry[]>([]);
  readonly dernierDryRun = signal<ForgeDryRunResult | null>(null);
  readonly derniereConformite = signal<ConformiteGlobale | null>(null);
  readonly chubParams = signal<ForgeChubParametresResponse | null>(null);
  readonly dernierDryRunChub = signal<ForgeChubDryRunResponse | null>(null);
  readonly dernierApplyChub = signal<ForgeChubApplyResponse | null>(null);
  readonly chargement = signal(false);
  readonly toast = signal<SuiteToastNotice | null>(null);

  /** Statuts de sortie remontés par le Back-Office, indexés par `seqCode` (`'46'`) et `triggerUiId`. */
  readonly statutsParElementUi = signal<Readonly<Record<string, Rjs2iamActionResult>>>({});
  /** Dernier résultat 2IAM global (navigation Classe A ou action Back-Office Classe B). */
  readonly dernierResultat2iam = signal<Rjs2iamActionResult | null>(null);

  readonly applications = computed(() => this.vue()?.applications ?? []);
  readonly transverses = computed(() => this.vue()?.transverses ?? []);
  readonly conformite = computed(() => this.derniereConformite() ?? this.vue()?.conformite ?? null);

  statutDe(triggerRef: string): Rjs2iamActionResult | null {
    return this.statutsParElementUi()[triggerRef] ?? null;
  }

  /**
   * Enregistre une navigation pure (Classe A) puis ouvre l'outil, ou l'application à modifier quand son code suit. Rend la
   * séquence et la cible d'arrivée.
   */
  naviguer2iam(triggerUiId: string, targetUiId: string, outil: string, ...codes: readonly string[]): Rjs2iamActionResult {
    const resultat: Rjs2iamActionResult = {
      protocol: '2IAM-FORECAST-1.0',
      kind: 'ui_navigation',
      triggerUiId,
      triggerSeq: parseSeq(triggerUiId),
      targetUiId,
      targetSeq: parseSeq(targetUiId),
      status: 'ok',
    };
    this.enregistrerStatut2iam(triggerUiId, resultat);
    void this.liens.openItem(outil, ...codes);
    return resultat;
  }

  private enregistrerStatut2iam(triggerRef: string | null | undefined, resultat: Rjs2iamActionResult | null | undefined): void {
    if (!resultat) return;
    this.dernierResultat2iam.set(resultat);
    const cles = new Set<string>();
    if (triggerRef) cles.add(triggerRef);
    if (resultat.triggerSeq != null) cles.add(String(resultat.triggerSeq));
    if (resultat.triggerUiId) cles.add(resultat.triggerUiId);
    if (cles.size === 0) return;
    this.statutsParElementUi.update((cur) => {
      const next = { ...cur };
      for (const k of cles) next[k] = resultat;
      return next;
    });
  }

  async chargerVue(options: { forcer?: boolean; triggerUiId?: string } = {}): Promise<void> {
    this.chargement.set(true);
    try {
      const data = await this.acces.vueGlobale(options);
      this.vue.set(data);
      this.derniereConformite.set(null);
      if (data._2iamResult) {
        this.enregistrerStatut2iam(options.triggerUiId ?? data._2iamResult.triggerUiId, data._2iamResult);
      }
    } catch (err) {
      this.signalerErreur(options.triggerUiId ?? null, FORGE_SEQ.BACK_VUE_GLOBALE, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async chargerManuel(appCode = 'forge'): Promise<void> {
    try {
      const res = await this.acces.lireManuel2iam(appCode);
      this.manuel.set(res);
      const ids = await this.acces.listerIds2iam();
      this.idsBase.set(ids);
    } catch (err) {
      this.toast.set({ text: this.messageErreur(err) });
    }
  }

  async synchroniserIdsJson(): Promise<void> {
    const triggerUiId = FORGE_SEQ.ACT_SYNCHRO_IDS_JSON;
    this.chargement.set(true);
    try {
      const res = await this.acces.synchroniserIdsJson(triggerUiId);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? '' });
      await this.chargerManuel('forge');
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_SYNCHRO_IDS_JSON, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async appliquerMajCodeIds(): Promise<void> {
    const triggerUiId = FORGE_SEQ.ACT_MAJ_CODE_IDS;
    this.chargement.set(true);
    try {
      const res = await this.acces.appliquerMajCodeIds(triggerUiId);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? '' });
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_APPLIQUER_MAJ_CODE_IDS, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async verifierCoherenceIds(): Promise<void> {
    const triggerUiId = FORGE_SEQ.ACT_VERIFIER_COHERENCE_IDS;
    this.chargement.set(true);
    try {
      const res = await this.acces.verifierCoherenceIds(triggerUiId);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? res.resume });
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_AUDITER_COHERENCE_IDS, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async chargerLogs(filtres: {
    backendActionId?: string;
    triggerUiId?: string;
    runId?: string;
    limite?: number;
  } = {}): Promise<void> {
    this.chargement.set(true);
    try {
      const res = await this.acces.lireLogs2iam(filtres);
      this.logs.set(res.items);
    } catch (err) {
      this.toast.set({ text: this.messageErreur(err) });
    } finally {
      this.chargement.set(false);
    }
  }

  async chargerParametresChub(filtres: {
    categorie?: string;
    origine?: string;
    amont?: string;
    aval?: string;
    q?: string;
  } = {}): Promise<void> {
    this.chargement.set(true);
    try {
      const res = await this.acces.lireParametresChub(filtres);
      this.chubParams.set(res);
    } catch (err) {
      this.signalerErreur(null, FORGE_SEQ.BACK_LIRE_PARAMS_CHUB, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async simulerParametresChub(payload: ForgeChubConfigPayload): Promise<ForgeChubDryRunResponse | null> {
    const triggerUiId = FORGE_SEQ.ACT_CHUB_SIMULER;
    this.chargement.set(true);
    try {
      const res = await this.acces.simulerParametresChub({
        ...payload,
        _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_CHUB, actorType: 'humain' },
      });
      this.dernierDryRunChub.set(res);
      this.dernierApplyChub.set(null);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? '' });
      return res;
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_SIMULER_PARAMS_CHUB, err);
      return null;
    } finally {
      this.chargement.set(false);
    }
  }

  async appliquerParametresChub(payload: ForgeChubConfigPayload): Promise<ForgeChubApplyResponse | null> {
    const triggerUiId = FORGE_SEQ.ACT_CHUB_APPLIQUER;
    this.chargement.set(true);
    try {
      const res = await this.acces.appliquerParametresChub({
        ...payload,
        _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_CHUB, actorType: 'humain' },
      });
      this.dernierApplyChub.set(res);
      this.dernierDryRunChub.set(null);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? '' });
      await this.chargerParametresChub();
      return res;
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_APPLIQUER_PARAMS_CHUB, err);
      return null;
    } finally {
      this.chargement.set(false);
    }
  }

  async verifierConformite(code?: string | null): Promise<void> {
    const triggerUiId = FORGE_SEQ.ACT_VERIFIER_CONFORMITE;
    this.chargement.set(true);
    try {
      const res = await this.acces.verifierConformite(code, triggerUiId);
      this.derniereConformite.set(res);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({
        text: res._2iamResult?.summary ?? '',
      });
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_VERIFIER_CONFORMITE, err);
    } finally {
      this.chargement.set(false);
    }
  }

  async simulerApplication(payload: ForgeSpecPayload): Promise<ForgeDryRunResult | null> {
    const triggerUiId = FORGE_SEQ.ACT_SIMULER_APP;
    this.chargement.set(true);
    try {
      const res = await this.acces.simulerApplication({
        ...payload,
        _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_FORMULAIRE, actorType: 'humain' },
      });
      this.dernierDryRun.set(res);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({
        text: res._2iamResult?.summary ?? '',
      });
      return res;
    } catch (err) {
      this.signalerErreur(triggerUiId, FORGE_SEQ.BACK_SIMULER_APP, err);
      return null;
    } finally {
      this.chargement.set(false);
    }
  }

  async sauvegarderApplication(mode: 'creer' | 'modifier', payload: ForgeSpecPayload): Promise<boolean> {
    const triggerUiId = mode === 'creer' ? FORGE_SEQ.ACT_CREER_APP : FORGE_SEQ.ACT_MODIFIER_APP;
    const backendId = mode === 'creer'
      ? FORGE_SEQ.BACK_CREER_APP
      : FORGE_SEQ.BACK_MODIFIER_APP;
    this.chargement.set(true);
    try {
      const enriched: ForgeSpecPayload = {
        ...payload,
        mode,
        _2iam: { triggerUiId, targetUiId: FORGE_SEQ.ECRAN_CATALOGUE, actorType: 'humain' },
      };
      const res = mode === 'creer'
        ? await this.acces.creerApplication(enriched)
        : await this.acces.modifierApplication(payload.code, enriched);
      this.enregistrerStatut2iam(triggerUiId, res._2iamResult);
      this.toast.set({ text: res._2iamResult?.summary ?? '' });
      await this.chargerVue({ forcer: true });
      return true;
    } catch (err) {
      this.signalerErreur(triggerUiId, backendId, err);
      return false;
    } finally {
      this.chargement.set(false);
    }
  }

  trouverApplication(code: string | null): ForgeApplicationItem | null {
    if (!code) return null;
    return this.applications().find((a) => a.code === code) ?? null;
  }

  ouvrirLogAction(backendActionId?: string | null, runId?: string | null): void {
    const queryParams: Record<string, string> = {};
    if (backendActionId) queryParams['backendActionId'] = backendActionId;
    if (runId) queryParams['runId'] = runId;
    void this.liens.open('forge-logs', queryParams);
  }

  effacerToast(): void {
    this.toast.set(null);
  }

  private signalerErreur(triggerUiId: string | null, backendActionId: string, err: unknown): void {
    const msg = this.messageErreur(err);
    const details = (err as { details?: { _2iamResult?: Rjs2iamActionResult } })?.details;
    const res: Rjs2iamActionResult = details?._2iamResult ?? {
      protocol: '2IAM-FORECAST-1.0',
      kind: 'back_action',
      triggerUiId,
      triggerSeq: parseSeq(triggerUiId),
      targetUiId: null,
      backendActionId,
      backendSeq: parseSeq(backendActionId),
      status: 'error',
      resultCode: 'ERROR',
      summary: msg,
    };
    this.enregistrerStatut2iam(triggerUiId, res);
    this.toast.set({ text: msg });
  }

  private messageErreur(err: unknown): string {
    if (err instanceof Error && err.message) return err.message;
    return String(err ?? 'Erreur inattendue');
  }
}
