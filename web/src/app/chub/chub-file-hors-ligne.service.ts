import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { toApiError } from '../core/api-error';
import { ChubContextService, PRINCIPAL_CHUB_ID } from './chub-context.service';

const DB_NAME = 'rjs-forecast-chub-offline';
const DB_VERSION = 1;
const STORE_NAME = 'mutations';

/** Mutation CHUB idempotente mise en file hors-ligne (clé unique = `requestKey`). */
export interface MutationHorsLigne {
  id: string;
  /** CHUB propriétaire de la mutation (absent sur les anciens enregistrements → `'principal'`). */
  chubId?: string;
  demande: string;
  entree?: Record<string, unknown>;
  contexte: Record<string, unknown>;
  enqueuedAt: number;
  tentatives: number;
  /** Le profil qui a fait la saisie : elle ne repart que sous ce profil. */
  utilisateur?: string | null;
}

/** Refus qui passeront : session fermée, délai dépassé, trop tôt, trop de demandes. */
const STATUTS_PASSAGERS = new Set([401, 408, 425, 429]);

/**
 * File d'attente hors-ligne résiliente pour les mutations CHUB idempotentes (`requestKey`).
 * Stocke les écritures dans IndexedDB côté navigateur (repli mémoire automatique hors navigateur ou en mode privé),
 * cloisonne strictement chaque CHUB et rejoue dans l'ordre FIFO dès le retour réseau.
 */
@Injectable({ providedIn: 'root' })
export class ChubFileHorsLigneService {
  private readonly chubContext = inject(ChubContextService);
  private readonly memoire = new Map<string, MutationHorsLigne>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private readonly file = signal<readonly MutationHorsLigne[]>([]);
  private profil: () => string | null = () => null;
  /** Nombre de mutations du profil ouvert en attente de synchronisation, dans le CHUB actif. */
  readonly enAttente = computed(() => { const profil = this.profil(); return this.file().filter((m) => (m.utilisateur ?? null) === profil).length; });
  /** Vrai pendant la synchronisation FIFO vers le serveur CHUB. */
  readonly rejeuEnCours = signal(false);

  constructor() {
    void this.rafraichirCompteur();
    effect(() => {
      const chub = this.chubContext.chubId();
      untracked(() => {
        void this.rafraichirCompteur(chub);
      });
    });
  }

  private chubDe(item: MutationHorsLigne): string {
    return item.chubId || PRINCIPAL_CHUB_ID;
  }

  /** Les lignes de la base et celles qu'elle n'a pas pu garder, pour ce CHUB, de la plus ancienne à la plus récente. */
  private dansLOrdre(chubId: string, lignes: readonly MutationHorsLigne[] = []): MutationHorsLigne[] {
    return [...new Map([...lignes, ...this.memoire.values()].map((m) => [m.id, m])).values()]
      .filter((item) => this.chubDe(item) === chubId)
      .sort((a, b) => a.enqueuedAt - b.enqueuedAt);
  }

  /** Branché par le contexte du site : la file suit le profil ouvert. */
  suivreProfil(profil: () => string | null): void {
    this.profil = profil;
    this.file.update((file) => [...file]);
  }

