// Cadre Relais unique d'écriture / action (`creerRelaisAction`) — Zone Tampon (`platform/tampon/`).
//
// Concentre ce qui ne varie jamais lors d'une écriture déclenchée par l'utilisateur :
//   1. Reçoit une `CollecteUtilisateur<TCollecte>` (Classe 2) ou sa saisie métier ;
//   2. Produit et maintient automatiquement la Classe 3 (`ContexteTechniqueEntrant`) :
//      - `requestKey` idempotente générée une fois par tentative et réutilisée en cas de réessai réseau jusqu'au succès ;
//      - `expectedRevision` / `expectedRevisions` lus depuis la Classe 4a conservée dans le tampon ;
//   3. Empêche le double-clic concurrent (`enCours`) ;
//   4. Traduit la Classe 4f (`traduireErreurTampon`) en `messageErreur` + `erreursChamps` neutres ;
//   5. Notifie `BpmRefresh.bump()` (Classe 4d) en cas de succès.
import { inject, signal, type Signal } from '@angular/core';
import { BpmRefresh } from '../page-context';
import { newRequestKey } from '../connexion';
import type { CollecteUtilisateur, ContexteTechniqueEntrant, DiagnosticErreur } from './contrats-flux';
import { traduireErreurTampon } from './relais-erreur';

export interface OptionsRelaisAction<TCollecte, TResultat> {
  /** Préfixe stable utilisé pour forger la `requestKey` idempotente (Classe 3). */
  readonly prefixeCle: string;
  /** Révision optimiste courante (Classe 4a → injectée en Classe 3 `expectedRevision`). */
  readonly revision?: () => number | undefined;
  /** Carte de révisions optimistes multiples (ex. `setupProject` `expectedRevisions`). */
  readonly revisions?: () => Readonly<Record<string, number>> | undefined;
  /** Appel de commande back-office (via `platform/connexion/`). */
  readonly executer: (saisie: TCollecte, technique: ContexteTechniqueEntrant) => Promise<TResultat>;
  /** Callback exécuté après succès, avant/avec le rafraîchissement des vues. */
  readonly apresSucces?: (resultat: TResultat, saisie: TCollecte) => void;
  /** Déclenche `BpmRefresh.bump()` après succès (vrai par défaut). */
  readonly rafraichirApresSucces?: boolean;
}

export interface RelaisAction<TCollecte, TResultat> {
  /** État d'exécution en cours (empêche les soumissions concurrentes). */
  readonly enCours: Signal<boolean>;
  /** Message neutre prêt à afficher en Présentation pure (issu de Classe 4f). */
  readonly messageErreur: Signal<string | null>;
  /** Erreurs par champ prêtes à afficher en Présentation pure. */
  readonly erreursChamps: Signal<Readonly<Record<string, string>>>;
  /** Diagnostic structuré (Classe 4f) réservé au tampon (ex. déclencher un dialogue de dépassement). */
  readonly diagnostic: Signal<DiagnosticErreur | null>;
  /** Soumet une saisie ou une `CollecteUtilisateur<TCollecte>` (Classe 2). Rend le résultat ou `null` en cas d'échec. */
  soumettre(entree: TCollecte | CollecteUtilisateur<TCollecte>): Promise<TResultat | null>;
  /** Efface les erreurs et renouvelle la `requestKey` pour une nouvelle intention utilisateur. */
  reinitialiser(): void;
}

function estCollecte<T>(entree: unknown): entree is CollecteUtilisateur<T> {
  return (
    Boolean(entree) &&
    typeof entree === 'object' &&
    'intention' in (entree as Record<string, unknown>) &&
    'saisie' in (entree as Record<string, unknown>)
  );
}

/** Crée un Relais d'action standardisé (à appeler dans un contexte d'injection Angular de la Zone Tampon). */
export function creerRelaisAction<TCollecte, TResultat = unknown>(
  options: OptionsRelaisAction<TCollecte, TResultat>,
): RelaisAction<TCollecte, TResultat> {
  const refresh = inject(BpmRefresh);
  const enCours = signal(false);
  const messageErreur = signal<string | null>(null);
  const erreursChamps = signal<Readonly<Record<string, string>>>(Object.freeze({}));
  const diagnostic = signal<DiagnosticErreur | null>(null);

  // Clé d'idempotence (Classe 3) stable tant que la même intention n'a pas abouti ou été réinitialisée.
  let cleEnCours: string | null = null;
  let empreintePrecedente: string | null = null;

  const reinitialiser = () => {
    cleEnCours = null;
    empreintePrecedente = null;
    messageErreur.set(null);
    erreursChamps.set(Object.freeze({}));
    diagnostic.set(null);
  };

  const soumettre = async (entree: TCollecte | CollecteUtilisateur<TCollecte>): Promise<TResultat | null> => {
    if (enCours()) return null;
    const saisie = estCollecte<TCollecte>(entree) ? (entree.saisie as TCollecte) : entree;
    const empreinte = JSON.stringify(saisie ?? null);
    if (!cleEnCours || empreinte !== empreintePrecedente) {
      cleEnCours = newRequestKey(options.prefixeCle);
      empreintePrecedente = empreinte;
    }

    const expectedRevision = options.revision?.();
    const expectedRevisions = options.revisions?.();
    const technique: ContexteTechniqueEntrant = {
      requestKey: cleEnCours,
      ...(expectedRevision !== undefined ? { expectedRevision } : {}),
      ...(expectedRevisions !== undefined ? { expectedRevisions } : {}),
    };

    enCours.set(true);
    messageErreur.set(null);
    erreursChamps.set(Object.freeze({}));
    diagnostic.set(null);
    try {
      const resultat = await options.executer(saisie, technique);
      cleEnCours = null;
      empreintePrecedente = null;
      options.apresSucces?.(resultat, saisie);
      if (options.rafraichirApresSucces !== false) refresh.bump();
      return resultat;
    } catch (err) {
      const traduite = traduireErreurTampon(err);
      messageErreur.set(traduite.messageUtilisateur);
      erreursChamps.set(traduite.erreursChamps);
      diagnostic.set(traduite.diagnostic);
      // Conflit d'idempotence ou de révision : forcer une nouvelle clé au prochain essai.
      if (traduite.conflitVersion || traduite.diagnostic.code === 'IDEMPOTENCY_CONFLICT') {
        cleEnCours = null;
        empreintePrecedente = null;
      }
      return null;
    } finally {
      enCours.set(false);
    }
  };

  return {
    enCours: enCours.asReadonly(),
    messageErreur: messageErreur.asReadonly(),
    erreursChamps: erreursChamps.asReadonly(),
    diagnostic: diagnostic.asReadonly(),
    soumettre,
    reinitialiser,
  };
}
