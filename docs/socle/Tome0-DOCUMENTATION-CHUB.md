# Documentation de Référence `CHUB` (Central HUB) — Architecture des Couches, Domaines Fonctionnels & Techniques et Contrat d'Interface Complet

> **Document maître unique (v2.0 — fusion complète)** : ce document unifie et remplace définitivement les anciens documents séparés (`ARCHITECTURE-COUCHES-ET-CHUB.md` et `CONTRAT-INTERFACE-CHUB.md`). Il constitue **l'unique source de vérité** couvrant :
> 1. La **stratification officielle des 6 strates** de RJS Forecast et la convention de nommage `M_` / `FN_` / `<SEC>_`.
> 2. La **raison d'être, l'architecture interne et le protocole exact** de **`CHUB` (Central HUB)** (`protocole: "1.0.0"`, table SQL statique `M_interfaces`, coquille neutre `/forecast` & `/forecast/**`, bus `POST /api/chub/demande` + `GET /api/chub/flux` + `POST /api/chub/telecharger`, 4 classes de flux, 41 codes d'erreur, client `ChubClient`, garde-fou `controle:chub`).
> 3. **10 chapitres fleuves (Domaines 0 à 9)** couvrant l'intégralité des **94 demandes du cœur `BPM`** (`3 CHUB.INTERFACE.*` + bijection 100 % sur les **91 routes de l'application back-office `BPM` N3**) : pour chaque domaine, tous les tenants et aboutissants fonctionnels, tout le contexte technique SQL/JS/OM, une fiche détaillée appel par appel (entrées, sorties, validations, erreurs exactes, effets de bord) et un guide de diagnostic terrain pour les incidents réels.
> 4. **L'Annexe 1** (tableau normatif complet des 94 appels du cœur `BPM` avec exemples concrets sur chaque ligne), **l'Annexe 2** (appels transverses Socle `N0`–`N2` et extensions Bi-Jambe) et **l'Annexe 3** (les 16 capacités `BPM` prêtes non encore exposées dans « Mon projet de vie »).
>
> **Bible complète `CHUB` (`1 socle + 9 tomes + Tomes 10 & 11`)** :
> - **Série A (Ossature Utilisateur → Interface → CHUB)** : [Tome 1 · Interfaces & Émetteurs](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) · [Tome 2 · Données & Formulaires](./Tome2-DOCUMENTATION-CHUB-DONNEES-ET-FORMULAIRES.md) · [Tome 3 · Canal & Services Socle](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)
> - **Série B (Traversée Système CHUB → Cœur `M_`)** : [Tome 4 · Propagation verticale](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) · [Tome 5 · Moteur & 5 Sections](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) · [Tome 6 · Diagnostics bout-en-bout](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)
> - **Série C (Construire, Étendre & Gouverner)** : [Tome 7 · Fabrique fonctionnelle](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md) · [Tome 8 · Applications & Évolutions](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) · [Tome 9 · Gouvernance de la Bible](./Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md)
> - **Tomes transverses & Moteur autonome** : [Tome 10 · Synthèse transversale](./Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md) · [Tome 11 · Moteur Autonome de Financement `F_`](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)
>
> **Documents techniques complémentaires du dépôt** :
> - [Architecture générale du dépôt](../ARCHITECTURE.md)
> - [Manuel technique du Socle Moteur `M_`](./MANUEL-TECHNIQUE-MOTEUR.md)
> - [Spécification des pistons `M_EXT_`](./MOTEUR-M-EXT.md)
> - [Intégrité des commandes Object Management](./integrite-des-commandes.md)
> - [Procédures SQL et cache](../PROCEDURES.md)
> - [Comptabilité du Projet de vie](../COMPTABILITE-PROJET-DE-VIE.md) · [Financement des projets](../FINANCEMENT-PROJETS.md) · [Lore BPM (archive)](../archives/historique-2026-11/LORE-BPM.md) · [Mon projet de vie](../MON-PROJET-DE-VIE.md)

---

## Sommaire général

- [Chapitre 1 — Introduction, Stratification des 6 Strates & Conventions Fondatrices](#chapitre-1--introduction-stratification-des-6-strates--conventions-fondatrices)
  - [1.1 Vision produit, Lore BPM et philosophie des interfaces](#11-vision-produit-lore-bpm-et-philosophie-des-interfaces)
  - [1.2 Stratification officielle en 6 strates strictes](#12-stratification-officielle-en-6-strates-strictes)
  - [1.3 Convention de nommage définitive `M_` vs `FN_` vs `<SEC>_`](#13-convention-de-nommage-définitive-m_-vs-fn_-vs-sec_)
  - [1.4 Invariants transverses : `null ≠ 0`, Object Management, SQL 2-RTT et Lexique des 15 verbes](#14-invariants-transverses--null--0-object-management-sql-2-rtt-et-lexique-des-15-verbes)
- [Chapitre 2 — Raison d'être, Rôle et Mécanique Complète de `CHUB` (Central HUB)](#chapitre-2--raison-dêtre-rôle-et-mécanique-complète-de-chub-central-hub)
  - [2.1 Pourquoi `CHUB` existe (et pourquoi `CHUB ≠ BPM`)](#21-pourquoi-chub-existe-et-pourquoi-chub--bpm)
  - [2.2 Taxonomie exacte des 4 classes de flux (`shared/moteur/m_flux.mjs`)](#22-taxonomie-exacte-des-4-classes-de-flux-sharedmoteurm_fluxmjs)
  - [2.3 Table SQL statique `M_interfaces` et pilotage par identifiant entier (`1..N`)](#23-table-sql-statique-m_interfaces-et-pilotage-par-identifiant-entier-1n)
  - [2.4 Coquille neutre `/forecast` & `/forecast/**` et débranchement administrable](#24-coquille-neutre-forecast--forecast-et-débranchement-administrable)
  - [2.5 Mécanique interne du bus `POST /api/chub/demande`, HTTP, sécurité et SSE](#25-mécanique-interne-du-bus-post-apichubdemande-http-sécurité-et-sse)
  - [2.6 Idempotence, concurrence optimiste et catalogue des 41 codes `DomainError`](#26-idempotence-concurrence-optimiste-et-catalogue-des-39-codes-domainerror)
  - [2.7 Consommation Angular (`ChubClient`), garde-fou `controle:chub` et guides de terrain](#27-consommation-angular-chubclient-garde-fou-controlechub-et-guides-de-terrain)
- [Chapitre 3 — Domaine 0 : Branchement d'Interface, Coquille neutre & Débranchement (3 appels)](#chapitre-3--domaine-0--branchement-dinterface-coquille-neutre--débranchement-3-appels)
- [Chapitre 4 — Domaine 1 : Initialisation, Préparation & Composition `BPM` (4 appels)](#chapitre-4--domaine-1--initialisation-préparation--composition-bpm-4-appels)
- [Chapitre 5 — Domaine 2 : Cycle, Horloge & Périodes `BPM` (5 appels)](#chapitre-5--domaine-2--cycle-horloge--périodes-bpm-5-appels)
- [Chapitre 6 — Domaine 3 : Pilotage, Tableau de bord, Chiffres & Météo `BPM` (8 appels · 39 métriques · 26 variables)](#chapitre-6--domaine-3--pilotage-tableau-de-bord-chiffres--météo-bpm-8-appels--38-métriques--25-variables)
- [Chapitre 7 — Domaine 4 : Mouvements, Registre, Échéances & Budget type `BPM` (11 appels)](#chapitre-7--domaine-4--mouvements-registre-échéances--budget-type-bpm-11-appels)
- [Chapitre 8 — Domaine 5 : Saisie & Cycle de vie des Opérations et Récurrences `BPM` (11 appels)](#chapitre-8--domaine-5--saisie--cycle-de-vie-des-opérations-et-récurrences-bpm-11-appels)
- [Chapitre 9 — Domaine 6 : Postes & Plafonds de dépenses `BPM` (8 appels)](#chapitre-9--domaine-6--postes--plafonds-de-dépenses-bpm-8-appels)
- [Chapitre 10 — Domaine 7 : Clôture de cycle & Bilans historiques `BPM` (9 appels)](#chapitre-10--domaine-7--clôture-de-cycle--bilans-historiques-bpm-9-appels)
- [Chapitre 11 — Domaine 8 : Patrimoine, Vision, Projection & Objectifs datés `BPM` (15 appels)](#chapitre-11--domaine-8--patrimoine-vision-projection--objectifs-datés-bpm-15-appels)
- [Chapitre 12 — Domaine 9 : Projets de la vie, Tâches & Financement `BPM` (20 appels)](#chapitre-12--domaine-9--projets-de-la-vie-tâches--financement-bpm-20-appels)
- [Annexe 1 — Tableau Synthétique Complet du Contrat d'Interface `CHUB` (94 appels cœur BPM & exemples concrets)](#annexe-1--tableau-synthétique-complet-du-contrat-dinterface-chub-94-appels-cœur-bpm--exemples-concrets)
- [Annexe 2 — Services transverses Socle (`N0`–`N2`) intégrés dans `CHUB` (469 demandes complémentaires)](#annexe-2--services-transverses-socle-n0n2-intégrés-dans-chub-469-demandes-complémentaires)
- [Annexe 3 — Les 16 capacités Back-Office `BPM` prêtes mais non encore exposées dans « Mon projet de vie »](#annexe-3--les-16-capacités-back-office-bpm-prêtes-mais-non-encore-exposées-dans--mon-projet-de-vie-)

---

# Chapitre 1 — Introduction, Stratification des 6 Strates & Conventions Fondatrices

## 1.1 Vision produit, Lore BPM et philosophie des interfaces

L'architecture de **RJS Forecast** suit un modèle à deux dimensions complémentaires : un **moteur technique agnostique et surpuissant** en bas (Cœur SQL `M_` + m_shell `N-1`), sur lequel reposent des **middlewares et une application back-office métier** (`BPM` N3), servis à **une seule interface active à la fois** par un goulet d'étranglement strict (**`CHUB`**).

Côté fonctionnel, l'application back-office **`BPM` (Budget / Patrimoine Management)** porte une vision métier unifiée ([`LORE-BPM.md` (archive)](../archives/historique-2026-11/LORE-BPM.md), [`docs/MON-PROJET-DE-VIE.md`](../MON-PROJET-DE-VIE.md)) :

1. **Unicité du projet de vie** : chaque utilisateur ou foyer possède **un seul projet de vie**. Il réunit son budget courant (`MB_budgets` `role = 'life'`), son patrimoine (`PT_patrimoines`), sa liaison de cycle (`M_cycle_links`) et sert de **père** à tous ses projets de la vie (`MB_budgets` `role = 'standard'`).
2. **Fil conducteur unique — l'argent des projets** : une enveloppe attribuée à un projet devient des parts de tâches, puis des dépenses réglées (via le formulaire unique des flux) qui pèsent sur le cycle (ou directement sur le patrimoine), sur les postes budgétaires et leurs plafonds, sur les bilans de clôture et in fine sur la trajectoire patrimoniale.
3. **Séparation stricte entre propriétés des données et présentation** :
   - Les **5 sections autonomes** possèdent chacune leurs données (`MQ_` Mon quotidien, `MB_` Mon budget, `CL_` Cycles, `PT_` Patrimoine, `MP_` + `AA_MP_` Mes projets PRINCE2).
   - Une **interface** (« Mon projet de vie » `id = 2`, « Budget Famille » `id = 3`, « Financement » `id = 4`, « Pilotage Programme » `id = 5`, « Suite Exploitation » `id = 6`, « Forge Forecast » `id = 7`, ou toute future interface `id = 8..N`) **combine et met en scène** ces données librement selon la règle **« Retirer pour préciser, au niveau de l'interface seulement »** : le back-office n'est jamais dupliqué ; les écrans restent épurés tandis que toute la finesse (formules, seuils, textes RJSF TM, listes, calendrier) se règle dans la zone transverse **Réglages**.
   - **Double ordre de « Mon projet de vie »** (`mpv-parcours.ts`) : `MPV_ETAPES` porte la progression logique du cycle en 5 étapes (*Préparer → Vivre → Projets → Clôturer → Patrimoine*), tandis que `MPV_RUBRIQUES` porte l'ordre visuel du menu et des onglets. Le **calendrier** ne décide jamais : il reflète à leur date les échéances, fins de cycle, tâches et objectifs.

---

## 1.2 Stratification officielle en 6 strates strictes

Pour lever définitivement toute confusion entre base de données, moteur technique, back-office BPM, goulet de communication et habitacle visuel, l'ensemble du système s'articule en **6 strates rigoureusement isolées** :

```mermaid
flowchart TB
  subgraph S6["Strate 6 — Interfaces actives (Habitacle & Design extérieur)"]
    IF2["id = 2 · Mon projet de vie (/mon-projet-de-vie · standard)"]
    IF3["id = 3..7 · Famille, Financement, Programme, Exploitation, Forge"]
    IFX["id = 8..N · Futures interfaces spécialisées"]
  end

  subgraph S5["Strate 5 — Coquille neutre (/forecast & /forecast/**)"]
    HOST["ForecastHostPage + forecastMatcher\n(0 nom d'interface codé en dur · 19 pages sémantiques + 4 fiches)"]
    CLIENT["ChubClient (Angular) + chubInterfaceGuard + chubMiddlewareGuard"]
  end

  subgraph S4["Strate 4 — CHUB (Central HUB · Goulet d'étranglement bidirectionnel)"]
    IF_API["GET /api/chub/interface (lecture SQL live M_interfaces < 1 ms · PUBLIC_PATHS)"]
    CAT_API["GET /api/chub/catalogue (CHUB.CATALOGUE.LIRE)"]
    BUS["POST /api/chub/demande (m_chub_bus.mjs + chub-catalogue.mjs)\nEntrant : Classe 2 + Classe 3 ↔ Sortant : Classe 1 + Classe 4 (4a..4f)"]
  end

  subgraph S3["Strate 3 — Modules Back-Office (N0 → N3 · api/src/modules/)"]
    N3["N3 · Application Back-Office : BPM (91 routes métier · 100 % back-office)"]
    N2["N2 · Middlewares : Métiers (budget, patrimoine) · Transverses (financement, calendar, navigation, applications) · Technique (cycle)"]
    N1["N1 · Noyau transverse : core (MP_core_projects, MP_tasks)"]
    N0["N0 · Socle système : users, administration, object-management"]
    N3 --> N2 --> N1 --> N0
  end

  subgraph S2["Strate 2 — m_shell, la couche JavaScript du Moteur (N-1 · api/src/moteur/ & shared/moteur/)"]
    MJS["m_om.mjs · m_sgbd.mjs · m_gestionnaire.mjs · m_http.mjs · m_chub.mjs · m_chub_bus.mjs\nPistons M_EXT_{C|G|H|T|L}_* · Cache LRU · Multi-passes SAVEPOINT · SSE/LISTEN · Garde P1–P6"]
  end

  subgraph S1["Strate 1 — Cœur SQL M_ (PostgreSQL installé · schéma unique current_schema)"]
    PG["Tables M_* (M_interfaces, M_envelopes*, M_cycle_links, M_cycles, M_closures, M_closing_decisions, M_budget_caps, M_snapshots*, M_versions)\nM_FUNC_* · M_PROC_* (dont M_PROC_activer_interface) · DAG M_EXT_{0..2}_* · @formule · PROC_* métier"]
  end

  S6 <--> S5
  S5 <-->|"Canal unique normalisé"| S4
  S4 <-->|"Routage 1-pour-1 + droits RBAC + lots SQL { screens }"| S3
  S3 <-->|"Commandes OM & lectures nommées"| S2
  S2 <-->|"Transactions REPEATABLE READ & protocole 2-RTT"| S1
```

| Strate | Nom officiel | Emplacement exact dans le dépôt | Rôle & frontière stricte |
| :---: | --- | --- | --- |
| **1 (`M`)** | **Cœur SQL** (la base du **Moteur**, préfixée `M_`, et les objets métier) | PostgreSQL installé (`base-de-donnees/moteur/*.sql`, `base-de-donnees/schema/`, `base-de-donnees/objets/*.sql`) | Stockage partitionné par `user_id`, contraintes natives (`CHECK`, 76 FK composites `DEFERRABLE`, index uniques partiels), majorité des calculs back-office (`PROC_*`, pré-compilateur `@formule`, DAG `M_EXT_{0..2}_*`, instantanés `M_snapshots`, invalidation O(1) `M_versions`), et table statique **`M_interfaces`**. |
| **2 (`N-1`)** | **m_shell** (la couche JavaScript du Moteur, voir le [vocabulaire](./MOTEUR-M-EXT.md#vocabulaire--le-moteur-ses-deux-parties-et-le-m_shell)) | `base-de-donnees/moteur/*.mjs`, `shared/moteur/*.mjs`, `api/src/moteur/*.mjs` | Enrobe le Cœur SQL : installation/rechargement sans perte, gestionnaire de partitions/LRU, Object Management (`m_om.mjs`), pistons JS (`M_EXT_{C\|G\|H\|T\|L}_*`), couche HTTP/SSE (`m_http.mjs`), registre `m_chub.mjs` et bus générique `m_chub_bus.mjs`. **100 % agnostique des noms d'interfaces et du métier produit** (contrôlé par `controle:moteur`). Forme le **Socle Moteur `M_`** avec le Cœur SQL. |
| **3 (`N0`–`N3`)** | **Modules Back-Office** | `api/src/modules/` (14 modules assemblés sur la Jambe 1 dans l'ordre `N0 → N1 → N2 → N3`, complétés en V2.0 par 17 modules Jambe 2 derrière le dispatcheur Bi-CHUB `:3400` et 4 instances HTTP `:3410..:3440`) | Couche métier pure. **`BPM` (`N3`) est 100 % back-office (jamais de l'interface)** : compose `budget`, `patrimoine`, `financement`, `core`, `calendar` et `users`. Respecte strictement les principes P1–P6 (`m_portee.mjs` isole chaque module). |
| **4 (Frontière)** | **`CHUB` (Central HUB)** | `api/src/produit/chub-catalogue.mjs`, `api/src/produit/chub-interfaces.mjs`, `api/src/moteur/m_services/m_chub_bus.mjs`, `shared/moteur/m_flux.mjs` | **Goulet d'étranglement bidirectionnel** reliant le back-office (`BPM` N3 + administration `CHUB` + modules Bi-Jambe) à l'unique interface active branchée via le protocole normalisé en 4 classes. |
| **5 (Coquille)** | **Coquille neutre (`/forecast`)** | `web/src/app/chub/`, `web/src/app/core/chub-interface.ts` | Porte d'entrée unique de l'application Forecast (`/forecast` et `/forecast/**`), client typé `ChubClient`, gardes de débranchement `chubInterfaceGuard` et `chubMiddlewareGuard`. **Zéro nom d'interface en dur** (contrôlé par `controle:chub`). |
| **6 (Habitacle)** | **Interfaces actives** | `web/src/app/mon-projet-de-vie/` (`id = 2`, standard), `web/src/app/{famille,financement,programme,exploitation,forge}/` (`id = 3..7`) | Expériences utilisateur complètes, indépendantes de BPM, dotées chacune de son fork de textes RJSF TM et de son adaptateur de cibles sémantiques `resolveTarget` *(l'ancienne interface `BPM-Astra` `id = 1` a été supprimée)*. |

---

## 1.3 Convention de nommage définitive `M_` vs `FN_` vs `<SEC>_`

À l'issue de la refonte Moteur V2/V3+ (schéma unique `current_schema()`, suppression de l'ancien schéma `outils` et épuration des résidus métier dans le cœur), la répartition des objets SQL suit une règle sans ambiguïté :

- **Préfixe absolu `M_` (Cœur SQL Moteur — triable alphabétiquement en un bloc)** :
  - **Pilotage & infrastructure moteur** : `M_interfaces`, `M_store`, `M_tables`, `M_colonnes`, `M_partitions`, `M_objet_meta`, `M_journal`, `M_limites`, `M_lectures`, `M_procedures`, `M_traitements`, `M_formules`, `M_reglages`, `M_listes`, `M_etats`, `M_transitions`, `M_diagnostics`, `M_versions`, `M_empreintes`, `M_lancements`. Les résultats gardés sont dans les tables `<SEC>_res_*` de chaque section.
  - **Organes financiers & temporels génériques du moteur** : `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments` (table détail de `M_envelopes.abandonment`), `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items`, `M_budget_caps`, `M_calendar_preferences`.
  - **Code SQL moteur** : `M_FUNC_*`, `M_PROC_*`, `M_VIEW_*`, `M_TRIG_*`, pistons DAG `M_EXT_{0..2}_*`.
  - **Interdiction absolue** : aucun objet ou variable custom produit/métier ne peut commencer par `M_` ou `m_` (vérifié mécaniquement par `npm run controle:moteur -- --verifier`).
- **Préfixe `FN_` (Middleware transverse N2 `financement`)** :
  - **`FN_envelope_rules`** : table détail 1-à-1 relationnelle (`ON DELETE CASCADE` sur `M_envelopes`) portant les 4 règles métier liées aux tâches/projets (`taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`).
  - **`FN_res_enveloppes`**, **`FN_res_ventilations`**, **`FN_res_abandon`**, **`FN_res_reglements`**, **`FN_res_sources`** : tables de cache de résultats des **5 procédures de la zone** `PROC_FN_*` / `FUNC_FN_*` du middleware `N2`. Leur préfixe `FN_` est intentionnel et normatif : elles vivent au niveau middleware N2 au-dessus des entités moteur `M_envelopes*` *(en complément du Moteur Autonome de Financement `F_` sur schéma `"Financement"`, `:3440`, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md))*.
- **Préfixes de sections métier (`<SORTE>_<SEC>_<nom>`)** :
  - `SY_` (utilisateurs, comptes, reçus d'idempotence `SY_creation_requests`), `REG_` (paramètres `REG_parameters`, préférences profil `REG_profile_parameters`, journal/points/droits réglages), `MP_` (noyau `MP_core_projects`, `MP_tasks`), `MB_` (`MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`), `MQ_` (`MQ_operations`), `PT_` (`PT_patrimoines`, `PT_corrections`, `PT_capitalizations`, `PT_life_goals`, `PT_assets`, `PT_asset_valuations`), `CL_` (`CL_bpm_compositions`), `FB_*` (11 tables de Budget Famille), `AA_MP_*` (18 tables de l'application autonome Mes projets PRINCE2). En topologie V2.0 Bi-Jambe PostgreSQL 17, quatre autres schémas isolés coexistent à côté de `public` : `"Program"`, `"Operations"`, `"Financement"` et `"2IAM"`.
  - Les identifiants SQL comportant des majuscules s'écrivent **toujours entre guillemets doubles** (`"M_interfaces"`, `"PROC_CL_periodes"`).

---

## 1.4 Invariants transverses : `null ≠ 0`, Object Management, SQL 2-RTT et Lexique des 15 verbes

Avant d'aborder le protocole `CHUB` et les 10 domaines, quatre invariants irriguent **toutes** les demandes du système :

1. **Invariant cardinal « Rien n'est inventé » (`null ≠ 0`)** :
   - Une donnée absente (stock d'ouverture patrimonial non saisi, objectif non fixé, durée prévue de tâche absente, cycle non configuré, division par zéro) reste **inconnue (`null`, `status: 'unavailable'`, `unavailableReason` explicite)** — **jamais transformée en `0 €`**.
   - Les opérateurs de formules (`shared/moteur/m_formules.mjs`) propagent `null` de bout en bout (sauf appel explicite à `siInconnu(x, 0)`). Les variables `bpm` (`variables.mjs`) sont protégées par `guarded()` qui renvoie `value: null` avec une `note` plutôt que d'inventer une valeur.
2. **Intégrité des commandes Object Management ([`integrite-des-commandes.md`](./integrite-des-commandes.md))** :
   - **Atomicité multi-objets** : une commande touchant plusieurs tables (`setupProject`, `updateVision` + `wealthTarget`, `finalizeClosing`, `createProject`, `abandonProject`) s'exécute dans **une seule transaction `REPEATABLE READ`** ; tout échec ou conflit de révision sur un second objet annule l'ensemble.
   - **Sémantique des champs partiels** : clé omise = valeur inchangée ; `null` = effacement explicite ; `0` = montant nul effectif (jamais confondus). Conversions euros → centimes exclusivement côté serveur (`money()`).
   - **Rejeu fiable (`tx.before` + jusqu'à 12 tentatives sur `PERSISTENCE_CONFLICT`)** : toute commande est synchrone/rejouable sans effet de bord externe ; les `expectedRevision` fournies par le client sont préservées d'une tentative à l'autre.
   - **Anti-mutation furtive (`UNTRACKED_WRITE`)** : `DataManager` audite l'objet final par comparaison profonde (`isDeepStrictEqual`) contre la dernière copie écrite par `om.create`/`om.update`. Toute suppression physique d'objet métier est interdite (P2 : on passe en `cancelled` ou `removed: true`).
   - **Multi-passes brouillon via `SAVEPOINT`** : lorsqu'une garde post-écriture (`settlementGuard`, `fundSettlement`, `syncTasksGauges`) a besoin d'une lecture SQL (`PROC_FN_reglements`, `PROC_FN_enveloppes`, `PROC_FN_ventilations`) sur le brouillon modifié, le moteur pose un `SAVEPOINT rjs_apercu`, écrit le brouillon temporaire, appelle les procédures SQL en mode `'total'`, fait `ROLLBACK TO SAVEPOINT rjs_apercu`, puis rejoue la commande avec les mêmes identifiants (max 24 relectures). Résultat : **zéro jumeau de calcul JS**.
3. **Exécution SQL pré-compilée, cache O(1) et protocole 2-RTT ([`PROCEDURES.md`](../PROCEDURES.md))** :
   - Toute procédure métier (`PROC_<SEC>_<nom>`) accepte `mode ∈ {'entrees', 'total', 'enregistrer'}` et rend une issue (`entrees`, `reutilise`, `recalcule`, `enregistre`, `deja_enregistre`).
   - Les triggers statement-level `M_TRIG_ver_*` incrémentent `M_versions(user_id, table_name)` en O(1) ; `M_FUNC_empreinte_tables` détecte en O(1) si `<SEC>_res_*` est à jour via le graphe de dépendances `M_FUNC_graphe_sql`.
   - `M_PROC_ouvrir_lots` ouvre tous les lots d'une page en **1 RTT** (ordre alphabétique anti-deadlock) + **1 RTT** de `FETCH ALL; CLOSE;`. Les formules `@formule(...)` / `@somme(...)` sont pré-compilées en SQL `STABLE` (`jit = off`, `plan_cache_mode = force_generic_plan`) et recompilées sélectivement à chaque changement dans `M_formules` / `REG_parameters`.
   - **Zéro fallback JS (`LOTS_ABSENTS` 500)** : en tests ou avec `SOCLE_LOTS_STRICT=1`, un lot manquant échoue immédiatement ; en exploitation, `DataManager.within` rattrape jusqu'à 4 lots manquants avec un log `warn` (`lectures.lot_manquant_rattrape`).
4. **Lexique normatif strict des 15 verbes autorisés** (contrôlé en CI par `npm run vocabulaire -- --verifier`) :
   - Toute interface branchée sur `CHUB` respecte les **15 verbes d'action** : **Ouvrir**, **Saisir**, **Régler** (« Payé » / « Reçu »), **Créer**, **Modifier**, **Fixer**, **Attribuer**, **Répartir**, **Accorder / Refuser**, **Avancer**, **Rattacher**, **Reporter**, **Clôturer**, **Rapprocher**, **Retirer**.
   - Mots/verbes écartés dans les textes visibles : *Voir / Consulter / Examiner / Gérer / Piloter* → **Ouvrir** ; *Traiter* → **Régler** / **Ouvrir** ; *Définir / Ajuster / Configurer* → **Fixer** ; *Budgéter / Financer* → **Attribuer** ; *Décider* → **Accorder / Refuser** ; *« centre de coût »* → **« Poste »** (hormis les noms de lieux comme « Décisions attendues »).

---

# Chapitre 2 — Raison d'être, Rôle et Mécanique Complète de `CHUB` (Central HUB)

## 2.1 Pourquoi `CHUB` existe (et pourquoi `CHUB ≠ BPM`)

L'application **`BPM` (`N3`)** est un module **100 % back-office** qui orchestre les middlewares `N2` (`budget`, `patrimoine`, `financement`, `calendar`) et le noyau `N1` (`core`). Tant qu'une interface dialogue directement avec des URLs internes `/api/mon-projet-de-vie/*` et cohabite sur le portail avec d'autres interfaces et des vues techniques de recette middleware, deux problèmes surviennent :

1. **Couplage structurel de l'habitacle au moteur** : chaque nouvel écran doit connaître les routes internes, les révisions de chaque entité, les règles d'idempotence et les formats de paramètres du back-office.
2. **Absence de point d'entrée neutre et débranchable** : impossible de basculer d'une interface à l'autre par un simple identifiant en base ni de verrouiller les interfaces inactives et vues middleware sans modifier le code du site.

**`CHUB` (Central HUB)** instaure une **architecture en sablier / entonnoir** :
- **Côté ouvert (Back-Office)** : `CHUB` traduit chaque demande normalisée (`CHUB.<DOMAINE>.<ACTION>`) vers l'acteur compétent — l'application `N3` (**`BPM`**, 91 routes), les autres applications `N3` (`famille`, `financer`, `programme`, `exp`, `forge`) et tous les modules `N0` à `N2` : session, réglages, administration, noyau, calendrier, financement, exploitation `ops-*`, applications autonomes. Au total, **563 demandes au catalogue**. D'autres applications `N3` peuvent s'y ajouter sans casser le protocole des interfaces.
- **Côté resserré (Goulet d'étranglement)** : `CHUB` ne sert **qu'une seule interface active** désignée par la table SQL `M_interfaces`, chargée par la **coquille neutre `/forecast`**, et impose un **langage normalisé en 4 classes** dans les deux sens.

---

## 2.2 Taxonomie exacte des 4 classes de flux (`shared/moteur/m_flux.mjs`)

Toute donnée qui traverse `CHUB` relève exactement d'une des **4 classes normatives** :

| Classe | Nom officiel | Direction | Visible en présentation pure ? | Rôle |
| :---: | --- | --- | :---: | --- |
| **Classe 1** | `VueUtilisateur` (`vueUtilisateur`) | Back-Office → CHUB → Tampon → Présentation | **Oui** | Données métier affichables à l'écran (montants, libellés, totaux, textes du fork `x-interface`). |
| **Classe 2** | `CollecteUtilisateur` (`entree`) | Présentation → Tampon → CHUB → Back-Office | **Oui** | Geste métier pur saisi ou choisi par l'utilisateur. **Seul objet produit par un composant visuel.** |
| **Classe 3** | `ContexteTechniqueEntrant` (`contexte`) | Tampon / `ChubClient` → CHUB → Back-Office | **Non** | Métadonnées techniques d'intégrité, de session et de corrélation. **Jamais saisies ni connues par un écran.** |
| **Classe 4** | `PilotageInterface` (`pilotage`: `4a`–`4f`) | Back-Office → CHUB → Tampon | **Non** | Identifiants, révisions, cibles sémantiques, capacités/verrous, temps réel, paramétrage et diagnostics. |

### Listes exactes des champs classés (`shared/moteur/m_flux.mjs`)

- **Classe 3 (`CHAMPS_CLASSE_3` — 9 clés exactes)** :
  `requestKey`, `expectedRevision`, `expectedRevisions`, `x-interface`, `x-client-id`, `x-request-id`, `x-user-id`, `preview`, `brouillonPortee`. *(Les en-têtes `x-*` sont normalisés en minuscules.)*
- **Sous-types normés de la Classe 4 (`SOUS_TYPES_PILOTAGE`)** :
  - **`4a` (`IdentiteConcurrence`)** : 25 clés explicites (`id`, `revision`, `partitionRevision`, `userId`, `budgetId`, `parentBudgetId`, `envelopeId`, `coreProjectId`, `cycleLinkId`, `patrimoineId`, `closureId`, `taskId`, `operationId`, `recurrenceId`, `requestId`, `overrunId`, `categoryId`, `costCenterId`, `goalId`, `idCycle`, `objectId`, `lineId`, `funderId`, `requesterId`, `sourceId`) **+ 3 règles dynamiques regex** :
    - `/^[a-z][A-Za-z0-9]*Id$/` (capte automatiquement `activeId`, `defaultId`, `bpmCompositionId`, `capitalizationId`, `closureId`…)
    - `/^[a-z][A-Za-z0-9]*Ids$/` (capte automatiquement `taskIds`, `settlementIds`, `sourceOperationIds`…)
    - `/Revision$/` (capte automatiquement `currentRevision`, `expectedBudgetRevision`, `operationRevision`…)
    - *Attention* : la clé brute `ids` (sans préfixe camelCase) et les clés métier `key`, `periodKey` ne matchent pas ces regex → restent en Classe `1` (`vueUtilisateur`).
  - **`4b` (`RoutageSemantique` — 7 clés)** : `target`, `homeTarget`, `sourceLink`, `link`, `query`, `fragment`, `path`.
  - **`4c` (`CapacitesDroits` — 14 clés)** : `droits`, `verrou`, `canClose`, `possible`, `blocking`, `funded`, `fundingSourceLocked`, `abandoned`, `regime`, `guards`, `taskFundingRequired`, `preparation`, `locked`, `editable`.
  - **`4d` (`TempsReel` — 6 clés)** : `remoteVersion`, `localVersion`, `resync`, `draining`, `replayed`, `snapshotId`.
  - **`4e` (`ParametrageAffichage` — 8 clés)** : `levels`, `formats`, `reglages`, `termes`, `ton`, `cleTexte`, `provenance`, `health`.
  - **`4f` (`DiagnosticErreur` — 7 clés)** : `code`, `field`, `details`, `anomalies`, `capAlerts`, `error`, `unavailableReason`.

### Algorithme exact de `separerFluxReponse(objet)` (important en diagnostic !)

1. Ne mute jamais l'objet source (`donnees` est préservé intact dans la réponse CHUB). Si `donnees` est primitif ou `null`, `chubBus.projeter` l'enveloppe dans `{ valeur: donnees }`.
2. Pour chaque paire `(cle, enfant)` d'un objet :
   - Si `classe === '3'` : **écartée** (n'apparaît ni dans `vueUtilisateur`, ni dans `pilotage`).
   - Si `classe ∈ {'4a'..'4f'}` : **la clé ET tout son sous-arbre `enfant` sont déplacés en bloc** dans `pilotage[classe]` sans re-descente récursive (ex. tout l'objet `preparation` va dans `4c`, tout `provenance` dans `4e`, tout `code` dans `4f` — y compris `interfaces[i].code` dans `CHUB.INTERFACE.RESOUDRE` !).
   - Si `classe === '1'` : descente récursive dans `enfant`, en reconstruisant le chemin imbriqué exact dans chaque branche concernée (`1`, `4a`..`4f`).
3. **Tableaux (`Array.isArray`)** : l'alignement par index est préservé dans chaque branche (`Array(len).fill(null)` complété aux indices qui contiennent des données de cette classe). Les branches vides valent `{}` (ou `[]` si la racine est un tableau).

---

## 2.3 Table SQL statique `M_interfaces` et pilotage par identifiant entier (`1..N`)

Le choix de l'interface active est ancré dans le **Cœur SQL `M_`** par une table de paramétrage statique dédiée ([`base-de-donnees/moteur/m_tables.mjs`](../../base-de-donnees/moteur/m_tables.mjs), [`base-de-donnees/moteur/m_noyau.sql`](../../base-de-donnees/moteur/m_noyau.sql)) :

```sql
CREATE TABLE "M_interfaces" (
  id          integer PRIMARY KEY CHECK (id >= 1),
  code        text NOT NULL UNIQUE CHECK (code ~ '^[a-z][a-z0-9-]*$'),
  libelle     text NOT NULL,
  role        text NOT NULL CHECK (role IN ('standard', 'specifique')),
  "basePath"  text NOT NULL UNIQUE CHECK ("basePath" ~ '^/[a-z][a-z0-9/-]*$'),
  description text NOT NULL DEFAULT '',
  actif       boolean NOT NULL DEFAULT false,
  parametres  jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "M_interfaces_un_seul_actif_uniq"
  ON "M_interfaces" ((1))
  WHERE actif;
```

### Garanties natives & objets SQL associés
- **Identifiant entier positif simple (`2..7` aujourd'hui, `1..2 147 483 647`)** : `2 = mon-projet-de-vie` (`role = 'standard'`, `basePath = '/mon-projet-de-vie'`), `3 = famille` (`/famille`), `4 = financement` (`/financement`), `5 = programme` (`/programme`), `6 = exploitation` (`/exploitation`), `7 = forge` (`/forge`, tous `role = 'specifique'`). *(L'ancien `id = 1` `bpm-astra` a été supprimé.)*
- **Champ booléen `actif` à `false` (`0`) par défaut** + **index unique partiel `"M_interfaces_un_seul_actif_uniq"`** : PostgreSQL garantit physiquement qu'**au plus une ligne** du jeu de données porte `actif = true`.
- **Colonne `parametres jsonb`** : réservée aux paramètres propres à chaque interface (défaut `'{}'`).
- **Trigger de versionnement** : `M_TRIG_ver_global` attaché automatiquement par `M_PROC_attacher_triggers_versions()` incrémente `M_versions('*', 'M_interfaces')`.
- **Installation et migrations sans perte** :
  - `m_installer.mjs` peuple `M_interfaces` depuis `CHUB_INTERFACES` via `INSERT ... ON CONFLICT (id) DO UPDATE SET code=..., libelle=..., role=..., "basePath"=..., description=...` **sans jamais écraser `actif` ni `parametres`**, et migre automatiquement toute ancienne valeur texte de `chub.interfaceActive` en entier.
  - `m_recharger.mjs` inclut `'M_interfaces'` dans `aReprendre` : le choix actif et les paramètres survivent à toutes les mises à jour de base (`npm run base:mettre-a-jour` / `livrer:deployer`).
  - `m_base_essai.mjs` remet `actif = false, parametres = '{}'` lors de `reinitialiserSchema` entre tests.
- **Fonction et procédure SQL (`m_noyau.sql:1203-1226`)** :
  - `"M_FUNC_interface_active"()` (`STABLE`) : `SELECT ... FROM "M_interfaces" ORDER BY actif DESC, (role = 'standard') DESC, id ASC LIMIT 1` → renvoie la ligne active, sinon l'interface standard (`id = 2`, `mon-projet-de-vie`).
  - `"M_PROC_activer_interface"(p_id integer)` (`plpgsql`) : si `p_id IS NULL`, remet toutes les lignes à `actif = false` ; si `p_id` n'existe pas, lève `RAISE EXCEPTION 'M_interfaces : identifiant d''interface inconnu (%).'`; sinon désactive `WHERE actif AND id <> p_id` puis active `WHERE id = p_id` (respecte l'index unique partiel en 1 appel atomique).

### Arbre de résolution exact (`chubInterfaceOf()` + `readChubInterfaces()`)

`GET /api/chub/interface` exécute **`engine.readChubInterfaces()`** directement sur le pool PostgreSQL (1 requête < 1 ms, **bypass total du cache LRU**, donc prise en compte immédiate d'une modification SQL directe sans redémarrer Node) :

1. **Priorité 1 — Ligne `M_interfaces.actif = true`** : choisie immédiatement. `origin` vaut `'administration'` si `REG_parameters['chub.interfaceActive']` est administré sur le même `id`, sinon **`'base'`** (cas d'une bascule directe en SQL).
2. **Priorité 2 — Paramètre `REG_parameters['chub.interfaceActive']`** (si toutes les lignes `M_interfaces` sont à `false`) : résolu par `resoudreInterfaceId` (accepte entier `>= 1`, chaîne numérique ou code historique).
3. **Priorité 3 — Repli back-office garanti** : interface de `role = 'standard'` (`id = 2`, `mon-projet-de-vie`), `origin = 'défaut du code'`.

### Synchronisation transactionnelle Administration → `M_interfaces`

Lorsque l'administrateur modifie ou réinitialise `chub.interfaceActive` depuis l'interface (**Réglages › Paramètres du site › Interface active (CHUB)**) ou par import/restauration d'un point de réglage, l'écriture dérivée **`requetesSyncChubInterface`** (enregistrée dans `socle.store.engine.ecrituresDerivees`, [`m_index.mjs`](../../api/src/moteur/m_index.mjs)) exécute **`CALL "M_PROC_activer_interface"($1::integer)` dans la même transaction PostgreSQL** que l'upsert sur `REG_parameters` (`$1 = value` si administré, `$1 = NULL` si réinitialisé au défaut).

### Recettes SQL d'exploitation directe
```sql
-- Activer « Mon projet de vie » (id = 2, standard) — effet immédiat, 0 redémarrage :
CALL "M_PROC_activer_interface"(2);

-- Basculer sur « Budget Famille » (id = 3) ou toute autre interface enregistrée (2..7) :
CALL "M_PROC_activer_interface"(3);

-- Remettre toutes les lignes à actif = false (repli garanti sur le standard id = 2) :
CALL "M_PROC_activer_interface"(NULL);

-- Vérifier l'état courant et l'interface résolue :
SELECT id, code, libelle, role, actif, parametres, "updatedAt" FROM "M_interfaces" ORDER BY id;
SELECT * FROM "M_FUNC_interface_active"();
```

### Procédure pour ajouter une interface
1. Créer l'`ApplicationDeclaration` Angular avec `role: 'specifique'`, son `resolveTarget` (les 19 `SEMANTIC_PAGES` + fiches) et son fork de textes RJSF TM.
2. La décrire dans la rubrique `interfaces` de la fiche de son application, `shared/applications/<app>.json`, sous un numéro jamais utilisé, puis lancer `npm run chub:contrats` ([mode d'emploi](../APPLICATIONS.md)).
3. Mettre la base à jour (`m_installer.mjs` insère la ligne dans `M_interfaces` sans toucher à la ligne active existante), puis activer par `CALL "M_PROC_activer_interface"(<numéro>)` ou en Administration.

---

## 2.4 Coquille neutre `/forecast` & `/forecast/**` et débranchement administrable

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant Host as ForecastHostPage (/forecast/**)
  participant Svc as ChubInterfaceService
  participant API as GET /api/chub/interface
  participant PG as PostgreSQL M_interfaces
  participant Router as Angular Router + Guards

  U->>Host: Ouvre /forecast ou /forecast/bilans?period=2026-11
  Host->>Svc: loadAndResolveSubPath("bilans", accueil)
  Svc->>API: GET /api/chub/interface (public, sans fullMode)
  API->>PG: readChubInterfaces() (< 1 ms)
  PG-->>API: id=2, code="mon-projet-de-vie", actif=true
  API-->>Svc: { activeId: 2, active: "mon-projet-de-vie", verrouiller..., exposer... }
  Svc->>Svc: semanticTargetFromSubPath("bilans") → { kind:'page', page:'bilans' }
  Svc->>Svc: activeApp.resolveTarget(target) → { link:'/mon-projet-de-vie/bilans' }
  Host->>Router: navigateByUrl('/mon-projet-de-vie/bilans?period=2026-11', { replaceUrl: true })
  Router-->>U: Charge l'écran dans l'interface active
```

### Résolution des sous-chemins neutres (`semanticTargetFromSubPath`, `core/chub-interface.ts`)
- **`/forecast`** (sous-chemin vide) → `resolveTargetUrl(accueil)` : accueil de l'interface active (`adresseDAccueil(accueil)` honorée si `app.role === 'standard'`, sinon `app.zone.home`).
- **`/forecast/<page>`** (1 segment appartenant aux **19 `SEMANTIC_PAGES`** de `shared/moteur/m_cibles.mjs` : `home`, `mouvements`, `calendrier`, `projets`, `taches`, `budget`, `plafonds`, `patrimoine`, `objectif`, `echeances-objectifs`, `cloture`, `cloture-reglages`, `bilans`, `echeances`, `financement`, `meteo`, `meteo-projet-de-vie`, `meteo-gestion-de-projet`, `meteo-patrimoine`) → `{ kind: 'page', page }`.
- **4 sous-chemins paramétrés (2 segments)** :
  - `/forecast/projets/:id` → `{ kind: 'project', coreProjectId: id }`
  - `/forecast/plafonds/:ref` ou `/forecast/postes/:ref` → `{ kind: 'center', id: ref }`
  - `/forecast/mouvements/:id` → `{ kind: 'line', id }`
  - `/forecast/taches/:id` → `{ kind: 'task', id }`
- Les `queryParams` de l'URL entrante priment sur `resolved.query` ; `fragment` est préservé ; si le back-office renvoie 503, repli automatique sur l'interface `role === 'standard'` (`/bpm-astra`).

### Matrice de comportement des 3 paramètres d'administration `chub.*`

| Paramètre (`REG_parameters`, famille `parametres`) | Type | Défaut | Effet exact côté serveur et côté Angular |
| --- | :---: | :---: | --- |
| `chub.interfaceActive` | `integer` (`1..N`) | `1` | Synchronise atomiquement `M_interfaces.actif` via `M_PROC_activer_interface`. Détermine l'interface chargée par `/forecast`, `/forecast/**` et `/`. |
| `chub.verrouillerInterfacesInactives` | `boolean` | `false` | Quand `true` : `chubInterfaceGuard` (attaché dans `app.routes.ts` à toutes les routes non-redirection des interfaces portant un `role`) redirige tout accès direct à une interface dont `id !== chub.activeId()` vers `/forecast`. |
| `chub.exposerVuesMiddleware` | `boolean` | `true` | Quand `false` : (1) masque la bande `assembled` (Budget, Patrimoine) sur `/modules` (`HomePage`) et dans la barre latérale (`App.nonFlagshipZones`), (2) `chubMiddlewareGuard` redirige `/socle/budget`, `/socle/cycle`, `/socle/patrimoine` vers `/forecast`. |

---

## 2.5 Mécanique interne du bus `POST /api/chub/demande`, HTTP, sécurité et SSE

### Cinématique exacte en 10 étapes d'un appel `POST /api/chub/demande` ([`m_http.mjs`](../../api/src/moteur/m_services/m_http.mjs), [`m_chub_bus.mjs`](../../api/src/moteur/m_services/m_chub_bus.mjs))

1. **En-têtes de corrélation & sécurité** : génère/nettoie `x-request-id` (64 chars alphanum/._-), propage `traceparent` W3C (nouveau `spanId`), pose les 5 `SECURITY_HEADERS` (`nosniff`, `DENY`, `no-referrer`, `same-origin`, `CSP: default-src 'none'`).
2. **Garde HTTP / CSRF / Host (`createRequestGuard`)** :
   - Vérifie `Host` (loopback `localhost`/`127.0.0.1`/`::1` ou `SOCLE_ALLOWED_HOSTS`) → `403 FORBIDDEN`.
   - **Attention importante** : comme le bus utilise la méthode HTTP externe **`POST`**, les gardes CSRF (`sec-fetch-site !== 'cross-site'`, `Origin` même hôte ou dans `SOCLE_ALLOWED_ORIGINS`, refus `origin === 'null'`) et **`Content-Type: application/json`** (`415 UNSUPPORTED_MEDIA_TYPE`) s'appliquent à **tous** les appels `POST /api/chub/demande`, y compris pour une demande CHUB de lecture (`GET` en interne) !
   - Taille corps bornée par `BODY_LIMIT` (`SOCLE_BODY_LIMIT`, défaut 1 Mo) → `413 PAYLOAD_TOO_LARGE` ; JSON invalide → `400 VALIDATION`.
3. **Établissement de l'identité (`contextOf`)** : vérifie `Authorization: Bearer <token>` puis cookie `rjs_session` (HMAC-SHA256, TTL `SOCLE_SESSION_HOURS` = 336 h, contrôle `sessionsFrom` et `revokedSessions`). En `SOCLE_AUTH=required`, `x-user-id` est **strictement ignoré** ; en `SOCLE_AUTH=local`, `x-user-id` sert de repli si aucun jeton valide n'est présent.
4. **Anti-énumération non authentifiée** : si `authMode === 'required'` et `!ctxFull.userId`, consulte `chubBus.meta(rawPayload?.demande)`. Si la demande est inconnue OU hors `PUBLIC_PATHS` (`GET /api/chub/interface`, `GET /api/users/types`) → rejette immédiatement en **`401 AUTH_REQUIRED`** (empêche de sonder les noms de demandes sans session).
5. **Résolution de la demande (`chubBus.resoudre`)** :
   - Valide `{ demande, entree?, contexte? }` ; `demande` inconnue → `404 NOT_FOUND`.
   - Pour chaque `:k` de `entry.paramsChemin`, résout dans l'ordre : `entry.parametresFixes[k]` → `entree[k]` → `entree[entry.aliasParams[k]]`. Manquant → `400 VALIDATION` (`{ field, demande }`). Substitue `encodeURIComponent(val)` dans `targetPath`.
   - Clés restantes de `entree` : vers `query` (`URLSearchParams`, hors `null`/`''`) si `entry.methode === 'GET'` ou vers `body` si `POST`/`PUT`.
   - Clés de `contexte` : seules celles de la classe 3 sont admises. Une clé inconnue, ou présente à la fois dans `entree` et dans `contexte`, est refusée en `400 VALIDATION` (`{ field, demande, conflict: 'entree_contexte' }`).
6. **Contrôle des droits cible (`guard` + `checkAdminRights`)** : applique rigoureusement les mêmes gardes `ADMIN_PATHS` et droits RBAC par famille de réglages (`familleDeLaRoute` + `permet`) pour toutes les demandes, quel que soit le transport (`executeModuleRoute`). Une lecture d'inspection (`/api/om/*`, journal) peut viser un autre profil par `contexte.targetUserId`, pour un administrateur seulement (`SEC-07`).
7. **Ouverture de partition & lots SQL exacts** :
   - Si `!ctx.userId && PUBLIC_PATHS.has(...)` → `socle.store.withinSystem(fn)` (partition système seule, **jamais de `fullMode`**, règle `SEC-01`).
   - Sinon → `socle.store.within(ctx.userId, fn, { screens: entry.methode === 'GET' && targetPath, skipRefresh: alreadyRefreshed && entry.methode === 'GET' })` : une lecture via le bus charge **les lots SQL déclarés pour sa route cible** dans `lectures.mjs`, et pas d'autres.
8. **Exécution dans le fork de textes (`dansLInterface`)** : lit `req.headers['x-interface']` (`mon-projet-de-vie`, ou `null` pour le contenu standard `bpm-astra`) afin que les libellés/messages produits côté serveur utilisent le fork d'interface actif.
9. **Diffusion temps réel SSE (`GET /api/chub/flux` + `LISTEN/NOTIFY`)** :
   - Si la demande est une mutation (`effet: 'mutation'`) et que quelque chose a été écrit (`before !== after || sysBefore !== sysAfter || created`), diffuse `event: change` avec `{ revision: after, userId: systemChanged ? null : (ctx.userId ?? result.userId), clientId: cleanClientId(req.headers['x-client-id']), module: entry.cible.module }`.
   - Relayé inter-instances via `pg_notify('rjs_changes_<schema>', payload)` (filtré sur `serverId`). En cas de coupure/reconnexion `LISTEN`, émet `{ module: 'resync', resync: true }`.
   - Plafonds SSE : `SOCLE_MAX_SSE_PER_USER` = 10 (éviction FIFO) et `SOCLE_MAX_SSE` = 1000 (`503 TOO_MANY_STREAMS`). Heartbeat `: ok` toutes les 25 s ; événement `ready` portant `{ revision, buildId? }`.
10. **Statut HTTP & projection (`chubBus.projeter`)** :
    - **`201 Created`** uniquement si `entry.methode === 'POST' && result?.replayed === false`.
    - **`200 OK`** dans tous les autres cas (`GET`, `PUT`, `POST` sans `replayed`, ou rejeu idempotent `replayed === true`).
    - Enveloppe retournée : `{ protocole: "1.0.0", demande, domaine, acteur, exposition, vueUtilisateur, pilotage: { "4a", "4b", "4c", "4d", "4e", "4f" }, donnees }`.
    - **Enveloppe compacte** : avec l'en-tête `x-chub-enveloppe: compacte` (posé par `ChubClient`), `vueUtilisateur` est absente et `pilotage` ne garde que `4d.ecritureEffective` ; les deux redisent `donnees`. Sans cet en-tête, l'enveloppe est complète.
    - **Compression** : une réponse d'au moins 1 Ko part en brotli ou gzip selon `accept-encoding` ([`m_compression.mjs`](../../api/src/moteur/m_services/m_compression.mjs)).

---

## 2.6 Idempotence, concurrence optimiste et catalogue des 41 codes `DomainError`

- **Idempotence (`idempotence: true` → `om.command(..., { creation: true })`)** :
  - Exige `requestKey` (`string`, longueur `8..200`, Classe 3). Sinon `400 VALIDATION` (`{ field: 'requestKey' }`).
  - Calcule `SHA-256` canonique sur `{ command, userId, payload }` (hors `requestKey` et `_fault`), stocké dans `SY_creation_requests` (TTL `SOCLE_RECEIPT_TTL_DAYS` = 30 jours).
  - Rejeu identique → `200 OK`, `{ ...result, replayed: true }` (0 écriture, 0 SSE). Même `requestKey` + autre payload/commande → `409 IDEMPOTENCY_CONFLICT`.
- **Concurrence optimiste (`revision: true`)** :
  - Commandes métier (`expectedRevisionOf`) : `expectedRevision` entier **`>= 1`** requis (`400 VALIDATION`). Désaccord → `409 STALE_VERSION` (`{ id, expectedRevision, currentRevision, current }`).
  - Paramètres d'administration (`parameterRevisionOf`, Domaine 0) : `expectedRevision` entier **`>= 0`** (`0` pour un paramètre jamais administré).
- **Enveloppe d'erreur HTTP standard** : `{ "error": { "code": "<CODE>", "action": "<commande|null>", "message": "<message FR>", "details": { ... } } }`.

### Catalogue complet des 41 codes `ERROR_HTTP` (`api/src/moteur/m_erreurs.mjs`)

| Code `DomainError` | HTTP | Cause exacte | Conduite à tenir côté interface / diagnostic |
| --- | :---: | --- | --- |
| `VALIDATION` | `400` | Champ manquant/invalide, JSON cassé, date civile impossible (`2026-02-29`), montant `<= 0` ou > 2 déc., `anchorDay` hors `1..28`, `CHECK` SQL `23514` | Afficher `error.message` près du champ `error.details.field`. Corriger la saisie. |
| `FORMULA_INVALID` | `400` | Erreur syntaxique dans une formule de métrique/calcul | Corriger la syntaxe de la formule dans Réglages › Calculs. |
| `CONTEXT_REQUIRED` | `401` | `ctx.userId` absent ou utilisateur inconnu (`om.requireUser`) | Sélectionner un profil (mode `local`) ou ouvrir une session. |
| `AUTH_REQUIRED` | `401` | Session absente/expirée/révoquée en `SOCLE_AUTH=required` | Rediriger vers `/connexion` avec paramètre `retour`. |
| `AUTH_INVALID` | `401` | E-mail, mot de passe ou code 2FA incorrect | Afficher message d'erreur générique (attention au throttle `429`). |
| `TOTP_REQUIRED` | `401` | Second facteur 2FA TOTP exigé sur un compte protégé (`details: { totpRequired: true }`) | Afficher le champ de code 2FA (6 chiffres ou code de secours) et soumettre à nouveau `CHUB.SESSION.CONNECTER`. |
| `FORBIDDEN` | `403` | Droit RBAC manquant (`details: { famille, niveau }`), route admin, ou garde CSRF/Host/Origin | Vérifier les droits dans Réglages › Droits ou l'en-tête `Host`/`Origin`. |
| `NOT_FOUND` | `404` | Demande CHUB inconnue, objet absent ou appartenant à un autre `user_id` (isolation P4), `period` hors cycle | Rafraîchir la liste ; vérifier que l'ID appartient bien au profil actif. |
| `IDEMPOTENCY_CONFLICT` | `409` | `requestKey` déjà utilisée pour un autre contenu ou une autre commande | Générer une nouvelle `requestKey` pour une nouvelle intention métier. |
| `UNIQUENESS_VIOLATION` | `409` | Doublon interdit (période déjà close, demande tâche ouverte, dépassement `pending` existant, projet déjà adopté, catégorie/e-mail) | Relire l'objet existant mentionné dans `error.details` (`pendingOverrun`, `closureId`, …). |
| `STALE_VERSION` | `409` | `expectedRevision` dépassée par un autre onglet ou un effet de bord (`initRecurringCaps` sur `MB_budgets`) | Relire l'entité (ou utiliser `details.current`), avertir l'utilisateur et reproposer l'enregistrement. |
| `PERIOD_CLOSED` | `409` | Écriture datée dans une période déjà clôturée (`details: { periodKey, closureId, date }`) | Impossible de modifier l'historique clos ; dater dans une période ouverte. |
| `CLOSING_PREVIEW_STALE` | `409` | `expectedResultCents` ne correspond plus au résultat recalculé à la clôture | Présenter `details.preview` actualisé et demander une nouvelle confirmation. |
| `CYCLE_AWAITING_CLOSURE` | `409` | Verrou `bpm.verrouCycleSuivant` actif : un cycle terminé attend sa clôture (`details: { periodKey, from, date }`) | Clôturer d'abord `details.periodKey` (ou désactiver le verrou en Réglages). |
| `CYCLE_IN_CLOSING` | `409` | Cycle terminé en mode clôture : toute nouvelle prévision y est bloquée (`details: { periodKey, date }`) | Saisir en statut `realized` si déjà payée, sinon attendre le cycle suivant après clôture. |
| `STORE_LOCKED` | `409` | Stockage momentanément verrouillé | Réessayer après un court délai. |
| `PERSISTENCE_CONFLICT` | `409` | Conflit concurrent persistant après 12 tentatives (`23505`/`40001`/`40P01`) | Relire l'état courant et réessayer l'opération. |
| `ALREADY_SETTLED` | `409` | Opération/occurrence déjà réglée ou point de clôture déjà clos | Rafraîchir la fiche ; pour modifier un règlement, annuler d'abord le règlement. |
| `FROZEN_FIELD` | `409` | Tentative de modification de `openingStock` ou `openingDate` déjà posés (`M_EXT_G_PointDepartFige`) | Orienter vers l'administrateur : Réglages › Calculs › Champs saisis (`PT_corrections`). |
| `PAYLOAD_TOO_LARGE` | `413` | Corps JSON > `BODY_LIMIT` (1 Mo par défaut) | Réduire/paginer le payload. |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | `POST`/`PUT` sans `Content-Type: application/json` | Ajouter l'en-tête `Content-Type: application/json` (obligatoire sur `POST /api/chub/demande`). |
| `REFERENCE_NOT_FOUND` | `422` | Référence métier inexistante (`costCenterRef`, `budgetId` de vie manquant) | Vérifier le catalogue `CHUB.POSTES.CATALOGUE.LIRE` ou `CHUB.COMPOSITION.PREPARATION.LIRE`. |
| `INCOMPATIBLE_REFERENCE` | `422` | Mauvais sens (`income`/`charge`), `taskId` sur budget de vie ou hors projet, projet non standard | Aligner les références (ex. poste de charge pour une charge, tâche appartenant au projet). |
| `FORBIDDEN_BY_RULE` | `422` | Règle métier bloquante (composition non prête, transition d'état OM interdite, `ONE_ACCORD_PER_TASK`, projet abandonné, `task-share`, cycle figé après clôture…) | Lire `details.reason` / `details.code` / `error.message` pour guider le geste utilisateur exact. |
| `FUTURE_REALIZATION` | `422` | `realizedDate > today()` ou `accountingDate > today()` (contrat C03) | Ramener la date de règlement/imputation à aujourd'hui au plus tard. |
| `CLOSING_INCOMPLETE` | `422` | Finalisation demandée alors que `percent < 100` (`details: { percent, remaining }`) | Traiter ou reporter les points ouverts restants. |
| `CLOSING_INCOHERENT` | `422` | Contrôle bloquant de cohérence en échec (`points`, `integrity`, `result`) | Consulter `details.blocking` et corriger l'anomalie avant clôture. |
| `OVERRUN_AUTHORIZATION_REQUIRED` | `422` | Dépassement du plafond d'enveloppe (`details: { reason: 'ventilation'|'reglement', overrunCents, ... }`) | Proposer à l'utilisateur d'autoriser le dépassement (`fund: true` ou `authorizeOverrun: true` ou demande). |
| `AUTH_THROTTLED` | `429` | Trop de tentatives de connexion/inscription (`M_limites`) | Attendre l'expiration de la fenêtre de limitation. |
| `RATE_LIMITED` | `429` | Quota de requêtes CHUB dépassé par IP/session (`SOCLE_CHUB_RATE_LIMIT`) | Temporiser selon `Retry-After` / `details.retryAfterSeconds`. |
| `LAYER_VIOLATION` | `500` | Violation interne P1/P4 (module lisant une nature/lecture non déclarée) | Bug serveur à corriger (déclaration `reads` / `dependsOn`). |
| `WRITE_OUTSIDE_DOMAIN` | `500` | Violation P2 : écriture sur une nature d'un autre module | Bug serveur : passer par le service propriétaire. |
| `UNTRACKED_WRITE` | `500` | Mutation directe du brouillon hors `om.create`/`om.update` | Bug serveur : passer par Object Management. |
| `AMBIENT_STATE` | `500` | Lecture de `socle.state` pendant une requête | Bug serveur : utiliser `socle.stateOf(ctx)`. |
| `WRITE_OUTSIDE_PARTITION` | `500` | Violation P5 : écriture hors partition du user | Bug serveur : isolation multi-tenant. |
| `PARTITION_NOT_LOADED` | `500` | Accès à une partition hors `store.within()` | Bug serveur (ou fonction non `async` oubliée par `inPartition`). |
| `LOTS_ABSENTS` | `500` | Lecture SQL nommée non préparée pour l'état lu | Déclarer la route dans `lectures.mjs` (ou vérifier les procédures en base). |
| `PERSISTENCE_UNAVAILABLE` | `503` | Stockage fermé ou erreur inattendue au commit | Vérifier PostgreSQL et les logs serveur (`rjs-forecast-prod.log`). |
| `INJECTED_INTERRUPTION` | `503` | Interruption volontaire de test (`_fault`) | Tests de résilience uniquement. |
| `DATA_ENGINE_UNAVAILABLE` | `503` | `SOCLE_PG_URL` absente ou PostgreSQL injoignable | Vérifier `api/data/site.env` et le service PostgreSQL. |
| `BASE_NON_INSTALLEE` | `503` | Version d'installation SQL divergente ou table/colonne manquante | Lancer `npm run base:mettre-a-jour` (ou `base:installer` sur base vide). |
| *(HTTP direct)* `TOO_MANY_STREAMS` | `503` | `listeners.size >= maxSse` (1000) sur `GET /api/chub/flux` | Fermer des flux SSE ou ajuster `SOCLE_MAX_SSE`. |
| *(HTTP direct)* `INTERNAL` | `500` | Exception JS non-`DomainError` capturée par `m_http.mjs` | Consulter le log `http.unhandled_error` avec `x-request-id`. |

---

## 2.7 Consommation Angular (`ChubClient`), garde-fou `controle:chub` et guides de terrain

### Patrons d'utilisation de `ChubClient` (`web/src/app/chub/chub-client.service.ts`)
```ts
const chub = inject(ChubClient);

// 1. Lecture typée (retourne directement `donnees`, profite des lots SQL exacts de la route cible) :
const reg = await chub.lire<BpmRegister>('CHUB.MOUVEMENTS.REGISTRE.LIRE', {
  period: '2026-12', scope: 'life-with-projects', groupBy: 'center',
});

// 2. Commande de création idempotente (`executer` injecte automatiquement `contexte.requestKey` Classe 3) :
const res = await chub.executer('CHUB.ENTREE.CREER', {
  direction: 'charge', label: 'Courses', amount: 64.8, date: '2026-12-10',
  costCenterRef: 'std:alimentation', status: 'realized',
});
const alertesPlafond = res.pilotage['4f']?.['capAlerts']; // Classe 4f : alertes non bloquantes

// 3. Commande d'édition à concurrence optimiste (`demander` avec `expectedRevision` en Classe 3) :
await chub.demander(
  'CHUB.OPERATION.MODIFIER',
  { id: opId, label: 'Courses bio' },
  { expectedRevision: currentRev },
);

// 4. Introspection vivante du catalogue (authentifié en mode required) :
const cat = await chub.catalogue(); // { protocole: '1.0.0', total: 216, ... }
```

### Garde-fou statique `npm run controle:chub -- --verifier` ([`scripts/controle-chub.mjs`](../../scripts/controle-chub.mjs))
Exécuté dans `npm run check` et `npm run livrer:certifier` (sans ouvrir PostgreSQL) :
1. Contrôle `CHUB_INTERFACES` : `id` entier positif unique (`1..N`), `code` unique, `actif: false` par défaut, exactement 1 interface `'standard'` alignée sur `CHUB_STANDARD_INTERFACE_ID`.
2. Contrôle la **bijection 100 %** entre `CHUB_CATALOGUE` et les 82 routes de `api/src/modules/mon-projet-de-vie/routes.mjs`, zéro doublon de `demande`, zéro route cible morte.
3. Contrôle la **neutralité absolue** de `web/src/app/chub/` (hors `.spec.ts`) et `web/src/app/core/chub-interface.ts` : zéro occurrence de `'bpm-astra'` / `'mon-projet-de-vie'`, zéro import depuis `astra/`, `mon-projet-de-vie/` ou `bpm/`.

### Guide de terrain — Arbre de diagnostic d'un incident réel
1. **Un appel échoue avec `4xx`/`5xx`** : noter le `x-request-id` de la réponse, lire `error.code`, `error.action`, `error.details`, puis ouvrir la table des 41 codes d'erreur (§2.6) et la section **Diagnostics terrain** du domaine concerné (Chapitres 3 à 12).
2. **Un chiffre paraît faux ou `null`** :
   - Vérifier si `status === 'unavailable'` + `unavailableReason` (`null ≠ 0`, §1.4).
   - Vérifier la période lue (`period` implicite = `firstOpen` en phase `to_close` !).
   - Sur une période close, vérifier `recorded: true` et `comparison[]` (formule modifiée après clôture, contrat C01).
   - Inspecter le cache SQL : `SELECT * FROM "M_versions" WHERE user_id IN ('*', '<usr_id>');` et `SELECT procedure, "empreinteEntrees", "resultatLe", lignes FROM "M_empreintes" WHERE user_id = '<usr_id>';`.
3. **L'écran ne charge pas la bonne interface sur `/forecast`** :
   - Lancer `SELECT id, code, actif FROM "M_interfaces" ORDER BY id;` et `SELECT key, value, "isDefault" FROM "REG_parameters" WHERE key LIKE 'chub.%';`.
   - Vérifier `curl -fsS http://127.0.0.1:3410/api/chub/interface`.

---


# Chapitre 3 — Domaine 0 : Branchement d'Interface, Coquille neutre & Débranchement (3 appels)

> **Périmètre** : `domaine: "interface"` · `acteur: "administration"` · `exposition: "chub"` · **3 demandes uniques** (`CHUB.INTERFACE.RESOUDRE`, `CHUB.INTERFACE.CONFIGURER`, `CHUB.INTERFACE.REINITIALISER`).
> **Fichiers sources de référence** : `api/src/produit/chub-interfaces.mjs`, `api/src/moteur/m_reglages/m_chub.mjs`, `api/src/modules/administration/index.mjs`, `base-de-donnees/moteur/m_noyau.sql` (`M_PROC_activer_interface`, `M_FUNC_interface_active`), `web/src/app/core/chub-interface.ts`, `web/src/app/chub/forecast-host.page.ts`.

## 3.1 Tenants et aboutissants fonctionnels

Le Domaine 0 gouverne **quelle interface visuelle** (« habitacle ») est branchée à un instant donné sur la **coquille neutre `/forecast`**, ainsi que la politique d'isolation des autres interfaces et des écrans middleware :

1. **Sélection ultra-simple par entier positif (`id = 2..7` aujourd'hui, extensible à `8..N`)** :
   - `2` = `mon-projet-de-vie` (**Mon projet de vie** — interface standard par défaut et repli garanti).
   - `3..7` = `famille` (`3`), `financement` (`4`), `programme` (`5`), `exploitation` (`6`), `forge` (`7`) — interfaces spécifiques des applications `N3` inscrites via `shared/applications/<app>.json`. *(L'ancienne vitrine `bpm-astra` `id = 1` a été supprimée.)*
   - `8..N` = futures interfaces spécialisées, déclarables via leur fiche `shared/applications/<app>.json` + une ligne SQL `M_interfaces`.
2. **Hiérarchie de résolution en 3 niveaux (`origin`)** :
   - Si une ligne de `M_interfaces` a `actif = true` ET que `REG_parameters` (`key = 'chub.interfaceActive'`) porte une valeur administrée (`isDefault = false`) concordante → `origin = 'administration'`.
   - Si une ligne de `M_interfaces` a été activée directement en base (`CALL "M_PROC_activer_interface"(2)` ou `UPDATE "M_interfaces"`) alors que `REG_parameters` n'est pas surchargé → `origin = 'base'` (la base fait foi immédiatement, sans redémarrage).
   - Si aucune ligne n'a `actif = true` dans `M_interfaces` → repli automatique garanti sur `CHUB_STANDARD_INTERFACE_ID = 2` (`mon-projet-de-vie`) avec `origin = 'défaut du code'`.
3. **Débranchement administrable sans redéploiement** :
   - Deux paramètres booléens compagnons dans `REG_parameters` (`chub.verrouillerInterfacesInactives` et `chub.exposerVuesMiddleware`) sont toujours renvoyés dans la réponse de `CHUB.INTERFACE.RESOUDRE` afin que les gardes Angular (`chubInterfaceGuard`, `chubMiddlewareGuard`) et le menu latéral appliquent instantanément le verrouillage dès le premier chargement ou dès un événement SSE global (`userId: null`).

## 3.2 Contexte technique (SQL, OM, cache & sécurité)

- **Tables SQL** :
  - `"M_interfaces"` (`id integer PRIMARY KEY CHECK (id >= 1)`, `code text UNIQUE`, `label text`, `role text`, `description text`, `"basePath" text`, `actif boolean NOT NULL DEFAULT false`, `parametres jsonb NOT NULL DEFAULT '{}'::jsonb`, `"createdAt"`, `"updatedAt"`).
  - **Index unique partiel** : `CREATE UNIQUE INDEX "M_interfaces_un_seul_actif_uniq" ON "M_interfaces" ((true)) WHERE actif;` — garantit au niveau moteur PostgreSQL qu'au plus **une seule ligne** peut être à `actif = true` à la fois.
  - `"REG_parameters"` (`user_id = ''`, `key = 'chub.interfaceActive'`), `"REG_settings_journal"` (audit), `"M_journal"` (journal moteur).
- **Procédure & Fonction SQL** :
  - `"M_PROC_activer_interface"(p_id integer)` : transactionnellement passe toutes les lignes à `actif = false` puis, si `p_id IS NOT NULL`, active la ligne `id = p_id` (lève une erreur si `p_id` n'existe pas).
  - `"M_FUNC_interface_active"()` : retourne l'`id` de la ligne active ou `NULL`.
- **Coût de lecture** : `readChubInterfaces()` exécute un `SELECT` direct (< 1 ms) sur `M_interfaces` dans la partition système `withinSystem` (jamais de `fullMode`, règle `SEC-01`, zéro invalidation de cache métier).
- **Sécurité & bus** : `GET /api/chub/interface` figure dans `PUBLIC_PATHS` (appelable avant authentification). Attention : **appelée via `POST /api/chub/demande`**, elle traverse les gardes HTTP `POST` (CSRF `Origin`/`Sec-Fetch-Site` + `Content-Type: application/json`), mais reste accessible sans session en mode `SOCLE_AUTH=required`. Les deux mutations (`CONFIGURER`, `REINITIALISER`) exigent un compte doté du droit RBAC famille `parametres` au niveau `regler`.
- **Synchronisation atomique** : `setParameter` et `resetParameter` exécutent `requetesSyncChubInterface` dans la **même transaction PostgreSQL** que l'écriture dans `REG_parameters`, puis émettent un événement SSE global `{ userId: null, module: 'administration' }`.

## 3.3 Fiches détaillées des 3 appels du Domaine 0

### 3.3.1 `CHUB.INTERFACE.RESOUDRE`
- **Cible Back-Office** : `GET /api/chub/interface` · Handler : `administration.chubInterface()` · **Exposition** : `chub` (coquille neutre `/forecast`, `/api/reglages/bootstrap`, `App`).
- **Classe 3 (Contexte technique entrant)** : aucune (`idempotence: false`, `revision: false`, public sans session).
- **Entrées (Classe 2) & Variations** :
  - *Variation 1 (unique)* : `{}` (aucun paramètre accepté).
- **Sortie (`donnees`) & Projection CHUB** :
  - Structure : `{ activeId: number, active: string, defaultId: 2, default: 'mon-projet-de-vie', origin: 'défaut du code' | 'administration' | 'base', verrouillerInterfacesInactives: boolean, exposerVuesMiddleware: boolean, interfaces: Array<{ id, code, label, role, description, basePath, actif, parametres }> }`.
  - **Répartition Flux CHUB** :
    - `pilotage['4a']` : `activeId`, `defaultId`, `interfaces[i].id`.
    - `vueUtilisateur` : `active`, `default`, `origin`, `verrouillerInterfacesInactives`, `exposerVuesMiddleware`, `interfaces[i].{code, label, role, description, basePath, actif, parametres}` *(grâce à l'uniformisation `U2` en place via `projection.conserverClasse1: ["interfaces[].code"]`, le champ affichable `interfaces[i].code` est conservé en Classe 1)*.
- **Erreurs exactes** : `415 UNSUPPORTED_MEDIA_TYPE` / `403 FORBIDDEN` (si appelé via `POST /api/chub/demande` sans JSON ou cross-site), `503 DATA_ENGINE_UNAVAILABLE` / `BASE_NON_INSTALLEE` si PostgreSQL ou `M_interfaces` absent.
- **Exemple concret** :
```json
// Requête POST /api/chub/demande
{ "demande": "CHUB.INTERFACE.RESOUDRE", "entree": {} }

// Réponse 200 OK (extrait `donnees`)
{
  "activeId": 2,
  "active": "mon-projet-de-vie",
  "defaultId": 2,
  "default": "mon-projet-de-vie",
  "origin": "administration",
  "verrouillerInterfacesInactives": false,
  "exposerVuesMiddleware": true,
  "interfaces": [
    { "id": 2, "code": "mon-projet-de-vie", "label": "Mon projet de vie", "role": "standard", "basePath": "/mon-projet-de-vie", "actif": true, "parametres": {} },
    { "id": 3, "code": "famille", "label": "Budget Famille", "role": "specifique", "basePath": "/famille", "actif": false, "parametres": {} }
  ]
}
```

### 3.3.2 `CHUB.INTERFACE.CONFIGURER`
- **Cible Back-Office** : `PUT /api/admin/parameters/:key` avec `parametresFixes: { key: 'chub.interfaceActive' }` · Handler : `administration.setParameter()` · **Exposition** : `chub` (Administration › Réglages › Paramètres).
- **Classe 3 requise** : `expectedRevision` entier **`>= 0`** (`parameterRevisionOf` — vaut `0` tant que le paramètre n'a jamais été surchargé dans `REG_parameters`).
- **Entrées (Classe 2) & Variations** :
  - *Variation 1 (activer Mon projet de vie — standard)* : `{ value: 2 }`
  - *Variation 2 (activer une interface spécifique `3..7`, ex. Budget Famille)* : `{ value: 3 }`
  - *Règle stricte* : `value` doit être un entier présent dans les `choices` déclarés de `chub.interfaceActive` (`2..7`). Une chaîne (`"2"` ou `"mon-projet-de-vie"`), `0`, `1`, `null` ou un entier hors registre renvoie `400 VALIDATION`.
- **Effets de bord SQL / SSE** :
  1. Écrit ou met à jour `"REG_parameters"` (`key = 'chub.interfaceActive'`, incrémente `revision`).
  2. Exécute `CALL "M_PROC_activer_interface"($1)` dans la même transaction.
  3. Journalise dans `"REG_settings_journal"` et `"M_journal"`.
  4. Diffuse un événement SSE global (`userId: null`, `module: 'administration'`).
- **Sortie (`donnees`)** : `{ parameter: { key: 'chub.interfaceActive', value, defaultValue: 2, origin, revision, history[], updatedAt, ... }, written: boolean }`.
- **Erreurs exactes** :
  - `400 VALIDATION` (`field: 'value'` si non entier ou hors choix ; `field: 'expectedRevision'` si absent ou `< 0`).
  - `401 AUTH_REQUIRED` / `403 FORBIDDEN` (`details: { famille: 'parametres', niveau: 'regler' }`).
  - `409 STALE_VERSION` (`{ id: 'chub.interfaceActive', expectedRevision, currentRevision }`).
- **Exemple concret** :
```json
// Requête POST /api/chub/demande
{
  "demande": "CHUB.INTERFACE.CONFIGURER",
  "entree": { "value": 2 },
  "contexte": { "expectedRevision": 0 }
}
```

### 3.3.3 `CHUB.INTERFACE.REINITIALISER`
- **Cible Back-Office** : `POST /api/admin/parameters/:key/reset` avec `parametresFixes: { key: 'chub.interfaceActive' }` · Handler : `administration.resetParameter()` · **Exposition** : `chub`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 0`**.
- **Entrées (Classe 2) & Variations** :
  - *Variation 1 (unique)* : `{}` (aucun champ métier).
- **Sortie (`donnees`)** : HTTP **`200 OK`** (jamais `201`) · `{ parameter: { key: 'chub.interfaceActive', value: 2, origin, revision, ... }, written: true | false }`.
- **Uniformisation `U6` (`[En place]`)** : même si `M_interfaces.actif = true` a été forcé directement en SQL (`origin === 'base'`) sans surcharge préalable dans `REG_parameters`, `resetParameter` appelle atomiquement `M_PROC_activer_interface(NULL)` afin de garantir le retour immédiat à l'interface standard (`id = 2`, `mon-projet-de-vie`).
- **Erreurs exactes** : `400 VALIDATION`, `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `409 STALE_VERSION`.
- **Exemple concret** :
```json
// Requête POST /api/chub/demande
{
  "demande": "CHUB.INTERFACE.REINITIALISER",
  "entree": {},
  "contexte": { "expectedRevision": 1 }
}
```

## 3.4 Diagnostics terrain (Domaine 0)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| `/forecast` ouvre une autre interface (`id = 3..7`) au lieu de `mon-projet-de-vie` (`id = 2`) | Une ligne `id ∈ {3..7}` de `M_interfaces` porte `actif = true` (`origin = 'base'` ou `'administration'`). | Vérifier `SELECT id, code, actif FROM "M_interfaces" ORDER BY id;`. Exécuter `CALL "M_PROC_activer_interface"(2);` ou appeler `CHUB.INTERFACE.REINITIALISER` (`U6` lève `REG_parameters` et `M_interfaces` ensemble). |
| `CHUB.INTERFACE.CONFIGURER` retourne `400 VALIDATION` avec `{ value: "mon-projet-de-vie" }` ou `{ value: 1 }` | Le paramètre `chub.interfaceActive` attend un **entier présent dans `M_interfaces` (`2..7`)**, pas le code chaîne ni l'ancien `id = 1` supprimé. | Passer `{ value: 2 }` (entier JSON). |
| L'accès direct à `/famille` ou `/financement` redirige vers `/mon-projet-de-vie` | `chub.verrouillerInterfacesInactives` est à `true` et `activeId = 2`. | Comportement nominal du verrou de débranchement (`chubInterfaceGuard`). Désactiver le paramètre dans Réglages › Paramètres si l'accès simultané est voulu. |
| `POST /api/chub/demande` sur `CHUB.INTERFACE.RESOUDRE` renvoie `415` ou `403` depuis un script `curl` | `POST /api/chub/demande` exige `Content-Type: application/json` et un `Host` autorisé (loopback ou `SOCLE_ALLOWED_HOSTS`). | Utiliser `GET /api/chub/interface` pour un contrôle rapide en lecture, ou ajouter `-H 'Content-Type: application/json'` sur le `POST`. |

---

# Chapitre 4 — Domaine 1 : Initialisation, Préparation & Composition `BPM` (4 appels)

> **Périmètre** : `domaine: "composition"` · `acteur: "bpm"` · **4 demandes uniques** (`1 MPV + Astra`, `3 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/composition.mjs`, `api/src/modules/mon-projet-de-vie/principal.mjs`, `api/src/modules/mon-projet-de-vie/index.mjs`, `api/src/modules/users/index.mjs` (`initialUserBundle`), `api/src/modules/mon-projet-de-vie/routes.mjs`.

## 4.1 Tenants et aboutissants fonctionnels

Un profil utilisateur n'est utilisable dans `BPM` que lorsqu'une **chaîne de 7 objets liés** est intègre dans sa partition utilisateur (`user_id`) :

1. `SY_users` : le profil utilisateur (`userType` : individuel, couple, foyer… conditionne les postes standard et suggestions).
2. `MP_core_projects` (racine vie) : le projet noyau père de tous les projets de la vie (`withoutEnvelope: true` à la création).
3. `MB_budgets` (`role = 'life'`) : le budget principal « Projet de vie » ancré sur cette racine noyau.
4. `PT_patrimoines` : le patrimoine unique du profil, dont le **`openingStock`** (stock de départ en euros signés, `0` ou négatif autorisé) est **obligatoire à la création utilisateur** et devient **figé** dès qu'il est posé (`M_EXT_G_PointDepartFige`).
5. `CL_bpm_compositions` : le lien d'assemblage N3 reliant `lifeBudgetId`, `patrimoineId` et `coreProjectId`.
6. `M_cycle_links` : le paramétrage de cycle mensuel (`anchorDay` `1..28` ou `null`, `startDate`) rattaché à la composition.
7. `M_cycles` : les périodes comptables matérialisées (`idCycle` `MMMAA_NNNNN`) dès que le cycle est configuré.

Lors d'une création normale via `users.createUser`, `initialUserBundle` crée cette chaîne de 7 objets **atomiquement en une seule transaction**. Le Domaine 1 couvre deux usages complémentaires :
- **Diagnostic & réparation de composition** (`PREPARATION.LIRE` + `PREPARER`) : permet d'auditer un profil importé ou partiellement initialisé et de compléter uniquement les briques manquantes sans jamais écraser les données existantes.
- **Configuration guidée / Assistant de démarrage** (`DEMARRAGE.PROFIL.LIRE` + `DEMARRAGE.EXECUTER`) : permet soit de configurer l'ensemble du projet de vie (`mode: 'principal'`), soit de créer d'un bloc une branche projet avec ses tâches et premières écritures (`mode: 'branch'`), en **une seule transaction atomique**.

## 4.2 Contexte technique (SQL, OM, lectures & pièges)

- **Tables SQL** : `"SY_users"`, `"MP_core_projects"`, `"MB_budgets"`, `"PT_patrimoines"`, `"CL_bpm_compositions"`, `"M_cycle_links"`, `"M_cycles"`, `"MB_cost_centers"`, `"MQ_operations"`, `"MB_recurrences"`, `"M_budget_caps"`, `"PT_life_goals"`, `"MP_tasks"`.
- **Lectures SQL pré-chargées** :
  - `GET /api/mon-projet-de-vie/setup` déclenche `periodes` (`PROC_CL_periodes`) et `monthly` (`PROC_MB_lot`).
  - `GET /api/mon-projet-de-vie/preparation` lit directement l'état OM de la partition (0 procédure lourde).
- **Mécanisme de références temporaires `new:<tempRef>`** dans `CHUB.DEMARRAGE.EXECUTER` : les postes personnalisés créés dans `customCenters[]` reçoivent une clé temporaire (`new:${c.tempRef}` ou `new:${index}` si `tempRef` est omis) résolue dynamiquement dans la même transaction pour `entries[].costCenterRef` et pour les clés de `caps{}`.
- **Ordre exact d'exécution dans `setupProject` (`mode: 'principal'`)** :
  1. Validation des `expectedRevisions` (si fournis).
  2. Mise à jour du projet noyau vie, du patrimoine (respect strict de `FROZEN_FIELD`), et du cycle (respect de `assertCycleChange`).
  3. Création des `customCenters[]` + table de résolution `new:*`.
  4. Traitement séquentiel de `entries[]` : présence de `e.recurrenceId` → mise à jour `patchRecurrence` ; sinon création d'opération ou récurrence.
  5. Appel automatique à `initRecurringCaps` (initialisation des plafonds sur les postes portant des charges récurrentes).
  6. Application des `caps{}` explicites avec `merge: true` (qui **surpassent** les plafonds auto-initialisés à l'étape 5).
  7. Application de `vision` (`applyVision` sur `MB_budgets` + `PT_patrimoines`).
  8. Création ou mise à jour (`g.goalId`) des `goals[]` dans `PT_life_goals`.

## 4.3 Fiches détaillées des 4 appels du Domaine 1

### 4.3.1 `CHUB.COMPOSITION.PREPARATION.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/preparation` · Handler : `bpm.preparation(ctx)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune (`idempotence: false`, `revision: false`).
- **Entrées (Classe 2)** : `{}` (profil actif).
- **Sortie (`donnees`) & Projection CHUB** :
  - `{ status: 'ready' | 'to-prepare' | 'inconsistent', missing: Array<{ code, label }>, duplicates: Array<{ kind, ids[] }>, linked: boolean, ids: { coreProjectId, lifeBudgetId, patrimoineId, compositionId, cycleLinkId } }`.
  - **Attention code exact** : la valeur d'état incomplet est **`'to-prepare'`** (pas `'missing'`). De plus, `cycleLink` n'est inspecté que lorsque `comps.length === 1` ; si la composition elle-même manque, `cycleLink` n'est pas listé séparément dans `missing`.
  - **Projection Flux CHUB** : `missing[i].code` bascule dans `pilotage['4f']` (clé `code`).
- **Erreurs exactes** : `401 CONTEXT_REQUIRED` / `AUTH_REQUIRED`.
- **Exemple concret** :
```json
// Requête POST /api/chub/demande
{ "demande": "CHUB.COMPOSITION.PREPARATION.LIRE", "entree": {} }

// Réponse 200 OK (extrait `donnees`)
{
  "status": "ready",
  "missing": [],
  "duplicates": [],
  "linked": true,
  "ids": {
    "coreProjectId": "prj_01J...",
    "lifeBudgetId": "bdg_01J...",
    "patrimoineId": "pat_01J...",
    "compositionId": "cmp_01J...",
    "cycleLinkId": "clk_01J..."
  }
}
```

### 4.3.2 `CHUB.COMPOSITION.PREPARER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/prepare` · Handler : `bpm.prepareComposition(ctx, body)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Minimale)* : `{}`
  - *Var. 2 (Avec patrimoine initial)* : `{ openingStock: number, openingDate?: 'AAAA-MM-JJ', objective?: number }`
  - *Var. 3 (Avec cycle initial)* : `{ anchorDay: 1..28, cycleStartDate?: 'AAAA-MM-JJ' }`
  - *Var. 4 (Complète)* : `{ openingStock?, openingDate?, objective?, anchorDay?, cycleStartDate? }`
- **Comportements subtils vérifiés** :
  - Refuse toute exécution si `status === 'inconsistent'` (`422 FORBIDDEN_BY_RULE`).
  - Si la composition est déjà `'ready'`, **ne positionne pas `tx.unchanged = true`** : un reçu idempotent est écrit dans `SY_creation_requests` (`201 Created` au 1er appel, `200 OK` + `replayed: true` au rejeu).
  - Si `coreProject` manquait et est recréé ici, `prepareComposition` n'active pas `withoutEnvelope: true`, ce qui déclenche `provisionProjectEnvelope` (une enveloppe technique vide est provisionnée sur la racine recréée).
- **Sortie (`donnees`)** : `{ replayed: boolean, created: string[], preparation: { status, missing[], duplicates[], linked, ids } (forme de CHUB.COMPOSITION.PREPARATION.LIRE) }`.
- **Erreurs exactes** : `400 VALIDATION` (`requestKey`, `anchorDay`, dates), `409 IDEMPOTENCY_CONFLICT`, `422 FORBIDDEN_BY_RULE` (`inconsistent`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.COMPOSITION.PREPARER",
  "entree": { "openingStock": 12500, "openingDate": "2026-01-01", "anchorDay": 1 },
  "contexte": { "requestKey": "prep-user-2026-01-01-a1" }
}
```

### 4.3.3 `CHUB.DEMARRAGE.PROFIL.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/setup` · Handler : `bpm.setupProfile(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** :
  - `{ user: { id, label, userType }, cycleState: { closedPeriods: number, frozen: boolean }, principal: { budgetId, coreProjectId, project, patrimoine, cycle, vision, revision }, budgetType, suggestions: Array<{ direction, costCenterRef, label, cadence, amount: null }>, goals[] (forme de CHUB.OBJECTIFS.LISTER), goalTypes: Array<{ key, label, consumes: boolean }>, centers: CostCenter[], note }`.
  - **Contrat `null ≠ 0`** : chaque élément de `suggestions[]` porte explicitement `amount: null` pour obliger une saisie consciente.
  - **`goalTypes`** : les 6 types d'objectifs (`etudes`, `achat`, `autre` avec `consumes: true` ; `retraite`, `securite`, `transmission` avec `consumes: false`).
- **Erreurs exactes** : `401 CONTEXT_REQUIRED`, `422 FORBIDDEN_BY_RULE` (composition non prête).
- **Exemple concret** :
```json
{ "demande": "CHUB.DEMARRAGE.PROFIL.LIRE", "entree": {} }
```

### 4.3.4 `CHUB.DEMARRAGE.EXECUTER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/setup` · Handler : `bpm.setupProject(ctx, body)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3 requise** : `requestKey` (`8..200` chars) + optionnel `expectedRevisions: Record<entityId, number>` (vérification optimiste multi-entités avant écriture).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (`mode: 'principal'`)* : `{ mode: 'principal', project?: { name?, description? }, patrimoine?: { openingStock?, openingDate?, objective? }, cycle?: { anchorDay: 1..28 | null, startDate?: 'AAAA-MM-JJ' | null }, customCenters?: Array<{ tempRef?, label, direction: 'charge' | 'income' }>, entries?: Array<{ recurrenceId?, expectedRevision?, label, amount, direction, cadence, costCenterRef, firstDate?, endDate?, taskIndex?, ... }>, caps?: Record<string, number | null>, vision?: { horizonYears?, annualReturnPct?, inflationPct?, inflationSource?, contribution?, contributionCadence?, savingsTarget?, surplus? }, goals?: Array<{ goalId?, label, type, date, targetToday }> }`.
  - *Var. 2 (`mode: 'branch'`)* : `{ mode: 'branch', project: { name: string, description? }, tasks: Array<{ title: string, description?, plannedHours? }>, customCenters?, entries?, caps? }`.
    - **Contraintes strictes `mode: 'branch'`** : `project.name` obligatoire, `tasks` tableau non vide obligatoire, et **`tasks[i].projectId !== undefined` est strictement interdit (`400 VALIDATION`)** car le projet parent est créé dans la transaction.
  - *Détail `entries[]`* :
    - Avec `recurrenceId` : met à jour la récurrence existante via `patchRecurrence` (11 champs modifiables, `e.expectedRevision` optionnel ; **attention** : en cas d'erreur de champ sur une mise à jour de récurrence, `error.details.field` n'est pas préfixé par `entries[i].`).
    - Sans `recurrenceId` : crée une ponctuelle (`cadence: 'once'`) ou une récurrence (`'weekly' | 'monthly' | 'yearly'`), avec `error.details.field` préfixé `entries[i].<champ>`.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ mode, bpmCompositionId, budgetId?, coreProjectId?, taskIds?, created: string[], updated: string[], replayed: boolean }`.
- **Erreurs exactes & cas limites** :
  - `400 VALIDATION` (`mode` absent/inconnu, `tasks` vide ou contenant `projectId` en `branch`, champ d'entrée invalide).
  - `409 STALE_VERSION` (une révision dans `expectedRevisions` ne correspond plus), `409 FROZEN_FIELD` (`openingStock` ou `openingDate` déjà figé modifié), `409 IDEMPOTENCY_CONFLICT`.
  - `422 FORBIDDEN_BY_RULE` (cycle déjà figé par une clôture, référence poste inconnue).
  - **Piège code à connaître** : passer un ID au préfixe inconnu dans `expectedRevisions` provoque `500 INTERNAL` (résolution de nature par préfixe d'ID) ; un `kind` non déclaré dans les lectures du module provoque `500 LAYER_VIOLATION`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.DEMARRAGE.EXECUTER",
  "entree": {
    "mode": "principal",
    "cycle": { "anchorDay": 1, "startDate": "2026-12-01" },
    "customCenters": [{ "tempRef": "sport", "label": "Sport", "direction": "charge" }],
    "entries": [
      { "direction": "income", "label": "Salaire", "amount": 3200, "costCenterRef": "std:salaire", "cadence": "monthly", "firstDate": "2026-12-01" },
      { "direction": "charge", "label": "Salle de sport", "amount": 45, "costCenterRef": "new:sport", "cadence": "monthly", "firstDate": "2026-12-05" }
    ],
    "caps": { "new:sport": 60 }
  },
  "contexte": { "requestKey": "setup-principal-2026-12-01" }
}
```

## 4.4 Diagnostics terrain (Domaine 1)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| Tous les écrans BPM renvoient `422 FORBIDDEN_BY_RULE` « Composition non prête » | Un profil existe dans `SY_users` sans sa chaîne complète (`CL_bpm_compositions` / `M_cycle_links` / `PT_patrimoines` / `MB_budgets`). | Appeler `CHUB.COMPOSITION.PREPARATION.LIRE`. Si `status === 'to-prepare'`, exécuter `CHUB.COMPOSITION.PREPARER`. Si `status === 'inconsistent'` (`duplicates[]` non vide), nettoyer les doublons en SQL avant de relancer. |
| `CHUB.DEMARRAGE.EXECUTER` renvoie `409 FROZEN_FIELD` | Le payload `patrimoine` tente de modifier `openingStock` ou `openingDate` alors qu'ils ont déjà été saisis (y compris à `0`). | Omettre `openingStock`/`openingDate` (ou renvoyer exactement la valeur stockée), ou passer par l'administration Réglages › Calculs › Champs figés (`PT_corrections`). |
| `CHUB.DEMARRAGE.EXECUTER` retourne `500 INTERNAL` avec `expectedRevisions` | Une clé du dictionnaire `expectedRevisions` ne porte pas un préfixe d'entité reconnu (`bdg_`, `pat_`, `clk_`, `cmp_`, `prj_`, `rec_`, `gol_`). | Vérifier les identifiants issus de `CHUB.DEMARRAGE.PROFIL.LIRE`. |
| Un plafond auto-initialisé dans `setupProject` diffère du montant attendu | `initRecurringCaps` s'exécute **avant** `caps{}` explicites, sur les postes portant des charges récurrentes (plafond = `bpm.entreesType`). | Passer explicitement le montant voulu dans `caps{}` (il écrase l'auto-plafond grâce à `merge: true`). |

---

# Chapitre 5 — Domaine 2 : Cycle, Horloge & Périodes `BPM` (5 appels)

> **Périmètre** : `domaine: "cycle"` · `acteur: "bpm"` · **5 demandes uniques** (`2 MPV + Astra`, `3 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/cycle/index.mjs`, `api/src/modules/cycle/periods.mjs`, `api/src/modules/mon-projet-de-vie/index.mjs`, `base-de-donnees/objets/07-cycles.sql` (`FUNC_CL_periodes`, `PROC_CL_periodes`).

## 5.1 Tenants et aboutissants fonctionnels

Le **Cycle** découpe le temps financier en périodes mensuelles contiguës servant d'unité comptable à tout `BPM` (budget courant, plafonds, clôtures, bilans, métriques, flux projets sur cycle) :

1. **Ancrage mensuel strict (`anchorDay ∈ 1..28` ou `null`)** :
   - Pourquoi **28 maximum** (et jamais 29, 30 ou 31) ? Pour garantir structurellement que **chaque cycle commence exactement le même jour du mois toute l'année, y compris en février**, sans dérive de borne.
   - Arithmétique des bornes : pour une période de clé `AAAA-MM` et un `anchorDay = d`, `start = make_date(AAAA, MM, d)` et `end = start(mois suivant) - 1 jour` (`endExclusive = start(mois suivant)`). La durée d'un cycle est donc exactement le nombre de jours calendaires du mois de `start` (**28, 29, 30 ou 31 jours**). *(Le rabattement min(d, nombre de jours du mois) s'applique uniquement aux échéances récurrentes `m_niemeDate`, jamais aux cycles.)*
2. **Identifiant comptable `idCycle` (`MMMAA_NNNNN`)** :
   - Format : 3 lettres mois français en majuscules sans accent (`JAN`, `FEV`, `MAR`, `AVR`, `MAI`, `JUN`, `JUL`, `AOU`, `SEP`, `OCT`, `NOV`, `DEC`) + 2 derniers chiffres de l'année de `start` + `_` + rang 1-based depuis le premier cycle du profil formaté sur 5 chiffres minimum (`00001`, `00002`, …). Exemple : `DEC26_00002`.
   - **Renumerotation vs Gel définitif** : tant qu'aucune clôture n'existe (`M_closures` vide pour la liaison), `CHUB.CYCLE.CONFIGURER` peut changer `anchorDay` ou `startDate` et renuméroter `M_cycles`. **Dès la première clôture enregistrée**, le cycle et tous ses `idCycle` sont **figés définitivement** (`assertCycleChange` → `422 FORBIDDEN_BY_RULE`).
3. **Machine à 3 phases (`phase`) & Verrou du cycle suivant (`bpm.verrouCycleSuivant`)** :
   - `to_configure` : `anchorDay === null` (aucun cycle actif ; seules les vues tolérantes et les projets sur patrimoine fonctionnent).
   - `running` : `firstOpen.key === current.key` — aucun cycle antérieur ne reste à clôturer.
   - `to_close` : au moins un cycle passé est terminé (`firstOpen.status === 'ended'`, `firstOpen.key < current.key`).
   - **Effet exact du verrou** (`bpm.verrouCycleSuivant`, défaut `true`) en phase `to_close` :
     - Toute nouvelle saisie/modification datée **`>= current.start`** est bloquée avec **`409 CYCLE_AWAITING_CLOSURE`** *(exception : les lignes créées automatiquement par report `carried: true` lors de la clôture)*.
     - Toute nouvelle écriture **prévue (`planned`)** dans la fenêtre du cycle terminé `[firstOpen.start, current.start[` est bloquée avec **`409 CYCLE_IN_CLOSING`** ; en revanche, **pointer ou saisir une opération déjà réglée (`realized`)** dans ce cycle terminé reste autorisé afin de terminer les pointages avant clôture !
   - **Point de vigilance majeur** : en phase `to_close`, la période implicite lue par la majorité des écrans BPM quand `period` est omis devient **`firstOpen`** (le cycle terminé à clôturer) et non `current` !

```mermaid
stateDiagram-v2
  [*] --> to_configure: anchorDay = null
  to_configure --> running: CHUB.CYCLE.CONFIGURER (anchorDay 1..28)
  running --> to_configure: CHUB.CYCLE.CONFIGURER (anchorDay = null, 0 clôture)
  running --> to_close: Passage calendaire au-delà de period.end
  to_close --> running: CHUB.CLOTURE.FINALISER (toutes périodes terminées closes)
  to_close --> to_close: CHUB.CLOTURE.FINALISER (autre période terminée restante)
```

## 5.2 Contexte technique (SQL, index déféré & cache O(1))

- **Tables SQL** :
  - `"M_cycle_links"` : une ligne par composition (`anchorDay`, `startDate`, `revision`, `user_id`).
  - `"M_cycles"` : périodes matérialisées (`idCycle`, `periodKey`, `index`, `start`, `end`, `openedAt`). L'index d'unicité sur `(cycleLinkId, periodKey)` et `idCycle` est déclaré **`DEFERRABLE INITIALLY DEFERRED`**, permettant la renumérotation complète en une transaction avant première clôture sans violation intermédiaire.
  - `"CL_res_periodes"` : table résultat du cache SQL alimentée par `PROC_CL_periodes` / `FUNC_CL_periodes`.
- **Invalidation `M_versions` O(1)** : le lot `periodes` surveille les compteurs `M_versions` sur `['M_cycle_links', 'M_cycles', 'M_closures']` — zéro recalcul tant qu'aucune de ces 3 tables ne bouge.

## 5.3 Fiches détaillées des 5 appels du Domaine 2

### 5.3.1 `CHUB.CYCLE.HORLOGE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/cycle/clock` · Handler : `bpm.cycleClock(ctx)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune. **Ne requiert pas `requireComposition`** (retourne `phase: 'to_configure'` si profil non configuré).
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** :
  - `{ phase: 'to_configure' | 'running' | 'to_close', period: Période | null, current: Période | null, daysLeft: number | null, lock: { enabled: boolean, active: boolean, from: 'AAAA-MM-JJ' | null, periodKey: 'AAAA-MM' | null } }`. Une période porte `{ key, idCycle, label, start, end, status, opened }`.
  - **Détails importants vérifiés** :
    - `period` = `firstOpen` si `phase === 'to_close'`, sinon `current`.
    - `daysLeft` est **inclusif** (le dernier jour du cycle vaut `1`, pas `0`).
    - `lock.periodKey` est renseigné (égal à `firstOpen.key`) **même lorsque `lock.enabled === false`** (seul `lock.active` passe à `false`).
- **Erreurs exactes** : `401 CONTEXT_REQUIRED` / `AUTH_REQUIRED`.
- **Exemple concret** :
```json
// Requête
{ "demande": "CHUB.CYCLE.HORLOGE.LIRE", "entree": {} }

// Réponse 200 OK (extrait `donnees`)
{
  "phase": "to_close",
  "configured": true,
  "anchorDay": 1,
  "period": { "key": "2026-11", "idCycle": "NOV26_00001", "start": "2026-11-01", "end": "2026-11-30", "status": "ended" },
  "current": { "key": "2026-12", "idCycle": "DEC26_00002", "start": "2026-12-01", "end": "2026-12-31", "status": "open" },
  "daysLeft": 11,
  "lock": { "enabled": true, "active": true, "from": "2026-12-01", "periodKey": "2026-11" }
}
```

### 5.3.2 `CHUB.CYCLE.OUVRIR`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/cycle/open` · Handler : `bpm.openCycles(ctx, body)` · **Exposition** : `mon-projet-de-vie` (appelé au chargement de l'app pour matérialiser le nouveau cycle au changement de mois).
- **Classe 3** : aucune (`idempotence: false`, `revision: false` — opération naturellement idempotente par construction).
- **Entrées (Classe 2)** : `{}`.
- **Comportement exact** : appelle `ouvrirPeriodes` pour créer dans `M_cycles` toutes les périodes manquantes entre `first` et `current`. Si `opened === 0`, pose `tx.unchanged = true` (**0 écriture SQL, 0 diffusion SSE**). Retourne **toujours HTTP `200 OK`**.
- **Sortie (`donnees`)** : `{ opened: number, clock } (forme de CHUB.CYCLE.HORLOGE.LIRE)`.
- **Erreurs exactes** : `401 CONTEXT_REQUIRED`, `422 FORBIDDEN_BY_RULE` (composition non prête).
- **Exemple concret** :
```json
{ "demande": "CHUB.CYCLE.OUVRIR", "entree": {} }
```

### 5.3.3 `CHUB.CYCLE.CONFIGURER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/cycle` · Handler : `bpm.configureCycle(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (révision de **`M_cycle_links`**, obtenue via `dashboard.cycle.revision` ou `setup.principal.cycle.revision`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Activer ou modifier l'ancrage)* : `{ anchorDay: 1..28, startDate?: 'AAAA-MM-JJ', frequency?: 'monthly' | 'quarterly' | 'weekly' | 'biweekly' }` *(une cadence autre que `'monthly'` exige d'être autorisée dans `cycle.cadencesAutorisees` — Évolution E ; gelée dès la 1re clôture)*
  - *Var. 2 (Désactiver le cycle)* : `{ anchorDay: null, startDate?: null }`
- **Effets de bord** : `M_EXT_L_muter('configureCycle')` met à jour `M_cycle_links`, renumérote `M_cycles` (si 0 clôture), et **retourne la vue complète `dashboard(ctx)`** (et non un simple objet cycle !).
- **Erreurs exactes** :
  - `400 VALIDATION` (`anchorDay` hors `1..28`, `startDate` invalide, `expectedRevision` manquant).
  - `409 STALE_VERSION` (révision `M_cycle_links` obsolète).
  - `422 FORBIDDEN_BY_RULE` (`assertCycleChange` : au moins une clôture existe déjà dans `M_closures`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.CYCLE.CONFIGURER",
  "entree": { "anchorDay": 5, "startDate": "2026-11-05" },
  "contexte": { "expectedRevision": 2 }
}
```

### 5.3.4 `CHUB.CYCLE.PERIODES.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/periods` · Handler : `bpm.periods(ctx, q)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Défaut)* : `{}` (`limit = 24` dernières périodes, triées de la plus récente à la plus ancienne).
  - *Var. 2 (Paginée)* : `{ before: number, limit?: 1..240 }`, où `before` est l'**indice absolu mensuel** `année * 12 + mois - 1` (exclusif — fourni dans `nextBefore` de la page précédente). `limit` est silencieusement borné dans `[1..240]`.
- **Quirk vérifié dans le code** : si `before` est une chaîne non numérique (ex. `"2026-12"` au lieu de l'indice entier `24323`), `Number(before)` donne `NaN` et la pagination renvoie silencieusement `{ periods: [], total, nextBefore: null }` sans erreur `400`.
- **Sortie (`donnees`)** : `{ periods: Période[], total: number, nextBefore: number | null }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.CYCLE.PERIODES.LISTER", "entree": { "before": 24323, "limit": 12 } }
```

### 5.3.5 `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/periods/by-date` · Handler : `bpm.periodOfDate(ctx, date)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Date du jour)* : `{}` (`date` défaut = `today()`).
  - *Var. 2 (Date civile précise)* : `{ date: 'AAAA-MM-JJ' }` (validation civile stricte : `'2026-02-29'` → `400 VALIDATION`).
- **Sortie (`donnees`)** : `{ date: 'AAAA-MM-JJ', configured: boolean, inCycle: boolean, period: Période | null }`.
- **Quirks vérifiés aux bornes** :
  - Date **antérieure** au premier cycle (`first`) : `inCycle: false`, `period.idCycle: null`, `period.status: 'ended'`.
  - Date **future** (au-delà du cycle courant) : `inCycle: false`, `period.status: 'future'`, mais `period.idCycle` est **calculé à la volée en JS** (prévision d'identifiant sans écriture dans `M_cycles`).
- **Exemple concret** :
```json
{ "demande": "CHUB.CYCLE.PERIODE_PAR_DATE.LIRE", "entree": { "date": "2027-03-15" } }
```

## 5.4 Diagnostics terrain (Domaine 2)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| Impossible de saisir une dépense dans le mois courant : erreur `409 CYCLE_AWAITING_CLOSURE` | Le mois précédent est terminé mais non clôturé (`phase = 'to_close'`), et `bpm.verrouCycleSuivant = true`. | Vérifier `CHUB.CYCLE.HORLOGE.LIRE` (`lock.periodKey`). Clôturer `lock.periodKey` via le Domaine 7, ou désactiver temporairement `bpm.verrouCycleSuivant` en Réglages. |
| `409 CYCLE_IN_CLOSING` en voulant ajouter une prévision sur le mois qui vient de finir | Le cycle terminé n'accepte plus de nouvelles lignes `planned` ; seules les écritures déjà réglées (`status: 'realized'`) y sont autorisées. | Passer `status: 'realized'` avec `realizedDate` dans la fenêtre du cycle terminé, ou attendre la clôture pour saisir sur le nouveau cycle. |
| `CHUB.CYCLE.CONFIGURER` renvoie `422 FORBIDDEN_BY_RULE` | Au moins une ligne existe dans `M_closures` pour ce profil : `anchorDay` et `startDate` sont irrévocablement figés. | Contrôler `SELECT * FROM "M_closures" WHERE user_id = '<usr_id>';`. |
| `CHUB.CYCLE.PERIODES.LISTER` renvoie `periods: []` alors que `total > 0` | `before` a été passé au format `'2026-12'` au lieu de l'indice entier absolu `nextBefore` (`y * 12 + m - 1`). | Passer exclusivement le nombre `nextBefore` renvoyé par la page précédente (ou omettre `before`). |


# Chapitre 6 — Domaine 3 : Pilotage, Tableau de bord, Chiffres & Météo `BPM` (8 appels · 39 métriques · 26 variables)

> **Périmètre** : `domaine: "pilotage"` · `acteur: "bpm"` · **8 demandes uniques** (`3 MPV + Astra`, `3 Astra seul`, `2 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/metrics.mjs`, `api/src/modules/mon-projet-de-vie/variables.mjs`, `api/src/modules/mon-projet-de-vie/index.mjs`, `api/src/modules/mon-projet-de-vie/reads.mjs`, `api/src/modules/mon-projet-de-vie/reads-shared.mjs`, `api/src/modules/mon-projet-de-vie/reads-outlook.mjs`, `api/src/modules/mon-projet-de-vie/life.mjs`, `api/src/modules/mon-projet-de-vie/life-helpers.mjs`, `api/src/modules/mon-projet-de-vie/meteo.mjs`, `api/src/modules/mon-projet-de-vie/lectures.mjs`, `api/src/modules/budget/index.mjs`, `api/src/modules/budget/project-analysis.mjs`, `api/src/modules/patrimoine/index.mjs`.

## 6.1 Tenants et aboutissants fonctionnels

Le Domaine 3 rassemble **toutes les vues de synthèse, de décision et de diagnostic financier** de `BPM`. Il repose sur trois piliers fonctionnels fondamentaux ([`docs/COMPTABILITE-PROJET-DE-VIE.md`](../COMPTABILITE-PROJET-DE-VIE.md)) :

1. **Zéro chiffre calculé en dur dans l'interface** : tous les indicateurs financiers passent par le moteur de formules administrables (**39 métriques `bpm.*`** construites sur **26 variables sources**). Une formule éditée dans Réglages › Calculs se propage immédiatement à tous les écrans via `CHUB`.
2. **Règle « Live-or-Frozen » + Traçabilité des évolutions de formule (Contrat C01)** :
   - Sur un cycle **ouvert** (`open` / `ended`), `figuresFor()` évalue en direct chaque métrique à partir des lots SQL pré-calculés.
   - Sur un cycle **clos**, `figuresFor()` lit **en priorité la valeur figée** dans `M_snapshots` (`recorded: true`), puis recalcule en silence avec la formule courante ; en cas d'écart de valeur ou de formule, un tableau **`comparison[]`** expose côte à côte `{ key, label, recorded, recomputed, recordedFormula, currentFormula, currentParameter }`.
3. **Propagation stricte de `null ≠ 0` (`status: 'unavailable'`)** : lorsqu'une variable source est inconnue (cycle non configuré, stock d'ouverture absent, objectif patrimonial non posé, division par zéro sur `pourcentage(a, 0)`), la métrique renvoie `{ value: null, status: 'unavailable', unavailableReason }`, jamais `0`.

### Catalogue complet des 26 variables sources

| # | Variable source | Module producteur | Unité | Définition exacte dans le code |
| ---: | --- | :---: | :---: | --- |
| 1 | `budget.revenusRealises` | `budget` | EUR | Somme des revenus réalisés du budget de vie datés (`realizedDate`) dans la période (`PROC_MB_sommes_periodes`). |
| 2 | `budget.chargesRealisees` | `budget` | EUR | Somme des charges réalisées du budget de vie datées (`realizedDate`) dans la période. |
| 3 | `budget.revenusPrevus` | `budget` | EUR | Montants prévus des revenus (opérations + occurrences) dont la date prévue est dans la période, réglés ou non. |
| 4 | `budget.chargesPrevues` | `budget` | EUR | Montants prévus des charges (opérations + occurrences) dont la date prévue est dans la période, réglés ou non. |
| 5 | `budget.resteARecevoir` | `budget` | EUR | Montants prévus des revenus non encore reçus dont la date prévue est dans la période. |
| 6 | `budget.resteAPayer` | `budget` | EUR | Montants prévus des dépenses non encore payées dont la date prévue est dans la période. |
| 7 | `budget.revenusAnticipes` | `budget` | EUR | Revenus prévus dans la période mais encaissés avant son début (déjà comptés dans le réalisé de la période d'encaissement). |
| 8 | `budget.chargesAnticipees` | `budget` | EUR | Charges prévues dans la période mais payées avant son début (déjà comptées dans le réalisé de la période de paiement). |
| 9 | `projets.chargesReglees` | `budget` (`project-analysis`) | EUR | Dépenses validées des tâches de projets imputées au cycle (`source = 'cycle'`) à leur `accountingDate` dans la période. |
| 10 | `projets.revenusRegles` | `budget` (`project-analysis`) | EUR | Revenus/remboursements validés des tâches imputés au cycle à leur `accountingDate` dans la période. |
| 11 | `projets.prelevementsPatrimoine` | `budget` (`project-analysis`) | EUR | Dépenses nettes validées (revenus déduits) des projets financés par le patrimoine pendant la période. |
| 12 | `projets.prelevementsAvant` | `budget` (`project-analysis`) | EUR | Dépenses nettes validées des projets financés par le patrimoine **avant** le début de la période (`<= asOf`). |
| 13 | `projets.prelevementsCumules` | `budget` (`project-analysis`) | EUR | Dépenses nettes validées des projets financés par le patrimoine jusqu'à `period.end` (ou `today()` sans cycle). |
| 14 | `patrimoine.stockOuverture` | `patrimoine` | EUR | `PT_patrimoines.openingStockCents / 100` (inconnu `null` tant que non saisi). |
| 15 | `patrimoine.resultatsCapitalises` | `patrimoine` | EUR | Somme cumulée (`running`) des `PT_capitalizations` (résultats des périodes closes) jusqu'à `asOf` (`0` si aucune clôture). |
| 16 | `patrimoine.objectif` | `patrimoine` | EUR | `PT_patrimoines.objectiveCents / 100` (information pure, contrat C10). |
| 17 | `budget.entreesMensuelles` | `bpm` (`variables.mjs`) | EUR | Moyenne mensuelle des entrées récurrentes actives du budget de vie (`PROC_MB_lot`). |
| 18 | `budget.chargesMensuelles` | `bpm` (`variables.mjs`) | EUR | Moyenne mensuelle des charges récurrentes actives du budget de vie. |
| 19 | `plafonds.total` | `bpm` (`variables.mjs`) | EUR | Somme des plafonds des postes plafonnés sur la période (figés à la clôture si cycle clos). |
| 20 | `plafonds.engage` | `bpm` (`variables.mjs`) | EUR | Payé + reste à payer de la période sur les postes plafonnés. |
| 21 | `projets.enveloppes` | `bpm` (`variables.mjs`) | EUR | Somme des enveloppes attribuées aux projets de la vie (`projects.overview().life.allocatedCents`). |
| 22 | `projets.partsAccordees` | `bpm` (`variables.mjs`) | EUR | Somme des parts d'enveloppe accordées aux tâches (`life.sharesCents`). |
| 23 | `projets.regleEnveloppes` | `bpm` (`variables.mjs`) | EUR | Somme des dépenses réglées sur les enveloppes des projets de la vie (`life.paidCents`). |
| 24 | `projets.resteAPayer` | `budget` (`project-analysis`) | EUR | Achats de projet saisis (projets avec enveloppe), financés par le cycle et pas encore payés, dont la date prévue est dans la période (`PROC_MB_sommes_periodes`). |
| 25 | `projets.resteARecevoir` | `budget` (`project-analysis`) | EUR | Entrées de projet saisies, imputées au cycle et pas encore reçues, dont la date prévue est dans la période. |
| 26 | `projets.enveloppesReserveesCycle` | `budget` (`project-analysis`) | EUR | Reliquat non encore payé ni déjà saisi dans la période des enveloppes actives financées par le cycle (`PROC_MB_sommes_periodes` ; vaut `0` tant que `financement.reserverEnveloppeSurPrevu = false`). |

### Catalogue complet des 39 métriques administrées `bpm.*` (`api/src/modules/mon-projet-de-vie/metrics.mjs`)

| # | Clé métrique | Groupe | Unité | Formule par défaut exacte |
| ---: | --- | --- | :---: | --- |
| 1 | `bpm.revenus` | Période | EUR | `budget.revenusRealises + projets.revenusRegles` |
| 2 | `bpm.charges` | Période | EUR | `budget.chargesRealisees + projets.chargesReglees` |
| 3 | `bpm.revenusProjets` | Période | EUR | `projets.revenusRegles` |
| 4 | `bpm.chargesProjets` | Période | EUR | `projets.chargesReglees` |
| 5 | `bpm.resultatPeriode` | Période | EUR | `bpm.revenus - bpm.charges` *(métrique `RESULT_METRIC` capitalisée à la clôture)* |
| 6 | `bpm.resteARecevoir` | Période | EUR | `budget.resteARecevoir` |
| 7 | `bpm.resteAPayer` | Période | EUR | `budget.resteAPayer` |
| 8 | `bpm.soldeAttendu` | Période | EUR | `bpm.resultatPeriode + bpm.resteARecevoir - bpm.resteAPayer + bpm.resteARecevoirProjets - bpm.resteAPayerProjets - bpm.enveloppesReservees` *(contrat C04)* |
| 9 | `bpm.recuAvance` | Période | EUR | `budget.revenusAnticipes` |
| 10 | `bpm.payeAvance` | Période | EUR | `budget.chargesAnticipees` |
| 11 | `bpm.soldeAvecAvances` | Période | EUR | `bpm.soldeAttendu + bpm.recuAvance - bpm.payeAvance` |
| 12 | `bpm.tauxEpargne` | Période | % (1 déc.) | `pourcentage(bpm.resultatPeriode, bpm.revenus)` |
| 13 | `bpm.revenusPrevus` | Budget initial | EUR | `budget.revenusPrevus` |
| 14 | `bpm.chargesPrevues` | Budget initial | EUR | `budget.chargesPrevues` |
| 15 | `bpm.resultatPrevu` | Budget initial | EUR | `bpm.revenusPrevus - bpm.chargesPrevues` |
| 16 | `bpm.ecartResultat` | Budget initial | EUR | `bpm.soldeAttendu - bpm.resultatPrevu` |
| 17 | `bpm.engageBudgetVie` | Budget initial | EUR | `siInconnu(bpm.chargesPrevues, 0) + siInconnu(bpm.chargesProjets, 0)` |
| 18 | `bpm.resteBudgetVie` | Budget initial | EUR | `bpm.revenusPrevus - siInconnu(bpm.charges, 0)` |
| 19 | `bpm.nonEngageBudgetVie` | Budget initial | EUR | `bpm.revenusPrevus - bpm.engageBudgetVie` |
| 20 | `bpm.chargesHorsParts` | Budget initial | EUR | `siInconnu(bpm.charges, 0) - siInconnu(bpm.chargesProjets, 0)` |
| 21 | `bpm.consommationCharges` | Budget initial | % (1 déc.) | `pourcentage(budget.chargesRealisees, bpm.chargesPrevues)` |
| 22 | `bpm.entreesType` | Budget récurrent | EUR | `budget.entreesMensuelles` |
| 23 | `bpm.chargesType` | Budget récurrent | EUR | `budget.chargesMensuelles` |
| 24 | `bpm.soldeType` | Budget récurrent | EUR | `bpm.entreesType - bpm.chargesType` |
| 25 | `bpm.plafondsTotal` | Plafonds | EUR | `plafonds.total` |
| 26 | `bpm.plafondsEngage` | Plafonds | EUR | `plafonds.engage` |
| 27 | `bpm.enveloppes` | Projets de la vie | EUR | `projets.enveloppes` |
| 28 | `bpm.partsAccordees` | Projets de la vie | EUR | `projets.partsAccordees` |
| 29 | `bpm.aRepartir` | Projets de la vie | EUR | `max(bpm.enveloppes - bpm.partsAccordees, 0)` |
| 30 | `bpm.regleEnveloppes` | Projets de la vie | EUR | `projets.regleEnveloppes` |
| 31 | `bpm.patrimoineConstitue` | Patrimoine | EUR | `patrimoine.stockOuverture + patrimoine.resultatsCapitalises - projets.prelevementsAvant` *(C09)* |
| 32 | `bpm.patrimoineDisponible` | Patrimoine | EUR | `patrimoine.stockOuverture + patrimoine.resultatsCapitalises - projets.prelevementsCumules` |
| 33 | `bpm.patrimoineFinPeriode` | Patrimoine | EUR | `bpm.patrimoineConstitue + bpm.resultatPeriode - bpm.prelevementsProjets` |
| 34 | `bpm.prelevementsProjets` | Patrimoine | EUR | `projets.prelevementsPatrimoine` |
| 35 | `bpm.progressionObjectif` | Patrimoine | % (1 déc.) | `pourcentage(bpm.patrimoineDisponible, patrimoine.objectif)` *(C10)* |
| 36 | `bpm.resteObjectif` | Patrimoine | EUR | `max(patrimoine.objectif - bpm.patrimoineDisponible, 0)` |
| 37 | `bpm.resteARecevoirProjets` | Période | EUR | `projets.resteARecevoir` |
| 38 | `bpm.resteAPayerProjets` | Période | EUR | `projets.resteAPayer` |
| 39 | `bpm.enveloppesReservees` | Période | EUR | `projets.enveloppesReserveesCycle` |

## 6.2 Contexte technique (lots SQL, `contextOf` partagé & `M_FUNC_tendance_glissante`)

- **Enveloppe `context` commune (`contextOf(b, scope)`, `reads.mjs:42-57`)** retournée par quasi toutes les lectures BPM :
  ```json
  {
    "user": { "id": "usr_...", "label": "Roosevelt", "userType": "individuel" },
    "scope": "principal",
    "scopeLabel": "Budget de vie",
    "budgets": [{ "id": "bdg_...", "name": "...", "role": "life", "coreProjectId": "prj_...", "fundingSource": null, "capsCents": {}, "revision": 4 }],
    "period": { "key": "2026-12", "index": 24323, "start": "2026-12-01", "end": "2026-12-31", "label": "Décembre 2026", "status": "open", "closureId": null, "idCycle": "DEC26_00002", "opened": true, "endExclusive": "2027-01-01" },
    "periods": { "firstKey": "2026-11", "currentKey": "2026-12" },
    "cycleAnchorDay": 1,
    "calculationDate": "2026-12-21",
    "revision": 12,
    "unit": "centimes (EUR)"
  }
  ```
- **Pré-chargement SQL massif en 1 aller-retour** (`api/src/modules/mon-projet-de-vie/lectures.mjs`) :
  - `TABLEAU_BORD.LIRE` : **14 lots SQL** (`periodes`, `vieSynthese`, `vieFinancement`, `postes`, `postesTotaux`, `projects`, `fnEnveloppes`, `fnVentilations`, `operations`, `postings`, `monthly`, `echeances`, `sommesPeriodes`, `running`).
  - `GESTION_VIE.LIRE` : **24 lots SQL** (dont les 5 lots dédiés `vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`, `cycles`, `perspectives`, `progressionExcedent`).
  - `METEO.LIRE` : **29 lots SQL** (le plus large écran de tout BPM, incluant `bilans*` et `M_FUNC_tendance_glissante` pour la comparaison 3 cycles clos vs 3 précédents).
- **Attention `M_versions`** : chaque lot n'est recalculé que si une des tables qu'il observe a vu son compteur `M_versions` incrémenté pour `(user_id)` ou `('*')`.

## 6.3 Fiches détaillées des 8 appels du Domaine 3

### 6.3.1 `CHUB.PILOTAGE.TABLEAU_BORD.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/dashboard` · Handler : `bpm.dashboard(ctx, { periodKey })` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Période implicite)* : `{}` (`firstOpen` en phase `to_close`, sinon `current`).
  - *Var. 2 (Période ciblée)* : `{ period: 'AAAA-MM' }`.
- **Sortie (`donnees`)** :
  - `{ user, composition, cycle, period, closure, sections (paramètre bpm.tableauDeBord : 3 sections / 17 métriques par défaut : periode 6, initial 6, patrimoine 5), figures (map des métriques évaluées), comparison[], operations[] (triées par coalesce(realizedDate, date) DESC — inclut les opérations annulées !), lifeProjects[], patrimoine (valeurs en euros), closing }`. Les périodes sont dans `cycle.periods`.
- **Erreurs exactes** : `404 NOT_FOUND` (`period` hors cycle), `422 FORBIDDEN_BY_RULE` (composition non prête).
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.TABLEAU_BORD.LIRE", "entree": { "period": "2026-12" } }
```

### 6.3.2 `CHUB.PILOTAGE.SYNTHESE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/summary` · Handler : `bpm.reads.summary(ctx, { periodKey })` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Lots SQL** : 13 lots.
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Sortie (`donnees`)** : `{ context, closed: boolean, figures (les 13 SUMMARY_KEYS fixes enrichies de valueCents : bpm.revenus, bpm.charges, bpm.resultatPeriode, bpm.resteARecevoir, bpm.resteAPayer, bpm.soldeAttendu, bpm.resultatPrevu, bpm.tauxEpargne, bpm.patrimoineConstitue, bpm.patrimoineDisponible, bpm.patrimoineFinPeriode, bpm.progressionObjectif, bpm.resteObjectif), comparison[] }`.
- **Erreurs exactes** : `404 NOT_FOUND`, `422 FORBIDDEN_BY_RULE`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.SYNTHESE.LIRE", "entree": { "period": "2026-11" } }
```

### 6.3.3 `CHUB.PILOTAGE.CHIFFRE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/figures/:key` · Handler : `bpm.figure(ctx, key, { periodKey })` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Ne requiert pas `requireComposition`** · **Lots SQL** : 13 lots.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Période implicite)* : `{ key: 'bpm.soldeAttendu' }` (`:key` obligatoire).
  - *Var. 2 (Période ciblée)* : `{ key: 'bpm.resultatPeriode', period: '2026-11' }`.
- **Sortie (`donnees`)** : `{ key, label, description, unit, decimals, module, value, status: 'ok' | 'unavailable', unavailableReason, period, formula, parameter: { key, origin, isDefault, revision, updatedAt }, explanation, inputs: Array<{ name, label, value, status, sources[] }>, comparison }`. `inputs[]` se déplie : une entrée elle-même calculée porte sa formule et ses propres `inputs`.
- **Anomalie technique connue (à connaître en diagnostic)** : les quatre métriques projets (`bpm.enveloppes`, `bpm.partsAccordees`, `bpm.aRepartir`, `bpm.regleEnveloppes`) résolvent `projects.overview()`, qui lit les lots `projects` et `overruns`. Or `lectures.mjs` n'inclut pas ces 2 lots dans la liste de `/api/mon-projet-de-vie/figures` : sur une partition froide, `guarded()` capture `LOTS_ABSENTS` et retourne `{ value: null, status: 'unavailable', unavailableReason: 'Projets illisibles : ...' }` alors que le même chiffre vaut une valeur réelle sur `/api/mon-projet-de-vie/dashboard` !
- **Erreurs exactes** : `400 VALIDATION` (`key` manquant), `404 NOT_FOUND` (métrique inconnue ou période hors cycle).
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.CHIFFRE.LIRE", "entree": { "key": "bpm.soldeAttendu", "period": "2026-12" } }
```

### 6.3.4 `CHUB.PILOTAGE.GESTION_VIE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/life-management` · Handler : `bpm.life.lifeManagement(ctx, { periodKey })` · **Exposition** : `mon-projet-de-vie` (écran principal « Mon quotidien »).
- **Classe 3** : aucune · **Lots SQL** : 24 lots.
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Logique métier interne** :
  - Évalue 21 des métriques `bpm.*`.
  - Construit les **6 volets de santé (`sante`)** : `cycle` (13 règles), `indispensables` (8 règles), `courantes` (7 règles), `projets` (5 règles), `resultats` (7 règles), `patrimoine` (6 règles).
  - Calcule le **parcours 5 étapes (`parcoursOf`)** avec priorité stricte de l'étape `prochaine` : `cloturer > preparer > vivre > projets > patrimoine` (défaut `'vivre'`). Utilise les seuils `seuil.parcours.clotureProche = 3` jours et `seuil.epargne.atteinte = 100 %`.
  - Liste les échéances imminentes `dueSoon` sur la fenêtre `[openFrom, now + 7 jours]`.
- **Sortie (`donnees`)** : `{ context, lifeProject, cycle, essentials, natures: { indispensable, courante }, projects, results, patrimoine, budgetType, dueSoon: { from, to, lines[], lateCount }, directives, pilot: { counts, volets[] }, parcours: { etapes[], prochaine } }`. `cycle`, `projects`, `results` et `patrimoine` portent chacun leur santé (`health`, `healthLabel`, `alert`).
- **Erreurs exactes** : `404 NOT_FOUND`, `422 FORBIDDEN_BY_RULE`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.GESTION_VIE.LIRE", "entree": { "period": "2026-12" } }
```

### 6.3.5 `CHUB.PILOTAGE.METEO.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/meteo` · Handler : `bpm.meteo.report(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Lots SQL** : **29 lots** (le plus complet de BPM).
- **Entrées (Classe 2)** : `{}`.
- **Logique métier interne** :
  - **4 états météo** : `soleil` (0 alerte, 0 vigilance), `eclaircies` (vigilances seules), `nuages` (1 alerte), `orage` (`>= seuil.meteo.orage`, défaut `2` alertes).
  - **15 signaux répartis en 3 sections** : `projet-de-vie` (6 signaux), `gestion-de-projet` (6 signaux), `patrimoine` (3 signaux).
  - **`forecast`** : horizon court terme `horizonPrevisions = 30 j`, horizon objectifs `horizonObjectifs = 365 j`.
  - **`trends`** : jusqu'à 36 bilans + tendance glissante `M_FUNC_tendance_glissante` (compare les 3 derniers cycles clos ayant des flux aux 3 précédents).
- **Sortie (`donnees`)** : `{ context, overall: { key: 'soleil' | 'eclaircies' | 'nuages' | 'orage', label, headline, worst, counts: { ok, watch, alert, unknown } }, sections: Array<{ key, label, weather, signals[], projects[] }>, forecast: { from, to, items[], horizons[], goals[], lateCount }, trends: { rows[], direction, tally, totals }, legend }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.METEO.LIRE", "entree": {} }
```

### 6.3.6 `CHUB.PILOTAGE.DIRECTIVES.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/directives` · Handler : `bpm.reads.directives(ctx, { periodKey })` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Lots SQL** : 9 lots.
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Calculs exacts des 5 repères (`items`)** :
  1. `savings` : `surplus.perPeriodCents` (objectif d'excédent étalé) **prime** sur `savingsTargetCents` si les deux sont renseignés.
  2. `provisions` : somme des provisions mensuelles des objectifs datés futurs (augmentée de l'effort périodique des enveloppes étalées actives si `financement.etalementActif = true`, détaillé dans le bloc optionnel `spreadProvisions` — Évolution C).
  3. `cap` : reste cumulé sur les postes plafonnés.
  4. `available` : `expectedCents - savings - provisions`.
  5. `weekly` : `Math.floor(available / semaines restantes)`.
- **Sortie (`donnees`)** : `{ context, items: Array<{ key: 'savings' | 'provisions' | 'cap' | 'available' | 'weekly', label, valueCents: number | null, computable: boolean, reason, assumptions[] }>, surplus (plan de l'objectif d'excédent, ou null) }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.DIRECTIVES.LIRE", "entree": { "period": "2026-12" } }
```

### 6.3.7 `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/financial-outlook` · Handler : `bpm.reads.financialOutlook(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Lots SQL** : 11 lots. **Fonctionne même sans cycle configuré** (retourne alors `stockCents` + `reason` explicatif et tableaux vides).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Défaut)* : `{}` (`horizon = 3` cycles).
  - *Var. 2 (Horizon personnalisé)* : `{ horizon: 1..12 }` (borné à `1..12`).
- **Mécanique exacte** : chaîne `waitingCents` de tous les cycles passés non clos puis simule `horizon` cycles à venir. Sur l'indice `0` de `wealth`, intègre les opérations en retard des projets financés sur patrimoine (`<= p.end`).
- **Sortie (`donnees`)** : `{ context, stockCents, waitingCents, waiting: Array<{ period, resultCents }>, cycles: Array<{ period, lifeIncomeCents, lifeChargeCents, projectIncomeCents, projectChargeCents, wealthIncomeCents, wealthChargeCents, expectedCents, stockBeforeCents, stockAfterCents, projects[] }>, pending[] (lignes en attente d'enveloppe ou de règlement), reason }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE", "entree": { "horizon": 6 } }
```

### 6.3.8 `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/impact` · Handler : `bpm.reads.impact(ctx, { period })` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune · **Lots SQL** : 5 lots (`PROC_MB_impact` basé sur la date bancaire `realizedDate`, complété par `PROC_MB_impact_consolidation` lorsque `budget.consolidationActive = true`).
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`. **Exige un cycle actif (`422 FORBIDDEN_BY_RULE` sinon).**
- **Sortie (`donnees`)** : `{ context, rows: Array<{ budgetId, name, role, receivedCents, spentCents, netCents, toReceiveCents, toPayCents, expectedNetCents }>, consolidated }` *(par défaut `budget.consolidationActive = false` → `{ status: 'not-defined', reason }` ; une fois activé pour l'application dans `/admin/Budget` — Évolution D — retourne deux consolidations explicites `bankTreasury` sur `realizedDate` et `cycleAccounting` sur `accountingDate` avec `patrimoineWithdrawnCents` et le périmètre `excluded` isolés, vérifiés par `C05`)*.
- **Exemple concret** :
```json
{ "demande": "CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE", "entree": { "period": "2026-12" } }
```

## 6.4 Diagnostics terrain (Domaine 3)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| `CHUB.PILOTAGE.CHIFFRE.LIRE` renvoie `status: 'unavailable'` sur `bpm.enveloppes`, `bpm.partsAccordees`, `bpm.aRepartir` ou `bpm.regleEnveloppes` | Les lots `projects` et `overruns` ne sont pas pré-chargés pour `/api/mon-projet-de-vie/figures` dans `lectures.mjs` ; `guarded()` avale `LOTS_ABSENTS`. | Lire ces métriques via `TABLEAU_BORD.LIRE` ou `PROJETS.VUE_ENSEMBLE.LIRE`, ou ajouter `projects` et `overruns` à la déclaration `/api/mon-projet-de-vie/figures` de `lectures.mjs`. |
| Un chiffre de `SYNTHESE.LIRE` sur novembre diffère de la somme actuelle des opérations | Le cycle novembre est **clos** : `figuresFor()` lit `M_snapshots` (`recorded: true`). Si une formule a changé depuis la clôture, l'écart figure dans `comparison[]`. | Inspecter `SELECT * FROM "M_snapshots" WHERE user_id = '<usr_id>' AND "periodKey" = '2026-11';` et `donnees.comparison`. |
| `TABLEAU_BORD.LIRE` ou `GESTION_VIE.LIRE` sans paramètre `period` affiche le mois précédent alors qu'on est le 15 du nouveau mois | Le mois précédent n'est pas clôturé (`phase === 'to_close'`) : `firstOpen` prime sur `current`. | Passer explicitement `period: '2026-12'` pour consulter le mois en cours, ou clôturer le mois précédent. |
| `bpm.tauxEpargne` ou `bpm.progressionObjectif` vaut `null` | Division par zéro (`bpm.revenus === 0`) ou `patrimoine.objectif === null` (`null ≠ 0`). | Normal : lire `unavailableReason` et afficher `—` (jamais `0 %`). |

---

# Chapitre 7 — Domaine 4 : Mouvements, Registre, Échéances & Budget type `BPM` (11 appels)

> **Périmètre** : `domaine: "mouvements"` · `acteur: "bpm"` · **10 demandes uniques** (`7 MPV + Astra`, `3 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/reads-register.mjs`, `api/src/modules/mon-projet-de-vie/reads.mjs`, `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs`, `api/src/modules/budget/index.mjs`, `api/src/modules/budget/structure.mjs`, `base-de-donnees/objets/11-budget.sql`, `base-de-donnees/objets/18-reglements-cycles.sql`.

## 7.1 Tenants et aboutissants fonctionnels

Le Domaine 4 assure **toute la lecture, l'exploration, le filtrage et la simulation sans écriture** des mouvements d'argent (budget de vie et projets). Quatre règles comptables majeures gouvernent ce domaine :

1. **La triple date (`date` / `realizedDate` / `accountingDate`) et zéro double comptage** :
   - **`date`** (`plannedDate`) : date prévue d'échéance.
   - **`realizedDate`** : date bancaire réelle d'encaissement ou de paiement. Sur le budget de vie, un mouvement réalisé compte dans la période de sa `realizedDate`.
   - **`accountingDate`** : date d'imputation comptable des mouvements de projets (`coalesce(accountingDate, realizedDate)`).
   - **Lignes de trace (jamais additionnées dans les totaux)** :
     - **`paymentTrace`** : dépense réglée (`realizedDate`) dans cette période mais imputée (`accountingDate`) à une autre période.
     - **`announcementTrace`** : dépense prévue (`date`) dans cette période mais imputée ailleurs.
     - Ces deux types de lignes sont **exclus de `totauxDuRegistre`** pour garantir qu'aucun euro ne soit compté deux fois.
2. **Les 5 statuts d'affichage d'une ligne (`status`)** :
   - `settled` : réglée (`status === 'realized'`).
   - `unrealized` : non réglée dans une période déjà **close** — **exception capitale** : les lignes de projets financés sur **`patrimoine`** ne passent jamais `unrealized` à la clôture d'un cycle, elles restent ouvertes (`late` / `due` / `pending`) car le patrimoine est hors cycle !
   - `late` : non réglée et `date < today()` (période ouverte).
   - `due` : non réglée et `date === today()`.
   - `pending` : non réglée et `date > today()`.
3. **Les 3 natures (`nature`) et 6 familles exclusives (`famille`)** :
   - **`nature`** : `'indispensable'` (dépense essentielle du budget de vie), `'courante'` (dépense non essentielle du budget de vie), `'projet'` (dépense rattachée à un projet de la vie), ou **`null`** pour tous les revenus.
   - **`famille`** (partition 100 % exclusive de toute ligne) :
     - Revenus : `revenu.recurrent`, `revenu.ponctuel`.
     - Dépenses : `depense.recurrente.essentielle`, `depense.recurrente.non-essentielle`, `depense.ponctuelle.essentielle`, `depense.ponctuelle.non-essentielle`.
4. **Identifiants composites d'occurrence (`rec_...@AAAA-MM-JJ`)** : une échéance récurrente non encore matérialisée dans `MQ_operations` n'a pas d'ID `op_...` ; le back-office lui attribue une clé déterministe `rec_<id>@<date>` acceptée directement par `CHUB.MOUVEMENTS.LIGNE.DETAIL`.

## 7.2 Contexte technique (SQL, lots & simulation `om.simulate`)

- **Tables SQL** : `"MQ_operations"`, `"MB_recurrences"`, `"MB_budgets"`, `"MB_cost_centers"`, `"MP_core_projects"`, `"MP_tasks"`, `"M_envelopes"`, `"FN_envelope_rules"`, `"M_cycles"`, `"M_closures"`, `"M_snapshots"`.
- **Procédures SQL dédiées** :
  - `PROC_MB_lot` (calcul `monthly` des moyennes mensuelles `round(amount * (12 | 52 | 1) / 12)` par récurrence).
  - `PROC_MB_echeances_attendues` (matérialisation virtuelle des occurrences de récurrences via `m_niemeDate`), `PROC_MB_sommes_periodes`, `PROC_MB_perspectives`.
  - `PROC_MP_reglements_cycles` (`15-reglements-cycles.sql`) pour la matrice multi-cycles des projets.
- **Simulation pure** : `CHUB.MOUVEMENTS.APERCU.SIMULER` utilise `om.simulate('previewEntry')` qui clone le brouillon en mémoire, construit l'opération/récurrence sans toucher PostgreSQL, réévalue les métriques et jette le brouillon (0 écriture, 0 verrou, 0 SSE).

## 7.3 Fiches détaillées des 11 appels du Domaine 4

### 7.3.1 `CHUB.MOUVEMENTS.REGISTRE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/register` · Handler : `bpm.reads.register(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** (tous les filtres sont cumulables) :
  - *Fenêtre temporelle* : `{}` (période implicite) OU `{ period: 'AAAA-MM' }` OU `{ from: 'AAAA-MM-JJ', to: 'AAAA-MM-JJ' }` (`to >= from` exigé → `400 VALIDATION`).
  - *Portée* : `{ scope: 'principal' | 'consolidated' | 'life-with-projects' }` (défaut `'principal'`) OU `{ budgetId: 'bdg_...' }` (bascule automatiquement `scope = 'budget'`). **Règle sans cycle** : si aucun cycle n'est configuré, seul `scope: 'life-with-projects'` se rabat sur le mois calendaire courant ; `principal` et `consolidated` lèvent `422 FORBIDDEN_BY_RULE`.
  - *Base de date* : `{ dateBasis: 'planned' | 'realized' }` (défaut `'planned'`).
  - *Filtres* : `{ direction?: 'income' | 'charge', status?: 'settled' | 'due' | 'late' | 'pending' | 'unrealized', nature?: 'indispensable' | 'courante' | 'projet', famille?: <6 valeurs>, center?: string | '__none__', taskId?: string, q?: string }`.
    - `center: '__none__'` cible les lignes dont le poste est absent ou retiré/inconnu.
    - `q` recherche insensible à la casse sur `label`, `note`, `costCenterLabel`, `project.name` et `taskTitle`.
  - *Regroupement* : `{ groupBy: 'center' | 'project' | 'nature' | 'famille' | 'date' | 'none' }`.
- **Sortie (`donnees`)** : `{ context (porte scope), window, dateBasis, selection, filters (porte groupBy), lines[], groups[], totals (totauxDuRegistre hors traces), caps (inclus UNIQUEMENT quand (scope === 'principal' || scope === 'life-with-projects') && win.kind === 'period' !), paymentTrace[], announcementTrace[] }`.
- **Erreurs exactes** : `400 VALIDATION` (`to < from`, date invalide, valeur d'enum inconnue), `404 NOT_FOUND` (`period` ou `budgetId` inconnu), `422 FORBIDDEN_BY_RULE` (sans cycle hors `life-with-projects`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.MOUVEMENTS.REGISTRE.LIRE",
  "entree": {
    "period": "2026-12",
    "scope": "life-with-projects",
    "direction": "charge",
    "nature": "indispensable",
    "groupBy": "center"
  }
}
```

### 7.3.2 `CHUB.MOUVEMENTS.LIGNE.DETAIL`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/lines/:id` · Handler : `bpm.reads.lineDetail(ctx, id, { periodKey })` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Opération matérialisée)* : `{ id: 'op_01J...', period?: 'AAAA-MM' }`.
  - *Var. 2 (Occurrence virtuelle de récurrence)* : `{ id: 'rec_01J...@2026-12-05', period?: 'AAAA-MM' }`.
- **Sortie (`donnees`)** :
  - `{ context, line, definition (RecurrenceView | null), settlements[], skipped: Array<{ recurrenceId, operationId, occurrenceDate, plannedCents, reason, revision }> (contient le `revision` indispensable pour `CHUB.RECURRENCE.RETABLIR_ECHEANCE` !), ids, project: { ..., inclusion: 'income' | 'unfunded' | 'pending' | 'included' | 'before-allocation' } | null, timing: { plannedPeriod, realizedPeriod, accountingPeriod }, actions: { canSettle, canCancelSettlement, canEdit, canCancelEntry, canSkipOccurrence, canDeleteDefinition, editReason, settlementPolicy } }`.
- **Projection Flux CHUB** : `actions` et `editReason`/`settlementPolicy` vont en Classe **`4c`**, les identifiants/révisions en **`4a`**.
- **Erreurs exactes** : `400 VALIDATION` (`id` absent), `404 NOT_FOUND` (opération/récurrence inconnue ou hors partition).
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.LIGNE.DETAIL", "entree": { "id": "rec_01JXYZ@2026-12-05", "period": "2026-12" } }
```

### 7.3.3 `CHUB.MOUVEMENTS.REVENUS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/incomes` · Handler : `bpm.reads.incomes(ctx, q)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Sortie (`donnees`)** : `{ context, receivedCents, expectedCents, sources: Array<{ ref, label, receivedCents, expectedCents, sharePct }>, lines[], settledLines[], pendingLines[], unrealizedLines[], selection, totals }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.REVENUS.LIRE", "entree": { "period": "2026-12" } }
```

### 7.3.4 `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/due` · Handler : `bpm.reads.due(ctx)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune · **Fenêtre de scan** : bornée au maximum à **`[-730 jours, today]`** sur les périodes ouvertes (`PROC_MB_perspectives`).
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ context (scope: 'consolidated'), lines[], totalCents, unrealizedCount, unrealizedNetCents }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE", "entree": {} }
```

### 7.3.5 `CHUB.BUDGET.TYPE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/budget-type` · Handler : `bpm.reads.budgetType(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Logique exacte** : retourne uniquement les récurrences actives **non expirées (`endDate === null || endDate >= today()`)** du budget de vie, enrichies de `monthlyAverageCents` (`Math.round(amountCents * (12 | 52 | 1) / 12)`) et de `settledInCycle[]` (liste des échéances déjà réglées dans le cycle courant — utile pour proposer `alsoSettled` lors d'une modification). Les totaux `averageIncomeCents`, `averageChargeCents`, `averageNetCents` proviennent des métriques administrées `bpm.entreesType`, `bpm.chargesType`, `bpm.soldeType`.
- **Sortie (`donnees`)** : `{ context, label, lines[], averageIncomeCents, averageChargeCents, averageNetCents, empty: boolean }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.BUDGET.TYPE.LIRE", "entree": {} }
```

### 7.3.6 `CHUB.BUDGET.RECURRENCES.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/recurrences` · Handler : `budget.recurrences(ctx, { budgetId })` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune · **Ne requiert pas `requireComposition`**.
- **Entrées (Classe 2) & Variations** : `{}` (tous budgets du profil) ou `{ budgetId: 'bdg_...' }`.
- **Sortie (`donnees`)** : `RecurrenceView[]` (`!cancelledAt`, triées par `createdAt ASC`).
- **Exemple concret** :
```json
{ "demande": "CHUB.BUDGET.RECURRENCES.LISTER", "entree": { "budgetId": "bdg_01J..." } }
```

### 7.3.7 `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/project-flows` · Handler : `bpm.reads.projectFlows(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - `{ source?: 'cycle' | 'patrimoine' | 'all', period?: 'AAAA-MM', projectId?: 'prj_...', until?: 'AAAA-MM-JJ' }`.
  - Défauts : `source = 'cycle'` ; `until = period.end` quand `source === 'cycle'`, sinon `to + 30 jours` pour `'patrimoine'` et `'all'`.
- **Sortie (`donnees`)** : `{ context, source, from, to, pendingUntil, totals, bySource, projects[], lines[], pending[], paymentTrace[], announcementTrace[] }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE", "entree": { "source": "patrimoine", "period": "2026-12" } }
```

### 7.3.8 `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/reglements-par-cycle` · Handler : `bpm.reglementsParCycle(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** : `{}` (`cycles = 3`) ou `{ cycles: 1..12 }` (**`400 VALIDATION` si hors `[1..12]`**).
- **Sortie (`donnees`)** : `{ context, cycles: Array<{ key, idCycle, etat: 'clos' | 'a-cloturer' | 'en-cours', ... }>, prochain: { ..., etat: 'prevu' }, sources: Array<{ source: 'cycle' | 'patrimoine', projets[], totaux }>, totaux, reason }` *(si aucun cycle configuré : tableaux vides + `reason`)*.
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE", "entree": { "cycles": 6 } }
```

### 7.3.9 `CHUB.MOUVEMENTS.HISTORIQUE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/history` · Handler : `bpm.reads.history(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** : `{ before?: number, limit?: 1..120, future?: 0..24 }` (défauts : `limit = 6`, `future = 0`).
- **Sortie (`donnees`)** : `{ context, rows: Array<{ periodKey, index, label, start, end, status, recorded, receivedCents, spentCents, netCents, expectedCents (null si période close !), patrimoineCents, patrimoineKind, capitalizedCents, closureId }>, total, nextBefore, futureRows? }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.MOUVEMENTS.HISTORIQUE.LIRE", "entree": { "limit": 12, "future": 3 } }
```

### 7.3.10 `CHUB.MOUVEMENTS.APERCU.SIMULER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/preview` · Handler : `bpm.reads.previewEntry(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (`mutation: false`, 0 écriture, 0 SSE).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Ponctuelle)* : `{ direction: 'charge' | 'income', amount: number, costCenterRef, cadence: 'once', date?, status?, realizedDate?, accountingDate?, fundingSource?, budgetId?, taskId?, label? }`.
  - *Var. 2 (Récurrence)* : `{ direction, amount, costCenterRef, cadence: 'weekly' | 'monthly' | 'yearly', firstDate, endDate?, budgetId?, taskId?, label? }`.
- **Ciblage automatique de la période simulée** : si `source === 'cycle'` et `accountingDate <= today()`, cible automatiquement le cycle contenant `accountingDate`. Exige un cycle actif sauf si `source === 'patrimoine'`.
- **Sortie (`donnees`)** : HTTP `200 OK` · `{ context, mutation: false, source, accountingDate, before: { netCents, expectedCents, stockCents, stockEstimateCents }, after: { netCents, expectedCents, stockCents, stockEstimateCents }, note }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.MOUVEMENTS.APERCU.SIMULER",
  "entree": {
    "direction": "charge",
    "amount": 250,
    "costCenterRef": "std:loisirs",
    "cadence": "once",
    "date": "2026-12-22",
    "status": "planned"
  }
}
```

### 7.3.11 `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/import/preview` · Handler : `importBancaire.preview(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (`effet: 'apercu'`, 0 écriture, 0 SSE). Validation déclarative JSON Schema active sur `entree`.
- **Entrées (Classe 2)** : `{ contenu: string, format?: 'auto' | 'csv' | 'ofx', budgetId?, defaultCostCenterRef? }`.
- **Sortie (`donnees`)** : HTTP `200 OK` · `{ format, budgetId, lignes[], totaux: { total, nouvelles, doublons, invalides, totalChargesCents, totalRevenusCents }, erreurs[], postes[] }`.

## 7.4 Diagnostics terrain (Domaine 4)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| Une dépense de projet apparaît dans `REGISTRE.LIRE` mais n'est pas additionnée dans `totals` | Elle figure dans `paymentTrace[]` ou `announcementTrace[]` (payée ou prévue ici, mais imputée à une autre période via `accountingDate`). | Vérifier `accountingDate` vs `realizedDate` dans `CHUB.MOUVEMENTS.LIGNE.DETAIL` (`timing`). Comportement anti double-comptage volontaire. |
| `REGISTRE.LIRE` renvoie `caps: null` alors que des plafonds existent | `caps` n'est calculé que si `(scope === 'principal' || scope === 'life-with-projects') && window.kind === 'period'`. En fenêtre libre `from`/`to` ou en `scope: 'consolidated'`, `caps` est omis. | Utiliser `period: 'AAAA-MM'` au lieu de `from`/`to` si vous voulez les plafonds synchronisés. |
| Une échéance récurrente manque dans `BUDGET.TYPE.LIRE` mais apparaît dans `BUDGET.RECURRENCES.LISTER` | Sa date de fin `endDate` est `< today()` (récurrence expirée), ou elle appartient à un budget de projet (non `'life'`). | `BUDGET.TYPE.LIRE` ne retient que les récurrences actives non expirées du budget de vie. |
| `HISTORIQUE.LIRE` affiche `expectedCents: null` sur les anciens cycles | Sur une période **close**, le solde attendu n'a plus de sens (seul le net réalisé `netCents` fait foi) ; la règle `null ≠ 0` renvoie `null`. | Afficher `netCents` pour les cycles clos (`recorded: true`), et `expectedCents` pour les cycles ouverts. |


# Chapitre 8 — Domaine 5 : Saisie & Cycle de vie des Opérations et Récurrences `BPM` (11 appels)

> **Périmètre** : `domaine: "operations"` · `acteur: "bpm"` · **11 demandes uniques** (`11 MPV` — 100 % couverts).
> **Fichiers sources de référence** : `api/src/modules/budget/index.mjs`, `api/src/modules/budget/recurrence-commands.mjs`, `api/src/modules/budget/funding.mjs`, `api/src/modules/mon-projet-de-vie/routes.mjs` (`withCapAlerts`), `api/src/modules/financement/index.mjs` (`settlementGuard`, `fundSettlement`).

## 8.1 Tenants et aboutissants fonctionnels

Le Domaine 5 porte **toutes les mutations de trésorerie** (dépenses et revenus, ponctuels ou récurrents) dans `MQ_operations` et `MB_recurrences`. Chaque écriture traverse une chaîne stricte de règles comptables et de gardes :

1. **Machine à états OM de `MQ_operations.status`** :
   - Transitions autorisées : `planned ↔ realized`, `planned → cancelled`, `realized → cancelled`, `cancelled → planned` *(uniquement via `CHUB.RECURRENCE.RETABLIR_ECHEANCE` sur une occurrence écartée)*.
   - **Transition strictement interdite** : **`cancelled → realized` (`422 FORBIDDEN_BY_RULE`)** — impossible de régler directement une échéance écartée sans la rétablir d'abord !
2. **Invariants de dates (Contrat C03)** :
   - Pour toute opération : `realizedDate <= today()` (**`422 FUTURE_REALIZATION`**).
   - Pour une opération de projet : **`realizedDate <= accountingDate <= today()`**.
   - **Verrou de clôture (`operationGuard`)** : aucune écriture ne peut toucher une période close (`409 PERIOD_CLOSED`), ni créer une prévision dans un cycle terminé en cours de clôture (`409 CYCLE_IN_CLOSING`), ni dater dans un cycle ultérieur tant que le verrou `bpm.verrouCycleSuivant` est actif (`409 CYCLE_AWAITING_CLOSURE`).
   - **Subtilité projets** : `operationGuard` contrôle la date d'imputation **`accountingDate`** (et non la date bancaire `realizedDate`). Un paiement bancaire effectué durant un cycle déjà clos mais imputé à un cycle ouvert passe donc valablement !
3. **Rattachement tâche (`taskId`)** :
   - Sur le **budget de vie (`role = 'life'`)** : `taskId` est **strictement interdit** (`422 INCOMPATIBLE_REFERENCE`).
   - Sur un **budget de projet (`role = 'standard'`)** : `taskId` est **obligatoire** et doit appartenir au même `coreProjectId` non abandonné (`400 VALIDATION` / `422 FORBIDDEN_BY_RULE`).
4. **Financement atomique `fund: true` et alertes de plafond `withCapAlerts`** :
   - `fund: true` sur `ENTREE.CREER`, `OPERATION.REGLER` ou `RECURRENCE.REGLER_ECHEANCE` accorde atomiquement la part de tâche et/ou le dépassement d'enveloppe dans la même transaction. **Nuance capitale** : si la tâche possède **déjà** une part (`allocatedShareCents > 0`) mais insuffisante pour le paiement, `fundSettlement` **ne modifie pas `allocatedShareCents`** et autorise le dépassement de tâche (`authorizeTaskOverrun`), ne créant un dépassement global `M_envelope_overruns` (`reason: 'reglement'`) que si le plafond global d'enveloppe est lui-même franchi.
   - `withCapAlerts` enveloppe **5 des 10 routes** (`ENTREE.CREER`, `OPERATION.MODIFIER`, `OPERATION.REGLER`, `RECURRENCE.MODIFIER`, `RECURRENCE.REGLER_ECHEANCE`). Les alertes de plafond ne bloquent jamais la saisie et renvoient toujours `[]` pour les flux projets financés sur **`patrimoine`**.

```mermaid
stateDiagram-v2
  [*] --> planned: ENTREE.CREER (status='planned')
  [*] --> realized: ENTREE.CREER (status='realized') / RECURRENCE.REGLER_ECHEANCE
  [*] --> cancelled: RECURRENCE.ECARTER_ECHEANCE
  planned --> realized: OPERATION.REGLER
  realized --> planned: OPERATION.ANNULER_REGLEMENT
  planned --> cancelled: OPERATION.ANNULER
  realized --> cancelled: OPERATION.ANNULER
  cancelled --> planned: RECURRENCE.RETABLIR_ECHEANCE (occurrence écartée uniquement)
  note right of cancelled: cancelled -> realized INTERDIT (422 FORBIDDEN_BY_RULE)
```

## 8.2 Contexte technique (SQL, OM, effets de bord & pièges)

- **Tables SQL touchées** : `"MQ_operations"`, `"MB_recurrences"`, `"MP_tasks"` (recalcul `allocatedShareCents` / `budgetGaugeCents`), `"M_budget_caps"` & `"MB_budgets"` (`initRecurringCaps` lors de la création d'une récurrence de charge !), `"M_envelopes"` / `"M_envelope_overruns"` (si `fund: true`), `"SY_creation_requests"` (commandes idempotentes), `"M_versions"` (invalidation automatique O(1) des lots `operations`, `postings`, `echeances`, `sommesPeriodes`, `postes`, `fnVentilations`, `cloturePoints`).
- **Alimentation de `M_EXT_0_points`** : une opération ponctuelle annulée depuis `planned` (`cancelledFrom = 'planned'`) ou une occurrence écartée apparaît dans `M_EXT_0_points` (`statut = 'skipped'`).
- **Piège d'optimistic concurrency silencieux** : créer une première récurrence de charge via `ENTREE.CREER` exécute `initRecurringCaps`, ce qui **incrémente `MB_budgets.revision` du budget de vie** en arrière-plan ! Un écran qui enchaîne immédiatement `CHUB.PLAFONDS.DEFINIR` avec l'ancienne révision du budget de vie prendra `409 STALE_VERSION`.

## 8.3 Fiches détaillées des 11 appels du Domaine 5

### 8.3.1 `CHUB.ENTREE.CREER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations` · Handler : `budget.createEntry()` + `withCapAlerts` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Règle stricte de vocabulaire* : `direction` vaut **`'charge'` ou `'income'`** (JAMAIS `'expense'` → `400 VALIDATION`). `cadence` vaut `'once' | 'weekly' | 'monthly' | 'yearly'` (défaut `'once'`).
  - *Var. 1 (Ponctuelle prévue)* : `{ direction, label, amount (>0, ≤2 déc.), costCenterRef, cadence: 'once', date: 'AAAA-MM-JJ', status?: 'planned', budgetId?, taskId?, fundingSource?: 'cycle'|'patrimoine', note? }`.
  - *Var. 2 (Ponctuelle réglée)* : `{ ..., cadence: 'once', date, status: 'realized', realizedDate?, accountingDate?, realizedAmount?, fundingSource? }`.
  - *Var. 3 (Ponctuelle projet avec financement atomique)* : `{ ..., budgetId, taskId, status: 'realized', fund: true }`.
  - *Var. 4 (Définition récurrente)* : `{ direction, label, amount, costCenterRef, cadence: 'weekly' | 'monthly' | 'yearly', firstDate: 'AAAA-MM-JJ', endDate?: 'AAAA-MM-JJ', budgetId?, taskId?, fundingSource?, note? }`.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed, operation? | recurrence?, capAlerts: CapAlert[] }` (`capAlerts` projeté en Classe **`4f`**).
- **Erreurs exactes** : `400 VALIDATION`, `409 IDEMPOTENCY_CONFLICT`, `409 PERIOD_CLOSED`, `409 CYCLE_AWAITING_CLOSURE`, `409 CYCLE_IN_CLOSING`, `422 FUTURE_REALIZATION`, `422 REFERENCE_NOT_FOUND`, `422 INCOMPATIBLE_REFERENCE`, `422 OVERRUN_AUTHORIZATION_REQUIRED`, `422 FORBIDDEN_BY_RULE` (projet abandonné, `task-share`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.ENTREE.CREER",
  "entree": {
    "direction": "charge",
    "label": "Achat peinture salon",
    "amount": 185.5,
    "costCenterRef": "std:logement",
    "cadence": "once",
    "date": "2026-12-18",
    "status": "realized",
    "realizedDate": "2026-12-18",
    "budgetId": "bdg_proj_01",
    "taskId": "tsk_01",
    "fund": true
  },
  "contexte": { "requestKey": "op-peinture-2026-12-18-01" }
}
```

### 8.3.2 `CHUB.OPERATION.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/operations/:id` · Handler : `budget.updateOperation()` + `withCapAlerts` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (révision de `MQ_operations`).
- **Entrées (Classe 2)** : `{ id, label?, amount?, date?, costCenterRef?, note?, taskId?, fundingSource?, realizedAmount?, realizedDate?, accountingDate? }`.
- **Deux pièges majeurs vérifiés dans le code** :
  1. **Modifier `amount` sur une opération déjà `realized` ne modifie QUE `amountCents` (montant prévu) et JAMAIS `realizedAmountCents` !** Pour corriger le montant réel ou la date réelle d'un règlement, il faut passer `realizedAmount`/`realizedDate` (ou annuler le règlement via `ANNULER_REGLEMENT` puis re-régler via `REGLER`).
  2. **Changer `date` sur une opération liée à une récurrence (`o.recurrenceId != null`) est strictement interdit (`422 FORBIDDEN_BY_RULE`)**, car `(recurrenceId, occurrenceDate)` est la clé de matérialisation.
- **Sortie (`donnees`)** : `{ operation, capAlerts[] }`.
- **Erreurs exactes** : `400 VALIDATION`, `404 NOT_FOUND`, `409 STALE_VERSION`, `409 PERIOD_CLOSED`, `422 FUTURE_REALIZATION`, `422 FORBIDDEN_BY_RULE`, `422 OVERRUN_AUTHORIZATION_REQUIRED`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.OPERATION.MODIFIER",
  "entree": { "id": "op_01J...", "label": "Courses marché", "costCenterRef": "std:alimentation" },
  "contexte": { "expectedRevision": 2 }
}
```

### 8.3.3 `CHUB.OPERATION.REGLER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/:id/realize` · Handler : `budget.realizeOperation()` + `withCapAlerts` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (`MQ_operations`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Règlement standard)* : `{ id, realizedAmount?, realizedDate?, accountingDate?, fundingSource? }`.
  - *Var. 2 (Règlement projet financé atomiquement)* : `{ id, ..., fund: true }`.
- **Piège fréquent en avance (`o.date > today()`)** : si l'utilisateur pointe une échéance future en avance et que l'interface omet `realizedDate`, le back-office reprend `o.date` par défaut, qui est `> today()`, et rejette immédiatement en **`422 FUTURE_REALIZATION`** ! L'interface doit toujours envoyer `realizedDate: today()` lors d'un pointage anticipé.
- **Sortie (`donnees`)** : `{ operation, capAlerts[] }`.
- **Erreurs exactes** : `404 NOT_FOUND`, `409 STALE_VERSION`, `409 ALREADY_SETTLED`, `409 PERIOD_CLOSED`, `409 CYCLE_AWAITING_CLOSURE`, `422 FUTURE_REALIZATION`, `422 OVERRUN_AUTHORIZATION_REQUIRED`, `422 FORBIDDEN_BY_RULE` (annulée).
- **Exemple concret** :
```json
{
  "demande": "CHUB.OPERATION.REGLER",
  "entree": { "id": "op_01J...", "realizedAmount": 82.4, "realizedDate": "2026-12-20" },
  "contexte": { "expectedRevision": 1 }
}
```

### 8.3.4 `CHUB.OPERATION.ANNULER_REGLEMENT`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/:id/cancel-realization` · Handler : `budget.cancelRealization()` (sans `withCapAlerts`) · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1`.
- **Entrées (Classe 2)** : `{ id }`.
- **Effets de bord importants vérifiés** :
  - Repasse `status` de `'realized'` à `'planned'`, efface `realizedDate`, `realizedAmountCents` et `accountingDate`, recalcule `MP_tasks.budgetGaugeCents`.
  - **Ne supprime PAS** les `M_envelope_overruns` ni `allocatedShareCents` éventuellement créés par un `fund: true` antérieur !
  - Sur une opération issue d'une récurrence (`recurrenceId != null`), **laisse l'opération matérialisée en base à `status: 'planned'`** (elle ne redevient pas purement virtuelle).
- **Sortie (`donnees`)** : `{ operation }`.
- **Erreurs exactes** : `404 NOT_FOUND`, `409 STALE_VERSION`, `409 PERIOD_CLOSED`, `422 FORBIDDEN_BY_RULE` (non `realized`).
- **Exemple concret** :
```json
{ "demande": "CHUB.OPERATION.ANNULER_REGLEMENT", "entree": { "id": "op_01J..." }, "contexte": { "expectedRevision": 3 } }
```

### 8.3.5 `CHUB.OPERATION.ANNULER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/:id/cancel` · Handler : `budget.cancelOperation()` (sans `withCapAlerts`) · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1`.
- **Entrées (Classe 2) & Variations** : `{ id }` ou `{ id, reason: string }`.
- **Règle stricte vérifiée** : **strictement interdit si `o.recurrenceId != null` (`422 FORBIDDEN_BY_RULE`)** — pour écarter une occurrence de récurrence, utiliser `CHUB.RECURRENCE.ECARTER_ECHEANCE`.
- **Effets de bord** : soft-cancel irréversible (`status = 'cancelled'`, `cancelledFrom`, `cancelReason`), recalcul jauge `MP_tasks`, entrée dans `M_EXT_0_points` si `cancelledFrom = 'planned'`.
- **Sortie (`donnees`)** : `{ operation }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.OPERATION.ANNULER", "entree": { "id": "op_01J...", "reason": "Doublon saisi" }, "contexte": { "expectedRevision": 1 } }
```

### 8.3.6 `CHUB.RECURRENCE.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/recurrences/:id` · Handler : `budget.updateRecurrence()` + `withCapAlerts` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (`MB_recurrences`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Futur seul)* : `{ id, label?, amount?, cadence?, firstDate?, endDate?, costCenterRef?, note?, taskId?, fundingSource? }`.
  - *Var. 2 (Avec répercussion sur règlements d'une fenêtre)* : `{ id, ..., alsoSettled: { from: 'AAAA-MM-JJ', to: 'AAAA-MM-JJ' } }` *(objet fenêtre, pas un booléen en API directe !)*.
  - *Var. 3 (Arrêt avec suppression des règlements d'une fenêtre)* : `{ id, endDate, removeIn: { from: 'AAAA-MM-JJ', to: 'AAAA-MM-JJ' } }`.
- **Piège code critique (`recurrence-commands.mjs`)** : le back-office teste **`'cadence' in input || 'firstDate' in input`** (test de **présence de clé**, et NON comparaison de valeur !) dès qu'au moins une opération liée existe (`settlements.length > 0`, **y compris des échéances écartées/annulées** !). Renvoyer `cadence` ou `firstDate` inchangés dans un formulaire complet provoque donc `422 FORBIDDEN_BY_RULE` ! L'interface ne doit inclure `cadence` et `firstDate` dans le payload que lorsqu'ils changent effectivement et qu'aucune opération liée n'existe.
- **Sortie (`donnees`)** : `{ recurrence, scope: { appliesTo, settledUntouched, settledUpdated[] }, capAlerts[] }`. `settledUpdated` liste les règlements corrigés à la demande (`alsoSettled`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.RECURRENCE.MODIFIER",
  "entree": {
    "id": "rec_01J...",
    "amount": 920,
    "alsoSettled": { "from": "2026-12-01", "to": "2026-12-31" }
  },
  "contexte": { "expectedRevision": 2 }
}
```

### 8.3.7 `CHUB.RECURRENCE.REGLER_ECHEANCE`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/recurrences/:id/settle` (`aliasParams: { id: 'recurrenceId' }`) · Handler : `budget.settleOccurrence()` + `withCapAlerts` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Standard)* : `{ recurrenceId, occurrenceDate: 'AAAA-MM-JJ', realizedAmount?, realizedDate?, accountingDate?, fundingSource?, note? }`.
  - *Var. 2 (Projet financé atomiquement)* : `{ recurrenceId, occurrenceDate, ..., fund: true }`.
- **Pièges vérifiés** :
  - Si l'occurrence avait été écartée (`status = 'cancelled'`), échoue en **`422 FORBIDDEN_BY_RULE`** (`cancelled → realized` interdit) : appeler `CHUB.RECURRENCE.RETABLIR_ECHEANCE` avant de régler.
  - `note` n'est appliqué qu'à la création de l'opération ; si une opération `planned` existait déjà sur `(recurrenceId, occurrenceDate)` (ex. après `ANNULER_REGLEMENT`), `note` est silencieusement ignoré.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed, operation, capAlerts[] }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.RECURRENCE.REGLER_ECHEANCE",
  "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-05", "realizedAmount": 890, "realizedDate": "2026-12-04" },
  "contexte": { "requestKey": "settle-loyer-2026-12-05" }
}
```

### 8.3.8 `CHUB.RECURRENCE.ECARTER_ECHEANCE`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/recurrences/:id/skip` (`aliasParams: { id: 'recurrenceId' }`) · Handler : `budget.skipOccurrence()` (sans `operationGuard`, sans `withCapAlerts`) · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** : `{ recurrenceId, occurrenceDate }` ou `{ recurrenceId, occurrenceDate, reason: string }`.
- **Validations exactes** : refuse si récurrence annulée (`cancelledAt != null` → `422 FORBIDDEN_BY_RULE`), si l'occurrence est déjà réglée (`409 ALREADY_SETTLED`), si elle est déjà écartée (`422 FORBIDDEN_BY_RULE`) ou si sa période est close (`409 PERIOD_CLOSED`).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed, operation }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.RECURRENCE.ECARTER_ECHEANCE",
  "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-15", "reason": "Abonnement suspendu ce mois" },
  "contexte": { "requestKey": "skip-abo-2026-12-15" }
}
```

### 8.3.9 `CHUB.RECURRENCE.RETABLIR_ECHEANCE`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/recurrences/:id/restore` (`aliasParams: { id: 'recurrenceId' }`) · Handler : `budget.restoreOccurrence()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise — PIÈGE CRITIQUE** : `expectedRevision` entier `>= 1` est la **révision de l'OPÉRATION ÉCARTÉE (`skipped[i].revision` issue de `CHUB.MOUVEMENTS.LIGNE.DETAIL`), et JAMAIS `recurrence.revision` !**
- **Entrées (Classe 2)** : `{ recurrenceId, occurrenceDate: 'AAAA-MM-JJ' }`.
- **Effet exact** : repasse l'opération `cancelled` en `planned` (uniquement si période non close).
- **Sortie (`donnees`)** : `{ operation }`.
- **Erreurs exactes** : `404 NOT_FOUND`, `409 STALE_VERSION` (mauvaise révision — vérifier qu'on passe bien celle de l'opération écartée !), `409 PERIOD_CLOSED`, `422 FORBIDDEN_BY_RULE`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.RECURRENCE.RETABLIR_ECHEANCE",
  "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-15" },
  "contexte": { "expectedRevision": 1 }
}
```

### 8.3.10 `CHUB.RECURRENCE.ANNULER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/recurrences/:id/cancel` · Handler : `budget.cancelRecurrence()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (`MB_recurrences`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Sans suppression de règlements)* : `{ id, reason? }`.
  - *Var. 2 (Avec annulation des règlements d'une fenêtre ouverte)* : `{ id, reason?, removeIn: { from: 'AAAA-MM-JJ', to: 'AAAA-MM-JJ' } }`.
- **Effets de bord** : pose `cancelledAt = today()`, annule toutes les opérations matérialisées ouvertes dans `removeIn` (et toutes les opérations `planned` futures) avec `cancelReason: 'Définition supprimée'`.
- **Sortie (`donnees`)** : `{ recurrence }` (avec `cancelledAt` et `cancelReason`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.RECURRENCE.ANNULER",
  "entree": { "id": "rec_01J...", "reason": "Contrat résilié", "removeIn": { "from": "2026-12-01", "to": "2026-12-31" } },
  "contexte": { "expectedRevision": 4 }
}
```

### 8.3.11 `CHUB.MOUVEMENTS.IMPORT.EXECUTER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/operations/import` · Handler : `importBancaire.execute(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` obligatoire (`exigerCleChub: true`, commande atomique idempotente `importBankOperations`). Validation déclarative JSON Schema active sur `entree`.
- **Entrées (Classe 2)** : `{ contenu?, format?, lignes?, budgetId?, defaultCostCenterRef?, status?: 'realized' | 'planned', ignorerDoublons?: boolean }`.
- **Sortie (`donnees`)** : HTTP `200 OK` · `{ replayed, budgetId, createdCount, skippedDuplicatesCount, operationIds[], capAlerts[] }`.

## 8.4 Diagnostics terrain (Domaine 5)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| `CHUB.RECURRENCE.MODIFIER` renvoie `422 FORBIDDEN_BY_RULE` alors que ni `cadence` ni `firstDate` n'ont changé | Présence des clés `cadence` ou `firstDate` dans le JSON alors que la récurrence a déjà au moins une opération matérialisée (même écartée). | Supprimer `cadence` et `firstDate` du payload de modification dès que la récurrence a une histoire (`settlements.length + skipped.length > 0`). |
| `CHUB.RECURRENCE.RETABLIR_ECHEANCE` échoue systématiquement en `409 STALE_VERSION` | L'interface a passé `recurrence.revision` au lieu de `skipped[i].revision` (révision de l'opération écartée). | Lire `skipped` depuis `CHUB.MOUVEMENTS.LIGNE.DETAIL` et transmettre `skipped.find(s => s.occurrenceDate === d).revision`. |
| `CHUB.OPERATION.REGLER` renvoie `422 FUTURE_REALIZATION` lors d'un pointage anticipé | `realizedDate` omis sur une opération dont `date > today()`. | Toujours envoyer `realizedDate: today()` dans le payload de pointage anticipé. |
| `CHUB.OPERATION.MODIFIER` sur une dépense déjà payée ne change pas le total Dépensé | Le payload a modifié `amount` (montant prévu) sans toucher `realizedAmount`. | Passer `realizedAmount` (ou annuler le règlement puis re-régler). |
| `CHUB.ENTREE.CREER` (récurrence) suivi de `CHUB.PLAFONDS.DEFINIR` déclenche `409 STALE_VERSION` | `initRecurringCaps` a auto-initialisé un plafond et incrémenté `MB_budgets.revision` du budget de vie. | Relire `lifeBudget.revision` (ou `CHUB.PLAFONDS.LIRE`) après la création d'une récurrence avant de modifier les plafonds. |

---

# Chapitre 9 — Domaine 6 : Postes & Plafonds de dépenses `BPM` (8 appels)

> **Périmètre** : `domaine: "postes"` · `acteur: "bpm"` · **8 demandes uniques** (`7 MPV + Astra`, `1 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/reads-centers.mjs`, `api/src/modules/mon-projet-de-vie/reads-caps.mjs`, `api/src/modules/budget/structure.mjs`, `base-de-donnees/objets/16-postes.sql` (`M_EXT_2_plafonds`, `PROC_MB_postes`, `PROC_MB_postes_totaux`).

## 9.1 Tenants et aboutissants fonctionnels

Les **postes budgétaires** catégorisent chaque dépense et chaque revenu (`std:<clé>` issus du catalogue standard filtré par `userType`, ou `cc_<ulid>` personnalisés dans `MB_cost_centers`). Sur les postes de dépenses, les **plafonds (`M_budget_caps`)** apportent une surveillance **non bloquante** :

1. **Machine à 3 états des plafonds (`M_budget_caps.state`) — aucune suppression physique** :
   - `active` : plafond chiffré surveillé (`amountCents > 0`).
   - `pending` : plafond auto-initié en attente d'un revenu récurrent (`bpm.entreesType === 0` au moment où la 1re charge récurrente est créée).
   - `removed` : plafond explicitement retiré par l'utilisateur (`amount: null | ''`). **Règle d'or** : un poste passé à `removed` n'est **JAMAIS** ré-initialisé automatiquement par `initRecurringCaps` !
2. **Auto-initialisation bienveillante** : à la création de la première charge récurrente sur un poste jamais plafonné ni retiré, `initRecurringCaps` crée un plafond égal à `bpm.entreesType` (si `> 0`, état `'active'`, sinon `'pending'`).
3. **Mode « Live-or-Frozen » natif en SQL** : sur un cycle **clos**, les plafonds lus proviennent des instantanés figés dans `M_snapshot_items` (`kind = 'cap'`) via le piston SQL **`M_EXT_2_plafonds(profil, vie, CASE WHEN capsFrozen THEN cloture END)`** (`16-postes.sql`). Modifier un plafond aujourd'hui ne réécrit donc jamais l'historique des cycles clos !
4. **Gouvernance paramétrable de `MB_charge_categories`** : par défaut (`budget.categoriesChargesActives = false`), BPM ignore la table `MB_charge_categories` pour les plafonds et alertes ; tout repose sur `costCenterRef` + `M_budget_caps`. Une fois le réglage activé pour une application dans `/admin/Budget`, les catégories personnalisées deviennent utilisables et visibles dans `CHUB.PLAFONDS.LIRE`.
5. **Non-blocage strict** : franchir un plafond génère une alerte informative (`capAlerts[]`, Classe `4f`) et des seuils de couleur (`levels`), mais n'empêche jamais une opération d'être enregistrée.

## 9.2 Contexte technique (SQL `16-postes.sql` & pistons)

- **Tables SQL** : `"MB_cost_centers"`, `"M_budget_caps"`, `"M_snapshot_items"` (`kind = 'cap'`), `"MB_budgets"` (porte le `revision` de verrou optimiste pour `CHUB.PLAFONDS.DEFINIR` !).
- **Procédures SQL** :
  - `M_EXT_2_plafonds(p_profil, p_conteneur_id, p_snapshot_id)` : piston niveau 2 renvoyant le jeu exact de plafonds (live ou figés à la clôture).
  - `PROC_MB_postes` & `PROC_MB_postes_totaux` (`16-postes.sql`) : calculent par poste `paidCents`, `remainingCents`, `engagedCents`, `capCents`, `headroomCents`, `overCents`, `sharePct`.
- **Simulation pure** : `CHUB.PLAFONDS.APERCU.SIMULER` exécute `om.simulate` (0 écriture, 0 SSE).

## 9.3 Fiches détaillées des 8 appels du Domaine 6

### 9.3.1 `CHUB.POSTES.CATALOGUE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/cost-centers` · Handler : `budget.costCenters(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `Array<{ ref: 'std:...' | 'cc_...', id, key, label, direction: 'charge' | 'income', directionLabel, standard: boolean }>` (fusion des postes standard adaptés au `userType` et des `MB_cost_centers` du profil).
- **Exemple concret** :
```json
{ "demande": "CHUB.POSTES.CATALOGUE.LIRE", "entree": {} }
```

### 9.3.2 `CHUB.POSTES.CREER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/cost-centers` · Handler : `budget.addCustomCostCenter()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Poste de dépense)* : `{ label: string (1..120 chars), direction: 'charge' }`.
  - *Var. 2 (Poste de revenu)* : `{ label: string (1..120 chars), direction: 'income' }`.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed: boolean, costCenterId: 'cc_...', costCenters: CostCenter[] }`.
- **Erreurs exactes** : `400 VALIDATION` (libellé vide ou > 120 chars, `direction` invalide), `409 UNIQUENESS_VIOLATION` (doublon libellé/sens), `409 IDEMPOTENCY_CONFLICT`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.POSTES.CREER",
  "entree": { "label": "Animaux", "direction": "charge" },
  "contexte": { "requestKey": "cc-animaux-2026-12" }
}
```

### 9.3.3 `CHUB.POSTES.SYNTHESE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/centers` · Handler : `bpm.reads.centers(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Exige un cycle actif (`422 FORBIDDEN_BY_RULE` sinon)**.
- **Entrées (Classe 2) & Variations** :
  - `{ period?: 'AAAA-MM', direction?: 'charge' | 'income' (défaut 'charge'), all?: true | 'true' (inclut les postes à 0 €) }`.
- **Sortie (`donnees`)** : `{ context, direction, basis: { kind: 'received' | 'spent', label, baseCents, receivedCents, spentCents, restCents (positif, sinon null), restSharePct }, rows: Array<{ ref, key, label, standard, paidCents, remainingCents, capCents, marginCents, sharePct }> }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.POSTES.SYNTHESE.LIRE", "entree": { "period": "2026-12", "direction": "charge", "all": true } }
```

### 9.3.4 `CHUB.POSTES.DETAIL.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/centers/:ref` · Handler : `bpm.reads.centerDetail(ctx, ref, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - `{ ref: string, period?: 'AAAA-MM' }`.
  - **Tolérance pratique vérifiée** : `:ref` accepte `'std:logement'`, **`'logement'` (auto-préfixé en `'std:logement'` !)**, ou `'cc_...'`.
- **Sortie (`donnees`)** : `{ context, center, basis, lines[], settledLines[], pendingLines[], unrealizedLines[], selection, totals, branches[] (projets qui consomment ce poste), cap, levels, lifeBudget: { budgetId, revision } }`.
- **Erreurs exactes** : `404 NOT_FOUND` (poste inconnu ou période hors cycle), `422 FORBIDDEN_BY_RULE` (sans cycle).
- **Exemple concret** :
```json
{ "demande": "CHUB.POSTES.DETAIL.LIRE", "entree": { "ref": "std:alimentation", "period": "2026-12" } }
```

### 9.3.5 `CHUB.PLAFONDS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/spending-caps` · Handler : `bpm.reads.spendingCaps(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Fonctionne même sans cycle configuré** (retourne `centers: []`).
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Sortie (`donnees`)** : `{ context, lifeBudget: { budgetId, revision, capsCents }, centers[], overCount, alerts[], levels, figures (bpm.plafondsTotal & bpm.plafondsEngage), capCents, engagedCents }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PLAFONDS.LIRE", "entree": { "period": "2026-12" } }
```

### 9.3.6 `CHUB.PLAFONDS.REVUE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/caps-review` · Handler : `bpm.reads.capsReview(ctx, q)` · **Exposition** : `mon-projet-de-vie-bo` (prêt mais pas encore exposé dans MPV ni Astra).
- **Classe 3** : aucune · **Exige un cycle actif (`422 FORBIDDEN_BY_RULE` sinon)**.
- **Entrées (Classe 2) & Variations** : `{}` ou `{ period: 'AAAA-MM' }`.
- **Sortie (`donnees`)** : `{ context, lifeBudget, centers: Array<{ ..., chargeIds[] (triés par engagedCents DESC) }>, charges: Record<id, { origin, sinceMonths, newThisPeriod, rank, perYearCents, monthlyCents, ... }>, totals: { cappedCount, overCount, toCompensateCents, headroomCents, expectedCents, initialCents, reading, closedResultCents } }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.PLAFONDS.REVUE.LIRE", "entree": { "period": "2026-12" } }
```

### 9.3.7 `CHUB.PLAFONDS.APERCU.SIMULER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/caps/preview` · Handler : `bpm.reads.previewCaps(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (`mutation: false`, 0 écriture, 0 SSE) · **Exige un cycle actif (`422`)**.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Nouvelle saisie)* : `{ direction, amount, costCenterRef, cadence, date?, firstDate?, budgetId? }`.
  - *Var. 2 (Modification d'une ligne existante)* : `{ ..., replaceId: 'op_...' }`.
  - *Var. 3 (Règlement d'une occurrence)* : `{ ..., settle: true, recurrenceId: 'rec_...', occurrenceDate: 'AAAA-MM-JJ' }`.
- **Comportements projets** :
  - Projet financé sur **`patrimoine`** : retourne l'état inchangé avec une `note` (le patrimoine n'impacte pas les plafonds du cycle).
  - Projet financé sur **`cycle`** : anticipe l'impact sur le plafond avant même la validation.
- **Sortie (`donnees`)** : HTTP `200 OK` · `{ mutation: false, period, before: { center }, after: { center }, alerts[], note }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.PLAFONDS.APERCU.SIMULER",
  "entree": { "direction": "charge", "amount": 120, "costCenterRef": "std:loisirs", "cadence": "once", "date": "2026-12-21" }
}
```

### 9.3.8 `CHUB.PLAFONDS.DEFINIR`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/caps` · Handler : `budget.setCaps(ctx, lifeBudgetId, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** du **budget de vie (`MB_budgets.revision`)**, fourni dans `lifeBudget.revision` de `PLAFONDS.LIRE` ou `POSTES.DETAIL.LIRE`.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Fusion partielle / ajout / suppression d'un seul poste)* : `{ merge: true, caps: { 'std:alimentation': 650, 'std:loisirs': null } }` (`null` ou `''` passe le plafond à `state = 'removed'`).
  - *Var. 2 (Remplacement complet de tous les plafonds)* : `{ merge: false, caps: { 'std:alimentation': 650, 'std:logement': 1100 } }` (tout poste actif omis passe à `'removed'`).
- **Validations exactes** : tout montant renseigné doit être **`> 0`** (`400 VALIDATION`) ; toute référence inconnue ou de sens `'income'` est rejetée **`422 REFERENCE_NOT_FOUND`**.
- **Sortie (`donnees`)** : `budgetView` complet du budget de vie (avec sa nouvelle `revision`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.PLAFONDS.DEFINIR",
  "entree": { "merge": true, "caps": { "std:alimentation": 600, "cc_01J...": 80 } },
  "contexte": { "expectedRevision": 7 }
}
```

## 9.4 Diagnostics terrain (Domaine 6)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| `CHUB.PLAFONDS.DEFINIR` renvoie `422 REFERENCE_NOT_FOUND` sur un poste existant | Le poste ciblé est un poste de **revenu (`direction = 'income'`)** : seuls les postes de dépenses (`charge`) peuvent être plafonnés. | Vérifier `direction` dans `CHUB.POSTES.CATALOGUE.LIRE`. |
| Un poste sur lequel on vient de créer une récurrence n'a pas reçu de plafond automatique | Ce poste avait déjà été plafonné puis retiré (`state = 'removed'` dans `M_budget_caps`), ce qui désactive définitivement `initRecurringCaps` sur ce poste. | Vérifier `SELECT * FROM "M_budget_caps" WHERE user_id = '<usr_id>';` et poser un plafond explicite via `CHUB.PLAFONDS.DEFINIR`. |
| Le plafond affiché sur un cycle clos ne correspond pas au plafond modifié aujourd'hui | Comportement **Live-or-Frozen** nominal : `M_EXT_2_plafonds` lit les plafonds figés dans `M_snapshot_items` (`kind = 'cap'`) pour tout cycle clos. | Contrôler `SELECT * FROM "M_snapshot_items" WHERE user_id = '<usr_id>' AND kind = 'cap';`. |

---

# Chapitre 10 — Domaine 7 : Clôture de cycle & Bilans historiques `BPM` (9 appels)

> **Périmètre** : `domaine: "cloture"` · `acteur: "bpm"` · **9 demandes uniques** (`7 MPV + Astra`, `2 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/closing.mjs`, `api/src/modules/mon-projet-de-vie/closing-checks.mjs`, `api/src/modules/mon-projet-de-vie/cycle-actions.mjs`, `api/src/modules/mon-projet-de-vie/bilans.mjs`, `api/src/modules/cycle/index.mjs` (`recordClosure`), `api/src/moteur/m_leviers/` (`M_EXT_L_reporter`, `M_EXT_L_figer`, `M_EXT_L_cloturer`), `base-de-donnees/objets/12-bilans.sql`, `base-de-donnees/objets/13-cloture.sql`.

## 10.1 Tenants et aboutissants fonctionnels

La **Clôture de cycle** est la charnière comptable irréversible entre le flux d'un cycle et le stock de patrimoine :

1. **Checklist complète pilotée par le DAG SQL `M_EXT_0_points` → `M_EXT_2_points`** (`13-cloture.sql`) :
   - Agrège en une seule passe **3 sources** (`UNION ALL`) de points à arbitrer :
     1. Opérations/échéances non réglées ou écartées (`MQ_operations` / occurrences ouvertes).
     2. Demandes de dépassement d'enveloppe ouvertes (`M_envelope_overruns`).
     3. Demandes de budget de tâche en attente **hors celles déjà liées à un dépassement** (`M_envelope_requests` où `overrunId IS NULL`, évitant les doublons de checklist).
   - **Règle d'horizon de report (`CHUB.CLOTURE.DECIDER`)** :
     - Une **ligne budgétaire** non réglée peut être reportée vers n'importe lequel des **24 cycles suivants** (`seuil.report.cycles`, `targets[0..23]`).
     - Une **décision de financement** (`overrun` ou `request`) ne peut être reportée **QUE vers le cycle immédiatement suivant (`targets[0]`)** (`400 VALIDATION` si cible plus lointaine).
2. **Les 6 contrôles de cohérence (`closing-checks.mjs`)** avant finalisation :
   - **3 bloquants** (`level: 'blocking'` — tout échec interdit `FINALISER` avec `422 CLOSING_INCOHERENT`) :
     1. `points` : tous les points ouverts doivent être réglés, écartés ou reportés (`percent === 100`).
     2. `integrity` : vérifie les invariants OM/Financement du profil *(toute exception levée pendant ce contrôle est traitée comme un **ÉCHEC bloquant**, jamais ignorée !)*.
     3. `result` : stricte égalité `preview.resultCents === netCents` (cohérence entre le moteur de formules et la somme comptable).
   - **1 avertissement** (`level: 'warn'`) : `centers` (postes dépassés).
   - **2 informatifs** (`level: 'info'`) : `variances` (écarts significatifs au budget initial) et `late` (retards — **subtilité** : son champ `state` vaut `'warn'` même si son `level` est `'info'`).
3. **Transaction atomique de finalisation (`CHUB.CLOTURE.FINALISER`)** :
   1. Matérialise `M_cycles` jusqu'à `index + 1` (le cycle suivant est immédiatement prêt).
   2. Inscrit l'enregistrement définitif dans **`M_closures`** (résultat signé, dates, lien).
   3. Verse le résultat signé dans **`PT_capitalizations`** (`sourceKind = 'closure'`, **unicité canonique garantie même si le résultat vaut `0` ou est négatif** !).
   4. Exécute le levier **`M_EXT_L_figer`** : fige l'instantané complet dans **`M_snapshots`** (métriques, bilan complet, parcours de clôture `journey`) et **`M_snapshot_items`** (`kind = 'cap'` pour chaque plafond, `kind = 'project'` pour chaque projet).
   5. Exécute le levier **`M_EXT_L_cloturer`** : crée les lignes reportées (`carried: true`, `carriedFrom*`) dans les cycles cibles et passe les décisions `M_closing_decisions` de `'active'` à `'applied'`.
   6. Lève le verrou `bpm.verrouCycleSuivant` (si aucune autre période antérieure terminée ne reste ouverte).
4. **Bilans historiques (« Live-or-Frozen »)** : chaque période close expose son instantané figé (`source: 'enregistré'`), le cycle ouvert est calculé en direct (`source: 'provisoire'`), et une clôture antérieure sans snapshot moderne retombe proprement sur `source: 'recalculé'`.

## 10.2 Contexte technique (SQL `12-bilans.sql`, `13-cloture.sql` & leviers `M_EXT_L_*`)

- **Tables SQL** : `"M_closures"`, `"M_closing_decisions"`, `"M_snapshots"`, `"M_snapshot_items"`, `"PT_capitalizations"`, `"M_cycles"`, `"M_journal"` (reconstitution des `actions` du cycle via `cycle-actions.mjs`).
- **Procédures SQL** : `PROC_CL_cloture`, `PROC_CL_cloture_points`, `PROC_CL_cloture_impacts`, `PROC_CL_bilans`, `PROC_CL_bilans_projets`, `PROC_CL_bilans_postes`, `PROC_CL_bilans_totaux`, `PROC_CL_bilans_registre`.

## 10.3 Fiches détaillées des 9 appels du Domaine 7

### 10.3.1 `CHUB.CLOTURE.PARCOURS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/closing` · Handler : `bpm.closingJourney(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ context, phase, cycleLinkId, cycleRevision, period, next, opensOn, days, backlog, percent (0..100), done, total, counts, criteria (4 groupes), points[], targets[] (jusqu'à 24 cycles cibles), remaining[], canClose: boolean, netCents, lock, closingMode, closing, impacts, actions: { entries, total, categories[], ... } (reconstituées depuis M_journal), checks: { items[], blocking[], ok, warn, fail, later, total }, lastClosure }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.CLOTURE.PARCOURS.LIRE", "entree": {} }
```

### 10.3.2 `CHUB.CLOTURE.RESUME_CADRE.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/closing/brief` · Handler : `bpm.closingBrief(ctx)` · **Exposition** : `mon-projet-de-vie` (bandeau global de navigation).
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : version légère (`full: false`) : `{ phase, period, next, opensOn, percent, closingMode, counts, points: Array<{ id, group, label, state }> }` — **sans `canClose`, `actions`, `checks` ni `impacts`**.
- **Exemple concret** :
```json
{ "demande": "CHUB.CLOTURE.RESUME_CADRE.LIRE", "entree": {} }
```

### 10.3.3 `CHUB.CLOTURE.DECIDER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/closing/decisions` · Handler : `bpm.closingDecision(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (`idempotence: false`, `revision: false` — mise à jour directe dans `M_closing_decisions`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Reporter un point vers un cycle cible)* : `{ periodKey: 'AAAA-MM', defer: { pointId: string, toPeriodKey: 'AAAA-MM' } }`.
  - *Var. 2 (Annuler un report)* : `{ periodKey: 'AAAA-MM', defer: { pointId: string, toPeriodKey: null } }`.
  - *Var. 3 (Forme héritée report au cycle suivant)* : `{ periodKey: 'AAAA-MM', carry: { lineId: string, value?: boolean } }`.
- **Sortie (`donnees`)** : HTTP `200 OK` · la même réponse que `CHUB.CLOTURE.PARCOURS.LIRE` (§ 10.3.1), relue après la décision.
- **Erreurs exactes** :
  - `400 VALIDATION` (cible hors `targets[]`, ou tentative de reporter une décision `overrun`/`request` au-delà de `targets[0]`).
  - `404 NOT_FOUND` (`pointId` inconnu).
  - `409 ALREADY_SETTLED` (point déjà clos/réglé).
  - `422 FORBIDDEN_BY_RULE` (`phase` est `'to_configure'` ou `'running'`, ou `periodKey !== firstOpen.key`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.CLOTURE.DECIDER",
  "entree": { "periodKey": "2026-11", "defer": { "pointId": "op_01J...", "toPeriodKey": "2026-12" } }
}
```

### 10.3.4 `CHUB.CLOTURE.FINALISER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/closing/finalize` · Handler : `bpm.finalizeClosing(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2)** : `{ periodKey: 'AAAA-MM', expectedResultCents?: number }` (`expectedResultCents` fortement recommandé pour détecter toute mutation concurrente entre l'affichage du parcours et le clic).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed: boolean, closure: ClosureView, carriedCount: number, deferredCount: number, journey: ClosingJourney }`.
- **Erreurs exactes** :
  - `409 CLOSING_PREVIEW_STALE` (`expectedResultCents` ≠ résultat recalculé ; `details.preview` contient le nouveau chiffre).
  - `409 UNIQUENESS_VIOLATION` (période déjà close), `409 IDEMPOTENCY_CONFLICT`.
  - `422 CLOSING_INCOMPLETE` (`percent < 100`), `422 CLOSING_INCOHERENT` (`checks.blocking.length > 0`), `422 FORBIDDEN_BY_RULE` (période non terminée ou pas la plus ancienne ouverte).
- **Exemple concret** :
```json
{
  "demande": "CHUB.CLOTURE.FINALISER",
  "entree": { "periodKey": "2026-11", "expectedResultCents": 45000 },
  "contexte": { "requestKey": "finalize-2026-11-01" }
}
```

### 10.3.5 `CHUB.CLOTURE.APERCU.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/closures/preview` · Handler : `bpm.closingPreview(ctx, period)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{ period: 'AAAA-MM' }` (ou `{}` pour la première période ouverte ; `period` hors cycle → `404 NOT_FOUND`).
- **Différence subtile vérifiée avec le bilan** : `preview.stockAfter = stockBefore + resultCents / 100` — **ne soustrait PAS `withdrawnCents` (prélèvements patrimoine des projets)**, contrairement à `bilan.patrimoine.stockAfterCents` !
- **Sortie (`donnees`)** : `{ periodKey, periodLabel, resultCents, result, stockBefore, stockAfter, capitalizationDate, conditions[], formula, explanation, parameter }`. Savoir si la clôture est possible se lit dans `CHUB.CLOTURE.PARCOURS.LIRE` (`closing.possible`, `closing.reason`, `canClose`).
- **Exemple concret** :
```json
{ "demande": "CHUB.CLOTURE.APERCU.LIRE", "entree": { "period": "2026-11" } }
```

### 10.3.6 `CHUB.CLOTURES.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/closures` · Handler : `bpm.closures(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `ClosureView[]` trié par période décroissante (enrichi de `capitalizationId` et statut snapshot).
- **Exemple concret** :
```json
{ "demande": "CHUB.CLOTURES.LISTER", "entree": {} }
```

### 10.3.7 `CHUB.CLOTURE.DIRECTE.EXECUTER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/closures` · Handler : `bpm.closePeriod(ctx, body)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2)** : `{ periodKey: 'AAAA-MM', expectedResultCents?: number }`.
- **Différence exacte avec `CHUB.CLOTURE.FINALISER`** : court-circuite la checklist interactive (`percent === 100`), `closingChecks`, le report glissant `M_EXT_L_cloturer` et le snapshot `journey`, mais exécute tout le socle comptable `recordClosure` (`assertClosable`, `expectedResultCents`, `M_closures`, `PT_capitalizations`, `M_snapshots` + `bilan`). Utile pour des imports batch ou une interface simplifiée sans parcours de reports.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed, closure }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.CLOTURE.DIRECTE.EXECUTER",
  "entree": { "periodKey": "2026-10", "expectedResultCents": 31200 },
  "contexte": { "requestKey": "close-direct-2026-10" }
}
```

### 10.3.8 `CHUB.BILANS.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/bilans` · Handler : `bpm.bilans.list(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ context, bilans[] (max 36 périodes non futures, chacune avec source: 'enregistré' | 'recalculé' | 'provisoire'), totals (PROC_CL_bilans_totaux), projects (PROC_CL_bilans_registre) }`.
- **Exemple concret** :
```json
{ "demande": "CHUB.BILANS.LISTER", "entree": {} }
```

### 10.3.9 `CHUB.BILANS.DETAIL.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/bilans/:periodKey` · Handler : `bpm.bilans.detail(ctx, periodKey)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Période nommée)* : `{ periodKey: '2026-11' }`.
  - *Var. 2 (Mot-clé courant)* : **`{ periodKey: 'current' }`** (résolu automatiquement vers la période active !).
- **Sortie (`donnees`)** : `{ context, bilan: { period, source: 'enregistré' | 'recalculé' | 'provisoire', status, closureId, flows: { receivedCents, spentCents, resultCents, ... }, natures[], centers[], caps: { over[], overCents, overCount }, projects[], projectCenters[], decisions, deadlines, biggest, patrimoine: { stockBeforeCents, capitalizedCents, withdrawnCents, stockAfterCents, ... }, highlights[] } }`. `highlights` connaît jusqu'à 12 types de faits marquants : records comparés dès deux autres cycles clos, paliers de 25, 50, 75 et 100 % de l'objectif.
- **Erreurs exactes** : `404 NOT_FOUND` (période inconnue ou future).
- **Exemple concret** :
```json
{ "demande": "CHUB.BILANS.DETAIL.LIRE", "entree": { "periodKey": "2026-11" } }
```

## 10.4 Diagnostics terrain (Domaine 7)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| L'écran « Bilans » affiche une liste vide alors que des cycles clos existent | `PROC_CL_bilans` / `M_snapshots` n'est pas à jour ou `M_closures` / `M_cycles` est désynchronisé après une migration de schéma. | Vérifier `SELECT "periodKey", "resultCents", "closedAt" FROM "M_closures" WHERE user_id = '<usr_id>';` et `SELECT "periodKey", kind FROM "M_snapshots" WHERE user_id = '<usr_id>';`. Contrôler `GET /api/mon-projet-de-vie/bilans` directement pour distinguer API vs front. |
| `CHUB.CLOTURE.FINALISER` échoue en `409 CLOSING_PREVIEW_STALE` | Une opération a été ajoutée/pointée dans un autre onglet (ou en fond) depuis le chargement de la page Clôture. | Relire `CHUB.CLOTURE.PARCOURS.LIRE` (ou utiliser `error.details.preview.resultCents`), réafficher le nouveau résultat à l'utilisateur et relancer `FINALISER` avec une nouvelle `requestKey`. |
| `CHUB.CLOTURE.DECIDER` renvoie `400 VALIDATION` en reportant une demande de budget à +2 mois | Les décisions de financement (`overrun`/`request`) ne peuvent être reportées qu'au cycle immédiatement suivant (`targets[0]`). | Proposer uniquement `targets[0]` dans le sélecteur de report pour les points de type financement. |
| `CHUB.CLOTURE.FINALISER` renvoie `422 CLOSING_INCOHERENT` sur `integrity` | Un invariant OM/Financement échoue (ou lève une exception pendant la vérification). | Lire `error.details.blocking` pour identifier l'objet défaillant et lancer le diagnostic d'intégrité back-office. |


# Chapitre 11 — Domaine 8 : Patrimoine, Vision, Projection & Objectifs datés `BPM` (15 appels)

> **Périmètre** : `domaine: "patrimoine"` · `acteur: "bpm"` · **8 demandes uniques** (`5 MPV + Astra`, `2 Astra seul`, `1 BO-BPM seul`).
> **Fichiers sources de référence** : `api/src/modules/patrimoine/index.mjs`, `api/src/modules/patrimoine/projection.mjs`, `api/src/modules/patrimoine/objectives.mjs`, `api/src/moteur/m_services/m_simulateur.mjs` (organe `M10b`), `api/src/modules/mon-projet-de-vie/index.mjs` (`updateVision`), `api/src/modules/mon-projet-de-vie/reads.mjs` (`projection`, `events`).

## 11.1 Tenants et aboutissants fonctionnels

Le Domaine 8 gouverne la **trajectoire patrimoniale long terme** (stock, cap d'épargne, projection pluriannuelle et grands objectifs de vie datés) :

1. **Les 3 chiffres patrimoniaux distincts (jamais confondus)** :
   - **Point de départ du cycle (`bpm.patrimoineConstitue`)** : `stockOuverture + resultatsCapitalises - prelevementsAvant` — photographie exacte au dernier jour du cycle précédent, avant tout mouvement du cycle lu (C09).
   - **Patrimoine à date (`bpm.patrimoineDisponible`)** : `stockOuverture + resultatsCapitalises - prelevementsCumules` — inclut les dépenses validées des projets financés sur patrimoine pendant le cycle, **n'inclut JAMAIS le résultat du cycle en cours** (versé uniquement à la clôture).
   - **Patrimoine après clôture (`bpm.patrimoineFinPeriode`)** : `patrimoineConstitue + resultatPeriode - prelevementsProjets`.
2. **Champs figés de point de départ (`M_EXT_G_PointDepartFige`)** :
   - `openingStock` et `openingDate` dans `PT_patrimoines` peuvent être renseignés **une seule fois** lorsqu'ils valent `null`.
   - Une fois posés (même à `0 €`), renvoyer la valeur identique est toléré (no-op), mais **toute modification — y compris la remise à `null` — lève `409 FROZEN_FIELD`**. Seul l'administrateur peut enregistrer une correction tracée dans `PT_corrections` (Réglages › Calculs › Champs figés).
3. **Simulateur patrimonial `M10b` (`m_simulateur.mjs` via `patrimoine/projection.mjs`)** :
   - **Deux familles d'objectifs datés (`PT_life_goals`)** :
     - **Consommateurs (`consumes: true`)** : `etudes`, `achat`, `autre` — déduisent effectivement le montant ajusté de l'inflation du capital à leur date d'échéance.
     - **Réservants (`consumes: false`)** : `retraite`, `securite`, `transmission` — verrouillent une réserve de capital sans la détruire, avec contrôle **LIFO (`recheckReservations()`)** : si un objectif consommateur ultérieur entame le capital sous le seuil réservé, la réservation est rétroactivement marquée **`revised: true`**.
   - **4 statuts de couverture d'objectif** : `funded` (100 % couvert), `partial` (couvert partiellement), `unfunded` (0 % couvert), `outOfHorizon` (date au-delà de l'horizon), ou `unknown` (hypothèses incomplètes).
   - **Bornes & valeurs par défaut strictes** :
     - `horizonYears` : **`1..80` ans** (défaut `20`).
     - `inflationPct` : **`-20..50 %`** (défaut `2 %`).
     - `annualReturnPct` : **`-50..50 %`** (défaut **`null`** — tant que le rendement n'est pas posé, le mode standard retourne `status: 'missing-hypothesis'` sans jamais inventer `0 %` !).

## 11.2 Contexte technique (SQL, organe `M10b` & verrou dual `updateVision`)

- **Tables SQL** : `"PT_patrimoines"`, `"PT_capitalizations"`, `"PT_corrections"`, `"PT_life_goals"`, `"MB_budgets"` (`savingsTargetCents`, `surplusTargetCents`, `surplusPeriods`, `surplusStartKey`), `"CL_bpm_compositions"`.
- **Verrou optimiste double sur `CHUB.VISION.MODIFIER`** : `contexte.expectedRevision` vérifie la révision de **`CL_bpm_compositions`**, et si l'objet optionnel `wealthTarget` est transmis dans `entree`, `wealthTarget.expectedRevision` vérifie séparément la révision de **`PT_patrimoines`** dans la même transaction !
- **Note technique de diagnostic (dette SQL connue)** : dans `api/src/modules/patrimoine/index.mjs:39`, le piston `M_EXT_0_evenements` référence d'anciennes colonnes (`targetDate`, `title`, `status`, `targetCents`) tandis que `objectives.mjs` et `PT_life_goals` stockent `date`, `label`, `removed`, `targetTodayCents`. Les lectures `OBJECTIFS.LISTER`, `OBJECTIFS.PROVISIONS.LIRE` et `PROJECTION.CALCULER` lisent directement les colonnes actuelles de `PT_life_goals` et ne sont pas affectées, mais tout diagnostic touchant `M_EXT_0_evenements` doit tenir compte de cet écart.

## 11.3 Fiches détaillées des 15 appels du Domaine 8

### 11.3.1 `CHUB.PATRIMOINE.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/patrimoine` · Handler : `patrimoine.updatePatrimoine()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_patrimoines.revision`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Objectif patrimonial seul)* : `{ objective: number | null }`.
  - *Var. 2 (Point de départ initial, tant que non figé)* : `{ openingStock?: number | null, openingDate?: 'AAAA-MM-JJ' | null, objective?: number | null }`.
- **Sortie (`donnees`)** : `{ patrimoine, capitalizations[], raw }`.
- **Erreurs exactes** : `400 VALIDATION`, `409 STALE_VERSION`, `409 FROZEN_FIELD` (`openingStock` ou `openingDate` déjà posé et modifié).
- **Exemple concret** :
```json
{
  "demande": "CHUB.PATRIMOINE.MODIFIER",
  "entree": { "objective": 150000 },
  "contexte": { "expectedRevision": 3 }
}
```

### 11.3.2 `CHUB.VISION.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/vision` · Handler : `bpm.updateVision(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`CL_bpm_compositions.revision`) + `entree.wealthTarget.expectedRevision` (`PT_patrimoines.revision`) si `wealthTarget` est fourni.
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Hypothèses de projection)* : `{ horizonYears?: 1..80, annualReturnPct?: -50..50 | null, inflationPct?: -20..50, inflationSource?, contribution?: number | null, contributionCadence?: 'monthly' | 'yearly' }`.
  - *Var. 2 (Objectif d'épargne / excédent)* : `{ savingsTarget?: number | null, surplus?: { target: number (>0), periods: 1..600, startKey: 'AAAA-MM' } | null }`.
  - *Var. 3 (Cap complet atomique)* : combinaison des Var. 1 & 2 + `{ wealthTarget: { expectedRevision: number, objective: number | null } }`.
- **Sortie (`donnees`)** : `{ revision (nouvelle révision de CL_bpm_compositions), vision }`.
- **Erreurs exactes** : `400 VALIDATION` (`horizonYears`, `rate`, `surplus.periods` hors `1..600`, `surplus.target <= 0`), `409 STALE_VERSION` (composition OU patrimoine).
- **Exemple concret** :
```json
{
  "demande": "CHUB.VISION.MODIFIER",
  "entree": {
    "horizonYears": 15,
    "annualReturnPct": 4.5,
    "inflationPct": 2.0,
    "savingsTarget": 500,
    "wealthTarget": { "expectedRevision": 3, "objective": 180000 }
  },
  "contexte": { "expectedRevision": 2 }
}
```

### 11.3.3 `CHUB.PROJECTION.CALCULER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/projection` · Handler : `bpm.reads.projection(ctx, q)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (calcul pur sans écriture).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Projection standard enregistrée)* : `{}`.
  - *Var. 2 (Base objectif d'épargne depuis le dernier cycle clos)* : `{ basis: 'savings-goal' }` *(attention : dans ce mode, le paramètre `contribution` est ignoré !)*.
  - *Var. 3 (Simulation d'hypothèses)* : `{ basis?: 'savings-goal', horizon?: number (silencieusement borné 1..80 !), rate?: -50..50 (400 VALIDATION si hors bornes !), inflation?: -20..50, contribution?: number }`.
  - *Var. 4 (Simulation d'effort supplémentaire)* : `{ ..., extra: number }` (produit `baseline` et `difference[]` année par année).
- **Sortie (`donnees`)** : `{ context, status: 'ok' | 'missing-hypothesis', hypotheses, rows: Array<{ year, n, nominalCents, realCents, reservedCents, priceIndex }>, keyFigures, realReturnPct, annualContributionCents, goals[] (status: funded|partial|unfunded|outOfHorizon|unknown), baseline?, difference[]?, comparison (actif dès closures.length >= 2 : compare à la moyenne réelle des clôtures) }`. Lorsque `patrimoine.actifsActifs = true` et que le profil possède des actifs actifs (Évolution A), chaque ligne de `rows` et `keyFigures` ajoute en plus la série duale actifs + patrimoine total (`assetsValueCents`, `totalNominalCents`, `totalRealCents` et `assetsAtHorizonCents`, `totalNominalAtHorizonCents`, `totalRealAtHorizonCents`).
- **Exemple concret** :
```json
{
  "demande": "CHUB.PROJECTION.CALCULER",
  "entree": { "basis": "savings-goal", "horizon": 20, "rate": 4, "inflation": 2, "extra": 150 }
}
```

### 11.3.4 `CHUB.OBJECTIFS.PROVISIONS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/events` · Handler : `bpm.reads.events(ctx, { periodKey })` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3** : aucune.
- **Entrées (Classe 2) & Variations** : `{}` (à aujourd'hui) ou `{ period: 'AAAA-MM' }` (à la fin de la période).
- **Logique exacte** : filtre les `PT_life_goals` actifs avec `date > asOf`, calcule `futureCostCents` (ajusté de l'inflation), `periodsAvailable` et `provisionPerPeriodCents` (**vaut `null` si `periodsAvailable === 0`**, par ex. un objectif dans le mois courant).
- **Sortie (`donnees`)** : `{ context, rows: Array<{ goalId, label, type, date, targetTodayCents, futureCostCents, periodsAvailable, provisionPerPeriodCents, reason }>, assumptions[] }`. La somme des provisions se lit dans `CHUB.PILOTAGE.DIRECTIVES.LIRE` (`items`, clé `provisions`).
- **Exemple concret** :
```json
{ "demande": "CHUB.OBJECTIFS.PROVISIONS.LIRE", "entree": { "period": "2026-12" } }
```

### 11.3.5 `CHUB.OBJECTIFS.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/goals` · Handler : `bpm.goals(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune · **Ne requiert pas `requireComposition`**.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `Array<{ id, label, type, typeLabel, date, targetTodayCents, revision, ... }>` (objectifs `!removed`, triés par `date ASC`).
- **Exemple concret** :
```json
{ "demande": "CHUB.OBJECTIFS.LISTER", "entree": {} }
```

### 11.3.6 `CHUB.OBJECTIFS.CREER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/goals` · Handler : `bpm.createGoal(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2)** : `{ label: string, type: 'etudes' | 'retraite' | 'achat' | 'securite' | 'transmission' | 'autre', date: 'AAAA-MM-JJ', targetToday: number (> 0) }`.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed: boolean, goal }` *(note mineure : `goal` retourné ici ne porte pas le champ dérivé `typeLabel`, présent uniquement dans `OBJECTIFS.LISTER`)*.
- **Erreurs exactes** : `400 VALIDATION` (`type` inconnu, `targetToday <= 0`, date invalide), `409 IDEMPOTENCY_CONFLICT`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.OBJECTIFS.CREER",
  "entree": { "label": "Apport résidence", "type": "achat", "date": "2030-06-01", "targetToday": 45000 },
  "contexte": { "requestKey": "goal-apport-2030-01" }
}
```

### 11.3.7 `CHUB.OBJECTIFS.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/goals/:id` · Handler : `bpm.updateGoal(ctx, id, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_life_goals.revision`).
- **Entrées (Classe 2)** : `{ id: 'gol_...', label?, type?, date?, targetToday? }`.
- **Sortie (`donnees`)** : `{ goal }`.
- **Erreurs exactes** : `400 VALIDATION`, `404 NOT_FOUND`, `409 STALE_VERSION`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.OBJECTIFS.MODIFIER",
  "entree": { "id": "gol_01J...", "targetToday": 50000 },
  "contexte": { "expectedRevision": 1 }
}
```

### 11.3.8 `CHUB.OBJECTIFS.SUPPRIMER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/goals/:id/remove` · Handler : `bpm.removeGoal(ctx, id, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_life_goals.revision`).
- **Entrées (Classe 2)** : `{ id: 'gol_...' }`.
- **Effet exact** : suppression logique `removed = true` dans `PT_life_goals` (traçabilité OM conservée).
- **Sortie (`donnees`)** : `{ removed: true, goalId }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.OBJECTIFS.SUPPRIMER",
  "entree": { "id": "gol_01J..." },
  "contexte": { "expectedRevision": 2 }
}
```

### 11.3.9 `CHUB.PATRIMOINE.DETAIL.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/patrimoine/detail` · Handler : `bpm.wealthDetail(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Entrées (Classe 2)** : `{}`.
- **Effet exact** : lit `PROC_PT_detail` (`wealthDetail`) et `PROC_PT_actifs` (`assets`) ; sépare **Liquidités**, **Valeur des actifs** (après appréciation/dépréciation signée par type) et **Patrimoine total**.
- **Sortie (`donnees`)** : `{ patrimoineId, actifsActifs, liquiditesCents, activeAssetCount, disposedAssetCount, actifsAcquisitionCents, actifsValeurActuelleCents, actifsEcartValeurCents, actifsPartPatrimoineCents, actifsPartBudgetCents, patrimoineTotalCents, valuationMethod, standardRates, assets[] }`.

### 11.3.10 `CHUB.PATRIMOINE.ACTIFS.LISTER`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/patrimoine/assets` · Handler : `bpm.assets(ctx)` · **Exposition** : `mon-projet-de-vie`.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ actifsActifs, assets[], valuationMethod, standardRates }`.

### 11.3.11 `CHUB.PATRIMOINE.ACTIFS.LIRE`
- **Cible Back-Office** : `GET /api/mon-projet-de-vie/patrimoine/assets/:id` · Handler : `bpm.readAsset(ctx, id)` · **Exposition** : `mon-projet-de-vie`.
- **Entrées (Classe 2)** : `{ id: 'ast_...' }`.
- **Erreurs exactes** : `404 NOT_FOUND`, `422 FORBIDDEN_BY_RULE` (`patrimoine.actifsActifs = false`).
- **Sortie (`donnees`)** : `{ asset }` (avec historique `valuations[]`).

### 11.3.12 `CHUB.PATRIMOINE.ACTIFS.CREER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/patrimoine/assets` · Handler : `bpm.createAsset(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (idempotence).
- **Entrées (Classe 2)** : `{ label, assetType, acquisitionDate, acquisitionValue, patrimoineContribution?, budgetContribution?, annualRatePct?, valuationMethod?, residualValue?, coreProjectId?, budgetId?, costCenterRef?, taskId?, fund?, note? }`.
- **Effet exact** : transaction atomique selon les 3 modes (*patrimoine seul* → `−P` sur `PT_capitalizations` + actif `+P` = opération blanche à `t0` ; *budget seul* → `MQ_operations.assetId` de `B` + actif `+B` ; *mixte* → `−P` + dépense `B` sur l'actif + actif `+(P+B)`).
- **Erreurs exactes** : `400 VALIDATION`, `422 FORBIDDEN_BY_RULE` (`patrimoine.actifsActifs = false`).
- **Sortie (`donnees`)** : `{ replayed, fundingMode, capitalizationId, operationId, asset }`.

### 11.3.13 `CHUB.PATRIMOINE.ACTIFS.MODIFIER`
- **Cible Back-Office** : `PUT /api/mon-projet-de-vie/patrimoine/assets/:id` · Handler : `bpm.updateAsset(ctx, id, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_assets.revision`).
- **Entrées (Classe 2)** : `{ id: 'ast_...', label?, assetType?, annualRatePct?, valuationMethod?, residualValue?, note? }`.
- **Sortie (`donnees`)** : `{ asset }`.

### 11.3.14 `CHUB.PATRIMOINE.ACTIFS.REEVALUER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/revalue` · Handler : `bpm.revalueAsset(ctx, id, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_assets.revision`).
- **Entrées (Classe 2)** : `{ id: 'ast_...', valuationDate, value, note? }`.
- **Effet exact** : insère un point dans `PT_asset_valuations` qui devient la nouvelle base de valorisation ; ne crée jamais de revenu de cycle.
- **Sortie (`donnees`)** : `{ valuationId, asset }`.

### 11.3.15 `CHUB.PATRIMOINE.ACTIFS.CEDER`
- **Cible Back-Office** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/dispose` · Handler : `bpm.disposeAsset(ctx, id, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier **`>= 1`** (`PT_assets.revision`).
- **Entrées (Classe 2)** : `{ id: 'ast_...', disposalDate, disposalValue, note? }`.
- **Effet exact** : passe `PT_assets.status` à `'disposed'` et réintègre `disposalValue` dans les liquidités via `PT_capitalizations` (`sourceKind = 'asset_disposal'`), sans jamais créer de revenu de cycle.
- **Sortie (`donnees`)** : `{ capitalizationId, asset }`.

## 11.4 Diagnostics terrain (Domaine 8)

| Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| --- | --- | --- |
| `CHUB.PROJECTION.CALCULER` renvoie `status: 'missing-hypothesis'` et aucune courbe | `PT_patrimoines.annualReturnPct` est `null` (défaut strict `null ≠ 0`) et aucun `rate` n'est passé en simulation. | Passer `rate` en requête pour simuler, ou enregistrer `annualReturnPct` via `CHUB.VISION.MODIFIER`. |
| Un objectif `securite` ou `retraite` passe `revised: true` dans la projection | Un objectif consommateur (`achat`/`etudes`/`autre`) plus tardif fait passer le capital sous la réserve verrouillée : le passage LIFO `recheckReservations()` révise la réservation. | Comportement financier nominal : augmenter l'effort d'épargne (`extra`) ou repousser l'objectif consommateur. |
| `CHUB.VISION.MODIFIER` renvoie `409 STALE_VERSION` malgré une révision de composition à jour | L'objet `wealthTarget` a été inclus avec une `wealthTarget.expectedRevision` obsolète sur `PT_patrimoines`. | Vérifier `error.details.id` : si `pat_*`, relire la révision de `PT_patrimoines` ; si `cmp_*`, relire celle de `CL_bpm_compositions`. |
| `CHUB.PROJECTION.CALCULER` avec `basis: 'savings-goal'` ignore le champ `contribution` | En mode `savings-goal`, l'apport annuel est forcé depuis l'objectif d'épargne enregistré du budget de vie. | Omettre `basis` pour simuler une `contribution` libre, ou utiliser `extra` pour tester un surplus par rapport à l'objectif. |

---

# Chapitre 12 — Domaine 9 : Projets de la vie, Tâches & Financement `BPM` (20 appels)

> **Périmètre** : `domaine: "projets"` · `acteur: "bpm"` · **20 demandes uniques** (`18 MPV + Astra`, `2 BO-BPM seul`) — le plus vaste domaine de `BPM`.
> **Fichiers sources de référence** : `api/src/modules/mon-projet-de-vie/projects.mjs`, `api/src/modules/mon-projet-de-vie/project-figures.mjs`, `api/src/modules/financement/index.mjs`, `f_moteur/api/f_decisions/f_decisions.mjs`, `api/src/modules/budget/funding.mjs`, `base-de-donnees/objets/10-financement-fn.sql` (`PROC_FN_enveloppes`, `PROC_FN_ventilations`, `PROC_FN_abandon`, `PROC_FN_reglements`).

## 12.1 Tenants et aboutissants fonctionnels

Le Domaine 9 implémente l'intégralité du **système de financement des projets de la vie** ([`docs/FINANCEMENT-PROJETS.md`](../FINANCEMENT-PROJETS.md), [`docs/COMPTABILITE-PROJET-DE-VIE.md`](../COMPTABILITE-PROJET-DE-VIE.md)). Six principes fondateurs non négociables gouvernent les 20 appels :

1. **Principe fondateur absolu : une réservation n'est JAMAIS un flux financier** :
   - Attribuer une enveloppe (`M_envelopes`), ventiler une part à une tâche (`MP_tasks.allocatedShareCents / FN_res_ventilations`), approuver un dépassement (`M_envelope_overruns`), ou facturer des dépassements (`DEPASSEMENTS.FACTURER`) **ne créent jamais aucun flux bancaire et ne changent jamais `bpm.resultatPeriode` ni `bpm.patrimoineDisponible`**.
   - Seules les **opérations réglées et validées sur les tâches** (`MQ_operations` `status = 'realized'`) pèsent sur le cycle (si `fundingSource = 'cycle'`) ou sur le patrimoine (si `fundingSource = 'patrimoine'`), à leur **`accountingDate`**.
2. **Séparation stricte entre valorisation temps (reste budgétaire tâche) et trésorerie achats (`budgetGaugeCents`)** :
   - Le **reste budgétaire de tâche** calculé par `FN_envelope_rules` (`taskCostMode`) dépend **UNIQUEMENT du temps** (`'time-left'` → `part * (1 - spentHours / plannedHours)` ; `'time-spent'` → `hourlyRate * spentHours`), **JAMAIS des achats validés**.
   - La **jauge trésorerie** `MP_tasks.budgetGaugeCents = allocatedShareCents` moins le payé net de la tâche est **non bornée** : elle peut devenir **négative** si une tâche dépasse sa part avec autorisation.
3. **Régime d'autorisation par tâche (`FN_envelope_rules.taskFundingRequired`)** :
   - **`true`** lors d'une création via `CHUB.PROJETS.CREER` (chaque dépense sur tâche doit être couverte par une part ou autorisée via `fund: true`).
   - **`false`** lors d'une adoption (`CHUB.PROJETS.ADOPTER_NOYAU`) ou d'une création via `CHUB.PROJETS.BRANCHE_VIE.CREER` !
4. **Verrouillage de la source de financement (`fundingSourceLocked`)** :
   - Tant qu'un projet est hors régime ou n'a aucune dépense réglée (`!hasPaid`), sa `fundingSource` (`'cycle'` ↔ `'patrimoine'`) peut être basculée librement via `CHUB.PROJET.ENVELOPPE.ALLOUER`.
   - Dès la première dépense réglée en régime d'enveloppe (`regime && hasPaid`), la source est **irrévocablement verrouillée** (`422 FORBIDDEN_BY_RULE`).
5. **Cycles de vie croisés Demandes de tâche ↔ Dépassements d'enveloppe** :
   - Une demande de budget de tâche (`M_envelope_requests`) passe par `pending` → `approved` | `refused` | `cancelled`, avec état intermédiaire **`awaiting-life`** lorsque son approbation excède le plafond disponible de l'enveloppe (un dépassement `M_envelope_overruns` `reason = 'ventilation'` est alors créé automatiquement et lié via `overrunId`).
   - Quand le budget de vie approuve le dépassement (`DEPASSEMENT.DECIDER`), la demande en `awaiting-life` est automatiquement approuvée — **sauf si d'autres parts ont changé entre-temps** au point que le nouveau plafond ne suffit toujours pas : le dépassement reste `'approved'`, et la demande **revient à `'pending'` (`overrunId: null`) avec un message `notice`** !
6. **Hooks et gardes moteur `M_EXT_*`** :
   - **`M_EXT_H_RetourTacheTerminee`** : lorsqu'une tâche passe à `status = 'done'`, tout retour financier configuré dans `M_envelope_returns` se déclenche automatiquement en opération/récurrence de revenu sur le budget de vie (`entryId` renseigné, retour verrouillé).
   - **`M_EXT_G_DeplacementTacheFinancee`** : interdit de déplacer (`projectId`) une tâche qui porte déjà une part, une demande ouverte ou des dépenses financées.

```mermaid
flowchart LR
  ENV["M_envelopes\n(Enveloppe projet · cycle | patrimoine)"] -->|"CHUB.TACHE.PART.DEFINIR"| PART["Part tâche\n(MP_tasks.allocatedShareCents / FN_res_ventilations)"]
  REQ["M_envelope_requests\n(pending -> awaiting-life -> approved)"] -->|"Approbation > dispo"| OVR["M_envelope_overruns\n(pending -> approved -> billed)"]
  OVR -->|"DEPASSEMENT.DECIDER (approve)"| REQ
  OVR -->|"DEPASSEMENTS.FACTURER (0 flux)"| ENV
  PART -->|"ENTREE.CREER / REGLER\n(realized · accountingDate)"| FLUX["Impact réel Cycle ou Patrimoine"]
  RET["M_envelope_returns"] -->|"Task status = done\n(M_EXT_H_RetourTacheTerminee)"| REV["Revenu sur Budget de vie"]
```

## 12.2 Contexte technique : tables `M_`/`FN_`, alias de chemin & carte des `expectedRevision`

- **Tables SQL** :
  - Moteur `M_` : `"M_envelopes"`, `"M_envelope_overruns"`, `"M_envelope_requests"`, `"M_envelope_returns"`, `"M_envelope_abandonments"`.
  - Détail & caches N2 `FN_` : `"FN_envelope_rules"` (`taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`), `"FN_res_enveloppes"`, `"FN_res_ventilations"`, `"FN_res_abandon"`, `"FN_res_reglements"`.
  - Noyau & Budget : `"MP_core_projects"`, `"MP_tasks"`, `"MB_budgets"`, `"MQ_operations"`, `"MB_recurrences"`.
- **Carte complète des `expectedRevision` (CRITIQUE — évite 90 % des `409 STALE_VERSION`)** :

| Entité propriétaire de `expectedRevision` | Appels CHUB concernés |
| --- | --- |
| **`MB_budgets.revision`** (budget du projet) | `ENVELOPPE.ALLOUER`, `REGLES_COUT.MODIFIER`, `PART.DEFINIR`, `PART.LIBERER`, `RETOUR.CONFIGURER`, `ABANDONNER`, `REPRENDRE` |
| **`M_envelope_requests.revision`** *(+ **`expectedBudgetRevision`** sur `MB_budgets` quand `decision === 'approve'` !)* | `TACHE.BUDGET.DECIDER` |
| **`M_envelope_overruns.revision`** | `DEPASSEMENT.DECIDER` |

- **Alias de paramètres de chemin acceptés par `CHUB` (`aliasParams`)** :
  - `CHUB.PROJETS.DETAIL.LIRE` : `coreProjectId` (ou `id`).
  - Les 8 appels sur `/api/mon-projet-de-vie/project-budgets/:id/...` : `budgetId` (ou `id`).
  - `CHUB.TACHE.BUDGET.DECIDER` : `requestId` (ou `id`).
  - `CHUB.PROJET.DEPASSEMENT.DECIDER` : `overrunId` (ou `id`).

## 12.3 Fiches détaillées des 20 appels du Domaine 9

### 12.3.1 `CHUB.PROJETS.VUE_ENSEMBLE.LIRE`
- **Cible** : `GET /api/mon-projet-de-vie/projects` · Handler : `bpm.projects.overview(ctx)` · **Exposition** : `mon-projet-de-vie` · **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ context, lifeProject, life: { budgetId, projectCount, fundedCount, deficitCount, allocatedCents, sharesCents, availableCents, approvedOverrunCents, paidCents, periodPaidCents, remainingCents, billableCents, billable[], pendingRequests[], taskRequests[], nextBillingDate }, projects: Array<{ project, budget, view, role, pathways, enrichment }>, candidates: Array<CoreProject> (projets noyau non encore rattachés à un budget) }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJETS.VUE_ENSEMBLE.LIRE", "entree": {} }`

### 12.3.2 `CHUB.PROJETS.CREER`
- **Cible** : `POST /api/mon-projet-de-vie/projects` · Handler : `bpm.projects.createProject(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Minimal hors régime d'enveloppe)* : `{ title: string, description?, priority?, startDate?, dueDate? }` (`amount` omis ou `null` = hors régime OK ; **`amount: 0` est rejeté en `422 FORBIDDEN_BY_RULE`** !).
  - *Var. 2 (Avec enveloppe & source)* : `{ ..., amount: number (> 0), fundingSource?: 'cycle' | 'patrimoine' (défaut 'cycle') }`.
  - *Var. 3 (Avec règles coût tâches, caractère essentiel & nature)* : `{ ..., taskCostMode?: 'time-left' | 'time-spent', hourlyRate?: number | null, essential?: boolean, projectKind?: 'consumption' | 'investment' }` *(`projectKind: 'investment'` exige `financement.modeInvestissementActif = true` dans `/admin/Financement` — Évolution A)*.
- **Effet exact** : crée atomiquement `MP_core_projects` + `M_envelopes` + `FN_envelope_rules` (`taskFundingRequired: true` !) + `MB_budgets` (`role = 'standard'`).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed: true`) · `{ replayed, coreProjectId, budgetId, detail: BpmProjectDetail }`.
- **Exemple concret** :
```json
{
  "demande": "CHUB.PROJETS.CREER",
  "entree": { "title": "Rénovation cuisine", "amount": 6000, "fundingSource": "patrimoine", "essential": true },
  "contexte": { "requestKey": "proj-cuisine-2026-12" }
}
```

### 12.3.3 `CHUB.PROJETS.ADOPTER_NOYAU`
- **Cible** : `POST /api/mon-projet-de-vie/projects/adopt` · Handler : `bpm.projects.adoptProject(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** : `{ coreProjectId: 'prj_...' }` ou `{ coreProjectId: 'prj_...', name: string }`.
- **Règles exactes** : crée un `MB_budgets` standard avec **`taskFundingRequired: false`** ; refuse d'adopter la racine vie ou la racine patrimoine (`422 FORBIDDEN_BY_RULE`) ou un projet déjà adopté (`409 UNIQUENESS_VIOLATION`).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed`) · `{ replayed, budgetId, detail }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJETS.ADOPTER_NOYAU", "entree": { "coreProjectId": "prj_01J...", "name": "Projet Jardin" }, "contexte": { "requestKey": "adopt-jardin-01" } }`

### 12.3.4 `CHUB.PROJETS.DETAIL.LIRE`
- **Cible** : `GET /api/mon-projet-de-vie/projects/:id` (`aliasParams: { id: 'coreProjectId' }`) · Handler : `bpm.projects.projectDetail(ctx, id)` · **Exposition** : `mon-projet-de-vie` · **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{ coreProjectId: 'prj_...' }` *(accepte aussi bien un projet standard que la racine vie `comp.coreProjectId` !)*.
- **Sortie (`donnees`)** : `{ context, role, project, budget (enveloppe et règles comprises), tasks[], attachable[] (tâches rattachables), overruns[], requests[], charges[] (fenêtre [-365j, +365j], remboursements marqués refund: true), checks[] (11 contrôles de cohérence), abandon (ce qu'un abandon changerait, ou null), life }`. Les restitutions sont dans `budget.returns`.
- **Erreurs exactes** : `404 NOT_FOUND` (projet inconnu ou hors partition).
- **Exemple concret** : `{ "demande": "CHUB.PROJETS.DETAIL.LIRE", "entree": { "coreProjectId": "prj_01J..." } }`

### 12.3.5 `CHUB.PROJETS.BRANCHES_VIE.LISTER`
- **Cible** : `GET /api/mon-projet-de-vie/life-projects` · Handler : `bpm.lifeProjects(ctx)` · **Exposition** : `mon-projet-de-vie-bo` · **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : vue allégée des budgets standards enfants de la composition BPM : `Array<{ budgetId, coreProjectId, name, project, view }>`.
- **Exemple concret** : `{ "demande": "CHUB.PROJETS.BRANCHES_VIE.LISTER", "entree": {} }`

### 12.3.6 `CHUB.PROJETS.BRANCHE_VIE.CREER`
- **Cible** : `POST /api/mon-projet-de-vie/life-projects` · Handler : `bpm.createLifeProject(ctx, body)` · **Exposition** : `mon-projet-de-vie-bo`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2)** : `{ name?, project?: { title?, description?, priority?, startDate?, dueDate? }, tasks: Array<{ title, description?, plannedHours? }> }`.
- **Contraintes exactes** : `tasks.length >= 1` obligatoire, **`tasks[i].projectId` interdit (`400 VALIDATION`)**, n'accepte ni `amount` ni `fundingSource`, provisionne avec **`taskFundingRequired: false`**.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed`) · `{ replayed, coreProjectId, budgetId, taskIds[] }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJETS.BRANCHE_VIE.CREER", "entree": { "name": "Vacances été", "tasks": [{ "title": "Réserver billets" }] }, "contexte": { "requestKey": "branch-vac-2027" } }`

### 12.3.7 `CHUB.TACHES.VUE_ENSEMBLE.LIRE`
- **Cible** : `GET /api/mon-projet-de-vie/tasks` · Handler : `bpm.projects.tasksOverview(ctx)` · **Exposition** : `mon-projet-de-vie` · **Classe 3** : aucune.
- **Entrées (Classe 2)** : `{}`.
- **Sortie (`donnees`)** : `{ context, tasks[] (chaque tâche avec TaskBudget : part, engagé, payé, jauge temps & argent, retour, demande), attachable[] (tâches libres sans projet) }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHES.VUE_ENSEMBLE.LIRE", "entree": {} }`

### 12.3.8 `CHUB.TACHES.CREER`
- **Cible** : `POST /api/mon-projet-de-vie/tasks` · Handler : `bpm.projects.createTask(ctx, body)` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Rattachée à un projet standard actif)* : `{ title: string, projectId: 'prj_...', description?, status?, plannedHours?, spentHours?, startDate?, dueDate? }`.
  - *Var. 2 (Tâche libre)* : `{ title: string, projectId?: null, ... }`.
- **Validations exactes** : si `projectId` fourni, rejette la racine vie (`422 FORBIDDEN_BY_RULE`) et tout projet abandonné (`422 FORBIDDEN_BY_RULE`).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed`) · `{ replayed, task }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHES.CREER", "entree": { "title": "Poser le carrelage", "projectId": "prj_01J...", "plannedHours": 16 }, "contexte": { "requestKey": "task-carrelage-01" } }`

### 12.3.9 `CHUB.PROJET.ENVELOPPE.ALLOUER`
- **Cible** : `PUT /api/mon-projet-de-vie/project-budgets/:id/allocation` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.allocate()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2) & Variations** : `{ budgetId, amount: number }`, `{ budgetId, amount: number, fundingSource: 'cycle' | 'patrimoine' }`, ou avec étalement multi-cycles `{ ..., spread: { periods, startKey?, perPeriod? } | null }` *(exige `financement.etalementActif = true` dans `/admin/Financement` — Évolution C)*.
- **Gardes stricts vérifiés** :
  - Refuse `amount === 0` lors de la première allocation (`422 FORBIDDEN_BY_RULE`).
  - Refuse de changer `fundingSource` dès que `fundingSourceLocked` (`regime && hasPaid` → `422 FORBIDDEN_BY_RULE`).
  - Refuse de réduire l'enveloppe sous `billedOverrunCents`, sous `sharesCents` (somme des parts accordées) ou sous `paidCents` (`422 FORBIDDEN_BY_RULE`).
- **Sortie (`donnees`)** : `BpmProjectDetail` complet.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.ENVELOPPE.ALLOUER", "entree": { "budgetId": "bdg_proj_01", "amount": 7500, "fundingSource": "patrimoine" }, "contexte": { "expectedRevision": 2 } }`

### 12.3.10 `CHUB.PROJET.REGLES_COUT.MODIFIER`
- **Cible** : `PUT /api/mon-projet-de-vie/project-budgets/:id/task-cost` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.setTaskCost()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2)** : `{ budgetId, mode?: 'time-left' | 'time-spent', hourlyRate?: number | null, essential?: boolean, projectKind?: 'consumption' | 'investment' }` — **exige au moins 1 champ** (`400 VALIDATION` si aucun fourni ; `projectKind: 'investment'` exige `financement.modeInvestissementActif = true`).
- **Effet SQL** : écrit dans **`FN_envelope_rules`** via `PROC_FN_envelope_rules` (invalidation `M_versions` O(1) de `PROC_FN_ventilations`) sans toucher `M_envelopes`.
- **Sortie (`donnees`)** : `BpmProjectDetail`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.REGLES_COUT.MODIFIER", "entree": { "budgetId": "bdg_proj_01", "mode": "time-spent", "hourlyRate": 35, "essential": false }, "contexte": { "expectedRevision": 3 } }`

### 12.3.11 `CHUB.TACHE.PART.DEFINIR`
- **Cible** : `PUT /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.setTaskShare()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Allouer / ajuster)* : `{ budgetId, taskId, amount: number (> 0) }`.
  - *Var. 2 (Retirer la part)* : `{ budgetId, taskId, amount: null }`.
  - *Var. 3 (Au-delà de l'enveloppe avec dépassement immédiat)* : `{ budgetId, taskId, amount: number, authorizeOverrun: true, note?: string }`.
- **Gardes exacts** :
  - Refuse `< paidCents` (`422 FORBIDDEN_BY_RULE`).
  - Si la nouvelle somme des parts excède le plafond d'enveloppe (`ceilingCents`) : sans `authorizeOverrun`, lève **`422 OVERRUN_AUTHORIZATION_REQUIRED`** (`details: { reason: 'ventilation', overrunCents }`) ; avec `authorizeOverrun: true`, crée et approuve le dépassement atomiquement — **échoue en `409 UNIQUENESS_VIOLATION` si un dépassement `pending` existe déjà sur cette enveloppe !**
- **Sortie (`donnees`)** : `BpmProjectDetail & { overrunCents: number }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHE.PART.DEFINIR", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_01", "amount": 1200, "authorizeOverrun": true, "note": "Surcoût matériau" }, "contexte": { "expectedRevision": 4 } }`

### 12.3.12 `CHUB.TACHE.PART.LIBERER`
- **Cible** : `POST /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.releaseTaskShare()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2)** : `{ budgetId, taskId }`.
- **Préconditions strictes** : `task.status === 'done'`, aucune opération `planned` ouverte (`openCents === 0`), et reliquat strictement positif (`unusedCents > 0`) — sinon `422 FORBIDDEN_BY_RULE`.
- **Effet exact** : ramène la part de la tâche à `paidCents || null` (restituant le reste à l'enveloppe disponible).
- **Sortie (`donnees`)** : `BpmProjectDetail`.
- **Exemple concret** : `{ "demande": "CHUB.TACHE.PART.LIBERER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_01" }, "contexte": { "expectedRevision": 5 } }`

### 12.3.13 `CHUB.TACHE.RETOUR.CONFIGURER`
- **Cible** : `PUT /api/mon-projet-de-vie/project-budgets/:id/returns/:taskId` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.setTaskReturn()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (Définir / modifier)* : `{ budgetId, taskId, amount: number (> 0), label?, cadence?: 'once' | 'weekly' | 'monthly' | 'yearly' }`.
  - *Var. 2 (Supprimer)* : `{ budgetId, taskId, amount: null }`.
- **Mécanique de déclenchement exacte** :
  - Verrouillé (`422 FORBIDDEN_BY_RULE`) dès que `entryId != null` (déjà déclenché).
  - **Si la tâche est DÉJÀ `status === 'done'`** au moment de l'appel, le retour se déclenche **IMMÉDIATEMENT dans la même transaction** (crée le revenu sur le budget de vie et remplit `effects[]`) ; sinon il reste programmé dans `M_envelope_returns` et sera déclenché plus tard par le hook `M_EXT_H_RetourTacheTerminee`.
- **Sortie (`donnees`)** : `BpmProjectDetail & { effects[] }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHE.RETOUR.CONFIGURER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_02", "amount": 400, "label": "Revente ancien four", "cadence": "once" }, "contexte": { "expectedRevision": 5 } }`

### 12.3.14 `CHUB.TACHE.BUDGET.DEMANDER`
- **Cible** : `POST /api/mon-projet-de-vie/project-budgets/:id/requests/:taskId` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.requestTaskBudget()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2)** : `{ budgetId, taskId, amount: number (> 0), note?: string }`.
- **Règles exactes** :
  - Applique **`ONE_ACCORD_PER_TASK` (`422 FORBIDDEN_BY_RULE`)** : si la tâche a déjà une part allouée, il faut d'abord retirer ou ajuster cette part via `PART.DEFINIR`.
  - Au plus **1 demande ouverte** par tâche (`409 UNIQUENESS_VIOLATION`).
  - **Autorisée même avant l'allocation d'une enveloppe** sur le projet.
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed`) · `{ replayed, requestId, request }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHE.BUDGET.DEMANDER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_03", "amount": 850, "note": "Devis plombier" }, "contexte": { "requestKey": "req-plombier-01" } }`

### 12.3.15 `CHUB.TACHE.BUDGET.DECIDER`
- **Cible** : `POST /api/mon-projet-de-vie/task-budget-requests/:id/decision` (`aliasParams: { id: 'requestId' }`) · Handler : `bpm.projects.decideTaskBudget()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise — DOUBLE RÉVISION POSSIBLE** :
  - `expectedRevision` entier `>= 1` (**`M_envelope_requests.revision`**) toujours requis.
  - **`expectedBudgetRevision`** (**`MB_budgets.revision`**) requis/vérifié lorsque **`decision === 'approve'`** !
- **Entrées (Classe 2) & Variations** : `{ requestId, decision: 'approve' | 'refuse' | 'cancel', note? }` (+ `expectedBudgetRevision?` en `contexte` ou `entree` si `'approve'`).
- **Cinématique exacte** :
  - `approve` : si `over <= 0`, passe `'approved'` et crée la part de tâche ; si `over > 0`, crée automatiquement un dépassement `M_envelope_overruns` (`reason: 'ventilation'`, `status: 'pending'`) et passe la demande en **`'awaiting-life'`** !
  - `refuse` / `cancel` : **fonctionne même depuis `'awaiting-life'`** et refuse automatiquement le dépassement `pending` lié.
- **Sortie (`donnees`)** : `{ request, detail }`.
- **Exemple concret** : `{ "demande": "CHUB.TACHE.BUDGET.DECIDER", "entree": { "requestId": "req_01J...", "decision": "approve", "expectedBudgetRevision": 6 }, "contexte": { "expectedRevision": 1 } }`

### 12.3.16 `CHUB.PROJET.DEPASSEMENT.DEMANDER`
- **Cible** : `POST /api/mon-projet-de-vie/project-budgets/:id/overruns` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.requestOverrun()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `requestKey` (`8..200` chars, `idempotence: true`).
- **Entrées (Classe 2) & Variations** :
  - *Var. 1 (En attente d'arbitrage)* : `{ budgetId, reason: 'ventilation' | 'reglement', amount: number (> 0), taskId?: string | null, note?: string }`.
  - *Var. 2 (Approbation immédiate)* : `{ ..., approve: true }` (calcule immédiatement `billingDate = period.end`).
- **Garde exact** : au maximum **1 dépassement `pending` par enveloppe** (`409 UNIQUENESS_VIOLATION` sinon).
- **Sortie (`donnees`)** : HTTP `201 Created` (`200 OK` si `replayed`) · `{ replayed, overrun, detail }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.DEPASSEMENT.DEMANDER", "entree": { "budgetId": "bdg_proj_01", "reason": "ventilation", "amount": 500, "approve": true, "note": "Rallonge validée" }, "contexte": { "requestKey": "ovr-cuisine-500" } }`

### 12.3.17 `CHUB.PROJET.DEPASSEMENT.DECIDER`
- **Cible** : `POST /api/mon-projet-de-vie/overruns/:id/decision` (`aliasParams: { id: 'overrunId' }`) · Handler : `bpm.projects.decideOverrun()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`M_envelope_overruns.revision`**).
- **Entrées (Classe 2) & Variations** : `{ overrunId, decision: 'approve' | 'refuse', note? }` (**UNIQUEMENT `'approve'` ou `'refuse'` — `'cancel'` est rejeté `400 VALIDATION` !**).
- **Cas limite crucial en cas de concurrence sur `approve`** : si une demande de tâche liée était en `'awaiting-life'` et que d'autres parts ont entre-temps réduit le disponible si bien que `over > 0` subsiste même après hausse du plafond, le dépassement reste `'approved'`, et la demande de tâche **rebasculera en `'pending'` (`overrunId: null`) avec un champ `notice` explicatif** dans la réponse !
- **Sortie (`donnees`)** : `{ overrun, notice, detail }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.DEPASSEMENT.DECIDER", "entree": { "overrunId": "ovr_01J...", "decision": "approve" }, "contexte": { "expectedRevision": 1 } }`

### 12.3.18 `CHUB.PROJET.DEPASSEMENTS.FACTURER`
- **Cible** : `POST /api/mon-projet-de-vie/overruns/bill` · Handler : `bpm.projects.billOverruns()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3** : aucune (`idempotence: false`, `revision: false`).
- **Entrées (Classe 2) & Variations** : `{}` (tous les projets éligibles) ou `{ budgetId: 'bdg_...' }`.
- **Règle d'échéance exacte** : ne facture que les dépassements `'approved'` dont `!billingDate || billingDate <= today()`. Si aucun dépassement n'est échu (tous ont `billingDate > today()`), renvoie **`422 FORBIDDEN_BY_RULE`** avec **`details.nextBillingDate`**.
- **Effet exact** : passe les dépassements échus à `'billed'` et les consolide dans `M_envelopes.amountCents` avec **zéro flux financier**.
- **Sortie (`donnees`)** : HTTP `200 OK` · `{ replayed, projects: Array<{ budgetId, coreProjectId, name, allocationCents, billedOverrunCents, checks[] }> }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.DEPASSEMENTS.FACTURER", "entree": { "budgetId": "bdg_proj_01" } }`

### 12.3.19 `CHUB.PROJET.ABANDONNER`
- **Cible** : `POST /api/mon-projet-de-vie/project-budgets/:id/abandon` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.abandonProject()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2) & Variations** : `{ budgetId }` ou `{ budgetId, reason: string }`.
- **Plan atomique en 8 étapes calculé par SQL `FUNC_FN_abandon`** :
  1. Réduit ou annule chronologiquement les dépassements `'approved'` non nécessaires au réglé.
  2. Refuse tous les dépassements `'pending'`.
  3. Annule toutes les demandes de tâche ouvertes (`M_envelope_requests`).
  4. Annule les retours non déclenchés (`M_envelope_returns`).
  5. Annule toutes les opérations `'planned'` du projet.
  6. Tronque les récurrences actives du projet à la date du dernier règlement.
  7. Ramène `M_envelopes.amountCents` au strict réglé et enregistre la traçabilité dans **`M_envelope_abandonments`** (`M_PROC_envelope_abandonments`).
  8. Passe `M_envelopes.status = 'abandoned'` et verrouille le projet aux nouvelles écritures et tâches.
- **Sortie (`donnees`)** : `{ abandonment, detail }`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.ABANDONNER", "entree": { "budgetId": "bdg_proj_01", "reason": "Projet reporté sine die" }, "contexte": { "expectedRevision": 8 } }`

### 12.3.20 `CHUB.PROJET.REPRENDRE`
- **Cible** : `POST /api/mon-projet-de-vie/project-budgets/:id/resume` (`aliasParams: { id: 'budgetId' }`) · Handler : `bpm.projects.resumeProject()` · **Exposition** : `mon-projet-de-vie`.
- **Classe 3 requise** : `expectedRevision` entier `>= 1` (**`MB_budgets.revision`**).
- **Entrées (Classe 2)** : `{ budgetId }`.
- **Comportement exact** : repasse `M_envelopes.status` de `'abandoned'` à `'active'` et rouvre le projet aux écritures — **ne restaure PAS** l'ancienne enveloppe, les anciennes parts ni les opérations/récurrences annulées lors de l'abandon (l'utilisateur réalloue proprement ce dont il a besoin).
- **Sortie (`donnees`)** : `BpmProjectDetail`.
- **Exemple concret** : `{ "demande": "CHUB.PROJET.REPRENDRE", "entree": { "budgetId": "bdg_proj_01" }, "contexte": { "expectedRevision": 9 } }`

## 12.4 Diagnostics terrain (Domaine 9)

| # | Symptôme réel | Cause exacte | Contrôle SQL / Résolution |
| ---: | --- | --- | --- |
| 1 | `CHUB.TACHE.PART.DEFINIR` (`authorizeOverrun: true`) ou `DEPASSEMENT.DEMANDER` échoue en `409 UNIQUENESS_VIOLATION` | Un dépassement en statut `'pending'` existe déjà sur cette enveloppe (limite stricte : 1 pending par projet). | Vérifier `SELECT id, status, "amountCents", reason FROM "M_envelope_overruns" WHERE "budgetId" = '<bdg_id>';` et arbitrer via `DEPASSEMENT.DECIDER`. |
| 2 | `CHUB.PROJET.ENVELOPPE.ALLOUER` refuse de basculer `cycle` ↔ `patrimoine` (`422 FORBIDDEN_BY_RULE`) | `fundingSourceLocked` est actif : au moins une dépense est déjà réglée en régime d'enveloppe sur ce projet. | Impossible de changer la source d'un projet déjà entamé : créer un nouveau projet sur l'autre source ou abandonner celui-ci. |
| 3 | `CHUB.TACHE.BUDGET.DECIDER` (`decision: 'approve'`) renvoie `409 STALE_VERSION` malgré la bonne `expectedRevision` de la demande | `expectedBudgetRevision` (révision de `MB_budgets`) est manquant ou obsolète. | Transmettre les deux révisions : `contexte.expectedRevision` (de la demande) et `entree.expectedBudgetRevision` (du budget projet). |
| 4 | Le reste budgétaire d'une tâche ne baisse pas après l'enregistrement d'un achat | Par contrat, le reste budgétaire dépend **uniquement du temps (`plannedHours`/`spentHours`)** ; les achats font baisser la **jauge trésorerie (`budgetGaugeCents`)**. | Distinguer dans l'UI la jauge achats (`budgetGaugeCents`, qui peut devenir négative) et la valorisation temps (`FN_envelope_rules`). |
| 5 | `CHUB.TACHE.BUDGET.DEMANDER` renvoie `422 FORBIDDEN_BY_RULE` (`ONE_ACCORD_PER_TASK`) | La tâche possède déjà une part allouée (`allocatedShareCents > 0`). | Utiliser `CHUB.TACHE.PART.DEFINIR` pour ajuster la part (ou la retirer à `null` avant une nouvelle demande). |
| 6 | `CHUB.PROJET.DEPASSEMENTS.FACTURER` renvoie `422 FORBIDDEN_BY_RULE` alors qu'un dépassement est `'approved'` | Sa `billingDate` (fin du cycle en cours) est encore dans le futur (`billingDate > today()`). | Lire `error.details.nextBillingDate` et afficher la date à laquelle la facturation sera possible. |
| 7 | `CHUB.TACHE.RETOUR.CONFIGURER` déclenche immédiatement un revenu dans le budget de vie | La tâche ciblée était déjà en statut `'done'` : le back-office applique le retour dans la même transaction (`effects[]`). | Comportement nominal ; vérifier `donnees.effects` pour informer l'utilisateur que le revenu a déjà été inscrit. |
| 8 | Impossible de déplacer une tâche vers un autre projet (`CHUB.NOYAU.TACHES.MODIFIER` → cible interne `PUT /api/tasks/:id` → `422`) | Le garde moteur `M_EXT_G_DeplacementTacheFinancee` bloque tout changement de `projectId` tant que la tâche porte une part, une demande ouverte ou des dépenses réglées. | Retirer la part (`PART.DEFINIR` à `null`) et/ou clore la demande avant de déplacer la tâche (impossible si des achats sont déjà réglés). |


---

> **Périmètre** : le catalogue exécutable `CHUB_CATALOGUE` (`api/src/produit/chub-catalogue.mjs`) couvre **563 demandes au catalogue** (100 % des **304 routes modules** `N0`–`N3` Jambe 1 — 547 routes applicatives Bi-Jambe avec la Jambe 2 — + **14 cibles HTTP** spéciales + **2 alias** à clé fixe) sur 3 transports (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`), avec **fermeture complète des routes HTTP directes en exploitation (`404 horsChub: true`)**. Les **94 fiches ci-dessous** conservent l'inventaire détaillé du cœur `BPM` (`N3`) et de la sélection d'interface (`Domaine 0`). Les **469 demandes transverses** (`N0`–`N2`, autres apps `N3` et Jambe 2) sont générées mécaniquement dans `web/src/app/chub/chub-contrats.gen.ts` (`npm run chub:contrats`) et vérifiées par la porte CI bloquante `npm run controle:chub -- --verifier`.

# Annexe 1 — Tableau Synthétique Complet du Contrat d'Interface `CHUB` (94 appels cœur BPM & exemples concrets)

> **Règle de lecture** : cette annexe absorbe et enrichit l'ancien document `CONTRAT-INTERFACE-CHUB.md`. Elle présente en un seul endroit les **94 demandes du cœur `BPM`** (`3 CHUB.INTERFACE.*` + **91 routes `BPM` N3**) réparties par domaine. Pour chaque ligne, la **colonne 2** donne à la fois l'**appel générique** (`CHUB → Back-Office`) **et un ou plusieurs exemples concrets significatifs** d'invocation via `POST /api/chub/demande`. Pour le détail intégral des entrées/sorties, validations, effets de bord et diagnostics d'incident, se reporter au chapitre correspondant (Chapitres 3 à 12).

## Synthèse chiffrée des 94 demandes du cœur `BPM`

| Domaine `CHUB` | Chapitre | Total appels | `chub` | `mon-projet-de-vie` | `astra` | `mon-projet-de-vie-bo` |
| --- | :---: | ---: | ---: | ---: | ---: | ---: |
| 0. Branchement & Coquille neutre (`CHUB.INTERFACE.*`) | [Ch. 3](#chapitre-3--domaine-0--branchement-dinterface-coquille-neutre--débranchement-3-appels) | **3** | 3 | 0 | 0 | 0 |
| 1. Initialisation, Préparation & Composition (`BPM`) | [Ch. 4](#chapitre-4--domaine-1--initialisation-préparation--composition-bpm-4-appels) | **4** | 0 | 1 | 0 | 3 |
| 2. Cycle, Horloge & Périodes (`BPM`) | [Ch. 5](#chapitre-5--domaine-2--cycle-horloge--périodes-bpm-5-appels) | **5** | 0 | 2 | 0 | 3 |
| 3. Pilotage, Tableau de bord, Chiffres & Météo (`BPM`) | [Ch. 6](#chapitre-6--domaine-3--pilotage-tableau-de-bord-chiffres--météo-bpm-8-appels--38-métriques--25-variables) | **8** | 0 | 7 | 0 | 1 |
| 4. Mouvements, Registre, Échéances & Budget type (`BPM`) | [Ch. 7](#chapitre-7--domaine-4--mouvements-registre-échéances--budget-type-bpm-11-appels) | **11** | 0 | 8 | 0 | 3 |
| 5. Saisie & Cycle de vie Opérations / Récurrences (`BPM`) | [Ch. 8](#chapitre-8--domaine-5--saisie--cycle-de-vie-des-opérations-et-récurrences-bpm-11-appels) | **11** | 0 | 11 | 0 | 0 |
| 6. Postes & Plafonds de dépenses (`BPM`) | [Ch. 9](#chapitre-9--domaine-6--postes--plafonds-de-dépenses-bpm-8-appels) | **8** | 0 | 7 | 0 | 1 |
| 7. Clôture de cycle & Bilans historiques (`BPM`) | [Ch. 10](#chapitre-10--domaine-7--clôture-de-cycle--bilans-historiques-bpm-9-appels) | **9** | 0 | 7 | 0 | 2 |
| 8. Patrimoine, Vision, Projection & Objectifs datés (`BPM`) | [Ch. 11](#chapitre-11--domaine-8--patrimoine-vision-projection--objectifs-datés-bpm-15-appels) | **15** | 0 | 14 | 0 | 1 |
| 9. Projets de la vie, Tâches & Financement (`BPM`) | [Ch. 12](#chapitre-12--domaine-9--projets-de-la-vie-tâches--financement-bpm-20-appels) | **20** | 0 | 18 | 0 | 2 |
| **Total du cœur `BPM`** | — | **94** | **3** | **75** | **0** | **16** |

---

### A1.0 Domaine 0 — Branchement d'Interface & Coquille neutre (3 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → Back-Office` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.INTERFACE.RESOUDRE`**<br>• **Var. 1** : `{}` *(public sans session)* | **Générique** : `GET /api/chub/interface` (`chub`)<br>**Ex.** : `{ "demande": "CHUB.INTERFACE.RESOUDRE", "entree": {} }` | Lecture SQL directe (`readChubInterfaces`, < 1 ms, `withinSystem`, `PUBLIC_PATHS`). Retourne `{ activeId, active, defaultId: 2, default: 'mon-projet-de-vie', origin, verrouillerInterfacesInactives, exposerVuesMiddleware, interfaces[] }`. | Indique à la coquille neutre `/forecast` quelle interface active charger parmi les 6 interfaces `id = 2..7` (repli garanti sur `mon-projet-de-vie` `id = 2`). |
| **`CHUB.INTERFACE.CONFIGURER`**<br>• **Var. 1 (MPV)** : `{ value: 2 }`<br>• **Var. 2 (Autre interface `3..7`, ex. Famille)** : `{ value: 3 }` *(+ Classe 3 `expectedRevision >= 0`)* | **Générique** : `PUT /api/admin/parameters/:key` (`key = 'chub.interfaceActive'`, `chub`)<br>**Ex. 1 (MPV)** : `{ "demande": "CHUB.INTERFACE.CONFIGURER", "entree": { "value": 2 }, "contexte": { "expectedRevision": 0 } }`<br>**Ex. 2 (Famille)** : `{ "demande": "CHUB.INTERFACE.CONFIGURER", "entree": { "value": 3 }, "contexte": { "expectedRevision": 1 } }` | Mutateur OM sur `REG_parameters` (droit `parametres`/`regler`) + sync atomique `CALL "M_PROC_activer_interface"($1)` sur `M_interfaces` + journal + SSE global (`userId: null`). | Permet à l'administrateur de basculer l'interface active chargée par `/forecast` en choisissant son `id` entier (`2..7`). |
| **`CHUB.INTERFACE.REINITIALISER`**<br>• **Var. 1** : `{}` *(+ Classe 3 `expectedRevision >= 0`)* | **Générique** : `POST /api/admin/parameters/:key/reset` (`key = 'chub.interfaceActive'`, `chub`)<br>**Ex.** : `{ "demande": "CHUB.INTERFACE.REINITIALISER", "entree": {}, "contexte": { "expectedRevision": 2 } }` | Supprime la surcharge dans `REG_parameters` et exécute `M_PROC_activer_interface(NULL)` même en `origin = 'base'` (`U6` en place). | Réinitialise le choix administré pour revenir à l'interface standard par défaut (`2 = mon-projet-de-vie`). |

---

### A1.1 Domaine 1 — Initialisation, Préparation & Composition `BPM` (4 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.COMPOSITION.PREPARATION.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/preparation` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.COMPOSITION.PREPARATION.LIRE", "entree": {} }` | Inspecte la chaîne 7 objets (`MP_core_projects`, `MB_budgets`, `PT_patrimoines`, `CL_bpm_compositions`, `M_cycle_links`) et retourne `status: 'ready' \| 'to-prepare' \| 'inconsistent'`, `missing[]`, `duplicates[]`, `ids`. | Diagnostique si l'espace personnel BPM du profil est complet, incomplet ou incohérent avant démarrage. |
| **`CHUB.COMPOSITION.PREPARER`**<br>• **Var. 1 (Minimale)** : `{}`<br>• **Var. 2 (Patrimoine)** : `{ openingStock, openingDate?, objective? }`<br>• **Var. 3 (Cycle)** : `{ anchorDay, cycleStartDate? }`<br>• **Var. 4 (Complète)** : combinaison *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/prepare` (`mon-projet-de-vie-bo`)<br>**Ex. 1 (Minimale)** : `{ "demande": "CHUB.COMPOSITION.PREPARER", "entree": {}, "contexte": { "requestKey": "prep-min-01" } }`<br>**Ex. 2 (Complète)** : `{ "demande": "CHUB.COMPOSITION.PREPARER", "entree": { "openingStock": 12500, "openingDate": "2026-01-01", "anchorDay": 1 }, "contexte": { "requestKey": "prep-full-01" } }` | Commande idempotente `prepareComposition`. Complète uniquement les objets manquants sans écraser l'existant ; refuse `inconsistent` (`422`). | Initialise les briques de base d'un profil nouvellement raccordé à BPM sans perte de données. |
| **`CHUB.DEMARRAGE.PROFIL.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/setup` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.DEMARRAGE.PROFIL.LIRE", "entree": {} }` | Consomme `periodes` + `monthly` ; agrège `user`, `cycleState`, `principal`, `budgetType`, `suggestions` (`amount: null`), `goals`, `goalTypes` (6 types), `centers`. | Alimente l'écran de configuration / démarrage du projet de vie et de son cap. |
| **`CHUB.DEMARRAGE.EXECUTER`**<br>• **Var. 1 (`principal`)** : `{ mode: 'principal', project?, patrimoine?, cycle?, customCenters?, entries?, caps?, vision?, goals? }`<br>• **Var. 2 (`branch`)** : `{ mode: 'branch', project: { name }, tasks: [...], customCenters?, entries?, caps? }` *(+ Classe 3 `requestKey`, `expectedRevisions?`)* | **Générique** : `POST /api/mon-projet-de-vie/setup` (`mon-projet-de-vie-bo`)<br>**Ex. 1 (`principal`)** : `{ "demande": "CHUB.DEMARRAGE.EXECUTER", "entree": { "mode": "principal", "cycle": { "anchorDay": 1 }, "customCenters": [{ "tempRef": "sport", "label": "Sport", "direction": "charge" }], "caps": { "new:sport": 60 } }, "contexte": { "requestKey": "setup-princ-01" } }`<br>**Ex. 2 (`branch`)** : `{ "demande": "CHUB.DEMARRAGE.EXECUTER", "entree": { "mode": "branch", "project": { "name": "Cuisine" }, "tasks": [{ "title": "Peinture", "plannedHours": 8 }] }, "contexte": { "requestKey": "setup-br-01" } }` | Transaction atomique idempotente `setupProject` : crée/met à jour le projet principal ou une branche avec résolution `new:<tempRef>`, `initRecurringCaps`, `caps` (`merge: true`), `vision` et `goals`. | Enregistre tout un assistant multi-étapes (projet de vie ou branche projet avec tâches et lignes) en une seule validation atomique. |

---

### A1.2 Domaine 2 — Cycle, Horloge & Périodes `BPM` (5 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.CYCLE.HORLOGE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/cycle/clock` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.CYCLE.HORLOGE.LIRE", "entree": {} }` | Lecture `periodes` (sans `requireComposition`). Retourne `phase` (`to_configure\|running\|to_close`), `period` (`firstOpen` si `to_close`), `current`, `daysLeft` (inclusif), `lock`. | Situe immédiatement le cycle courant, les jours restants et l'état du verrou de clôture. |
| **`CHUB.CYCLE.OUVRIR`**<br>• **Var. 1** : `{}` | **Générique** : `POST /api/mon-projet-de-vie/cycle/open` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.CYCLE.OUVRIR", "entree": {} }` | Exécute `ouvrirPeriodes` sur `M_cycles` (`MMMAA_NNNNN`). `tx.unchanged = true` si `opened === 0`. Toujours HTTP `200`. | Matérialise officiellement les nouveaux cycles ouverts par le passage du temps avec leur identifiant comptable. |
| **`CHUB.CYCLE.CONFIGURER`**<br>• **Var. 1 (Activer/modifier)** : `{ anchorDay: 1..28, startDate? }`<br>• **Var. 2 (Désactiver)** : `{ anchorDay: null, startDate?: null }` *(+ Classe 3 `expectedRevision >= 1`)* | **Générique** : `PUT /api/mon-projet-de-vie/cycle` (`mon-projet-de-vie`)<br>**Ex. 1 (Ancrage)** : `{ "demande": "CHUB.CYCLE.CONFIGURER", "entree": { "anchorDay": 5, "startDate": "2026-11-05" }, "contexte": { "expectedRevision": 2 } }`<br>**Ex. 2 (Désactiver)** : `{ "demande": "CHUB.CYCLE.CONFIGURER", "entree": { "anchorDay": null }, "contexte": { "expectedRevision": 3 } }` | `M_EXT_L_muter` sur `M_cycle_links`, bloqué (`422`) dès la 1re clôture. Renumérote `M_cycles` (index déféré) et retourne le `dashboard` complet. | Fixe ou ajuste le jour de début de cycle (`1..28`) et la date de démarrage tant qu'aucun cycle n'est clos. |
| **`CHUB.CYCLE.PERIODES.LISTER`**<br>• **Var. 1 (Défaut)** : `{}`<br>• **Var. 2 (Paginée)** : `{ before: number, limit?: 1..240 }` | **Générique** : `GET /api/mon-projet-de-vie/periods` (`mon-projet-de-vie-bo`)<br>**Ex. 1** : `{ "demande": "CHUB.CYCLE.PERIODES.LISTER", "entree": {} }`<br>**Ex. 2** : `{ "demande": "CHUB.CYCLE.PERIODES.LISTER", "entree": { "before": 24323, "limit": 12 } }` | Pagine `periodes` décroissant via l'indice absolu `before = y*12 + m - 1`. Retourne `{ periods[], total, nextBefore }`. | Alimente un sélecteur de périodes paginé sur tout l'historique du profil. |
| **`CHUB.CYCLE.PERIODE_PAR_DATE.LIRE`**<br>• **Var. 1 (Aujourd'hui)** : `{}`<br>• **Var. 2 (Date précise)** : `{ date: 'AAAA-MM-JJ' }` | **Générique** : `GET /api/mon-projet-de-vie/periods/by-date` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.CYCLE.PERIODE_PAR_DATE.LIRE", "entree": { "date": "2027-03-15" } }` | Résout la période contenant une date civile valide (`400` si invalide) sans charger l'historique ; calcule `idCycle` en JS pour le futur. | Détermine à quel cycle comptable (clos, ouvert ou futur) appartient une date précise. |

---

### A1.3 Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo `BPM` (8 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PILOTAGE.TABLEAU_BORD.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/dashboard` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.TABLEAU_BORD.LIRE", "entree": { "period": "2026-12" } }` | 14 lots SQL. Évalue les sections de `bpm.tableauDeBord` (17 métriques défaut), opérations (dont annulées), projets et patrimoine (euros). | Affiche le tableau de bord complet d'une période : indicateurs configurés, cycle, opérations et patrimoine. |
| **`CHUB.PILOTAGE.SYNTHESE.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/summary` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.SYNTHESE.LIRE", "entree": { "period": "2026-11" } }` | 13 lots SQL. Évalue les 13 `SUMMARY_KEYS` (`valueCents`) en Live-or-Frozen (`M_snapshots` si clos) + `comparison[]`. | Fournit les 13 grands indicateurs de la période avec traçabilité des écarts de formule après clôture. |
| **`CHUB.PILOTAGE.CHIFFRE.LIRE`**<br>• **Var. 1** : `{ key }`<br>• **Var. 2** : `{ key, period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/figures/:key` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.CHIFFRE.LIRE", "entree": { "key": "bpm.soldeAttendu", "period": "2026-12" } }` | Évalue 1 des 39 métriques `bpm.*` avec provenance `inputs[]`, `formula`, `explanation`, `recorded` et `comparison`. | Explique un indicateur précis (formule active, composantes sources et valeur figée vs recalculée). |
| **`CHUB.PILOTAGE.GESTION_VIE.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/life-management` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.GESTION_VIE.LIRE", "entree": { "period": "2026-12" } }` | 24 lots SQL, 21 des métriques, 6 volets `sante` (46 règles), parcours 5 étapes (`parcoursOf`), `dueSoon` (`+7j`). | Alimente le cockpit « Mon quotidien » : parcours guidé, santé du cycle, charges par nature, projets et patrimoine. |
| **`CHUB.PILOTAGE.METEO.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/meteo` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.METEO.LIRE", "entree": {} }` | 29 lots SQL. 4 temps (`soleil\|eclaircies\|nuages\|orage`), 15 signaux (3 sections), `forecast` (30j/365j), `trends` (`M_FUNC_tendance_glissante`). | Présente le bulletin météo financier global : alertes, vigilances, prévisions et tendances sur cycles clos. |
| **`CHUB.PILOTAGE.DIRECTIVES.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/directives` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.DIRECTIVES.LIRE", "entree": { "period": "2026-12" } }` | 9 lots SQL. Calcule 5 repères (`savings` avec priorité `surplus`, `provisions`, `cap`, `available`, `weekly`). | Traduit le budget de la période en repères d'action : combien épargner, provisionner et dépenser par semaine. |
| **`CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`**<br>• **Var. 1** : `{}` (`horizon = 3`)<br>• **Var. 2** : `{ horizon: 1..12 }` | **Générique** : `GET /api/mon-projet-de-vie/financial-outlook` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE", "entree": { "horizon": 6 } }` | 11 lots SQL (tolère absence de cycle). Chaîne `waitingCents` + `horizon` cycles futurs et prélèvements patrimoine. | Anticipe les tensions de trésorerie cycle par cycle sur les prochains mois. |
| **`CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/impact` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE", "entree": { "period": "2026-12" } }` | 5 lots SQL (`PROC_MB_impact` + `PROC_MB_impact_consolidation`, cycle requis). `not-defined` si `budget.consolidationActive = false`, sinon double consolidation `bankTreasury` + `cycleAccounting` vérifiée par `C05`. | Compare l'impact financier individuel du budget de vie et de chaque budget de projet (et consolide trésorerie/cycle si activé). |

---

### A1.4 Domaine 4 — Mouvements, Registre, Échéances & Budget type `BPM` (11 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.MOUVEMENTS.REGISTRE.LIRE`**<br>• **Var. 1–7** : `{ period? \| (from+to)?, scope? \| budgetId?, dateBasis?, direction?, status?, nature?, famille?, center?, taskId?, q?, groupBy? }` | **Générique** : `GET /api/mon-projet-de-vie/register` (`mon-projet-de-vie`)<br>**Ex. 1 (Période + nature)** : `{ "demande": "CHUB.MOUVEMENTS.REGISTRE.LIRE", "entree": { "period": "2026-12", "scope": "life-with-projects", "nature": "indispensable", "groupBy": "center" } }`<br>**Ex. 2 (Fenêtre libre + recherche)** : `{ "demande": "CHUB.MOUVEMENTS.REGISTRE.LIRE", "entree": { "from": "2026-11-01", "to": "2026-12-31", "dateBasis": "realized", "q": "EDF" } }` | Agrège ponctuelles, occurrences et flux projets, filtre, regroupe, calcule `totals` (hors `paymentTrace`/`announcementTrace`) et `caps` (en mode `period`). | Affiche le grand livre filtrable, recherchable et regroupable des mouvements avec totaux synchronisés. |
| **`CHUB.MOUVEMENTS.LIGNE.DETAIL`**<br>• **Var. 1 (Opération)** : `{ id: 'op_...', period? }`<br>• **Var. 2 (Occurrence)** : `{ id: 'rec_...@AAAA-MM-JJ', period? }` | **Générique** : `GET /api/mon-projet-de-vie/lines/:id` (`mon-projet-de-vie`)<br>**Ex. 1** : `{ "demande": "CHUB.MOUVEMENTS.LIGNE.DETAIL", "entree": { "id": "op_01J..." } }`<br>**Ex. 2** : `{ "demande": "CHUB.MOUVEMENTS.LIGNE.DETAIL", "entree": { "id": "rec_01J...@2026-12-05", "period": "2026-12" } }` | Résout `op_` ou `rec_@date`, retourne `line`, `definition`, `settlements[]`, `skipped[]` (avec `revision`), `project.inclusion`, `timing` et matrice `actions` (`4c`). | Ouvre la fiche complète d'une ligne avec historique de règlements, écartements, lien projet et actions autorisées. |
| **`CHUB.MOUVEMENTS.REVENUS.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/incomes` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.REVENUS.LIRE", "entree": { "period": "2026-12" } }` | Agrège les entrées par poste source (`receivedCents`, `expectedCents`, `sharePct`) et partitionne `settledLines`/`pendingLines`/`unrealizedLines`. | Vue dédiée aux revenus de la période par source et statut d'encaissement. |
| **`CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/due` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE", "entree": {} }` | Scanne `[-730j, today]` sur périodes ouvertes (`PROC_MB_perspectives`), retourne `lines[]`, `totalCents`, `unrealizedCount`/`unrealizedNetCents`. | Regroupe toutes les échéances arrivées à terme ou en retard à pointer. |
| **`CHUB.BUDGET.TYPE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/budget-type` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.BUDGET.TYPE.LIRE", "entree": {} }` | Récurrences actives non expirées du budget de vie + `monthlyAverageCents` + `settledInCycle[]` + métriques `bpm.*Type`. | Affiche le budget type mensuel (charges/revenus structurels et solde moyen). |
| **`CHUB.BUDGET.RECURRENCES.LISTER`**<br>• **Var. 1 (Tous)** : `{}`<br>• **Var. 2 (Un budget)** : `{ budgetId }` | **Générique** : `GET /api/mon-projet-de-vie/recurrences` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.BUDGET.RECURRENCES.LISTER", "entree": { "budgetId": "bdg_01J..." } }` | Liste brute des `MB_recurrences` actives (`!cancelledAt`, tri `createdAt ASC`) enrichies de `monthlyAverageCents` (sans `requireComposition`). | Consulte tous les abonnements/récurrences configurés sur le budget de vie ou un projet. |
| **`CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE`**<br>• **Var. 1–3** : `{ source?: 'cycle' \| 'patrimoine' \| 'all', period?, projectId?, until? }` | **Générique** : `GET /api/mon-projet-de-vie/project-flows` (`mon-projet-de-vie`)<br>**Ex. 1 (Cycle)** : `{ "demande": "CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE", "entree": { "source": "cycle", "period": "2026-12" } }`<br>**Ex. 2 (Patrimoine)** : `{ "demande": "CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE", "entree": { "source": "patrimoine" } }` | Filtre les flux projets par source (`cycle`/`patrimoine`/`all`), détaille `projects[]`, `lines[]`, `pending[]` et traces. | Distingue ce que les projets consomment sur le cycle vs ce qu'ils prélèvent sur le patrimoine. |
| **`CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE`**<br>• **Var. 1** : `{}` (`3`)<br>• **Var. 2** : `{ cycles: 1..12 }` | **Générique** : `GET /api/mon-projet-de-vie/reglements-par-cycle` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE", "entree": { "cycles": 6 } }` | `PROC_MP_reglements_cycles` : matrice multi-cycles (`clos`/`a-cloturer`/`en-cours` + `prochain`) ventilée par source et projet. | Tableau historique multi-cycles des dépenses réellement réglées par projet. |
| **`CHUB.MOUVEMENTS.HISTORIQUE.LIRE`**<br>• **Var. 1** : `{}` (`limit=6`)<br>• **Var. 2** : `{ before?, limit?: 1..120 }`<br>• **Var. 3** : `{ ..., future: 0..24 }` | **Générique** : `GET /api/mon-projet-de-vie/history` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.HISTORIQUE.LIRE", "entree": { "limit": 12, "future": 3 } }` | Synthèse paginée par période (`recorded`, `netCents`, `expectedCents` `null` si clos, `patrimoineCents`) + `futureRows[]`. | Suit l'évolution cycle par cycle des revenus, dépenses, soldes et patrimoine. |
| **`CHUB.MOUVEMENTS.APERCU.SIMULER`**<br>• **Var. 1 (Ponctuelle)** : `{ direction, amount, costCenterRef, cadence: 'once', date?, status?, realizedDate?, accountingDate?, fundingSource?, budgetId?, taskId? }`<br>• **Var. 2 (Récurrence)** : `{ ..., cadence: 'weekly'\|'monthly'\|'yearly', firstDate, endDate? }` | **Générique** : `POST /api/mon-projet-de-vie/operations/preview` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.APERCU.SIMULER", "entree": { "direction": "charge", "amount": 250, "costCenterRef": "std:loisirs", "cadence": "once", "date": "2026-12-22" } }` | `om.simulate('previewEntry')` pur en mémoire (0 écriture, 0 SSE). Calcule `before`/`after` (`netCents`, `expectedCents`, `stockCents`, `stockEstimateCents`). | Montre instantanément l'impact d'une saisie sur le solde et le patrimoine avant validation. |
| **`CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`**<br>• **Var. 1** : `{ contenu, format?: 'auto'\|'csv'\|'ofx', budgetId?, defaultCostCenterRef? }` | **Générique** : `POST /api/mon-projet-de-vie/operations/import/preview` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.IMPORT.APERCEVOIR", "entree": { "contenu": "Date;Libellé;Montant\n2026-12-08;Boulangerie;-14,50", "format": "auto" } }` | Analyse CSV/OFX sans écriture (`effet: 'apercu'`), validation JSON Schema, détection des doublons sur empreinte et résolution automatique des postes. | Prévisualise un relevé bancaire et signale les doublons avant tout enregistrement. |

---

### A1.5 Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences `BPM` (11 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.ENTREE.CREER`**<br>• **Var. 1 (Ponctuelle prévue)** : `{ direction, label, amount, costCenterRef, cadence: 'once', date }`<br>• **Var. 2 (Réglée)** : `{ ..., status: 'realized', realizedDate?, accountingDate?, realizedAmount? }`<br>• **Var. 3 (Projet `fund: true`)** : `{ ..., budgetId, taskId, status: 'realized', fund: true }`<br>• **Var. 4 (Récurrence)** : `{ ..., cadence: 'weekly'\|'monthly'\|'yearly', firstDate, endDate? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/operations` (`mon-projet-de-vie`)<br>**Ex. 1 (Ponctuelle réglée)** : `{ "demande": "CHUB.ENTREE.CREER", "entree": { "direction": "charge", "label": "Courses", "amount": 64.8, "costCenterRef": "std:alimentation", "cadence": "once", "date": "2026-12-18", "status": "realized", "realizedDate": "2026-12-18" }, "contexte": { "requestKey": "op-courses-1218" } }`<br>**Ex. 2 (Récurrence)** : `{ "demande": "CHUB.ENTREE.CREER", "entree": { "direction": "charge", "label": "Loyer", "amount": 950, "costCenterRef": "std:logement", "cadence": "monthly", "firstDate": "2026-12-05" }, "contexte": { "requestKey": "rec-loyer-1205" } }` | Commande idempotente sur `MQ_operations` ou `MB_recurrences` + `initRecurringCaps` + `fundSettlement` si `fund: true` + `withCapAlerts` (`4f`). | Enregistre une dépense/entrée ponctuelle (prévue ou réglée) ou une nouvelle série récurrente. |
| **`CHUB.OPERATION.MODIFIER`**<br>• **Var. 1** : `{ id, label?, amount?, date?, costCenterRef?, note?, taskId?, fundingSource?, realizedAmount?, realizedDate?, accountingDate? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/operations/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OPERATION.MODIFIER", "entree": { "id": "op_01J...", "label": "Courses bio", "realizedAmount": 68.5 }, "contexte": { "expectedRevision": 2 } }` | `M_EXT_L_muter` sur `MQ_operations` + garde clôture + recalcul jauge `MP_tasks` + `withCapAlerts`. (`amount` seul ne touche pas `realizedAmountCents`.) | Corrige les attributs d'une opération dans une période non close. |
| **`CHUB.OPERATION.REGLER`**<br>• **Var. 1 (Simple)** : `{ id, realizedAmount?, realizedDate?, accountingDate?, fundingSource? }`<br>• **Var. 2 (Financé)** : `{ id, ..., fund: true }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/operations/:id/realize` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OPERATION.REGLER", "entree": { "id": "op_01J...", "realizedAmount": 82.4, "realizedDate": "2026-12-20" }, "contexte": { "expectedRevision": 1 } }` | Passe `planned → realized`, contrôle `realizedDate <= today()`, vérifie enveloppe/tâche (ou `fund: true`), maj jauge + `withCapAlerts`. | Pointe une échéance prévue comme effectivement payée ou encaissée. |
| **`CHUB.OPERATION.ANNULER_REGLEMENT`**<br>• **Var. 1** : `{ id }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/operations/:id/cancel-realization` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OPERATION.ANNULER_REGLEMENT", "entree": { "id": "op_01J..." }, "contexte": { "expectedRevision": 3 } }` | Repasse `realized → planned`, efface dates/montants réels, maj jauge `MP_tasks` (sans supprimer `overruns`/`shares`). | Annule un pointage fait par erreur pour remettre l'opération en attente. |
| **`CHUB.OPERATION.ANNULER`**<br>• **Var. 1** : `{ id }`<br>• **Var. 2** : `{ id, reason }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/operations/:id/cancel` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OPERATION.ANNULER", "entree": { "id": "op_01J...", "reason": "Doublon" }, "contexte": { "expectedRevision": 1 } }` | Soft-cancel irréversible (`status = 'cancelled'`, interdit si `recurrenceId != null`). Alimente `M_EXT_0_points` si `cancelledFrom = 'planned'`. | Retire fonctionnellement une opération ponctuelle des totaux tout en gardant sa trace. |
| **`CHUB.RECURRENCE.MODIFIER`**<br>• **Var. 1 (Futur)** : `{ id, label?, amount?, endDate?, costCenterRef?, ... }`<br>• **Var. 2 (`alsoSettled`)** : `{ id, ..., alsoSettled: { from, to } }`<br>• **Var. 3 (`removeIn`)** : `{ id, endDate, removeIn: { from, to } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/recurrences/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.RECURRENCE.MODIFIER", "entree": { "id": "rec_01J...", "amount": 920, "alsoSettled": { "from": "2026-12-01", "to": "2026-12-31" } }, "contexte": { "expectedRevision": 2 } }` | Met à jour `MB_recurrences` (omettre `cadence`/`firstDate` dès qu'une opération liée existe !), répercute sur `alsoSettled`/`removeIn` + `withCapAlerts`. | Modifie une récurrence (montant, poste, fin) avec ou sans répercussion sur le cycle en cours. |
| **`CHUB.RECURRENCE.REGLER_ECHEANCE`**<br>• **Var. 1** : `{ recurrenceId, occurrenceDate, realizedAmount?, realizedDate?, accountingDate?, fundingSource?, note? }`<br>• **Var. 2** : `{ ..., fund: true }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/recurrences/:id/settle` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.RECURRENCE.REGLER_ECHEANCE", "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-05", "realizedAmount": 890, "realizedDate": "2026-12-04" }, "contexte": { "requestKey": "settle-loyer-1205" } }` | Commande idempotente matérialisant `(recurrenceId, occurrenceDate)` en `realized` (interdit si écartée : rétablir d'abord) + `withCapAlerts`. | Valide le paiement/encaissement effectif d'une échéance précise d'une récurrence. |
| **`CHUB.RECURRENCE.ECARTER_ECHEANCE`**<br>• **Var. 1** : `{ recurrenceId, occurrenceDate }`<br>• **Var. 2** : `{ recurrenceId, occurrenceDate, reason }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/recurrences/:id/skip` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.RECURRENCE.ECARTER_ECHEANCE", "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-15", "reason": "Mois offert" }, "contexte": { "requestKey": "skip-abo-1215" } }` | Commande idempotente créant une opération `cancelled` sur `(recurrenceId, occurrenceDate)` sans toucher les autres mois. | Écarte ponctuellement une occurrence qui n'aura pas lieu tout en gardant la série active. |
| **`CHUB.RECURRENCE.RETABLIR_ECHEANCE`**<br>• **Var. 1** : `{ recurrenceId, occurrenceDate }` *(+ Classe 3 `expectedRevision` de **l'opération écartée** !)* | **Générique** : `POST /api/mon-projet-de-vie/recurrences/:id/restore` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.RECURRENCE.RETABLIR_ECHEANCE", "entree": { "recurrenceId": "rec_01J...", "occurrenceDate": "2026-12-15" }, "contexte": { "expectedRevision": 1 } }` | Repasse l'opération écartée `cancelled → planned` (`expectedRevision` = `skipped[i].revision`, PAS `recurrence.revision`). | Rétablit une échéance précédemment écartée pour qu'elle redevienne attendue. |
| **`CHUB.RECURRENCE.ANNULER`**<br>• **Var. 1** : `{ id, reason? }`<br>• **Var. 2** : `{ id, reason?, removeIn: { from, to } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/recurrences/:id/cancel` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.RECURRENCE.ANNULER", "entree": { "id": "rec_01J...", "reason": "Contrat résilié", "removeIn": { "from": "2026-12-01", "to": "2026-12-31" } }, "contexte": { "expectedRevision": 4 } }` | Pose `cancelledAt = today()` sur `MB_recurrences` et annule les opérations matérialisées ouvertes de `removeIn`. | Supprime une définition récurrente (et optionnellement ses règlements sur le cycle ouvert). |
| **`CHUB.MOUVEMENTS.IMPORT.EXECUTER`**<br>• **Var. 1 (Texte)** : `{ contenu, format?, budgetId?, status?, ignorerDoublons? }`<br>• **Var. 2 (Lignes vérifiées)** : `{ lignes[], budgetId?, status?, ignorerDoublons? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/operations/import` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.MOUVEMENTS.IMPORT.EXECUTER", "entree": { "lignes": [{ "date": "2026-12-08", "direction": "charge", "label": "Boulangerie", "amount": 14.5, "costCenterRef": "std:alimentation" }], "ignorerDoublons": true }, "contexte": { "requestKey": "import-20261208-1" } }` | Commande atomique idempotente `importBankOperations` (`exigerCleChub: true`, validation JSON Schema), dédoublonnage transactionnel + `budget.buildOperation` + `capAlerts`. | Importe en lot un relevé bancaire CSV ou OFX sans doublon et en une seule transaction. |


---

### A1.6 Domaine 6 — Postes & Plafonds de dépenses `BPM` (8 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.POSTES.CATALOGUE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/cost-centers` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.POSTES.CATALOGUE.LIRE", "entree": {} }` | Fusionne le catalogue standard (filtré par `userType`) et les `MB_cost_centers` personnalisés du profil. | Fournit tous les postes de dépenses/revenus utilisables dans les formulaires de saisie. |
| **`CHUB.POSTES.CREER`**<br>• **Var. 1 (Charge)** : `{ label, direction: 'charge' }`<br>• **Var. 2 (Revenu)** : `{ label, direction: 'income' }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/cost-centers` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.POSTES.CREER", "entree": { "label": "Animaux", "direction": "charge" }, "contexte": { "requestKey": "cc-animaux-01" } }` | Commande idempotente créant dans `MB_cost_centers` (`label` max 120 chars, unicité par sens). Retourne `{ replayed, costCenterId, costCenters[] }`. | Ajoute un poste budgétaire personnalisé au catalogue du profil. |
| **`CHUB.POSTES.SYNTHESE.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period?, direction?: 'charge'\|'income' }`<br>• **Var. 3** : `{ ..., all: true }` | **Générique** : `GET /api/mon-projet-de-vie/centers` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.POSTES.SYNTHESE.LIRE", "entree": { "period": "2026-12", "direction": "charge", "all": true } }` | `PROC_MB_postes` + `PROC_MB_postes_totaux` (cycle requis `422`). Retourne `basis` et `rows[]` (payé, reste, engagé, plafond, marge, part %). | Donne la répartition du budget par poste et la consommation face aux plafonds. |
| **`CHUB.POSTES.DETAIL.LIRE`**<br>• **Var. 1** : `{ ref }`<br>• **Var. 2** : `{ ref, period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/centers/:ref` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.POSTES.DETAIL.LIRE", "entree": { "ref": "std:alimentation", "period": "2026-12" } }` | `:ref` accepte `std:...`, clé nue auto-préfixée (`alimentation`), ou `cc_...`. Retourne lignes partitionnées, `branches[]`, `cap`, `levels`, `lifeBudget`. | Ouvre la fiche détaillée d'un poste avec toutes ses lignes, les projets liés et sa jauge de plafond. |
| **`CHUB.PLAFONDS.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/spending-caps` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PLAFONDS.LIRE", "entree": { "period": "2026-12" } }` | Lit `M_EXT_2_plafonds` (Live-or-Frozen `M_budget_caps` vs `M_snapshot_items` `'cap'`), tolère absence de cycle. Retourne `lifeBudget`, `centers[]`, `overCount`, `alerts[]`, `figures`. | Affiche le tableau des plafonds mensuels et leurs dépassements non bloquants. |
| **`CHUB.PLAFONDS.REVUE.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/caps-review` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.PLAFONDS.REVUE.LIRE", "entree": { "period": "2026-12" } }` | Cycle requis (`422`). Pour chaque poste, trie `chargeIds` par `engagedCents DESC`, détaille `charges` (`origin`, `sinceMonths`, `perYearCents`) et `totals`. | Explique précisément quelles dépenses sont à l'origine d'un dépassement de plafond. |
| **`CHUB.PLAFONDS.APERCU.SIMULER`**<br>• **Var. 1 (Nouvelle)** : `{ direction, amount, costCenterRef, cadence, date?, firstDate?, budgetId? }`<br>• **Var. 2 (Modif)** : `{ ..., replaceId }`<br>• **Var. 3 (Règlement occ.)** : `{ ..., settle: true, recurrenceId, occurrenceDate }` | **Générique** : `POST /api/mon-projet-de-vie/caps/preview` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PLAFONDS.APERCU.SIMULER", "entree": { "direction": "charge", "amount": 120, "costCenterRef": "std:loisirs", "cadence": "once", "date": "2026-12-21" } }` | `om.simulate` pur (0 écriture, 0 SSE, cycle requis). Retourne `{ mutation: false, before, after, alerts[], note }` (inchangé pour projets patrimoine). | Prévient en direct pendant la saisie si le montant franchit le plafond du poste. |
| **`CHUB.PLAFONDS.DEFINIR`**<br>• **Var. 1 (Fusion/ajout/retrait)** : `{ merge: true, caps: { [ref]: number \| null } }`<br>• **Var. 2 (Remplacement complet)** : `{ merge: false, caps: { [ref]: number } }` *(+ Classe 3 `expectedRevision` de `MB_budgets`)* | **Générique** : `PUT /api/mon-projet-de-vie/caps` (`mon-projet-de-vie`)<br>**Ex. 1 (Fusion)** : `{ "demande": "CHUB.PLAFONDS.DEFINIR", "entree": { "merge": true, "caps": { "std:alimentation": 600, "std:loisirs": null } }, "contexte": { "expectedRevision": 7 } }`<br>**Ex. 2 (Complet)** : `{ "demande": "CHUB.PLAFONDS.DEFINIR", "entree": { "merge": false, "caps": { "std:alimentation": 600, "std:logement": 1100 } }, "contexte": { "expectedRevision": 8 } }` | Met à jour `M_budget_caps` (`active` / `removed`), rejette postes inconnus/revenus (`422`), incrémente `MB_budgets.revision`. Retourne `budgetView`. | Fixe, ajuste ou retire les plafonds mensuels par poste de dépense. |

---

### A1.7 Domaine 7 — Clôture de cycle & Bilans historiques `BPM` (9 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.CLOTURE.PARCOURS.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/closing` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURE.PARCOURS.LIRE", "entree": {} }` | DAG `M_EXT_0/2_points`, 6 `closingChecks` (3 bloquants), `targets[]` (24 cycles), `impacts`, `actions` (`M_journal`), `percent`, `canClose`. | Alimente l'écran complet « Clôture du cycle » : checklist, contrôles, reports et impacts. |
| **`CHUB.CLOTURE.RESUME_CADRE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/closing/brief` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURE.RESUME_CADRE.LIRE", "entree": {} }` | Version allégée (`full: false`) sans `actions`/`checks`/`impacts`. | Alimente le bandeau permanent de clôture dans le cadre de navigation. |
| **`CHUB.CLOTURE.DECIDER`**<br>• **Var. 1 (Reporter)** : `{ periodKey, defer: { pointId, toPeriodKey } }`<br>• **Var. 2 (Annuler report)** : `{ periodKey, defer: { pointId, toPeriodKey: null } }`<br>• **Var. 3 (Hérité)** : `{ periodKey, carry: { lineId, value? } }` | **Générique** : `POST /api/mon-projet-de-vie/closing/decisions` (`mon-projet-de-vie`)<br>**Ex. 1 (Reporter)** : `{ "demande": "CHUB.CLOTURE.DECIDER", "entree": { "periodKey": "2026-11", "defer": { "pointId": "op_01J...", "toPeriodKey": "2026-12" } } }`<br>**Ex. 2 (Annuler)** : `{ "demande": "CHUB.CLOTURE.DECIDER", "entree": { "periodKey": "2026-11", "defer": { "pointId": "op_01J...", "toPeriodKey": null } } }` | `M_EXT_L_reporter` sur `M_closing_decisions` (`overrun`/`request` bornés à `targets[0]`, lignes jusqu'à 24 cycles). Retourne `ClosingJourney`. | Reporte une échéance ou décision en attente sur un cycle ultérieur (ou annule le report) avant clôture. |
| **`CHUB.CLOTURE.FINALISER`**<br>• **Var. 1** : `{ periodKey, expectedResultCents? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/closing/finalize` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURE.FINALISER", "entree": { "periodKey": "2026-11", "expectedResultCents": 45000 }, "contexte": { "requestKey": "finalize-2026-11-01" } }` | Exige `percent === 100` & 0 bloquant. Atomiquement : `M_cycles`, `M_closures`, `PT_capitalizations`, `M_EXT_L_figer` (`M_snapshots`), `M_EXT_L_cloturer` (reports). | Clôture définitivement le cycle terminé, verse le résultat au patrimoine, applique les reports et lève le verrou. |
| **`CHUB.CLOTURE.APERCU.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/closures/preview` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURE.APERCU.LIRE", "entree": { "period": "2026-11" } }` | `closingContract()` : résultat à capitaliser, éligibilité, `stockBefore`, `stockAfter` (hors `withdrawnCents`). | Donne un aperçu rapide du résultat qui serait capitalisé sans charger tout le parcours. |
| **`CHUB.CLOTURES.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/closures` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURES.LISTER", "entree": {} }` | `M_closures` de la liaison active en ordre décroissant (`closureView[]`). | Liste l'historique des clôtures enregistrées et leurs résultats capitalisés. |
| **`CHUB.CLOTURE.DIRECTE.EXECUTER`**<br>• **Var. 1** : `{ periodKey, expectedResultCents? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/closures` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.CLOTURE.DIRECTE.EXECUTER", "entree": { "periodKey": "2026-10", "expectedResultCents": 31200 }, "contexte": { "requestKey": "close-direct-2026-10" } }` | Appelle directement `recordClosure` (`M_closures` + `PT_capitalizations` + `M_snapshots` bilan), sans checklist/reports/journey. | Clôture comptablement un cycle directement (import ou interface simplifiée sans reports). |
| **`CHUB.BILANS.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/bilans` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.BILANS.LISTER", "entree": {} }` | Max 36 périodes non futures (`source: 'enregistré'\|'recalculé'\|'provisoire'`), `totals` (`PROC_CL_bilans_totaux`), `projects` (`PROC_CL_bilans_registre`). | Affiche tous les bilans de cycles (figés et en cours) avec tendances et coût des projets. |
| **`CHUB.BILANS.DETAIL.LIRE`**<br>• **Var. 1 (Période)** : `{ periodKey: 'AAAA-MM' }`<br>• **Var. 2 (Courant)** : `{ periodKey: 'current' }` | **Générique** : `GET /api/mon-projet-de-vie/bilans/:periodKey` (`mon-projet-de-vie`)<br>**Ex. 1** : `{ "demande": "CHUB.BILANS.DETAIL.LIRE", "entree": { "periodKey": "2026-11" } }`<br>**Ex. 2** : `{ "demande": "CHUB.BILANS.DETAIL.LIRE", "entree": { "periodKey": "current" } }` | Live-or-Frozen : lit `M_snapshots` + `M_snapshot_items` si clos, sinon calcule en direct. Inclut jusqu'à 12 types de `highlights` (records, jalons). | Ouvre le bilan complet d'un cycle : flux, natures, top postes, projets, patrimoine et faits marquants. |

---

### A1.8 Domaine 8 — Patrimoine, Vision, Projection & Objectifs datés `BPM` (15 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PATRIMOINE.MODIFIER`**<br>• **Var. 1 (Objectif)** : `{ objective: number \| null }`<br>• **Var. 2 (Départ non figé)** : `{ openingStock?, openingDate?, objective? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/patrimoine` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.MODIFIER", "entree": { "objective": 150000 }, "contexte": { "expectedRevision": 3 } }` | Modifie `PT_patrimoines` ; garde `M_EXT_G_PointDepartFige` (`409 FROZEN_FIELD` si `openingStock`/`openingDate` déjà posés). | Définit le stock initial (à l'initialisation) ou ajuste l'objectif patrimonial cible. |
| **`CHUB.VISION.MODIFIER`**<br>• **Var. 1 (Hypothèses)** : `{ horizonYears?, annualReturnPct?, inflationPct?, inflationSource?, contribution?, contributionCadence? }`<br>• **Var. 2 (Épargne/excédent)** : `{ savingsTarget?, surplus? }`<br>• **Var. 3 (Atomique)** : `{ ..., wealthTarget: { expectedRevision, objective } }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/vision` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.VISION.MODIFIER", "entree": { "horizonYears": 15, "annualReturnPct": 4.5, "savingsTarget": 500, "wealthTarget": { "expectedRevision": 3, "objective": 180000 } }, "contexte": { "expectedRevision": 2 } }` | Met à jour atomiquement `CL_bpm_compositions` + `MB_budgets` (`savingsTarget`, `surplus`) + `PT_patrimoines` (double verrou optimiste si `wealthTarget`). | Enregistre en une fois tout le cap financier : épargne visée, objectif patrimonial, horizon, rendement et inflation. |
| **`CHUB.PROJECTION.CALCULER`**<br>• **Var. 1 (Standard)** : `{}`<br>• **Var. 2 (Objectif épargne)** : `{ basis: 'savings-goal' }`<br>• **Var. 3 (Simulation)** : `{ basis?, horizon?, rate?, inflation?, contribution? }`<br>• **Var. 4 (Surplus)** : `{ ..., extra: number }` | **Générique** : `GET /api/mon-projet-de-vie/projection` (`mon-projet-de-vie`)<br>**Ex. 1 (Standard)** : `{ "demande": "CHUB.PROJECTION.CALCULER", "entree": {} }`<br>**Ex. 2 (Scénario +150 €)** : `{ "demande": "CHUB.PROJECTION.CALCULER", "entree": { "basis": "savings-goal", "horizon": 20, "rate": 4, "extra": 150 } }` | Simulateur `M10b` (`m_simulateur.mjs`) sans écriture. Consommateurs vs réservants LIFO (`revised`), `baseline`/`difference` si `extra`, `comparison` si ≥ 2 clôtures. | Projette le patrimoine année par année (nominal et réel) et simule la couverture des objectifs datés. |
| **`CHUB.OBJECTIFS.PROVISIONS.LIRE`**<br>• **Var. 1** : `{}`<br>• **Var. 2** : `{ period: 'AAAA-MM' }` | **Générique** : `GET /api/mon-projet-de-vie/events` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.OBJECTIFS.PROVISIONS.LIRE", "entree": { "period": "2026-12" } }` | Pour chaque `PT_life_goals` actif (`date > asOf`), calcule `futureCostCents` (infl.), `periodsAvailable` et `provisionPerPeriodCents` (`null` si 0). | Indique combien provisionner chaque mois pour préparer chaque grand objectif daté. |
| **`CHUB.OBJECTIFS.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/goals` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OBJECTIFS.LISTER", "entree": {} }` | Liste les `PT_life_goals` actifs (`!removed`, tri `date ASC`, enrichis de `typeLabel`, sans `requireComposition`). | Affiche tous les grands objectifs de vie datés du profil. |
| **`CHUB.OBJECTIFS.CREER`**<br>• **Var. 1** : `{ label, type: 'etudes'\|'retraite'\|'achat'\|'securite'\|'transmission'\|'autre', date, targetToday (> 0) }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/goals` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OBJECTIFS.CREER", "entree": { "label": "Apport résidence", "type": "achat", "date": "2030-06-01", "targetToday": 45000 }, "contexte": { "requestKey": "goal-apport-2030" } }` | Commande idempotente créant un objectif daté dans `PT_life_goals` (`targetTodayCents`). | Ajoute un nouvel objectif daté à la trajectoire patrimoniale. |
| **`CHUB.OBJECTIFS.MODIFIER`**<br>• **Var. 1** : `{ id, label?, type?, date?, targetToday? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/goals/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OBJECTIFS.MODIFIER", "entree": { "id": "gol_01J...", "targetToday": 50000 }, "contexte": { "expectedRevision": 1 } }` | Met à jour `PT_life_goals` avec verrou optimiste. | Modifie le libellé, le type, la date ou le montant d'un objectif de vie. |
| **`CHUB.OBJECTIFS.SUPPRIMER`**<br>• **Var. 1** : `{ id }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/goals/:id/remove` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.OBJECTIFS.SUPPRIMER", "entree": { "id": "gol_01J..." }, "contexte": { "expectedRevision": 2 } }` | Suppression logique `removed = true` dans `PT_life_goals`. | Retire un objectif daté de la liste et de la projection patrimoniale. |
| **`CHUB.PATRIMOINE.DETAIL.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/patrimoine/detail` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.DETAIL.LIRE", "entree": {} }` | Lit `PROC_PT_detail` (`wealthDetail`) et `PROC_PT_actifs` (`assets`) ; sépare liquidités, valeur actuelle des actifs (`M_FUNC_valeur_actif`) et patrimoine total. | Affiche le détail Liquidités vs Valeur des actifs et le patrimoine total à date. |
| **`CHUB.PATRIMOINE.ACTIFS.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/patrimoine/assets` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.LISTER", "entree": {} }` | Liste `PT_assets` valorisés par `PROC_PT_actifs` avec taux standard `/admin/Patrimoine`. | Consulte la liste des actifs patrimoniaux et leurs règles d'appréciation/dépréciation. |
| **`CHUB.PATRIMOINE.ACTIFS.LIRE`**<br>• **Var. 1** : `{ id }` | **Générique** : `GET /api/mon-projet-de-vie/patrimoine/assets/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.LIRE", "entree": { "id": "ast_01J..." } }` | Lit un actif `PT_assets` et son historique `PT_asset_valuations` (exige `patrimoine.actifsActifs = true`). | Ouvre la fiche complète d'un actif (acquisition, taux signé, valeur actuelle, réévaluations). |
| **`CHUB.PATRIMOINE.ACTIFS.CREER`**<br>• **Var. 1 (Patrimoine seul)** : `{ label, assetType, acquisitionDate, acquisitionValue, patrimoineContribution: P, budgetContribution: 0 }`<br>• **Var. 2 (Budget seul)** : `{ ..., patrimoineContribution: 0, budgetContribution: B, costCenterRef? }`<br>• **Var. 3 (Mixte)** : `{ ..., patrimoineContribution: P, budgetContribution: B }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/patrimoine/assets` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.CREER", "entree": { "label": "Citadine", "assetType": "vehicule", "acquisitionDate": "2026-11-15", "acquisitionValue": 10000, "patrimoineContribution": 8000, "budgetContribution": 2000 }, "contexte": { "requestKey": "asset-auto-01" } }` | Transaction atomique : crée `PT_assets`, prélève `−P` sur `PT_capitalizations` si `P > 0`, crée `MQ_operations.assetId` de `B` si `B > 0`. | Enregistre un actif selon l'un des 3 modes (patrimoine seul = opération blanche à `t0`, budget seul, ou mixte). |
| **`CHUB.PATRIMOINE.ACTIFS.MODIFIER`**<br>• **Var. 1** : `{ id, label?, assetType?, annualRatePct?, valuationMethod?, residualValue?, note? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `PUT /api/mon-projet-de-vie/patrimoine/assets/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.MODIFIER", "entree": { "id": "ast_01J...", "annualRatePct": -12, "valuationMethod": "linear" }, "contexte": { "expectedRevision": 1 } }` | Met à jour `PT_assets` avec verrou optimiste (règles figées si `status = 'disposed'`). | Ajuste le libellé, le type, le taux personnalisé, la méthode ou le plancher résiduel d'un actif. |
| **`CHUB.PATRIMOINE.ACTIFS.REEVALUER`**<br>• **Var. 1** : `{ id, valuationDate, value, note? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/revalue` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.REEVALUER", "entree": { "id": "ast_01J...", "valuationDate": "2026-12-05", "value": 22000 }, "contexte": { "expectedRevision": 1 } }` | Insère une entrée `PT_asset_valuations` (nouvelle base pour `M_FUNC_valeur_actif`), sans jamais impacter `MQ_operations`. | Actualise manuellement la valeur constatée d'un actif sans créer de revenu dans le cycle. |
| **`CHUB.PATRIMOINE.ACTIFS.CEDER`**<br>• **Var. 1** : `{ id, disposalDate, disposalValue, note? }` *(+ Classe 3 `expectedRevision`)* | **Générique** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/dispose` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PATRIMOINE.ACTIFS.CEDER", "entree": { "id": "ast_01J...", "disposalDate": "2026-12-05", "disposalValue": 900 }, "contexte": { "expectedRevision": 1 } }` | Transition `active → disposed` sur `PT_assets` + capitalisation liquidités `sourceKind = 'asset_disposal'`, sans jamais impacter `MQ_operations`. | Enregistre la revente ou cession d'un actif et réintègre le produit dans les liquidités du patrimoine. |

---

### A1.9 Domaine 9 — Projets de la vie, Tâches & Financement `BPM` (20 appels)

| Demande unique `CHUB` & Entrée `Interface → CHUB` (variations) | Appel générique `CHUB → BPM (N3)` & Exemple(s) concret(s) | Description purement technique | Description purement fonctionnelle |
| --- | --- | --- | --- |
| **`CHUB.PROJETS.VUE_ENSEMBLE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/projects` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.VUE_ENSEMBLE.LIRE", "entree": {} }` | 11 lots SQL (`projects`, `tasks`, `fn*`, `overruns`). Retourne `lifeProject`, `life`, `projects[]` et `candidates[]`. | Tableau de bord de tous les projets de la vie : enveloppes, consommé, demandes et alertes. |
| **`CHUB.PROJETS.CREER`**<br>• **Var. 1 (Minimal)** : `{ title, description?, priority?, startDate?, dueDate? }`<br>• **Var. 2 (Enveloppe)** : `{ ..., amount (>0), fundingSource?: 'cycle'\|'patrimoine' }`<br>• **Var. 3 (Règles coût)** : `{ ..., taskCostMode?, hourlyRate?, essential? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/projects` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.CREER", "entree": { "title": "Rénovation cuisine", "amount": 6000, "fundingSource": "patrimoine", "essential": true }, "contexte": { "requestKey": "proj-cuisine-01" } }` | Crée atomiquement `MP_core_projects` + `M_envelopes` + `FN_envelope_rules` (`taskFundingRequired: true`) + `MB_budgets` standard (`amount: 0` refusé `422`). | Crée un projet de la vie avec son enveloppe, sa source et ses règles de valorisation. |
| **`CHUB.PROJETS.ADOPTER_NOYAU`**<br>• **Var. 1** : `{ coreProjectId }`<br>• **Var. 2** : `{ coreProjectId, name }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/projects/adopt` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.ADOPTER_NOYAU", "entree": { "coreProjectId": "prj_01J...", "name": "Jardin" }, "contexte": { "requestKey": "adopt-jardin-01" } }` | Rattache un `MP_core_projects` (hors racine vie/patrimoine) à un `MB_budgets` standard (`taskFundingRequired: false`). | Intègre un projet noyau existant dans le suivi budgétaire des projets de la vie. |
| **`CHUB.PROJETS.DETAIL.LIRE`**<br>• **Var. 1** : `{ coreProjectId }` | **Générique** : `GET /api/mon-projet-de-vie/projects/:id` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.DETAIL.LIRE", "entree": { "coreProjectId": "prj_01J..." } }` | Retourne projet, budget, enveloppe, `rules`, `tasks[]`, `attachableTasks[]`, `overruns[]`, `requests[]`, `returns[]`, `charges[]` (`[-365j,+365j]`), 11 `cycleChecks`, `abandonPreview`. | Ouvre la fiche complète d'un projet (jauge, tâches, parts, dépenses, demandes, dépassements, retours). |
| **`CHUB.PROJETS.BRANCHES_VIE.LISTER`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/life-projects` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.BRANCHES_VIE.LISTER", "entree": {} }` | Liste légère des budgets standards enfants de la composition BPM. | Retourne rapidement les projets rattachés au budget de vie sans charger le détail des tâches. |
| **`CHUB.PROJETS.BRANCHE_VIE.CREER`**<br>• **Var. 1** : `{ name?, project?, tasks: [{ title, ... }, ...] }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/life-projects` (`mon-projet-de-vie-bo`)<br>**Ex.** : `{ "demande": "CHUB.PROJETS.BRANCHE_VIE.CREER", "entree": { "name": "Vacances été", "tasks": [{ "title": "Réserver billets" }] }, "contexte": { "requestKey": "branch-vac-01" } }` | Crée racine + budget standard (`taskFundingRequired: false`) + ≥ 1 tâche (sans `amount`/`fundingSource`, `tasks[i].projectId` interdit). | Crée en un appel une branche projet avec ses tâches initiales. |
| **`CHUB.TACHES.VUE_ENSEMBLE.LIRE`**<br>• **Var. 1** : `{}` | **Générique** : `GET /api/mon-projet-de-vie/tasks` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.TACHES.VUE_ENSEMBLE.LIRE", "entree": {} }` | Liste toutes les tâches budgétées (`TaskBudget`) et les tâches libres rattachables (`attachable[]`). | Tableau transversal de toutes les tâches des projets avec avancement temps et financier. |
| **`CHUB.TACHES.CREER`**<br>• **Var. 1 (Rattachée)** : `{ title, projectId, description?, status?, plannedHours?, spentHours?, startDate?, dueDate? }`<br>• **Var. 2 (Libre)** : `{ title, projectId?: null, ... }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/tasks` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.TACHES.CREER", "entree": { "title": "Poser le carrelage", "projectId": "prj_01J...", "plannedHours": 16 }, "contexte": { "requestKey": "task-carrelage-01" } }` | Crée `MP_tasks` ; vérifie si `projectId` fourni qu'il s'agit d'un projet standard non abandonné (hors racine vie). | Ajoute une tâche rattachée à un projet ou en attente de rattachement. |
| **`CHUB.PROJET.ENVELOPPE.ALLOUER`**<br>• **Var. 1 (Montant)** : `{ budgetId, amount }`<br>• **Var. 2 (Montant + source)** : `{ budgetId, amount, fundingSource: 'cycle'\|'patrimoine' }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `PUT /api/mon-projet-de-vie/project-budgets/:id/allocation` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.ENVELOPPE.ALLOUER", "entree": { "budgetId": "bdg_proj_01", "amount": 7500, "fundingSource": "patrimoine" }, "contexte": { "expectedRevision": 2 } }` | Met à jour `M_envelopes` + sync `MP_core_projects` ; bloque changement `fundingSource` si `fundingSourceLocked`, et réduction sous `billed`/`shares`/`paid`. | Fixe ou ajuste l'enveloppe d'un projet (et sa source tant qu'aucune dépense n'est réglée). |
| **`CHUB.PROJET.REGLES_COUT.MODIFIER`**<br>• **Var. 1–4** : `{ budgetId, mode?: 'time-left'\|'time-spent', hourlyRate?: number\|null, essential?: boolean }` (≥ 1 champ) *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `PUT /api/mon-projet-de-vie/project-budgets/:id/task-cost` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.REGLES_COUT.MODIFIER", "entree": { "budgetId": "bdg_proj_01", "mode": "time-spent", "hourlyRate": 35, "essential": false }, "contexte": { "expectedRevision": 3 } }` | Met à jour `FN_envelope_rules` via `PROC_FN_envelope_rules` (invalidation `M_versions` O(1) de `PROC_FN_ventilations`). | Configure la valorisation horaire des tâches et le caractère essentiel du projet. |
| **`CHUB.TACHE.PART.DEFINIR`**<br>• **Var. 1 (Allouer)** : `{ budgetId, taskId, amount }`<br>• **Var. 2 (Retirer)** : `{ budgetId, taskId, amount: null }`<br>• **Var. 3 (Dépassement)** : `{ ..., authorizeOverrun: true, note? }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `PUT /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId` (`mon-projet-de-vie`)<br>**Ex. 1** : `{ "demande": "CHUB.TACHE.PART.DEFINIR", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_01", "amount": 1200 }, "contexte": { "expectedRevision": 4 } }`<br>**Ex. 2 (Dépassement)** : `{ "demande": "CHUB.TACHE.PART.DEFINIR", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_01", "amount": 1800, "authorizeOverrun": true, "note": "Surcoût" }, "contexte": { "expectedRevision": 5 } }` | Écrit la part dans `MP_tasks.allocatedShareCents / FN_res_ventilations` / `M_envelopes` (`< paidCents` refusé), crée dépassement si `authorizeOverrun` (refusé `409` si `pending` existe), maj `MP_tasks`. | Ventile une part de l'enveloppe projet sur une tâche (avec autorisation de dépassement éventuelle). |
| **`CHUB.TACHE.PART.LIBERER`**<br>• **Var. 1** : `{ budgetId, taskId }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `POST /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.TACHE.PART.LIBERER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_01" }, "contexte": { "expectedRevision": 5 } }` | Exige `task.status === 'done'`, `openCents === 0`, `unusedCents > 0`. Ramène la part à `paidCents \|\| null`. | Restitue le reliquat non dépensé d'une tâche terminée à l'enveloppe du projet. |
| **`CHUB.TACHE.RETOUR.CONFIGURER`**<br>• **Var. 1 (Configurer)** : `{ budgetId, taskId, amount, label?, cadence? }`<br>• **Var. 2 (Supprimer)** : `{ budgetId, taskId, amount: null }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `PUT /api/mon-projet-de-vie/project-budgets/:id/returns/:taskId` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.TACHE.RETOUR.CONFIGURER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_02", "amount": 400, "label": "Revente four", "cadence": "once" }, "contexte": { "expectedRevision": 5 } }` | Écrit `M_envelope_returns` (verrouillé dès `entryId` posé). Déclenchement immédiat si tâche déjà `done`, sinon via hook `M_EXT_H_RetourTacheTerminee`. | Programme un revenu/remboursement attendu à l'achèvement d'une tâche. |
| **`CHUB.TACHE.BUDGET.DEMANDER`**<br>• **Var. 1** : `{ budgetId, taskId, amount, note? }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/project-budgets/:id/requests/:taskId` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.TACHE.BUDGET.DEMANDER", "entree": { "budgetId": "bdg_proj_01", "taskId": "tsk_03", "amount": 850, "note": "Devis plombier" }, "contexte": { "requestKey": "req-plombier-01" } }` | Crée `M_envelope_requests` (`ONE_ACCORD_PER_TASK` `422`, 1 demande ouverte max `409`, autorisé avant allocation d'enveloppe). | Soumet formellement une demande de financement pour une tâche. |
| **`CHUB.TACHE.BUDGET.DECIDER`**<br>• **Var. 1 (Approuver)** : `{ requestId, decision: 'approve', expectedBudgetRevision, note? }`<br>• **Var. 2 (Refuser)** : `{ requestId, decision: 'refuse', note? }`<br>• **Var. 3 (Annuler)** : `{ requestId, decision: 'cancel', note? }` *(+ Classe 3 `expectedRevision` `M_envelope_requests`)* | **Générique** : `POST /api/mon-projet-de-vie/task-budget-requests/:id/decision` (`mon-projet-de-vie`)<br>**Ex. 1 (Approuver)** : `{ "demande": "CHUB.TACHE.BUDGET.DECIDER", "entree": { "requestId": "req_01J...", "decision": "approve", "expectedBudgetRevision": 6 }, "contexte": { "expectedRevision": 1 } }`<br>**Ex. 2 (Refuser)** : `{ "demande": "CHUB.TACHE.BUDGET.DECIDER", "entree": { "requestId": "req_01J...", "decision": "refuse" }, "contexte": { "expectedRevision": 1 } }` | Si `approve` et `over > 0`, crée dépassement `ventilation` `pending` et passe en `awaiting-life` ; `refuse`/`cancel` refuse aussi le dépassement lié. | Approuve, refuse ou annule une demande de budget tâche. |
| **`CHUB.PROJET.DEPASSEMENT.DEMANDER`**<br>• **Var. 1 (En attente)** : `{ budgetId, reason: 'ventilation'\|'reglement', amount, taskId?, note? }`<br>• **Var. 2 (Approbation directe)** : `{ ..., approve: true }` *(+ Classe 3 `requestKey`)* | **Générique** : `POST /api/mon-projet-de-vie/project-budgets/:id/overruns` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.DEPASSEMENT.DEMANDER", "entree": { "budgetId": "bdg_proj_01", "reason": "ventilation", "amount": 500, "approve": true, "note": "Rallonge" }, "contexte": { "requestKey": "ovr-cuisine-500" } }` | Crée `M_envelope_overruns` (1 `pending` max/enveloppe `409`) ; si `approve: true`, calcule `billingDate = period.end`. | Demande (ou autorise immédiatement) un dépassement ponctuel d'enveloppe. |
| **`CHUB.PROJET.DEPASSEMENT.DECIDER`**<br>• **Var. 1 (Approuver)** : `{ overrunId, decision: 'approve', note? }`<br>• **Var. 2 (Refuser)** : `{ overrunId, decision: 'refuse', note? }` *(+ Classe 3 `expectedRevision` `M_envelope_overruns`)* | **Générique** : `POST /api/mon-projet-de-vie/overruns/:id/decision` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.DEPASSEMENT.DECIDER", "entree": { "overrunId": "ovr_01J...", "decision": "approve" }, "contexte": { "expectedRevision": 1 } }` | Valide/refuse un dépassement (`'cancel'` interdit `400`). Débloque `awaiting-life` (ou repasse en `'pending'` avec `notice` si concurrence de parts). | Arbitre côté budget de vie une demande de dépassement d'enveloppe. |
| **`CHUB.PROJET.DEPASSEMENTS.FACTURER`**<br>• **Var. 1 (Tous)** : `{}`<br>• **Var. 2 (Un projet)** : `{ budgetId }` | **Générique** : `POST /api/mon-projet-de-vie/overruns/bill` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.DEPASSEMENTS.FACTURER", "entree": { "budgetId": "bdg_proj_01" } }` | Passe en `'billed'` les dépassements `'approved'` dont `billingDate <= today()` (sinon `422` + `nextBillingDate`) ; consolide dans `M_envelopes` (0 flux). | Consolide en fin de cycle les dépassements autorisés dans l'enveloppe du projet. |
| **`CHUB.PROJET.ABANDONNER`**<br>• **Var. 1** : `{ budgetId }`<br>• **Var. 2** : `{ budgetId, reason }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `POST /api/mon-projet-de-vie/project-budgets/:id/abandon` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.ABANDONNER", "entree": { "budgetId": "bdg_proj_01", "reason": "Projet reporté" }, "contexte": { "expectedRevision": 8 } }` | Plan atomique 8 étapes `FUNC_FN_abandon`, écrit `M_envelope_abandonments`, ramène l'enveloppe au réglé, annule prévus/demandes/retours, ferme aux écritures. | Clôt définitivement un projet abandonné et restitue toute l'enveloppe non consommée. |
| **`CHUB.PROJET.REPRENDRE`**<br>• **Var. 1** : `{ budgetId }` *(+ Classe 3 `expectedRevision` `MB_budgets`)* | **Générique** : `POST /api/mon-projet-de-vie/project-budgets/:id/resume` (`mon-projet-de-vie`)<br>**Ex.** : `{ "demande": "CHUB.PROJET.REPRENDRE", "entree": { "budgetId": "bdg_proj_01" }, "contexte": { "expectedRevision": 9 } }` | Passe `M_envelopes.status` `abandoned → active` sans restaurer l'ancienne enveloppe ni les lignes annulées. | Réactive un projet précédemment abandonné pour reprendre son suivi. |

---

# Annexe 2 — Services transverses Socle (`N0`–`N2`) intégrés dans `CHUB` (469 demandes complémentaires)

En complément des **94 demandes du cœur `BPM`**, toutes les familles de services transverses du socle (`N0` à `N2`, `AA_*`, OM binaires et SSE `N-1`) passent **exclusivement par `CHUB`** (les routes internes ci-dessous sont fermées en accès HTTP direct en exploitation, `404 horsChub: true`) :

| Groupe Socle | Niveau | Cibles internes (exécutées via `CHUB`) | Rôle technique & fonctionnel |
| --- | :---: | --- | --- |
| **Session & Comptes (`users`)** | `N0` | `GET /api/auth/status`, `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `POST /api/auth/logout-all`, `POST /api/auth/credentials`, `GET /api/users`, `GET /api/users/types` | Authentification cookie HttpOnly HMAC-SHA256, gestion de session, révocation multi-appareils, création de profil (`initialUserBundle`) et sélection de profil en mode local. |
| **Bootstrap, Réglages & Droits (`administration`)** | `N0` | `GET /api/reglages/bootstrap`, `GET /api/chub/interface`, `GET /api/reglages/apparence`, `GET /api/reglages/mes-droits`, `GET/PUT /api/reglages/preferences*`, `GET/PUT /api/admin/parameters*`, `GET/PUT /api/admin/metrics*`, `GET/PUT /api/admin/texts*`, `GET/PUT /api/admin/rights*` | Chargement en 1 aller-retour des formats, seuils, listes, textes RJSF TM (fork d'interface), apparence, droits RBAC et état `CHUB` ; administration en direct des formules, paramètres et champs figés (`PT_corrections`). |
| **Noyau Projets & Tâches (`core`)** | `N1` | `GET/PUT /api/projects/:id`, `GET/PUT /api/tasks/:id`, `POST /api/tasks/:id/attach`, `POST /api/tasks/:id/detach` | Édition des attributs transverses noyau (titre, dates, priorité, statut `done` déclenchant `M_EXT_H_RetourTacheTerminee`, heures prévues/passées, rattachement protégé par `M_EXT_G_DeplacementTacheFinancee`). |
| **Calendrier (`calendar`)** | `N2` | `GET /api/calendar`, `GET /api/calendar/:id`, `PUT /api/calendar/:id/preferences`, `POST /api/calendar/preview` | Projection lecture seule unifiée (semaine/mois/année) des échéances budgétaires, fins de cycle, tâches et objectifs datés (`M_calendar_preferences`). |
| **Navigation, Exports OM & Temps réel (`navigation`, `object-management`, `N-1`)** | `N0`–`N2` / `N-1` | `GET /api/navigation/settings`, `GET /api/om/csv/:file` & `GET /api/om/export.zip` (via `POST /api/chub/telecharger`), `GET /api/changes` (via `GET /api/chub/flux`) | Personnalisation des libellés/ordres de menu, exports binaires CSV/ZIP authentifiés par CHUB et flux temps réel multi-onglets / multi-instances (`LISTEN/NOTIFY`, `revision`, `buildId`, `resync`). |
| **Autres applications `N3` inscrites (Jambe 1 & Jambe 2)** | `N3` | `famille` (72 demandes), `financer` (12), `programme` (63), `exp` (58), `forge` (24) | Applications complètes inscrites via `shared/applications/<app>.json` derrière le même catalogue CHUB. |
| **Exploitation & Forge Jambe 2 (`ops-*` · `:3420`) et Moteurs autonomes (`:3430`, `:3440`)** | `N2` / Hors-Jambe | 6 middlewares transverses `ops-savoir` (31), `ops-etats-outils` (16), `ops-gouvernance` (16), `ops-tickets` (12), `ops-mco` (10), `ops-2iam` (13) ; moteurs autonomes **2IAM** (`:3430`) et **Financement `F_`** (`:3440`, Option 3A, 6 demandes dédiées au [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)) | Routage Bi-CHUB `:3400` (`x-rjs-jambe`), schémas dédiés `"Program"`, `"Operations"`, `"2IAM"`, `"Financement"`. |

---

# Annexe 3 — Les 16 capacités Back-Office `BPM` prêtes mais non encore exposées dans « Mon projet de vie »

## A3.1 Capacités déjà codées, testées et exécutables dès aujourd'hui via `CHUB` (16 appels)

> Six autres capacités, autrefois rangées ici, servent dans « Mon projet de vie » et portent désormais l'étiquette `mon-projet-de-vie` : `PILOTAGE.CHIFFRE`, `PILOTAGE.METEO`, `PILOTAGE.DIRECTIVES`, `PILOTAGE.PERSPECTIVE_TRESORERIE`, `VISION.MODIFIER` et `PATRIMOINE.MODIFIER`.

Ces **16 capacités** sont **100 % opérationnelles côté Back-Office `BPM` (`N3`)** et immédiatement invocables via `ChubClient` sans aucune ligne de back-office supplémentaire :

Toutes portent l'exposition `mon-projet-de-vie-bo` :

- **Composition & assistant atomique (`3`)** : `CHUB.COMPOSITION.PREPARATION.LIRE`, `CHUB.COMPOSITION.PREPARER`, `CHUB.DEMARRAGE.EXECUTER` (assistant multi-étapes atomique `principal` ou `branch` avec références temporaires `new:<tempRef>`).
- **Horloge & navigation temporelle (`3`)** : `CHUB.CYCLE.HORLOGE.LIRE`, `CHUB.CYCLE.PERIODES.LISTER`, `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE`.
- **Diagnostic fin & analyses dédiées (`6`)** : `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`, `CHUB.MOUVEMENTS.REVENUS.LIRE`, `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE`, `CHUB.BUDGET.RECURRENCES.LISTER`, `CHUB.PLAFONDS.REVUE.LIRE` (analyse causale des dépassements de plafonds), `CHUB.OBJECTIFS.PROVISIONS.LIRE` (provisions mensuelles par objectif ajustées de l'inflation).
- **Clôture & branches rapides (`4`)** : `CHUB.CLOTURE.APERCU.LIRE`, `CHUB.CLOTURE.DIRECTE.EXECUTER`, `CHUB.PROJETS.BRANCHES_VIE.LISTER`, `CHUB.PROJETS.BRANCHE_VIE.CREER`.

## A3.2 Les 5 évolutions métier paramétrables (A à E) — désormais livrées, inactives par défaut

Les évolutions métier recensées dans [`docs/FINANCEMENT-PROJETS.md`](../FINANCEMENT-PROJETS.md) et le [Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md) sont désormais **toutes implémentées dans le socle (Lots 1 à 3)** et **gouvernées par des réglages par application** dans `/admin/<Module>` (tous à `false` ou `'monthly'` par défaut pour préserver intégralement les comportements existants ; détail complet dans [Tome 10 §20.3](./Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md#203-cinq-mécanismes-métier-paramétrables-a-à-e)) :

- **Évolution A — Actifs patrimoniaux, 3 modes de financement et valorisation signée par type (`patrimoine.actifsActifs`, `financement.modeInvestissementActif`)** : tables `PT_assets` / `PT_asset_valuations`, 7 demandes `CHUB.PATRIMOINE.{DETAIL,ACTIFS.*}`, séparation Liquidités / Valeur des actifs / Patrimoine total, appréciation ou dépréciation par type (`M_FUNC_valeur_actif`), bilans `investments` et projection duale `M10b`.
- **Évolution B — Réservation prévisionnelle de l'enveloppe sur le solde prévu (`financement.reserverEnveloppeSurPrevu`)** : reliquat d'enveloppe non payé ni engagé (`bpm.enveloppesReservees`) retranché de `bpm.soldeAttendu` sans double comptage ni impact sur la clôture.
- **Évolution C — Étalement multi-cycles d'un gros projet (`financement.etalementActif`)** : étalement `spread` sur `CHUB.PROJET.ENVELOPPE.ALLOUER`, provisions `spreadProvisions` dans les directives et `epargneAffecteeProjetsCents` dans le bilan figé à la clôture sans modifier `resultCents` ni `PT_capitalizations`.
- **Évolution D — Consolidation multi-budgets (`budget.consolidationActive`)** : double consolidation `bankTreasury` + `cycleAccounting` + périmètre `excluded` dans `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`, vérifiée par `C05`.
- **Évolution E — Cadences de cycle multi-fréquences et catégories de charges (`cycle.cadenceCycleDefaut`, `cycle.cadencesAutorisees`, `budget.categoriesChargesActives`)** : support de `monthly`, `quarterly`, `weekly` et `biweekly` dans `M7` (gelé dès la 1re clôture) et activation optionnelle de `MB_charge_categories`.
