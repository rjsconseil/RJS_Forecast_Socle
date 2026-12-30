---
titre: Vocation, architecture et catalogue des 12 runbooks
chapeau: Comment l’outil EP_INC s’insère dans le Moteur #2 et standardise le diagnostic des 12 familles de pannes RJS Forecast (I-01 à I-12).
pieces: EP_INC_runbooks, EP_INC_tickets, FUNC_EP_INC_statistiques
---

## Rôle opérationnel dans la Jambe 2

L’outil **`EP_INC`** est hébergé dans l’application N3 `exp` (**Suite Exploitation**) et s’exécute exclusivement sur le **Moteur `#2`** (`CHUB #2`, port `3420`, schéma isolé `"Operations"`). Il n’introduit aucune dépendance descendante vers la Jambe 1 et consomme le **Pool N2 `#1`** (`ops-savoir`, `ops-gouvernance`, `ops-tickets`) uniquement via des délégations propres pour capitaliser dans `"Program"` ou synchroniser les tickets.

Son périmètre couvre quatre fonctions complémentaires :

1. **Référentiel des 12 runbooks (`EP_INC_runbooks`)** : symptômes normalisés, causes probables, commande de diagnostic non destructive et plan de remédiation en 4 étapes.
2. **Conduite d’incidents réels et d’exercices Game Day (`EP_INC_tickets`)** : suivi pas à pas des actions exécutées sur une instance précise (`instanceId` → `EP_EXP_instances`).
3. **Statistiques temps réel et vue unifiée (`FUNC_EP_INC_statistiques` & `FUNC_EP_TCK_incidents_unifies`)** : mesure SQL de la maturité opérationnelle et alignement automatique entre incidents d’astreinte (`INC-*`) et tickets de suivi (`TCK-*`).
4. **Capitalisation post-crise** : génération déterministe d’un post-mortem Markdown, publication 1-clic dans la Base de Connaissance et dépôt de preuve terrain sur le livrable `RJSF-ME-02`.

{{figure: architectureInc | Architecture de l’outil EP_INC dans le Moteur #2 :: Couplage entre l’écran /exploitation/incidents, l’escalade depuis EP_SUP_alerts, les 2 tables Operations et les passerelles vers le Pool N2 #1.}}

## Structure des données du catalogue (`EP_INC_runbooks`)

Les fiches runbooks sont stockées dans `"Operations"."EP_INC_runbooks"` (nature Object Management `ep_inc_runbook`, préfixe d’identifiant **`eir`**) avec unicité garantie par utilisateur sur la colonne `code`.

| Colonne | Type OM / SQL | Rôle fonctionnel |
| --- | --- | --- |
| `code` | `text!` (unique) | Identifiant canonique du runbook (`I-01` à `I-12`) |
| `severity` | `enum:P1\|P2\|P3` | Gravité nominale héritée par défaut à l’ouverture d’un ticket lié |
| `category` | `text!` | Domaine technique (`PostgreSQL`, `Goulet CHUB`, `Intégrité & PRA`, etc.) |
| `symptom` | `text!` | Signal observable par l’exploitant ou remonté par `EP_SUP` |
| `probableCause` | `text!` | Hypothèses racines documentées pour accélérer le triage |
| `diagnosticCmd` | `text!` | Commande de vérification lecture seule à lancer en premier |
| `remediationSteps` | `jsonb` | Tableau ordonné de 4 étapes (`stepIndex`, `label`, `commandHint`) |

## Les 12 runbooks officiels `I-01` à `I-12`

Lors de l’initialisation idempotente (`POST /api/exp/initialiser`, source `api/src/modules/exp/seed-exp.mjs`), les **12 runbooks officiels** sont injectés sans doublon dans `EP_INC_runbooks`. Ils forment une couverture complète des incidents critiques et majeurs de la plateforme :

| Code | Sev. | Catégorie | Symptôme déclencheur | Commande de diagnostic |
| --- | --- | --- | --- | --- |
| **`I-01`** | `P1` | Base & Démarrage | Refus de démarrage `BASE_NON_INSTALLEE` | `npm run base:verifier` |
| **`I-02`** | `P1` | PostgreSQL | `GET /api/health` renvoie `503 unavailable` | `pg_isready && df -h` |
| **`I-03`** | `P2` | Cycle de vie API | `/api/health` bloqué `503 draining` | `ps aux \| grep server.mjs` |
| **`I-04`** | `P2` | Goulet CHUB | Salves `404 {"horsChub": true}` | `/metrics \| grep hors_chub` |
| **`I-05`** | `P2` | Trafic & Limites | Erreurs `429 RATE_LIMITED` + `Retry-After` | `/metrics \| grep rate_limited` |
| **`I-06`** | `P2` | Concurrence & SSE | Conflits `409 STALE_VERSION` / SSE figé | `/metrics \| grep listen_connected` |
| **`I-07`** | `P1` | Frontal & CSP | Écran blanc Angular ou erreur CSP nonce | `npm run deploy:check` |
| **`I-08`** | `P2` | Origine & Proxy | Erreurs `403` sur écritures légitimes | `npm run deploy:check` |
| **`I-09`** | `P2` | Perf PostgreSQL | `rjs_pg_pool_waiting > 0` ou timeouts `504` | Requête `pg_stat_activity` |
| **`I-10`** | `P2` | Mémoire Processus | RSS élevé et pics d’évictions LRU | `/metrics \| grep evictions` |
| **`I-11`** | `P2` | Travail de nuit | Nuit en échec ou âge `> 36 h` (`nuit.json`) | `npm run nuit` |
| **`I-12`** | `P1` | Intégrité & PRA | Garanties rompues ou liens cassés PG 17 | `npm run base:verifier` |

Chaque fiche détaille quatre étapes exécutables et vérifiables. Le runbook **`I-12` (`P1 · Intégrité & PRA`)** impose notamment en étape 1 la règle d’or **`NE RIEN ÉCRASER`** avant restauration témoin à côté et échange atomique des bases, évitant toute perte de preuve ou aggravation de corruption.

:::note Filtrage multicritère du catalogue
La demande `CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER` (`GET /api/exp/incidents/runbooks`) accepte les filtres `severity` (`P1|P2|P3`) et `q` (recherche insensible à la casse sur `code`, `category`, `symptom`, `probableCause` et `diagnosticCmd`) avec tri lexicographique strict `I-01..I-12`.
:::
