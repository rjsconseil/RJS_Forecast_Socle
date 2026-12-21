# Bible `CHUB` — Tome 5 : Délimitation Moteur (`M_`), Transmission `M_EXT_` & Symétrie des 5 Sections

> **Statut** : Référence architecturale (Série B · Tome 5/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`), de [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md) et du [Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md).
> **Strates couvertes** : découpe horizontale stricte **`S1` Cœur SQL `M_` · `S2` Enveloppe `N-1` · `S3` Modules `N0`–`N3` · les 5 sections fonctionnelles (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) + `FN_`**.
> **Principe de lecture** : ce tome renverse la lecture du Socle `00` (organisé par domaine `BPM`) pour tracer au scalpel la frontière entre la **technologie agnostique du moteur** et le **métier produit**. Toutes les matrices de référence (organes `M1`–`M10`, 12 pistons SQL, 14 extensions JS, 9 zones, 9 flux inter-sections et table de préfixes) figurent en **Annexes**.

---

## 1. Frontière absolue du Moteur pur (`S1 SQL M_` + `S2 Enveloppe N-1`)

### 1.1 Les trois lois constitutives du Moteur `M_`
Un composant, une table ou une fonction n'appartient au **Socle Moteur `M_`** (préfixe SQL absolu `M_` dans `current_schema()`, préfixe JS `m_` dans `base-de-donnees/moteur/`, `shared/moteur/` et `api/src/moteur/`) que s'il satisfait simultanément trois critères non négociables :
1. **Zéro dépendance montante** : le moteur n'importe jamais `api/src/modules/`, `api/src/produit/` ni `shared/produit/`. Aucune référence aux tables métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`) ni aux routes ou noms d'interfaces (`bpm-astra`, `mon-projet-de-vie`) n'est tolérée. Le préfixe `M_` surpasse même les préfixes de sorte SQL (`FUNC_`, `PROC_`, `VIEW_`, `TRIG_`) afin qu'un simple tri alphabétique dans PostgreSQL isole instantanément tout le moteur.
2. **Extractibilité boîte noire prouvée** : les trois dossiers moteur (`M_ENGINE_VERSION = '3.0.0'`) doivent pouvoir être copiés physiquement hors du dépôt, sans `sections.json` ni aucun fichier produit, et faire tourner une application financière tierce de bout en bout (vérifié mécaniquement par `moteur-autonome.test.mjs` et `moteur-extraction.test.mjs`).
3. **Spécialisation assumée « Forecast financier & Angular » (Arbitrages D1 et D3)** : notre moteur est un moteur de prévision financière conçu pour s'intégrer dans une application Angular. Par conséquent, les organes génériques de prévision financière (enveloppes `M_envelopes*`, plafonds `M_budget_caps`, cycles `M_cycle_links`/`M_cycles`, clôtures `M_closures`/`M_closing_decisions`, instantanés `M_snapshots*`, simulateur de trajectoire `M10b`) ainsi que l'outillage d'introspection Angular et la taxonomie de Frontière #1 (`m_flux.mjs`) font **légitimement partie du moteur**. En revanche, toute règle qui relie ces organes à un concept produit particulier — par exemple la valorisation horaire des tâches (`FN_envelope_rules`), la composition `BPM` (`CL_bpm_compositions`) ou les types d'objectifs de vie (`PT_life_goals`) — vit strictement **au-dessus du moteur**.

### 1.2 Organisation interne des 10 organes du Moteur (`M1` → `M10`)
Les dix organes forment deux grands ensembles complémentaires (inventaire synthétique en **Annexe A**) :

