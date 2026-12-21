# Bible `CHUB` — Tome 3 : Canal Complet, Services Socle (`N0`–`N2`) & Uniformisations (`S5 ↔ S4 ↔ S3`)

> **Statut** : Ossature normative (Série A · Tome 3/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : **`S5` Coquille & Zone Tampon** ↔ **`S4` Goulet `CHUB`** ↔ **`S3` Services transverses `N0`–`N2`** & **`S2` SSE (`N-1`)**.
> **Principe de rédaction** : ce tome pose l'architecture complète des échanges entre l'interface et le back-office (les deux canaux, le rôle de la Zone Tampon, les services transverses étiquetés par niveau et les 6 points d'uniformisation cible). Les matrices synthétiques sont regroupées en **Annexes**.

---

## 1. Architecture à deux canaux entre une interface active et le back-office (`S5 ↔ S4 / S3`)

Lorsqu'une interface active tourne dans la coquille `/forecast/**`, la totalité de ses communications réseau se répartit en deux canaux clairement délimités.

### 1.1 Canal 1 — Le bus métier unifié `CHUB` (`S4 → N3` & `N0`)
Le bus `CHUB` (`POST /api/chub/demande`, `GET /api/chub/catalogue`, `GET /api/chub/interface`) gouverne **100 % des capacités métier de l'application `BPM` (`N3`, 82 routes)** ainsi que les **3 demandes de branchement d'interface** (`CHUB.INTERFACE.*`).
- **État actuel en production (`[En place]` partiel)** : côté serveur, le bus est complet, testé et en bijection mécanique avec `BPM` ; côté front, `ChubClient` est prêt et testé mais n'est pas encore importé par les écrans de production (qui passent encore par `BpmApi` direct sur `/api/bpm/*`).
- **Cible normative** : **100 % Présentation pure (`S6`) → Zone Tampon (`S5`) → `ChubClient` (`S4`)**, afin qu'aucune interface ne connaisse les URLs internes du back-office.

### 1.2 Canal 2 — Les services transverses Plateforme (`S5 → N0 / N1 / N2 / N-1`)
Six services de plateforme complètent le bus métier `CHUB` pour assurer l'authentification, le paramétrage global, l'édition du noyau partagé et la synchronisation temps réel. Chaque service appartient à une strate précise qu'il convient de ne jamais confondre avec `BPM` (`N3`) :
- **Session et profils (`N0 users`)** : gère le cycle de vie des sessions (cookie HttpOnly HMAC-SHA256, révocation multi-appareils) et la création atomique de profil via la composition `initialUserBundle` (7 objets liés incluant le point de départ patrimonial figé).
- **Bootstrap, réglages et RJSF Texte Management (`N0 administration`)** : fournit en un appel les formats, seuils, listes, droits RBAC, apparence et fork de textes correspondant à l'en-tête `x-interface`. Toute mutation sur `REG_parameters` ou `M_formules` recompile sélectivement `@formule`, synchronise `M_interfaces` et diffuse un signal SSE global (`userId: null`).
- **Noyau Projets & Tâches (`N1 core`)** : porte les mutations transverses d'identité et d'avancement des projets et tâches (`PUT /api/core/projects/:id`, `PUT /api/core/tasks/:id`, `attach`/`detach`). Bien que situé en `N1`, ce service déclenche directement des réactions financières en `N2` via les pistons `M_EXT_` : passer une tâche à `done` déclenche `M_EXT_H_RetourTacheTerminee`, renommer un projet synchronise `MB_budgets.name` (`M_EXT_H_SyncNomBudgetSurProjet`), et déplacer une tâche financée est bloqué par `M_EXT_G_DeplacementTacheFinancee`.
- **Calendrier unifié (`N2 calendar`)** : expose en lecture seule la projection temporelle (`M_VIEW_calendrier`) croisant échéances, fins de cycle, tâches et objectifs, sans jamais décider ni muter de donnée métier.
- **Navigation (`N2 navigation`)** : gouverne l'ordre et les libellés visuels du menu sans impact comptable.
- **Temps réel SSE (`S2 N-1`)** : maintient le canal `GET /api/changes` (relayé inter-instances par PostgreSQL `LISTEN/NOTIFY` sur `rjs_changes_<schema>`), avec déduplication par `x-client-id` sur l'onglet émetteur, debounce `250 ms` sur les onglets pairs et détection automatique de nouveau déploiement (`buildId`).

---

## 2. Rôle exact de la Zone Tampon (`S5` — Frontière #1)

La Zone Tampon (`web/src/app/platform/tampon/`) est l'isolateur qui rend possible la Présentation pure (`S6`). Elle assure deux transformations symétriques :
- **En sortie (`S6 → S4`)** : elle reçoit uniquement une `CollecteUtilisateur` (Classe `2`), calcule l'empreinte idempotente, injecte la Classe `3` (`requestKey`, `expectedRevision(s)`, `x-interface`, `x-client-id`), protège contre le double-clic et convertit toute erreur serveur en diagnostic neutre.
- **En entrée (`S4 → S6`)** : elle retient toutes les métadonnées techniques de Classe `4` (`4a` identités/révisions, `4b` cibles sémantiques converties en callbacks de navigation, `4c` capacités/verrous traduits en `DirectivesNeutres`, `4d` versions SSE, `4e` paramètres d'affichage, `4f` alertes et erreurs) afin que les écrans ne manipulent que la Classe `1` (`VueUtilisateur`).

Aujourd'hui, ces primitives normées (`creerRelaisEcran`, `creerRelaisAction`, `creerRelaisNavigation`, `traduireErreurTampon`, `champsVisibles`) sont prêtes et testées, mais adoptées de bout en bout par seulement 4 relais dans *Mon projet de vie*, tandis que les autres relais et *BPM-Astra* restent sur le modèle hybride antérieur.

---

## 3. Les 6 points d'uniformisation cible (`[Uniformisation cible]` — Arbitrage Q9)

L'audit complet du protocole et du front a fait ressortir **6 incohérences mineures** qui ne bloquent pas l'exploitation actuelle mais doivent être uniformisées pour rendre le canal `CHUB` parfaitement symétrique lors de la bascule généralisée sur `ChubClient` :

### 3.1 `U1` — Détection d'écriture sur les lectures `POST /api/chub/demande` (`S5`)
L'intercepteur `dataChangesInterceptor` assimile actuellement tout `POST /api/*` (hors `.../preview`) à une écriture. En conséquence, une simple lecture exécutée via `ChubClient.lire()` incrémenterait `DataChanges.version` comme une mutation, avec un risque de boucle de rechargement sur les composants abonnés. **Cible** : exclure explicitement les lectures `CHUB` de la détection d'écriture (via contexte `SILENT_WRITE` ou marqueur de méthode logique).

### 3.2 `U2` — Bascule en bloc des sous-arbres `4a`–`4f` dans `separerFluxReponse()` (`S4`)
L'algorithme de séparation classe toute clé nommée `code` en `4f` et déplace son sous-arbre hors de `vueUtilisateur`. Cela extrait involontairement des identifiants métier affichables comme `interfaces[i].code` (sur `CHUB.INTERFACE.RESOUDRE`) ou tout le tableau `capAlerts`, obligeant certains consommateurs à relire l'objet brut `donnees`. **Cible** : distinguer strictement les clés techniques `4f` (`error.code`) des codes fonctionnels affichables, et garantir que toute projection nécessaire au Tampon dispose d'un accès typé clair.

### 3.3 `U3` — Trois écritures `CHUB` dépourvues de `requestKey` et `expectedRevision` (`S4` / `N3`)
`CHUB.CYCLE.OUVRIR`, `CHUB.CLOTURE.DECIDER` et `CHUB.PROJET.DEPASSEMENTS.FACTURER` ne déclarent aujourd'hui ni `idempotence: true` ni `revision: true`. Si `CYCLE.OUVRIR` est idempotent par construction (avec `tx.unchanged = true`), **la cible** consiste à doter `CLOTURE.DECIDER` d'une protection optimiste et `DEPASSEMENTS.FACTURER` d'une `requestKey` idempotente.

### 3.4 `U4` — Révision de l'opération écartée sur `CHUB.RECURRENCE.RETABLIR_ECHEANCE` (`S4` / `N2`)
Bien que la demande s'adresse à une récurrence (`recurrenceId`, `occurrenceDate`), la révision exigée en Classe `3` est celle de **l'opération annulée (`skipped[i].revision`)** et non celle de la récurrence, ce qui constitue un piège fréquent de `409 STALE_VERSION`. **Cible** : expliciter `operationId` dans le contrat ou fournir un jeton de révision dédié univoque depuis `LIGNE.DETAIL`.

### 3.5 `U5` — Doubles révisions multi-entités non uniformisées (`S4` / `N3`)
`CHUB.VISION.MODIFIER` (`CL_bpm_compositions` + `wealthTarget.expectedRevision` sur `PT_patrimoines`) et `CHUB.TACHE.BUDGET.DECIDER` (`M_envelope_requests` + `expectedBudgetRevision` sur `MB_budgets`) transportent leur seconde révision dans des champs spécifiques du corps métier au lieu d'utiliser la Classe `3`. **Cible** : unifier toute concurrence multi-entités sur le dictionnaire Classe `3` **`expectedRevisions: Record<entityId, number>`** déjà supporté par `DEMARRAGE.EXECUTER`.

### 3.6 `U6` — Repli de `CHUB.INTERFACE.REINITIALISER` après activation directe en SQL (`S4` / `N0`)
Si `M_interfaces.actif = true` a été forcé directement en SQL sans surcharge dans `REG_parameters` (`origin === 'base'`), `resetParameter` détecte qu'aucune surcharge n'existe dans `REG_parameters`, sort en no-op (`written: false`) et n'appelle pas `M_PROC_activer_interface(NULL)`. **Cible** : déclencher également la remise à zéro SQL lorsqu'une ligne `M_interfaces` est active par surcharge base.

---

# Annexes

## Annexe A — Inventaire des services transverses Plateforme (`N0`–`N2` & `N-1`)

| Service | Strate | Routes principales | Interactions clés avec `BPM` (`N3`) et `M_` (`S1`) |
| --- | :-: | --- | --- |
| Session & profils (`users`) | `N0` | `/api/auth/*`, `/api/users`, `/api/users/types` | `initialUserBundle` atomique (7 objets dont `openingStock` figé) |
| Bootstrap & Réglages (`administration`) | `N0` | `/api/reglages/*`, `/api/admin/*`, `/api/chub/interface` | Recompilation `@formule`, sync `M_PROC_activer_interface`, SSE global (`userId: null`) |
| Noyau Projets & Tâches (`core`) | `N1` | `PUT /api/core/{projects,tasks}/:id`, `attach`/`detach` | Hooks `M_EXT_H_RetourTacheTerminee`, `M_EXT_H_SyncNomBudgetSurProjet`, garde `M_EXT_G_DeplacementTacheFinancee` |
| Calendrier (`calendar`) | `N2` | `GET /api/calendar`, `PUT /api/calendar/preferences` | Lecture pure via `M_VIEW_calendrier` (`M_calendar_preferences`) |
| Navigation (`navigation`) | `N2` | `GET /api/navigation/settings` | Ordre et libellés de menu (`4b`/`4e`), 0 impact comptable |
| Temps réel (`SSE`) | `N-1` | `GET /api/changes` | `LISTEN/NOTIFY`, `buildId`, déduplication `x-client-id`, debounce `250 ms` |

## Annexe B — Tableau récapitulatif des 6 uniformisations cible (`U1`–`U6`)

| Code | Strate | Écart actuel | Cible normative |
| :-: | :-: | --- | --- |
| **U1** | `S5` | `POST /api/chub/demande` en lecture vu comme écriture par `dataChangesInterceptor` | Marqueur/contexte `SILENT_WRITE` sur lectures `CHUB` |
| **U2** | `S4` | `separerFluxReponse` sort `interfaces[i].code` et `capAlerts` en bloc vers `4f` | Séparer `error.code` (`4f`) des codes métier affichables |
| **U3** | `S4`/`N3` | `CYCLE.OUVRIR`, `CLOTURE.DECIDER`, `DEPASSEMENTS.FACTURER` sans verrou/clé | `expectedRevision` sur `CLOTURE.DECIDER`, `requestKey` sur `DEPASSEMENTS.FACTURER` |
| **U4** | `S4`/`N2` | `RETABLIR_ECHEANCE` attend `skipped[i].revision` (opération) et non récurrence | Expliciter `operationId` / jeton dédié depuis `LIGNE.DETAIL` |
| **U5** | `S4`/`N3` | Secondes révisions dans `entree` (`wealthTarget`, `expectedBudgetRevision`) | Unifier sur Classe `3` `expectedRevisions` |
| **U6** | `S4`/`N0` | `REINITIALISER` en no-op si `M_interfaces.actif` forcé en SQL (`origin='base'`) | Appeler `M_PROC_activer_interface(NULL)` même si `origin='base'` |
