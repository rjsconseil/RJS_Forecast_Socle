// Cadre Relais unique d'écriture / action (`creerRelaisAction`) — Zone Tampon (`platform/tampon/`).
//
// Concentre ce qui ne varie jamais lors d'une écriture déclenchée par l'utilisateur :
//   1. Reçoit une `CollecteUtilisateur<TCollecte>` (Classe 2) ou sa saisie métier ;
//   2. Produit et maintient automatiquement la Classe 3 (`ContexteTechniqueEntrant`) :
//      - `requestKey` idempotente générée une fois par tentative et réutilisée en cas de réessai réseau jusqu'au succès ;
//      - `expectedRevision` / `expectedRevisions` lus depuis la Classe 4a conservée dans le tampon ;
//   3. Empêche le double-clic concurrent (`enCours`) ;
//   4. Traduit la Classe 4f (`traduireErreurTampon`) en `messageErreur` + `erreursChamps` neutres ;
//   5. Notifie `TamponRafraichissement.bump()` (Classe 4d) en cas de succès.
import { computed, inject, signal, type Signal } from '@angular/core';
import { newRequestKey, RecetteContext } from '../../core/api.service';
import { TamponRafraichissement } from './tampon-contexte';
import type { CollecteUtilisateur, ContexteTechniqueEntrant, DiagnosticErreur } from './contrats-flux';
import { traduireErreurTampon, type ErreurTraduite } from './relais-erreur';

export interface OptionsRelaisAction<TCollecte, TResultat> {
  /** Préfixe stable utilisé pour forger la `requestKey` idempotente (Classe 3). */
  readonly prefixeCle: string;
  /** Révision optimiste courante (Classe 4a → injectée en Classe 3 `expectedRevision`). */
  readonly revision?: (saisie: TCollecte) => number | undefined;
  /** Carte de révisions optimistes multiples (ex. `setupProject` `expectedRevisions`). */
  readonly revisions?: (saisie: TCollecte) => Readonly<Record<string, number>> | undefined;
  /** Appel de commande back-office (via le tampon de l'interface et CHUB). */
  readonly executer: (saisie: TCollecte, technique: ContexteTechniqueEntrant) => Promise<TResultat>;
  /** Callback exécuté après succès, avant/avec le rafraîchissement des vues. */
  readonly apresSucces?: (resultat: TResultat, saisie: TCollecte) => void | Promise<void>;
  /** Déclenche `TamponRafraichissement.bump()` après succès (vrai par défaut). */
  readonly rafraichirApresSucces?: boolean;
}

export interface RelaisAction<TCollecte, TResultat> {
  /** État d'exécution en cours (empêche les soumissions concurrentes). */
  readonly enCours: Signal<boolean>;
  /** Message neutre prêt à afficher en Présentation pure (issu de Classe 4f). */
  readonly messageErreur: Signal<string | null>;
  /** Erreurs par champ prêtes à afficher en Présentation pure. */
  readonly erreursChamps: Signal<Readonly<Record<string, string>>>;
  readonly conflitVersion: Signal<boolean>;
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

// Les clés d'un objet JSON ne changent pas le sens d'une saisie. L'ordre des
// tableaux, l'utilisateur, l'intention et les révisions en font partie.
function empreinteCommande(commande: unknown): string {
  return JSON.stringify(commande, (_cle, valeur: unknown) =>
    valeur && typeof valeur === 'object' && !Array.isArray(valeur)
      ? Object.fromEntries(Object.entries(valeur).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
      : valeur,
  );
}

/** Crée un Relais d'action standardisé (à appeler dans un contexte d'injection Angular de la Zone Tampon). */
export function creerRelaisAction<TCollecte, TResultat = unknown>(
  options: OptionsRelaisAction<TCollecte, TResultat>,
): RelaisAction<TCollecte, TResultat> {
  const refresh = inject(TamponRafraichissement);
  const utilisateur = inject(RecetteContext).userId;
  const compte = signal(utilisateur());
  const attente = signal(false);
  const erreur = signal<ErreurTraduite | null>(null);
  const erreurCourante = computed(() => compte() === utilisateur() ? erreur() : null);
  const enCours = computed(() => compte() === utilisateur() && attente());
  let tentative: { empreinte: string; requestKey: string } | null = null;
  let generation = 0;

  const reinitialiser = () => {
    generation++;
    tentative = null;
    compte.set(utilisateur());
    attente.set(false);
    erreur.set(null);
  };

  const soumettre = async (entree: TCollecte | CollecteUtilisateur<TCollecte>): Promise<TResultat | null> => {
    if (compte() !== utilisateur()) reinitialiser();
    if (enCours()) return null;
    const enveloppe = estCollecte<TCollecte>(entree);
    const saisie = enveloppe ? entree.saisie as TCollecte : entree;
    const intention = enveloppe ? entree.intention : options.prefixeCle;
    const attendu = {
      expectedRevision: options.revision?.(saisie),
      expectedRevisions: options.revisions?.(saisie),
    };
    const user = utilisateur();
    const empreinte = empreinteCommande({ user, intention, saisie, ...attendu });
    if (tentative?.empreinte !== empreinte) {
      tentative = { empreinte, requestKey: newRequestKey(options.prefixeCle) };
    }
    const technique: ContexteTechniqueEntrant = {
      requestKey: tentative.requestKey,
      ...(attendu.expectedRevision !== undefined ? { expectedRevision: attendu.expectedRevision } : {}),
      ...(attendu.expectedRevisions !== undefined ? { expectedRevisions: attendu.expectedRevisions } : {}),
    };

    const instance = generation;
    const active = () => instance === generation && user === utilisateur();
    attente.set(true);
    erreur.set(null);
    try {
      let resultat: TResultat;
      try {
        resultat = await options.executer(saisie, technique);
      } catch (err) {
        if (!active()) return null;
        const traduite = traduireErreurTampon(err);
        erreur.set(traduite);
        if (traduite.conflitVersion || traduite.diagnostic.code === 'IDEMPOTENCY_CONFLICT') tentative = null;
        return null;
      }
      if (!active()) return null;
      // La commande est acquise. Une erreur locale de restitution n'est jamais
      // présentée comme un refus du serveur invitant à renvoyer la commande.
      tentative = null;
      try {
        await options.apresSucces?.(resultat, saisie);
      } finally {
        if (active() && options.rafraichirApresSucces !== false) refresh.bump();
      }
      return active() ? resultat : null;
    } finally {
      if (instance === generation) attente.set(false);
    }
  };

  return {
    enCours,
    messageErreur: computed(() => erreurCourante()?.messageUtilisateur ?? null),
    erreursChamps: computed(() => erreurCourante()?.erreursChamps ?? Object.freeze({})),
    conflitVersion: computed(() => erreurCourante()?.conflitVersion ?? false),
    diagnostic: computed(() => erreurCourante()?.diagnostic ?? null),
    soumettre,
    reinitialiser,
  };
}
