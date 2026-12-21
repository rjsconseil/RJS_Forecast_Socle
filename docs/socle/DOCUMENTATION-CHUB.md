# Documentation de Référence `CHUB` (Central HUB) — Architecture, Domaines & Contrat d'Interface

> **Statut** : Référence vivante complète — v1.0 (`protocole: "1.0.0"`, 85 demandes uniques : 3 `CHUB.INTERFACE.*` + bijection 100 % sur les 82 routes de l'application back-office `BPM` N3).
>
> **Usage de ce document** : Cette documentation fleuve est conçue comme **manuel de référence de terrain**. Elle permet à la fois :
> - de **diagnostiquer un appel réel en difficulté** en retrouvant d'un coup d'œil son contexte fonctionnel, ses règles métier, ses tables SQL, ses procédures, ses verrous et ses effets de bord ;
> - d'**implémenter un nouvel écran, une capacité existante ou une nouvelle interface complète** dans la coquille neutre `/forecast` sans jamais deviner le comportement du back-office.
>
> **Documents associés** :
> - [Stratification des couches & cadrage `CHUB`](./ARCHITECTURE-COUCHES-ET-CHUB.md)
> - [Contrat d'Interface `CHUB` — Synthèse V1](./CONTRAT-INTERFACE-CHUB.md)
> - [Manuel technique du Socle Moteur `M_`](./MANUEL-TECHNIQUE-MOTEUR.md)
> - [Spécification des pistons `M_EXT_`](./MOTEUR-M-EXT.md)
> - [Architecture générale du dépôt](../ARCHITECTURE.md)

---

## Sommaire

- [1. Introduction & Contexte architectural des 6 strates](#1-introduction--contexte-architectural-des-6-strates)
- [2. Raison d'être, rôle et mécanique interne de `CHUB`](#2-raison-dêtre-rôle-et-mécanique-interne-de-chub)
  - [2.1 Pourquoi `CHUB` existe (et pourquoi `CHUB ≠ BPM`)](#21-pourquoi-chub-existe-et-pourquoi-chub--bpm)
  - [2.2 L'entonnoir bidirectionnel et les 4 classes de flux](#22-lentonnoir-bidirectionnel-et-les-4-classes-de-flux)
  - [2.3 Table SQL statique `M_interfaces` et sélection par identifiant entier](#23-table-sql-statique-m_interfaces-et-sélection-par-identifiant-entier)
  - [2.4 Coquille neutre `/forecast` & `/forecast/**` et débranchement administrable](#24-coquille-neutre-forecast--forecast-et-débranchement-administrable)
  - [2.5 Le bus d'exécution unifié (`GET /api/chub/catalogue`, `POST /api/chub/demande`, `ChubClient`)](#25-le-bus-dexécution-unifié-get-apichubcatalogue-post-apichubdemande-chubclient)
  - [2.6 Garde-fou statique `controle:chub`](#26-garde-fou-statique-controlechub)
  - [2.7 Guide de terrain : diagnostiquer un appel ou implémenter un écran](#27-guide-de-terrain--diagnostiquer-un-appel-ou-implémenter-un-écran)
- [3. Domaine 0 — Branchement d'Interface, Coquille neutre & Débranchement](#3-domaine-0--branchement-dinterface-coquille-neutre--débranchement)
- [4. Domaine 1 — Initialisation, Préparation & Composition (`BPM`)](#4-domaine-1--initialisation-préparation--composition-bpm)
- [5. Domaine 2 — Cycle, Horloge & Périodes (`BPM`)](#5-domaine-2--cycle-horloge--périodes-bpm)
- [6. Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo (`BPM`)](#6-domaine-3--pilotage-tableau-de-bord-chiffres--météo-bpm)
- [7. Domaine 4 — Mouvements, Registre, Échéances & Budget type (`BPM`)](#7-domaine-4--mouvements-registre-échéances--budget-type-bpm)
- [8. Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences (`BPM`)](#8-domaine-5--saisie--cycle-de-vie-des-opérations-et-récurrences-bpm)
- [9. Domaine 6 — Postes & Plafonds de dépenses (`BPM`)](#9-domaine-6--postes--plafonds-de-dépenses-bpm)
- [10. Domaine 7 — Clôture de cycle & Bilans historiques (`BPM`)](#10-domaine-7--clôture-de-cycle--bilans-historiques-bpm)
- [11. Domaine 8 — Patrimoine, Vision, Projection & Objectifs datés (`BPM`)](#11-domaine-8--patrimoine-vision-projection--objectifs-datés-bpm)
- [12. Domaine 9 — Projets de la vie, Tâches & Financement (`BPM`)](#12-domaine-9--projets-de-la-vie-tâches--financement-bpm)
- [Annexe 1 — Tableau Complet du Contrat d'Interface `CHUB` (85 appels & exemples concrets)](#annexe-1--tableau-complet-du-contrat-dinterface-chub-85-appels--exemples-concrets)
- [Annexe 2 — Appels transverses Socle (`N0`–`N2`) consommés par une Interface active](#annexe-2--appels-transverses-socle-n0n2-consommés-par-une-interface-active)
- [Annexe 3 — Les 22 capacités Back-Office `BPM` prêtes mais non encore exposées dans « Mon projet de vie »](#annexe-3--les-22-capacités-back-office-bpm-prêtes-mais-non-encore-exposées-dans--mon-projet-de-vie-)

---

## 1. Introduction & Contexte architectural des 6 strates

L'architecture de **RJS Forecast** repose sur une séparation rigoureuse en **6 strates** afin d'éviter toute confusion entre le moteur de calcul, les règles métier back-office, le canal d'échange et l'interface visuelle présentée à l'utilisateur :

```mermaid
flowchart TB
  subgraph EXT["Strate 6 — Interfaces actives (Habitacle & Design extérieur)"]
    IF2["id = 2 · Mon projet de vie (/mon-projet-de-vie)"]
    IF1["id = 1 · BPM-Astra (/bpm-astra · standard)"]
    IFX["id = 3..N · Futures interfaces"]
  end

  subgraph SHELL["Strate 5 — Coquille neutre (/forecast & /forecast/**)"]
    HOST["ForecastHostPage + forecastMatcher\n(0 nom d'interface codé en dur)"]
    CLIENT["ChubClient (Angular) + Gardes chubInterfaceGuard / chubMiddlewareGuard"]
  end

  subgraph CHUB["Strate 4 — CHUB (Central HUB · Goulet d'étranglement)"]
    IF_API["GET /api/chub/interface (lecture live M_interfaces < 1 ms)"]
    CAT_API["GET /api/chub/catalogue (85 demandes exécutables)"]
    BUS["POST /api/chub/demande (m_chub_bus.mjs + chub-catalogue.mjs)\nClasse 2+3 Entrant ↔ Classe 1+4 Sortant"]
  end

  subgraph BO["Strate 3 — Modules Back-Office (N0 → N3 · api/src/modules/)"]
    N3["N3 · BPM (100 % back-office : 82 routes métier)"]
    N2["N2 · Middlewares : budget, patrimoine, financement, cycle, calendar, navigation, applications"]
    N1["N1 · Noyau transverse : core (projets & tâches racines)"]
    N0["N0 · Socle système : users, administration, object-management"]
    N3 --> N2 --> N1 --> N0
  end

  subgraph JS["Strate 2 — Enveloppe JS Moteur (N-1 · api/src/moteur/ & shared/moteur/)"]
    MJS["m_om.mjs · m_sgbd.mjs · m_http.mjs · m_chub.mjs · m_chub_bus.mjs\nPistons M_EXT_{C|G|H|T|L}_* · Cache LRU · SSE · Garde P1–P6"]
  end

  subgraph SQL["Strate 1 — Cœur SQL M_ (PostgreSQL installé)"]
    PG["Tables M_* (dont M_interfaces, M_envelopes, M_closures, M_snapshots, M_versions)\nM_FUNC_* · M_PROC_* (dont M_PROC_activer_interface) · M_EXT_{0..2}_* · @formule · PROC_*"]
  end

  EXT <--> SHELL
  SHELL <-->|"Canal unique normalisé"| CHUB
  CHUB <-->|"Routage 1-pour-1 + droits + lots SQL"| BO
  BO <-->|"Commandes OM & lectures nommées"| JS
  JS <-->|"Transactions atomiques & curseurs pré-planifiés"| SQL
```

| Strate | Nom officiel | Rôle exact | Emplacement principal |
| :---: | --- | --- | --- |
| **1** | **Cœur SQL `M_`** | Stockage partitionné par `user_id`, contraintes natives (`CHECK`, FK composites `DEFERRABLE`, index uniques), majorité des calculs back-office (`PROC_*`, `@formule`, pistons `M_EXT_{0..2}_*`, `M_snapshots`, invalidation `M_versions` O(1)), et table statique **`M_interfaces`**. | [`base-de-donnees/moteur/`](../../base-de-donnees/moteur/), [`base-de-donnees/objets/`](../../base-de-donnees/objets/) |
| **2** | **Enveloppe JS Moteur (`N-1`)** | Enrobe le Cœur SQL : installation/migrations sans perte, gestionnaire de partitions/lots SQL, Object Management (`m_om.mjs`), pistons JS `M_EXT_{C|G|H|T|L}_*`, couche HTTP/SSE (`m_http.mjs`), registre `m_chub.mjs` et bus générique `m_chub_bus.mjs`. **100 % agnostique des noms d'interfaces et du métier produit**. | [`api/src/moteur/`](../../api/src/moteur/), [`shared/moteur/`](../../shared/moteur/) |
| **3** | **Modules Back-Office (`N0`–`N3`)** | Couche fonctionnelle et métier : socle système `N0` (`users`, `administration`, `object-management`), noyau `N1` (`core`), middlewares `N2` (`budget`, `patrimoine`, `financement`, `cycle`, `calendar`, `navigation`, `applications`) et l'application **`BPM` (`N3`)**, 100 % back-office. | [`api/src/modules/`](../../api/src/modules/) |
| **4** | **`CHUB` (Central HUB)** | **Goulet d'étranglement bidirectionnel** entre le back-office et l'interface active : catalogue exécutable des 85 demandes (`chub-catalogue.mjs`), résolution d'interface (`GET /api/chub/interface`), exécution unifiée (`POST /api/chub/demande`), séparation des 4 classes de flux. | [`api/src/produit/chub-catalogue.mjs`](../../api/src/produit/chub-catalogue.mjs), [`api/src/produit/chub-interfaces.mjs`](../../api/src/produit/chub-interfaces.mjs), [`api/src/moteur/m_services/m_chub_bus.mjs`](../../api/src/moteur/m_services/m_chub_bus.mjs) |
| **5** | **Coquille neutre (`/forecast`)** | Porte d'entrée unique de l'application (`ForecastHostPage`, `forecastMatcher`, `ChubClient`, `chubInterfaceGuard`, `chubMiddlewareGuard`). Ne connaît aucun nom d'interface en dur et charge dynamiquement l'interface active désignée par la base. | [`web/src/app/chub/`](../../web/src/app/chub/), [`web/src/app/core/chub-interface.ts`](../../web/src/app/core/chub-interface.ts) |
| **6** | **Interfaces actives (Habitacle)** | Expériences utilisateur complètes, totalement découplées de `BPM` : **`id = 1` (`bpm-astra`, standard)** et **`id = 2` (`mon-projet-de-vie`, spécifique)** — et demain toute interface `id = 3..N`. | [`web/src/app/mon-projet-de-vie/`](../../web/src/app/mon-projet-de-vie/), [`web/src/app/astra/`](../../web/src/app/astra/) |

---

## 2. Raison d'être, rôle et mécanique interne de `CHUB`

### 2.1 Pourquoi `CHUB` existe (et pourquoi `CHUB ≠ BPM`)

Dans la genèse du projet, le terme « BPM » désignait à la fois l'application back-office `N3` (qui réunit Budget Management et Patrimoine Management) et le canal reliant le serveur aux écrans. Cette confusion présentait deux risques majeurs à mesure que le site évolue vers plusieurs interfaces (et demain plusieurs applications `N3`) :

1. **Couplage direct des écrans aux routes internes** : une interface qui appelle directement des URLs `GET /api/bpm/...` ou qui embarque le nom d'une autre interface s'enracine dans l'organisation interne du back-office.
2. **Impossibilité de brancher / débrancher proprement une interface** : tant que le portail d'accueil liste simultanément plusieurs interfaces et vues techniques de test middleware, le poste ne dispose pas d'une porte d'entrée unique et neutre pilotable par un simple paramètre en base.

**`CHUB` (Central HUB)** résout définitivement ce couplage en imposant une **architecture en sablier / entonnoir** :
- **Côté large (Back-Office)** : `CHUB` sait router chaque demande vers l'acteur compétent — aujourd'hui l'unique application `N3` (`BPM`) et l'administration `CHUB`, demain d'autres applications `N3` sans jamais changer le protocole côté interface.
- **Côté étroit (Goulet d'étranglement)** : `CHUB` ne branche **qu'une seule interface active** à la fois, chargée par la **coquille neutre `/forecast`**, et impose un **langage unique normalisé** dans chaque sens.

### 2.2 L'entonnoir bidirectionnel et les 4 classes de flux

Toute donnée traversant `CHUB` appartient strictement à l'une des **4 classes** définies dans [`shared/moteur/m_flux.mjs`](../../shared/moteur/m_flux.mjs) :

| Sens | Classe | Nom | Contenu & responsabilité |
| --- | :---: | --- | --- |
| **Interface → CHUB → Back-Office** | **Classe 2** | `CollecteUtilisateur` (`entree`) | Données métier saisies ou choisies par l'utilisateur (montant, date, poste, filtres, décision). **Seul objet produit par un composant visuel.** |
| **Interface → CHUB → Back-Office** | **Classe 3** | `ContexteTechniqueEntrant` (`contexte`) | `requestKey` (idempotence SHA-256), `expectedRevision` / `expectedRevisions` (verrouillage optimiste), en-têtes `x-interface`, `x-client-id`, `x-request-id`. **Injecté par `ChubClient` / couche tampon, jamais par un écran.** |
| **Back-Office → CHUB → Interface** | **Classe 1** | `VueUtilisateur` (`vueUtilisateur`) | Projection métier affichable à l'utilisateur (libellés, montants, chiffres calculés, listes filtrées, messages lisibles). |
| **Back-Office → CHUB → Interface** | **Classe 4** | `PilotageInterface` (`pilotage`, sous-classes `4a`–`4f`) | Méta-informations techniques séparées par `separerFluxReponse()` : **`4a`** identités/révisions (`id`, `revision`, `replayed`), **`4b`** cibles sémantiques neutres (`target`, `SemanticTarget`), **`4c`** capacités/verrous (`canClose`, `actions`, `lock`), **`4d`** temps réel (`buildId`, `sse`), **`4e`** paramétrage (`parameter`, `origin`), **`4f`** alertes/erreurs (`capAlerts`, `error`, `checks`). |

> **Règle d'unicité `1 Donnée / Jeu de données = 1 Demande unique`** : chaque intention métier porte un code stable `CHUB.<DOMAINE>.<ACTION>`. Lorsqu'une même demande accepte plusieurs formes d'entrée (ex. `CHUB.ENTREE.CREER` ponctuelle prévue, ponctuelle réglée, financée sur tâche, ou récurrente), toutes ses variations sont recensées dans l'[Annexe 1](#annexe-1--tableau-complet-du-contrat-dinterface-chub-85-appels--exemples-concrets).

### 2.3 Table SQL statique `M_interfaces` et sélection par identifiant entier

Le choix de l'interface active est porté directement dans le **Cœur SQL (`M_`)** par la table statique **`"M_interfaces"`** ([`base-de-donnees/moteur/m_tables.mjs`](../../base-de-donnees/moteur/m_tables.mjs)) :

```sql
CREATE TABLE "M_interfaces" (
  id integer PRIMARY KEY CHECK (id >= 1),
  code text NOT NULL UNIQUE,
  libelle text NOT NULL,
  role text NOT NULL CHECK (role IN ('standard', 'specifique')),
  "basePath" text NOT NULL,
  description text NOT NULL DEFAULT '',
  actif boolean NOT NULL DEFAULT false,
  parametres jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "M_interfaces_un_seul_actif_uniq"
  ON "M_interfaces" ((1))
  WHERE actif;
```

**Garanties natives en base PostgreSQL :**
1. **Identifiant entier positif simple (`1..2 147 483 647`)** : `1 = bpm-astra` (`standard`), `2 = mon-projet-de-vie` (`specifique`), extensible jusqu'au maximum du type `integer` sans aucune migration de schéma.
2. **Champ booléen `actif` à `false` (`0`) par défaut** + **index unique partiel `"M_interfaces_un_seul_actif_uniq"`** : PostgreSQL interdit physiquement qu'il y ait deux interfaces actives simultanément dans la table.
3. **Colonne `parametres jsonb`** : déjà présente pour porter des paramètres propres à chaque interface (ex. options visuelles, drapeaux de fonctionnalités) sans altérer le schéma.
4. **Survie aux migrations** : `M_interfaces` est inscrite dans `aReprendre` ([`base-de-donnees/moteur/m_recharger.mjs`](../../base-de-donnees/moteur/m_recharger.mjs)), garantissant que le choix d'interface `actif` et ses `parametres` survivent intégralement à toutes les mises à jour de base (`npm run base:mettre-a-jour` / `livrer:deployer`).
5. **Repli garanti sur l'interface standard (`id = 1`)** : si toutes les lignes ont `actif = false`, `"M_FUNC_interface_active"()` et `chubInterfaceOf()` résolvent automatiquement `id = 1` (`bpm-astra`).

**Deux façons équivalentes de basculer l'interface active (prise en compte immédiate, 0 redémarrage) :**

1. **Directement en base PostgreSQL (1 commande)** :
   ```sql
   -- Méthode atomique recommandée (désactive l'ancienne, active la nouvelle, valide l'existence) :
   CALL "M_PROC_activer_interface"(2);      -- Active « Mon projet de vie » (id = 2)
   CALL "M_PROC_activer_interface"(1);      -- Active « BPM-Astra » (id = 1)
   CALL "M_PROC_activer_interface"(NULL);   -- Remet tout à false → repli sur id = 1 (standard)

   -- Contrôle immédiat en SQL :
   SELECT * FROM "M_FUNC_interface_active"();
   SELECT id, code, libelle, role, actif, parametres FROM "M_interfaces" ORDER BY id;
   ```
   Parce que `GET /api/chub/interface` exécute `readChubInterfaces()` directement en base (< 1 ms, sans cache mémoire stale), un simple `CALL "M_PROC_activer_interface"(2)` prend effet dès le prochain chargement de `/forecast` !
2. **Depuis l'interface d'Administration du site** :
   - Ouvrir **Réglages › Paramètres du site › Interface active (CHUB)** → choisir **`1 · BPM-Astra`** ou **`2 · Mon projet de vie`** et cliquer sur **Enregistrer**.
   - L'écriture dans `REG_parameters` (`chub.interfaceActive`) déclenche l'écriture dérivée **`requetesSyncChubInterface`** ([`api/src/moteur/m_reglages/m_chub.mjs`](../../api/src/moteur/m_reglages/m_chub.mjs)) **dans la même transaction PostgreSQL `BEGIN ... COMMIT`**, qui appelle `CALL "M_PROC_activer_interface"($1)` : la table `M_interfaces` et le journal des réglages restent toujours rigoureusement synchronisés.

**Priorité de résolution dans `chubInterfaceOf()`** :
1. Ligne `M_interfaces` avec `actif = true` (priorité absolue : source de vérité directe en base → `origin: 'base'` ou `'administration'` si aligné avec `REG_parameters`).
2. À défaut (toutes les lignes à `false`), valeur administrée de `chub.interfaceActive` si présente.
3. À défaut, interface standard (`role = 'standard'`, `id = 1`, `bpm-astra`, `origin: 'défaut du code'`).

### 2.4 Coquille neutre `/forecast` & `/forecast/**` et débranchement administrable

- **Porte d'entrée unique** : sur `/modules` et dans le menu « Tous les modules », le site n'affiche plus de liens concurrents vers « BPM-Astra » et « Mon projet de vie », mais une unique carte **« RJS Forecast »** pointant vers **`/forecast`**.
- **Sous-chemins sémantiques neutres (`/forecast/**`)** : capturés par `forecastMatcher` ([`web/src/app/chub/chub-route.guard.ts`](../../web/src/app/chub/chub-route.guard.ts)) et résolus par `ForecastHostPage` via `ChubInterfaceService.loadAndResolveSubPath(...)` en utilisant le `resolveTarget` de l'interface active (ex. `/forecast/bilans?period=2026-11` → `/mon-projet-de-vie/bilans?period=2026-11` ou `/bpm-astra/bilans?period=2026-11` selon `M_interfaces`, `/forecast/projets/prj_42` → `/mon-projet-de-vie/projets/prj_42`). **Zéro nom d'interface n'est codé en dur dans `web/src/app/chub/` ni dans `chub-interface.ts`.**
- **Débranchement administrable en 2 interrupteurs booléens** (dans **Réglages › Paramètres du site › Interface active (CHUB)**) :
  - `chub.verrouillerInterfacesInactives` (défaut `false`) : activé (`true`), `chubInterfaceGuard` redirige automatiquement tout accès direct à une interface non active (ex. `/bpm-astra/*` lorsque `id = 2` est active) vers `/forecast`.
  - `chub.exposerVuesMiddleware` (défaut `true`) : désactivé (`false`), masque les cartes de recette des middlewares `N2` (Budget, Patrimoine) sur `/modules` et dans la barre latérale, et `chubMiddlewareGuard` redirige `/socle/budget`, `/socle/patrimoine` et `/socle/cycle` vers `/forecast`.

### 2.5 Le bus d'exécution unifié (`GET /api/chub/catalogue`, `POST /api/chub/demande`, `ChubClient`)

En complément de la compatibilité descendante des routes REST existantes, `CHUB` expose un **bus d'exécution unifié** câblé dans [`api/src/moteur/m_services/m_http.mjs`](../../api/src/moteur/m_services/m_http.mjs) :

- **`GET /api/chub/catalogue`** : retourne le catalogue déclaratif vivant des 85 demandes exécutables (`protocole`, `total`, `parDomaine`, `parExposition`, `demandes[]` avec `disponible: true`).
- **`POST /api/chub/demande`** : point d'entrée unique recevant `{ demande, entree?, contexte? }`.

**Cinématique exacte d'un appel `POST /api/chub/demande` :**
1. **Garde HTTP / CSRF / Host** (`checkRequest`) : identique aux routes directes (`application/json`, `Host` autorisé, protection cross-site).
2. **Résolution d'identité** (`contextOf`) : session cookie HttpOnly / Bearer en mode `required`, ou `x-user-id` en mode `local`.
3. **Anti-énumération non authentifiée** : si `authMode = 'required'` et absence de session, seules les demandes visant une `PUBLIC_PATHS` (ex. `CHUB.INTERFACE.RESOUDRE`) passent ; toute autre demande (y compris inconnue) retourne immédiatement `401 AUTH_REQUIRED`.
4. **Traduction (`chubBus.resoudre`)** : vérifie l'existence de `demande` dans `CHUB_CATALOGUE`, extrait et valide les paramètres de chemin (`:id`, `:key`, `:ref`, `:periodKey`, `:taskId` avec support des alias métier comme `budgetId`, `coreProjectId`, `recurrenceId`, `requestId`), construit `query` (pour `GET`) ou `body` fusionnant Classe 2 (`entree`) + Classe 3 (`contexte`) (pour `POST`/`PUT`).
5. **Contrôle de droits cible (`guard` + `checkAdminRights`)** : applique rigoureusement les mêmes gardes d'administration et droits par famille de réglages (`m_droits.mjs`) que la route cible directe — **zéro contournement possible par le bus**.
6. **Exécution en partition & lots SQL exacts** : ouvre la partition utilisateur (`store.within(ctx.userId, ..., { screens: entry.methode === 'GET' && targetPath })` ou `withinSystem` pour les routes publiques), applique le fork de textes de l'en-tête `x-interface` (`dansLInterface`) et invoque `entry.cible.handler(...)`.
7. **Diffusion temps réel (SSE)** : pour toute mutation ayant fait progresser la révision de la partition utilisateur ou de la partition système, publie l'événement sur `/api/changes` (+ `LISTEN/NOTIFY` PostgreSQL multi-instances).
8. **Projection normalisée (`chubBus.projeter`)** : renvoie `{ protocole: "1.0.0", demande, domaine, acteur, exposition, vueUtilisateur, pilotage, donnees }` (statut `201` si création effective `replayed === false`, sinon `200`).

Côté Angular, le service injectable **`ChubClient`** ([`web/src/app/chub/chub-client.service.ts`](../../web/src/app/chub/chub-client.service.ts)) encapsule le bus :
```ts
const chub = inject(ChubClient);
// Lecture typée (retourne directement `donnees`) :
const dashboard = await chub.lire<Dashboard>('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { period: '2026-12' });
// Écriture mutante (injecte automatiquement `requestKey` Classe 3 + renvoie vueUtilisateur & pilotage) :
const res = await chub.executer('CHUB.ENTREE.CREER', {
  direction: 'charge', label: 'Courses', amount: 42.5, date: '2026-12-10', costCenterRef: 'std:divers', status: 'realized',
});
```

### 2.6 Garde-fou statique `controle:chub`

Le script [`scripts/controle-chub.mjs`](../../scripts/controle-chub.mjs) (`npm run controle:chub -- --verifier`, intégré dans `npm run check` et `npm run livrer:certifier`) vérifie mécaniquement sans ouvrir PostgreSQL :
1. **Intégrité de `CHUB_INTERFACES`** : identifiants entiers positifs uniques (`1..N`), `actif: false` par défaut, exactement 1 interface `'standard'` alignée sur `CHUB_STANDARD_INTERFACE_ID`.
2. **Bijection 100 % `CHUB_CATALOGUE ↔ BPM (N3)`** : toute route ajoutée ou supprimée dans `api/src/modules/bpm/routes.mjs` qui ne serait pas reflétée dans `api/src/produit/chub-catalogue.mjs` bloque immédiatement la CI.
3. **Neutralité absolue de la coquille front** : interdit toute occurrence d'un code d'interface (`bpm-astra`, `mon-projet-de-vie`) ou tout import direct vers `astra/`, `mon-projet-de-vie/` ou `bpm/` dans `web/src/app/chub/` et `web/src/app/core/chub-interface.ts`.

### 2.7 Guide de terrain : diagnostiquer un appel ou implémenter un écran

**Cas A — Diagnostiquer un appel qui échoue ou renvoie un chiffre inattendu en production :**
1. Repérer le code `demande` (ou la route HTTP) dans l'[Annexe 1](#annexe-1--tableau-complet-du-contrat-dinterface-chub-85-appels--exemples-concrets) et ouvrir la section du domaine correspondant ci-dessous (Sections 3 à 12).
2. Identifier le code d'erreur HTTP :
   - `400 VALIDATION` : champ manquant, type invalide, date hors format `YYYY-MM-DD`, montant `<= 0` ou paramètre de chemin absent.
   - `401 AUTH_REQUIRED` : session expirée ou absente en `SOCLE_AUTH=required`.
   - `403 FORBIDDEN` / `FORBIDDEN_BY_RULE` : droit de famille de réglages insuffisant, verrou du cycle suivant actif (`bpm.verrouCycleSuivant`), cycle déjà clos, projet abandonné ou champ figé.
   - `404 NOT_FOUND` / `REFERENCE_NOT_FOUND` : identifiant inexistant ou appartenant à une autre partition `user_id` (isolation multi-tenant P4).
   - `409 STALE_VERSION` / `CONFLICT` : écriture concurrente (révision optimiste `expectedRevision` dépassée) ou `requestKey` réutilisée avec un corps différent.
3. Pour un écart de calcul sur une lecture : consulter les lots SQL indiqués dans la section du domaine, vérifier l'empreinte de cache dans `"M_resultats"` / `"M_versions"`, et contrôler si la période est close (`M_snapshots`, mode **Live-or-Frozen**).

**Cas B — Implémenter un nouvel écran ou exposer une des 22 capacités prêtes :**
1. Vérifier dans l'[Annexe 3](#annexe-3--les-22-capacités-back-office-bpm-prêtes-mais-non-encore-exposées-dans--mon-projet-de-vie-) et la section du domaine que la demande existe déjà côté `CHUB`.
2. Appeler `ChubClient.lire(...)` ou `ChubClient.executer(...)` en respectant la discipline des 4 classes (le composant ne fournit que la Classe 2 ; le tampon/service conserve la Classe 3 `expectedRevision` et consomme la Classe 4 `pilotage`).
3. Si une nouvelle route `BPM` doit être ajoutée côté back-office : l'ajouter dans `api/src/modules/bpm/routes.mjs`, déclarer sa demande unique dans `api/src/produit/chub-catalogue.mjs`, mettre à jour l'Annexe 1 et lancer `npm run controle:chub -- --verifier && npm run contrat -- --maj`.

---

## 3. Domaine 0 — Branchement d'Interface, Coquille neutre & Débranchement

**Demandes couvertes (3)** : `CHUB.INTERFACE.RESOUDRE`, `CHUB.INTERFACE.CONFIGURER`, `CHUB.INTERFACE.REINITIALISER` (plus les routes système du bus `GET /api/chub/catalogue` et `POST /api/chub/demande`).

### Tenants et aboutissants fonctionnels
- **Point d'entrée unique neutre** : l'utilisateur clique toujours sur **« RJS Forecast »** (`/forecast`) sans avoir à connaître le nom interne de l'interface active. Le site ouvre automatiquement l'interface choisie pour l'installation (en exploitation locale sur le Mac : **`id = 2` · « Mon projet de vie »** ; sur une installation vierge sans réglage : **`id = 1` · « BPM-Astra »**, l'interface standard de référence).
- **Changement d'interface à chaud** : l'administrateur peut basculer entre `1` et `2` (ou toute future interface `3..N`) depuis **Réglages › Paramètres du site › Interface active (CHUB)** ou en une seule ligne SQL. Le changement prend effet dès la navigation suivante vers `/forecast`, sans redémarrage serveur et sans perte de données utilisateur (toutes les interfaces lisent et écrivent le même back-office `BPM`).
- **Débranchement complet des interfaces inactives et vues middleware** : en activant `chub.verrouillerInterfacesInactives = true`, un favori pointant vers l'interface inactive renvoie proprement sur `/forecast`. En désactivant `chub.exposerVuesMiddleware = false`, les écrans techniques de recette des middlewares N2 disparaissent du portail et du routage.
- **Cas limites** : si la base est vierge ou si toutes les lignes de `M_interfaces` valent `actif = false`, le back-office garantit le repli vers `id = 1` (`bpm-astra`). Si le serveur est momentanément injoignable lors du chargement de `/forecast`, le service Angular se replie également vers l'interface déclarée `role: 'standard'`.

### Contexte technique complet
- **Tables & objets SQL** : `"M_interfaces"` (table statique `id integer PK >= 1`, `actif boolean DEFAULT false`, index unique partiel `"M_interfaces_un_seul_actif_uniq"`), `"M_FUNC_interface_active"()`, `"M_PROC_activer_interface"(p_id integer)`, `"REG_parameters"` (`chub.interfaceActive`, `chub.verrouillerInterfacesInactives`, `chub.exposerVuesMiddleware`).
- **Enveloppe JS & Administration** : [`api/src/moteur/m_reglages/m_chub.mjs`](../../api/src/moteur/m_reglages/m_chub.mjs), [`api/src/moteur/m_stockage/m_sgbd.mjs`](../../api/src/moteur/m_stockage/m_sgbd.mjs) (`readChubInterfaces`, `syncChubInterfaceActive`), [`api/src/moteur/m_index.mjs`](../../api/src/moteur/m_index.mjs) (`ecrituresDerivees.push(requetesSyncChubInterface)`), [`api/src/modules/administration/index.mjs`](../../api/src/modules/administration/index.mjs) (`chubInterface`, inclus dans `GET /api/reglages/bootstrap`).
- **Sécurité & performance** : `GET /api/chub/interface` figure dans `PUBLIC_PATHS` (`m_http.mjs`), s'exécute sur `withinSystem` (zéro `fullMode`, conforme `SEC-01`) et réalise une unique requête SQL < 1 ms. Les mutations (`CONFIGURER`, `REINITIALISER`) passent par `PUT/POST /api/admin/parameters/chub.interfaceActive`, exigibles en droit famille `parametres` niveau `regler`, avec verrouillage optimiste `expectedRevision` et diffusion SSE globale (`userId: null`).
- **Vigilance** : si on modifie directement `M_interfaces` par `UPDATE` brut sans passer par `"M_PROC_activer_interface"`, il faut toujours désactiver l'ancienne ligne avant d'activer la nouvelle dans la même transaction (`UPDATE "M_interfaces" SET actif = (id = 2)` peut déclencher la contrainte unique selon l'ordre d'évaluation des lignes ; utiliser **`CALL "M_PROC_activer_interface"(2)`** qui désactive d'abord puis active de façon atomique).

---

## 4. Domaine 1 — Initialisation, Préparation & Composition (`BPM`)

**Demandes couvertes (4)** : `CHUB.COMPOSITION.PREPARATION.LIRE` (`BO-BPM`), `CHUB.COMPOSITION.PREPARER` (`BO-BPM`), `CHUB.DEMARRAGE.PROFIL.LIRE` (`MPV + Astra`), `CHUB.DEMARRAGE.EXECUTER` (`BO-BPM`).

### Tenants et aboutissants fonctionnels
- **Composition initiale d'un profil (le « triplet BPM »)** : dans RJS Forecast, un utilisateur actif dispose toujours d'une composition cohérente réunissant : un projet noyau racine (`MP_core_projects`), un Budget principal « Projet de vie » (`MB_budgets`, `role = 'life'`), un Patrimoine (`PT_patrimoines`), une composition `CL_bpm_compositions` et une liaison de cycle `M_cycle_links`. Normalement, la création du profil (`POST /api/users` ou `POST /api/auth/register`) fabrique tout en une seule transaction via la composition `initialUserBundle`.
- **Diagnostic et réparation sans perte** : si un profil existe sans toutes ses briques (ex. création hors BPM ou reprise de données), `CHUB.COMPOSITION.PREPARATION.LIRE` diagnostique précisément l'état (`ready`, `missing`, `inconsistent`) et `CHUB.COMPOSITION.PREPARER` crée exclusivement les pièces manquantes sans jamais écraser l'existant. Si des doublons existent (`inconsistent`), la commande refuse d'écrire plutôt que de corrompre la partition.
- **Assistant de démarrage atomique (`CHUB.DEMARRAGE.EXECUTER`)** : permet en une seule validation atomique et idempotente soit de configurer tout le projet de vie (`mode: 'principal'` : nom, patrimoine de départ, ancrage de cycle, postes personnalisés, lignes du budget type, plafonds, vision, objectifs datés), soit de créer une branche complète de projet de la vie (`mode: 'branch'` : projet, tâches, postes, premières lignes, plafonds).
- **Cas limites fréquents** :
  - Dès qu'au moins une période a été clôturée (`closedPeriods > 0`), la configuration du cycle est gelée : `CHUB.DEMARRAGE.PROFIL.LIRE` expose cet état pour verrouiller les champs d'ancrage côté UI.
  - Les champs figés (`openingStock`, `openingDate`) ne peuvent plus être modifiés librement après initialisation : toute correction ultérieure passe par la procédure tracée d'administration (`/api/admin/champs-figes/:champ/corriger`).

### Contexte technique complet
- **Tables SQL touchées** : `SY_users`, `MP_core_projects`, `MP_tasks`, `MB_budgets`, `MB_cost_centers`, `M_budget_caps`, `MQ_operations`, `MQ_recurrences`, `PT_patrimoines`, `PT_life_goals`, `CL_bpm_compositions`, `M_cycle_links`, `M_cycles`.
- **Lectures SQL consommées** : `periodes` (`PROC_CL_periodes`), `monthly` (`PROC_MB_lot`).
- **Mécanique OM** : `prepareComposition` et `setupProject` utilisent `om.command(..., { creation: true })` avec reçu d'idempotence (`requestKey` + empreinte SHA-256 dans `M_creation_requests`). `setupProject` valide en outre une map `expectedRevisions` (`{ [objectId]: revision }`) sur tous les objets existants qu'il met à jour (protection anti-écrasement `ARCH-03`).
- **Références temporaires `new:<tempRef>`** : dans `CHUB.DEMARRAGE.EXECUTER`, les postes personnalisés créés dans `customCenters` peuvent être référencés immédiatement dans `entries[]` et `caps{}` au sein du même payload via `new:<tempRef>`, résolus en identifiants `cc_*` réels au cours de la transaction unique.
- **Points de vigilance** : les lignes de `entries[]` portant déjà un `recurrenceId` mettent à jour la récurrence existante plutôt que de créer des doublons.

---

## 5. Domaine 2 — Cycle, Horloge & Périodes (`BPM`)

**Demandes couvertes (5)** : `CHUB.CYCLE.HORLOGE.LIRE` (`BO-BPM`), `CHUB.CYCLE.OUVRIR` (`MPV + Astra`), `CHUB.CYCLE.CONFIGURER` (`MPV + Astra`), `CHUB.CYCLE.PERIODES.LISTER` (`BO-BPM`), `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE` (`BO-BPM`).

### Tenants et aboutissants fonctionnels
- **Modèle de cycle mensuel glissant** : le budget de vie est découpé en périodes mensuelles ancrées sur un jour du mois `anchorDay` (`1..28`) à partir d'une `startDate`. Par exemple, avec `anchorDay = 25`, la période `2026-12` court du `25 novembre` au `24 décembre` (ou du `25 décembre` au `24 janvier` selon la convention de `cycle/periods.mjs`). Chaque période ouverte porte un identifiant comptable lisible unique `idCycle` (`DEC26_00002`, `NOV26_00001`).
- **Trois phases d'horloge (`phase`)** :
  - `to_configure` : aucun cycle actif (`anchorDay = null`).
  - `running` : le cycle courant est ouvert et aucun cycle antérieur n'attend sa clôture.
  - `to_close` : au moins un cycle terminé antérieur reste ouvert ; la période prioritaire (`period`) devient ce cycle à clôturer (`firstOpen`), distinct de la période calendaire courante (`current`).
- **Verrou du cycle suivant (`bpm.verrouCycleSuivant`)** : tant qu'un cycle terminé n'est pas clôturé (`phase = 'to_close'`), si le verrou est actif (défaut `true`), les écritures datées dans les cycles suivants sont refusées (`FORBIDDEN_BY_RULE`) afin d'empêcher les dérives comptables avant clôture.
- **Gel définitif après première clôture** : dès qu'une ligne existe dans `M_closures`, `CHUB.CYCLE.CONFIGURER` interdit de changer `anchorDay`, `startDate` ou de désactiver le cycle (`assertCycleChange`).

### Contexte technique complet
- **Tables SQL** : `M_cycle_links` (ancre, `startDate`, `frequency`, `state`), `M_cycles` (`idCycle`, `periodKey`, `rank`, `startDate`, `endDate`, `opened`), `M_closures`.
- **Procédure SQL & cache** : `PROC_CL_periodes` (lecture nommée `periodes`, résultat mis en cache dans `CL_res_periodes`, invalidation O(1) via `M_versions` sur `M_cycle_links`, `M_cycles`, `M_closures`, `CL_bpm_compositions`).
- **Horloge serveur** : `api/src/moteur/m_horloge.mjs` (`today()`, surchargeable en tests par `SOCLE_TODAY`).
- **Ouverture idempotente (`CHUB.CYCLE.OUVRIR`)** : appelle `ensureCyclePeriods` ; si tous les cycles jusqu'à aujourd'hui ont déjà leur ligne `M_cycles`, positionne `tx.unchanged = true` (0 incrément de révision, 0 écriture disque, 0 bruit SSE).
- **Mutation (`CHUB.CYCLE.CONFIGURER`)** : passe par le piston `M_EXT_L_muter('configureCycle')` sur `M_cycle_links` avec `expectedRevision`, synchronise `M_cycles` dans la même transaction et renvoie directement un `dashboard` frais.

---

## 6. Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo (`BPM`)

**Demandes couvertes (8)** : `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` (`MPV + Astra`), `CHUB.PILOTAGE.SYNTHESE.LIRE` (`MPV + Astra`), `CHUB.PILOTAGE.CHIFFRE.LIRE` (`BO-BPM`), `CHUB.PILOTAGE.GESTION_VIE.LIRE` (`MPV + Astra`), `CHUB.PILOTAGE.METEO.LIRE` (`Astra seul`), `CHUB.PILOTAGE.DIRECTIVES.LIRE` (`Astra seul`), `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` (`Astra seul`), `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` (`BO-BPM`).

### Tenants et aboutissants fonctionnels
- **Séparation entre valeur inconnue (`null`) et zéro (`0`)** : principe cardinal du site. Si le patrimoine de départ (`openingStock`) n'est pas renseigné, tous les chiffres qui en dépendent (`bpm.patrimoineConstitue`, `bpm.patrimoineFinPeriode`, `bpm.progressionObjectif`, `bpm.resteObjectif`) renvoient `status: 'unavailable'`, `value: null` et une `unavailableReason` explicite — **jamais `0`**.
- **Formules administrables & traçables** : chaque chiffre affiché est une métrique (`bpm.revenus`, `bpm.charges`, `bpm.soldeAttendu`, `bpm.resultatPeriode`, etc.) dont la formule et le libellé sont administrables dans **Réglages › Calculs de base**. `CHUB.PILOTAGE.CHIFFRE.LIRE` remonte l'explication complète jusqu'aux objets sources (`inputs[]`, `sources[]`).
- **Invariance des périodes closes (Live-or-Frozen)** : sur une période clôturée, les chiffres renvoyés par `TABLEAU_BORD`, `SYNTHESE` et `CHIFFRE` proviennent des valeurs figées dans `M_snapshots` (`recorded: true`). Si une formule d'administration a été modifiée après clôture, `SYNTHESE` expose `comparison[]` montrant côte à côte la valeur figée et la valeur recalculée avec la nouvelle formule.
- **Cockpit « Mon quotidien » (`GESTION_VIE`)** : orchestre le parcours guidé en 5 étapes (`parcoursOf` : configurer le cycle, fixer le budget type, suivre le quotidien, piloter les projets, clôturer le cycle), sépare les charges indispensables vs courantes (`bpm.chargesIndispensables`), remonte les échéances à traiter et les résultats récents.
- **3 écrans prêts côté `BPM` non encore exposés dans MPV** :
  - `METEO` : diagnostic global `soleil / nuage / orage` basé sur les seuils administrés (`seuil.meteo.orage`, `seuil.epargne.atteinte`).
  - `DIRECTIVES` : traduit le budget en 5 repères hebdomadaires/mensuels d'action (`savings`, `provisions`, `cap`, `available`, `weekly`, `surplus`).
  - `PERSPECTIVE_TRESORERIE` : courbe glissante de trésorerie sur les `N` prochains cycles (`horizon = 3` par défaut) incluant les flux de projets.

### Contexte technique complet
- **Lectures SQL pré-calculées (lots chargés automatiquement selon `{ screens: targetPath }`)** :
  - `GET /api/bpm/dashboard` / `summary` : `periodes`, `vieSynthese`, `vieFinancement`, `postes`, `postesTotaux`, `projects`, `fnEnveloppes`, `fnVentilations`, `operations`, `postings`, `monthly`, `echeances`, `sommesPeriodes`, `running`.
  - `GET /api/bpm/life-management` : les 5 procédures dédiées `PROC_MQ_vie_cycle`, `PROC_MQ_vie_natures`, `PROC_MQ_vie_a_traiter`, `PROC_MQ_vie_resultats`, `PROC_MQ_vie_projets` + `cycles`, `perspectives`, `progressionExcedent`, `running`.
  - `GET /api/bpm/impact` : `PROC_MB_impact`, `payments`, `echeances`, `sommesPeriodes`.
- **Évaluation & pré-compilation `@formule`** : les métriques sont évaluées via `socle.metrics.evaluate(mctx, key)` avec mémoïsation par requête (`mctx.memo`), tandis que les agrégats SQL utilisent les fonctions pré-compilées dans `M_formules` (`LANGUAGE sql STABLE`, `jit = off`, `plan_cache_mode = force_generic_plan`).
- **Points de vigilance** :
  - `POST /api/chub/demande` transmet exactement `{ screens: targetPath }` à `store.within(...)`, ce qui garantit que le bus CHUB bénéficie des **mêmes lots SQL pré-calculés en O(1)** que les routes HTTP directes (zéro surcharge de latence).
  - En cas de chiffre différent entre un écran et un autre, comparer `period` (ou l'absence de `period`, qui suit la période active de `cycleClock`, qui est `firstOpen` en mode `to_close` !).

---

## 7. Domaine 4 — Mouvements, Registre, Échéances & Budget type (`BPM`)

**Demandes couvertes (10)** : `CHUB.MOUVEMENTS.REGISTRE.LIRE` (`MPV + Astra`), `CHUB.MOUVEMENTS.LIGNE.DETAIL` (`MPV + Astra`), `CHUB.MOUVEMENTS.REVENUS.LIRE` (`BO-BPM`), `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE` (`BO-BPM`), `CHUB.BUDGET.TYPE.LIRE` (`MPV + Astra`), `CHUB.BUDGET.RECURRENCES.LISTER` (`BO-BPM`), `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE` (`MPV + Astra`), `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` (`MPV + Astra`), `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` (`MPV + Astra`), `CHUB.MOUVEMENTS.APERCU.SIMULER` (`MPV + Astra`).

### Tenants et aboutissants fonctionnels
- **Unification des lignes budgétaires** : le registre (`CHUB.MOUVEMENTS.REGISTRE.LIRE`) présente de façon homogène trois réalités sous-jacentes :
  1. Les **opérations ponctuelles** (`op_*`), prévues ou réglées.
  2. Les **occurrences virtuelles de récurrences** (`rec_*@YYYY-MM-DD`) calculées sur la fenêtre, remplacées par leur opération matérialisée dès qu'elles sont réglées ou écartées.
  3. Les **charges validées issues des projets de la vie** (selon `scope` : `'principal'` = budget de vie seul, `'life-with-projects'` = vie + charges de projets financées sur le cycle, `'consolidated'` = tous budgets y compris financés sur patrimoine).
- **Double base de date (`dateBasis`)** :
  - `'planned'` (défaut) : classe les lignes par leur date d'échéance prévue (vision budgétaire).
  - `'realized'` : classe par date de paiement/encaissement effectif (vision trésorerie / relevé bancaire). Un paiement anticipé (payé avant le cycle prévu) apparaît ainsi dans le réalisé de la période où l'argent est effectivement sorti.
- **Classification en 6 familles et 3 natures** : chaque ligne est classée automatiquement selon son sens (`income`/`charge`), sa récurrence (`ponctuelle`/`récurrente`) et le caractère indispensable de son poste (`bpm.chargesIndispensables`) ou de son projet (`FN_envelope_rules.essential`).
- **Fiche ligne & matrice de capacités (`LIGNE.DETAIL`)** : c'est le back-office qui calcule la matrice `actions` (`canSettle`, `canCancelSettlement`, `canEdit`, `canCancelEntry`, `canSkipOccurrence`, `canDeleteDefinition`, avec leurs raisons de blocage). Une interface ne doit **jamais** recalculer ces règles localement.
- **Simulation avant enregistrement (`APERCU.SIMULER`)** : permet d'afficher en temps réel dans le tiroir de saisie l'impact exact d'un mouvement sur `bpm.soldeAttendu`, `bpm.resultatPeriode` et `bpm.patrimoineDisponible`, avec garantie `mutation: false`.

### Contexte technique complet
- **Tables SQL** : `MQ_operations`, `MQ_recurrences`, `MB_budgets`, `MB_cost_centers`, `MB_charge_categories`, `M_envelopes`, `FN_envelope_rules`, `M_closures`, `M_snapshots`.
- **Lectures SQL** : `operations`, `postings`, `echeances` (`PROC_MQ_echeances`), `sommesPeriodes` (`PROC_MB_sommes_periodes`), `monthly` (`PROC_MB_lot`), `perspectives` (`PROC_MB_perspectives`), `reglementsCycles` (`PROC_MP_reglements_cycles`), `fnEnveloppes`, `fnVentilations`, `running`.
- **Identifiants composites d'occurrence** : le format canonique `<recurrenceId>@YYYY-MM-DD` est parsé par `parseOccurrenceKey(id)`. C'est ce format qui est passé comme `:id` dans `CHUB.MOUVEMENTS.LIGNE.DETAIL` pour une échéance récurrente non encore matérialisée.
- **Simulation sans effet de bord** : `CHUB.MOUVEMENTS.APERCU.SIMULER` utilise `om.simulate('previewEntry')` qui clone le brouillon en mémoire, exécute `buildOperation` ou `buildRecurrence`, évalue les métriques puis jette le brouillon sans jamais toucher PostgreSQL ni le cache LRU.

---

## 8. Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences (`BPM`)

**Demandes couvertes (10 — toutes exposées `MPV + Astra`)** : `CHUB.ENTREE.CREER`, `CHUB.OPERATION.MODIFIER`, `CHUB.OPERATION.REGLER`, `CHUB.OPERATION.ANNULER_REGLEMENT`, `CHUB.OPERATION.ANNULER`, `CHUB.RECURRENCE.MODIFIER`, `CHUB.RECURRENCE.REGLER_ECHEANCE`, `CHUB.RECURRENCE.ECARTER_ECHEANCE`, `CHUB.RECURRENCE.RETABLIR_ECHEANCE`, `CHUB.RECURRENCE.ANNULER`.

### Tenants et aboutissants fonctionnels
- **Sens des montants** : les entrées utilisent toujours un montant **strictement positif** (`amount > 0`) et un champ explicite `direction: 'charge' | 'income'`. (Attention : le code interne est `'charge'`, pas `'expense'`.)
- **Cycle de vie d'une opération ponctuelle** :
  - `planned` → `realized` (`CHUB.OPERATION.REGLER`, avec montant réel `realizedAmount`, date réelle `realizedDate` et date comptable `accountingDate` éventuelle) → retour possible à `planned` (`CHUB.OPERATION.ANNULER_REGLEMENT`) tant que le cycle est ouvert.
  - `planned | realized` → `cancelled` (`CHUB.OPERATION.ANNULER`) : suppression logique conservée en base pour traçabilité, retirée des totaux et des jauges de tâches.
- **Cycle de vie d'une récurrence (`weekly | monthly | yearly`)** :
  - La définition `MQ_recurrences` génère des occurrences virtuelles entre `firstDate` et `endDate`.
  - Chaque occurrence peut être **réglée** (`REGLER_ECHEANCE` → crée une opération `realized` liée), **écartée** (`ECARTER_ECHEANCE` → crée une opération `cancelled` sans casser la série), puis éventuellement **rétablie** (`RETABLIR_ECHEANCE`).
  - Modifier une récurrence (`RECURRENCE.MODIFIER`) s'applique par défaut au futur seul, ou peut aussi ajuster les règlements déjà pointés du cycle ouvert (`alsoSettled: true | string[]`) ou purger une fenêtre après arrêt (`removeSettledIn: { from, to }`).
- **Financement atomique d'une dépense de projet (`fund: true`)** : sur un projet soumis au régime des tâches (`taskFundingRequired = true`), régler ou créer une dépense réglée qui dépasse la part allouée à la tâche est normalement bloqué. Passer `fund: true` autorise la création/majoration de la part (et d'un dépassement si besoin) **dans la même transaction atomique** que le règlement.
- **Alertes de plafond non bloquantes (`capAlerts[]`)** : chaque création/modification/règlement de charge retourne `capAlerts[]` (Classe 4f) listant les plafonds franchis. Un plafond ne bloque jamais la saisie.

### Contexte technique complet
- **Tables SQL** : `MQ_operations`, `MQ_recurrences`, `MP_tasks` (mise à jour synchrone de `effectiveSpentCents` et `budgetGaugeCents` via `syncTasksGauges`), `M_envelopes`, `M_envelope_overruns`, `M_creation_requests`.
- **Gardes et pistons moteur** :
  - `M_EXT_L_muter` pour les mutations à révision optimiste (`MODIFIER`, `ANNULER_REGLEMENT`, `ANNULER`, `RETABLIR_ECHEANCE`).
  - `M_EXT_G_verifierEcriture` (extensions `operationGuard` de `bpm` et `fundingGuard` de `budget`) : interdit toute écriture sur une période clôturée, sur un cycle futur verrouillé (`bpm.verrouCycleSuivant`), ou sur un projet abandonné.
  - `withCapAlerts` dans [`api/src/modules/bpm/routes.mjs`](../../api/src/modules/bpm/routes.mjs) : calcule les dépassements post-écriture (ignoré pour les dépenses de projet financées sur `patrimoine`, qui n'impactent pas les plafonds du cycle).
- **Idempotence & concurrence** : `CREER`, `REGLER_ECHEANCE` et `ECARTER_ECHEANCE` exigent `requestKey` (Classe 3 — rejouables en sécurité en cas de double-clic ou retry réseau). Toutes les autres mutations exigent `expectedRevision` (`409 STALE_VERSION` en cas d'édition concurrente).

---

## 9. Domaine 6 — Postes & Plafonds de dépenses (`BPM`)

**Demandes couvertes (8)** : `CHUB.POSTES.CATALOGUE.LIRE` (`MPV + Astra`), `CHUB.POSTES.CREER` (`MPV + Astra`), `CHUB.POSTES.SYNTHESE.LIRE` (`MPV + Astra`), `CHUB.POSTES.DETAIL.LIRE` (`MPV + Astra`), `CHUB.PLAFONDS.LIRE` (`MPV + Astra`), `CHUB.PLAFONDS.REVUE.LIRE` (`BO-BPM`), `CHUB.PLAFONDS.APERCU.SIMULER` (`MPV + Astra`), `CHUB.PLAFONDS.DEFINIR` (`MPV + Astra`).

### Tenants et aboutissants fonctionnels
- **Double catalogue de postes (`costCenterRef`)** :
  - **Postes standard** (`std:<cle>`, ex. `std:logement`, `std:alimentation`, `std:divers`, `std:salaires`) : fournis par le socle et conditionnés par le `userType` (`individuel`, `famille`).
  - **Postes personnalisés** (`cc_<id>`) : créés librement par l'utilisateur (`CHUB.POSTES.CREER`) avec unicité sur `(sens, libellé)` dans sa partition.
- **Plafonds de dépenses (repères non bloquants)** : l'utilisateur peut fixer un plafond mensuel sur n'importe quel poste de dépense (`CHUB.PLAFONDS.DEFINIR`). En mode `merge: true`, seuls les postes transmis sont ajoutés/modifiés (`null` retire un plafond) ; en mode `merge: false`, l'ensemble de la table des plafonds est remplacé.
- **Coloration par seuils administrés** : le taux de consommation (`consumed / cap`) est coloré selon `seuil.jauges` (`mid` bleu, `high` jaune, `near` orange, `> 100 %` rouge dépassement).
- **Invariance sur cycle clos** : consulter `CHUB.PLAFONDS.LIRE` sur une période clôturée affiche les plafonds **tels qu'ils étaient au moment de la clôture**, même si l'utilisateur les a modifiés depuis.
- **Revue des dépassements (`CHUB.PLAFONDS.REVUE.LIRE`, prête BO-BPM)** : explique pour chaque poste dépassé quelles lignes précises (récurrentes ou ponctuelles) sont responsables du franchissement.

### Contexte technique complet
- **Tables SQL** : `MB_cost_centers`, `MB_charge_categories`, `M_budget_caps` (table moteur normalisée, états `'active'` / `'removed'`), `M_snapshot_items` (`kind = 'cap'` pour les périodes closes).
- **Procédures SQL** : `PROC_MB_postes` (`postes`), `PROC_MB_postes_totaux` (`postesTotaux`), avec invalidation `M_versions` O(1) dès qu'une opération, une récurrence ou un plafond change.
- **Simulation temps réel (`CHUB.PLAFONDS.APERCU.SIMULER`)** : lecture pure calculant l'avant/après sur le seul poste ciblé (supporte 3 variantes : création, modification avec `replaceId`, ou règlement d'occurrence avec `settle: true, recurrenceId, occurrenceDate`).
- **Révision de mise à jour (`CHUB.PLAFONDS.DEFINIR`)** : contrôle `expectedRevision` porté sur le Budget principal `MB_budgets` (`lifeBudgetId`), puis met à jour `M_budget_caps` via `patchCaps` dans la transaction.

---

## 10. Domaine 7 — Clôture de cycle & Bilans historiques (`BPM`)

**Demandes couvertes (9)** : `CHUB.CLOTURE.PARCOURS.LIRE` (`MPV + Astra`), `CHUB.CLOTURE.RESUME_CADRE.LIRE` (`MPV + Astra`), `CHUB.CLOTURE.DECIDER` (`MPV + Astra`), `CHUB.CLOTURE.FINALISER` (`MPV + Astra`), `CHUB.CLOTURE.APERCU.LIRE` (`BO-BPM`), `CHUB.CLOTURES.LISTER` (`MPV + Astra`), `CHUB.CLOTURE.DIRECTE.EXECUTER` (`BO-BPM`), `CHUB.BILANS.LISTER` (`MPV + Astra`), `CHUB.BILANS.DETAIL.LIRE` (`MPV + Astra`).

### Tenants et aboutissants fonctionnels
- **Rôle comptable de la clôture** : la clôture scelle définitivement une période mensuelle terminée. Elle remplit 4 fonctions atomiques :
  1. **Figer le bilan** : les chiffres, postes, plafonds et coûts de projets du cycle deviennent immuables (`source: 'enregistré'`).
  2. **Capitaliser le résultat au patrimoine** : le résultat net du cycle (`expectedResultCents`, vérifié contre la valeur recalculée pour éviter toute surprise) est versé (positif ou négatif) dans le patrimoine via une capitalisation `PT_capitalizations`.
  3. **Appliquer les reports glissants** : chaque échéance non réglée que l'utilisateur a choisi de reporter (`CHUB.CLOTURE.DECIDER`) est automatiquement reconduite dans son cycle cible (jusqu'à 24 cycles à venir) ; les décisions de projet reportées passent sur le cycle suivant immédiat.
  4. **Déverrouiller le cycle suivant** : la fin de clôture lève le verrou `bpm.verrouCycleSuivant` dès qu'il n'existe plus de période antérieure ouverte.
- **Parcours guidé à 100 %** : `CHUB.CLOTURE.FINALISER` exige que la checklist atteigne `percent === 100` et qu'aucun contrôle bloquant (`checks.blocking`) ne subsiste (ex. dépenses ou décisions en suspens non traitées).
- **Mode Live-or-Frozen des Bilans (`BILANS.LISTER`, `BILANS.DETAIL.LIRE`)** :
  - Cycle clos → lecture instantanée depuis le snapshot figé (`source: 'enregistré'`).
  - Cycle en cours (ou ouvert non clos) → calcul en direct (`source: 'calculé'`).
- **Clôture directe (`CHUB.CLOTURE.DIRECTE.EXECUTER`, BO-BPM)** : raccourci sans parcours interactif de reports, utile pour les imports, tests ou interfaces simplifiées.

### Contexte technique complet
- **Tables SQL moteur `M_`** :
  - `M_closures` (24 colonnes propres, épurée de tout couplage `patrimoineId`/`capitalizationId` depuis V3+),
  - `M_closing_decisions` (décisions de report `active` / `cancelled` / `applied`),
  - `M_snapshots` + `M_snapshot_items` (moteur générique d'instantanés figés Live-or-Frozen, ayant remplacé `CL_closure_caps` et `CL_closure_projects`),
  - `PT_capitalizations` (`sourceKind = 'closure'`, index unique canonique par `(user_id, sourceKind, periodKey)`).
- **Pistons SQL & JS** :
  - **DAG 3 niveaux** : `M_EXT_0_points` (admission des points ouverts par `bpm`, `budget`, `financement`) → `M_EXT_1_points` → `M_EXT_2_points` (agrégé par `M_PROC_executer_traitement`).
  - **Leviers JS** : `M_EXT_L_reporter` (`CHUB.CLOTURE.DECIDER`), `M_EXT_L_figer` (écriture `M_snapshots` + `M_snapshot_items`), `M_EXT_L_cloturer` (exécution des reports `MQ_operations` + passage des décisions à `applied`).
- **Procédures SQL** : `PROC_CL_cloture_points`, `PROC_CL_cloture`, `PROC_CL_cloture_impacts`, `PROC_CL_bilans`, `PROC_CL_bilans_projets`, `PROC_CL_bilans_postes`, `PROC_CL_bilans_totaux`, `PROC_CL_bilans_registre`.
- **Points de vigilance en production** :
  - Si un bilan clos semble « vide » ou absent après une migration, vérifier la présence des lignes dans `M_closures` et `M_snapshots` ainsi que la cohérence des colonnes dans `m_recharger.mjs` (`aReprendre`).
  - `expectedResultCents` est obligatoire à la finalisation : si un autre onglet a modifié une dépense entre l'affichage et le clic sur Clôturer, le serveur rejette la clôture avec `CONFLICT` et renvoie le nouveau résultat attendu.

---

## 11. Domaine 8 — Patrimoine, Vision, Projection & Objectifs datés (`BPM`)

**Demandes couvertes (8)** : `CHUB.PATRIMOINE.MODIFIER` (`Astra seul`), `CHUB.VISION.MODIFIER` (`Astra seul`), `CHUB.PROJECTION.CALCULER` (`MPV + Astra`), `CHUB.OBJECTIFS.PROVISIONS.LIRE` (`BO-BPM`), `CHUB.OBJECTIFS.LISTER` (`MPV + Astra`), `CHUB.OBJECTIFS.CREER` (`MPV + Astra`), `CHUB.OBJECTIFS.MODIFIER` (`MPV + Astra`), `CHUB.OBJECTIFS.SUPPRIMER` (`MPV + Astra`).

### Tenants et aboutissants fonctionnels
- **Patrimoine vivant** : le patrimoine actuel est la somme du stock d'ouverture (`openingStockCents` à `openingDate`), des résultats capitalisés par les clôtures (`PT_capitalizations`) et des dépenses/entrées de projets financées directement sur le patrimoine (`fundingSource = 'patrimoine'`).
- **Cap financier unifié (`CHUB.VISION.MODIFIER`)** : regroupe en une seule écriture atomique les hypothèses de projection (`horizonYears`, `annualReturnPct`, `inflationPct`, `inflationSource`, `contribution`, `contributionCadence`), l'épargne mensuelle visée (`savingsTarget`), l'objectif d'excédent multi-cycles (`surplus`), et optionnellement l'objectif patrimonial global (`wealthTarget`).
- **Simulateur de projection patrimoniale (`CHUB.PROJECTION.CALCULER`)** :
  - Lecture 100 % sans écriture permettant d'explorer des hypothèses temporaires (`horizon`, `rate`, `inflation`, `contribution`, `basis: 'savings-goal'`).
  - L'option `extra` (ex. `extra: 200`) calcule simultanément la trajectoire de base (`baseline`) et la trajectoire bonifiée, en mettant en évidence le gain final (`difference`) et les objectifs qui passent de non couverts à couverts.
  - Si l'utilisateur possède au moins 2 cycles clôturés, compare automatiquement la trajectoire projetée avec la moyenne réelle des clôtures constatées.
- **Objectifs de vie datés (`OBJECTIFS.*`)** : jalons financiers futurs typés (`etudes`, `retraite`, `achat`, `securite`, `transmission`, `autre`) exprimés en euros d'aujourd'hui (`targetToday`). Le moteur applique l'inflation composée jusqu'à la `date` cible pour évaluer leur coût futur (`futureCostCents`), leur couverture (`funded | partial | unfunded | outOfHorizon`) et la provision mensuelle indicative (`CHUB.OBJECTIFS.PROVISIONS.LIRE`).

### Contexte technique complet
- **Tables SQL** : `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals`, `CL_bpm_compositions`, `MB_budgets` (`savingsTargetCents`, `surplus*`).
- **Moteur de projection** : organe `M10` (`api/src/moteur/m_calculs/m_projection.mjs` + `api/src/modules/patrimoine/projection.mjs`), borné par les paramètres administrables `borne.rendement`, `borne.inflation`, `borne.horizon`, `defaut.projection.horizon`, `defaut.projection.inflation`.
- **Lectures SQL** : `perspectives`, `cycles`, `running` (`PROC_PT_running`), `monthly`, `periodes`.
- **Champs figés** : `PT_patrimoines.openingStockCents` et `openingDate` sont déclarés comme **champs figés** (`m_champs_figes.mjs`) : une fois saisis, `CHUB.PATRIMOINE.MODIFIER` refuse de les altérer et renvoie une erreur explicite orientant vers la correction administrée.
- **Suppression logique** : `CHUB.OBJECTIFS.SUPPRIMER` positionne `removed = true` sur `PT_life_goals` afin de préserver la traçabilité du journal OM.

---

## 12. Domaine 9 — Projets de la vie, Tâches & Financement (`BPM`)

**Demandes couvertes (20 — 18 `MPV + Astra` + 2 `BO-BPM`)** : `CHUB.PROJETS.VUE_ENSEMBLE.LIRE`, `CHUB.PROJETS.CREER`, `CHUB.PROJETS.ADOPTER_NOYAU`, `CHUB.PROJETS.DETAIL.LIRE`, `CHUB.PROJETS.BRANCHES_VIE.LISTER`, `CHUB.PROJETS.BRANCHE_VIE.CREER`, `CHUB.TACHES.VUE_ENSEMBLE.LIRE`, `CHUB.TACHES.CREER`, `CHUB.PROJET.ENVELOPPE.ALLOUER`, `CHUB.PROJET.REGLES_COUT.MODIFIER`, `CHUB.TACHE.PART.DEFINIR`, `CHUB.TACHE.PART.LIBERER`, `CHUB.TACHE.RETOUR.CONFIGURER`, `CHUB.TACHE.BUDGET.DEMANDER`, `CHUB.TACHE.BUDGET.DECIDER`, `CHUB.PROJET.DEPASSEMENT.DEMANDER`, `CHUB.PROJET.DEPASSEMENT.DECIDER`, `CHUB.PROJET.DEPASSEMENTS.FACTURER`, `CHUB.PROJET.ABANDONNER`, `CHUB.PROJET.REPRENDRE`.

### Tenants et aboutissants fonctionnels
- **Pont Noyau ↔ Financement ↔ Budget** : un « projet de la vie » est un assemblage atomique de 3 entités : un projet noyau (`MP_core_projects`), une enveloppe financière (`M_envelopes` + règles tâches `FN_envelope_rules`) et un budget standard enfant du budget de vie (`MB_budgets`, `role = 'standard'`). Un projet existant créé dans le noyau transverse (`N1`) peut être promu en projet de la vie via `CHUB.PROJETS.ADOPTER_NOYAU`.
- **Deux sources de financement (`fundingSource`)** :
  - `'cycle'` : les dépenses du projet s'imputent sur le budget courant du cycle (et comptent dans les plafonds de dépenses).
  - `'patrimoine'` : les dépenses du projet prélèvent directement sur le stock de patrimoine (sans peser sur le solde du cycle ni sur les plafonds de dépenses mensuels).
  - *Invariant* : la source d'un projet ne peut être changée (`ENVELOPPE.ALLOUER`) que tant qu'aucune dépense n'a encore été comptabilisée dessus.
- **Régime de ventilation par tâches & valorisation horaire** :
  - Chaque tâche (`MP_tasks`) reçoit une **part** de l'enveloppe du projet (`TACHE.PART.DEFINIR`), soit par attribution directe, soit par demande formelle (`TACHE.BUDGET.DEMANDER` → `TACHE.BUDGET.DECIDER`).
  - `PROJET.REGLES_COUT.MODIFIER` permet d'activer la valorisation du temps (`hourlyRate` €/h, mode `time-left` ou `time-spent`) et le classement `essential` (pour la répartition charges indispensables / courantes).
  - Lorsque la tâche est terminée (`status = 'done'`), `TACHE.PART.LIBERER` rend le reliquat non dépensé à l'enveloppe du projet, et un éventuel retour configuré (`TACHE.RETOUR.CONFIGURER`) est automatiquement déclenché en entrée d'argent sur le budget de vie.
- **Dépassements maîtrisés (`DEPASSEMENT.*`)** : si une tâche ou un règlement excède l'enveloppe disponible, un dépassement (`M_envelope_overruns`) est créé (`reason: 'ventilation' | 'reglement'`), approuvé par le budget de vie (`DEPASSEMENT.DECIDER` — ce qui relève le plafond `ceilingCents` et débloque les demandes en état `awaiting-life`), puis facturé en fin de cycle (`DEPASSEMENTS.FACTURER`).
- **Abandon réversible (`ABANDONNER` / `REPRENDRE`)** : abandonner un projet ramène son enveloppe exactement au déjà réglé, restitue le reliquat disponible au budget de vie (ou au patrimoine), annule les dépenses prévues/récurrences/demandes ouvertes et verrouille le projet. `REPRENDRE` le réactive à tout moment.

### Contexte technique complet
- **Tables SQL Moteur (`M_`) et Middleware N2 (`FN_`)** :
  - Cœur SQL `M_` : `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`.
  - Middleware `N2` `financement` : `FN_envelope_rules` (table détail 1-à-1 `ON DELETE CASCADE` portant `taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`), `FN_envelope_allocations`, et tables de cache `FN_res_enveloppes`, `FN_res_ventilations`, `FN_res_abandon`, `FN_res_reglements`.
  - Noyau `N1` & Budget `N2` : `MP_core_projects` (miroir `envelopeId`, `envelopeAmountCents`), `MP_tasks` (jauge non bornée `allocatedShareCents`, `effectiveSpentCents`, `budgetGaugeCents`), `MB_budgets`.
- **Procédures SQL & cache O(1)** : `PROC_FN_enveloppes`, `PROC_FN_ventilations`, `PROC_FN_abandon`, `PROC_FN_reglements`, `PROC_FN_envelope_rules`, `M_PROC_envelope_abandonments`, `PROC_MP_projets`, `PROC_MP_taches`, `PROC_MP_reglements_cycles`. Toute écriture sur `FN_envelope_rules`, `M_envelopes*` ou `MQ_operations` incrémente `M_versions` via trigger et invalide en O(1) uniquement les procédures dépendantes.
- **Alias de paramètres de chemin dans le bus `CHUB`** : sur ce domaine, le bus accepte indifféremment `{ id }` ou les noms métier explicites (`coreProjectId` pour `PROJETS.DETAIL.LIRE`, `budgetId` pour toutes les commandes `project-budgets/:id/...`, `requestId` pour `TACHE.BUDGET.DECIDER`, `overrunId` pour `PROJET.DEPASSEMENT.DECIDER`).

---

## Annexe 1 — Tableau Complet du Contrat d'Interface `CHUB` (85 appels & exemples concrets)

> **Convention d'appel unifiée** : chaque ligne ci-dessous peut être exécutée **soit** via le bus unifié `POST /api/chub/demande` (recommandé pour toute interface branchée sur `CHUB`, via `ChubClient`), **soit** via sa route HTTP back-office directe (compatibilité descendante). La colonne **Appel `CHUB → Back-Office` & Exemples concrets** donne systématiquement l'appel générique **et** un ou plusieurs cas d'appel significatifs prêts à rejouer.

### A1.0 — Synthèse chiffrée du périmètre (85 demandes uniques)

| Domaine `CHUB` | Appels `BPM` (`N3`) | `MPV + Astra` | `Astra seul` | `BO-BPM seul` |
| --- | ---: | ---: | ---: | ---: |
| 0. Branchement & Coquille neutre (`CHUB.INTERFACE.*`) | *(Socle CHUB : 3)* | — | — | — |
| 1. Initialisation, Préparation & Composition | 4 | 1 | 0 | 3 |
| 2. Cycle, Horloge & Périodes | 5 | 2 | 0 | 3 |
| 3. Pilotage, Tableau de bord, Chiffres & Météo | 8 | 3 | 3 | 2 |
| 4. Mouvements, Registre, Échéances & Budget type | 10 | 7 | 0 | 3 |
| 5. Saisie & Cycle de vie Opérations / Récurrences | 10 | 10 | 0 | 0 |
| 6. Postes & Plafonds de dépenses | 8 | 7 | 0 | 1 |
| 7. Clôture de cycle & Bilans historiques | 9 | 7 | 0 | 2 |
| 8. Patrimoine, Vision, Projection & Objectifs datés | 8 | 5 | 2 | 1 |
| 9. Projets de la vie, Tâches & Financement | 20 | 18 | 0 | 2 |
| **Total appels `BPM` (`N3`)** *(+ 3 `CHUB.INTERFACE.*` = **85**)* | **82** | **60** | **5** | **17** |

---

### A1.1 — Domaine 0 : Branchement d'Interface & Coquille neutre (`CHUB.INTERFACE.*` — 3 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → Back-Office`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.INTERFACE.RESOUDRE`**<br>• **Var. 1 (Standard)** : `{}` *(aucun paramètre — appelable avant connexion)* | **Générique** : `POST /api/chub/demande` → `GET /api/chub/interface` (`administration.chubInterface`) · **`CHUB`**<br>**Ex.** : `{"demande":"CHUB.INTERFACE.RESOUDRE"}`<br>*Direct* : `GET /api/chub/interface` | Route publique (`PUBLIC_PATHS`, partition système `''`, sans `fullMode`). Lit en direct la table SQL statique `M_interfaces` (< 1 ms) ; si toutes les lignes ont `actif = false`, repli garanti sur l'interface standard (`id = 1`, `bpm-astra`). Retourne `{ activeId, active, defaultId, default, origin, verrouillerInterfacesInactives, exposerVuesMiddleware, interfaces[] }`. | Permet à la page d'accueil neutre (`/forecast`) de connaître immédiatement quelle interface Forecast charger, avec repli garanti sur Astra par défaut. |
| **`CHUB.INTERFACE.CONFIGURER`**<br>• **Var. 1 (Sélectionner par ID entier)** : `{ value: 1 \| 2 \| ... }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/admin/parameters/chub.interfaceActive` (`administration.setParameter`) · **`CHUB`**<br>**Ex. 1 (Activer MPV)** : `{"demande":"CHUB.INTERFACE.CONFIGURER","entree":{"value":2},"contexte":{"expectedRevision":0}}`<br>**Ex. 2 (Activer Astra)** : `{"demande":"CHUB.INTERFACE.CONFIGURER","entree":{"value":1},"contexte":{"expectedRevision":1}}` | Mutateur OM sur `REG_parameters` (droit famille `parametres` niveau `regler`). Valide que `value` est un entier existant dans `M_interfaces`, écrit le réglage et synchronise atomiquement `M_interfaces.actif` via `CALL "M_PROC_activer_interface"($1)` dans la même transaction PostgreSQL (`ecrituresDerivees`), puis diffuse SSE. | Permet à l'administrateur de sélectionner l'interface active par son identifiant numérique simple (`1` = BPM-Astra, `2` = Mon projet de vie). |
| **`CHUB.INTERFACE.REINITIALISER`**<br>• **Var. 1 (Revenir au standard)** : `{}` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/admin/parameters/chub.interfaceActive/reset` (`administration.resetParameter`) · **`CHUB`**<br>**Ex.** : `{"demande":"CHUB.INTERFACE.REINITIALISER","contexte":{"expectedRevision":2}}` | Remet `REG_parameters` au défaut du code et exécute atomiquement `CALL "M_PROC_activer_interface"(NULL)` (toutes les lignes `M_interfaces.actif = false`) → repli immédiat sur l'interface standard (`id = 1`, `bpm-astra`). | Réinitialise la sélection d'interface pour revenir aussitôt à l'interface standard du back-office (BPM-Astra). |

---

### A1.2 — Domaine 1 : Initialisation, Préparation & Composition (`BPM` — 4 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.COMPOSITION.PREPARATION.LIRE`**<br>• **Var. 1** : `{}` *(profil actif)* | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/preparation` (`bpm.preparation`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.COMPOSITION.PREPARATION.LIRE"}`<br>*Direct* : `GET /api/bpm/preparation` | Lecture sur la partition utilisateur (`MP_core_projects`, `MB_budgets`, `PT_patrimoines`, `CL_bpm_compositions`, `M_cycle_links`). Appelle `preparationOf()` qui diagnostique `{ status: 'ready' \| 'missing' \| 'inconsistent', missing[], duplicates[] }`. | Vérifie si l'espace personnel BPM du profil est prêt, incomplet ou incohérent avant de démarrer l'application. |
| **`CHUB.COMPOSITION.PREPARER`**<br>• **Var. 1 (Minimale)** : `{}`<br>• **Var. 2 (Patrimoine initial)** : `{ openingStock, openingDate?, objective? }`<br>• **Var. 3 (Cycle initial)** : `{ anchorDay, cycleStartDate? }`<br>• **Var. 4 (Complète)** : `{ openingStock?, openingDate?, objective?, anchorDay?, cycleStartDate? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/prepare` (`bpm.prepareComposition`) · **`BO-BPM seul`**<br>**Ex. (Var. 4)** : `{"demande":"CHUB.COMPOSITION.PREPARER","entree":{"openingStock":12000,"openingDate":"2026-08-01","objective":50000,"anchorDay":1,"cycleStartDate":"2026-08-01"},"contexte":{"requestKey":"prep-001"}}` | Commande idempotente `om.command('prepareComposition', creation: true)`. Complète uniquement les entités manquantes (`MP_core_projects`, `MB_budgets` role `'life'`, `PT_patrimoines`, `CL_bpm_compositions`, `M_cycle_links`, `M_cycles`). Refuse si `inconsistent`. | Initialise automatiquement les briques de base d'un profil nouvellement raccordé à BPM sans écraser l'existant. |
| **`CHUB.DEMARRAGE.PROFIL.LIRE`**<br>• **Var. 1** : `{}` *(profil actif)* | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/setup` (`bpm.setupProfile`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.DEMARRAGE.PROFIL.LIRE"}`<br>*Direct* : `GET /api/bpm/setup` | Consomme `periodes` + `monthly` (`PROC_CL_periodes`, `PROC_MB_lot`). Agrège profil, état de gel du cycle (`closedPeriods > 0`), ensemble principal (`budget`, `coreProject`, `patrimoine`, `cycle`, `vision`), budget type, suggestions standard, objectifs et postes. | Fournit toutes les données nécessaires à l'écran de configuration / démarrage du projet de vie et de son cap. |
| **`CHUB.DEMARRAGE.EXECUTER`**<br>• **Var. 1 (Ensemble principal)** : `{ mode: 'principal', project?, patrimoine?, cycle?, customCenters?, entries?, caps?, vision?, goals? }`<br>• **Var. 2 (Branche projet de la vie)** : `{ mode: 'branch', project: { name, description? }, tasks: [{ title, plannedHours? }, ...], customCenters?, entries?, caps? }` *(+ Classe 3 `requestKey`, `expectedRevisions`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/setup` (`bpm.setupProject`) · **`BO-BPM seul`**<br>**Ex. 1 (Principal)** : `{"demande":"CHUB.DEMARRAGE.EXECUTER","entree":{"mode":"principal","patrimoine":{"openingStock":15000,"objective":80000},"cycle":{"anchorDay":1,"startDate":"2026-12-01"},"caps":{"std:alimentation":500}},"contexte":{"requestKey":"setup-1","expectedRevisions":{"pat_1":1,"cyc_1":1}}}`<br>**Ex. 2 (Branche)** : `{"demande":"CHUB.DEMARRAGE.EXECUTER","entree":{"mode":"branch","project":{"name":"Rénovation salon"},"tasks":[{"title":"Peinture","plannedHours":12}]},"contexte":{"requestKey":"setup-br-1"}}` | Commande atomique idempotente `om.command('setupProject', creation: true)`. Vérifie `expectedRevisions`, met à jour le tronc principal ou crée branche + ≥ 1 tâche, résout `new:<tempRef>`, crée/édite opérations, récurrences (`recurrenceId`), plafonds, vision et `PT_life_goals`. | Permet de configurer tout son projet de vie en une seule validation atomique ou de créer un projet secondaire complet avec tâches et premières lignes. |

---

### A1.3 — Domaine 2 : Cycle, Horloge & Périodes (`BPM` — 5 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.CYCLE.HORLOGE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/cycle/clock` (`bpm.cycleClock`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.CYCLE.HORLOGE.LIRE"}` | Lecture SQL `periodes` (`PROC_CL_periodes`). Calcule `phase` (`to_configure \| running \| to_close`), période prioritaire, période courante, `daysLeft` et état du verrou `lock`. | Indique à toute section où en est le cycle budgétaire courant (dates, identifiant comptable, phase et verrouillage éventuel). |
| **`CHUB.CYCLE.OUVRIR`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/cycle/open` (`bpm.openCycles`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.CYCLE.OUVRIR"}` | Commande `om.command('openCycles')`. Appelle `ensureCyclePeriods` pour créer dans `M_cycles` chaque période ouverte sans `idCycle` (`MMYY_NNNNN`). Marque `tx.unchanged = true` si déjà à jour. | Enregistre officiellement les nouveaux cycles ouverts par le passage du temps et leur attribue leur identifiant comptable unique. |
| **`CHUB.CYCLE.CONFIGURER`**<br>• **Var. 1 (Activer / modifier ancrage)** : `{ anchorDay: 1..28, startDate?: 'YYYY-MM-DD' }`<br>• **Var. 2 (Désactiver cycle)** : `{ anchorDay: null, startDate?: null }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/cycle` (`bpm.configureCycle`) · **`MPV + Astra`**<br>**Ex. 1 (Ancrage au 25)** : `{"demande":"CHUB.CYCLE.CONFIGURER","entree":{"anchorDay":25,"startDate":"2026-11-25"},"contexte":{"expectedRevision":1}}`<br>**Ex. 2 (Désactiver)** : `{"demande":"CHUB.CYCLE.CONFIGURER","entree":{"anchorDay":null},"contexte":{"expectedRevision":2}}` | Piston `M_EXT_L_muter('configureCycle')` sur `M_cycle_links`. Refuse toute modification via `assertCycleChange` si des clôtures existent dans `M_closures`. Persiste `M_cycles` et retourne `dashboard`. | Permet de fixer ou modifier le jour de début de cycle mensuel et la date de démarrage de la comptabilité (tant qu'aucun cycle n'est clôturé). |
| **`CHUB.CYCLE.PERIODES.LISTER`**<br>• **Var. 1 (Défaut — 24 périodes)** : `{}`<br>• **Var. 2 (Paginée)** : `{ before: number, limit?: 1..240 }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/periods` (`bpm.periods`) · **`BO-BPM seul`**<br>**Ex. 1** : `{"demande":"CHUB.CYCLE.PERIODES.LISTER"}`<br>**Ex. 2** : `{"demande":"CHUB.CYCLE.PERIODES.LISTER","entree":{"before":12,"limit":12}}` | Lecture SQL `periodes`. Pagine `cs.page({ before, limit })` du plus récent au plus ancien. Retourne `{ periods[], total, nextBefore }`. | Permet de parcourir la liste paginée des périodes du cycle (passées, closes, en cours) pour alimenter un sélecteur de période. |
| **`CHUB.CYCLE.PERIODE_PAR_DATE.LIRE`**<br>• **Var. 1 (Aujourd'hui)** : `{}`<br>• **Var. 2 (Date précise)** : `{ date: 'YYYY-MM-DD' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/periods/by-date` (`bpm.periodOfDate`) · **`BO-BPM seul`**<br>**Ex. 1** : `{"demande":"CHUB.CYCLE.PERIODE_PAR_DATE.LIRE"}`<br>**Ex. 2** : `{"demande":"CHUB.CYCLE.PERIODE_PAR_DATE.LIRE","entree":{"date":"2026-11-18"}}` | Lecture SQL `periodes`. Résout `periodContaining(ymd, anchorDay)` sans charger tout l'historique. Retourne `{ date, configured, inCycle, period }`. | Situe immédiatement une date quelconque dans le cycle budgétaire auquel elle appartient (et indique s'il est ouvert ou clos). |

---

### A1.4 — Domaine 3 : Pilotage, Tableau de bord, Chiffres & Météo (`BPM` — 8 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PILOTAGE.TABLEAU_BORD.LIRE`**<br>• **Var. 1 (Période courante)** : `{}`<br>• **Var. 2 (Période ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/dashboard` (`bpm.dashboard`) · **`MPV + Astra`**<br>**Ex. 1** : `{"demande":"CHUB.PILOTAGE.TABLEAU_BORD.LIRE"}`<br>**Ex. 2** : `{"demande":"CHUB.PILOTAGE.TABLEAU_BORD.LIRE","entree":{"period":"2026-11"}}` | Lots SQL `periodes`, `vieSynthese`, `vieFinancement`, `postes`, `postesTotaux`, `projects`, `fnEnveloppes`, `fnVentilations`, `operations`, `postings`, `monthly`, `echeances`, `sommesPeriodes`, `running`. Évalue les métriques de `bpm.tableauDeBord`. | Affiche le tableau de bord complet d'une période : indicateurs configurés, état du cycle, opérations principales et synthèse patrimoine/projets. |
| **`CHUB.PILOTAGE.SYNTHESE.LIRE`**<br>• **Var. 1 (Période courante)** : `{}`<br>• **Var. 2 (Période ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/summary` (`bpm.reads.summary`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PILOTAGE.SYNTHESE.LIRE","entree":{"period":"2026-11"}}` | Mêmes lots SQL financiers. Si la période est close, lit les valeurs figées dans `M_snapshots` et produit `comparison[]` (figé vs recalculé). | Donne les grands chiffres synthétiques de la période (revenus, dépenses, solde réel/attendu, patrimoine) avec écart éventuel si une formule a évolué après clôture. |
| **`CHUB.PILOTAGE.CHIFFRE.LIRE`**<br>• **Var. 1 (Période courante)** : `{ key: string }`<br>• **Var. 2 (Période ciblée)** : `{ key: string, period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/figures/:key` (`bpm.figure`) · **`BO-BPM seul`**<br>**Ex. 1** : `{"demande":"CHUB.PILOTAGE.CHIFFRE.LIRE","entree":{"key":"bpm.soldeAttendu"}}`<br>**Ex. 2** : `{"demande":"CHUB.PILOTAGE.CHIFFRE.LIRE","entree":{"key":"bpm.patrimoineFinPeriode","period":"2026-11"}}` | Évalue une métrique unique (`metrics.evaluate`) avec provenance complète : valeur, formule active, révision du paramètre, entrées sources, statut `recorded` (`M_snapshots` si période close). | Permet d'interroger et d'expliquer un indicateur financier précis (sa formule, ses composantes et sa traçabilité) dans une fiche ou info-bulle. |
| **`CHUB.PILOTAGE.GESTION_VIE.LIRE`**<br>• **Var. 1 (Période courante)** : `{}`<br>• **Var. 2 (Période ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/life-management` (`bpm.life.lifeManagement`) · **`MPV + Astra`**<br>**Ex. 1** : `{"demande":"CHUB.PILOTAGE.GESTION_VIE.LIRE"}`<br>**Ex. 2** : `{"demande":"CHUB.PILOTAGE.GESTION_VIE.LIRE","entree":{"period":"2026-12"}}` | Consomme `vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets` + `cycles`, `perspectives`, `progressionExcedent`, `vieSynthese`, `vieFinancement`, `running`. Assemble le cockpit « Mon quotidien » et le parcours 5 étapes (`parcoursOf`). | Alimente l'écran principal de pilotage du projet de vie : vue globale du cycle, étapes guidées du parcours, charges essentielles/courantes, projets et trajectoire patrimoniale. |
| **`CHUB.PILOTAGE.METEO.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/meteo` (`bpm.meteo.report`) · **`Astra seul`**<br>**Ex.** : `{"demande":"CHUB.PILOTAGE.METEO.LIRE"}` | Consomme les lots `vie*`, `bilans*`, `projects`, `tasks`, `fn*`, `perspectives`, `progressionExcedent`, `running`. Calcule les diagnostics de santé (`soleil / nuage / orage`) et tendances sur cycles clos. | Présente un bulletin météo synthétique de la santé financière globale (signaux d'alerte, tendances des derniers cycles et points de vigilance). |
| **`CHUB.PILOTAGE.DIRECTIVES.LIRE`**<br>• **Var. 1 (Période courante)** : `{}`<br>• **Var. 2 (Période ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/directives` (`bpm.reads.directives`) · **`Astra seul`**<br>**Ex.** : `{"demande":"CHUB.PILOTAGE.DIRECTIVES.LIRE","entree":{"period":"2026-12"}}` | Consomme `summary`, `events`, `perspectives`, `progressionExcedent`, `postes`. Calcule les 5 repères de dépense (`savings`, `provisions`, `cap`, `available`, `weekly`) et l'avancement `surplus`. | Traduit le budget de la période en repères concrets d'action : combien épargner, combien provisionner, combien il reste à dépenser sur le cycle et par semaine. |
| **`CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`**<br>• **Var. 1 (Horizon 3 cycles)** : `{}`<br>• **Var. 2 (Horizon paramétré)** : `{ horizon: number }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/financial-outlook` (`bpm.reads.financialOutlook`) · **`Astra seul`**<br>**Ex. 1** : `{"demande":"CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE"}`<br>**Ex. 2** : `{"demande":"CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE","entree":{"horizon":6}}` | Simule la trésorerie glissante cycle par cycle sur `horizon` périodes à venir en intégrant stock de départ, lignes prévues et projets financés sur cycle ou patrimoine. | Projette l'évolution de la trésorerie à court terme sur les prochains cycles pour anticiper les tensions de cash-flow. |
| **`CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`**<br>• **Var. 1 (Période courante)** : `{}`<br>• **Var. 2 (Période ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/impact` (`bpm.reads.impact`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE","entree":{"period":"2026-12"}}` | Consomme `impactBudgets` (`PROC_MB_impact`), `payments`, `echeances`, `sommesPeriodes`. Liste pour chaque budget (vie + projets standards) reçu, dépensé, net, à recevoir, à payer et solde attendu. | Compare l'impact financier individuel du budget principal et de chaque budget de projet sur une période donnée. |

---

### A1.5 — Domaine 4 : Mouvements, Registre, Échéances & Budget type (`BPM` — 10 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.MOUVEMENTS.REGISTRE.LIRE`**<br>• **Var. 1 (Défaut)** : `{}`<br>• **Var. 2 (Période)** : `{ period: 'YYYY-MM' }`<br>• **Var. 3 (Fenêtre libre)** : `{ from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }`<br>• **Var. 4 (Portée)** : `{ scope: 'principal' \| 'consolidated' \| 'life-with-projects' }` **ou** `{ budgetId }`<br>• **Var. 5 (Base date)** : `{ dateBasis: 'planned' \| 'realized' }`<br>• **Var. 6 (Filtres)** : `{ direction?, status?, nature?, famille?, center?, taskId?, q? }`<br>• **Var. 7 (Regroupement)** : `{ groupBy: 'center' \| 'project' \| 'nature' \| 'famille' \| 'date' \| 'none' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/register` (`bpm.reads.register`) · **`MPV + Astra`**<br>**Ex. 1 (Cycle courant)** : `{"demande":"CHUB.MOUVEMENTS.REGISTRE.LIRE","entree":{"period":"2026-12","scope":"life-with-projects","groupBy":"center"}}`<br>**Ex. 2 (Dépenses en retard par recherche)** : `{"demande":"CHUB.MOUVEMENTS.REGISTRE.LIRE","entree":{"direction":"charge","status":"late","q":"loyer"}}`<br>**Ex. 3 (Relevé bancaire par date réelle)** : `{"demande":"CHUB.MOUVEMENTS.REGISTRE.LIRE","entree":{"from":"2026-11-01","to":"2026-11-30","dateBasis":"realized"}}` | Consomme `periodes`, `operations`, `postings`, `echeances`, `sommesPeriodes`, `fnEnveloppes`, `fnVentilations`. Agrège opérations, occurrences de récurrences et charges validées des projets, calcule `nature`, `famille`, `totals`, `caps`, `paymentTrace` et `announcementTrace`. | Affiche le grand livre des mouvements (revenus et dépenses) avec filtrage multi-critères, recherche texte, regroupement au choix et totaux synchronisés. |
| **`CHUB.MOUVEMENTS.LIGNE.DETAIL`**<br>• **Var. 1 (Opération ponctuelle)** : `{ id: 'op_...', period?: 'YYYY-MM' }`<br>• **Var. 2 (Occurrence récurrente)** : `{ id: 'rec_...@YYYY-MM-DD', period?: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/lines/:id` (`bpm.reads.lineDetail`) · **`MPV + Astra`**<br>**Ex. 1 (Ponctuelle)** : `{"demande":"CHUB.MOUVEMENTS.LIGNE.DETAIL","entree":{"id":"op_abc123"}}`<br>**Ex. 2 (Occurrence)** : `{"demande":"CHUB.MOUVEMENTS.LIGNE.DETAIL","entree":{"id":"rec_xyz@2026-12-05","period":"2026-12"}}` | Résout `parseOccurrenceKey(id)` ou `om.owned('operation', id)`. Construit `line`, `definition`, `settlements[]`, `skipped[]`, `project`, `timing` et matrice de capacités `actions` (`canSettle`, `canEdit`, `canCancelEntry`, `canSkipOccurrence`, …). | Ouvre la fiche complète d'une ligne budgétaire avec son historique de règlements, ses échéances écartées, son lien projet et les gestes autorisés dessus. |
| **`CHUB.MOUVEMENTS.REVENUS.LIRE`**<br>• **Var. 1 (Courante)** : `{}`<br>• **Var. 2 (Ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/incomes` (`bpm.reads.incomes`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.MOUVEMENTS.REVENUS.LIRE","entree":{"period":"2026-12"}}` | Agrège les sources d'entrées d'argent (`receivedCents`, `expectedCents`, `sharePct`) et partitionne `settledLines`, `pendingLines`, `unrealizedLines`. | Présente une vue dédiée aux entrées d'argent de la période, réparties par source de revenu et état d'encaissement. |
| **`CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/due` (`bpm.reads.due`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE"}` | Consomme `perspectives` (`PROC_MB_perspectives`), `operations`, `postings`, `echeances`, `sommesPeriodes`, `fn*`. Liste les échéances non réglées jusqu'à aujourd'hui (`totalCents`) et non réalisées des périodes closes. | Regroupe toutes les échéances arrivées à terme ou en retard qui restent à pointer/régler. |
| **`CHUB.BUDGET.TYPE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/budget-type` (`bpm.reads.budgetType`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.BUDGET.TYPE.LIRE"}` | Consomme `monthly` (`PROC_MB_lot`), `echeances`, `periodes` et métriques `bpm.entreesType` / `bpm.chargesType` / `bpm.soldeType`. Retourne récurrences actives avec `monthlyAverageCents` et `settledInCycle[]`. | Affiche le « budget type » mensuel : toutes les charges et entrées récurrentes actives avec leurs équivalents mensuels moyens et le solde structurel. |
| **`CHUB.BUDGET.RECURRENCES.LISTER`**<br>• **Var. 1 (Tous budgets)** : `{}`<br>• **Var. 2 (Un budget précis)** : `{ budgetId: string }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/recurrences` (`budget.recurrences`) · **`BO-BPM seul`**<br>**Ex. 1** : `{"demande":"CHUB.BUDGET.RECURRENCES.LISTER"}`<br>**Ex. 2** : `{"demande":"CHUB.BUDGET.RECURRENCES.LISTER","entree":{"budgetId":"bud_vie_1"}}` | Lecture des définitions actives de `MQ_recurrences` enrichies de `monthlyAverageCents`, filtrée par `user_id` et optionnellement `budgetId`. | Retourne la liste brute des abonnements et mouvements récurrents configurés sur le budget de vie ou sur un projet donné. |
| **`CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE`**<br>• **Var. 1 (`cycle`)** : `{ source: 'cycle', period?, projectId? }`<br>• **Var. 2 (`patrimoine`)** : `{ source: 'patrimoine', period?, projectId? }`<br>• **Var. 3 (`all`)** : `{ source: 'all', period?, projectId? }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/project-flows` (`bpm.reads.projectFlows`) · **`MPV + Astra`**<br>**Ex. 1** : `{"demande":"CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE","entree":{"source":"cycle","period":"2026-12"}}`<br>**Ex. 2** : `{"demande":"CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE","entree":{"source":"patrimoine","projectId":"prj_42"}}` | Consomme `fnEnveloppes`, `fnVentilations`, `operations`, `postings`, `echeances`, `sommesPeriodes`. Filtre et totalise les dépenses/entrées issues des projets selon leur source d'imputation. | Permet de consulter séparément ce que les projets de la vie consomment sur le budget du cycle et ce qu'ils prélèvent directement sur le patrimoine. |
| **`CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE`**<br>• **Var. 1 (Défaut)** : `{}`<br>• **Var. 2 (Fenêtre)** : `{ cycles: number }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/reglements-par-cycle` (`bpm.reglementsParCycle`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE","entree":{"cycles":6}}` | Consomme `reglementsCycles` (`PROC_MP_reglements_cycles`), `vieSynthese`, `vieFinancement`, `projects`, `fn*`, `running`. Construit la matrice des règlements de projets par source et par cycle. | Donne un tableau historique multi-cycles des dépenses réellement réglées par chaque projet de la vie. |
| **`CHUB.MOUVEMENTS.HISTORIQUE.LIRE`**<br>• **Var. 1 (6 derniers cycles)** : `{}`<br>• **Var. 2 (Paginé)** : `{ before?, limit? }`<br>• **Var. 3 (Avec projection court terme)** : `{ before?, limit?, future: number }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/history` (`bpm.reads.history`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.MOUVEMENTS.HISTORIQUE.LIRE","entree":{"limit":12,"future":3}}` | Consomme `periodes`, `sommesPeriodes`, `running`, `M_closures`, `M_snapshots`. Retourne `rows[]` (`recorded`) + `futureRows[]` si `future > 0`. | Permet de lire l'évolution cycle par cycle des revenus, dépenses, soldes et du patrimoine (avec les prochains cycles prévus). |
| **`CHUB.MOUVEMENTS.APERCU.SIMULER`**<br>• **Var. 1 (Ponctuelle)** : `{ direction, amount, costCenterRef, cadence: 'once', date?, status?, realizedDate?, accountingDate?, fundingSource?, budgetId?, taskId?, label? }`<br>• **Var. 2 (Récurrence)** : `{ direction, amount, costCenterRef, cadence: 'weekly' \| 'monthly' \| 'yearly', firstDate, endDate?, budgetId?, taskId?, label? }` | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/operations/preview` (`bpm.reads.previewEntry`) · **`MPV + Astra`**<br>**Ex. 1 (Ponctuelle)** : `{"demande":"CHUB.MOUVEMENTS.APERCU.SIMULER","entree":{"direction":"charge","amount":180,"costCenterRef":"std:divers","cadence":"once","date":"2026-12-15","status":"realized"}}`<br>**Ex. 2 (Récurrence)** : `{"demande":"CHUB.MOUVEMENTS.APERCU.SIMULER","entree":{"direction":"charge","amount":49.9,"costCenterRef":"std:abonnements","cadence":"monthly","firstDate":"2026-12-01"}}` | Exécution 100 % mémoire (`om.simulate('previewEntry')`). Réévalue `bpm.soldeAttendu`, `bpm.resultatPeriode` et `bpm.patrimoineDisponible` avant/après. Retourne `{ mutation: false, before, after, source, accountingDate, note }`. | Montre instantanément à l'utilisateur l'effet d'une saisie sur son solde et son patrimoine **avant** qu'il ne clique sur Enregistrer. |

---

### A1.6 — Domaine 5 : Saisie & Cycle de vie des Opérations et Récurrences (`BPM` — 10 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.ENTREE.CREER`**<br>• **Var. 1 (Ponctuelle prévue)** : `{ direction, label, amount, costCenterRef, cadence?: 'once', date, status?: 'planned', budgetId?, taskId?, fundingSource?, note? }`<br>• **Var. 2 (Ponctuelle réglée)** : `{ ..., date, status: 'realized', realizedDate?, accountingDate?, realizedAmount?, fundingSource? }`<br>• **Var. 3 (Projet + financement atomique)** : `{ ..., budgetId, taskId, status: 'realized', fund: true }`<br>• **Var. 4 (Récurrence)** : `{ direction, label, amount, costCenterRef, cadence: 'weekly' \| 'monthly' \| 'yearly', firstDate, endDate?, ... }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/operations` (`budget.createEntry` + `withCapAlerts`) · **`MPV + Astra`**<br>**Ex. 1 (Dépense réglée)** : `{"demande":"CHUB.ENTREE.CREER","entree":{"direction":"charge","label":"Courses bio","amount":64.8,"date":"2026-12-10","costCenterRef":"std:alimentation","status":"realized"},"contexte":{"requestKey":"op-101"}}`<br>**Ex. 2 (Récurrence mensuelle)** : `{"demande":"CHUB.ENTREE.CREER","entree":{"direction":"income","label":"Salaire","amount":3200,"cadence":"monthly","firstDate":"2026-12-01","costCenterRef":"std:salaires"},"contexte":{"requestKey":"rec-102"}}`<br>**Ex. 3 (Dépense tâche financée)** : `{"demande":"CHUB.ENTREE.CREER","entree":{"direction":"charge","label":"Peinture","amount":120,"date":"2026-12-12","costCenterRef":"std:divers","budgetId":"bud_prj_1","taskId":"tsk_1","status":"realized","fund":true},"contexte":{"requestKey":"op-103"}}` | Commande idempotente sur `MQ_operations` ou `MQ_recurrences`. Si `fund: true` sur projet en régime tâches, accorde part/dépassement dans la même transaction et synchronise `MP_tasks`. Retourne `{ replayed, operation? \| recurrence?, capAlerts[] }`. | Enregistre une dépense ou entrée d'argent ponctuelle (prévue ou déjà payée) ou crée un mouvement récurrent, en signalant tout plafond dépassé. |
| **`CHUB.OPERATION.MODIFIER`**<br>• **Var. 1 (Édition champs)** : `{ id, label?, amount?, date?, costCenterRef?, note?, taskId?, fundingSource?, realizedAmount?, realizedDate?, accountingDate? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/operations/:id` (`budget.updateOperation` + `withCapAlerts`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OPERATION.MODIFIER","entree":{"id":"op_abc123","amount":68.5,"label":"Courses bio + pain"},"contexte":{"expectedRevision":1}}` | Piston `M_EXT_L_muter` sur `MQ_operations` avec garde `M_EXT_G_verifierEcriture` (verrou de clôture, projet abandonné). Recalcule la jauge tâche et retourne `capAlerts[]`. | Corrige les informations d'une opération existante (montant, date, poste, libellé, tâche rattachée) dans un cycle non clos. |
| **`CHUB.OPERATION.REGLER`**<br>• **Var. 1 (Simple)** : `{ id, realizedAmount?, realizedDate?, accountingDate?, fundingSource? }`<br>• **Var. 2 (Financé sur projet)** : `{ id, ..., fund: true }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/operations/:id/realize` (`budget.realizeOperation` + `withCapAlerts`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OPERATION.REGLER","entree":{"id":"op_abc123","realizedAmount":65,"realizedDate":"2026-12-11"},"contexte":{"expectedRevision":1}}` | Passe `MQ_operations.status` de `'planned'` à `'realized'`, contrôle verrou de cycle et enveloppe/tâche (sauf `fund: true`), met à jour `MP_tasks` et retourne `capAlerts[]`. | Pointe une échéance prévue comme effectivement encaissée ou payée (avec montant réel et date réelle éventuels). |
| **`CHUB.OPERATION.ANNULER_REGLEMENT`**<br>• **Var. 1** : `{ id }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/operations/:id/cancel-realization` (`budget.cancelRealization`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OPERATION.ANNULER_REGLEMENT","entree":{"id":"op_abc123"},"contexte":{"expectedRevision":2}}` | Piston `M_EXT_L_muter` : repasse `status` de `'realized'` à `'planned'`, efface `realizedDate`/`realizedAmountCents`/`accountingDate`, refuse si cycle clos, recalcule `MP_tasks`. | Annule un pointage fait par erreur pour remettre l'opération en attente de règlement. |
| **`CHUB.OPERATION.ANNULER`**<br>• **Var. 1 (Sans motif)** : `{ id }`<br>• **Var. 2 (Avec motif)** : `{ id, reason: string }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/operations/:id/cancel` (`budget.cancelOperation`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OPERATION.ANNULER","entree":{"id":"op_abc123","reason":"Doublon de saisie"},"contexte":{"expectedRevision":2}}` | Piston `M_EXT_L_muter` : passe `status = 'cancelled'` (conservation pour traçabilité, sortie des totaux), refusé en période close, met à jour `MP_tasks`. | Supprime fonctionnellement une opération ponctuelle (doublon ou erreur) afin qu'elle ne compte plus dans le budget. |
| **`CHUB.RECURRENCE.MODIFIER`**<br>• **Var. 1 (Futur seul)** : `{ id, label?, amount?, cadence?, firstDate?, endDate?, costCenterRef?, note?, taskId?, fundingSource? }`<br>• **Var. 2 (Avec règlements du cycle)** : `{ id, ..., alsoSettled: true \| string[] }`<br>• **Var. 3 (Arrêt + purge fenêtre)** : `{ id, endDate, removeSettledIn?: { from, to } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/recurrences/:id` (`budget.updateRecurrence` + `withCapAlerts`) · **`MPV + Astra`**<br>**Ex. 1 (Hausse loyer)** : `{"demande":"CHUB.RECURRENCE.MODIFIER","entree":{"id":"rec_loyer","amount":980,"alsoSettled":true},"contexte":{"expectedRevision":3}}`<br>**Ex. 2 (Résiliation)** : `{"demande":"CHUB.RECURRENCE.MODIFIER","entree":{"id":"rec_abo","endDate":"2026-12-31"},"contexte":{"expectedRevision":1}}` | Met à jour `MQ_recurrences`, ajuste/annule les règlements ciblés selon `alsoSettled`/`removeSettledIn`, met à jour `MP_tasks` et retourne `{ recurrence, scope, capAlerts[] }`. | Modifie une charge ou un revenu récurrent (montant, rythme, poste, date de fin) avec choix de répercuter ou non sur les échéances déjà réglées du cycle. |
| **`CHUB.RECURRENCE.REGLER_ECHEANCE`**<br>• **Var. 1 (Simple)** : `{ recurrenceId, occurrenceDate, realizedAmount?, realizedDate?, accountingDate?, fundingSource?, note? }`<br>• **Var. 2 (Financé projet)** : `{ ..., fund: true }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/recurrences/:id/settle` (`budget.settleOccurrence` + `withCapAlerts`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.RECURRENCE.REGLER_ECHEANCE","entree":{"recurrenceId":"rec_loyer","occurrenceDate":"2026-12-05","realizedAmount":950,"realizedDate":"2026-12-04"},"contexte":{"requestKey":"settle-dec-loyer"}}` | Commande idempotente créant l'opération réalisée matérialisant `(recurrenceId, occurrenceDate)` dans `MQ_operations`, vérifiant enveloppe/verrou et retournant `capAlerts[]`. | Valide le paiement ou l'encaissement réel d'une échéance précise d'un mouvement récurrent. |
| **`CHUB.RECURRENCE.ECARTER_ECHEANCE`**<br>• **Var. 1 (Sans motif)** : `{ recurrenceId, occurrenceDate }`<br>• **Var. 2 (Avec motif)** : `{ recurrenceId, occurrenceDate, reason: string }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/recurrences/:id/skip` (`budget.skipOccurrence`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.RECURRENCE.ECARTER_ECHEANCE","entree":{"recurrenceId":"rec_salle","occurrenceDate":"2026-12-15","reason":"Mois offert"},"contexte":{"requestKey":"skip-dec-salle"}}` | Commande idempotente créant une opération `'cancelled'` sur `(recurrenceId, occurrenceDate)` dans `MQ_operations` sans interrompre la série récurrente. | Écarte ponctuellement une échéance qui n'aura pas lieu tout en conservant la récurrence active. |
| **`CHUB.RECURRENCE.RETABLIR_ECHEANCE`**<br>• **Var. 1** : `{ recurrenceId, occurrenceDate }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/recurrences/:id/restore` (`budget.restoreOccurrence`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.RECURRENCE.RETABLIR_ECHEANCE","entree":{"recurrenceId":"rec_salle","occurrenceDate":"2026-12-15"},"contexte":{"expectedRevision":2}}` | Piston `M_EXT_L_muter` rouvrant l'opération d'écartement liée à `(recurrenceId, occurrenceDate)` tant que le cycle n'est pas clos. | Rétablit une échéance précédemment écartée pour qu'elle redevienne attendue dans le cycle. |
| **`CHUB.RECURRENCE.ANNULER`**<br>• **Var. 1 (Définition seule)** : `{ id, reason? }`<br>• **Var. 2 (Avec fenêtre)** : `{ id, reason?, removeIn: { from, to } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/recurrences/:id/cancel` (`budget.cancelRecurrence`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.RECURRENCE.ANNULER","entree":{"id":"rec_err","reason":"Créée par erreur","removeIn":{"from":"2026-12-01","to":"2026-12-31"}},"contexte":{"expectedRevision":1}}` | Passe `MQ_recurrences` à annulé ; si `removeIn` est fourni, annule dans la même transaction les règlements de cette fenêtre (hors cycles clos). | Supprime une définition récurrente saisie par erreur (et éventuellement ses règlements de la période ouverte). |

---

### A1.7 — Domaine 6 : Postes & Plafonds de dépenses (`BPM` — 8 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.POSTES.CATALOGUE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/cost-centers` (`budget.costCenters`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.POSTES.CATALOGUE.LIRE"}` | Fusionne le catalogue global des postes standard et les postes personnalisés de la partition utilisateur (`MB_cost_centers`). | Fournit la liste complète des postes de dépenses et de revenus utilisables dans les formulaires de saisie. |
| **`CHUB.POSTES.CREER`**<br>• **Var. 1 (Dépense)** : `{ label: string, direction: 'charge' }`<br>• **Var. 2 (Revenu)** : `{ label: string, direction: 'income' }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/cost-centers` (`budget.addCustomCostCenter`) · **`MPV + Astra`**<br>**Ex. 1 (Charge)** : `{"demande":"CHUB.POSTES.CREER","entree":{"label":"Sport","direction":"charge"},"contexte":{"requestKey":"cc-sport-1"}}`<br>**Ex. 2 (Revenu)** : `{"demande":"CHUB.POSTES.CREER","entree":{"label":"Revenus locatifs","direction":"income"},"contexte":{"requestKey":"cc-loc-1"}}` | Commande idempotente créant un enregistrement dans `MB_cost_centers` (unicité libellé/sens sur le profil) et retournant `{ replayed, costCenterId, costCenters[] }`. | Permet à l'utilisateur d'ajouter un poste budgétaire personnel. |
| **`CHUB.POSTES.SYNTHESE.LIRE`**<br>• **Var. 1 (Charges courantes)** : `{}`<br>• **Var. 2 (Période/sens)** : `{ period?: 'YYYY-MM', direction?: 'charge' \| 'income' }`<br>• **Var. 3 (Inclure à 0)** : `{ period?, direction?, all: true }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/centers` (`bpm.reads.centers`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.POSTES.SYNTHESE.LIRE","entree":{"period":"2026-12","direction":"charge","all":true}}` | Consomme `postes` et `postesTotaux` (`PROC_MB_postes`, `PROC_MB_postes_totaux`). Retourne `basis` et pour chaque poste payé, reste à payer, plafond, marge, part en %. | Donne la répartition du budget par poste de dépense ou de revenu sur la période, avec consommation par rapport aux plafonds. |
| **`CHUB.POSTES.DETAIL.LIRE`**<br>• **Var. 1 (Courante)** : `{ ref: string }`<br>• **Var. 2 (Ciblée)** : `{ ref: string, period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/centers/:ref` (`bpm.reads.centerDetail`) · **`MPV + Astra`**<br>**Ex. 1 (Standard)** : `{"demande":"CHUB.POSTES.DETAIL.LIRE","entree":{"ref":"std:logement","period":"2026-12"}}`<br>**Ex. 2 (Personnalisé)** : `{"demande":"CHUB.POSTES.DETAIL.LIRE","entree":{"ref":"cc_sport"}}` | Consomme `postes`, `postesTotaux`, `operations`, `postings`, `echeances`, `sommesPeriodes`. Retourne détail, lignes partitionnées, projets impliqués, plafond (`cap`) et seuils (`levels`). | Ouvre la fiche détaillée d'un poste budgétaire avec toutes ses dépenses/entrées, les projets qui l'alimentent et sa jauge de plafond. |
| **`CHUB.PLAFONDS.LIRE`**<br>• **Var. 1 (Courante)** : `{}`<br>• **Var. 2 (Ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/spending-caps` (`bpm.reads.spendingCaps`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PLAFONDS.LIRE","entree":{"period":"2026-12"}}` | Consomme `postes`, `postesTotaux` + `M_budget_caps` (ou `M_snapshot_items` kind `'cap'` en Live-or-Frozen si période close). Retourne consommation, marges, alertes et seuils. | Affiche le tableau des plafonds de dépenses de la période (consommé, reste, dépassements non bloquants). |
| **`CHUB.PLAFONDS.REVUE.LIRE`**<br>• **Var. 1 (Courante)** : `{}`<br>• **Var. 2 (Ciblée)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/caps-review` (`bpm.reads.capsReview`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.PLAFONDS.REVUE.LIRE","entree":{"period":"2026-12"}}` | Analyse chaque poste dépassé ou tendu en identifiant les lignes responsables (récurrences vs ponctuelles, antériorité). | Aide l'utilisateur à comprendre **pourquoi** un plafond est dépassé en remontant les dépenses exactes responsables. |
| **`CHUB.PLAFONDS.APERCU.SIMULER`**<br>• **Var. 1 (Nouvelle saisie)** : `{ direction, amount, costCenterRef, cadence, date?, firstDate?, budgetId? }`<br>• **Var. 2 (Modification)** : `{ ..., replaceId: string }`<br>• **Var. 3 (Règlement occurrence)** : `{ ..., settle: true, recurrenceId, occurrenceDate }` | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/caps/preview` (`bpm.reads.previewCaps`) · **`MPV + Astra`**<br>**Ex. 1** : `{"demande":"CHUB.PLAFONDS.APERCU.SIMULER","entree":{"direction":"charge","amount":140,"costCenterRef":"std:alimentation","cadence":"once","date":"2026-12-18"}}`<br>**Ex. 2 (Édition)** : `{"demande":"CHUB.PLAFONDS.APERCU.SIMULER","entree":{"direction":"charge","amount":190,"costCenterRef":"std:alimentation","cadence":"once","date":"2026-12-18","replaceId":"op_abc123"}}` | Calcul pur sans mutation sur la période cible du poste. Calcule l'avant/après du plafond concerné (taux de consommation, dépassement éventuel). | Prévient l'utilisateur en temps réel pendant sa saisie si le montant tapé va franchir le plafond fixé sur ce poste. |
| **`CHUB.PLAFONDS.DEFINIR`**<br>• **Var. 1 (Fusion / retrait `null`)** : `{ merge: true, caps: { [ref]: number \| null } }`<br>• **Var. 2 (Remplacement complet)** : `{ merge?: false, caps: { [ref]: number } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/caps` (`budget.setCaps`) · **`MPV + Astra`**<br>**Ex. 1 (Ajuster + retirer)** : `{"demande":"CHUB.PLAFONDS.DEFINIR","entree":{"merge":true,"caps":{"std:alimentation":550,"std:loisirs":null}},"contexte":{"expectedRevision":4}}`<br>**Ex. 2 (Remplacement)** : `{"demande":"CHUB.PLAFONDS.DEFINIR","entree":{"merge":false,"caps":{"std:alimentation":500,"std:transport":200}},"contexte":{"expectedRevision":5}}` | Met à jour `M_budget_caps` via `patchCaps` (`active` / `removed`) et incrémente la révision de `MB_budgets`. Les plafonds ne bloquent jamais une écriture. | Fixe, ajuste ou supprime les plafonds mensuels par poste de dépense. |

---

### A1.8 — Domaine 7 : Clôture de cycle & Bilans historiques (`BPM` — 9 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.CLOTURE.PARCOURS.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/closing` (`bpm.closingJourney`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.CLOTURE.PARCOURS.LIRE"}` | Consomme `cloturePoints`, `cloture`, `clotureImpacts` (`PROC_CL_cloture*`), reconstitue `cycleActions`, exécute `closingChecks`, calcule `percent`, `canClose`, `targets[]` et `impacts`. | Affiche l'intégralité de l'écran « Clôture du cycle » : checklist, contrôles bloquants, journal d'activité et impacts prévus sur le cycle suivant. |
| **`CHUB.CLOTURE.RESUME_CADRE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/closing/brief` (`bpm.closingBrief`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.CLOTURE.RESUME_CADRE.LIRE"}` | Version allégée (`journeyOf(..., { full: false })`) sans journal complet ni impacts détaillés. Retourne phase, période, pourcentage, `closingMode` et compteurs. | Alimente le bandeau/indicateur permanent de clôture dans le cadre de navigation sans alourdir chaque changement de page. |
| **`CHUB.CLOTURE.DECIDER`**<br>• **Var. 1 (Reporter vers cible)** : `{ periodKey, defer: { pointId, toPeriodKey } }`<br>• **Var. 2 (Annuler report)** : `{ periodKey, defer: { pointId, toPeriodKey: null } }`<br>• **Var. 3 (Forme historique)** : `{ periodKey, carry: { lineId, value?: boolean } }` | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/closing/decisions` (`bpm.closingDecision`) · **`MPV + Astra`**<br>**Ex. 1 (Reporter)** : `{"demande":"CHUB.CLOTURE.DECIDER","entree":{"periodKey":"2026-11","defer":{"pointId":"op_facture_9","toPeriodKey":"2026-12"}}}`<br>**Ex. 2 (Annuler)** : `{"demande":"CHUB.CLOTURE.DECIDER","entree":{"periodKey":"2026-11","defer":{"pointId":"op_facture_9","toPeriodKey":null}}}` | Piston `M_EXT_L_muter` + levier `M_EXT_L_reporter` sur `M_closing_decisions` (`active` / `cancelled`). Vérifie que le point n'est ni bloquant ni clos et que la cible est dans les 24 prochains cycles. Retourne `ClosingJourney`. | Permet à l'utilisateur de reporter une échéance non réglée (ou décision en attente) sur un cycle ultérieur — ou d'annuler ce report avant de clôturer. |
| **`CHUB.CLOTURE.FINALISER`**<br>• **Var. 1** : `{ periodKey: 'YYYY-MM', expectedResultCents: number }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/closing/finalize` (`bpm.finalizeClosing`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.CLOTURE.FINALISER","entree":{"periodKey":"2026-11","expectedResultCents":84500},"contexte":{"requestKey":"close-2026-11"}}` | Commande atomique idempotente (`creation: true`). Exige `percent === 100` et 0 blocage. Écrit `M_closures`, `PT_capitalizations`, fige `M_snapshots` + `M_snapshot_items`, exécute `M_EXT_L_cloturer` (reports glissants) et lève le verrou du cycle suivant. | Clôture définitivement le cycle terminé : fige son bilan, verse son résultat au patrimoine, inscrit les reports et déverrouille le cycle suivant. |
| **`CHUB.CLOTURE.APERCU.LIRE`**<br>• **Var. 1 (Première ouverte)** : `{}`<br>• **Var. 2 (Période précise)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/closures/preview` (`bpm.closingPreview`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.CLOTURE.APERCU.LIRE","entree":{"period":"2026-11"}}` | Appelle `closingContract()` pour produire l'aperçu comptable exact du résultat à capitaliser (`resultCents`, éligibilité, motif éventuel) sans charger tout le parcours UI. | Donne un aperçu chiffré rapide du résultat qui serait versé au patrimoine si la période était clôturée maintenant. |
| **`CHUB.CLOTURES.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/closures` (`bpm.closures`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.CLOTURES.LISTER"}` | Lit `M_closures` de la liaison active (ordre antéchronologique), enrichies par `PT_capitalizations` et `M_snapshots`. | Liste toutes les clôtures enregistrées avec leur résultat capitalisé et leurs dates. |
| **`CHUB.CLOTURE.DIRECTE.EXECUTER`**<br>• **Var. 1** : `{ periodKey: 'YYYY-MM', expectedResultCents: number }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/closures` (`bpm.closePeriod`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.CLOTURE.DIRECTE.EXECUTER","entree":{"periodKey":"2026-11","expectedResultCents":84500},"contexte":{"requestKey":"close-dir-2026-11"}}` | Commande idempotente appelant directement `recordClosure` (`M_closures` + `PT_capitalizations` + `M_snapshots`, sans étape interactive de reports `closingDecision`). | Clôture comptablement une période terminée directement (import, automatisation ou interface simplifiée). |
| **`CHUB.BILANS.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/bilans` (`bpm.bilans.list`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.BILANS.LISTER"}` | Consomme `bilans`, `bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre`, `allocations` (`PROC_CL_bilans*`) + `M_snapshots` (Live-or-Frozen). | Affiche la liste des bilans de tous les cycles (clos figés et cycle en cours calculé en direct), avec tendances et coût des projets. |
| **`CHUB.BILANS.DETAIL.LIRE`**<br>• **Var. 1** : `{ periodKey: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/bilans/:periodKey` (`bpm.bilans.detail`) · **`MPV + Astra`**<br>**Ex. 1 (Clos figé)** : `{"demande":"CHUB.BILANS.DETAIL.LIRE","entree":{"periodKey":"2026-11"}}`<br>**Ex. 2 (En cours live)** : `{"demande":"CHUB.BILANS.DETAIL.LIRE","entree":{"periodKey":"2026-12"}}` | Live-or-Frozen : période close → lit le bilan figé dans `M_snapshots` (`source: 'enregistré'`) + `M_snapshot_items` ; sinon assemble en direct depuis `PROC_CL_bilans*` (`source: 'calculé'`). | Ouvre le bilan complet d'un cycle précis : flux, charges par nature, top postes, dépassements, projets financés, patrimoine avant/après et faits marquants. |

---

### A1.9 — Domaine 8 : Patrimoine, Vision, Projection & Objectifs datés (`BPM` — 8 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PATRIMOINE.MODIFIER`**<br>• **Var. 1 (Objectif seul)** : `{ objective: number \| null }`<br>• **Var. 2 (Point de départ, si non figé)** : `{ openingStock?, openingDate?, objective? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/patrimoine` (`patrimoine.updatePatrimoine`) · **`Astra seul`**<br>**Ex.** : `{"demande":"CHUB.PATRIMOINE.MODIFIER","entree":{"objective":100000},"contexte":{"expectedRevision":2}}` | Modifie `PT_patrimoines` (refuse modification de `openingStock`/`openingDate` si déjà figé). Met à jour `objectiveCents`. | Définit le patrimoine de départ (à l'initialisation) ou met à jour l'objectif patrimonial cible. |
| **`CHUB.VISION.MODIFIER`**<br>• **Var. 1 (Hypothèses projection)** : `{ horizonYears?, annualReturnPct?, inflationPct?, inflationSource?, contribution?, contributionCadence? }`<br>• **Var. 2 (Épargne / excédent)** : `{ savingsTarget?, surplus?: { target, periods, startKey } \| null }`<br>• **Var. 3 (Cap unifié + objectif patrimoine)** : `{ ..., wealthTarget: { expectedRevision, objective } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/vision` (`bpm.updateVision`) · **`Astra seul`** *(utilisé par `saveCap`)*<br>**Ex.** : `{"demande":"CHUB.VISION.MODIFIER","entree":{"horizonYears":15,"annualReturnPct":4.5,"inflationPct":2,"savingsTarget":800,"wealthTarget":{"expectedRevision":2,"objective":150000}},"contexte":{"expectedRevision":3}}` | Piston `M_EXT_L_muter('updateVision')` sur `CL_bpm_compositions`. Met à jour atomiquement `PT_patrimoines` et `MB_budgets` (`savingsTargetCents`, `surplus*`). | Enregistre en une seule action le cap financier : épargne visée par cycle, objectif patrimonial, horizon, rendement estimé et inflation. |
| **`CHUB.PROJECTION.CALCULER`**<br>• **Var. 1 (Standard)** : `{}`<br>• **Var. 2 (Base épargne visée)** : `{ basis: 'savings-goal' }`<br>• **Var. 3 (Simulation hypothèses)** : `{ basis?, horizon?, rate?, inflation?, contribution? }`<br>• **Var. 4 (Effort supplémentaire)** : `{ ..., extra: number }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/projection` (`bpm.reads.projection`) · **`MPV + Astra`**<br>**Ex. 1 (Défaut)** : `{"demande":"CHUB.PROJECTION.CALCULER"}`<br>**Ex. 2 (Simulation +200 €/mois)** : `{"demande":"CHUB.PROJECTION.CALCULER","entree":{"basis":"savings-goal","horizon":15,"rate":4.5,"inflation":2,"extra":200}}` | Lecture pure sans mutation. Exécute l'organe simulateur `M10` (`patrimoine.project`), évalue la couverture de chaque objectif (`funded \| partial \| unfunded \| outOfHorizon`), calcule `baseline` + `difference` si `extra ≠ 0`. | Projette la trajectoire du patrimoine année par année (nominal et réel), mesure la couverture des objectifs datés et permet des simulations « et si ? ». |
| **`CHUB.OBJECTIFS.PROVISIONS.LIRE`**<br>• **Var. 1 (Aujourd'hui)** : `{}`<br>• **Var. 2 (Fin de période)** : `{ period: 'YYYY-MM' }` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/events` (`bpm.reads.events`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.OBJECTIFS.PROVISIONS.LIRE","entree":{"period":"2026-12"}}` | Calcule pour chaque `PT_life_goals` actif `futureCostCents` (ajusté inflation), périodes restantes et `provisionPerPeriodCents`. | Indique combien provisionner chaque mois pour préparer chacun des objectifs datés en tenant compte de l'inflation. |
| **`CHUB.OBJECTIFS.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/goals` (`bpm.goals`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OBJECTIFS.LISTER"}` | Liste les objectifs actifs (`removed = false`) de `PT_life_goals`, triés par date. | Affiche la liste des grands objectifs de vie datés (achat, études, retraite, sécurité, transmission…). |
| **`CHUB.OBJECTIFS.CREER`**<br>• **Var. 1** : `{ label, type: 'etudes' \| 'retraite' \| 'achat' \| 'securite' \| 'transmission' \| 'autre', date: 'YYYY-MM-DD', targetToday: number }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/goals` (`bpm.createGoal`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OBJECTIFS.CREER","entree":{"label":"Apport résidence","type":"achat","date":"2030-06-01","targetToday":45000},"contexte":{"requestKey":"goal-immo-1"}}` | Commande idempotente créant un objectif dans `PT_life_goals` (`targetTodayCents`, validation contre `GOAL_TYPES`). | Ajoute un nouvel objectif financier daté à la trajectoire patrimoniale. |
| **`CHUB.OBJECTIFS.MODIFIER`**<br>• **Var. 1** : `{ id, label?, type?, date?, targetToday? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/goals/:id` (`bpm.updateGoal`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OBJECTIFS.MODIFIER","entree":{"id":"obj_immo","targetToday":50000,"date":"2031-06-01"},"contexte":{"expectedRevision":1}}` | Met à jour `PT_life_goals` avec contrôle de révision optimiste et recalcule automatiquement les projections suivantes. | Modifie le libellé, la nature, l'échéance ou le montant cible d'un objectif de vie. |
| **`CHUB.OBJECTIFS.SUPPRIMER`**<br>• **Var. 1** : `{ id }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/goals/:id/remove` (`bpm.removeGoal`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.OBJECTIFS.SUPPRIMER","entree":{"id":"obj_immo"},"contexte":{"expectedRevision":2}}` | Suppression logique (`removed = true`) dans `PT_life_goals` (traçabilité OM préservée). | Retire un objectif de vie qui n'est plus d'actualité de la liste et de la projection. |

---

### A1.10 — Domaine 9 : Projets de la vie, Tâches & Financement (`BPM` — 20 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (jeux de données & variations) | Appel `CHUB → BPM (N3)`, Exposition & Exemples concrets | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PROJETS.VUE_ENSEMBLE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/projects` (`bpm.projects.overview`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJETS.VUE_ENSEMBLE.LIRE"}` | Consomme `projects`, `tasks`, `vieSynthese`, `vieFinancement`, `fnEnveloppes`, `fnVentilations`, `fnAbandon`, `overruns`, `operations`, `postings`, `running`. Retourne `lifeProject`, `life`, `projects[]` et `candidates[]`. | Affiche le tableau de bord de tous les projets de la vie : enveloppes, consommé, disponible, alertes et demandes en attente. |
| **`CHUB.PROJETS.CREER`**<br>• **Var. 1 (Minimal)** : `{ title, description?, priority?, startDate?, dueDate? }`<br>• **Var. 2 (Avec enveloppe)** : `{ ..., amount, fundingSource?: 'cycle' \| 'patrimoine' }`<br>• **Var. 3 (Règles coût / essentiel)** : `{ ..., taskCostMode?: 'time-left' \| 'time-spent', hourlyRate?, essential? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/projects` (`bpm.projects.createProject`) · **`MPV + Astra`**<br>**Ex. 1 (Minimal)** : `{"demande":"CHUB.PROJETS.CREER","entree":{"title":"Voyage Japon","priority":"medium"},"contexte":{"requestKey":"prj-jap-1"}}`<br>**Ex. 2 (Complet patrimoine)** : `{"demande":"CHUB.PROJETS.CREER","entree":{"title":"Rénovation cuisine","amount":6000,"fundingSource":"patrimoine","taskCostMode":"time-left","hourlyRate":45,"essential":true},"contexte":{"requestKey":"prj-cuis-1"}}` | Crée en 1 transaction : `MP_core_projects` + `M_envelopes` + détail `FN_envelope_rules` + `MB_budgets` (`role = 'standard'`). Retourne `{ replayed, coreProjectId, budgetId, detail }`. | Crée un nouveau projet de la vie prêt à recevoir des tâches, avec son enveloppe financière, sa source et son caractère essentiel éventuel. |
| **`CHUB.PROJETS.ADOPTER_NOYAU`**<br>• **Var. 1 (Titre existant)** : `{ coreProjectId }`<br>• **Var. 2 (Nom budgétaire)** : `{ coreProjectId, name }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/projects/adopt` (`bpm.projects.adoptProject`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJETS.ADOPTER_NOYAU","entree":{"coreProjectId":"prj_42","name":"Budget Projet 42"},"contexte":{"requestKey":"adopt-42"}}` | Commande idempotente rattachant un `MP_core_projects` existant (non racine) à un nouveau `MB_budgets` standard fils du budget de vie. | Intègre un projet existant du noyau transverse dans le suivi budgétaire des projets de la vie. |
| **`CHUB.PROJETS.DETAIL.LIRE`**<br>• **Var. 1** : `{ coreProjectId: string }` *(ou `{ id }`)* | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/projects/:id` (`bpm.projects.projectDetail`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJETS.DETAIL.LIRE","entree":{"coreProjectId":"prj_42"}}` | Charge `MP_core_projects`, `MB_budgets`, `M_envelopes` + `FN_envelope_rules`, `MP_tasks`, `M_envelope_*`, charges, `cycleChecks` et aperçu `abandon`. | Ouvre la fiche complète d'un projet : jauge budgétaire, tâches et parts, dépenses, demandes, dépassements, retours attendus et contrôles. |
| **`CHUB.PROJETS.BRANCHES_VIE.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/life-projects` (`bpm.lifeProjects`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.PROJETS.BRANCHES_VIE.LISTER"}` | Retourne la vue allégée des budgets standards enfants de la composition BPM (`lifeProjects(state, comp)`). | Liste de façon légère les projets rattachés au budget de vie (sans tout le détail des tâches et charges). |
| **`CHUB.PROJETS.BRANCHE_VIE.CREER`**<br>• **Var. 1** : `{ name?, project?: { title?, description? }, tasks: [{ title, ... }, ...] }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/life-projects` (`bpm.createLifeProject`) · **`BO-BPM seul`**<br>**Ex.** : `{"demande":"CHUB.PROJETS.BRANCHE_VIE.CREER","entree":{"name":"Jardin","tasks":[{"title":"Achat plantes"},{"title":"Arrosage"}]},"contexte":{"requestKey":"lp-jardin-1"}}` | Commande idempotente créant `MP_core_projects` + `MB_budgets` standard + ≥ 1 tâche initiale `MP_tasks`. | Crée en un appel une branche projet accompagnée de ses tâches initiales. |
| **`CHUB.TACHES.VUE_ENSEMBLE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/chub/demande` → `GET /api/bpm/tasks` (`bpm.projects.tasksOverview`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.TACHES.VUE_ENSEMBLE.LIRE"}` | Consomme `projects`, `tasks`, `fnEnveloppes`, `fnVentilations`, `operations`, `postings`. Liste toutes les tâches budgétées (`TaskBudget`) et les tâches libres `attachable[]`. | Affiche le tableau transversal de toutes les tâches des projets de la vie avec leur avancement temps et financier. |
| **`CHUB.TACHES.CREER`**<br>• **Var. 1 (Rattachée)** : `{ title, projectId, description?, status?, plannedHours?, spentHours?, startDate?, dueDate? }`<br>• **Var. 2 (Libre)** : `{ title, projectId?: null, ... }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/tasks` (`bpm.projects.createTask`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.TACHES.CREER","entree":{"title":"Poser le parquet","projectId":"prj_42","plannedHours":16,"dueDate":"2027-01-20"},"contexte":{"requestKey":"tsk-parq-1"}}` | Commande idempotente créant `MP_tasks` ; vérifie que le projet ciblé est un projet standard non abandonné. | Ajoute une tâche (rattachée à un projet ou préparée librement) avec ses dates et heures prévues. |
| **`CHUB.PROJET.ENVELOPPE.ALLOUER`**<br>• **Var. 1 (Montant seul)** : `{ budgetId, amount }`<br>• **Var. 2 (Montant + source)** : `{ budgetId, amount, fundingSource: 'cycle' \| 'patrimoine' }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/project-budgets/:id/allocation` (`bpm.projects.allocate`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.ENVELOPPE.ALLOUER","entree":{"budgetId":"bud_prj_42","amount":3500,"fundingSource":"cycle"},"contexte":{"expectedRevision":1}}` | Piston `M_EXT_L_muter` sur `M_envelopes` + synchro `MP_core_projects.envelopeAmountCents`. Refuse changement de source si des dépenses existent déjà. | Attribue ou ajuste le montant de l'enveloppe budgétaire d'un projet (et sa source tant qu'aucune dépense n'est réglée). |
| **`CHUB.PROJET.REGLES_COUT.MODIFIER`**<br>• **Var. 1 (Mode)** : `{ budgetId, mode: 'time-left' \| 'time-spent' }`<br>• **Var. 2 (Taux)** : `{ budgetId, hourlyRate: number \| null }`<br>• **Var. 3 (Essentiel)** : `{ budgetId, essential: boolean }`<br>• **Var. 4 (Combinée)** : `{ budgetId, mode?, hourlyRate?, essential? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/project-budgets/:id/task-cost` (`bpm.projects.setTaskCost`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.REGLES_COUT.MODIFIER","entree":{"budgetId":"bud_prj_42","mode":"time-spent","hourlyRate":50,"essential":false},"contexte":{"expectedRevision":2}}` | Met à jour `FN_envelope_rules` via `PROC_FN_envelope_rules` (invalidation `M_versions` O(1) automatique sur `PROC_FN_ventilations`) sans polluer `M_envelopes`. | Configure la valorisation horaire des tâches du projet (taux €/h, mode de calcul) et son classement essentiel. |
| **`CHUB.TACHE.PART.DEFINIR`**<br>• **Var. 1 (Allouer)** : `{ budgetId, taskId, amount }`<br>• **Var. 2 (Retirer)** : `{ budgetId, taskId, amount: null }`<br>• **Var. 3 (Avec dépassement)** : `{ budgetId, taskId, amount, authorizeOverrun: true, note? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/project-budgets/:id/shares/:taskId` (`bpm.projects.setTaskShare`) · **`MPV + Astra`**<br>**Ex. 1 (Part normale)** : `{"demande":"CHUB.TACHE.PART.DEFINIR","entree":{"budgetId":"bud_prj_42","taskId":"tsk_1","amount":800},"contexte":{"expectedRevision":2}}`<br>**Ex. 2 (Avec dépassement)** : `{"demande":"CHUB.TACHE.PART.DEFINIR","entree":{"budgetId":"bud_prj_42","taskId":"tsk_1","amount":4000,"authorizeOverrun":true,"note":"Devis révisé"},"contexte":{"expectedRevision":3}}` | Écrit dans `FN_envelope_allocations` / `M_envelopes` (+ `M_envelope_overruns` si `authorizeOverrun`), recalcule `MP_tasks.{allocatedShareCents, budgetGaugeCents}`. | Ventile une part de l'enveloppe du projet sur une tâche précise (avec autorisation de dépassement éventuelle). |
| **`CHUB.TACHE.PART.LIBERER`**<br>• **Var. 1** : `{ budgetId, taskId }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/project-budgets/:id/shares/:taskId/release` (`bpm.projects.releaseTaskShare`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.TACHE.PART.LIBERER","entree":{"budgetId":"bud_prj_42","taskId":"tsk_1"},"contexte":{"expectedRevision":4}}` | Ramène la part de la tâche terminée à son consommé effectif dans `FN_envelope_allocations` et rend le reliquat à l'enveloppe disponible. | Restitue à l'enveloppe globale du projet l'argent non dépensé d'une tâche terminée. |
| **`CHUB.TACHE.RETOUR.CONFIGURER`**<br>• **Var. 1 (Définir)** : `{ budgetId, taskId, amount, label?, cadence?: 'once' \| 'weekly' \| 'monthly' \| 'yearly' }`<br>• **Var. 2 (Supprimer)** : `{ budgetId, taskId, amount: null }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `PUT /api/bpm/project-budgets/:id/returns/:taskId` (`bpm.projects.setTaskReturn`) · **`MPV + Astra`**<br>**Ex. 1 (Définir)** : `{"demande":"CHUB.TACHE.RETOUR.CONFIGURER","entree":{"budgetId":"bud_prj_42","taskId":"tsk_1","amount":250,"label":"Revente ancien mobilier","cadence":"once"},"contexte":{"expectedRevision":4}}`<br>**Ex. 2 (Supprimer)** : `{"demande":"CHUB.TACHE.RETOUR.CONFIGURER","entree":{"budgetId":"bud_prj_42","taskId":"tsk_1","amount":null},"contexte":{"expectedRevision":5}}` | Met à jour `M_envelope_returns` (déclenché automatiquement en revenu sur le budget de vie quand la tâche passe à `'done'`). | Programme un retour financier attendu (revente, remboursement, revenu généré) lié à l'achèvement d'une tâche. |
| **`CHUB.TACHE.BUDGET.DEMANDER`**<br>• **Var. 1** : `{ budgetId, taskId, amount, note? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/project-budgets/:id/requests/:taskId` (`bpm.projects.requestTaskBudget`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.TACHE.BUDGET.DEMANDER","entree":{"budgetId":"bud_prj_42","taskId":"tsk_2","amount":600,"note":"Outillage spécifique"},"contexte":{"requestKey":"req-tsk2-1"}}` | Commande idempotente créant `M_envelope_requests` (`'pending'` ou `'awaiting-life'` si elle excède le disponible de l'enveloppe). | Soumet formellement une demande de financement pour une tâche d'un projet. |
| **`CHUB.TACHE.BUDGET.DECIDER`**<br>• **Var. 1 (`approve`)** : `{ requestId, decision: 'approve' }`<br>• **Var. 2 (`refuse`)** : `{ requestId, decision: 'refuse' }`<br>• **Var. 3 (`cancel`)** : `{ requestId, decision: 'cancel' }` *(+ Classe 3 `expectedRevision`, `expectedBudgetRevision?`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/task-budget-requests/:id/decision` (`bpm.projects.decideTaskBudget`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.TACHE.BUDGET.DECIDER","entree":{"requestId":"fnr_1","decision":"approve"},"contexte":{"expectedRevision":1,"expectedBudgetRevision":5}}` | Met à jour `M_envelope_requests` ; si approuvé, augmente/crée la part de tâche (et un dépassement si nécessaire) et synchronise `MP_tasks`. | Approuve, refuse ou annule une demande de budget sur une tâche et applique aussitôt la décision sur sa jauge. |
| **`CHUB.PROJET.DEPASSEMENT.DEMANDER`**<br>• **Var. 1 (En attente)** : `{ budgetId, reason: 'ventilation' \| 'reglement', amount, taskId?, note? }`<br>• **Var. 2 (Approuvé immédiat)** : `{ ..., approve: true }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/project-budgets/:id/overruns` (`bpm.projects.requestOverrun`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.DEPASSEMENT.DEMANDER","entree":{"budgetId":"bud_prj_42","reason":"reglement","amount":350,"taskId":"tsk_2","note":"Surcoût livraison","approve":true},"contexte":{"requestKey":"ovr-1"}}` | Commande idempotente créant `M_envelope_overruns` (calcule `periodKey` et `billingDate` via l'extension `financementPeriod`). | Sollicite (ou autorise directement) un dépassement ponctuel d'enveloppe sur un projet ou une tâche. |
| **`CHUB.PROJET.DEPASSEMENT.DECIDER`**<br>• **Var. 1 (`approve`)** : `{ overrunId, decision: 'approve' }`<br>• **Var. 2 (`refuse`)** : `{ overrunId, decision: 'refuse' }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/overruns/:id/decision` (`bpm.projects.decideOverrun`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.DEPASSEMENT.DECIDER","entree":{"overrunId":"fno_1","decision":"approve"},"contexte":{"expectedRevision":1}}` | Met à jour `M_envelope_overruns.status` (`'approved'` / `'refused'`), relève `ceilingCents` si approuvé et débloque les demandes en `awaiting-life`. | Valide ou refuse une demande de dépassement d'enveloppe en attente d'arbitrage du budget de vie. |
| **`CHUB.PROJET.DEPASSEMENTS.FACTURER`**<br>• **Var. 1 (Tous éligibles)** : `{}`<br>• **Var. 2 (Un projet)** : `{ budgetId: string }` | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/overruns/bill` (`bpm.projects.billOverruns`) · **`MPV + Astra`**<br>**Ex. 1 (Tous)** : `{"demande":"CHUB.PROJET.DEPASSEMENTS.FACTURER"}`<br>**Ex. 2 (Un projet)** : `{"demande":"CHUB.PROJET.DEPASSEMENTS.FACTURER","entree":{"budgetId":"bud_prj_42"}}` | Passe les dépassements approuvés échus à `'billed'`, les consolide dans l'enveloppe du projet et retourne `cycleChecks[]`. | Facture en fin de cycle au budget de vie les dépassements autorisés arrivés à échéance. |
| **`CHUB.PROJET.ABANDONNER`**<br>• **Var. 1 (Sans motif)** : `{ budgetId }`<br>• **Var. 2 (Avec motif)** : `{ budgetId, reason }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/project-budgets/:id/abandon` (`bpm.projects.abandonProject`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.ABANDONNER","entree":{"budgetId":"bud_prj_42","reason":"Projet reporté à l'an prochain"},"contexte":{"expectedRevision":6}}` | Exécute `PROC_FN_abandon`, écrit `M_envelope_abandonments`, ramène `M_envelopes.amountCents` au déjà réglé, annule prévu/récurrences/demandes et verrouille le projet. | Met fin à un projet de la vie en restituant au budget de vie toute la part d'enveloppe non consommée. |
| **`CHUB.PROJET.REPRENDRE`**<br>• **Var. 1** : `{ budgetId }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/chub/demande` → `POST /api/bpm/project-budgets/:id/resume` (`bpm.projects.resumeProject`) · **`MPV + Astra`**<br>**Ex.** : `{"demande":"CHUB.PROJET.REPRENDRE","entree":{"budgetId":"bud_prj_42"},"contexte":{"expectedRevision":7}}` | Piston `M_EXT_L_muter` sur `M_envelopes` : repasse `status` de `'abandoned'` à `'active'` et rouvre le projet aux écritures et créations de tâches. | Réactive un projet précédemment abandonné pour reprendre son suivi et ses dépenses. |

---

## Annexe 2 — Appels transverses Socle (`N0`–`N2`) consommés par une Interface active

En complément des 85 demandes du catalogue `CHUB` (3 `CHUB.INTERFACE.*` + 82 `BPM` N3), toute interface chargée dans `/forecast` s'appuie sur les services transverses du socle suivants :

| Groupe Socle | Routes principales | Rôle technique & fonctionnel |
| --- | --- | --- |
| **Session & Compte (`N0` `users`)** | `GET /api/auth/status`, `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `POST /api/auth/credentials`, `GET /api/users`, `GET /api/users/types` | Authentification cookie HttpOnly, création de compte/profil, mot de passe, sélection du profil actif. |
| **Bootstrap, CHUB & Réglages (`N0` `administration`)** | `GET /api/reglages/bootstrap`, `GET /api/chub/interface`, `GET /api/chub/catalogue`, `POST /api/chub/demande`, `GET /api/reglages/apparence`, `GET /api/reglages/mes-droits`, `GET/PUT /api/reglages/preferences*`, `GET/PUT /api/admin/parameters*` | Chargement consolidé au démarrage (formats, seuils, listes, textes RJSF TM du fork actif, apparence, interface `M_interfaces`, préférences) et administration globale. |
| **Noyau Projets & Tâches (`N1` `core`)** | `PUT /api/core/projects/:id`, `PUT /api/core/tasks/:id`, `POST /api/core/tasks/:id/attach`, `POST /api/core/tasks/:id/detach` | Édition directe des attributs noyau d'un projet ou d'une tâche (titre, dates, statut, heures prévues/passées, rattachement). |
| **Calendrier (`N2` `calendar`)** | `GET /api/calendar`, `PUT /api/calendar/preferences` | Projection unifiée des échéances budgétaires, tâches de projet et jalons patrimoniaux sur une fenêtre semaine / mois / année. |
| **Navigation & Temps réel (`N2` `navigation` + `N-1` HTTP)** | `GET /api/navigation/settings`, `GET /api/changes` (SSE avec `buildId` et `revision`) | Personnalisation des libellés/ordres de menu et synchronisation temps réel multi-onglets + détection automatique de nouveau déploiement. |

---

## Annexe 3 — Les 22 capacités Back-Office `BPM` prêtes mais non encore exposées dans « Mon projet de vie »

Ces **22 capacités** sont déjà 100 % câblées dans le back-office `BPM` (`N3`) et immédiatement appelables depuis « Mon projet de vie » (via `ChubClient.lire(...)` ou `ChubClient.executer(...)`) sans aucun développement serveur supplémentaire :

1. **Déjà câblées dans BPM-Astra (`5`)** :
   - `CHUB.PILOTAGE.METEO.LIRE` (`GET /api/bpm/meteo`) — bulletin météo global quotidien / projets / patrimoine.
   - `CHUB.PILOTAGE.DIRECTIVES.LIRE` (`GET /api/bpm/directives`) — repères de dépense disponible/semaine et avancement excédent.
   - `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` (`GET /api/bpm/financial-outlook`) — trésorerie glissante multi-cycles.
   - `CHUB.VISION.MODIFIER` (`PUT /api/bpm/vision`) — réglages complets de projection (rendement, inflation, apport, excédent) au-delà du cap simplifié.
   - `CHUB.PATRIMOINE.MODIFIER` (`PUT /api/bpm/patrimoine`) — réglage direct du patrimoine initial / objectif.
2. **Disponibles côté Back-Office BPM seul (`17`)** :
   - **Composition & démarrage (`3`)** : `CHUB.COMPOSITION.PREPARATION.LIRE`, `CHUB.COMPOSITION.PREPARER`, `CHUB.DEMARRAGE.EXECUTER` (assistant multi-étapes atomique `principal` / `branch`).
   - **Cycle & temps (`3`)** : `CHUB.CYCLE.HORLOGE.LIRE`, `CHUB.CYCLE.PERIODES.LISTER`, `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE`.
   - **Indicateurs & analyses (`7`)** : `CHUB.PILOTAGE.CHIFFRE.LIRE`, `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`, `CHUB.MOUVEMENTS.REVENUS.LIRE`, `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE`, `CHUB.BUDGET.RECURRENCES.LISTER`, `CHUB.PLAFONDS.REVUE.LIRE`, `CHUB.OBJECTIFS.PROVISIONS.LIRE`.
   - **Clôture & projets (`4`)** : `CHUB.CLOTURE.APERCU.LIRE`, `CHUB.CLOTURE.DIRECTE.EXECUTER`, `CHUB.PROJETS.BRANCHES_VIE.LISTER`, `CHUB.PROJETS.BRANCHE_VIE.CREER`.
