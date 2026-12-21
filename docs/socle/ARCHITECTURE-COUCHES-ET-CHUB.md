# Stratification Officielle des Couches & Cadrage `CHUB` (Central HUB)

> **Objet** : poser une terminologie **univoque** entre le **Cœur SQL**, l'**Enveloppe JS Moteur (`N-1`)**, les
> **Modules Back-Office (`N0` → `N3`, dont BPM N3)**, le goulet d'étranglement **`CHUB`** et les **Interfaces actives**
> (habitacle et design extérieur). Ce document fixe également la convention des tables de cache N2 (`FN_res_*` / `FN_envelope_rules`)
> et le cadrage cible du chantier `CHUB` — complété par la [Documentation complète `CHUB`](./DOCUMENTATION-CHUB.md) et le [Contrat d'Interface `CHUB` V1](./CONTRAT-INTERFACE-CHUB.md).

---

## 1. Stratification officielle de RJS Forecast

Pour éliminer toute ambiguïté entre « moteur », « base de données », « back-office BPM » et « interface utilisateur »,
toute l'architecture s'articule en **6 strates strictes** :

```mermaid
flowchart TB
  subgraph EXT["Strate Externe — Interfaces actives (Habitacle & Design extérieur)"]
    IF1["Interface active : Mon projet de vie (MPV)"]
    IF2["Interfaces inactives / débranchables : Astra, futures interfaces"]
  end

  subgraph CHUB_BOX["Strate Frontière — CHUB (Central HUB · Goulet d'étranglement)"]
    OUT["Sens Sortant normalisé (Back-Office → Interface)\nClasse 1 VueUtilisateur + Classe 4 DirectivesNeutres"]
    IN["Sens Entrant normalisé (Interface → Back-Office)\nClasse 2 CollecteUtilisateur + Classe 3 ContexteTechniqueEntrant"]
    REG["Registre & branchement d'interfaces (activables / débranchables en Réglages)"]
  end

  subgraph BO["Strates N0 → N3 — Modules Back-Office (api/src/modules/)"]
    N3["N3 · Application Back-Office : BPM (Budget/Patrimoine Management — 100 % back-office)"]
    N2["N2 · Middlewares : Métiers (budget, patrimoine) · Transverses (financement, calendar, navigation, applications) · Technique (cycle)"]
    N1["N1 · Noyau transverse : core (projets & tâches racines)"]
    N0["N0 · Socle système : users, administration, object-management"]
    N3 --> N2 --> N1 --> N0
  end

  subgraph MOTEUR["Socle Moteur M_ (Strate N-1 · Technologie autonome)"]
    JS["Enveloppe JS Moteur (N-1) : base-de-donnees/moteur/*.mjs · shared/moteur/*.mjs · api/src/moteur/*.mjs\n(orchestration SQL, OM, M_EXT_{C|G|H|T|L}_*, cache/lots, HTTP/SSE, registre P1-P6)"]
    SQL["Cœur SQL (Base PostgreSQL installée) : tables M_*, M_FUNC_*, M_PROC_*, M_VIEW_*, M_TRIG_*,\npistons DAG M_EXT_{0..2}_*, @formule, M_versions O(1), M_snapshots + objets métier FUNC_*/PROC_*/VIEW_*/*_res_*"]
    JS <--> SQL
  end

  IF1 <-->|"Canal unique normalisé"| CHUB_BOX
  IF2 -.->|"Débranchable via Réglages"| REG
  CHUB_BOX <-->|"Routage & traduction acteurs"| N3
  BO <-->|"Demandes métier & pistons M_EXT_*"| JS
```

### Tableau de référence des 6 strates

| Strate | Nom officiel | Emplacement exact | Rôle strict |
| :---: | --- | --- | --- |
| **`M` (BDD)** | **Cœur SQL** | PostgreSQL installé (`base-de-donnees/moteur/*.sql`, `base-de-donnees/schema/`, `base-de-donnees/objets/*.sql`) | Objets installés en base : stockage partitionné, intégrité (`CHECK`, FK, index uniques) et **majorité des traitements et calculs back-office** (`@formule`, procédures `PROC_*`, pistons `M_EXT_{0..2}_*`, instantanés `M_snapshots`, invalidation `M_versions` O(1)). |
| **`N-1` (JS)** | **Enveloppe JS Moteur** | `base-de-donnees/moteur/*.mjs`, `shared/moteur/*.mjs`, `api/src/moteur/*.mjs` | Enrobe directement le Cœur SQL : installation/migration de la base, orchestration du lancement des traitements SQL et récupération des résultats/lots, Object Management (`m_om.mjs`), leviers/gardes/hooks (`M_EXT_L/G/H`), couche HTTP/SSE (`m_http.mjs`), registre P1–P6. **Avec le Cœur SQL, elle forme le Socle Moteur `M_`**. |
| **`N0`** | **Modules Socle / Système** | `api/src/modules/{users,administration,object-management}/` | Comptes/sessions, paramètres/réglages/droits globaux, inspection et debug OM. |
| **`N1`** | **Noyau Transverse** | `api/src/modules/core/` | Racines transverses partagées (`coreProject`, `task`). |
| **`N2`** | **Middlewares** | `api/src/modules/{budget,patrimoine,financement,cycle,calendar,navigation,applications}/` | Règles métier spécifiques et services transverses/techniques qui formulent leurs demandes sur le Socle Moteur `M_`. |
| **`N3`** | **Application Back-Office (`BPM`)** | `api/src/modules/bpm/` | **100 % back-office (jamais de l'interface)** : réunit et compose les middlewares Budget et Patrimoine Management (+ `financement`, `core`, `calendar`) pour orchestrer les cycles, clôtures, bilans, projets de vie et météo. |
| **Frontière** | **`CHUB` (Central HUB)** | Côté serveur + `shared/moteur/m_flux.mjs` + `web/src/app/platform/{tampon,connexion,applications.ts}` | **Goulet d'étranglement bidirectionnel** qui relie le back-office (`BPM` N3 et ses acteurs) à **l'unique Interface active branchée** via un langage de communication normalisé dans chaque sens. |
| **Externe** | **Interfaces (Habitacle)** | `web/src/app/mon-projet-de-vie/` (active), `web/src/app/astra/` + `bpm/` (historique, débranchable) | Habitacle complet et design extérieur du site. Une interface est indépendante de BPM et ne dialogue qu'avec `CHUB`. |

---

## 2. Convention de nommage `M_` vs `FN_` (clarification définitive)

À l'issue de l'épuration complète des tables moteur (`M_closures` sans `patrimoineId`/`capitalizationId`, `M_envelopes` sans attributs tâches/projets) :

- **Entités financières du Cœur SQL (`M_`)** :
  - `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`
  - `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items`
  - `M_budget_caps`, `M_calendar_preferences`
- **Objets SQL du middleware N2 `financement` (`FN_`)** :
  - **`FN_envelope_rules`** : table détail 1-à-1 relationnelle portant les 4 règles liées aux tâches/projets (`taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`), rattachée à `M_envelopes(id)` par `ON DELETE CASCADE`.
  - **`FN_res_enveloppes`**, **`FN_res_ventilations`**, **`FN_res_abandon`**, **`FN_res_reglements`** : tables de cache de résultats des procédures `PROC_FN_*` du middleware N2 `financement`. Leur préfixe `FN_` est **intentionnel et normatif** : elles appartiennent à la couche middleware N2 `financement`, au-dessus des entités moteur `M_envelopes*`.

---

## 3. Cadrage & dégrossissage de `CHUB` (Central HUB)

### 3.1. Principe directeur : l'entonnoir et le goulot d'étranglement

L'application **BPM (N3)** reste un acteur back-office pur. Pour relier ce back-office à une interface complète (ex. **« Mon projet de vie »**), on interpose un canal unique et resserré — **`CHUB` (Central HUB)** :

1. **Côté Interface active (l'extrémité étroite du goulot)** :
   - L'interface active ne connaît ni les tables, ni les middlewares N2, ni l'organisation interne de BPM.
   - Elle ne reçoit que des **messages du Langage Sortant** prêts pour ses écrans, et n'émet que des **messages du Langage Entrant** traduisant les interactions utilisateur.
2. **Côté Back-Office (l'ouverture de l'entonnoir)** :
   - `CHUB` reçoit les demandes normalisées de l'interface active, les **traduit** et les **dirige vers le bon acteur back-office** (BPM N3 ou le middleware compétent).
   - En retour, `CHUB` collecte les réponses des acteurs back-office, les **traduit dans le Langage Sortant** et les livre au **seul acteur branché en sortie : l'interface active**.

### 3.2. Normalisation du langage bidirectionnel (fondations déjà en place)

Le socle possède déjà les briques fondatrices dans [`shared/moteur/m_flux.mjs`](../../shared/moteur/m_flux.mjs) et [`web/src/app/platform/tampon/contrats-flux.ts`](../../web/src/app/platform/tampon/contrats-flux.ts) :

- **Langage Sortant (`Back-Office → CHUB → Interface active`)** :
  - **Classe 1 (`VueUtilisateur<T>`)** : données d'écran prêtes à afficher (chiffres déjà calculés et formatés, textes résolus pour le fork d'interface actif, état de chargement, message d'erreur lisible).
  - **Classe 4 projetée (`DirectivesNeutres`)** : uniquement des capacités booléennes (`peutCloturer`, `peutSaisir`, …), un ton neutre (`ok | watch | alert | unknown | info`) et des cibles sémantiques résolues (`SemanticTarget`), sans jamais fuiter d'identifiants internes ni de codes de révision dans les composants visuels.
- **Langage Entrant (`Interface active → CHUB → Back-Office`)** :
  - **Classe 2 (`CollecteUtilisateur<T>`)** : `{ intention, saisie }` — geste métier pur émis par l'interface active.
  - **Classe 3 (`ContexteTechniqueEntrant`)** : produit exclusivement par `CHUB` (jamais par l'interface) — `requestKey` d'idempotence, `expectedRevision`, `interfaceId`, `clientId`, `requestId`, `preview`.

### 3.3. Contrat de branchement & débranchement des interfaces via l'administration

Aujourd'hui, les interfaces sont encore enregistrées statiquement dans [`web/src/app/platform/applications.ts`](../../web/src/app/platform/applications.ts) (`[ASTRA_APPLICATION, MPV_AVEC_ESPACES_APPLICATION]`) et l'accueil `/modules` expose ensemble toutes les interfaces et vues de test middleware.

Le chantier cible `CHUB` formalisera :

1. **Un contrat d'Interface unique (`ChubInterfaceManifest`)** : chaque interface complète (« Mon projet de vie », « Astra », ou toute future interface) se déclare par son identifiant, son jeu d'écrans/routes, son adaptateur de cibles sémantiques, son fork de textes RJSF et sa compatibilité de protocole `CHUB`.
2. **Pilotage administrable (brancher / débrancher)** :
   - Paramètre administré dans **Réglages** (`chub.interfaceActive`, `chub.interfacesActivees`, `chub.exposerVuesMiddleware`) s'appuyant sur le système d'administration existant (`administration` N0 + pages `Réglages`).
   - Par défaut en exploitation : **seule l'interface active** (« Mon projet de vie ») est branchée à `CHUB` et exposée aux utilisateurs ; les interfaces historiques (« Astra ») et les vues techniques de test des middlewares restent **débranchables** à chaud depuis l'administration sans supprimer de code.
3. **Isolation vérifiée mécaniquement** : une règle statique dédiée (`controle:chub`) garantira qu'aucun composant d'une interface active n'importe directement un service back-office hors contrat `CHUB` (extension naturelle de la règle d'isolation déjà présente pour MPV).