  private ouvrirBase(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return (this.dbPromise ??= new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    }));
  }

  async rafraichirCompteur(chubCible = this.chubContext.chubId()): Promise<number> {
    const liste = await this.lister(chubCible);
    if (this.chubContext.chubId() === chubCible) {
      this.file.set(liste);
    }
    const profil = this.profil();
    return liste.filter((m) => (m.utilisateur ?? null) === profil).length;
  }

  async lister(chubId = this.chubContext.chubId()): Promise<MutationHorsLigne[]> {
    const db = await this.ouvrirBase();
    if (!db) {
      return this.dansLOrdre(chubId);
    }
    return new Promise<MutationHorsLigne[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          resolve(this.dansLOrdre(chubId, (req.result as MutationHorsLigne[]) ?? []));
        };
        req.onerror = () => resolve(this.dansLOrdre(chubId));
      } catch {
        resolve(this.dansLOrdre(chubId));
      }
    });
  }

  /** Enfile une mutation idempotente (identifiée par `contexte.requestKey`) dans le CHUB actif. */
  async enfiler(item: {
    demande: string;
    entree?: Record<string, unknown>;
    contexte?: Record<string, unknown>;
  }): Promise<MutationHorsLigne | null> {
    const requestKey = typeof item.contexte?.['requestKey'] === 'string' ? item.contexte['requestKey'].trim() : '';
    if (!requestKey) return null;
    const chubId = this.chubContext.chubId();
    const entree: MutationHorsLigne = {
      id: requestKey,
      chubId,
      demande: item.demande,
      ...(item.entree ? { entree: item.entree } : {}),
      contexte: { ...(item.contexte ?? {}), requestKey },
      enqueuedAt: Date.now(),
      tentatives: 0,
      utilisateur: this.profil(),
    };
    const db = await this.ouvrirBase();
    if (!db) {
      this.memoire.set(entree.id, entree);
      await this.rafraichirCompteur();
      return entree;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(entree);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          this.memoire.set(entree.id, entree);
          resolve();
        };
      } catch {
        this.memoire.set(entree.id, entree);
        resolve();
      }
    });
    await this.rafraichirCompteur();
    return entree;
  }

  async retirer(id: string): Promise<void> {
    this.memoire.delete(id);
    const db = await this.ouvrirBase();
    if (!db) {
      await this.rafraichirCompteur();
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    await this.rafraichirCompteur();
  }

  async vider(tous = false): Promise<void> {
    if (tous) {
      this.memoire.clear();
      const db = await this.ouvrirBase();
      if (!db) {
        this.file.set([]);
        return;
      }
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      this.file.set([]);
      return;
    }
    const chubId = this.chubContext.chubId();
    for (const [id, item] of this.memoire.entries()) {
      if (this.chubDe(item) === chubId) this.memoire.delete(id);
    }
    const db = await this.ouvrirBase();
    if (!db) {
      this.file.set([]);
      return;
    }
    const items = await this.lister(chubId);
    if (items.length) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          for (const item of items) store.delete(item.id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    await this.rafraichirCompteur(chubId);
  }

  /**
   * Rejoue les mutations en attente du CHUB actif dans l'ordre FIFO.
   * - Succès : retire la mutation de la file.
   * - Erreur permanente 4xx (validation, conflit) : retire la mutation (inutile de rejouer).
   * - Erreur réseau / 5xx : interrompt le rejeu en conservant le reste de la file.
   */
  async rejouer(
    expediteur: (item: MutationHorsLigne) => Promise<unknown>,
  ): Promise<{ synchronisees: number; ecartees: number; restantes: number }> {
    if (this.rejeuEnCours()) {
      return { synchronisees: 0, ecartees: 0, restantes: this.enAttente() };
    }
    const chubActif = this.chubContext.chubId();
    this.rejeuEnCours.set(true);
    let synchronisees = 0;
    let ecartees = 0;
    try {
      const profil = this.profil();
      const file = (await this.lister(chubActif)).filter((m) => (m.utilisateur ?? null) === profil);
      for (const item of file) {
        // Le CHUB ou le profil a changé pendant l'envoi : la suite attendra son retour.
        if (this.chubContext.chubId() !== chubActif || this.profil() !== profil) break;
        try {
          await expediteur(item);
          await this.retirer(item.id);
          synchronisees += 1;
        } catch (err) {
          const apiErr = toApiError(err);
          if (!apiErr.isNetwork && apiErr.status >= 400 && apiErr.status < 500 && !STATUTS_PASSAGERS.has(apiErr.status)) {
            await this.retirer(item.id);
            ecartees += 1;
          } else {
            break;
          }
        }
      }
      const restantes = await this.rafraichirCompteur(chubActif);
      return { synchronisees, ecartees, restantes };
    } finally {
      this.rejeuEnCours.set(false);
    }
  }
}
