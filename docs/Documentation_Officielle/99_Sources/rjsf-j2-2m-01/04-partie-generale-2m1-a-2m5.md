---
titre: Partie Générale — Les cinq organes agnostiques (2M1 à 2M5)
courant: Partie Générale · 2M1 à 2M5
chapeau: Exactement paritaire à 100 % avec M1–M5 et F1–F5, la Partie Générale du Moteur 2IAM (19 tables noyau) ne prononce aucun mot de Forecast ni même de 2IAM : elle fournit le socle mécanique complet des schémas, objets, formules, lectures 2-RTT et services.
image: cinq blocs de moteur usinés dans un acier identique, vissés dans l’ordre strict 2M1 à 2M5
---
## Règle d’étanchéité et parité `100 %` avec `M1–M5` / `F1–F5`

Aucun fichier des organes **`2M1` à `2M5`** (`part: 'general'`) ne peut importer un module de **`2M6` à `2M10`** (`part: 'protocole2iam'`), ni référencer un symbole de la Partie II (`mapping`, `reconciliation`, `cartographie`, `protocole`, `coherence`, leurs tables, prises, leviers ou réglages), ni contenir un mot de l’hôte. Cette étanchéité est vérifiée à la fois **statiquement** par `2m_control.mjs` (Règles 4 et 5) et **dynamiquement à l’exécution** par le Proxy `_2m_neighbours` de `api/2m_engine.mjs`.

Sur les 31 tables du schéma `"2IAM"`, la Partie Générale porte les **19 tables noyau** (`14` tables structurelles + `5` tables de résultats matérialisés `2M_res_*` générées pour les lectures 2-RTT).

## Organe `2M1` — Registre (`registry`, 3 tables noyau)

Premier organe monté (`requires: []`), `2M1` assemble les dix organes, vérifie la grammaire et tient le vocabulaire d’états et les erreurs neutres.

| Responsabilité | Implémentation livrée (`2m_moteur/`) | Objets SQL (`2m_registry.sql`) |
| :--- | :--- | :--- |
| **Manifeste & Assemblage** | `shared/2m_manifest.mjs`, `shared/2m_assembly.mjs` — vérifie `_2M_ENGINE_ORGANS`, `requires`, `together`, étanchéité des 2 parties et branchements `2M_EXT_*` | `"2M_objets"` (registre d’installation créé par `2m_script.mjs`) |
| **Grammaire & Taxonomie** | `shared/2m_grammar.mjs` — valide `2M_*`, `2M_<TRIG>_*`, `2M_EXT_{0-9}_*`, `_2M_LETTERS` et `j < k` | `"2M_FUNC_version_code"()` → `2.0.0+8f16939ff3c5` |
| **États, Transitions & Intégrité** | `shared/2m_states.mjs`, `shared/2m_messages.mjs`, `api/2m_registry/2m_errors.mjs` (`_2M_EngineError`, codes HTTP `_2M_ERROR_STATUS`) | `"2M_etats"`, `"2M_transitions"`, `"2M_FUNC_objets_presents"()`, `"2M_VIEW_integrite"` |
| **Prises ouvertes (`sockets`)** | `2M_EXT_T_vocabulary` (`merge`), `2M_EXT_T_messages` (`map`), `2M_EXT_T_error` (`single`) | Traduction/surcharge sans modifier le moteur |

:::retenir
**Zéro tolérance au montage** : si un hôte branche une prise inconnue, une lettre absente de `_2M_LETTERS`, un piston hors `7..9` ou un SQL qui viole `j < k`, `2M1` rejette l’assemblage avant l’exécution de la moindre requête PostgreSQL.
:::

## Organe `2M2` — Stockage (`storage`, 3 tables noyau)

Monté juste après `2M1` (`requires: ['registry']`), `2M2` (`api/2m_storage/` + `base-de-donnees/2m_storage.sql`) encapsule intégralement PostgreSQL 17 :

- **Qualification explicite & `search_path=""` vide** (`base-de-donnees/2m_names.mjs`) : toute requête interne passe par `names.sql(...)` qui qualifie chaque `"2M_*"` dans le schéma cible (`"2IAM"` par défaut).
- **Compteurs de versions `O(1)` (`"2M_versions"`)** : maintenus par `"2M_FUNC_incrementer_version"` et le trigger par instruction `"2M_FUNC_incrementer_versions"` (`own` / `parent` / `all`). Alimente nativement la prise étage 0 **`2M_EXT_0_versions`** (`always: true`).
- **Reçus d’idempotence (`"2M_recus"`)** : indexés par `(scope_id, request_key)` avec `content_hash` SHA-256 ; toute re-soumission identique renvoie le reçu stocké, toute réutilisation avec un contenu différent lève `idempotency.conflict`.
- **Journal ACID (`"2M_journal"`) & Purge contrôlée** : trace `scope_id`, `at`, `action`, `request_key`, `created[]`, `updated[]` ; purgé par `"2M_PROC_purger_journal"` (garde-fou `>= 1` jour) via le levier **`2M_EXT_L_purgeJournal`**.
- **Boîtes d’entrée (`intake` + `2M_EXT_L_feed`)** : permet à un hôte sans vue SQL partagée de pousser ses lignes dans les tables d’entrée déclaratives du moteur (`2m_intake.mjs`).

## Organe `2M3` — Objets (`objects`, 0 table dédiée)

