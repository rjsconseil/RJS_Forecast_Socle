# Bible `CHUB` — Tome 11 : Le Moteur de Financement (`F_`), sa Transmission (`F_EXT_`), la Prise Hôte, le Relais `N2` & l'Application `N3`

> **Statut** : Tome dédié au second moteur autonome de la plateforme RJS Forecast, construit sur le modèle du [Tome 5](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) et des règles [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md).
> **Périmètre couvert** : **Moteur de Financement `F_` (`f_moteur/`, version `1.0.0+c9ac1b5df9d2`, `67` fichiers, `f_shell/f_shell.mjs`) · Transmission `F_EXT_` (`12` pistons `F_EXT_{1-5}_*`, `6` lectures `F_res_*` et `F_EXT_{A-Z}_*`) · Serveur HTTP Autonome hors-jambe `:3440` (`scripts/serveur-financement.mjs`, `adaptateur-financement.mjs`, `6` demandes `CHUB.MOTEUR_FINANCEMENT.*`, détaché de la Jambe 2) · Prise générique hôte (`m_moteur/api/m_objects/m_host.mjs`) · Relais `N2` (`api/src/modules/financement/`) · Application `N3` (`api/src/modules/financer/`, `/financement`, `12` demandes `CHUB.FINANCER.*`)**.
> **Convention de langue** : le préfixe de premier niveau `F` vient du mot français *Financement*, pour l'identifier immédiatement à côté du moteur principal `M_`. Le code interne du moteur reste écrit en anglais, comme partout dans le socle.

## Suivi des versions du Tome 11

| Version | Date | Nature de l'évolution |
| :-: | :-: | --- |
| **1.0** | 2026-12-25 | Création initiale : architecture complète du Moteur de Financement `F_` (`F1`–`F5` général + `F6`–`F10` orienté Forecast), grammaire de transmission `F_EXT_` et ses étages, modes d'exploitation autonome et branché, prise générique `m_platformHost`, remplacement du module `N2` Financement par le relais sans règle métier, inscription de l'application vitrine `N3` « Financement » (`shared/applications/financer.json`, interface `4` `/financement`) et règles de nommage contrôlées en CI. |
| **1.1** | 2026-12-26 | Ajout du Chapitre 7 (procédure d'extraction hors dépôt, installation sur base PostgreSQL 17.12 vierge, résultats complets des 3 montages du banc d'épreuve autonome, observations terrain et notation de robustesse) ; alignement des 5 précisions relevées dans `RJSF-MR-02 §25` (`F_procedures`, `F_objects`/`F_VIEW_integrity` en `F1`/`f_script.mjs`, 24 leviers dont 23 routés, relais N2) et mise à jour `mon-projet-de-vie` (Lot 1.1). |
| **1.2** | 2026-12-26 | **Lot 1 — Bascule réelle en production sur le schéma `"Financement"` & autonomie `9,8 / 10`** : installation du schéma `"Financement"` dans le cycle Forecast (`base-de-donnees/installation/financement.mjs`, miroirs synchrones même transaction, reprise sans perte, vérification dans `base:verifier`, empreinte `m_version.mjs`) ; remplacement des 417 lignes de calculs dupliqués de `10-financement-fn.sql` par un adaptateur mince vers `"Financement"."F_EXT_*"` ; purge de 17 exports morts dans `api/src/modules/financement/api.mjs` et routage des lectures d'enveloppes N2 ; finitions d'autonomie `F_` (`F_PISTON` souple, injection `{ fail, error }` dans `F_EXT_G_*`, historique `F_setting_history` + `listSettingHistory`, purge `F_PROC_purge_journal` + `storage.purgeJournal`, repli déterministe `F_DEFAULT_LOCALE` / `f_resolveLocale`) ; garde-fous CI `f-equivalence-croisee.test.mjs` et `f-moteur-autonome-ci.test.mjs`. |
| **2.0** | 2026-12-30 | **Option 3A — Hermétisme SQL 100 % & Serveur HTTP Autonome `:3440` (détachement Jambe 2)** : `f_moteur/` passe à **`67` fichiers** (`+f_shell/f_shell.mjs`, `+pistons/F_EXT_4_item_balances.sql`, version live `1.0.0+c9ac1b5df9d2`) ; schéma `"Financement"` **100 % hermétique** (`F_EXT_sql: []`, **`0` dépendance `pg_depend` externe**, **`31` tables**, `8` vues, **`32` fonctions**, **`13` procédures**, `45` triggers = **`129` objets `F_objects`**, `46` états, **`12` pistons**, **`6` lectures `F_res_*`** incluant `F_res_balances`) ; pont client `PROC_FN_sync_*` alimentant les boîtes `F_*` et lecture directe des `6` `F_res_*` par `10-financement-fn.sql` ; déploiement du **Serveur Autonome hors-jambe `:3440`** sur le Pivot `rjs-moteur-autonome-v1` (`scripts/serveur-financement.mjs`, `shared/moteurs-autonomes/adaptateur-financement.mjs`, **`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`**, `SOCLE_PG_URL_FINANCEMENT`) ; **Jambe 2 totalement détachée** (`jambe2Detachee: true`, `prefixeJambe2: null`) ; actualisation du relais N2 (`7` fichiers effectifs) et de l'application N3 `financer` (**`12` demandes `CHUB.FINANCER.*`**, `textes-du-site.json` `4,8 Ko`) ; preuve automatisée `api/test/financement-autonome-3a.test.mjs`. |
| **2.1** | 2026-12-31 | **Volumétrie 1,5 M profils (PR `#358`) & duplication Multi-CHUB (PR `#360`)** : ajout de l'index `F_fingerprints_user` sur `F_fingerprints (user_id)`, filtre `e.user_id = p_profile` sur `F_EXT_4_envelopes` et `F_EXT_4_sources`, et `fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02` sur `F_versions`. En architecture **Multi-CHUB** ([`MULTI-CHUB.md`](./MULTI-CHUB.md)), **chaque CHUB dispose de sa propre copie hermétique du Moteur de Financement** (`"Financement"` pour `public`, `"Financement_<schema>"` pour chaque CHUB supplémentaire installé par `npm run base:installer:chub`) ainsi que d'un service HTTP autonome optionnel dédié (`financing.servicePort`, jamais partagé entre deux CHUB). |

---

## Sommaire du Tome 11

