# Bible `CHUB` — Tome 3 : Canal Complet, Services Socle (`N0`–`N2`) & Uniformisations (`S5 ↔ S4 ↔ S3`)

> **Statut** : Ossature normative (Série A · Tome 3/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : **`S5` Coquille & Zone Tampon** ↔ **`S4` Goulet `CHUB`** ↔ **`S3` Services transverses `N0`–`N2`**.

---

## 1. Cartographie complète des échanges d'une interface (étiquetés par strate)

Une interface active chargée dans `/forecast/**` dialogue avec le back-office via **deux canaux complémentaires** :

| Canal | Périmètre exact | Strate cible | État actuel en production (`S5`) | Cible normative |
| --- | --- | :---: | --- | --- |
| **Canal 1 · Bus métier `CHUB`** | **85 demandes uniques** (`3 CHUB.INTERFACE.*` + bijection 100 % sur les **82 routes `BPM` N3**) via `POST /api/chub/demande` + `GET /api/chub/catalogue` + `GET /api/chub/interface` | `S4 → N3` (`bpm`) & `N0` (`administration`) | `ChubClient` prêt et testé (`0` import production) ; MPV et Astra appellent encore `/api/bpm/*` via `BpmApi` | **100 % Présentation pure → Zone Tampon → `ChubClient`** |
| **Canal 2 · Services transverses Plateforme** | Session/Auth (`N0`), Bootstrap/Réglages/RJSF TM (`N0`), Noyau Projets/Tâches (`N1`), Calendrier (`N2`), Navigation (`N2`), Temps réel SSE (`N-1`) | `S5 → N0 / N1 / N2 / N-1` | Consommés directement par la coquille et les contrôleurs (`core/api.service.ts`, `SiteBootstrapService`, `DataChanges`) | Coexistence explicite (**Plateforme coquille** pour `N0`/`N-1` + intégration progressive au bus `CHUB` des mutations métier `N1 core` et `N2 calendar`) |

---

## 2. Inventaire étiqueté des services transverses Socle (`N0`–`N2` & `N-1`)

| Service | Niveau | Routes clés | Flux échangés (`1/2/3/4`) | Interactions critiques avec `BPM` (`N3`) et `M_` (`S1`) |
| --- | :---: | --- | --- | --- |
| **Session & Profils (`users`)** | `N0` | `/api/auth/{status,login,register,logout,logout-all,credentials}`, `/api/users`, `/api/users/types` | Session HttpOnly HMAC-SHA256 (`3` auth), liste profils (`1`/`4a`) | La création utilisateur déclenche la composition atomique **`initialUserBundle`** (7 objets liés incluant `PT_patrimoines.openingStock` figé). |
| **Bootstrap, Réglages & RJSF TM (`administration`)** | `N0` | `/api/reglages/{bootstrap,apparence,mes-droits,preferences*}`, `/api/admin/{parameters,metrics,texts,rights}*`, `/api/chub/interface` | Formats, seuils, listes, textes du fork `x-interface`, droits RBAC (`4c`/`4e`) | Toute mutation `REG_parameters` / `M_formules` recompile sélectivement `@formule`, synchronise `M_interfaces` (`M_PROC_activer_interface`) et émet un **SSE global (`userId: null`)**. |
| **Noyau Projets & Tâches (`core`)** | `N1` | `PUT /api/core/projects/:id`, `PUT /api/core/tasks/:id`, `POST /api/core/tasks/:id/{attach,detach}` | Attributs noyau (`title`, `status`, `plannedHours`, `spentHours`, `projectId`), `expectedRevision` (`3`) | **Lien fort `N1 → M_EXT_`** : `status = 'done'` déclenche **`M_EXT_H_RetourTacheTerminee`** (création auto du revenu sur budget de vie) ; renommer un projet déclenche **`M_EXT_H_SyncNomBudgetSurProjet`** ; déplacer une tâche financée est bloqué par **`M_EXT_G_DeplacementTacheFinancee`**. |
| **Calendrier (`calendar`)** | `N2` | `GET /api/calendar`, `PUT /api/calendar/preferences` | Fenêtre temps + préférences d'affichage (`M_calendar_preferences`) | Lecture pure agrégée via **`M_VIEW_calendrier`** (échéances, fins de cycle, tâches, objectifs). Ne mute aucune donnée métier. |
| **Navigation (`navigation`)** | `N2` | `GET /api/navigation/settings` | Ordre et libellés de menu (`4b`/`4e`) | Pilotage visuel de `sidebar` sans impact comptable. |
| **Temps réel (`SSE`)** | `N-1` | `GET /api/changes` | `ready { revision, buildId }`, `change { revision, userId, clientId, module }`, `resync` (`4d`) | Relai inter-instances PostgreSQL `LISTEN/NOTIFY` (`rjs_changes_<schema>`). L'onglet émetteur ignore son propre `x-client-id` ; les autres onglets rechargent après debounce `250 ms` (ou `visibilitychange`). |

---

## 3. Articulation Zone Tampon (`S5`) & Frontière #1

- **Règle de séparation** : la Présentation pure (`S6`) ne connaît que **Classe `1` (`VueUtilisateur` + `DirectivesNeutres`)** et **Classe `2` (`CollecteUtilisateur`)**. La Zone Tampon (`web/src/app/platform/tampon/`) retient **Classe `4` (`4a`–`4f`)** et produit **Classe `3` (`requestKey`, `expectedRevision(s)`, `x-*`)**.
- **Photographie honnête de l'existant (`S5`)** :
  - Primitives normées prêtes et testées : `creerRelaisEcran`, `creerRelaisAction`, `creerRelaisNavigation`, `traduireErreurTampon`, `champsVisibles`, `projeterDirectivesNeutres`.
  - Adoption réelle encore partielle dans MPV (`4` relais complets sur `> 30` ; `0` import de `platform/tampon/presentation.ts` hors tests ; `BpmApi` direct sur les autres relais ; `bpm-astra` pré-Tampon).

---

## 4. Catalogue fléché des points d'uniformisation cible (Arbitrage Q9)

Ces **6 écarts vérifiés dans le code actuel** sont documentés comme **points d'uniformisation cible** avant généralisation totale du transport `ChubClient` :

| # | Point identifié (`Strate`) | Comportement actuel exact | Uniformisation cible visée |
| :-: | --- | --- | --- |
| **U1** | **Détection écriture sur `POST /api/chub/demande`** (`S5` `dataChangesInterceptor`) | `isApiWrite()` traite tout `POST /api/*` (hors `.../preview`) comme écriture → une **lecture** `ChubClient.lire()` incrémente `DataChanges.version` comme une écriture (risque de boucle de rechargement). | Marquer explicitement les lectures `CHUB` (ou exclure `/api/chub/demande` en lecture via `SILENT_WRITE` / en-tête de méthode logique). |
| **U2** | **Bascule en bloc de `separerFluxReponse()`** (`S4` `shared/moteur/m_flux.mjs`) | Toute clé classée `4a`–`4f` déplace son sous-arbre entier hors de `vueUtilisateur` : `interfaces[i].code` et `capAlerts` sortent en `4f`, forçant certains lecteurs à relire `donnees`. | Distinguer clairement les clés techniques `4f` (`error.code`) des codes métier affichables (`interfaceCode`) ou fournir une projection dédiée dans le Tampon. |
| **U3** | **3 mutations sans `requestKey` ni `expectedRevision`** (`S4` / `N3`) | `CHUB.CYCLE.OUVRIR`, `CHUB.CLOTURE.DECIDER` et `CHUB.PROJET.DEPASSEMENTS.FACTURER` ne portent ni `idempotence: true` ni `revision: true`. | Conserver `CYCLE.OUVRIR` idempotent par nature ; évaluer `expectedRevision` sur `CLOTURE.DECIDER` et `requestKey` sur `DEPASSEMENTS.FACTURER`. |
| **U4** | **Révision non intuitive sur `RECURRENCE.RETABLIR_ECHEANCE`** (`S4` / `N2`) | Attend `expectedRevision` de **l'opération écartée (`skipped[i].revision`)** et non `recurrence.revision`. | Accepter l'identification explicite de l'opération écartée (`operationId`) ou documenter systématiquement le jeton de révision fourni par `LIGNE.DETAIL`. |
| **U5** | **Doubles révisions multi-entités** (`S4` / `N3`) | `VISION.MODIFIER` (`CL_bpm_compositions` + `wealthTarget.expectedRevision` sur `PT_patrimoines`) et `TACHE.BUDGET.DECIDER` (`M_envelope_requests` + `expectedBudgetRevision` sur `MB_budgets`). | Unifier sur le dictionnaire Classe `3` **`expectedRevisions: Record<entityId, number>`** déjà supporté par `DEMARRAGE.EXECUTER`. |
| **U6** | **Repli `REINITIALISER` après activation directe SQL** (`S4` / `N0`) | Si `M_interfaces.actif = true` a été forcé en SQL sans surcharge dans `REG_parameters`, `CHUB.INTERFACE.REINITIALISER` sort en no-op (`written: false`) sans rappeler `M_PROC_activer_interface(NULL)`. | Synchroniser aussi `M_PROC_activer_interface(NULL)` lorsqu'une ligne `M_interfaces` est active avec `origin === 'base'`. |
