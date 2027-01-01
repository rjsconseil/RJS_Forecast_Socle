# Manuel Technique du Moteur `M_` (Ferrari V3)

> **Public cible** : ingénieurs backend / PostgreSQL / architecture chargés de faire évoluer, profiler, diagnostiquer ou
> embarquer le moteur **`M_`** dans RJS Forecast ou dans une autre application financière / Angular.
>
> Ce manuel complète le cadre normatif [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md) et la documentation maître unifiée
> [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (stratification des 6 strates, protocole `CHUB` et contrat des demandes) en documentant le **fonctionnement interne**
> de chaque sous-système haute performance, ses invariants de concurrence, ses outils de profilage et ses procédures de
> maintenance.

---

## 1. Philosophie d'ingénierie et arbitrages structurants (V3)

Le moteur `M_` est conçu comme un **moteur de prévision financière et de gestion partitionnée** prêt à s'intégrer dans
une application Angular :

1. **Autonomie Angular embarquée (D1)** : l'outillage d'introspection front (`m_moteur/api/m_services/m_introspection/`)
   et les contrats de Frontière #1 (`m_moteur/shared/m_flows.mjs`) font partie intégrante du moteur. Seules les données
   spécifiques au produit (routes particulières dans `api/src/produit/carte.mjs`, catalogue de saisies dans
   `api/src/produit/saisies.mjs`) sont enregistrées depuis l'extérieur via `m_registerMapSources` et
   `m_registerInputs`.
2. **Performance d'abord, documentée (D2)** : la mécanique interne exploite pleinement PostgreSQL (cache de plans
   génériques, triggers statement-level O(1), batching 2-RTT, file coalescente). Chaque mécanisme est documenté ci-dessous
   pour garantir une maintenance rigoureuse.
3. **Spécialisation Forecast / Finance assumée (D3)** : les concepts d'enveloppes (`M_envelopes`), de plafonds budgétaires
   (`M_budget_caps`, `budgetId`, `capCents`), de cycles ancrés (`M_cycles`, `M_closures`) et d'instantanés figés
   (`M_snapshots`) appartiennent au domaine du moteur. Seul le vocabulaire propre à une application particulière (BPM,
   patrimoine, projets/tâches) en est exclu et branché par `M_EXT_*`.
4. **Direction assistée préservée** : les 6 règles du garde-fou [controle-moteur.mjs](../../scripts/controle-moteur.mjs)
   vérifient statiquement l'exclusivité `M_`/`m_`, la grammaire `M_EXT_`, le DAG `j < k`, l'isolation d'imports,
   l'absence de fuites produit (règle 5) et l'absence de pistons morts (règle 6).

---

## 2. Architecture interne des 10 organes (`M1` → `M10`)

```mermaid
flowchart TB
  subgraph N2["Middlewares N2 & Applications N3 (RJS Forecast ou autre produit)"]
    MOD["Modules métier (M_EXT_sql, M_EXT_C_schema, M_EXT_G/H/T/L)"]
    OBJ["Objets SQL métier (FUNC_*, PROC_*)"]
  end

  subgraph EXT["Transmission M_EXT_ (DAG strict j < k)"]
    E0["Étage 0 : M_EXT_0_{mouvements,series,elements,liens_enveloppes,evenements,points,taxonomie}"]
    E1["Étage 1 : M_EXT_1_flows · M_EXT_1_taxonomy"]
    E2["Étage 2 : M_EXT_2_envelopes · M_EXT_2_points · M_EXT_2_caps"]
    E0 --> E1 --> E2
  end

  subgraph CORE["Moteur M_ (schéma unique current_schema())"]
    M13["M1-M3 : Registre P1-P6 · DataManager · SgbdEngine · OM"]
    M4["M4 : @formule PL/pgSQL · M_procedures · M_versions O(1) · M_PROC_open_batches"]
    M5["M5 : HTTP · Auth · SSE · Introspection Angular · RJSF Texte"]
    M69["M6-M9 : Temps/Récurrences · Cycles/Snapshots · Enveloppes · Plafonds"]
    M10["M10 : Hiérarchie · Simulateur composé · Signaux/Parcours"]
  end

  MOD -->|branchement| E0
  E2 --> OBJ
  OBJ -->|M_PROC_declare_*| M4
  MOD -->|M_EXT_L_mutate / M_EXT_L_freeze| M13
  M13 --> M4
  M69 --> E1
  M69 --> E2
```