- [1. Genèse, qualification et règles de nommage absolues (`F_` / `f_`)](#1-genèse-qualification-et-règles-de-nommage-absolues-f_-f_)
- [2. Les Deux Parties du Moteur de Financement : Général (`F1`–`F5`) et Orienté Forecast (`F6`–`F10`)](#2-les-deux-parties-du-moteur-de-financement--général-f1f5-et-orienté-forecast-f6f10)
- [3. La Transmission `F_EXT_` : frontière hermétique, étages SQL et familles JavaScript](#3-la-transmission-f_ext_--frontière-hermétique-étages-sql-et-familles-javascript)
- [4. Exploiter le moteur : Autonome, Hermétique Option 3A et Serveur HTTP `:3440`](#4-exploiter-le-moteur--autonome-hermétique-option-3a-et-serveur-http-3440)
- [5. Intégration dans Forecast : la prise générique, le relais `N2`, l'application `N3` & le Pivot `:3440`](#5-intégration-dans-forecast--la-prise-générique-le-relais-n2-lapplication-n3--le-pivot-3440)
- [6. Faire grandir le moteur : ajouter un organe ou une famille de pistons](#6-faire-grandir-le-moteur--ajouter-un-organe-ou-une-famille-de-pistons)
- [7. Extraction, installation autonome sur base vierge et banc d'épreuve du Moteur de Financement (`F_`)](#7-extraction-installation-autonome-sur-base-vierge-et-banc-dépreuve-du-moteur-de-financement-f_)
- [Annexes](#annexes)

---

# 1. Genèse, qualification et règles de nommage absolues (`F_` / `f_`)

## 1.1 Pourquoi un second moteur autonome ?

Le Tome 5 (Chapitre 7) montrait déjà que la zone `FN_` jouait un rôle singulier dans Forecast : elle portait un vrai moteur de financement complet (enveloppes, parts, dépassements, demandes, facturation, retours, abandon), suffisamment riche pour devenir un jour un moteur réutilisable hors de Forecast — y compris dans des logiciels à l'architecture radicalement différente.

Plutôt que d'alourdir le moteur principal `M_` ou de laisser le financement couplé au reste de Forecast, nous avons appliqué au Financement **les mêmes principes industriels qu'au moteur `M_`**, dans un dossier unique et extractible : `f_moteur/`.

## 1.2 Ce qui qualifie une pièce pour appartenir au moteur `F_`

Une pièce (table SQL, fonction, vue, piston, module JavaScript ou règle de validation) n'entre dans le moteur de Financement que si elle satisfait **quatre critères cumulatifs** :

1. **Marquage exclusif `F_` / `f_`** : tout ce qui appartient au moteur commence par `F_` en base de données (tables, vues, fonctions, procédures, déclencheurs, index) ou pour ses constantes et pistons `F_EXT_*`, et par `f_` en JavaScript (fichiers, dossiers internes, fonctions, variables). Ce préfixe passe avant les préfixes de sorte (`FUNC`, `PROC`, `VIEW`, `TRIG`), exactement comme pour `M_`.
2. **Zéro dépendance sortante** : `f_moteur/` n'importe **que lui-même et Node.js** (`node:*` et `pg` via la connexion fournie par l'hôte). Il n'importe ni le moteur `M_`, ni `api/src/modules/`, ni `api/src/produit/`, ni `shared/produit/`.
3. **Zéro mot de l'hôte** : aucun préfixe métier de Forecast (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`, `FB_`, `REG_`, `SY_`, `AA_`), aucune route produit (`/bpm-astra`, `/mon-projet-de-vie`) ni aucun nom d'application (`bpm`, `famille`) n'apparaît dans `f_moteur/`.
4. **Extractibilité prouvée en boîte noire** : à chaque exécution des tests (`api/test/f-moteur-base.test.mjs`), le dossier `f_moteur/` est copié hors du dépôt dans un répertoire temporaire vierge, installé dans un schéma PostgreSQL vide, exécuté de bout en bout puis désinstallé sans trace.

## 1.3 Interdiction symétrique hors du moteur et garde-fous bloquants

Une expression régulière simple (`^[Ff]_`) doit permettre d'isoler 100 % du moteur de Financement, et **uniquement** lui. Cette règle s'impose en sens inverse à tout le reste du dépôt et de la base :

- **Dans le code** (`f_moteur/f_control.mjs`, appelé par `npm run controle:moteur -- --verifier`) :
  1. Hors de `f_moteur/`, aucun fichier, dossier, symbole ou identifiant *custom* ne peut commencer par `F_` ou `f_`, à la seule exception des branchements normalisés `F_EXT_*` qui respectent la grammaire. Les zones `FN_` et `FB_` ne sont pas touchées par l'interdiction (`FN_` ≠ `F_`).
  2. Seuls les appelants déclarés (`callers` : le relais `api/src/modules/financement/index.mjs` et les scripts de contrôle) peuvent importer et invoquer des noms `f_*` / `F_*`, sans jamais en déclarer de nouveaux.
  3. Dans `f_moteur/`, toute pièce porte le préfixe, aucune pièce ne tourne à vide (zéro code mort) et la partie générale n'importe jamais la partie orientée Forecast.
- **Dans PostgreSQL** (`F_VIEW_integrity`, vérifiée à l'installation et via `services.inspect`) :
  - Tout objet commençant par `F_` ou `f_` présent dans le schéma du moteur ou dans un autre schéma sans être inscrit dans le registre `F_objects` est signalé comme `intruder` et bloque l'installation.
  - Tout objet attendu absent est signalé comme `missing`.

---

# 2. Les Deux Parties du Moteur de Financement : Général (`F1`–`F5`) et Orienté Forecast (`F6`–`F10`)

À l'image du moteur `M_` (Moteur Général `M1`–`M5` + Moteur Forecast `M6`–`M10`), le Moteur de Financement `F_` est organisé en une **succession évolutive d'organes**, numérotés `F1…Fn` et regroupés dans un seul manifeste (`f_moteur/shared/f_manifest.mjs`) :

- **Moteur de Financement général (`F1` à `F5`)** : toutes les fondations techniques d'un moteur financier réutilisable ailleurs. **Les enveloppes en sont strictement exclues** (vérifié par test automatisé dans `api/test/f-moteur-assemblage.test.mjs`). Un autre logiciel peut monter `F1`–`F5` seul et y greffer ses propres organes (un moteur de prêts, de facturation ou de subventions), comme le démontre l'organe d'essai `F11` (« Prêts »).
- **Moteur de Financement orienté Forecast (`F6` à `F10`)** : tout ce qui vit autour des **enveloppes de financement** : temps et flux, enveloppes multi-sources et leurs règles, répartition par sous-éléments, décisions (demandes, dépassements, facturation, contrôle des règlements), cycle de vie (abandon, libération, reprise, clôture, retours programmés).

**Règle d'indépendance entre parties** : un organe de la partie générale ne peut jamais déclarer de dépendance (`requires`) vers un organe orienté Forecast, et chaque organe ne voit au montage (`f_createEngine`) que les organes explicitement listés dans `requires` ou `together` (isolation dynamique par `Proxy`).

```mermaid
flowchart TB
  subgraph APP["APPLICATIONS & SOLUTIONS TIERCES"]
    FCAST["RJS Forecast\n(BPM, Budget Famille, Financement)"]
    AUTRE["Autre solution\n(Prêts, Facturation, Subventions…)"]
  end

  subgraph EXT["TRANSMISSION F_EXT_ (Frontière hermétique)"]
    TX["Prises d'admission F_EXT_0_* · Étages SQL F_EXT_1..5_* · Extensions JS F_EXT_C/G/H/L/T_*"]
  end

  subgraph FOR["MOTEUR DE FINANCEMENT ORIENTÉ FORECAST (F6 → F10)"]
    F10["F10 · Cycle de vie\nAbandon, libération, reprise, clôture, retours"]
    F9["F9 · Décisions\nDemandes, dépassements, facturation, règlements"]
    F8["F8 · Répartition\nParts, réserve, temps, jauges, sources"]
    F7["F7 · Enveloppes\nDotation, régime, plafond, règles, santé, partage"]
    F6["F6 · Temps et flux\nÉchéances répétées, horizon, mouvements"]
    F10 --> F9 --> F8 --> F7 --> F6
  end

  subgraph GEN["MOTEUR DE FINANCEMENT GÉNÉRAL (F1 → F5 · sans enveloppes)"]
    F5["F5 · Services\nAdresses neutres, description, intégrité"]
    F4["F4 · Calculs\nFormules compilées, réglages, lectures 2-RTT"]
    F3["F3 · Objets\nIdentité, révisions, transitions, gardes, suites"]
    F2["F2 · Stockage\nSchéma PostgreSQL, partitions, versions, boîtes d'entrée"]
    F1["F1 · Registre\nAssemblage, frontières, erreurs, contrôles de saisie"]
    F5 --> F4 --> F3 --> F2 --> F1
  end

  FCAST <--> EXT
  AUTRE <--> EXT
  EXT <--> FOR
  EXT <--> GEN
  F6 --> F4
```

## 2.1 Les 5 organes du Moteur de Financement général (`F1`–`F5`)

1. **`F1` — Registre (`f_moteur/shared/f_organs/f_registry.mjs`, `f_moteur/api/f_registry/f_registry.mjs`)** : assemble les organes et les branchements de l'hôte, applique les contrôles de saisie (`checks`), le formatage des montants et des dates (`F_EXT_T_format`), les traductions (`F_EXT_T_vocabulary`, `F_EXT_T_messages`) et la fabrique d'erreurs (`F_EXT_T_error`). Objets SQL (`f_moteur/base-de-donnees/f_registry.sql` + registre d'installation `f_script.mjs`) : `F_objects`, `F_states`, `F_transitions`, `F_FUNC_present_objects`, `F_VIEW_integrity`.
2. **`F2` — Stockage (`f_moteur/shared/f_organs/f_storage.mjs`, `f_moteur/api/f_storage/f_storage.mjs`)** : gère le schéma PostgreSQL propre au moteur (par défaut `Financement`), cloisonné par `user_id`, les compteurs de versions (`F_versions`), les reçus anti-doublon (`F_receipts`, rétention 30 jours), le journal (`F_journal`), sa procédure de purge paramétrable (`F_PROC_purge_journal` / `storage.purgeJournal`, garde-fou `>= 1` jour, défaut 30 jours) et les boîtes d'entrée (`F_EXT_L_feed`) quand un hôte verse ses lignes au lieu de brancher ses tables.
3. **`F3` — Objets (`f_moteur/shared/f_organs/f_objects.mjs`, `f_moteur/api/f_objects/f_objects.mjs`)** : fournit la gestion contrôlée des objets (identité, révision optimiste, transitions d'état, gardes `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions`, suites `F_EXT_H_*` et levier unifié `F_EXT_L_mutate`). Injecte `{ kind, mode, context, fail, error }` dans les gardes externes `F_EXT_G_*` pour permettre à tout hôte de lever des erreurs typées sans importer l'interne du moteur. S'appuie soit sur l'hôte natif PostgreSQL (`f_moteur/api/f_objects/f_native_host.mjs`), soit sur un hôte externe branché sur `F_EXT_C_host`.
4. **`F4` — Calculs (`f_moteur/shared/f_organs/f_calculations.mjs`, `f_moteur/api/f_calculations/f_calculations.mjs`)** : compile les formules réglables (`F_formulas`, `F_formula_values`) directement dans les fonctions SQL des pistons, gère les réglages (`F_settings`, `F_setting_values`) et leur historique d'audit optionnel (`F_setting_history` + `listSettingHistory`, conservé entre mises à niveau), enregistre les traitements et lectures (`F_treatments`, `F_procedures`), mémorise les résultats (`F_fingerprints`, `F_res_*`) et ouvre un lot de lectures en deux allers-retours (`F_PROC_open_batch`). Offre les prises `F_EXT_sql`, `F_EXT_C_readings` et `F_EXT_C_settings`.
5. **`F5` — Services (`f_moteur/shared/f_organs/f_services.mjs`, `f_moteur/api/f_services/f_services.mjs`)** : expose les 23 leviers routés par des adresses neutres (`handle`), publie l'auto-description du moteur (`F_EXT_L_describe` sur `GET /`) et exécute les contrôles d'intégrité (`F_EXT_L_inspect` sur `GET /integrity`, en interrogeant `F_VIEW_integrity` et les sondes `probe` des organes).

## 2.2 Les 5 organes du Moteur de Financement orienté Forecast (`F6`–`F10`)

6. **`F6` — Temps et flux (`f_moteur/shared/f_organs/f_time.mjs`, `f_moteur/api/f_time/f_time.mjs`)** : projette les dépenses répétées sur l'horizon d'engagement (`time.horizonDays = 365` jours par défaut), lit les mouvements et récurrences une seule fois via les prises d'admission `F_EXT_0_movements` et `F_EXT_0_series` (piston `F_EXT_1_movements`), et interroge l'hôte sur la période d'une date via `F_EXT_T_period`.
7. **`F7` — Enveloppes (`f_moteur/shared/f_organs/f_envelopes.mjs`, `f_moteur/api/f_envelopes/f_envelopes.mjs`)** : cœur métier du financement Forecast. Porte l'objet `envelope` (`F_envelopes`, incluant l'étalement optionnel `provisionPeriods`, `provisionPerPeriodCents`, `provisionStartKey`, `provisionedCents` et les formules `envelopes.provisionPerPeriod`, `envelopes.earmarked`, `envelopes.periodProvision`), ses règles figées à l'ouverture (`F_envelope_rules`), ses sources multiples (`F_envelope_sources`), sa trace d'abandon (`F_envelope_abandonments`), les 6 comportements modulables par enveloppe, le régime partagé pour groupes (`openShared`), la sonde d'intégrité (`f_probe.mjs`), la prise des cibles `F_EXT_C_targets`, le bus `F_EXT_0_links` et les pistons `F_EXT_1_rules`, `F_EXT_2_flows`, `F_EXT_4_envelopes`.
8. **`F8` — Répartition (`f_moteur/shared/f_organs/f_allocation.mjs`, `f_moteur/api/f_allocation/f_allocation.mjs`)** : ventile chaque enveloppe entre ses sous-éléments (tâches, lots, lignes) via la prise `F_EXT_0_items` et entre ses sources. Porte les 12 formules de répartition (part réservée, reste par unités de temps, coût du temps consommé, jauge de trésorerie, part inutilisée, reste par source) et les pistons `F_EXT_3_balances`, `F_EXT_4_sources`, **`F_EXT_4_item_balances`** (lecture `balances` → `F_res_balances`) et `F_EXT_5_items`.
9. **`F9` — Décisions (`f_moteur/shared/f_organs/f_decisions.mjs`, `f_moteur/api/f_decisions/f_decisions.mjs`)** : gère les demandes de part (`envelopeRequest` / `F_envelope_requests`), les dépassements (`envelopeOverrun` / `F_envelope_overruns`), la garde `F_EXT_G_onePendingOverrun`, la facturation à échéance (`billOverruns`), le contrôle de chaque règlement (`settlementOf`, lecture à la demande `settlements`) et les pistons `F_EXT_3_decisions` et `F_EXT_5_settlements`.
10. **`F10` — Cycle de vie (`f_moteur/shared/f_organs/f_lifecycle.mjs`, `f_moteur/api/f_lifecycle/f_lifecycle.mjs`)** : orchestre la libération (`releaseEnvelope`, statut `released` non terminal), l'abandon déterministe (`abandonEnvelope`, `abandonPlan`), la reprise (`resumeEnvelope`), la clôture définitive (`closeEnvelope`, statut `closed` terminal) et les retours financés programmés (`envelopeReturn` / `F_envelope_returns`, `setReturn`, `triggerReturn`), via les pistons `F_EXT_3_returns` et `F_EXT_5_abandonment`.

---

# 3. La Transmission `F_EXT_` : frontière hermétique, étages SQL et familles JavaScript

La transmission `F_EXT_` suit strictement la grammaire à 3 niveaux définie dans `f_moteur/shared/f_grammar.mjs` — symétrique de `M_EXT_` :

| Niveau | Syntaxe | Rôle | Règle d'assemblage |
| --- | --- | --- | --- |
| **1. Bus racine** | `F_EXT_<bus>` | Point d'entrée racine des branchements SQL de l'hôte | `F_EXT_sql` (liste de branches d'étage 0 ou de pistons 1..9 ajoutés) |
| **2. Étages DAG SQL** | `F_EXT_<0-9>_<nom>` | Pipeline de calcul ordonné par étage | **Règle DAG stricte `j < k`** vérifiée par `f_checkStage` : un piston d'étage `k` ne peut lire que des pistons d'étage strictement inférieur |
| **3. Familles JS à lettre** | `F_EXT_<A-Z>_<Nom>` | Extensions JavaScript typées (`F_LETTERS`) | 5 familles officielles extensibles : **`C`** Contrat, **`G`** Garde, **`H`** Suite, **`L`** Levier, **`T`** Traducteur |

## 3.1 Le pipeline SQL en 6 étages (`F_EXT_0_*` → `F_EXT_5_*`)

L'étage **0** constitue la **frontière hermétique d'admission** entre l'hôte et le moteur SQL : si l'hôte ne branche rien sur un bus `F_EXT_0_*`, le moteur lit automatiquement sa propre table d'entrée (`F_links`, `F_items`, `F_movements`, `F_series`) ou renvoie une vue vide typée. Les étages **1 à 5** calculent en cascade sans jamais mentionner aucune table de l'hôte :

```mermaid
flowchart LR
  subgraph E0["Étage 0 · Admission (Frontière hermétique)"]
    B0["F_EXT_0_versions · F_EXT_0_settings · F_EXT_0_formulas\nF_EXT_0_links · F_EXT_0_items · F_EXT_0_movements · F_EXT_0_series"]
  end

  subgraph E1["Étage 1 · Normalisation"]
    P1["F_EXT_1_rules\nF_EXT_1_movements"]
  end

  subgraph E2["Étage 2 · Flux"]
    P2["F_EXT_2_flows"]
  end

  subgraph E3["Étage 3 · Agrégats"]
    P3["F_EXT_3_balances\nF_EXT_3_decisions\nF_EXT_3_returns"]
  end

  subgraph E4["Étage 4 · Synthèses (3 pistons)"]
    P4["F_EXT_4_envelopes (lecture envelopes · F_res_envelopes)\nF_EXT_4_sources (lecture sources · F_res_sources)\nF_EXT_4_item_balances (lecture balances · F_res_balances)"]
  end

  subgraph E5["Étage 5 · Détails & Gardes (3 pistons)"]
    P5["F_EXT_5_items (lecture items · F_res_items)\nF_EXT_5_abandonment (lecture abandonment · F_res_abandonment)\nF_EXT_5_settlements (lecture settlements · F_res_settlements)"]
  end

  E0 --> E1 --> E2 --> E3 --> E4 --> E5
```

## 3.2 Les 5 familles de pistons JavaScript (`F_EXT_{C|G|H|L|T}_*`)

- **`C` (Contrat)** : ce que l'hôte déclare ou fournit au moteur — `F_EXT_C_host` (gestionnaire d'objets), `F_EXT_C_schema` (colonnes additionnelles sur un genre ou détail), `F_EXT_C_readings` (fournisseur de lectures calculées), `F_EXT_C_settings` (fournisseur de réglages en vigueur), `F_EXT_C_targets` (cibles financées et leurs callbacks de synchronisation).
- **`G` (Garde)** : refuse une écriture avant qu'elle ait lieu — `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions`, `F_EXT_G_onePendingOverrun` (plus toute garde libre ajoutée par l'hôte).
- **`H` (Suite / Hook)** : agit immédiatement après une écriture, dans la même transaction (extensible librement par l'hôte).
- **`L` (Levier)** : point d'entrée unique d'une action (24 leviers natifs répartis de `F2` à `F10` : 23 exposés sur des adresses neutres par `F5` + `F_EXT_L_mutate` interne en `F3`, plus tout levier libre ajouté par l'hôte).
- **`T` (Traducteur)** : adapte les conventions de l'hôte pour le moteur — `F_EXT_T_vocabulary`, `F_EXT_T_messages`, `F_EXT_T_format`, `F_EXT_T_error`, `F_EXT_T_period`.

---

# 4. Exploiter le moteur : Autonome, Hermétique Option 3A et Serveur HTTP `:3440`

Le point d'entrée `f_createEngine` (`f_moteur/api/f_engine.mjs`) et l'enveloppe d'encapsulation **`f_moteur/f_shell/f_shell.mjs`** supportent nativement **trois modes d'exploitation**, sans changer une seule ligne des organes :

| Mode | Montage | Base de données & Contrat SQL | Cas d'usage |
| --- | --- | --- | --- |
| **1. Autonome embarqué (boîte noire)** | `f_createEngine({ pool, schema })` + `f_install` | Schéma PostgreSQL `"Financement"` (`31` tables `F_*`, `12` pistons `F_EXT_*`, `6` lectures `F_res_*`) | Toute nouvelle solution hors Forecast, microservice de financement, ou moteur général `F1`–`F5` + organes sur mesure |
| **2. Branché Forecast — Option 3A hermétique (live V2.0)** | `f_createEngine({ assembly, context })` + pont client `base-de-donnees/installation/financement.mjs` | Schéma `"Financement"` **100 % hermétique** (`F_EXT_sql: []`, **`0` dépendance `pg_depend` cross-schéma** vers `public` ou `Program`) ; alimenté côté client par `PROC_FN_sync_{links,items,movements,series,settings,formulas,tout}` dans les boîtes `F_*` ; `10-financement-fn.sql` lit prioritairement les **`6` tables `F_res_*`** (`envelopes`, `items`, `balances`, `sources`, `abandonment`, `settlements`, repli `F_EXT_*`) | **RJS Forecast Jambe 1 en production** (`jambe2Detachee: true`, `prefixeJambe2: null`, `0` espace de noms Jambe 2) : zéro couplage SQL inter-schéma, zéro duplication de calcul, transactions ACID préservées |
| **3. Serveur HTTP Autonome hors-jambe `:3440` (Pivot `rjs-moteur-autonome-v1`)** | `scripts/serveur-financement.mjs` + `shared/moteurs-autonomes/adaptateur-financement.mjs` + `f_moteur/f_shell/f_shell.mjs` | Schéma `"Financement"` (`SOCLE_PG_URL_FINANCEMENT` dédié possible, sinon base principale), isolation cache `shared = true\|false` dans `F_fingerprints`, calculs éphémères `inputs` sans `persist` en `ROLLBACK` | **Service autonome hors-jambe `:3440`** routé par le Dispatcheur `:3400` (`/api/moteurs/financement`, **`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`**), supervisé dans `/healthz` (`4/4` healthy), redémarrable à chaud sans couper Jambe 1 ni Jambe 2 |

Les **`6` demandes autonomes exposées sur `:3440`** (`shared/moteurs-autonomes/adaptateur-financement.mjs`) :
- `CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE` : auto-description du moteur, organes, réglages, formules et contrat d'entrée ;
- `CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE` : état hermétique (`hermetique: true`, `dependancesExternesSql: 0`, `F_VIEW_integrity` = `0` anomalie) ;
- `CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER` : alimentation explicite des boîtes d'entrée `F_*` (`links`, `items`, `movements`, `series`, `settings`, `formulas`) ;
- `CHUB.MOTEUR_FINANCEMENT.CALCULER` : exécution des pistons/lectures (persistée dans `F_res_*` ou **éphémère en `ROLLBACK`** si `inputs` fourni sans `persist`) ;
- `CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE` : lecture directe des `6` tables matérialisées `F_res_*` ;
- `CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER` : exécution gouvernée d'un levier `F_EXT_L_*` via `f_shell.mjs`.

Dans tous les modes, l'hôte peut aussi ajouter des colonnes propres via `F_EXT_C_schema` (Forecast ajoute ainsi les 6 champs de l'aperçu d'abandon de Budget sur `envelope.details.abandonment`), personnaliser ses messages/erreurs/formats (`F_EXT_T_*`), et raccorder ses cibles (`F_EXT_C_targets`).

> **Détachement Jambe 2 & Duplication Multi-CHUB (`shared/exploitation/chubs.mjs`)** : en V2.0, le Moteur de Financement est totalement détaché de la Jambe 2 (`partage: false`, `symetrique: false`, `jambe2Detachee: true`, `prefixeJambe2: null` ; aucun module financement/budget/patrimoine dans `Program`). En topologie **Multi-CHUB** (PR `#360`), chaque CHUB supplémentaire déclaré dans `chubs[]` reçoit **sa propre copie dédiée `"Financement_<schema>"`** (ex. `"Financement_chub_retail"`) et, si `financing.servicePort` est renseigné, son propre service autonome `scripts/serveur-financement.mjs` — un CHUB sans `financing.servicePort` n'emprunte jamais le service autonome d'un autre CHUB.

---

# 5. Intégration dans Forecast : la prise générique, le relais `N2`, l'application `N3` & le Pivot `:3440`

Pour intégrer `F_` dans Forecast sans jamais briser l'herméticité des couches, quatre pièces s'emboîtent proprement :

```mermaid
flowchart TB
  subgraph N3["APPLICATIONS N3 (Appels signés · M_app_signatures + M_app_module_params)"]
    MPV["Mon projet de vie\nsig:app:mon-projet-de-vie · profil strict"]
    FAM["Budget Famille\nsig:app:famille · profil collaboratif"]
    FIN3["Financement (cockpit N3)\nsig:app:financer · profil standard\nInterface 4 · /financement"]
  end

  CHUB["Dispatcheur Bi-CHUB :3400\n12 CHUB.FINANCER.* + 16 CHUB.FINANCEMENT.* (:3410)\n6 CHUB.MOTEUR_FINANCEMENT.* (:3440)"]

  subgraph N2["MODULE RELAIS N2 · api/src/modules/financement/ (7 fichiers)"]
    REL["index.mjs · api.mjs · lectures.mjs · parametres.mjs · partage.mjs · routes.mjs · targets.mjs\nZéro règle métier · relaie actions, gestes, partage et FN-01"]
  end

  subgraph PRISE["PRISE GÉNÉRIQUE M3 · m_moteur/api/m_objects/m_host.mjs"]
    HOTE["m_platformHost(socle, { lectures, reglage })\nRéutilisable pour tout futur moteur externe"]
  end

  subgraph MOTEURF["MOTEUR AUTONOME FINANCEMENT F_ · f_moteur/ (67 fichiers) & :3440"]
    ENG["f_createEngine (F1 → F10) · f_shell.mjs\nServeur HTTP :3440 (adaptateur-financement.mjs)"]
  end

  subgraph PG["POSTGRESQL 17 (0 dépendance cross-schéma)"]
    DB1["public : M_envelopes* · PROC_FN_sync_* · 10-financement-fn.sql (6 FUNC_FN_*)"]
    DB2["Financement (hermétique) : 31 tables F_* · 12 pistons F_EXT_* · 6 F_res_*"]
  end

  N3 --> CHUB
  CHUB --> N2
  CHUB -->|"6 CHUB.MOTEUR_FINANCEMENT.*"| MOTEURF
  N2 --> PRISE
  N2 --> MOTEURF
  MOTEURF --> PRISE --> DB1
  MOTEURF --> DB2
  DB1 -.->|"PROC_FN_sync_* / F_res_*"| DB2
```

## 5.1 La prise générique d'un moteur externe (`m_moteur/api/m_objects/m_host.mjs`)

Installée dans l'organe `M3` du moteur principal, la fonction `m_platformHost(socle, { lectures, reglage })` ne connaît **ni le moteur `F_` ni aucune application**. Elle traduit Object Management et les lectures nommées de Forecast en contrat d'hôte universel :

- `hote.objets` : `read`, `command` (avec gestion de `tx.unchanged`), `viewOf`, `userOf`, `get`, `by`, `list`, `create`, `update`, `today` — toutes les écritures du moteur externe passent ainsi automatiquement sous contrôle `P1`–`P6`, transitions `M_transitions`, journal et reçus d'idempotence ;
- `hote.lectures(vue, nom)` : adapte une lecture nommée de Forecast (`socle.lecture`) en lot `{ get, by, all }` ;
- `hote.reglages(vue, cle)` : résout un réglage en vigueur pour l'application appelante ;
- `hote.erreur(code, message, details)` : instancie une `DomainError` traduite nativement par CHUB.

Tout futur moteur autonome (facturation, planification, trésorerie…) pourra se brancher sur Forecast via cette même prise sans modifier le cœur `M_`.

## 5.2 Le module relais `N2` (`api/src/modules/financement/`)

L'ancien module métier `N2` (1 691 lignes réparties sur `builders.mjs`, `commands.mjs`, `decisions.mjs`, `returns.mjs`, `views.mjs`) est **entièrement remplacé par un relais mince de `7` fichiers** (`api/src/modules/financement/` : `index.mjs`, `api.mjs`, `lectures.mjs`, `parametres.mjs`, `partage.mjs`, `routes.mjs`, `targets.mjs`) :

- `api/src/modules/financement/index.mjs` monte le moteur `F_` une fois par socle (`moteurDe`, via `m_platformHost`), branche les 6 comportements `financement.*` depuis `socle.configService(etat)` (qui tient compte de la signature de l'application appelante dans `M_app_module_params`), transmet les cibles (`financementTargets`) et la période (`financementPeriod`), déclare les champs additionnels de Budget via `F_EXT_C_schema`, puis relaie :
  - les gestes composables en transaction (`buildEnvelope`, `patchEnvelope`, `buildOverrun`, `buildRequest`, `upsertReturn`, etc.) ;
  - les actions autonomes (`createEnvelope`, `updateEnvelope`, `abandonEnvelope`, `releaseEnvelope`, `resumeEnvelope`, `closeEnvelope`, `createRequest`, `decideRequest`, `createOverrun`, `decideOverrun`, `billOverruns`, `setReturn`, `triggerReturn`) ;
  - les lectures (`listTargets`, `listEnvelopes`, `readEnvelope`, `envelopeFigures`, `abandonPlan`, `abandonPreview`, `decrireMoteur`) ;
  - le contrôle d'intégrité **`FN-01`** lui-même, délégué à `envelopes.probe(state)` du moteur `F_`.
- `api/src/modules/financement/partage.mjs` (30 lignes) relaie `ouvrirPartage` vers `envelopes.openShared` du moteur `F_` en conservant le vocabulaire symétrique des partages Budget et Patrimoine (`ouvrir`, `ajuster`, `doter`, `statuer`, `demander`, `decider`).
- **Zéro fuite `N3 → N2`** : le relais ne nomme aucune application (`bpm`, `famille`, `financer`), garanti par `api/test/admin-modules-config.test.mjs`.

## 5.3 L'application `N3` « Financement » (`shared/applications/financer.json`)

Pour exposer le moteur `F_` au niveau applicatif tout en respectant l'unicité des identifiants de modules (`financement` étant déjà l'identifiant du relais `N2`), l'application `N3` est inscrite par **sa seule fiche** `shared/applications/financer.json` :

- **Module serveur (`api/src/modules/financer/index.mjs`)** : `id: 'financer'`, `label: 'Financement'`, `level: 3`, `signature: 'sig:app:financer'`, `servicesAppeles: ['financement']`, réglage propre `financer.montrerPistons` (page `/admin/financer`).
- **Catalogue CHUB (`api/src/modules/financer/demandes.mjs`)** : **`12` demandes `CHUB.FINANCER.*`** couvrant le cockpit opérationnel complet (lecture + écritures gouvernées) :
  - *Lectures (`5`)* : `CHUB.FINANCER.MOTEUR.LIRE`, `CHUB.FINANCER.REGLES.LIRE`, `CHUB.FINANCER.ENVELOPPES.LISTER`, `CHUB.FINANCER.ENVELOPPES.LIRE`, `CHUB.FINANCER.ENVELOPPES.APERCU_ABANDON` ;
  - *Cycle de vie (`3`)* : `CHUB.FINANCER.ENVELOPPES.LIBERER`, `CHUB.FINANCER.ENVELOPPES.REPRENDRE`, `CHUB.FINANCER.ENVELOPPES.CLOTURER` ;
  - *Décisions & retours (`4`)* : `CHUB.FINANCER.DEPASSEMENTS.ARBITRER`, `CHUB.FINANCER.DEPASSEMENTS.FACTURER`, `CHUB.FINANCER.DEMANDES.ARBITRER`, `CHUB.FINANCER.RETOURS.DECLENCHER`.
- **Interface Angular (`web/src/app/financement/`)** : interface `id: 4`, code `financement`, adresse `/financement`, textes isolés dans `api/src/produit/textes/contenus/financement/textes-du-site.json` (**`4,8 Ko`** source, sans aucun texte de BPM ni de Budget Famille). Elle offre le pilotage complet des enveloppes du compte, des décisions et des retours, ainsi que la vue des deux parties du moteur et des 10 organes/pistons.
- **Règle des groupes `N3 ↔ N3`** : conformément à la règle d'architecture v1.1 (`M_app_groups`), `financer` ne pose aucun verrou interne sur ses fonctions et **aucun groupe `M_app_groups`** n'est créé tant qu'aucun appel `N3 ↔ N3` n'est requis.

---

# 6. Faire grandir le moteur : ajouter un organe ou une famille de pistons

## 6.1 Ajouter un organe `F11+`

L'architecture du moteur est conçue pour que sa liste d'organes évolue sans toucher à aucun mécanisme central :
1. Créer sa fiche déclarative dans `f_moteur/shared/f_organs/f_<nom>.mjs` (`code`, `id`, `part: 'general' | 'forecast'`, `requires`, `kinds`, `lists`, `settings`, `formulas`, `buses`, `pistons`, `readings`, `guards`, `hooks`, `levers`, `messages`).
2. Ajouter son code serveur dans `f_moteur/api/f_<nom>/f_<nom>.mjs` (exportant `f_mount`) et ses éventuels pistons SQL dans `f_moteur/base-de-donnees/pistons/F_EXT_<k>_<nom>.sql`.
3. Ajouter **une seule ligne** dans `F_ENGINE_ORGANS` de `f_moteur/shared/f_manifest.mjs`.
4. Vérifier avec `npm run controle:moteur -- --verifier` et `api/test/f-moteur-*.test.mjs`.

## 6.2 Ajouter une famille de pistons à lettre (`F_EXT_<A-Z>_*`)

Ajouter une seule entrée dans `F_LETTERS` (`f_moteur/shared/f_grammar.mjs`) : le registre, l'assembleur, l'installateur et `f_control.mjs` la reconnaissent aussitôt.

---

# 7. Extraction, installation autonome sur base vierge et banc d'épreuve du Moteur de Financement (`F_`)

Ce chapitre consigne la procédure opérationnelle d'extraction boîte noire du Moteur de Financement `F_` hors de RJS Forecast, son installation sur une instance PostgreSQL 17 vierge indépendante, ainsi que les résultats mesurés, les observations terrain et l'évaluation de robustesse issus du banc d'épreuve autonome initial du **26 décembre 2026** et de la **bascule Option 3A du 30 décembre 2026** (version moteur live **`1.0.0+c9ac1b5df9d2`**, PostgreSQL `17.12` sur macOS ARM64, Node.js `26.13.1`).

## 7.1 Procédure d'extraction et d'installation sur base vierge (pas à pas)

L'extraction n'emporte **aucun fichier** de RJS Forecast (`api/`, `base-de-donnees/`, `shared/`, `web/`, `scripts/`). Elle s'exécute en 5 étapes reproductibles :

1. **Extraction boîte noire** : copier le seul dossier `f_moteur/` (**`67` fichiers** : `f_control.mjs`, `f_shell/f_shell.mjs`, `shared/`, `base-de-donnees/` dont `12` pistons `pistons/F_EXT_*.sql`, `api/`) dans un répertoire projet vierge hors dépôt, avec un `package.json` ESM minimal (`"type": "module"`) et l'unique dépendance externe `pg` (pilote PostgreSQL).
2. **Contrôle d'intégrité des sources extraites** : appeler `f_controlSources({ root, engine, folders: [], hostWords })` (`f_moteur/f_control.mjs`). Résultat attendu : **0 anomalie** (préfixe `F_`/`f_` complet, zéro import sortant hors `node:*`, zéro référence produit, séparation stricte `F1`–`F5` vs `F6`–`F10`, respect du DAG `j < k`, zéro pièce morte).
3. **Provisionnement d'une base PostgreSQL 17 vierge** : initialiser un cluster isolé (`initdb`, port dédié) et créer une base vide (`createdb`). Aucune extension PostgreSQL particulière ni aucun schéma préexistant n'est requis ; le moteur crée lui-même son schéma (par défaut `"Financement"`).
4. **Assemblage & installation transactionnelle** :
   - Appeler `f_assemble({ organs, providers, locale: 'fr' })` (`f_moteur/shared/f_assembly.mjs`) — par défaut les 10 organes `F1`–`F10`, ou `F_GENERAL_ORGANS` (`F1`–`F5`) augmentés d'organes tiers.
   - Exécuter `f_install(client, { assembly, schema: 'Financement', sensors: true })` (`f_moteur/base-de-donnees/f_installer.mjs`). Les **16 étapes** s'exécutent dans **une seule transaction ACID** sous verrou consultatif (`pg_advisory_xact_lock`). La 16e étape recense tous les objets créés dans `F_objects` et vérifie `F_VIEW_integrity` = 0 anomalie avant `COMMIT`.
5. **Montage du moteur** : appeler `f_createEngine({ assembly, pool, schema: 'Financement', today })` (`f_moteur/api/f_engine.mjs`, ou via `f_moteur/f_shell/f_shell.mjs`). À la première connexion, le moteur compare l'empreinte calculée (`1.0.0+c9ac1b5df9d2`) à `F_FUNC_version_code()` en base et refuse tout démarrage en cas de dérive (`STORAGE_NOT_READY`).

## 7.2 Inventaire physique installé (`"Financement"` live Option 3A · `129` objets)

Sur une instance PostgreSQL 17.12 (base vierge ou live `rjs_forecast` Option 3A), `f_install` s'exécute en ~`63 ms` (réinstallation idempotente : `changed: false` ; mise à niveau forcée `force: true` : 0 perte de données, 0 anomalie, **`0` dépendance externe `pg_depend`**) et pose exactement **`129` objets** inscrits dans `"Financement"."F_objects"` :

| Catégorie PostgreSQL | Quantité | Détail clé |
| --- | :-: | --- |
| **Tables** | **`31`** | `14` tables techniques/catalogue (`F_objects`, `F_states`, `F_transitions`, `F_versions`, `F_receipts`, `F_journal`, `F_settings`, `F_setting_values`, **`F_setting_history`**, `F_formulas`, `F_formula_values`, `F_treatments`, `F_procedures`, `F_fingerprints`), `7` tables métier enveloppes (`F_envelopes`, `F_envelope_{rules,sources,abandonments,overruns,requests,returns}`), `4` boîtes d'entrée (`F_links`, `F_items`, `F_movements`, `F_series`), **`6` tables de résultats** (`F_res_{envelopes,items,balances,abandonment,settlements,sources}`). |
| **Vues** | **`8`** | `7` prises d'admission `F_EXT_0_{versions,settings,formulas,links,items,movements,series}` (100 % intra-schéma, `0` dépendance `pg_depend`) + `F_VIEW_integrity`. |
| **Fonctions** | **`32`** | **`12` fonctions pistons** (`F_EXT_1` à `F_EXT_5`, incluant **`F_EXT_4_item_balances`**), `6` filtres d'états (`F_FUNC_*`), `14` utilitaires noyau/temps/formules/empreintes. |
| **Procédures** | **`13`** | `7` procédures noyau (`F_PROC_declare_treatment`, `F_PROC_compile_treatments`, `F_PROC_declare_reading`, `F_PROC_open_batch`, `F_PROC_forget_results`, `F_PROC_watch_tables`, **`F_PROC_purge_journal`**) + **`6` procédures de lecture générées** (`F_PROC_{abandonment,balances,envelopes,items,settlements,sources}`). |
| **Déclencheurs** | **`45`** | `F_TRIG_recompile` sur `F_formula_values` + `44` capteurs `F_TRIG_versions_{insert,update,delete,truncate}` sur les tables observées. |
| **Données d'usine** | — | **`7`** réglages (`F_settings`), **`22`** formules (`F_formulas`), **`46`** états (`F_states`), **`20`** transitions (`F_transitions`), **`12`** traitements (`F_treatments`), **`6`** lectures (`F_procedures`), **`0`** anomalie dans `F_VIEW_integrity`, **`0`** dépendance `pg_depend` externe. |

## 7.3 Les montages éprouvés et résultats du banc (`1..5`)

Le banc d'épreuve autonome initial du 26/12/2026 (`10` batteries de tests, **10 PASS / 0 FAIL en 846,5 ms** sur PostgreSQL 17.12 isolé), verrouillé en CI par `f-moteur-autonome-ci.test.mjs` et `f-equivalence-croisee.test.mjs`, a été complété le 30/12/2026 par le **Montage 5 (`api/test/financement-autonome-3a.test.mjs`)** validant l'hermétisme Option 3A et le serveur HTTP autonome `:3440` :

| Montage / Batterie | Périmètre vérifié | Temps | Résultat & mesures |
| --- | --- | :-: | --- |
| **0 · Audit statique** | `f_controlSources` sur l'extraction isolée | — | **`67` fichiers** (`65` au jalon Lot 1), **`0` anomalie** |
| **1A · Installation & idempotence** | `f_install` vierge (16 étapes), `F_objects`, `F_VIEW_integrity`, rejeu idempotent (`changed: false`), `force: true` | `122,0 ms` | `62,6 ms` install · **`129` objets** live (`124` au jalon initial) · `0` anomalie |
| **1B · Introspection & routes neutres** | `GET /`, `GET /integrity`, inventaire des 24 leviers (23 routés + `F_EXT_L_mutate`) | `5,4 ms` | `2` parties, `10` organes, `24` leviers, `0` anomalie |
| **1C · Cycle de vie intégral & `feed`** | Ouverture (refus 0 € → 1 000 € étalés sur 5 cycles, `projectKind: 'investment'`), idempotence (`replayed`, `IDEMPOTENCY_CONFLICT`), boîtes `F_EXT_L_feed` (`links`, `items`, `movements`, `series`), antériorité `paidBeforeAllocationCents`, demande → `awaiting-life` → dépassement → accord → retour programmé + déclenché → facturation fin de période → `release` → `resume` → `abandon` (`abandonPreview === abandonment`) → `resume` → `close` (terminal) | `65,0 ms` | **100 % conforme** · verrou terminal vérifié |
| **1D · Multi-sources & 7 réglages** | Enveloppe `multi` (`600 € cycle + 400 € patrimoine`), bascule des 7 réglages (`allowZeroAllocation`, `reservationMode: covered`, `allowMultiplePendingOverruns`, `overrunBillingMode: none`, `releaseOnInactive`, `horizonDays`), preuve du figeage des règles dans `F_envelope_rules` | `31,8 ms` | Règles antérieures figées · mode `covered` et `billingMode: none` vérifiés |
| **1E · Recompilation à chaud & cache** | Lecture froide vs chaude (`F_fingerprints` / `F_res_*`), modification à chaud de `envelopes.ceiling` (`F_TRIG_recompile`), cascade immédiate sur `ceilingCents` et `remainingCents`, retour formule d'usine | `21,4 ms` | Lecture froide `2,50 ms` → chaude **`1,54 ms`** (`−38 %`) |
| **1F · Partage `openShared` & concurrence** | 2 écritures simultanées sur `expectedRevision: 1` (1 OK / 1 `STALE_VERSION`) + enveloppe partagée `shared: true` (invisible aux lectures personnelles, `endow`, `requestOverrun`, `decideOverrun`) | `17,4 ms` | Concurrence optimiste exacte · cloisonnement `shared` hermétique |
| **1G · Charge & volume autonome** | **20 profils × 25 enveloppes = 500 enveloppes** (`507` en base), **1 000 mouvements**, **525 entrées journal**, **10 workers concurrents** + lectures froides/chaudes + `inspect` | `385,2 ms` | Total `380,7 ms` · écriture `p50 6,36 ms / p95 7,91 ms` · lecture `p50 8,57 ms / p95 12,49 ms` · `0` anomalie |
| **2 · Hôte externe + mini-relais N2** | Schéma tiers `atelier_hote` (3 tables `chantiers`, `lots`, `depenses`), branchement `F_EXT_sql`, renommage `F_EXT_T_vocabulary` (`tresorerie`), garde `F_EXT_G_*`, suite `F_EXT_H_*`, refus `feed` sur bus branché, invalidation auto par triggers `F_TRIG_versions_*` sur `INSERT` SQL brut | `88,2 ms` | Cache invalidé instantanément sans appel moteur · `0` anomalie |
| **3 · `F1`–`F5` seul + `F11` + `f_uninstall`** | Moteur général sans enveloppes (`0` table `*envelope*`) + organe tiers `F11` (« Subventions », formule SQL `@formula(grants.remaining)`), refus anti-`CASCADE` (`SQLSTATE 2BP01`) face à une vue hôte dépendante, `f_uninstall(data: false)` (données préservées) → `f_install` → `f_uninstall(data: true)` (`DROP SCHEMA` propre) | `66,0 ms` | **0 résidu** dans `pg_namespace` · anti-`CASCADE` prouvé |
| **4 · Comparaison croisée (`RJSF-MR-02 §25.2`)** | Vérification des 14 indicateurs clés d'une enveloppe (`allocationCents`, `initialAllocationCents`, `approvedOverrunCents`, `billedOverrunCents`, `ceilingCents`, `sharesCents`, `availableCents`, `engagedCents`, `paidCents`, `remainingCents`, `toPayCents`, `uncommittedCents`, `state`, `deficit`) face aux formules de spécification `FUNC_FN_*` | `< 5 ms` | **14/14 indicateurs identiques au centime près (0 écart)** |
| **5 · Option 3A Hermétique & Serveur `:3440`** | Suite `api/test/financement-autonome-3a.test.mjs` : `0` dépendance `pg_depend`, boîtes `F_*` + `PROC_FN_sync_*`, `6` tables `F_res_*` (`+F_res_balances`), serveur HTTP `:3440` (`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`), calcul éphémère `inputs` en `ROLLBACK`, arrêt/redémarrage de `:3440` sans couper Jambe 1 ni Jambe 2 | CI live | **100 % PASS · `0` dépendance externe · `/healthz 4/4` · Jambe 2 détachée** |

## 7.4 Observations terrain levées au Lot 1 (26/12) et Option 3A (30/12/2026)

Les 5 observations relevées lors du banc initial ont été **intégralement traitées au Lot 1 puis durcies en Option 3A** et verrouillées par trois suites CI (`api/test/f-moteur-autonome-ci.test.mjs`, `api/test/f-equivalence-croisee.test.mjs` et `api/test/financement-autonome-3a.test.mjs`) :

1. **Grammaire souple des pistons SQL (`f_macros.mjs`)** : `F_PISTON` accepte désormais les espaces facultatifs (`TABLE(` comme `TABLE (`), les déclarations multi-lignes et `SETOF "F_…"` / `SETOF <type>`.
2. **Injection de `{ fail, error }` dans les gardes externes (`f_objects.mjs`)** : toute garde `F_EXT_G_*` reçoit `{ kind, mode, context, fail, error }` ; `fail` accepte indifféremment une clé du dictionnaire du moteur ou un message libre et passe par `F_EXT_T_error` sans jamais importer l'interne de `f_moteur`.
3. **Repli déterministe de `locale` (`f_assembly.mjs`)** : `F_DEFAULT_LOCALE = 'en'`, `F_SUPPORTED_LOCALES = ['en', 'fr']` et `f_resolveLocale()` normalisent les balises régionales (`fr-FR` → `fr`) et exposent `requestedLocale` + `localeFallback: true` en cas de langue non supportée.
4. **Historique des réglages & purge du journal (`f_catalog.sql`, `f_storage.sql`)** : `F_setting_history` (conservée lors des mises à niveau, consultable via `calculations.listSettingHistory`) trace chaque appel à `changeSetting` ; `F_PROC_purge_journal(p_retention_days DEFAULT 30)` (et `storage.purgeJournal`) purge `F_journal` en symétrie avec la rétention 30 jours de `F_receipts` (garde-fou `>= 1` jour).
5. **Bascule Option 3A 100 % hermétique & serveur autonome `:3440` (30/12/2026)** : les vues cross-schéma `F_EXT_0_* → M_EXT_0_*` du Lot 1 ont été **remplacées par une frontière SQL 100 % hermétique** (`base-de-donnees/installation/financement.mjs` installe `"Financement"` avec `F_EXT_sql: []` et **`0` dépendance `pg_depend`** vers `public`/`Program`). Les données de Jambe 1 sont poussées côté client par les procédures/triggers `PROC_FN_sync_{links,items,movements,series,settings,formulas,tout}` dans les boîtes statiques `F_*`, les `12` pistons matérialisent les **`6` tables `F_res_*`** (`+F_res_balances`) et `10-financement-fn.sql` (adaptateur mince à `6` fonctions `FUNC_FN_*`) lit prioritairement ces `6` tables `F_res_*` (repli `F_EXT_*`). Parallèlement, le serveur HTTP autonome hors-jambe **`:3440`** (`scripts/serveur-financement.mjs`, `adaptateur-financement.mjs`, `f_shell/f_shell.mjs`) expose les `6` demandes `CHUB.MOTEUR_FINANCEMENT.*` et la Jambe 2 est définitivement détachée (`jambe2Detachee: true`, `prefixeJambe2: null`).

## 7.5 Notation de robustesse et d'autonomie du Moteur de Financement (`F_`)

| Critère évalué | Avant Lot 1 | Après Lot 1 / Option 3A | Appréciation factuelle (30 décembre 2026) |
| --- | :-: | :-: | --- |
| **Extractibilité boîte noire & zéro dépendance produit** | 10 / 10 | **10 / 10** | **`67` fichiers autonomes** (`+f_shell/f_shell.mjs`), unique dépendance `pg`, `f_controlSources` à `0` anomalie, suites CI boîte noire (`f-moteur-autonome-ci.test.mjs`, `financement-autonome-3a.test.mjs`). |
| **Installation, idempotence, mise à niveau & désinstallation** | 9,5 / 10 | **9,9 / 10** | Intégrée à `installer()` / `base:mettre-a-jour` / `base:verifier`, **hermétisme 100 % Option 3A (`0` dépendance `pg_depend`)**, `SOCLE_PG_URL_FINANCEMENT` dédiée supportée, anti-`CASCADE` prouvé (`2BP01`), `f_uninstall` progressif sans résidu. |
| **Intégrité SQL, calculs, formules & équivalence croisée** | 9,5 / 10 | **10 / 10** | Source de calcul unique en production dans `"Financement"` (`12` pistons → `6` `F_res_*`, zéro duplication `10-financement-fn.sql`), 100 % centime par centime prouvé en CI (`f-equivalence-croisee.test.mjs`), recompilation à chaud depuis Administration. |
| **Extensibilité (`F1`–`F5` seul, `F11+`, prises `F_EXT_*`)** | 9,0 / 10 | **9,8 / 10** | `F_PISTON` tolérant (`TABLE(` / `SETOF`), `{ fail, error }` injectés dans `F_EXT_G_*`, `localeFallback` explicite, enveloppe `f_shell.mjs` + Pivot HTTP `:3440`. |
| **Performance & comportement sous charge concurrente** | 9,5 / 10 | **9,8 / 10** | 500 enveloppes + 1 000 mouvements + 10 workers en `380,7 ms`, `jit = off` + `plan_cache_mode = force_generic_plan`, **cache O(1) 100 % intra-schéma `"Financement"`** (`F_versions` + `F_fingerprints` avec isolation `shared = true\|false`, zéro dépendance cross-schéma) et calculs éphémères `ROLLBACK` sur `:3440`. |
| **Autonomie d'exploitation (audit réglages, purge & service `:3440`)** | 8,5 / 10 | **9,8 / 10** | `F_setting_history` + `listSettingHistory`, `F_PROC_purge_journal` + `storage.purgeJournal` (30 jours), serveur autonome `:3440` redémarrable à chaud sans couper J1 ni J2 (`/healthz 4/4`). |
| **NOTE GLOBALE — ROBUSTESSE & AUTONOMIE MOTEUR `F_`** | 9,4 / 10 | **9,9 / 10** | **Production-ready en Option 3A hermétique (`0` dépendance `pg_depend`) et exposé en service autonome hors-jambe `:3440` (Jambe 2 détachée).** |

---

# Annexes

## Annexe A — Matrice complète des 10 organes du Moteur de Financement (`F1` → `F10`)

| Organe | Partie | Dépendances | Tables SQL (`Financement`) | Pistons SQL | Prises / Gardes / Leviers JS |
| :-: | --- | --- | --- | --- | --- |
| **`F1`** | Général | — | `F_objects`, `F_states`, `F_transitions`, `F_VIEW_integrity` | — | `F_EXT_T_vocabulary`, `F_EXT_T_messages`, `F_EXT_T_format`, `F_EXT_T_error` |
| **`F2`** | Général | `F1` | `F_versions`, `F_receipts`, `F_journal` (`F_PROC_purge_journal`) | Feed `F_EXT_0_versions` | `F_EXT_L_feed`, `storage.purgeJournal` |
| **`F3`** | Général | `F1`, `F2` | — | — | `F_EXT_C_host`, `F_EXT_C_schema` · `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions` · `F_EXT_L_mutate` |
| **`F4`** | Général | `F3` | `F_settings`, `F_setting_values`, **`F_setting_history`**, `F_formulas`, `F_formula_values`, `F_treatments`, `F_procedures`, `F_fingerprints`, `F_res_*` (`6` tables) | Bus `F_EXT_0_versions`, `F_EXT_0_settings`, `F_EXT_0_formulas` | `F_EXT_sql`, `F_EXT_C_readings`, `F_EXT_C_settings` · `F_EXT_L_listSettings`, `F_EXT_L_changeSetting`, `F_EXT_L_listFormulas`, `F_EXT_L_changeFormula`, `listSettingHistory` |
| **`F5`** | Général | `F4` | — *(interroge `F_VIEW_integrity`)* | — | `F_EXT_L_describe`, `F_EXT_L_inspect` |
| **`F6`** | Orienté Forecast | `F4` | `F_movements`, `F_series` (boîtes d'entrée) | Bus `F_EXT_0_movements`, `F_EXT_0_series` · `F_EXT_1_movements` | `F_EXT_T_period` |
| **`F7`** | Orienté Forecast | `F6` (monté avec `F8`–`F10`) | `F_envelopes`, `F_envelope_rules`, `F_envelope_sources`, `F_envelope_abandonments`, `F_links` | Bus `F_EXT_0_links` · `F_EXT_1_rules`, `F_EXT_2_flows`, `F_EXT_4_envelopes` | `F_EXT_C_targets` · `F_EXT_L_listTargets`, `F_EXT_L_listEnvelopes`, `F_EXT_L_createEnvelope`, `F_EXT_L_readEnvelope`, `F_EXT_L_updateEnvelope` |
| **`F8`** | Orienté Forecast | `F7` | `F_items` (boîte d'entrée), **`F_res_balances`** | Bus `F_EXT_0_items` · `F_EXT_3_balances`, `F_EXT_4_sources`, **`F_EXT_4_item_balances`**, `F_EXT_5_items` | Lectures `items`, `sources`, **`balances`** |
| **`F9`** | Orienté Forecast | `F8` | `F_envelope_overruns`, `F_envelope_requests` | `F_EXT_3_decisions`, `F_EXT_5_settlements` | `F_EXT_G_onePendingOverrun` · `F_EXT_L_createRequest`, `F_EXT_L_decideRequest`, `F_EXT_L_createOverrun`, `F_EXT_L_decideOverrun`, `F_EXT_L_billOverruns` |
| **`F10`** | Orienté Forecast | `F9` | `F_envelope_returns` | `F_EXT_3_returns`, `F_EXT_5_abandonment` | `F_EXT_L_abandonEnvelope`, `F_EXT_L_releaseEnvelope`, `F_EXT_L_resumeEnvelope`, `F_EXT_L_closeEnvelope`, `F_EXT_L_setReturn`, `F_EXT_L_triggerReturn` |

## Annexe B — Correspondance des 6 leviers `M_app_module_params` ↔ réglages du moteur `F_`

| Réglage Forecast (`/admin/Financement`) | Réglage moteur `F_` | Règle copiée sur l'enveloppe | Profil `mon-projet-de-vie` | Profil `famille` | Profil `financer` |
| --- | --- | --- | :-: | :-: | :-: |
| `financement.allowMultiplePendingOverruns` | `decisions.allowMultiplePendingOverruns` | `allowMultiplePendingOverruns` | `false` | `true` | `false` |
| `financement.overrunBillingMode` | `decisions.overrunBillingMode` | `overrunBillingMode` | `'cycle'` | `'none'` | `'cycle'` |
| `financement.overrunFundingSource` | `decisions.overrunFundingSource` | `overrunFundingSource` | `'cycle'` | `'cycle'` | `'cycle'` |
| `financement.allowZeroAllocation` | `envelopes.allowZeroAllocation` | `allowZeroAllocation` | `false` | `true` | `false` |
| `financement.subItemReservationMode` | `allocation.reservationMode` | `subItemReservationMode` | `'declared'` | `'covered'` | `'declared'` |
| `financement.releaseOnInactive` | `lifecycle.releaseOnInactive` | `releaseOnInactive` | `false` | `true` | `false` |

En complément des 6 règles copiées sur chaque enveloppe (`FN_envelope_rules`, qui porte aussi `projectKind: 'consumption' | 'investment'`), le relais Financement expose 3 options de module lues à chaud par application dans `/admin/Financement` (`financementOptionsModule`, toutes trois à `false` par défaut) :

| Option de module Forecast (`/admin/Financement`) | Portée | Profil `mon-projet-de-vie` | Profil `famille` | Profil `financer` |
| --- | --- | :-: | :-: | :-: |
| `financement.reserverEnveloppeSurPrevu` | Réservation du reliquat d'enveloppe sur `bpm.soldeAttendu` (Évolution B) | `false` | `false` | `false` |
| `financement.etalementActif` | Étalement multi-cycles d'enveloppe, directives et épargne affectée à la clôture (Évolution C) | `false` | `false` | `false` |
| `financement.modeInvestissementActif` | Qualification d'un projet/enveloppe en investissement (`projectKind = 'investment'`, Évolution A) | `false` | `false` | `false` |