#### 1.2.1 Organes d'infrastructure et d'exécution (`M1` à `M5`)
- **`M1` (Noyau, registre & portée)** : enregistre les modules dans l'ordre `N0 → N3`, applique les principes `P1`–`P6` au runtime (`m_portee`), gère le contexte d'exécution, les validations de base, l'horloge et le catalogue des 37 codes `DomainError`.
- **`M2` (Stockage partitionné & performance PG)** : porte l'isolation multi-tenant par `user_id`, les transactions `REPEATABLE READ`, les brouillons Copy-on-Write, le versionnement O(1) (`M_versions`, `M_empreintes`, `M_lancements`), l'installation déclarative et le rechargement sans perte des bases vivantes.
- **`M3` (Object Management & intégrité)** : impose que toute mutation passe par `om.create` / `om.update`, gère l'idempotence (`requestKey`), la concurrence optimiste (`expectedRevision`), les transitions légales (`M_etats` / `M_transitions`), les vues d'intégrité (`M_VIEW_garanties`, `M_VIEW_orphelins`), la taxonomie des 4 classes de flux (`m_flux`) et les cibles sémantiques (`m_cibles`).
- **`M4` (Calculs pré-compilés, réglages & RBAC)** : héberge le pré-compilateur `@formule` (`M_traitements` → PL/pgSQL `STABLE` à plans génériques), le générateur `M_PROC_declarer_procedure` (tables `<SEC>_res_*` + `PROC_*` + graphe vivant `M_procedures`), les paramètres et les droits RBAC par famille.
- **`M5` (HTTP, temps réel, `CHUB` générique & RJSF Texte)** : enrobe le transport sécurisé (CSRF, sessions, throttling `M_limites`, SSE + `LISTEN/NOTIFY`), le bus générique `m_chub_bus` + table statique `M_interfaces`, le moteur pur de phrases à trous `m_texte`, le chargeur d'applications autonomes et l'introspection Angular.

#### 1.2.2 Organes financiers et temporels génériques (`M6` à `M10`)
- **`M6` (Temps civil UTC, récurrences & calendrier)** : calcule les occurrences récurrentes en O(1) (`M_FUNC_occurrences`), unifie les flux temporels (`M_EXT_1_flux`) et sert le calendrier paramétrable (`M_calendar_preferences`, `M_VIEW_calendrier`).
- **`M7` (Cycles ancrés, clôture & instantanés Live-or-Frozen)** : gère les cycles mensuels (`1..28`), le journal d'activité, la checklist générique de points (`M_EXT_2_points`), les reports (`M_closing_decisions`) et le gel d'instantanés immuables (`M_snapshots` / `M_snapshot_items`).
- **`M8` (Enveloppes de financement génériques)** : stocke et règle la mécanique générique d'enveloppes, demandes, dépassements, retours et abandons (`M_envelopes*`, `M_EXT_2_enveloppes`), traduite vers les domaines consommateurs via `M_EXT_T_enveloppe`.
- **`M9` (Taxonomie hybride & plafonds Live-or-Frozen)** : unifie catalogues standard et personnalisés (`M_EXT_1_taxonomie`), gère la machine à 3 états des plafonds (`active`/`pending`/`removed` dans `M_budget_caps`) avec bascule native sur `M_snapshot_items` en période close (`M_EXT_2_plafonds`), et expose les primitives de grand livre et de tendance glissante (`M_FUNC_tendance_glissante`).
- **`M10` (Hiérarchie, simulateur `M10b` & signaux)** : fournit les briques d'arbre parent ← enfants, le simulateur pluriannuel composé (consommateurs vs réservants LIFO) et les primitives d'évaluation de signaux et de parcours.

---

## 2. La transmission `M_EXT_` vue depuis le fonctionnel (30 identifiants, 0 piston mort)