---

## 3. Chaîne d'exécution SQL haute performance (Turbo V3)

### 3.1. Invalidation O(1) via `M_versions`

- **Tables & triggers** : `M_PROC_attach_version_triggers()` (`m_moteur/base-de-donnees/m_core.sql`) pose 4 triggers
  statement-level (`M_TRIG_ver_ins`, `M_TRIG_ver_upd`, `M_TRIG_ver_del`, `M_TRIG_ver_trunc`) sur chaque table gérée,
  chaque table de détail et les catalogues (`M_object_meta`, `M_snapshots`, `M_snapshot_items`, `M_formulas`, `M_settings`).
  Pour les tables de détail (`M_details`), les triggers `M_FUNC_trig_version_parent_ins`, `M_FUNC_trig_version_parent_upd` et
  `M_FUNC_trig_version_parent_del` résolvent le `user_id` via la table parent afin d'invalider uniquement le profil touché
  (et non la partition globale `'*'`, ce qui évite toute invalidation globale sous forte volumétrie — PR `#358`).
- **Coût en écriture** : 1 seul `INSERT ... ON CONFLICT DO UPDATE` par `(user_id, table_name)` et par ordre SQL, grâce aux
  transition tables PostgreSQL (`REFERENCING NEW/OLD TABLE AS ...`). `M_versions` est réglée avec `fillfactor = 80`,
  `autovacuum_vacuum_scale_factor = 0.02` et `autovacuum_vacuum_threshold = 50` pour favoriser les mises à jour HOT.
- **Exclusions sélectives de matérialisation (`M_materialization_exclusions`, PR `#358`)** : par défaut, toute procédure
  déclarée à résultat gardé mémorise son empreinte et sa table `<SEC>_res_*`. Lorsqu'une procédure n'est pas rentable à
  matérialiser sous forte volumétrie, `CALL "M_PROC_set_materialization"(p_procedure, p_active, p_raison, p_purger)`
  l'inscrit (ou la retire) dans `M_materialization_exclusions`. `M_FUNC_materialization_active(p_nom)` est consultée par les
  procédures générées, `M_PROC_open_batches`, `M_PROC_run_batch` et `base:preparer` : les procédures exclues sont relues
  à la volée sans écrire ni lire `<SEC>_res_*` ni `M_fingerprints`.
- **Coût en lecture d'empreinte** : `M_FUNC_table_fingerprint(profil, tablesVersionnees, p_nom)` agrège uniquement les
  compteurs entiers de `M_versions` pour le profil et la partition globale `'*'` — **zéro scan de table métier**.
- **Mémoïsation intra-lot** : en transaction `READ ONLY` ou sous jeton `M_FUNC_freeze_inputs()` (posé automatiquement par
  `M_PROC_open_batches` et `M_PROC_run_batch`), le hash MD5 est mémorisé en GUC transactionnelle (`m_inputs.<proc>`),
  isolé par numéro de lot (`lot:1`, `lot:2`…) afin qu'un `UPDATE` intercalé dans la même transaction invalide toujours
  le lot suivant.

### 3.2. Pré-compilateur `@formule` et cache de plans génériques (`plancache.c`)

C'est le principal levier de performance de la V3 (gain mesuré **×2,7 à ×3,2** sur les charges réelles) :

1. **Pourquoi `LANGUAGE sql` + `EXECUTE` dynamique plafonnaient** :
   - Un `OPEN resultat FOR EXECUTE <string>` dynamique en PL/pgSQL ne réutilise jamais `plancache.c` : PostgreSQL
     re-parse et re-planifie l'arbre SQL à chaque appel.
   - Une fonction `LANGUAGE sql` complexe inlinée dans un appel dynamique consommait jusqu'à **3 à 8 ms de `Planning Time`**
     pour seulement **0,08 à 1,5 ms d'`Execution Time`** (ex. `FUNC_CL_cloture_points` : 3,72 ms de planning pour 0,08 ms
     d'exécution réelle).
