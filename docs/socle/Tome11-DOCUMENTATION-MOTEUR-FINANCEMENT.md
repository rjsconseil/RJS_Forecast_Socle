# Bible `CHUB` — Tome 11 : Le Moteur de Financement (`F_`), sa Transmission (`F_EXT_`), la Prise Hôte, le Relais `N2` & l'Application `N3`

> **Statut** : Tome dédié au second moteur autonome de la plateforme RJS Forecast, construit sur le modèle du [Tome 5](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) et des règles [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md).
> **Périmètre couvert** : **Moteur de Financement `F_` (`f_moteur/`, version `1.0.0`) · Transmission `F_EXT_` (`F_EXT_{0-9}_*` et `F_EXT_{A-Z}_*`) · Prise générique hôte (`api/src/moteur/m_objets/m_hote.mjs`) · Relais `N2` (`api/src/modules/financement/`) · Application vitrine `N3` (`api/src/modules/financer/`, `/financement`)**.
> **Convention de langue** : le préfixe de premier niveau `F` vient du mot français *Financement*, pour l'identifier immédiatement à côté du moteur principal `M_`. Le code interne du moteur reste écrit en anglais, comme partout dans le socle.

## Suivi des versions du Tome 11

| Version | Date | Nature de l'évolution |
| :-: | :-: | --- |
| **1.0** | 2026-12-25 | Création initiale : architecture complète du Moteur de Financement `F_` (`F1`–`F5` général + `F6`–`F10` orienté Forecast), grammaire de transmission `F_EXT_` et ses étages, modes d'exploitation autonome et branché, prise générique `m_hoteDuSocle`, remplacement du module `N2` Financement par le relais sans règle métier, inscription de l'application vitrine `N3` « Financement » (`shared/applications/financer.json`, interface `4` `/financement`) et règles de nommage contrôlées en CI. |

---

## Sommaire du Tome 11