Si le préfixe `M_` isole le moteur, le préfixe **`M_EXT_`** est l'arbre de transmission qui permet à la puissance du moteur de passer vers les middlewares `N2` et les applications `N3` sans jamais contaminer le moteur. Le garde-fou `controle:moteur` garantit qu'il existe exactement **0 piston mort** (chaque bus d'admission est alimenté et consommé, chaque étage dérivé est consommé hors de sa définition).

```mermaid
flowchart LR
  subgraph M_N23["Strate 3 · Modules Métier (N1 Core · N2 Budget/Financement/Patrimoine · N3 BPM)"]
    MOD_B["budget (MQ_ / MB_)"]
    MOD_P["patrimoine (PT_)"]
    MOD_C["core (MP_)"]
    MOD_BPM["bpm (N3)"]
  end

  subgraph E0["Étage 0 · 7 Bus d'admission SQL (M_EXT_0_*)"]
    B1["M_EXT_0_mouvements\nM_EXT_0_series\nM_EXT_0_elements\nM_EXT_0_liens_enveloppes\nM_EXT_0_taxonomie"]
    B2["M_EXT_0_evenements"]
    B3["M_EXT_0_points (3 branches)"]
  end

  subgraph E12["Étages DAG strict j < k (SQL M_)"]
    E1["Étage 1 : M_EXT_1_flux · M_EXT_1_taxonomie"]
    E2["Étage 2 : M_EXT_2_enveloppes · M_EXT_2_points · M_EXT_2_plafonds"]
  end

  MOD_B --> B1
  MOD_P --> B2
  MOD_BPM --> B3
  B1 --> E1 --> E2
  B2 --> E1
  B3 --> E2
  E2 -->|"Lectures 2-RTT + Leviers JS M_EXT_{C,G,H,T,L}"| MOD_BPM
```

### 2.1 Les 3 étages SQL en DAG strict (`j < k`)
- **Étage 0 — Les 7 bus d'admission (`M_EXT_0_*`)** : c'est la seule porte d'entrée par laquelle les modules métier présentent leurs données au moteur. `budget` branche 5 bus (`mouvements`, `series`, `elements`, `liens_enveloppes`, `taxonomie`), `patrimoine` branche `evenements` (avec la note terrain connue sur l'écart de colonnes héritées), et `bpm` branche `points` (les 3 branches `UNION ALL` de la checklist de clôture). Lorsqu'aucun module n'alimente un bus (moteur nu), `m_compilerExtensionsSql` génère une vue vide typée (`WHERE false`), permettant au moteur de tourner à vide sans erreur.
- **Étage 1 — Les 2 vues de projection (`M_EXT_1_*`)** : `M_EXT_1_flux` fusionne mouvements réels et occurrences récurrentes sans double comptage ; `M_EXT_1_taxonomie` unifie les postes standard et personnalisés par partition.
- **Étage 2 — Les 3 vues d'agrégation (`M_EXT_2_*`)** : `M_EXT_2_enveloppes` calcule plafonds, consommé et disponible des enveloppes ; `M_EXT_2_points` croise les points ouverts avec `M_closing_decisions` ; `M_EXT_2_plafonds` implémente le **Live-or-Frozen natif en SQL** en basculant automatiquement sur `M_snapshot_items (kind = 'cap')` dès qu'un `closureId` est fourni. *(Spécification complète en **Annexe B**.)*

### 2.2 Les 5 familles d'extensions JavaScript typées (`M_EXT_<C|G|H|T|L>_*`)
Côté Enveloppe JS (`S2 N-1`), 14 extensions typées encadrent toute interaction transversale (table complète en **Annexe C**) :
- **Contrats (`C` — 2)** : `M_EXT_C_schema` permet à chaque module de déclarer ses tables, index, `CHECK` et FK composites compilés par `m_installer` ; `M_EXT_C_contratsEtage0` fixe le typage SQL des 7 bus étage 0.
- **Gardes bloquants (`G` — 3)** : `M_EXT_G_DeplacementTacheFinancee` protège l'intégrité des tâches financées lors d'un déplacement en `N1 core` ; `M_EXT_G_PointDepartFige` verrouille irrévocablement le stock et la date d'ouverture du patrimoine (`409 FROZEN_FIELD`) ; `M_EXT_G_CategorieChargeValide` contrôle les catégories de charge en `N2 budget`.
- **Hooks réactifs synchrones (`H` — 2)** : `M_EXT_H_SyncNomBudgetSurProjet` propage le renommage d'un projet noyau vers son budget ; `M_EXT_H_RetourTacheTerminee` déclenche le revenu promis dans `M_envelope_returns` dès que la tâche passe à `done`.
- **Traducteurs (`T` — 2)** : `M_EXT_T_enveloppe` et `M_EXT_T_enveloppeProjet` enrichissent les objets génériques `M_envelopes` avec les règles `FN_envelope_rules` et les tâches.
- **Leviers d'écriture atomiques (`L` — 5)** : `M_EXT_L_muter` (mutations standardisées OM), `M_EXT_L_figer` (instantanés `M_snapshots` au `COMMIT`), `M_EXT_L_reporter` (décisions `M_closing_decisions`), `M_EXT_L_cloturer` (exécution des reports glissants) et `M_EXT_L_plafond` (états `M_budget_caps`).

