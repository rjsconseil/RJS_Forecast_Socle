# Bible `CHUB` — Tome 3 : Canal Complet, Services Socle (`N0`–`N2`) & Uniformisations (`S5 ↔ S4 ↔ S3`)

> **Statut** : Ossature normative (Série A · Tome 3/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : **`S5` Coquille & Zone Tampon** ↔ **`S4` Goulet `CHUB`** ↔ **`S3` Services transverses `N0`–`N2`** & **`S2` SSE (`N-1`)**.
> **Principe de rédaction** : ce tome pose l'architecture complète des échanges entre l'interface et le back-office (le canal unifié, le rôle de la Zone Tampon, les services transverses étiquetés par niveau, le routage Bi-CHUB V2.0 et les 6 uniformisations livrées `U1`–`U6`). Les matrices synthétiques sont regroupées en **Annexes**.

---

## 1. Architecture à deux canaux entre une interface active et le back-office (`S5 ↔ S4 / S3`)

Lorsqu'une interface active tourne dans la coquille `/forecast/**`, la totalité de ses communications réseau se répartit en deux canaux clairement délimités.

### 1.1 Canal unique unifié — Le bus `CHUB` intégral (`S4 → N0 / N1 / N2 / N3`)
Depuis la bascule 100 % CHUB (Lots 1–5 d'alignement Tome 10, étendue à la topologie V2.0 Bi-Jambe), le bus `CHUB` gouverne **100 % des 563 demandes au catalogue** (**304 routes modules** `N0`–`N3` sur la Jambe 1, soit **547 routes applicatives Bi-Jambe** avec la Jambe 2, plus **14 cibles HTTP** spéciales et **2 alias** à clé fixe), à travers **3 transports sous une seule autorité** :
- `POST /api/chub/demande` (demandes JSON : lectures, aperçus, commandes) ;
- `GET /api/chub/flux` (abonnement temps réel SSE autorisé et borné à la session) ;
- `POST /api/chub/telecharger` (téléchargements binaires CSV / ZIP OM sous contrôle de droits et partition).
- **État en production (`[En place]` intégral)** : côté serveur, `m_http.mjs` **ferme intégralement toutes les routes HTTP directes historiques** (`404 NOT_FOUND`, `horsChub: true`, même pour une session authentifiée ou administrateur — seules les 3 portes CHUB + `/api/health` + `/metrics` restent ouvertes). Côté navigateur, **100 % des écrans, services, applications autonomes, réglages et scripts** passent par `ChubClient` (`web/src/app/chub/`), vérifié par **7 portes CI bloquantes** (`controle:chub`, fermeture serveur, E2E réseau zéro fuite, cas témoin 60 €, panne volontaire 503, métriques Prometheus).

### 1.2 Les 6 familles de services transverses Plateforme désormais portées par `CHUB` (`S4 → N0 / N1 / N2 / N-1`)
Six familles de services de plateforme complètent l'application `BPM` (`N3`) derrière le même contrat `CHUB` pour assurer l'authentification, le paramétrage global, l'édition du noyau partagé et la synchronisation temps réel. Chaque service reste strictement propriétaire de sa strate :
- **Session et profils (`N0 users` · `CHUB.SESSION.*`, `CHUB.PROFILS.*`)** : gère le cycle de vie des sessions (cookie HttpOnly HMAC-SHA256, révocation multi-appareils) et la création atomique de profil via la composition `initialUserBundle` (7 objets liés incluant le point de départ patrimonial figé).
- **Bootstrap, réglages et RJSF Texte Management (`N0 administration` · `CHUB.INTERFACE.*`, `CHUB.REGLAGES.*`, `CHUB.ADMIN.*`)** : fournit en un appel les formats, seuils, listes, droits RBAC, apparence et fork de textes correspondant à l'en-tête `x-interface`. Toute mutation sur `REG_parameters` ou `M_formules` recompile sélectivement `@formule`, synchronise `M_interfaces` et diffuse un signal SSE global (`userId: null`).
- **Noyau Projets & Tâches (`N1 core` · `CHUB.NOYAU.*`)** : porte les mutations transverses d'identité et d'avancement des projets et tâches (cibles internes `PUT /api/projects/:id`, `PUT /api/tasks/:id`, `attach`/`detach`, sans préfixe `/api/core/`). Bien que situé en `N1`, ce service déclenche directement des réactions financières en `N2` via les pistons `M_EXT_` : passer une tâche à `done` déclenche `M_EXT_H_RetourTacheTerminee`, renommer un projet synchronise `MB_budgets.name` (`M_EXT_H_SyncNomBudgetSurProjet`), et déplacer une tâche financée est bloqué par `M_EXT_G_DeplacementTacheFinancee`.
- **Calendrier unifié (`N2 calendar` · `CHUB.CALENDRIER.*`)** : expose en lecture seule la projection temporelle (`M_VIEW_calendrier`, cibles internes `GET /api/calendar/:id`, `PUT /api/calendar/:id/preferences`) croisant échéances, fins de cycle, tâches et objectifs, sans jamais décider ni muter de donnée métier.
- **Navigation (`N2 navigation` · `CHUB.NAVIGATION.*`)** : gouverne l'ordre et les libellés visuels du menu sans impact comptable.
- **Temps réel SSE (`S2 N-1` · `CHUB.TEMPS_REEL.ABONNER` sur `GET /api/chub/flux`)** : maintient le flux d'événements (relayé inter-instances par PostgreSQL `LISTEN/NOTIFY` sur `rjs_changes_<schema>`), avec déduplication par `x-client-id` sur l'onglet émetteur, debounce `250 ms` sur les onglets pairs et détection automatique de nouveau déploiement (`buildId`).

### 1.3 Routage Multi-CHUB V2.0 : CHUB parallèles, Jambe 2 indépendante et moteurs autonomes (`:3400` / `:4300`)
En topologie **V2.0 Multi-CHUB PostgreSQL 17** (PR `#358` & `#360`, voir [MULTI-CHUB.md](./MULTI-CHUB.md)), le point d'entrée frontal unique **`:3400`** (développement) / **`:4300`** (production) conserve exactement les 3 portes externes (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`), résout d'abord le CHUB ciblé (`/api/c/<id>/…`, sinon en-tête `x-rjs-chub`, sinon cookie porte `rjs_chub` posé via `GET /api/c/<id>/enter?to=/…`, sinon le CHUB principal) avec **cookie de session isolé par CHUB** (`rjs_session` pour le principal, `rjs_session_<id>` pour chaque CHUB supplémentaire) et affinité sur ses réplicas (FNV-1a), puis aiguille chaque demande vers l'instance propriétaire :
- **CHUB principal (`jambe1` · `:3410`, schéma `public`)** : porte le socle gelé (`N0`–`N2`), `BPM` (`mon-projet-de-vie`, 91 routes), `Budget Famille` (`famille`, 72 demandes) et `Financement` (`financer`), protégés par `npm run controle:gel-jambe1`, ainsi que sa copie principale `"Financement"`.
- **CHUB supplémentaires (`chubs[]` · `scripts/serveur-chub.mjs`)** : 0 à N piles complètes montées en parallèle (`N3 → N2 → M_ → Financement_<schema>`), chacune avec son lot d'applications filtré (`scripts/chub-modules.mjs`), son schéma `chub_<id>` (ou sa base `pgUrlEnv`), ses réplicas sticky et sa propre copie du Moteur de Financement (`"Financement_<schema>"`, plus service autonome optionnel `financing.servicePort`).
- **Jambe 2 — Exploitation, Programme & Forge (`:3420`, schémas `"Program"` et `"Operations"`)** : porte les 14 middlewares `N2` d'exploitation (`ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-2iam` et lignes `dev-*`) ainsi que les applications `N3` `programme`, `exp` et `forge`. **Elle ne dépend d'aucun CHUB** : l'annuaire signé `shared/exploitation/identity-directory.mjs` (`GET /internal/identity/v1/<userId>`) projette les comptes à la demande sans aucune lecture SQL sur les schémas CHUB, et la Jambe 2 reste opérationnelle même si un ou tous les CHUB sont arrêtés.
- **Moteurs autonomes hors-jambe (`:3430` et `:3440`)** : le moteur autonome **2IAM** (`:3430`, schéma `"2IAM"`, `2m_moteur/`, servant désormais **13/13 demandes `CHUB.2IAM.*`**) et le **Moteur Autonome de Financement `F_`** (`:3440` pour le CHUB principal, ou `financing.servicePort` pour un CHUB supplémentaire, schéma `"Financement"` / `"Financement_<schema>"`, `f_moteur/`, Option 3A détaché de la Jambe 2, 6 demandes propres documentées au [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)).

---

## 2. Rôle exact de la Zone Tampon (`S5` — Frontière #1)

La Zone Tampon (`web/src/app/platform/tampon/`) est l'isolateur qui rend possible la Présentation pure (`S6`). Elle assure deux transformations symétriques :
- **En sortie (`S6 → S4`)** : elle reçoit uniquement une `CollecteUtilisateur` (Classe `2`), calcule l'empreinte idempotente, injecte la Classe `3` (`requestKey`, `expectedRevision(s)`, `x-interface`, `x-client-id`), protège contre le double-clic et convertit toute erreur serveur en diagnostic neutre.
- **En entrée (`S4 → S6`)** : elle retient toutes les métadonnées techniques de Classe `4` (`4a` identités/révisions, `4b` cibles sémantiques converties en callbacks de navigation, `4c` capacités/verrous traduits en `DirectivesNeutres`, `4d` versions SSE, `4e` paramètres d'affichage, `4f` alertes et erreurs) afin que les écrans ne manipulent que la Classe `1` (`VueUtilisateur`).

Aujourd'hui, toutes les écritures des relais de *Mon projet de vie* passent par une de ces fabriques :
- `creerRelaisEcran` et `creerRelaisAction` portent un écran entier, ou une écriture avec clé d'idempotence et révisions ;
- `creerEcriture` porte un geste simple : une écriture à la fois, son attente et son erreur ;
- `creerEcritureParLigne` fait la même chose dans un tableau où chaque ligne s'enregistre seule, comme le budget type ;
- `creerDerniereLecture` ignore une réponse dépassée par une demande plus récente.

Un relais qui doit résoudre les détails d'un refus (la part manquante d'une tâche, un dépassement à autoriser) reçoit le refus d'origine en second argument de `creerEcriture`. La fiche projet garde son propre enchaînement (`project-write-flow.ts`), car une décision y rejoue l'écriture refusée. *(L'ancienne interface `BPM-Astra` a été supprimée.)*

---

## 3. Les 6 uniformisations `U1`–`U6` (`[En place]` — livrées Lots 1–2)

Les **6 uniformisations** identifiées lors de l'audit initial sont **toutes implémentées et verrouillées par tests automatisés** (`api/test/chub-transports-et-u2-u5.test.mjs`, `api/test/chub-interface.test.mjs`, `web/src/app/chub/chub-client.service.spec.ts`) :

### 3.1 `U1` — Effet explicite et zéro fausse écriture sur les lectures `CHUB` (`S5` / `S4`) · `[En place]`
Chaque entrée du catalogue déclare `effet: 'lecture' | 'apercu' | 'mutation' | 'flux' | 'telechargement'`. `ChubClient` applique le jeton `SILENT_WRITE` sur toute lecture/aperçu et le serveur renvoie `x-chub-written: 1` uniquement lorsqu'une mutation a effectivement persisté (`!replayed && written !== false`).

### 3.2 `U2` — Séparation contextuelle des chemins et liste blanche `contexte` (`S4`) · `[En place]`
`separerFluxReponse()` distingue par chemin les codes métier affichables (`interfaces[i].code`, `capAlerts[i].message`) des diagnostics `4f` (`error.code`). Les clés techniques (`requestKey`, `expectedRevision`, `expectedRevisions`) sont réservées à `contexte` et tout doublon contradictoire avec `entree` est rejeté en `400 VALIDATION`.

### 3.3 `U3` — Protection des trois commandes particulières (`S4` / `N3`) · `[En place]`
`CHUB.CYCLE.OUVRIR` conserve son idempotence d'état (`unchanged`), `CHUB.CLOTURE.DECIDER` valide la révision du parcours/point en concurrence, et `CHUB.PROJET.DEPASSEMENTS.FACTURER` accepte et applique une `requestKey` idempotente en transaction.

### 3.4 `U4` — Jeton explicite d'opération sur `CHUB.RECURRENCE.RETABLIR_ECHEANCE` (`S4` / `N2`) · `[En place]`
`CHUB.MOUVEMENTS.LIGNE.DETAIL` expose explicitement `operationId` et `operationRevision` sur chaque entrée `skipped[i]`, vérifiés conjointement avec série et occurrence lors du rétablissement.

### 3.5 `U5` — Contrat unifié `contexte.expectedRevisions` pour commandes multi-objets (`S4` / `N3`) · `[En place]`
`CHUB.VISION.MODIFIER` et `CHUB.TACHE.BUDGET.DECIDER` supportent `contexte.expectedRevisions` dans la même transaction ACID (avec rétrocompatibilité des champs historiques) afin qu'aucune écriture partielle ne passe sur une révision périmée.

### 3.6 `U6` — Remise à zéro atomique de `CHUB.INTERFACE.REINITIALISER` (`S4` / `N0`) · `[En place]`
`resetParameter('chub.interfaceActive')` désactive atomiquement à la fois la surcharge `REG_parameters` et toute sélection directe SQL `M_interfaces.actif = true` (`origin === 'base'`), garantissant le retour immédiat à l'interface standard (`2 = mon-projet-de-vie`, parmi les 6 interfaces `id = 2..7` de `M_interfaces`). Côté Angular, `ChubInterfaceService` expose des noms non ambigus (`interfaceId()` numérique et `interfaceCode()` textuel).

---

# Annexes

## Annexe A — Inventaire des services transverses Plateforme (`N0`–`N2` & `N-1`)

| Service | Strate | Cibles internes (fermées en HTTP direct · exécutées via `CHUB`) | Interactions clés avec `BPM` (`N3`) et `M_` (`S1`) |
| --- | :-: | --- | --- |
| Session & profils (`users`) | `N0` | `/api/auth/*`, `/api/users`, `/api/users/types` (`CHUB.SESSION.*`, `CHUB.PROFILS.*`) | `initialUserBundle` atomique (7 objets dont `openingStock` figé) |
| Bootstrap & Réglages (`administration`) | `N0` | `/api/reglages/*`, `/api/admin/*`, `/api/chub/interface` (`CHUB.INTERFACE.*`, `CHUB.REGLAGES.*`, `CHUB.ADMIN.*`) | Recompilation `@formule`, sync `M_PROC_activer_interface`, SSE global (`userId: null`) |
| Noyau Projets & Tâches (`core`) | `N1` | `PUT /api/{projects,tasks}/:id`, `attach`/`detach` (`CHUB.NOYAU.*`) | Hooks `M_EXT_H_RetourTacheTerminee`, `M_EXT_H_SyncNomBudgetSurProjet`, garde `M_EXT_G_DeplacementTacheFinancee` |
| Calendrier (`calendar`) | `N2` | `GET /api/calendar/:id`, `PUT /api/calendar/:id/preferences` (`CHUB.CALENDRIER.*`) | Lecture pure via `M_VIEW_calendrier` (`M_calendar_preferences`) |
| Navigation (`navigation`) | `N2` | `GET /api/navigation/settings` (`CHUB.NAVIGATION.*`) | Ordre et libellés de menu (`4b`/`4e`), 0 impact comptable |
| Temps réel (`SSE`) | `N-1` | `GET /api/chub/flux` (`CHUB.TEMPS_REEL.ABONNER`) | `LISTEN/NOTIFY`, `buildId`, déduplication `x-client-id`, debounce `250 ms` |
| Exploitation & Forge (`ops-*` · Jambe 2 `:3420`) | `N2` | 6 middlewares transverses `ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-2iam` (98 demandes) + lignes `N2` | Routage Bi-CHUB `:3400` (`x-rjs-jambe`), schémas `"Program"` / `"Operations"`, couplage moteurs autonomes `:3430` (2IAM) et `:3440` (Financement `F_`) |

## Annexe B — Tableau récapitulatif des 6 uniformisations livrées (`U1`–`U6` · `[En place]`)

| Code | Strate | Écart initial | Résolution livrée (`[En place]`) |
| :-: | :-: | --- | --- |
| **U1** | `S5`/`S4` | `POST /api/chub/demande` en lecture vu comme écriture par `dataChangesInterceptor` | `effet` explicite + `SILENT_WRITE` + en-tête `x-chub-written` |
| **U2** | `S4` | `separerFluxReponse` sort `interfaces[i].code` et `capAlerts` en bloc vers `4f` | Projection sensible au chemin + liste blanche `contexte` sans doublon |
| **U3** | `S4`/`N3` | `CYCLE.OUVRIR`, `CLOTURE.DECIDER`, `DEPASSEMENTS.FACTURER` sans verrou/clé | Idempotence d'état `CYCLE.OUVRIR`, révision `CLOTURE.DECIDER`, `requestKey` `DEPASSEMENTS.FACTURER` |
| **U4** | `S4`/`N2` | `RETABLIR_ECHEANCE` attend `skipped[i].revision` (opération) et non récurrence | `operationId` + `operationRevision` explicites depuis `LIGNE.DETAIL` |
| **U5** | `S4`/`N3` | Secondes révisions dans `entree` (`wealthTarget`, `expectedBudgetRevision`) | Unifié sur Classe `3` `contexte.expectedRevisions` dans la même transaction |
| **U6** | `S4`/`N0` | `REINITIALISER` en no-op si `M_interfaces.actif` forcé en SQL (`origin='base'`) | `resetParameter` appelle `M_PROC_activer_interface(NULL)` même si `origin='base'` + `interfaceId`/`interfaceCode` |
