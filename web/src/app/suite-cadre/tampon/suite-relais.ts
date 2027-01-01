import { Injectable, inject, signal } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import { creerDerniereLecture, creerEcriture, traduireErreurTampon } from '../../platform/tampon';
import type { SuiteOpsFamily } from '../contrat/suite-application';
import type { SuiteOpsEventDraft, SuiteSearchResult } from '../contrat/suite-display';

/** Un signalement complet : ce que la personne a écrit, et d'où elle l'a écrit. */
export interface SuiteOpsEvent extends SuiteOpsEventDraft {
  readonly sourceOutil: string;
  readonly famille: SuiteOpsFamily;
  readonly programId?: string | null;
  readonly contexte: Readonly<Record<string, string>>;
}

/** Ce que le serveur en a fait : un ticket ouvert, ou le ticket déjà ouvert pour la même cause. */
export interface SuiteOpsReceipt {
  readonly deduplique: boolean;
  readonly ticket: { readonly id: string; readonly code: string } | null;
}

const RESULTATS = 20;
/** Une frappe rapide ne fait partir que sa dernière version. */
const PAUSE_DE_FRAPPE = 160;

/**
 * Poupée 2 · le relais du cadre commun : les deux services que toutes les applications de la suite partagent, la recherche
 * et le signalement. Seul fichier de `suite-cadre` qui parle au CHUB ; il n'appelle que les services transverses `CHUB.OPS.*`,
 * jamais le module d'une application.
 */
@Injectable({ providedIn: 'root' })
export class SuiteRelais {
  private readonly chub = inject(ChubClient);

  // ---------- Chercher ----------
  private readonly trouves = signal<readonly SuiteSearchResult[]>([]);
  private readonly cherche = signal(false);
  private readonly refusRecherche = signal<string | null>(null);
  private readonly lire = creerDerniereLecture();
  private demande = '';
  readonly resultats = this.trouves.asReadonly();
  readonly rechercheEnCours = this.cherche.asReadonly();
  readonly erreurRecherche = this.refusRecherche.asReadonly();

  /** Seule la dernière demande compte ; une demande vide efface la liste. */
  rechercher(demande: string): Promise<void> {
    const q = demande.trim();
    this.demande = q;
    this.refusRecherche.set(null);
    this.cherche.set(q !== '');
    return this.lire(
      () => this.trouver(q),
      {
        recu: (reponse) => this.trouves.set(reponse.items),
        echec: (erreur) => {
          this.trouves.set([]);
          this.refusRecherche.set(traduireErreurTampon(erreur).messageUtilisateur);
        },
        fin: () => this.cherche.set(false),
      },
    );
  }

  private async trouver(q: string): Promise<{ items: SuiteSearchResult[] }> {
    if (q) await new Promise((suite) => setTimeout(suite, PAUSE_DE_FRAPPE));
    if (!q || q !== this.demande) return { items: [] };
    return this.chub.lireDonnees('CHUB.OPS.RECHERCHE.LIRE', { q, limite: String(RESULTATS) });
  }

  // ---------- Signaler ----------
  private readonly envoi = creerEcriture<string | null>(null, (erreur) => erreur.messageUtilisateur);
  readonly envoiEnCours = this.envoi.enCours;
  readonly erreurEnvoi = this.envoi.erreur;

  oublierErreurEnvoi(): void {
    this.envoi.signaler(null);
  }

  /** Rend le reçu du serveur ; `null` si l'envoi est refusé (`erreurEnvoi` dit pourquoi). */
  signaler(evenement: SuiteOpsEvent): Promise<SuiteOpsReceipt | null> {
    const { description, composant, cleDeduplication, programId, ...reste } = evenement;
    return this.envoi.lancer(() => this.chub.executerDonnees<SuiteOpsReceipt>('CHUB.OPS.EMETTRE', {
      schema: 'rjsf-ops-event/v1',
      ...reste,
      ...(description ? { description } : {}),
      ...(composant ? { composant } : {}),
      ...(cleDeduplication ? { cleDeduplication } : {}),
      ...(programId ? { programId } : {}),
      acteur: { type: 'humain' },
    }));
  }
}