Calqué sur `M3`/`F3` (`requires: ['registry', 'storage']`), `2M3` (`api/2m_objects/`) gère le cycle de vie contrôlé des objets métier déclaratifs :

- **Hôte natif ou hôte externe (`2M_EXT_C_host`, `2M_EXT_C_schema`)** : en mode autonome, `2m_native_host.mjs` fournit les 10 primitives du contrat `_2M_HOST_CONTRACT` (`read`, `command`, `viewOf`, `scopeOf`, `get`, `by`, `list`, `create`, `update`, `today`). Un hôte peut substituer son propre gestionnaire d’objets ou enrichir des champs via `2M_EXT_C_schema`.
- **Révision optimiste (`409 STALE_VERSION`)** : `checkRevision(object, expected)` bloque toute écriture concurrente sur une version périmée.
- **3 gardes structurelles automatiques (`2m_guards.mjs`)** exécutées systématiquement avant toute mutation :
  1. **`2M_EXT_G_schema`** : vérifie les champs connus, les types (`2m_fields.mjs`) et les champs obligatoires ;
  2. **`2M_EXT_G_references`** : refuse tout lien vers un objet inexistant ou appartenant à un autre `scopeId` ;
  3. **`2M_EXT_G_transitions`** : applique la machine à états déclarée dans `"2M_transitions"`.
- **Pipeline unique `2M_EXT_L_mutate`** : enchaîne gardes `G` → écriture atomique → suites post-écriture `H` (hooks), avec double signature (mode *Object Management* complet ou mode léger).

## Organe `2M4` — Calculs (`calculations`, 8 tables catalogues + 5 tables `2M_res_*`)

Calqué sur `M4`/`F4` (`requires: ['registry', 'storage', 'objects']`), `2M4` (`api/2m_calculations/`, `2m_calculations.sql`, `2m_core.sql`, `2m_extensions_sql.mjs`, `2m_macros.mjs`) est le moteur de calcul et d’invalidation incrémentale :

| Mécanisme (`2M4`) | Tables / Routines SQL (`"2IAM"`) | Rôle exact |
| :--- | :--- | :--- |
| **Réglages moteur persistants** | `"2M_reglages"`, `"2M_reglages_valeurs"`, `"2M_reglages_historique"`, `"2M_FUNC_reglage"()` | Porte les réglages typés par `scope_id` avec historique et repli `default_value` ; alimente `2M_EXT_0_reglages` (`2M_EXT_L_listSettings`, `2M_EXT_L_changeSetting`) |
| **Formules `@formula` compilées** | `"2M_formules"`, `"2M_formules_valeurs"`, `"2M_traitements"`, `"2M_PROC_declarer_traitement"`, `"2M_PROC_compiler_traitements"` | Parse les formules arithmétiques sûres (`2m_formulas.mjs` → `2m_formulas_sql.mjs`), compile les pistons fonctions avec `jit = off` et `plan_cache_mode = force_generic_plan`, et recompile automatiquement (`2M_TRIG_recompiler`) |
| **Lectures nommées 2-RTT** | `"2M_procedures"`, `"2M_empreintes"`, `"2M_PROC_declarer_lecture"`, `"2M_PROC_ouvrir_lot"`, `"2M_FUNC_graphe"`, `"2M_FUNC_empreinte"`, + **5 tables `"2M_res_*"`** | Calcule l’empreinte `md5(version \|\| day \|\| tables.ver \|\| traitements.hash)` : si l’empreinte est déjà stockée (`2M_FUNC_est_a_jour`), réutilise directement la table `"2M_res_<lecture>"` en **O(1)** (`outcome: 'reused'` / `'already_stored'`) |
| **Capteurs automatiques** | `"2M_PROC_surveiller_tables"(p_host)` | Pose automatiquement les 4 triggers `2M_TRIG_versions_{insert,update,delete,truncate}` sur toutes les tables lues par le graphe de dépendances des lectures 2-RTT |
| **Compilateur DAG SQL `0..9`** | `base-de-donnees/2m_extensions_sql.mjs`, prise **`2M_EXT_sql`** | Compile les **8 prises étage 0**, les **10 pistons natifs 1..6** et les pistons hôtes `7..9` en vérifiant strictement `j < k` |

## Organe `2M5` — Services (`services`, 0 table dédiée)

Dernier organe de la Partie Générale (`requires: ['registry', 'storage', 'objects', 'calculations']`), `2M5` (`api/2m_services/2m_services.mjs`) expose le moteur sans jamais présumer du protocole de transport externe :

- **Routeur neutre des 40 leviers (`handle(ctx, { method, path, query, body })`)** : collecte automatiquement tous les leviers `2M_EXT_L_*` des dix organes (plus les leviers libres ajoutés par l’hôte), garantit l’unicité des routes et déclenche la trace après chaque exécution.
- **Introspection et santé** : **`2M_EXT_L_describe`** renvoie l’inventaire complet des 2 parties, 10 organes, prises branchées/libres, pistons, lectures, réglages et leviers ; **`2M_EXT_L_inspect`** exécute `"2M_VIEW_integrite"` et la sonde de cohérence de `2M10`.
- **Trois prises de découplage (`sockets`)** : **`2M_EXT_T_host`** (transport amont passerelle, ex. `CHUB` ou HTTP), **`2M_EXT_T_texts`** (traducteur de libellés optionnel) et **`2M_EXT_E_trace`** (émetteur de trace horodatée neutre).
