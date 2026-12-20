// Cadre Relais unique de lecture d'écran (`creerRelaisEcran`) — Zone Tampon (`platform/tampon/`).
//
// Concentre en un seul endroit ce qui ne varie jamais entre les écrans :
//   1. Lecture réactive protégée contre les réponses périmées + rafraîchissement SSE (Classe 4d via `bpmLoader` / `BpmRefresh`) ;
//   2. Rétention interne de la Classe 4 (`PilotageInterface` : identités, révisions, cibles, capacités, diagnostic erreur) ;
//   3. Traduction normalisée de la Classe 4f (`traduireErreurTampon`) ;
//   4. Projection unique vers la Présentation pure via `vue: Signal<VueUtilisateur<TVue>>` (Classe 1 + directives neutres).
//
// Ce qui varie par écran se concentre dans 3 fonctions déclaratives : `cle`, `charger`, `projeter`.
import { computed, inject, type Signal } from '@angular/core';
import { bpmLoader, BpmRefresh } from '../page-context';
import {
  DIRECTIVES_VIDES,
  type DirectivesNeutres,
  type PilotageInterface,
  type VueUtilisateur,
} from './contrats-flux';
import { traduireErreurTampon, type ErreurTraduite } from './relais-erreur';
import { creerRelaisNavigation, type RelaisNavigation } from './relais-navigation';

export interface ProjectionEcran<TVue> {
  readonly donnees: TVue;
  readonly directives?: DirectivesNeutres;
  readonly pilotage?: Omit<PilotageInterface, '__classe' | 'tempsReel' | 'erreur'>;
}

export interface OptionsRelaisEcran<TCle, TBrut, TVue> {
  /** Clé réactive de lecture (ex. période, identifiant de fiche, filtres de la Zone Tampon). */
  readonly cle: () => TCle;
  /** Lecture back-office passant exclusivement par `platform/connexion/`. */
  readonly charger: (cle: TCle) => Promise<TBrut>;
  /** Sépare la réponse brute (Classe 1 + Classe 4) en `donnees` visibles, `directives` neutres et `pilotage` interne. */
  readonly projeter: (brut: TBrut, contexte: { readonly navigation: RelaisNavigation }) => ProjectionEcran<TVue>;
}

export interface RelaisEcran<TBrut, TVue> {
  /** Seul signal exposé à la Présentation pure (Classe 1 + directives neutres). */
  readonly vue: Signal<VueUtilisateur<TVue>>;
  /** Façade de lecture des écrans MPV. Ni réponse brute ni erreur HTTP. */
  readonly lecture: {
    readonly data: Signal<Readonly<TVue> | null>;
    readonly loading: Signal<boolean>;
    readonly error: Signal<{ message: string; cycleAConfigurer: boolean; champ?: string | null } | null>;
    reload(): void;
  };
  /** Pilotage interne conservé dans la Zone Tampon (Classe 4a–4f) pour alimenter les actions et la concurrence. */
  readonly pilotage: Signal<PilotageInterface>;
  /** Réponse brute réservée aux actions/projections internes du tampon (jamais transmise à la Présentation pure). */
  readonly brut: Signal<TBrut | null>;
  /** Erreur traduite complète (Classe 4f) pour les dialogues ou reprises côté tampon. */
  readonly erreurTraduite: Signal<ErreurTraduite | null>;
  /** Relance explicitement la lecture. */
  rafraichir(): void;
}

/** Crée un Relais d'écran standardisé (à appeler dans un contexte d'injection Angular de la Zone Tampon). */
export function creerRelaisEcran<TCle, TBrut, TVue>(
  options: OptionsRelaisEcran<TCle, TBrut, TVue>,
): RelaisEcran<TBrut, TVue> {
  const refresh = inject(BpmRefresh);
  const navigation = creerRelaisNavigation();
  const loader = bpmLoader(options.cle, options.charger);

  const erreurTraduite = computed<ErreurTraduite | null>(() => {
    const err = loader.error();
    return err ? traduireErreurTampon(err) : null;
  });

  const projete = computed<ProjectionEcran<TVue> | null>(() => {
    const raw = loader.data();
    return raw === null ? null : options.projeter(raw, { navigation });
  });

  const vue = computed<VueUtilisateur<TVue>>(() => {
    const p = projete();
    const err = erreurTraduite();
    return {
      donnees: p ? p.donnees : null,
      directives: p?.directives ?? DIRECTIVES_VIDES,
      chargement: loader.loading(),
      messageErreur: err ? err.messageUtilisateur : null,
    };
  });

  const pilotage = computed<PilotageInterface>(() => {
    const p = projete();
    const err = erreurTraduite();
    return {
      ...(p?.pilotage ?? {}),
      tempsReel: { versionLocale: refresh.version() },
      erreur: err ? err.diagnostic : null,
    };
  });

  const rafraichir = () => loader.reload();
  return {
    vue,
    lecture: {
      data: computed(() => vue().donnees),
      loading: computed(() => vue().chargement),
      error: computed(() => {
        const erreur = erreurTraduite();
        if (!erreur) return null;
        const { code, champ } = erreur.diagnostic;
        return { message: erreur.messageUtilisateur, champ, cycleAConfigurer: code === 'FORBIDDEN_BY_RULE' && champ === 'period' };
      }),
      reload: rafraichir,
    },
    pilotage,
    brut: computed(() => loader.data()),
    erreurTraduite,
    rafraichir,
  };
}