---

## 3. Symétrie des 5 sections fonctionnelles et des 4 zones techniques

Le catalogue `shared/sections.json` divise le périmètre du socle en **5 sections métier souveraines** (chacune avec son préfixe SQL, son verbe directeur, sa promesse et son domaine de décision exclusif) et **4 zones techniques** (`M_`, `FN_`, `REG_`, `SY_`). Les **5 applications autonomes** (`AA_<SEC>_*`) se construisent *à l'extérieur* du socle sur cette même géographie en 5 sections (voir [Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)).

### 3.1 Souveraineté des 5 sections métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`)
1. **Mon quotidien (`MQ_` — *« vivre le cycle »*)** : décide de **ce qui s'est réellement passé** (règlements, montants et dates réels, mouvements imprévus) dans `MQ_operations`. Elle délègue au moteur le temps civil (`M6`), le calendrier et la mécanique OM (`M3`).
2. **Mes projets (`MP_` — *« réaliser »*)** : décide des projets noyau, de leurs tâches et de l'avancement temps (`MP_core_projects`, `MP_tasks`). Elle délègue la hiérarchie (`M10`), le stockage d'enveloppes (`M8`) et la réactivité inter-modules (`M_EXT_H_*`).
3. **Mon budget (`MB_` — *« prévoir »*)** : décide du cadre prévisionnel récurrent, des budgets (`life`/`standard`), des postes et de l'épargne visée (`MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`). Elle délègue la surveillance de plafonds à `M9` (`M_budget_caps`) et le dépliage d'occurrences à `M6`.
4. **Patrimoine (`PT_` — *« accumuler et fixer le cap »*)** : décide du point de départ, des capitalisations reçues, des corrections administrées et des objectifs datés (`PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals`). Elle délègue le verrouillage d'origine à `M_EXT_G_PointDepartFige` et la projection pluriannuelle à `M10b`.
5. **Cycles (`CL_` — *« valider et clôturer »*)** : porte la composition `BPM` (`CL_bpm_compositions`) et orchestre l'ancrage, la validation de clôture, les reports et les bilans en s'appuyant sur les tables génériques `M7` (`M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots*`).

### 3.2 Rôle exact de la zone transverse `Financement` (`FN_`) face au Moteur (`M_`)
Une distinction architecturale essentielle évite toute confusion :
- Les entités génériques d'enveloppes (`M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`) vivent dans le **Moteur (`M_`)** parce qu'elles sont réutilisables par toute application financière.
- La zone **`FN_` (Middleware `N2 financement`)** porte **exclusivement la spécialisation métier « tâches et projets »** : la table relationnelle 1-à-1 **`FN_envelope_rules`** (`ON DELETE CASCADE` sur `M_envelopes`, portant `taskFundingRequired`, `taskCostMode`, `hourlyRateCents`, `essential`) ainsi que les 4 tables de cache de ses procédures métier (`FN_res_enveloppes`, `FN_res_ventilations`, `FN_res_abandon`, `FN_res_reglements`). Ce préfixe `FN_` est donc intentionnel et permanent.

### 3.3 Circulation entre les 5 sections : les 9 flux officiels
Les cinq sections ne communiquent jamais de façon anarchique : toute circulation métier entre elles passe par **9 flux orientés officiels** (listés en **Annexe E**). `Budget` alimente `Quotidien` en échéances prévues (`Flux 1`) et `Projets` en enveloppes (`Flux 2`) ; `Projets` injecte ses flux dans `Quotidien` (`Flux 3`) ; `Quotidien`, `Budget` et `Projets` convergent tous trois vers `Cycles` lors de la clôture (`Flux 4, 5, 6`) ; `Cycles` capitalise le résultat dans `Patrimoine` (`Flux 7`) ; et `Patrimoine` referme la boucle en fixant l'épargne visée de `Budget` (`Flux 8`) et en finançant hors cycle les grands `Projets` (`Flux 9`).