- [1. Genèse, qualification et règles de nommage absolues (`F_` / `f_`)](#1-genèse-qualification-et-règles-de-nommage-absolues-f_-f_)
- [2. Les Deux Parties du Moteur de Financement : Général (`F1`–`F5`) et Orienté Forecast (`F6`–`F10`)](#2-les-deux-parties-du-moteur-de-financement--général-f1f5-et-orienté-forecast-f6f10)
- [3. La Transmission `F_EXT_` : frontière hermétique, étages SQL et familles JavaScript](#3-la-transmission-f_ext_--frontière-hermétique-étages-sql-et-familles-javascript)
- [4. Deux façons d'exploiter le moteur : autonome ou branché chez un hôte](#4-deux-façons-dexploiter-le-moteur--autonome-ou-branché-chez-un-hôte)
- [5. Intégration dans Forecast : la prise générique, le relais `N2` et l'application `N3`](#5-intégration-dans-forecast--la-prise-générique-le-relais-n2-et-lapplication-n3)
- [6. Faire grandir le moteur : ajouter un organe ou une famille de pistons](#6-faire-grandir-le-moteur--ajouter-un-organe-ou-une-famille-de-pistons)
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

1. **`F1` — Registre (`f_moteur/shared/f_organs/f_registry.mjs`, `f_moteur/api/f_registry/f_registry.mjs`)** : assemble les organes et les branchements de l'hôte, applique les contrôles de saisie (`checks`), le formatage des montants et des dates (`F_EXT_T_format`), les traductions (`F_EXT_T_vocabulary`, `F_EXT_T_messages`) et la fabrique d'erreurs (`F_EXT_T_error`). Tables SQL : `F_states`, `F_transitions` (`f_moteur/base-de-donnees/f_registry.sql`).
2. **`F2` — Stockage (`f_moteur/shared/f_organs/f_storage.mjs`, `f_moteur/api/f_storage/f_storage.mjs`)** : gère le schéma PostgreSQL propre au moteur (par défaut `Financement`), cloisonné par `user_id`, les compteurs de versions (`F_versions`), les reçus anti-doublon (`F_receipts`), le journal (`F_journal`) et les boîtes d'entrée (`F_EXT_L_feed`) quand un hôte verse ses lignes au lieu de brancher ses tables.
3. **`F3` — Objets (`f_moteur/shared/f_organs/f_objects.mjs`, `f_moteur/api/f_objects/f_objects.mjs`)** : fournit la gestion contrôlée des objets (identité, révision optimiste, transitions d'état, gardes `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions`, suites `F_EXT_H_*` et levier unifié `F_EXT_L_mutate`). S'appuie soit sur l'hôte natif PostgreSQL (`f_moteur/api/f_objects/f_native_host.mjs`), soit sur un hôte externe branché sur `F_EXT_C_host`.
4. **`F4` — Calculs (`f_moteur/shared/f_organs/f_calculations.mjs`, `f_moteur/api/f_calculations/f_calculations.mjs`)** : compile les formules réglables (`F_formulas`, `F_formula_values`) directement dans les fonctions SQL des pistons, gère les réglages (`F_settings`, `F_setting_values`), mémorise les résultats (`F_fingerprints`, `F_res_*`) et ouvre un lot de lectures en deux allers-retours (`F_PROC_open_batch`). Offre les prises `F_EXT_sql`, `F_EXT_C_readings` et `F_EXT_C_settings`.
5. **`F5` — Services (`f_moteur/shared/f_organs/f_services.mjs`, `f_moteur/api/f_services/f_services.mjs`)** : expose tous les leviers par des adresses neutres (`handle`), publie l'auto-description du moteur (`F_EXT_L_describe`) et exécute les contrôles d'intégrité (`F_EXT_L_inspect` : `F_VIEW_integrity` + sondes `probe` des organes).

## 2.2 Les 5 organes du Moteur de Financement orienté Forecast (`F6`–`F10`)

6. **`F6` — Temps et flux (`f_moteur/shared/f_organs/f_time.mjs`, `f_moteur/api/f_time/f_time.mjs`)** : projette les dépenses répétées sur l'horizon d'engagement (`time.horizonDays = 365` jours par défaut), lit les mouvements et récurrences une seule fois via les prises d'admission `F_EXT_0_movements` et `F_EXT_0_series` (piston `F_EXT_1_movements`), et interroge l'hôte sur la période d'une date via `F_EXT_T_period`.
7. **`F7` — Enveloppes (`f_moteur/shared/f_organs/f_envelopes.mjs`, `f_moteur/api/f_envelopes/f_envelopes.mjs`)** : cœur métier du financement Forecast. Porte l'objet `envelope` (`F_envelopes`, incluant l'étalement optionnel `provisionPeriods`, `provisionPerPeriodCents`, `provisionStartKey`, `provisionedCents` et les formules `envelopes.provisionPerPeriod`, `envelopes.earmarked`, `envelopes.periodProvision`), ses règles figées à l'ouverture (`F_envelope_rules`), ses sources multiples (`F_envelope_sources`), sa trace d'abandon (`F_envelope_abandonments`), les 6 comportements modulables par enveloppe, le régime partagé pour groupes (`openShared`), la sonde d'intégrité (`f_probe.mjs`), la prise des cibles `F_EXT_C_targets`, le bus `F_EXT_0_links` et les pistons `F_EXT_1_rules`, `F_EXT_2_flows`, `F_EXT_4_envelopes`.
8. **`F8` — Répartition (`f_moteur/shared/f_organs/f_allocation.mjs`, `f_moteur/api/f_allocation/f_allocation.mjs`)** : ventile chaque enveloppe entre ses sous-éléments (tâches, lots, lignes) via la prise `F_EXT_0_items` et entre ses sources. Porte les 12 formules de répartition (part réservée, reste par unités de temps, coût du temps consommé, jauge de trésorerie, part inutilisée, reste par source) et les pistons `F_EXT_3_balances`, `F_EXT_4_sources`, `F_EXT_5_items`.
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

  subgraph E4["Étage 4 · Synthèses"]
    P4["F_EXT_4_envelopes (lecture envelopes)\nF_EXT_4_sources (lecture sources)"]
  end

  subgraph E5["Étage 5 · Détails & Gardes"]
    P5["F_EXT_5_items (lecture items)\nF_EXT_5_abandonment (lecture abandonment)\nF_EXT_5_settlements (lecture settlements)"]
  end

  E0 --> E1 --> E2 --> E3 --> E4 --> E5
```

## 3.2 Les 5 familles de pistons JavaScript (`F_EXT_{C|G|H|L|T}_*`)

- **`C` (Contrat)** : ce que l'hôte déclare ou fournit au moteur — `F_EXT_C_host` (gestionnaire d'objets), `F_EXT_C_schema` (colonnes additionnelles sur un genre ou détail), `F_EXT_C_readings` (fournisseur de lectures calculées), `F_EXT_C_settings` (fournisseur de réglages en vigueur), `F_EXT_C_targets` (cibles financées et leurs callbacks de synchronisation).
- **`G` (Garde)** : refuse une écriture avant qu'elle ait lieu — `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions`, `F_EXT_G_onePendingOverrun` (plus toute garde libre ajoutée par l'hôte).
- **`H` (Suite / Hook)** : agit immédiatement après une écriture, dans la même transaction (extensible librement par l'hôte).
- **`L` (Levier)** : point d'entrée unique d'une action (22 leviers natifs répartis de `F2` à `F10`, plus tout levier libre ajouté par l'hôte).
- **`T` (Traducteur)** : adapte les conventions de l'hôte pour le moteur — `F_EXT_T_vocabulary`, `F_EXT_T_messages`, `F_EXT_T_format`, `F_EXT_T_error`, `F_EXT_T_period`.

---

# 4. Deux façons d'exploiter le moteur : autonome ou branché chez un hôte

Le point d'entrée `f_createEngine` (`f_moteur/api/f_engine.mjs`) supporte nativement **deux architectures d'intégration**, sans changer une seule ligne des organes :

| Mode | Montage | Base de données | Cas d'usage |
| --- | --- | --- | --- |
| **1. Autonome (sa propre base)** | `f_createEngine({ pool, schema })` + `f_install` | Schéma PostgreSQL `Financement` (tables `F_*`, pistons `F_EXT_*`, capteurs ou branchement `F_EXT_sql`) | Toute nouvelle solution hors Forecast, microservice de financement, ou moteur général `F1`–`F5` + organes sur mesure |
| **2. Branché chez un hôte existant** | `f_createEngine({ assembly, context })` avec `F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings` | Les tables, transactions et procédures déjà tenues par l'hôte | **RJS Forecast** : les enveloppes restent dans `M_envelopes*`, les écritures traversent Object Management (`M3`) et les lectures viennent de `PROC_FN_*` |

Dans les deux modes, l'hôte peut aussi ajouter des colonnes propres via `F_EXT_C_schema` (Forecast ajoute ainsi les 6 champs de l'aperçu d'abandon de Budget sur `envelope.details.abandonment`), personnaliser ses messages/erreurs/formats (`F_EXT_T_*`), et raccorder ses cibles (`F_EXT_C_targets`).

---

# 5. Intégration dans Forecast : la prise générique, le relais `N2` et l'application `N3`

Pour intégrer `F_` dans Forecast sans jamais briser l'herméticité des couches, trois pièces s'emboîtent proprement :

```mermaid
flowchart TB
  subgraph N3["APPLICATIONS N3 (Appels signés · M_app_signatures + M_app_module_params)"]
    BPM["BPM\nsig:app:bpm · profil strict"]
    FAM["Budget Famille\nsig:app:famille · profil collaboratif"]
    FIN3["Financement (vitrine)\nsig:app:financer · profil standard\nInterface 4 · /financement"]
  end

  CHUB["CHUB · 3 demandes CHUB.FINANCER.* + 16 demandes CHUB.FINANCEMENT.*"]

  subgraph N2["MODULE RELAIS N2 · api/src/modules/financement/"]
    REL["index.mjs + partage.mjs\nZéro règle métier · relaie actions, gestes, partage et FN-01"]
  end

  subgraph PRISE["PRISE GÉNÉRIQUE M3 · api/src/moteur/m_objets/m_hote.mjs"]
    HOTE["m_hoteDuSocle(socle, { lectures, reglage })\nRéutilisable pour tout futur moteur externe"]
  end

  subgraph MOTEURF["MOTEUR DE FINANCEMENT F_ · f_moteur/"]
    ENG["f_createEngine (F1 → F10)\nRègles, gardes, décisions, cycle de vie, partage, sonde"]
  end

  subgraph PG["BASE FORECAST (PostgreSQL)"]
    DB["M_envelopes* · FN_envelope_rules · PROC_FN_* · Object Management"]
  end

  N3 --> CHUB --> N2
  BPM -.->|"appels signés"| N2
  FAM -.->|"ouvrirPartage"| N2
  FIN3 -.->|"moteur / enveloppes"| N2
  N2 --> PRISE
  N2 --> MOTEURF
  MOTEURF --> PRISE --> PG
```

## 5.1 La prise générique d'un moteur externe (`api/src/moteur/m_objets/m_hote.mjs`)

Installée dans l'organe `M3` du moteur principal, la fonction `m_hoteDuSocle(socle, { lectures, reglage })` ne connaît **ni le moteur `F_` ni aucune application**. Elle traduit Object Management et les lectures nommées de Forecast en contrat d'hôte universel :

- `hote.objets` : `read`, `command` (avec gestion de `tx.unchanged`), `viewOf`, `userOf`, `get`, `by`, `list`, `create`, `update`, `today` — toutes les écritures du moteur externe passent ainsi automatiquement sous contrôle `P1`–`P6`, transitions `M_transitions`, journal et reçus d'idempotence ;
- `hote.lectures(vue, nom)` : adapte une lecture nommée de Forecast (`socle.lecture`) en lot `{ get, by, all }` ;
- `hote.reglages(vue, cle)` : résout un réglage en vigueur pour l'application appelante ;
- `hote.erreur(code, message, details)` : instancie une `DomainError` traduite nativement par CHUB.

Tout futur moteur autonome (facturation, planification, trésorerie…) pourra se brancher sur Forecast via cette même prise sans modifier le cœur `M_`.

## 5.2 Le module relais `N2` (`api/src/modules/financement/`)

L'ancien module métier `N2` (1 691 lignes réparties sur `builders.mjs`, `commands.mjs`, `decisions.mjs`, `returns.mjs`, `views.mjs`) est **entièrement remplacé par un relais de ~440 lignes** :

- `api/src/modules/financement/index.mjs` monte le moteur `F_` une fois par socle (`moteurDe`, via `m_hoteDuSocle`), branche les 6 comportements `financement.*` depuis `socle.configService(etat)` (qui tient compte de la signature de l'application appelante dans `M_app_module_params`), transmet les cibles (`financementTargets`) et la période (`financementPeriod`), déclare les champs additionnels de Budget via `F_EXT_C_schema`, puis relaie :
  - les gestes composables en transaction (`buildEnvelope`, `patchEnvelope`, `buildOverrun`, `buildRequest`, `upsertReturn`, etc.) ;
  - les actions autonomes (`createEnvelope`, `updateEnvelope`, `abandonEnvelope`, `releaseEnvelope`, `resumeEnvelope`, `closeEnvelope`, `createRequest`, `decideRequest`, `createOverrun`, `decideOverrun`, `billOverruns`, `setReturn`, `triggerReturn`) ;
  - les lectures (`listTargets`, `listEnvelopes`, `readEnvelope`, `envelopeFigures`, `abandonPlan`, `abandonPreview`, `decrireMoteur`) ;
  - le contrôle d'intégrité **`FN-01`** lui-même, délégué à `envelopes.probe(state)` du moteur `F_`.
- `api/src/modules/financement/partage.mjs` (30 lignes) relaie `ouvrirPartage` vers `envelopes.openShared` du moteur `F_` en conservant le vocabulaire symétrique des partages Budget et Patrimoine (`ouvrir`, `ajuster`, `doter`, `statuer`, `demander`, `decider`).
- **Zéro fuite `N3 → N2`** : le relais ne nomme aucune application (`bpm`, `famille`, `financer`), garanti par `api/test/admin-modules-config.test.mjs`.

## 5.3 L'application vitrine `N3` « Financement » (`shared/applications/financer.json`)

Pour exposer le moteur `F_` au niveau applicatif tout en respectant l'unicité des identifiants de modules (`financement` étant déjà l'identifiant du relais `N2`), la nouvelle application `N3` est inscrite par **sa seule fiche** `shared/applications/financer.json` :

- **Module serveur (`api/src/modules/financer/index.mjs`)** : `id: 'financer'`, `label: 'Financement'`, `level: 3`, `signature: 'sig:app:financer'`, `servicesAppeles: ['financement']`, réglage propre `financer.montrerPistons` (page `/admin/financer`).
- **Catalogue CHUB (`api/src/modules/financer/demandes.mjs`)** : 3 demandes 100 % CHUB :
  - `CHUB.FINANCER.MOTEUR.LIRE` (`GET /api/financer/moteur`) : renvoie la version du moteur, ses deux parties (`general` / `forecast`), ses 10 organes et leurs pistons/leviers ;
  - `CHUB.FINANCER.ENVELOPPES.LISTER` (`GET /api/financer/enveloppes`) : liste les enveloppes personnelles du compte telles que calculées par la base ;
  - `CHUB.FINANCER.ENVELOPPES.LIRE` (`GET /api/financer/enveloppes/:id`) : détail complet d'une enveloppe (chiffres, sous-éléments, dépassements, demandes, retours).
- **Interface Angular minimale (`web/src/app/financement/`)** : interface `id: 4`, code `financement`, adresse `/financement`, textes isolés dans `api/src/produit/textes/contenus/financement/textes-du-site.json` (`258 Ko` au démarrage, sans aucun texte de BPM ni de Budget Famille). Elle affiche en lecture seule les deux parties du moteur, les 10 organes et leurs pistons, le tableau des enveloppes du compte et le panneau de détail au clic.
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

# Annexes

## Annexe A — Matrice complète des 10 organes du Moteur de Financement (`F1` → `F10`)

| Organe | Partie | Dépendances | Tables SQL (`Financement`) | Pistons SQL | Prises / Gardes / Leviers JS |
| :-: | --- | --- | --- | --- | --- |
| **`F1`** | Général | — | `F_states`, `F_transitions` | — | `F_EXT_T_vocabulary`, `F_EXT_T_messages`, `F_EXT_T_format`, `F_EXT_T_error` |
| **`F2`** | Général | `F1` | `F_versions`, `F_receipts`, `F_journal` | Feed `F_EXT_0_versions` | `F_EXT_L_feed` |
| **`F3`** | Général | `F1`, `F2` | — | — | `F_EXT_C_host`, `F_EXT_C_schema` · `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions` · `F_EXT_L_mutate` |
| **`F4`** | Général | `F3` | `F_settings`, `F_setting_values`, `F_formulas`, `F_formula_values`, `F_treatments`, `F_readings`, `F_fingerprints`, `F_res_*` | Bus `F_EXT_0_versions`, `F_EXT_0_settings`, `F_EXT_0_formulas` | `F_EXT_sql`, `F_EXT_C_readings`, `F_EXT_C_settings` · `F_EXT_L_listSettings`, `F_EXT_L_changeSetting`, `F_EXT_L_listFormulas`, `F_EXT_L_changeFormula` |
| **`F5`** | Général | `F4` | `F_objects`, `F_VIEW_integrity` | — | `F_EXT_L_describe`, `F_EXT_L_inspect` |
| **`F6`** | Orienté Forecast | `F4` | `F_movements`, `F_series` (boîtes d'entrée) | Bus `F_EXT_0_movements`, `F_EXT_0_series` · `F_EXT_1_movements` | `F_EXT_T_period` |
| **`F7`** | Orienté Forecast | `F6` (monté avec `F8`–`F10`) | `F_envelopes`, `F_envelope_rules`, `F_envelope_sources`, `F_envelope_abandonments`, `F_links` | Bus `F_EXT_0_links` · `F_EXT_1_rules`, `F_EXT_2_flows`, `F_EXT_4_envelopes` | `F_EXT_C_targets` · `F_EXT_L_listTargets`, `F_EXT_L_listEnvelopes`, `F_EXT_L_createEnvelope`, `F_EXT_L_readEnvelope`, `F_EXT_L_updateEnvelope` |
| **`F8`** | Orienté Forecast | `F7` | `F_items` (boîte d'entrée) | Bus `F_EXT_0_items` · `F_EXT_3_balances`, `F_EXT_4_sources`, `F_EXT_5_items` | Lectures `items`, `sources` |
| **`F9`** | Orienté Forecast | `F8` | `F_envelope_overruns`, `F_envelope_requests` | `F_EXT_3_decisions`, `F_EXT_5_settlements` | `F_EXT_G_onePendingOverrun` · `F_EXT_L_createRequest`, `F_EXT_L_decideRequest`, `F_EXT_L_createOverrun`, `F_EXT_L_decideOverrun`, `F_EXT_L_billOverruns` |
| **`F10`** | Orienté Forecast | `F9` | `F_envelope_returns` | `F_EXT_3_returns`, `F_EXT_5_abandonment` | `F_EXT_L_abandonEnvelope`, `F_EXT_L_releaseEnvelope`, `F_EXT_L_resumeEnvelope`, `F_EXT_L_closeEnvelope`, `F_EXT_L_setReturn`, `F_EXT_L_triggerReturn` |

## Annexe B — Correspondance des 6 leviers `M_app_module_params` ↔ réglages du moteur `F_`

| Réglage Forecast (`/admin/Financement`) | Réglage moteur `F_` | Règle copiée sur l'enveloppe | Profil `bpm` | Profil `famille` | Profil `financer` |
| --- | --- | --- | :-: | :-: | :-: |
| `financement.allowMultiplePendingOverruns` | `decisions.allowMultiplePendingOverruns` | `allowMultiplePendingOverruns` | `false` | `true` | `false` |
| `financement.overrunBillingMode` | `decisions.overrunBillingMode` | `overrunBillingMode` | `'cycle'` | `'none'` | `'cycle'` |
| `financement.overrunFundingSource` | `decisions.overrunFundingSource` | `overrunFundingSource` | `'cycle'` | `'cycle'` | `'cycle'` |
| `financement.allowZeroAllocation` | `envelopes.allowZeroAllocation` | `allowZeroAllocation` | `false` | `true` | `false` |
| `financement.subItemReservationMode` | `allocation.reservationMode` | `subItemReservationMode` | `'declared'` | `'covered'` | `'declared'` |
| `financement.releaseOnInactive` | `lifecycle.releaseOnInactive` | `releaseOnInactive` | `false` | `true` | `false` |

En complément des 6 règles copiées sur chaque enveloppe (`FN_envelope_rules`, qui porte aussi `projectKind: 'consumption' | 'investment'`), le relais Financement expose 3 options de module lues à chaud par application dans `/admin/Financement` (`financementOptionsModule`, toutes trois à `false` par défaut) :

| Option de module Forecast (`/admin/Financement`) | Portée | Profil `bpm` | Profil `famille` | Profil `financer` |
| --- | --- | :-: | :-: | :-: |
| `financement.reserverEnveloppeSurPrevu` | Réservation du reliquat d'enveloppe sur `bpm.soldeAttendu` (Évolution B) | `false` | `false` | `false` |
| `financement.etalementActif` | Étalement multi-cycles d'enveloppe, directives et épargne affectée à la clôture (Évolution C) | `false` | `false` | `false` |
| `financement.modeInvestissementActif` | Qualification d'un projet/enveloppe en investissement (`projectKind = 'investment'`, Évolution A) | `false` | `false` | `false` |
