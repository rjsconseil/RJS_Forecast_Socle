import { Injectable, effect, inject, signal, untracked } from '@angular/core';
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
}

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

  /** Nombre de mutations en attente de synchronisation pour le CHUB actif. */
  readonly enAttente = signal(0);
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

  private listerMemoire(chubId: string): MutationHorsLigne[] {
    return [...this.memoire.values()]
      .filter((item) => this.chubDe(item) === chubId)
      .sort((a, b) => a.enqueuedAt - b.enqueuedAt);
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
      this.enAttente.set(liste.length);
    }
    return liste.length;
  }

  async lister(chubId = this.chubContext.chubId()): Promise<MutationHorsLigne[]> {
    const db = await this.ouvrirBase();
    if (!db) {
      return this.listerMemoire(chubId);
    }
    return new Promise<MutationHorsLigne[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = ((req.result as MutationHorsLigne[]) ?? [])
            .filter((item) => this.chubDe(item) === chubId)
            .sort((a, b) => a.enqueuedAt - b.enqueuedAt);
          resolve(rows);
        };
        req.onerror = () => resolve(this.listerMemoire(chubId));
      } catch {
        resolve(this.listerMemoire(chubId));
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
    };
    const db = await this.ouvrirBase();
    if (!db) {
      this.memoire.set(entree.id, entree);
      this.enAttente.set(this.listerMemoire(this.chubContext.chubId()).length);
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
      this.enAttente.set(this.listerMemoire(this.chubContext.chubId()).length);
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
        this.enAttente.set(0);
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
      this.enAttente.set(0);
      return;
    }
    const chubId = this.chubContext.chubId();
    for (const [id, item] of this.memoire.entries()) {
      if (this.chubDe(item) === chubId) this.memoire.delete(id);
    }
    const db = await this.ouvrirBase();
    if (!db) {
      this.enAttente.set(0);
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
      const file = await this.lister(chubActif);
      for (const item of file) {
        if (this.chubContext.chubId() !== chubActif) break;
        try {
          await expediteur(item);
          await this.retirer(item.id);
          synchronisees += 1;
        } catch (err) {
          const apiErr = toApiError(err);
          if (!apiErr.isNetwork && apiErr.status >= 400 && apiErr.status < 500) {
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
