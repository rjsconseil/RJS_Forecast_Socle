# Architecture du Moteur Unifié (`M_`) et Transmission (`M_EXT_`)

Ce document est la référence permanente des règles de nommage, d'isolation, de transmission et de compression du moteur
technique de RJS Forecast (organes **`M1` à `M10`**, V2/V3). Pour la stratification officielle complète
(**Cœur SQL**, **m_shell `N-1`**, **Modules `N0`–`N3` dont BPM**, **`CHUB`** et **Interfaces actives**),
voir **[Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md)** (Chapitres 1 et 2). Pour le fonctionnement interne détaillé (cache de plans
`plancache.c`, protocole 2-RTT `M_PROC_open_batches`, file coalescente, profilage `EXPLAIN ANALYZE` et runbook
d'exploitation), voir le **[Manuel Technique du Moteur](./MANUEL-TECHNIQUE-MOTEUR.md)**.

---

## Vocabulaire : le Moteur, ses deux parties et le m_shell

Ces mots ont le même sens dans toute la documentation (Roosevelt, 25 décembre 2026).

| Mot | Ce qu'il désigne |
| --- | --- |
| **Le Moteur** | Deux couches : la partie de la base de données de Forecast préfixée `M_`, et le m_shell qui l'entoure |
| **La base du Moteur** | Tout ce qui porte `M_` dans PostgreSQL, tous niveaux compris : tables, fonctions, procédures, vues, déclencheurs, étages `M_EXT_0_*` à `M_EXT_2_*` |
| **Le m_shell** | La couche JavaScript du Moteur, la plus englobante : tout le JavaScript préfixé `m_`. Ce sont les câbles qui permettent de l'actionner |
| **Le programme du Moteur** | Les six tables qui enregistrent le comportement qu'il doit avoir (§ 7). Elles sont comprises dans le Moteur, sans préfixe `M_` |
| **Le Moteur Général** | La fondation du Moteur, adaptable à toute application : elle prépare, exécute et garde les calculs. C'est le vrai moteur |
| **Le Moteur Forecast** | L'autre partie du Moteur, faite pour la prévision : temps, cycles et clôtures, enveloppes, plafonds |

**Ce qui sépare le Moteur Général du Moteur Forecast** est la portée, pas le fait de calculer. Le Moteur Forecast calcule
aussi : les dates d'une dépense répétée, le solde d'une enveloppe, l'état d'un plafond. Il le fait avec des règles de
prévision, en s'appuyant sur le Moteur Général. Le Moteur Général, lui, porte aussi ce dont tout calcul a besoin : réglages,
formules, états permis, versions des données, journal.

| Partie | Dans la base |
| --- | --- |
| **Moteur Général** (M1 à M5) | `m_core.sql` et les tables techniques de `m_tables.mjs`, sauf les instantanés |
| **Moteur Forecast** (M6 à M9) | `m_time.sql`, `m_cycles.sql`, `m_cycle_closures.sql`, `m_envelopes.sql`, `m_caps.sql`, `m_primitives.sql`, leurs tables et les instantanés |

**Le m_shell** a deux faces, sans nom à part :

- **Vers la base** : installation et mise à jour, accès à PostgreSQL et partitions en mémoire, assemblage et isolation des
  modules, serveur HTTP, bus CHUB.
- **Vers les modules**, les prises sur lesquelles ils se branchent : les leviers et traducteurs `M_EXT_` écrits en
  JavaScript, les outils qu'ils importent (erreurs, validation, horloge, seuils, listes, textes, droits, calendrier, organe
  M10) et les services que le socle leur remet (écriture des objets, lecture de l'état, réglages).

**Ce qui est dans le Moteur, et ce qui n'y est pas** :

- Les tables `M_` sont ses **pièces**.
- Les six tables de la [§ 7](#7-configuration-du-moteur--ce-quil-lit-pour-savoir-comment-se-comporter) sont son
  **programme** : elles enregistrent le comportement qu'il doit avoir. Elles sont comprises dans le Moteur sans être des
  pièces, et c'est pourquoi elles ne portent pas `M_`.
- Toutes les autres tables ont été créées à d'autres fins. Le m_shell les enregistre et les relit pour le compte des
  modules, mais elles ne font pas partie du Moteur.

« Organe M1 à M10 » reste le classement par fonction : un organe peut avoir une partie en base et une autre dans le m_shell.
M10 (hiérarchie, simulateur, signaux) n'a rien en base. Le [§ 4](#4-cartographie-des-10-organes-du-moteur-m1--m10) sépare
les deux par colonne.

---

## 1. Règle de nommage absolue (`M_` / `m_`) — Décision A1

Pour identifier mécaniquement tout organe appartenant au moteur technique (par simple tri alphabétique dans PostgreSQL
ou par expression régulière dans le code) :

- **Préfixe absolu `M_`** (en SQL : tables, vues, fonctions, procédures, déclencheurs, index moteur ; en JS : classes,
  constantes et leviers/extensions `M_EXT_*`). **Ce préfixe surpasse les préfixes de sorte (`FUNC_`, `PROC_`, `VIEW_`,
  `TRIG_`)** :
  - Tables moteur : `M_tables`, `M_versions`, `M_treatments`, `M_procedures`, `M_snapshots`, `M_snapshot_items`,
    `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`,
    `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_calendar_preferences` ;
  - Fonctions / procédures / vues / triggers moteur : `M_FUNC_*`, `M_PROC_*`, `M_VIEW_*`, `M_TRIG_*` ;
  - Pistons & leviers de transmission : `M_EXT_*`.
- **Préfixe `m_`** en JavaScript : fichiers, fonctions et variables propres au moteur dans `m_moteur/api/`,
  `m_moteur/shared/` et `m_moteur/base-de-donnees/`.
- **Un seul dossier, `m_moteur/`** (décision de Roosevelt), rangé comme `f_moteur/` : `api/`, `shared/`, `base-de-donnees/`.
- **Noms en anglais** (décision de Roosevelt, 30 décembre 2026) : tout nom préfixé `M_` ou `m_` s'écrit en anglais. La
  correspondance avec les anciens noms français est dans [MOTEUR-NOMS-ANGLAIS.md](MOTEUR-NOMS-ANGLAIS.md).
- **Interdiction stricte hors périmètre moteur** : aucun objet SQL métier, aucun fichier, aucune variable ou identifiant
  custom hors périmètre moteur ne peut commencer par `M_` ou `m_` (hormis les noms standards des langages et les
  expressions autorisées `M_EXT_*`).
- **Isolation stricte (Règles 4, 5 et 6)** :
  - **Règle 4** : `m_moteur/api/` et `m_moteur/shared/` n'importent **jamais** `api/src/modules/`, `api/src/produit/` ni
    `shared/produit/`.
  - **Règle 5** : aucune référence aux tables métier RJS Forecast (`CL_bpm_compositions`, `bpmCompositionId`, `MP_*`, `PT_*`,
    `MQ_operations`, `MB_recurrences`, `MB_cost_centers`, `MB_budgets`, `FN_abandons`) ni aux routes produit (`/bpm-astra`,
    `/mon-projet-de-vie`, `astra-parts.ts`) dans le moteur. L'outillage Angular (D1) et le vocabulaire financier/forecast
    (`M_envelopes`, `M_budget_caps`, `budgetId`, D3) sont pleinement légitimes dans le moteur.
  - **Règle 6 (zéro piston mort)** : chaque bus `M_EXT_0_*` est alimenté par au moins un module et consommé par le moteur,
    et chaque étage `M_EXT_{1-9}_*` est consommé hors de son fichier de définition.
- **Garde-fou statique & runtime** : `npm run controle:moteur -- --verifier` ([controle-moteur.mjs](../../scripts/controle-moteur.mjs))
  et la garde runtime de `Registry` ([m_registry.mjs](../../m_moteur/api/m_registry.mjs)) bloquent toute violation.

---

## 2. Schéma PostgreSQL unique (`current_schema()`) — Décision A2

Tous les objets du moteur (`M_*`, `M_FUNC_*`, `M_PROC_*`, `M_VIEW_*`, `M_EXT_*`) vivent dans le **même schéma courant**
que les tables métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `REG_`, `SY_`, `AA_*`). Le schéma `outils` a été supprimé :
l'isolation visuelle et logique du moteur est entièrement assurée par le préfixe `M_`.

---

## 3. Grammaire à 3 niveaux de la transmission (`M_EXT_`)

Les extensions `M_EXT_` constituent les **pistons de transmission** qui relient le moteur agnostique aux middlewares N2
et applications N3 :

| Niveau | Syntaxe | Rôle | Exemples actifs |
| --- | --- | --- | --- |
| **1. Bus racine** | `M_EXT_<bus>` | Point d'entrée SQL racine ou contrat de haut niveau | `M_EXT_sql` (déclaration de branche module) |
| **2. Étages DAG** | `M_EXT_<0-9>_<nom>` | Pipeline SQL ordonné ; **règle DAG statique `j < k`** vérifiée par `m_extensions_sql.mjs` | **Étage 0 (admission)** : `M_EXT_0_movements`, `M_EXT_0_series`, `M_EXT_0_items`, `M_EXT_0_envelope_links`, `M_EXT_0_events`, `M_EXT_0_points`, `M_EXT_0_taxonomy`<br>**Étage 1 (projection)** : `M_EXT_1_flows`, `M_EXT_1_taxonomy`<br>**Étage 2 (agrégation)** : `M_EXT_2_envelopes`, `M_EXT_2_points`, `M_EXT_2_caps` |
| **3. Extensions typées JS** | `M_EXT_<C\|G\|H\|T\|L>_<Nom>` | Contrats, gardes, hooks, traducteurs et leviers d'écriture atomiques | **`C` (Contrat/Schéma)** : `M_EXT_C_schema`, `M_EXT_C_stage0Contracts`<br>**`G` (Garde)** : `M_EXT_G_FundedTaskMove`, `M_EXT_G_ValidExpenseCategory`, `M_EXT_G_FrozenStartPoint`<br>**`H` (Hook)** : `M_EXT_H_SyncBudgetNameToProject`, `M_EXT_H_ReturnOnTaskDone`<br>**`T` (Traducteur N2)** : `M_EXT_T_envelope`, `M_EXT_T_projectEnvelope`<br>**`L` (Levier atomique)** : `M_EXT_L_mutate`, `M_EXT_L_freeze`, `M_EXT_L_carryOver`, `M_EXT_L_close`, `M_EXT_L_cap` |

Lorsqu'aucun module métier ne branche d'admission sur un bus `M_EXT_0_*` (cas d'un moteur nu), `m_compileExtensionsSql`
compile automatiquement une vue vide correctement typée (`SELECT NULL::<type> AS <col>, ... WHERE false`), permettant à
tous les organes moteur de démarrer et répondre sans erreur.

---

## 4. Cartographie des 10 organes du moteur (`M1` → `M10`)

| Organe | Périmètre | SQL (`m_moteur/base-de-donnees/`) | JS partagé (`m_moteur/shared/`) | JS serveur (`m_moteur/api/`) |
| --- | --- | --- | --- | --- |
| **M1** | Noyau, registre, portée P1–P6, contexte, erreurs, validation, horloge | `m_tables.mjs`, `m_core.sql` | `m_grammar.mjs` | `m_engine_manifest`, `m_index`, `m_registry`, `m_scope`, `m_context`, `m_principles`, `m_errors`, `m_validation`, `m_clock` |
| **M2** | Stockage partitionné PG, ACID, brouillons CoW, `M_versions` O(1), rechargement | `m_standalone.mjs`, `m_installer.mjs`, `m_reload.mjs`, `m_schema.mjs`, `m_test_database.mjs`, `m_version.mjs` | — | `m_storage/*` (`m_sgbd`, `m_manager`, `m_changes`, `m_draft`, `m_payload`, `m_screens`, `m_catalogs`, `m_schemas`, `m_table_names`, `m_memory_index`) |
| **M3** | Object Management, commandes idempotentes, inspecteur, leviers `M_EXT_L_mutate` | `M_object_meta`, `M_details`, `M_VIEW_orphans`, `M_VIEW_guarantees` | `m_states`, `m_diagnostics`, `m_lists`, `m_targets`, `m_flows` | `m_objects/{m_om,m_inspector}.mjs` |
| **M4** | Calculs, pré-compilateur `@formule`, procédures auto-générées, réglages & RBAC | `M_treatments`, `M_procedures`, `M_formulas`, `M_settings`, `M_PROC_declare_*` | `m_formulas`, `m_formulas_sql` | `m_settings/*`, `m_readings/*` |
| **M5** | HTTP, authentification, SSE, applications autonomes, RJSF Texte, introspection | `m_extensions_sql.mjs` | `m_text` | `m_services/{m_http,m_auth,m_applications,m_manifest,m_sections,m_journal_log,m_prometheus}.mjs`, `m_text/*`, `m_introspection/*` |
| **M6** | Temps civil UTC, cadences, récurrences O(1) et calendrier paramétrable | `m_time.sql` (`M_FUNC_occurrences`, `M_EXT_1_flows`, `M_VIEW_calendar`) | `m_time.mjs` | `m_services/m_calendar/*` |
| **M7** | Cycles ancrés, clôture atomique, reports, journal et instantanés figés (`M_snapshots`) | `m_cycles.sql` (`M_FUNC_cycle_*`), `m_cycle_closures.sql` (`M_FUNC_closure_carryovers`, `M_EXT_2_points`), `M_snapshots` / `M_snapshot_items`, `M_PROC_freeze_snapshot` | — | `m_cycles/{m_periods,m_snapshots,m_closure}.mjs` |
| **M8** | Enveloppes, demandes, dépassements, retours & traducteur `M_EXT_T_envelope` | `m_envelopes.sql` (`M_FUNC_envelope_*`, `M_EXT_2_envelopes`), `M_envelopes`, `M_envelope_*` | — | `m_envelopes/m_rules.mjs` |
| **M9** | Taxonomie hybride, plafonds Live-or-Frozen `M_budget_caps` et primitives grand-livre | `m_primitives.sql` (`M_FUNC_signed_flow`, `M_FUNC_planned_actual_gap`, `M_FUNC_gauge_level`, `M_FUNC_rolling_trend`), `m_caps.sql` (`M_EXT_1_taxonomy`, `M_EXT_2_caps`) | — | `m_services/m_caps.mjs` |
| **M10** | Hiérarchie parent ← enfants, simulateur de trajectoire composée, signaux & parcours | — | — | `m_services/{m_hierarchy,m_simulator,m_signals}.mjs` |

---

## 5. Innovations de performance et de compression (A3 à A7)

1. **Invalidation O(1) par `M_versions`** : chaque table gérée reçoit des triggers statement-level (`M_TRIG_ver_ins/upd/del/trunc`)
   incrémentant un compteur `(user_id, table_name)` dans `M_versions`. Le calcul d'empreinte d'une procédure lit uniquement
   quelques lignes de `M_versions` (plus aucun scan `md5(string_agg(...))` ni aucune table `<SEC>_ent_*`).
2. **Pré-compilateur `@formule` et cache de plans génériques (`M_treatments`, V3)** : les fonctions de calcul contenant
   `@formule(...)`, `@somme(...)` ou `@somme_filtre(...)` sont compilées en fonctions **`LANGUAGE plpgsql STABLE SET jit = off
   SET plan_cache_mode = force_generic_plan`** (`#variable_conflict use_column`), et chaque procédure `PROC_<SEC>_*`
   auto-générée exécute des requêtes statiques pré-planifiées (cache `plancache.c` sans `EXECUTE` dynamique). Un trigger
   sur `M_formulas` et `REG_parameters` recompile automatiquement les seuls traitements impactés dès qu'une formule change.
3. **Protocole 2-RTT (`M_PROC_open_batches`) et file coalescente (V3)** : l'ouverture de $N$ procédures passe en **1 seul
   aller-retour** serveur (`M_PROC_open_batches`, ordre alphabétique anti-deadlock), suivie d'**1 seul aller-retour**
   multi-instructions (`FETCH ALL; CLOSE;`), ramenant l'ouverture de toutes les procédures de 83 à **2 RTT (-97,6 %)** ; `apresLecture` coalesce
   les rafales d'écritures par `(userId, day, procedure)`.
4. **Auto-génération des procédures (`M_PROC_declare_procedure`)** : un seul appel génère la table `<SEC>_res_<traitement>`,
   la procédure enveloppe statique `PROC_<SEC>_<traitement>`, le lot `PROC_<SEC>_lot`, la lecture nommée `M_readings` et
   le graphe vivant `M_procedures.tablesVersionnees` (le fichier statique `shared/dependances-lectures.json` a été supprimé).
5. **Instantanés figés Live-or-Frozen (`M_snapshots` / `M_snapshot_items`)** : le levier ACID `M_EXT_L_freeze(tx, ...)`
   persiste atomiquement l'instantané au `COMMIT` (via `M_PROC_freeze_snapshot`), le rend immédiatement lisible en mémoire
   (`m_readSnapshot`, `m_snapshotRows`) et en SQL (`M_FUNC_snapshot_rows`, `M_EXT_2_caps`), supprimant les
   tables redondantes `CL_closure_caps` et `CL_closure_projects`.
6. **Preuve d'extractibilité boîte noire hors dépôt (V3.6)** : les 3 dossiers moteur (`m_moteur/base-de-donnees/`,
   `m_moteur/shared/`, `m_moteur/api/`) sont 100 % autonomes via le point d'entrée officiel
   [m_engine_manifest.mjs](../../m_moteur/api/m_engine_manifest.mjs) (`M_ENGINE_VERSION = '3.0.0'`) et l'installateur
   autonome [m_standalone.mjs](../../m_moteur/base-de-donnees/m_standalone.mjs). Prouvé de bout en bout par :
   - [moteur-autonome.test.mjs](../../api/test/moteur-autonome.test.mjs) (moteur nu sur les 10 organes `M1` → `M10`) ;
   - [moteur-extraction.test.mjs](../../api/test/moteur-extraction.test.mjs) (copie physique des seuls 3 dossiers moteur
     dans `/tmp`, zéro fichier produit ni `sections.json`, exécution dans un processus Node isolé d'une application
     financière tierce activant `m_envelopes`, `m_caps`, `m_time`, `M_EXT_L_mutate`, `M_EXT_G/H`, `@formule` et HTTP).

---

## 6. Rechargement sans perte des bases vivantes (`m_reload.mjs`)

`M_TABLE_RENAMES` dans [m_tables.mjs](../../m_moteur/base-de-donnees/m_tables.mjs) et les migrations déclaratives
([normalisation-jsonb.mjs](../../base-de-donnees/installation/migrations/normalisation-jsonb.mjs),
[financement-fn.mjs](../../base-de-donnees/installation/migrations/financement-fn.mjs),
[s5b-objets.mjs](../../base-de-donnees/installation/migrations/s5b-objets.mjs)) assurent la mise à jour atomique et
vérifiée (compte + empreinte MD5 + réécriture `M_object_meta.table_name`) depuis toute base antérieure :
`PARAM_* → M_*`, `MQ_calendar_preferences → M_calendar_preferences`, `FN_* → M_*` (dont `FN_abandons → M_envelope_abandonments`),
`CL_{cycle_links,cycles,closures,closing_decisions} → M_*` (`bpmCompositionId → budgetId`), `CL_closure_{caps,projects}` et
les anciens blobs/colonnes de clôture (`calculation`, `figures`, `bilan`, `journey`, patrimoine) `→ M_snapshots / M_snapshot_items`,
`MB_budget_caps → M_budget_caps`.

---

## 7. Configuration du moteur : ce qu'il lit pour savoir comment se comporter

Le moteur est livré avec ses **valeurs d'origine**, rangées dans ses propres tables (`M_settings`, `M_formulas`, `M_lists`).
Ce qui est changé dans les pages Réglages va dans **cinq tables `REG_`**. Avec `SY_creation_requests`, décrite plus bas,
elles forment le **programme du Moteur** : elles enregistrent le comportement qu'il doit avoir, et c'est lui qui l'exécute.

| Table | Rôle |
| --- | --- |
| `REG_parameters` | **La configuration du site** : formules, seuils, listes, formats, textes. Une ligne par réglage changé |
| `REG_profile_parameters` | **Les préférences d'un profil**, pour les seuls réglages de portée `profil`, avec leur propre historique |
| `REG_settings_rights` | **Qui peut voir ou régler**, famille par famille (un administrateur règle tout) |
| `REG_settings_journal` | **L'historique** des réglages du site : qui, quand, avant, après |
| `REG_settings_snapshots` | **Les points de restauration**, pour revenir à une configuration passée |

Seules les deux premières changent un résultat. Les trois autres protègent la configuration : droits, trace, retour arrière.

**Ordre de lecture** (`M_FUNC_setting` dans [m_core.sql](../../m_moteur/base-de-donnees/m_core.sql), même ordre côté serveur
dans [m_parameters.mjs](../../m_moteur/api/m_settings/m_parameters.mjs)) : la première valeur trouvée l'emporte.

1. La valeur du **profil** (`REG_profile_parameters`), sauf si elle est vide : le profil suit alors le site.
2. La valeur du **site** (`REG_parameters`), sauf si la ligne est revenue au défaut (`isDefault`).
3. La **valeur d'origine** (`M_settings`).

Une formule n'a pas de valeur par profil : c'est celle du site, sinon celle d'origine (`M_formulas`). La changer recompile
les calculs (§ 5, point 2).

**Sans configuration**, deux cas à ne pas confondre :

- **Tables `REG_` vides** : tout fonctionne, avec les valeurs d'origine.
- **Tables `REG_` absentes** : le noyau s'installe et lit les valeurs d'origine, mais l'installateur écarte l'organe des
  enveloppes (M8), car `m_envelopes.sql` lit `REG_parameters` directement, et les fichiers métier qui en dépendent. Les deux
  installateurs du dépôt créent toujours ces tables.

**La sixième table n'est pas un réglage** : `SY_creation_requests` est le registre des demandes de création déjà traitées,
que le Moteur consulte pour savoir s'il doit agir ou rendre le résultat déjà obtenu. Personne ne la règle à la main. Une
demande renvoyée avec la même clé et le même contenu reçoit le premier résultat, sans créer de doublon. Un reçu est gardé
30 jours par défaut (`SOCLE_RECEIPT_TTL_DAYS`), puis effacé lors d'une création suivante.

**Pourquoi `REG_` et `SY_`, et pas `M_`** : `M_` marque les pièces du Moteur. Ces six tables n'en sont pas : elles sont son
programme, immatériel. Leur préfixe dit la section qui les range (`shared/sections.json`) : Réglages ou Système. Elles gardent
leur nom, même si les dossiers du moteur sont un jour regroupés (décision du 25 décembre 2026).

### L'image : un moteur et sa cartographie

Un moteur de voiture moderne a une mécanique et une **cartographie**, enregistrée dans son calculateur. Deux mécaniques
identiques se conduisent différemment quand leur cartographie change. Le Moteur suit la même idée (Roosevelt, 25 décembre 2026).

**Les pièces, avec `M_`** (`m_` en JavaScript)

| Dans le Moteur | Dans l'image |
| --- | --- |
| Moteur Général | Le bloc, qui se monterait dans n'importe quel véhicule |
| Moteur Forecast | L'équipement ajouté pour la prévision : échéances, clôtures, enveloppes, plafonds |
| Pistons `M_EXT_` | Les emplacements prévus pour brancher les modules |
| `M_settings`, `M_formulas`, `M_lists` | Les réglages d'usine, livrés avec le bloc |
| m_shell | L'enveloppe et les câbles qui actionnent le tout |

**Le programme, sans `M_`**

| Dans le Moteur | Dans l'image |
| --- | --- |
| `REG_parameters` | La cartographie commune à tout le site |
| `REG_profile_parameters` | Les préférences du conducteur, qui passent avant la cartographie commune |
| `REG_settings_journal` | Le carnet des reprogrammations |
| `REG_settings_snapshots` | Les cartographies sauvegardées, pour revenir en arrière |
| `REG_settings_rights` | Qui a accès à la prise de reprogrammation |
| `SY_creation_requests` | Le carnet de reçus : il évite de faire deux fois la même opération |

**Les nuances**

- **Un programme vide n'arrête pas le Moteur** : il tourne avec ses réglages d'usine. Son support doit pourtant exister : sans
  les tables elles-mêmes, les enveloppes et les calculs qui en dépendent ne s'installent pas.
- **Le programme règle les pièces, il n'en fabrique pas.** Un seuil se règle, une formule existante se réécrit. Un calcul ou
  une capacité qui n'existe pas encore demande du code.
- **Une formule changée passe par l'atelier** : le choix est noté dans `REG_parameters`, et le m_shell en range la traduction
  SQL dans `M_formulas`, à côté de celle d'usine. Le programme garde la décision, la pièce garde de quoi l'exécuter.
- **Le carnet de reçus n'est pas un réglage** : il est rangé avec le programme parce que le Moteur le consulte avant d'agir,
  mais c'est le Moteur qui le remplit.

**Où ranger une future table** : si elle fait partie du mécanisme, ou garde ce qu'il produit, c'est une pièce, donc `M_`. Si
elle enregistre ce que le site a choisi sur la façon de travailler, c'est du programme, donc pas de `M_`.

**Une exception existe déjà** : ce qu'une application attend de chaque service est réglable, mais gardé dans
`M_app_module_params` (voir [APPLICATIONS-ET-SERVICES.md](./APPLICATIONS-ET-SERVICES.md)). Chaque changement est noté dans
`REG_settings_journal`, puis reporté dans cette table au cours de la même transaction. Elle garde son nom.