2. **Solution V3 — double pré-planification statique** :
   - **`M_PROC_compile_treatments`** compile chaque traitement `@formule` de `M_treatments` en fonction
     **`LANGUAGE plpgsql STABLE SET jit = off SET plan_cache_mode = force_generic_plan`** avec
     `#variable_conflict use_column` et `RETURN QUERY <sql_compilé>;`.
   - **`M_PROC_declare_procedure`** auto-génère chaque procédure `PROC_<SEC>_<traitement>` avec des instructions
     **100 % statiques** (`OPEN resultat FOR SELECT ...`, `DELETE FROM ...`, `INSERT INTO ... SELECT ...`), le tableau
     `tablesVersionnees` injecté comme littéral de compilation (zéro lecture de `M_procedures` à l'exécution) et
     `SET jit = off SET plan_cache_mode = force_generic_plan`.
3. **Invalidation automatique des plans** :
   - Dès qu'un administrateur modifie une formule dans `REG_parameters` ou `M_formulas`, le trigger
     `M_FUNC_trig_recompile_formulas()` compare l'empreinte `/* m_hash:... */` et recompile par `CREATE OR REPLACE FUNCTION`
     uniquement les traitements impactés. PostgreSQL invalide instantanément l'ancien `SPIPlan` en cache.
4. **Attention maintenance — `#variable_conflict use_column`** :
   - Dans tout traitement `M_treatments`, les paramètres d'entrée s'écrivent préférentiellement en positionnel (`$1`, `$2`)
     ou avec un préfixe distinct des colonnes retournées (`p_user`, `p_jour`), afin d'éviter toute collision avec les
     colonnes de `RETURNS TABLE(...)`.
   - **`SET jit = off`** reste indispensable sur les petites tables OLTP partitionnées par utilisateur (le JIT LLVM coûte
     10 à 30 ms par requête pour 50 lignes).

### 3.3. Protocole 2-RTT (`M_PROC_open_batches` + multi-fetch) et file coalescente

Lorsqu'une lecture d'écran ou une relecture sélective (`planRelecture`) réclame $N$ procédures (sur les **84 procédures** enregistrées dans `M_procedures` en `public`, dont **29 procédures à résultat gardé**, et **91 `PROC_*`** en incluant les `7` lots `PROC_*_lot` — exemple illustré ci-dessous pour $N = 27$ au jalon V3) :

| Étape | Avant V3 (boucle unitaire) | V3 (protocole 2-RTT) |
| --- | --- | --- |
| Figement des empreintes | 1 RTT (`M_FUNC_freeze_inputs`) | Interne à `M_PROC_open_batches` |
| Ouverture des $N$ curseurs | $N$ RTT (`CALL "PROC_..."`) | **1 RTT** (`CALL "M_PROC_open_batches"`) |
| Récupération + fermeture | $2N$ RTT (`FETCH ALL` + `CLOSE`) | **1 RTT** (`FETCH ALL; CLOSE; ...` en simple-query) |
| Restauration GUC | 1 RTT (`set_config`) | Interne à `M_PROC_open_batches` |
| **Total pour $N = 27$** | **83 RTT séquentiels** | **2 RTT (-97,6 %)** |

- **Ordre anti-deadlock** : `M_PROC_open_batches` trie systématiquement `p_procs` par ordre alphabétique (`ORDER BY x`)
  avant d'appeler les procédures. Les verrous consultatifs `M_FUNC_lock(proc, userId)` sont donc toujours acquis dans le
  même ordre canonique que `M_PROC_run_batch` et `base:preparer` (`m_prepare.mjs`).
- **Zéro avertissement `pg@9`** : le multi-fetch utilise une unique requête simple (`client.query(batchSql)` sans
  paramètres liés), ce qui retourne un tableau de `Result` typés (OID natifs préservés pour `typedRows`) sans jamais
  appeler `client.query()` en parallèle sur une même connexion.
- **File coalescente bornée (`apresLecture` dans `m_moteur/api/m_storage/m_screens.mjs`)** :
  - Chaque lancement observé est poussé dans un tampon de journal borné (`SOCLE_MAX_JOURNAL_BUFFER`, `4096` entrées par défaut) inséré en lot dans `M_runs`.
  - Les procédures recalculées (`issue === 'recalcule'`) sont indexées par `(userId, day, procedure)` dans une file bornée (`SOCLE_MAX_PENDING_LOTS`, `256` lots par défaut, PR `#358`) : en cas de rafale d'écritures sur un même utilisateur, seul l'état le plus récent est enregistré en 1 seul appel `M_PROC_open_batches(..., p_fermer => true)` sans saturer la mémoire ni le pool.

### 3.4. Unité de Travail SQL (`UniteSql`), pool rapide `#fastPool` et relecture sélective (`planRelecture`)

1. **Une tentative = 1 connexion, 1 transaction `REPEATABLE READ`** (`m_moteur/api/m_storage/m_sgbd.mjs`) :
   - Les brouillons/aperçus posent un `SAVEPOINT rjs_apercu` puis font `ROLLBACK TO SAVEPOINT` ; la publication finale
     réutilise exactement la même transaction jusqu'au `COMMIT`.
   - Un verrou `SELECT 1 FROM "M_partitions" WHERE user_id = '' AND revision = $2 FOR SHARE` garantit qu'aucun réglage
     système n'a changé entre le calcul du brouillon et le `COMMIT`.
   - **Consolidations 1,5 M profils (PR `#358`)** : un pool dédié `#fastPool` (dimensionné par `SOCLE_PG_FAST_POOL`) isole les lectures courtes d'identité/session du pool principal ; les requêtes chaudes utilisent des **requêtes préparées** PostgreSQL 17 ; `readPartition` lit les tables métier puis charge `M_object_meta` séparément par profil au lieu de 51 `LEFT JOIN M_object_meta`.
2. **Relecture sélective (`m_moteur/api/m_readings/m_reread.mjs`)** :
   - S'appuie sur le graphe vivant `engine.catalogues.dependancesLectures` extrait de PostgreSQL (`M_FUNC_sql_graph`) à
     l'ouverture.
   - Sur écriture mono-partition, seules les lectures dépendant des tables effectivement modifiées sont relues ; les autres
     sont conservées depuis la vue précédente en mémoire (`stats.lotsEpargnes`).
3. **Natures lues à la demande (`onDemand: true`, `m_moteur/api/m_storage/m_on_demand.mjs`)** :
   - Pour une nature au volume sans limite qui n'entre dans aucun calcul de cycle (aujourd'hui `kbArticle` et
     `kbRevision`). Ni ses objets ni leurs lignes de `M_object_meta` ne sont lus par `readPartition`, et une écriture ne
     les fait pas entrer en mémoire.
   - **Lire** : `om.fetch(ctx, kind, id)`, `om.fetchOwned(…)`, `om.fetchList(ctx, kind, { where, fields, limit })`. `where`
     filtre en base ; `fields` évite de transporter un long contenu quand seul un code est utile.
   - **Écrire** : `om.command(…, { load })`. `load` rend `{ objects, … }` : les objets sont dans `tx.draft`, le reste dans
     `tx.loaded`. Il est rejoué à chaque tentative ; la révision de la partition, contrôlée au `COMMIT`, interdit d'écraser
     un autre écrivain.
   - **Liens** : un lien inchangé vers un tel objet n'est pas relu ; un lien nouveau demande l'objet dans `load`.
   - `om.get`, `om.list` et `om.by` refusent (`PARTITION_NOT_LOADED`) sur une vue qui ne les porte pas. Inspection et
     exports d'administration partent de `completeView`, qui les lit tous.