---

## 4. Règle de localisation d'une logique & Principes `P1`–`P6`

### 4.1 Où doit vivre chaque catégorie de règle ?
Lorsqu'on lit ou conçoit une règle dans RJS Forecast, son emplacement est univoque :
- **Mise en scène, regroupement d'écrans (ex. volets dans Mouvements), ergonomie de jauge** → **`S6` Interface** (libre par habitacle, 0 duplication back-office).
- **Rétention d'IDs/révisions (`4a`), génération `requestKey` (`3`), confirmation 2 temps sur alerte, debounce SSE** → **`S5` Zone Tampon**.
- **Unicité de demande (`1 jeu de données = 1 appel`), séparation en 4 classes, choix et verrouillage de l'interface active** → **`S4` CHUB**.
- **Composition transversale multi-modules** (parcours 5 étapes, 6 volets `sante`, 36 métriques `bpm.*`, 6 `closingChecks`, 15 signaux météo) → **`N3` Application (`BPM`)**.
- **Règle métier d'un domaine réutilisable** (`operationGuard`, valorisation horaire `FN_envelope_rules`, `fundingSourceLocked`, `ONE_ACCORD_PER_TASK`) → **`N2` Middleware**.
- **Identité partagée des objets transverses** (projets, tâches, statuts, heures) → **`N1` Noyau (`core`)**.
- **Comptes, sessions, droits RBAC, paramètres, dictionnaire RJSF TM** → **`N0` Socle système**.
- **ACID, `M_versions` O(1), 2-RTT, `@formule`, `M_snapshots`, organes `M1`–`M10`** → **`S2/S1` Moteur `M_`**.

### 4.2 Les 6 principes d'isolation (`P1`–`P6`, appliqués au runtime par `m_portee`)
1. **`P1` — Lectures déclarées** : un module ne lit que les natures et lectures explicitement inscrites dans `reads`/`dependsOn` (`500 LAYER_VIOLATION` sinon).
2. **`P2` — Propriété exclusive d'écriture & zéro suppression physique** : seul le module propriétaire écrit ses natures via Object Management (`500 WRITE_OUTSIDE_DOMAIN` / `UNTRACKED_WRITE`) ; tout retrait est logique (`cancelled`/`removed`).
3. **`P3` — Dépendances strictement acycliques par niveau** : un module de niveau `Nk` ne dépend que de `<= Nk`, et le moteur `N-1` n'importe jamais `N0`–`N3`.
4. **`P4` — Zéro état ambiant** : toute lecture s'appuie sur l'état de la requête courante (`stateOf(ctx)`, sinon `500 AMBIENT_STATE`).
5. **`P5` — Étanchéité totale par partition `user_id`** : aucune lecture ni écriture hors partition du profil actif (`500 WRITE_OUTSIDE_PARTITION` / `404 NOT_FOUND`).
6. **`P6` — Unicité des calculs en base** : zéro calcul métier dupliqué en JavaScript (`controle:calculs-js = 0`) ; la base PostgreSQL est la seule source de vérité chiffrée.

---

# Annexes

## Annexe A — Cartographie des 10 organes du Moteur (`M1` → `M10`)

