import { Injectable, signal } from '@angular/core';
import { toApiError } from '../core/api-error';

const DB_NAME = 'rjs-forecast-chub-offline';
const DB_VERSION = 1;
const STORE_NAME = 'mutations';

/** Mutation CHUB idempotente mise en file hors-ligne (clé unique = `requestKey`). */
export interface MutationHorsLigne {
  id: string;
  demande: string;
  entree?: Record<string, unknown>;
  contexte: Record<string, unknown>;
  enqueuedAt: number;
  tentatives: number;
}

/**
 * File d'attente hors-ligne résiliente pour les mutations CHUB idempotentes (`requestKey`).
 * Stocke les écritures dans IndexedDB côté navigateur (repli mémoire automatique hors navigateur ou en mode privé),
 * et les rejoue strictement dans l'ordre FIFO dès le retour réseau.
 */
@Injectable({ providedIn: 'root' })
export class ChubFileHorsLigneService {
  private readonly memoire = new Map<string, MutationHorsLigne>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  /** Nombre de mutations en attente de synchronisation. */
  readonly enAttente = signal(0);
  /** Vrai pendant la synchronisation FIFO vers le serveur CHUB. */
  readonly rejeuEnCours = signal(false);

  constructor() {
    void this.rafraichirCompteur();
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

  async rafraichirCompteur(): Promise<number> {
    const liste = await this.lister();
    this.enAttente.set(liste.length);
    return liste.length;
  }

  async lister(): Promise<MutationHorsLigne[]> {
    const db = await this.ouvrirBase();
    if (!db) {
      return [...this.memoire.values()].sort((a, b) => a.enqueuedAt - b.enqueuedAt);
    }
    return new Promise<MutationHorsLigne[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = (req.result as MutationHorsLigne[]) ?? [];
          resolve(rows.sort((a, b) => a.enqueuedAt - b.enqueuedAt));
        };
        req.onerror = () => resolve([...this.memoire.values()].sort((a, b) => a.enqueuedAt - b.enqueuedAt));
      } catch {
        resolve([...this.memoire.values()].sort((a, b) => a.enqueuedAt - b.enqueuedAt));
      }
    });
  }

  /** Enfile une mutation idempotente (identifiée par `contexte.requestKey`). */
  async enfiler(item: {
    demande: string;
    entree?: Record<string, unknown>;
    contexte?: Record<string, unknown>;
  }): Promise<MutationHorsLigne | null> {
    const requestKey = typeof item.contexte?.['requestKey'] === 'string' ? item.contexte['requestKey'].trim() : '';
    if (!requestKey) return null;
    const entree: MutationHorsLigne = {
      id: requestKey,
      demande: item.demande,
      ...(item.entree ? { entree: item.entree } : {}),
      contexte: { ...(item.contexte ?? {}), requestKey },
      enqueuedAt: Date.now(),
      tentatives: 0,
    };
    const db = await this.ouvrirBase();
    if (!db) {
      this.memoire.set(entree.id, entree);
      this.enAttente.set(this.memoire.size);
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
      this.enAttente.set(this.memoire.size);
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

  async vider(): Promise<void> {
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
  }

  /**
   * Rejoue les mutations en attente dans l'ordre FIFO.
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
    this.rejeuEnCours.set(true);
    let synchronisees = 0;
    let ecartees = 0;
    try {
      const file = await this.lister();
      for (const item of file) {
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
      const restantes = await this.rafraichirCompteur();
      return { synchronisees, ecartees, restantes };
    } finally {
      this.rejeuEnCours.set(false);
    }
  }
}
