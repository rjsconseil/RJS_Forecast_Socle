---
titre: Les erreurs
chapeau: Quarante et un codes, regroupés en onze familles par l'écran. La saisie en cours est conservée tant qu'elle a un sens.
---
## Que faire selon le code

| Statut | Codes | Réaction de l'écran |
|---|---|---|
| 400 | `VALIDATION`, `FORMULA_INVALID` | Garder la saisie, montrer le champ |
| 401 | `AUTH_REQUIRED`, `AUTH_INVALID`, `TOTP_REQUIRED`, `CONTEXT_REQUIRED` | Reconnecter, puis reprendre |
| 403 | `FORBIDDEN` | Expliquer le droit manquant |
| 404 | `NOT_FOUND` | Recharger |
| 409 | `STALE_VERSION`, `CLOSING_PREVIEW_STALE` | Relire et demander une nouvelle décision |
| 409 | `IDEMPOTENCY_CONFLICT`, `UNIQUENESS_VIOLATION`, `ALREADY_SETTLED` | Chercher le résultat déjà obtenu |
| 409 | `PERIOD_CLOSED`, `CYCLE_IN_CLOSING`, `CYCLE_AWAITING_CLOSURE` | Ouvrir le bilan ou la clôture concernée |
| 409 | `FROZEN_FIELD` | Expliquer pourquoi la valeur est figée |
| 409 | `STORE_LOCKED`, `PERSISTENCE_CONFLICT` | Réessayer |
| 413, 415 | `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` | Corriger l'envoi |
| 422 | `FORBIDDEN_BY_RULE`, `FUTURE_REALIZATION`, `OVERRUN_AUTHORIZATION_REQUIRED` | Dire la condition ou ouvrir la demande d'accord |
| 422 | `REFERENCE_NOT_FOUND`, `INCOMPATIBLE_REFERENCE` | Choisir un autre objet |
| 422 | `CLOSING_INCOMPLETE`, `CLOSING_INCOHERENT` | Lister ce qui bloque la clôture |
| 429 | `RATE_LIMITED`, `AUTH_THROTTLED` | Attendre le délai indiqué |
| 503 | `PERSISTENCE_UNAVAILABLE`, `DATA_ENGINE_UNAVAILABLE`, `BASE_NON_INSTALLEE`, `INJECTED_INTERRUPTION` | Garder la saisie, réessayer avec la même clé |
| 500 | `LAYER_VIOLATION`, `WRITE_OUTSIDE_DOMAIN`, `UNTRACKED_WRITE`, `AMBIENT_STATE`, `WRITE_OUTSIDE_PARTITION`, `PARTITION_NOT_LOADED`, `LOTS_ABSENTS` | Défaut de code à corriger |

La liste fait foi dans `m_moteur/api/m_errors.mjs`. La façade ajoute les siennes quand un CHUB ou un service manque ({{DA-02 § 2.4}}).

:::attention Réponse perdue
Après une coupure, on renvoie toujours la **même** clé. Une nouvelle clé peut créer un second mouvement.
:::