| Organe | Service générique rendu | Objets SQL `M_` principaux (`S1`) | Services JS `N-1` (`S2`) | Reste hors moteur (`N0`–`N3`) |
| :-: | --- | --- | --- | --- |
| **M1** | Registre, isolation `P1`–`P6`, 37 erreurs, validation, horloge | `M_tables`, `M_colonnes` | `m_registre`, `m_portee`, `m_erreurs`, `m_validation` | Déclarations des modules métier |
| **M2** | Stockage partitionné PG, ACID, CoW, `M_versions` O(1), rechargement | `M_store`, `M_partitions`, `M_versions`, `M_empreintes`, `M_lancements`, `M_resultats` | `m_sgbd`, `m_gestionnaire`, `m_brouillon`, `m_changements` | Schémas métier `<SEC>_*` |
| **M3** | Object Management, idempotence, `M_transitions`, flux 4 classes, cibles | `M_objet_meta`, `M_details`, `M_etats`, `M_transitions`, `M_diagnostics`, `M_VIEW_{orphelins,garanties}` | `m_om`, `m_inspecteur`, `m_flux`, `m_cibles` | 19 listes d'états produit (`shared/produit/etats.mjs`) |
| **M4** | Pré-compilateur `@formule`, auto-génération `PROC_*`, réglages, RBAC | `M_traitements`, `M_procedures`, `M_formules`, `M_reglages`, `M_listes`, `M_lectures` | `m_formules`, `m_reglages/*`, `m_lectures/*` | 36 métriques `bpm.*` et 99 calculs produit |
| **M5** | HTTP, CSRF, SSE/`LISTEN`, auth, RJSF Texte, `CHUB` générique, introspection | `M_interfaces`, `M_journal`, `M_limites` | `m_http`, `m_auth`, `m_chub_bus`, `m_chub`, `m_texte`, `m_applications`, `m_introspection/*` | `CHUB_CATALOGUE` (85), `CHUB_INTERFACES`, textes RJSF TM |
| **M6** | Temps civil UTC, récurrences O(1), calendrier unifié | `M_calendar_preferences`, `M_EXT_1_flux`, `M_VIEW_calendrier` | `m_temps`, `m_calendrier/*` | Sources calendrier métier |
| **M7** | Cycles ancrés `1..28`, clôture atomique, reports, instantanés Live-or-Frozen | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items` | `m_periodes`, `m_snapshots`, `m_cloture` | `bpm.verrouCycleSuivant`, 6 `closingChecks`, bilans |
| **M8** | Enveloppes, demandes, dépassements, retours, abandons | `M_envelopes`, `M_envelope_{requests,overruns,returns,abandonments}` | `m_enveloppes/m_regles` | `FN_envelope_rules`, `PROC_FN_*` |
| **M9** | Taxonomie hybride, plafonds Live-or-Frozen, grand livre & tendances | `M_budget_caps`, `M_EXT_1_taxonomie`, `M_EXT_2_plafonds`, `M_FUNC_tendance_glissante` | `m_plafonds` | Postes standard (`userType`), `withCapAlerts` |
| **M10** | Hiérarchie parent ← enfants, simulateur `M10b`, signaux & parcours | — | `m_hierarchie`, `m_simulateur`, `m_signaux` | Types d'objectifs, 6 volets `sante`, 15 signaux météo |

## Annexe B — Spécification des 12 pistons SQL (`M_EXT_0/1/2_*`)

| Étage | Piston SQL exact | Producteur (`S3` / `S1`) | Contrat & rôle | Consommateurs (`S1` / `S3`) |
| :-: | --- | --- | --- | --- |
| **0** | `M_EXT_0_mouvements` | `budget` (`MQ_operations`) | Mouvements ponctuels et règlements matérialisés | `M_EXT_1_flux`, `M_FUNC_enveloppe_flux` |
| **0** | `M_EXT_0_series` | `budget` (`MB_recurrences`) | Définitions récurrentes actives | `M_EXT_1_flux` (`M_FUNC_occurrences`) |
| **0** | `M_EXT_0_elements` | `budget` (`MP_tasks`) | Éléments financés (part, heures, statut) | `M_EXT_2_enveloppes`, `PROC_FN_ventilations` |
| **0** | `M_EXT_0_liens_enveloppes` | `budget` (`MB_budgets` ↔ `M_envelopes`) | Lien enveloppe ↔ entité consommatrice et parent | `M_EXT_2_enveloppes`, `M_FUNC_enveloppe_*` |
| **0** | `M_EXT_0_taxonomie` | `budget` (`MB_cost_centers` + std) | Référentiel des postes (`std:*` + `cc_*`) et sens | `M_EXT_1_taxonomie` |
| **0** | `M_EXT_0_evenements` | `patrimoine` (`PT_life_goals`) | Jalons datés vers le calendrier *(écart colonnes héritées signalé au Socle `00` §11.2)* | `M_VIEW_calendrier` |
| **0** | `M_EXT_0_points` | `bpm` (3 branches `UNION ALL`) | Opérations/échéances ouvertes/écartées + overruns + requests (`overrunId IS NULL`) | `M_EXT_2_points` |
| **1** | `M_EXT_1_flux` | Moteur `M6` | Chronologie unifiée réel + projeté sans double comptage | `M_VIEW_calendrier`, `PROC_MB_echeances` |
| **1** | `M_EXT_1_taxonomie` | Moteur `M9` | Taxonomie normalisée des postes par partition | `M_EXT_2_plafonds`, `PROC_MB_postes` |
| **2** | `M_EXT_2_enveloppes` | Moteur `M8` | Plafond effectif, consommé, disponible, dépassements | `PROC_FN_{enveloppes,ventilations,reglements,abandon}` |
| **2** | `M_EXT_2_points` | Moteur `M7` | Points de clôture croisés avec `M_closing_decisions` | `PROC_CL_cloture_points`, `PROC_CL_cloture` |
| **2** | `M_EXT_2_plafonds` | Moteur `M9` | Live-or-Frozen SQL (`M_budget_caps` vs `M_snapshot_items` `'cap'`) | `PROC_MB_postes`, `PROC_MB_postes_totaux`, `withCapAlerts` |

## Annexe C — Inventaire des 14 extensions JS typées (`M_EXT_<C|G|H|T|L>_*`)

| Famille | Identifiant exact | Rôle précis | Geste / appel déclencheur |
| :-: | --- | --- | --- |
| `C` | `M_EXT_C_schema` | Déclaration du schéma SQL de module (tables, index, `CHECK`, FK) | Installation / mise à jour base |
| `C` | `M_EXT_C_contratsEtage0` | Contrats de types SQL des 7 bus `M_EXT_0_*` | Démarrage & `controle:moteur` |
| `G` | `M_EXT_G_DeplacementTacheFinancee` | Bloque changement de `projectId` sur tâche financée | `N1 core` (`PUT /api/core/tasks/:id`) |
| `G` | `M_EXT_G_CategorieChargeValide` | Valide les catégories `MB_charge_categories` | Mutations `N2 budget` *(ignoré par BPM)* |
| `G` | `M_EXT_G_PointDepartFige` | Interdit modification de `openingStock`/`openingDate` déjà posés (`409 FROZEN_FIELD`) | `PATRIMOINE.MODIFIER`, `DEMARRAGE.EXECUTER` |
| `H` | `M_EXT_H_SyncNomBudgetSurProjet` | Synchronise le renommage d'un projet noyau vers son budget | `N1 core` (`PUT /api/core/projects/:id`) |
| `H` | `M_EXT_H_RetourTacheTerminee` | Déclenche `M_envelope_returns` en revenu dès `task.status = 'done'` | `N1 core` (`done`) ou `TACHE.RETOUR.CONFIGURER` |
| `T` | `M_EXT_T_enveloppe` | Projection enrichie d'une enveloppe moteur | Lectures `financement` / `bpm` |
| `T` | `M_EXT_T_enveloppeProjet` | Enveloppe enrichie de `FN_envelope_rules` et des tâches | `PROJETS.{VUE_ENSEMBLE,DETAIL}`, `TACHES.VUE_ENSEMBLE` |
| `L` | `M_EXT_L_muter` | Mutation atomique standardisée OM | 16+ commandes d'édition (`A5`/`A6`/`A7`) |
| `L` | `M_EXT_L_figer` | Persistance atomique `M_snapshots` + `M_snapshot_items` au `COMMIT` | `CLOTURE.FINALISER`, `CLOTURE.DIRECTE` |
| `L` | `M_EXT_L_reporter` | Écriture / annulation d'une décision de report dans `M_closing_decisions` | `CLOTURE.DECIDER` |
| `L` | `M_EXT_L_cloturer` | Exécution des reports glissants (`carried:true`) et passage à `'applied'` | `CLOTURE.FINALISER` |
| `L` | `M_EXT_L_plafond` | Écriture atomique d'état dans `M_budget_caps` (`active`/`pending`/`removed`) | `PLAFONDS.DEFINIR`, `initRecurringCaps` |

## Annexe D — Souveraineté des 9 zones & convention de préfixes SQL

| Zone | Préfixe | Strate | Collections / Tables propres | Délégué au Moteur `M_` |
| --- | :-: | :-: | --- | --- |
| 1 · Mon quotidien | `MQ_` | Métier | `MQ_operations` *(+ imports)* | Temps/occurrences `M6`, calendrier `M6`, OM `M3` |
| 2 · Mes projets | `MP_` | Métier | `MP_core_projects`, `MP_tasks` | Hiérarchie `M10`, enveloppes `M8`, hooks `M_EXT_H_*` |
| 3 · Mon budget | `MB_` | Métier | `MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories` | Plafonds `M_budget_caps` (`M9`), occurrences (`M6`) |
| 4 · Patrimoine | `PT_` | Métier | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals` | `M_EXT_G_PointDepartFige`, simulateur `M10b` |
| 5 · Cycles | `CL_` | Métier | `CL_bpm_compositions` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots*` (`M7`) |
| 6 · Financement | `FN_` | Technique `N2` | `FN_envelope_rules`, `FN_res_{enveloppes,ventilations,abandon,reglements}` | Stockage générique `M_envelopes*` (`M8`) |
| 7 · Moteur | `M_` | Technique `S1/S2` | `M_interfaces`, `M_envelopes*`, `M_cycle*`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_snapshots*`, `M_versions`, `M_formules`, `M_traitements`, … | — *(est le moteur)* |
| 8 · Réglages | `REG_` | Technique `N0` | `REG_parameters`, `REG_profile_parameters`, `REG_settings_{journal,rights,snapshots}` | Pré-compilateur `M4`, sync `M_interfaces` |
| 9 · Système | `SY_` | Technique `N0` | `SY_users`, `SY_credentials`, `SY_creation_requests` | Auth `M5`, idempotence `M3` |
| *(Hors-socle)* 5 AA | `AA_<SEC>_` | Hors-socle | Stockage isolé par application autonome (ex. 18 tables `AA_MP_*`) | Jonction E/S encadrée ([Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) |

## Annexe E — Les 9 flux inter-sections officiels (`shared/sections.json`)

| # | De → Vers | Flux officiel | Demandes `CHUB` / Pistons clés |
| :-: | --- | --- | --- |
| 1 | Budget → Quotidien | Échéances prévues | `M_EXT_0_series → M_EXT_1_flux` · `RECURRENCE.{REGLER,ECARTER,RETABLIR}` |
| 2 | Budget → Projets | Enveloppes | `M_EXT_T_enveloppeProjet` · `PROJET.ENVELOPPE.ALLOUER`, `TACHE.PART.*`, `DEPASSEMENT.*` |
| 3 | Projets → Quotidien | Flux des projets | `VIEW_MP_imputations` · `MOUVEMENTS.{REGISTRE,FLUX_PROJETS}`, `ENTREE.CREER` |
| 4 | Quotidien → Cycles | Réel du cycle | `M_EXT_0_mouvements`, `M_EXT_0_points` · `CLOTURE.PARCOURS.LIRE` |
| 5 | Budget → Cycles | Prévisions et plafonds | `M_EXT_2_plafonds` + `M_EXT_L_figer` (`kind='cap'`) · `BILANS.DETAIL.LIRE` |
| 6 | Projets → Cycles | Décisions de financement | `M_EXT_0_points` (branches 2 & 3) · `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` |
| 7 | Cycles → Patrimoine | Résultat capitalisé | `CLOTURE.FINALISER` → `PT_capitalizations` |
| 8 | Patrimoine → Budget | Épargne visée | `VISION.MODIFIER`, `PILOTAGE.DIRECTIVES.LIRE`, `OBJECTIFS.PROVISIONS.LIRE` |
| 9 | Patrimoine → Projets | Financement hors cycle | `PROJETS.CREER` (`fundingSource:'patrimoine'`), `projets.prelevementsPatrimoine` |