---

## 4. Transmission SQL `M_EXT_` et règle « zéro piston mort »

Les 7 bus d'étage 0 (`M_EXT_C_stage0Contracts` dans [m_extensions_sql.mjs](../../m_moteur/base-de-donnees/m_extensions_sql.mjs))
et les 5 étages dérivés (`M_EXT_1_*` / `M_EXT_2_*`) forment un DAG strict vérifié à la fois statiquement
(`controle-moteur.mjs`) et à l'installation (`m_compileExtensionsSql`) :

| Bus étage 0 | Alimenté par (RJS Forecast) | Consommé par (Moteur) | Étage dérivé consommé par `objets/` |
| --- | --- | --- | --- |
| `M_EXT_0_movements` | `budget` (`MQ_operations`) | `m_time.sql`, `m_envelopes.sql` | `M_EXT_1_flows` → `06-echeances.sql` |
| `M_EXT_0_series` | `budget` (`MB_recurrences`) | `m_time.sql`, `m_envelopes.sql` | `M_EXT_1_flows` → `06-echeances.sql` |
| `M_EXT_0_events` | `budget` (`MQ_operations`) | `m_time.sql` (`M_VIEW_calendar`) | `02-lectures.sql` (`FUNC_MQ_calendrier` / `PROC_MQ_calendrier`) |
| `M_EXT_0_envelope_links` | `budget` (`M_envelopes`↔`MB_budgets`), `famille` (`M_envelopes`↔`FB_projets`, `partage`) | `m_envelopes.sql` (`M_FUNC_envelope_flow`) | `M_EXT_2_envelopes` *(conservé pour l'extractibilité autonome de `M_`, exempté `ETAGES_RELAYES_EXTERNE` ; dans Forecast Option 3A, `10-financement-fn.sql` lit directement `"Financement"."F_res_*"` alimenté par `PROC_FN_sync_*`)* |
| `M_EXT_0_items` | `budget` (`MP_tasks`) | `m_envelopes.sql` | `M_EXT_2_envelopes` *(relayé en prod vers `"Financement"."F_res_*"`)* |
| `M_EXT_0_points` | `bpm` (écartées, dépassements, demandes) | `m_cycle_closures.sql` | `M_EXT_2_points` → `13-cloture.sql` |
| `M_EXT_0_taxonomy` | `budget` (`MB_cost_centers`) | `m_caps.sql` | `M_EXT_1_taxonomy` → `11-budget.sql`, `M_EXT_2_caps` → `16-postes.sql` |

### 4.1. Structure JS carrée : `M_EXT_L_mutate`, gardes `M_EXT_G_*` et hooks `M_EXT_H_*` (D5)

- **Levier unique de mutation mono-entité (`om.M_EXT_L_mutate`)** ([m_om.mjs](../../m_moteur/api/m_objects/m_om.mjs)) :
  orchestre dans une transaction ACID unique : vérification d'appartenance (`om.owned`), révision optimiste
  (`expectedRevision: true | fn | number`), calcul du patch (ou retour `false` → `tx.unchanged = true`), validation
  micro-DSL `M_EXT_C_schema`, exécution des gardes `M_EXT_G_*`, écriture `create`/`update` (+ transitions `M_transitions`),
  exécution des hooks `M_EXT_H_*` (avec accès au tampon `tx.effects`), puis projection `apres`.
- **Portée P1 garantie** : chaque garde `M_EXT_G_*` et hook `M_EXT_H_*` reçoit la portée P1 restreinte (`inScope`) de son
  module déclarant ; un module N2 peut ainsi réagir proprement à une mutation N1 sans aucune dépendance inverse.
- **Actifs dans RJS Forecast** :
  - `M_EXT_G_FundedTaskMove` (`budget` sur `task:update`) ;
  - `M_EXT_G_ValidExpenseCategory` (`budget` sur `chargeCategory:*`) ;
  - `M_EXT_G_FrozenStartPoint` (`patrimoine` sur `patrimoine:update`) ;
  - `M_EXT_H_SyncBudgetNameToProject` (`budget` sur `coreProject:update`) ;
  - `M_EXT_H_ReturnOnTaskDone` (`budget` sur `task:update`) ;
  - 15 commandes mono-entité sur `users`, `core`, `budget`, `patrimoine` et `financement` (les orchestrations multi-entités
    restent explicitement dans `om.command`).

### 4.2. Dégraissage des tables moteur `M_*` (Lot 2 · D3/D4)

- **`M_closures`** (35 → **26 colonnes**, -9 colonnes) : suppression directe des 4 blobs JSONB redondants (`calculation`,
  `figures`, `bilan`, `journey`) et des 5 agrégats patrimoniaux figés, désormais portés exclusivement par `M_snapshots.payload`
  (`scope = 'closure'`).
- **`M_cycle_links`** : suppression de `bpmCompositionId`, `patrimoineId` et `cycleId` mort ; clé canonique `budgetId` (D3),
  zéro référence BPM dans `m_moteur/base-de-donnees/m_cycle_closures.sql`.
- **`M_envelope_abandonments`** : renommage de `FN_abandons` (table détail) + migration automatique dans `M_TABLE_RENAMES`.
- **Migration sans perte V2 → V3** : backfills déclaratifs dans [normalisation-jsonb.mjs](../../base-de-donnees/installation/migrations/normalisation-jsonb.mjs),
  certifiés par la répétition générale live dans [normalisation-jsonb.test.mjs](../../api/test/normalisation-jsonb.test.mjs).

---

## 5. Instantanés figés (« Live-or-Frozen », `M_snapshots`)

- **Écriture ACID** : `M_EXT_L_freeze(tx, { id, scope, entityId, payload, items, frozenAt })`
  ([m_snapshots.mjs](../../m_moteur/api/m_cycles/m_snapshots.mjs)) enregistre l'instantané dans `draft.m_snapshots`. Au
  `COMMIT`, `SgbdEngine.commit()` appelle `CALL "M_PROC_freeze_snapshot"(...)` dans la **même transaction** que les
  tables métier.
- **Lecture mémoire** : `m_readSnapshot(state, scope, entityId)` et `m_snapshotRows(state, scope, entityId, kind)`.
- **Lecture SQL** : `M_FUNC_is_frozen(...)`, `M_FUNC_snapshot_rows(...)` et `M_EXT_2_caps(profil, conteneur, snapshot_id)`.
- **Bascule automatique** : dès qu'une entité possède un instantané (`p_snapshot_id IS NOT NULL`), le moteur lit
  `M_snapshot_items` au lieu des tables vivantes ; les révisions ultérieures des données vivantes n'altèrent jamais le passé.

---

## 6. Profilage, observabilité et diagnostic

### 6.1. Requêtes SQL de télémétrie en exploitation

**Top procédures lentes dans `M_runs` (sur les 24 dernières heures) :**
```sql
SELECT procedure, mode, issue, count(*) AS appels,
       round(avg("dureeMs"), 2) AS moy_ms,
       round(percentile_cont(0.95) WITHIN GROUP (ORDER BY "dureeMs")::numeric, 2) AS p95_ms,
       round(sum("dureeMs"), 1) AS total_ms
FROM "M_runs"
WHERE "lanceLe" > now() - interval '24 hours'
GROUP BY 1, 2, 3
ORDER BY total_ms DESC
LIMIT 20;
```

**Santé du cache et tuples morts MVCC (`SgbdEngine.cacheStats()`) :**
```sql
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum,
       pg_size_pretty(pg_total_relation_size(relid)) AS taille
FROM pg_stat_user_tables
WHERE schemaname = current_schema()
  AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('M_fingerprints', 'M_runs', 'M_versions'))
ORDER BY n_dead_tup DESC;
```

**Vérifier qu'un traitement utilise bien son plan générique en cache :**
```sql
SET jit = off;
PREPARE test_proc(text, date) AS SELECT * FROM "FUNC_CL_bilans"($1, $2);
-- 1er appel : compilation + mise en cache
EXPLAIN (ANALYZE, BUFFERS) EXECUTE test_proc('<user_id>', CURRENT_DATE);
-- 2e appel : vérifier Planning Time < 0.1 ms
EXPLAIN (ANALYZE, BUFFERS) EXECUTE test_proc('<user_id>', CURRENT_DATE);
DEALLOCATE test_proc;
```

### 6.2. Métriques Prometheus & santé HTTP

- **`GET /api/health`** (serveur moteur `M_` dans `m_moteur/api/m_services/m_http.mjs`) : latence PostgreSQL et état du pool de l'instance (`:3410` Jambe 1 ou `:3420` Jambe 2).
- **`GET /healthz`** (façade Multi-CHUB : `scripts/dispatcheur-bi-chub.mjs` `:3400` et `scripts/site-server.mjs` `:4300`) : sonde consolidée du CHUB principal (`jambe1` et ses `replicas[]`), des CHUB supplémentaires (`chubs.<id>` avec `replicas[]` et `financement` optionnel), de la Jambe 2 (`:3420`) et des moteurs autonomes (`:3430` 2IAM, `:3440` Financement). Voir [`MULTI-CHUB.md`](./MULTI-CHUB.md).
- **`GET /metrics`** (si activé sur `m_http.mjs`) : histogrammes HTTP, `poolStats()` (`total`, `idle`, `waiting`, `errors`, `listenConnected`,
  `enArrierePlan`) et compteurs `DataManager.stats` (`commits`, `retries`, `relecturesSelectives`, `lotsEpargnes`).

### 6.3. Benchmarks de référence V3 (jalon V3 initial sur Mac local, PostgreSQL 17)

| Banc d'essai | Avant V2 | V2 (`M_versions` + `@formule`) | V3 (`plancache` + 2-RTT + coalescing) |
| --- | --- | --- | --- |
| `projects-cycles.test.mjs` (10 projets × 6 mois clos + en cours) | ~125 s | 62,16 s | **22,77 s** (**×2,73 vs V2 / ×5,5 vs V1**) |
| `sgbd.test.mjs · lectures nommées` (`39` lots au jalon V3 ; `76` lectures nommées live dans `M_readings`) | ~30 s | 21,89 s | **6,84 s** (**×3,20 vs V2**) |
| `moteur-autonome.test.mjs` (moteur nu + HTTP + `@formule` + `M_snapshots`) | — | 239 ms | **169 ms** (**-29 %**) |
| `moteur-extraction.test.mjs` (copie `/tmp` 3 dossiers moteur + processus Node isolé) | — | — | **~250 ms** (0 fichier RJS Forecast) |
| Allers-retours PG pour ouvrir & lire les procédures à résultat gardé | 83 RTT | 83 RTT | **2 RTT** (**-97,6 %**) |

---

## 7. Runbook de maintenance et procédures opérationnelles

### 7.1. Ajouter une nouvelle procédure de calcul SQL
1. Écrire `FUNC_<SEC>_<nom>(profil text, jour date)` (tout autre paramètre a une valeur par défaut) dans `base-de-donnees/objets/` (via `M_PROC_declare_treatment` si
   elle consomme des `@formule(...)`, ou en fonction `LANGUAGE sql STABLE` sinon).
2. Ajouter `CALL "M_PROC_declare_procedure"('<SEC>', '<nom>', <ordre>, '<fichier>', p_lecture => '<nomLecture>');`
   (avec `p_enregistrer => false` pour une lecture simple, relue à chaque appel et sans table `<SEC>_res_*`).
3. Déclarer la lecture nommée dans `api/src/modules/<module>/lectures.mjs` (avec ses pages consommatrices). Si elle lit des lignes
   réservées par leur nature (`reserve: 'shared'`), le dire : `reserve: 'seules'` ou `'aussi'`. Sinon une écriture de ces
   lignes ne la relit pas.
4. Vérifier :
   ```bash
   npm run controle:procedures -- --verifier
   npm run controle:moteur -- --verifier
   npm run base:champs
   ```

### 7.2. Ajouter un piston SQL `M_EXT_0_*` dans un module
1. Déclarer l'entrée dans `M_EXT_sql: [{ bus: 'M_EXT_0_...', tablesRequises: [...], sql: '...' }]` du module.
2. Respecter strictement la signature typée de `M_EXT_C_stage0Contracts` ([m_extensions_sql.mjs](../../m_moteur/base-de-donnees/m_extensions_sql.mjs)).
   Une colonne qui y porte une valeur par défaut (`partage`, `false`) est facultative : la branche qui ne la fournit pas la reçoit.
3. Ne jamais appeler d'objet SQL défini dans `organesSql` (`m_time.sql`, `m_envelopes.sql`…) depuis une branche d'étage 0
   (les vues `M_EXT_0_*` sont compilées juste après `m_core.sql` et avant `organesSql`).

### 7.3. Mettre à jour une base vivante (zéro perte)
1. Toujours prendre une sauvegarde vérifiée avant bascule : `npm run base:sauvegarder`.
2. Exécuter `npm run base:mettre-a-jour` (ou `npm run livrer:deployer` sur le poste cible) :
   - Installe un schéma neuf temporaire ;
   - Exécute `rechargerDepuis` (`m_reload.mjs`) avec table à table : comptage + empreinte MD5 + réécriture
     `M_object_meta.table_name` via `M_TABLE_RENAMES` + migrations déclaratives (`base-de-donnees/installation/migrations/`) ;
   - Valide toutes les contraintes CHECK/FK (`M_VIEW_guarantees`) et l'absence d'orphelins (`M_VIEW_orphans`) ;
   - Bascule atomiquement puis exécute `base:preparer` (préchauffage 1-RTT de toutes les procédures actives).
3. En cas de doute : `npm run base:verifier` contrôle l'empreinte `@installation`, le nombre de colonnes, d'objets SQL, de
   contraintes non validées (doit être `0`) et de liens cassés (doit être `0`).

### 7.4. Maintenance périodique du cache
- **Préchauffage matinal** : `npm run base:preparer` chauffe les procédures à résultat gardé, par profil, en 1 seul aller-retour
  `M_PROC_open_batches(..., 'enregistrer', true)`.
- **Nettoyage du journal et orphelins** : `npm run base:nettoyer` (`node base-de-donnees/scripts/base.mjs nettoyer`, qui délègue à `M_PROC_clean_cache(retentionJours)`).
- **Autovacuum** : `M_versions` est réglée à `fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50` (PR `#358`), et `M_fingerprints` ainsi que les tables `<SEC>_res_*` à `autovacuum_vacuum_scale_factor = 0.05, autovacuum_vacuum_threshold = 20` dès l'installation.

### 7.5. Extraire et embarquer le moteur dans une autre application

Pour intégrer le moteur Ferrari V3 (`M_ENGINE_VERSION = '3.0.0'`, **`79` fichiers API** dans `m_moteur/api/`, **`20` fichiers BDD** dans `m_moteur/base-de-donnees/`) dans un projet tiers :
1. Copier uniquement les 3 dossiers `m_moteur/base-de-donnees/` (`20` fichiers), `m_moteur/shared/` et `m_moteur/api/` (`79` fichiers) — dépendance npm unique : `pg`.
2. Installer le schéma PostgreSQL vierge via `m_installStandalone` ([m_standalone.mjs](../../m_moteur/base-de-donnees/m_standalone.mjs)) :
   les organes SQL (`m_primitives`, `m_time`, `m_envelopes`, `m_cycles`, `m_cycle_closures`, `m_caps`) s'activent automatiquement
   selon les tables `M_*` déclarées dans vos modules `M_EXT_C_schema`.
3. Importer le moteur depuis son point d'entrée officiel [m_engine_manifest.mjs](../../m_moteur/api/m_engine_manifest.mjs)
   (`m_createEngine`, `createHttpHandler`, `M_EXT_L_*`, `M_EXT_T_*`).
4. Exemple complet vérifié en continu : [moteur-extraction.test.mjs](../../api/test/moteur-extraction.test.mjs).
