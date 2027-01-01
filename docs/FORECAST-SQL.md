# Forecast — contrôler les données à la source

Le champ PostgreSQL donne son nom à la propriété de lecture. Ainsi, la valeur de
`"amountCents"` se lit dans `row.amountCents`. Les guillemets SQL préservent la casse.
Une transformation reçoit son propre champ. Le contrat HTTP peut ensuite composer
ses objets et conserver ses noms historiques. Par exemple, le registre présente
`row.displayLabel` dans son attribut public `label`.

## Retrouver une valeur dans DBeaver

Ouvrir [les contrôles](FORECAST-CONTROLES.sql) et saisir l'identifiant du profil (`:profil`) et le jour de lecture (`:jour`).
Les fonctions des sections prennent ces deux paramètres : `SELECT … FROM "FUNC_MQ_mouvements"(:profil, :jour)`.
Une jointure métier inclut toujours user_id en plus de la clé de l'objet.
Le rôle SQL de consultation doit être autorisé à lire les profils consultés.
Le [dictionnaire](FORECAST-CHAMPS.csv) recense l'intégralité du schéma installé par
`base-de-donnees/` (collections, tables moteur `M_*`, tables de résultats `<SEC>_res_*` des
procédures et vues techniques/d'admission du moteur), sans valeurs utilisateur. Il est régénéré automatiquement depuis
une base vierge par `npm run base:champs` et vérifié à chaque exécution de la CI
(`npm run base:champs -- --verifier` et `api/test/champs-base.test.mjs`). La clé de stockage
historique peut différer du nom physique quand le champ technique `id` est déjà occupé et que
le métier utilise `data_id`.

| Question | Point de contrôle | Unité de lecture |
|---|---|---|
| Quel montant apparaît sur la ligne ? | "FUNC_MQ_mouvements" | Un mouvement. displayAmountCents prend le réalisé si disponible sur une ligne réalisée, sinon le prévu. differenceCents vaut réalisé moins prévu sur une ligne réalisée. |
| D'où vient le libellé ? | "FUNC_MQ_mouvements" | displayLabel retire les espaces de bord du libellé brut de MQ_operations ; costCenterLabel, categoryLabel, budgetName et taskTitle donnent les noms liés. |
| Quel budget récurrent ? | "FUNC_MB_recurrences" | Une récurrence active au jour lu. La moyenne mensuelle est arrondie par ligne avant cumul par budget. |
| Quel flux dans le cycle ? | "FUNC_CL_flux_cycle", "FUNC_MP_imputations" (profil seul) | Les encaissements et dépenses suivent realizedDate. Pour l'imputation, effectiveAccountingDate privilégie accountingDate. |
| Quel financement des projets ? | "FUNC_MP_projets", "FUNC_MP_taches", "FUNC_MP_depassements" | Les tâches sont agrégées par projet et les dépassements par budget avant rapprochement. |
| Quelle trace dans le patrimoine ? | "FUNC_CL_clotures", "FUNC_PT_capitalisations", "FUNC_CL_resultats" | Le résultat moins la capitalisation donne transferGapCents. Le cumul suit les capitalisations. Le bilan statistique porte sur le lien de cycle. |
| Un lien pointe-t-il dans le vide ? | "M_VIEW_orphans" | Un lien cassé : collection, champ, identifiant de l'objet et identifiant visé introuvable chez le même utilisateur. Aucune ligne = modèle sain. |

## Standard d'accès dans les modules

Un module lit une collection par Object Management (`om.get`, `om.owned`, `om.list`, `om.by`), par les index
mémorisés du socle (`objectsWith`, `indexBy`, `tous` de `m_moteur/api/m_storage/m_memory_index.mjs`, recalculés seulement quand la partition change)
ou par une lecture nommée (`socle.lecture`). `npm run controle:acces` compte les accès directs restants
(`Object.values(state.<collection>)`, `tx.draft.<collection>[id]`) ; la CI refuse tout dépassement du plafond
(`scripts/controle-acces-plafond.json`), qu'on abaisse avec `-- --abaisser` à chaque migration.
Un parcours complet passe par `tous(state.<collection>)` : liste partagée et figée, à copier avant de la trier
(`[...tous(c)].sort(...)`). Plafond actuel : 0 parcours direct.

## Types des champs

Chaque colonne a son vrai type PostgreSQL, choisi une seule fois par `typeMetier` dans
[declarations.mjs](../base-de-donnees/schema/declarations.mjs) :

- `date` pour un jour : `date`, `…Date`, `periodStart`, `periodEnd`, `…On`, et les « …At » qui portent un jour
  (`JOURS_EN_AT` : demandes et dépassements `FN_` `requestedAt`, `decidedAt`, `billedAt`, `cancelledAt`,
  récurrences `cancelledAt`, budgets et enveloppes `abandonedAt`) ;
- `timestamptz` pour un horodatage (les autres `…At`, `at`) ;
- `bigint` pour un montant en centimes (`…Cents`) et une révision ;
- `integer` pour un nombre entier de petite taille (`CHAMPS_ENTIERS` : jour d'ancrage `anchorDay`, jour du mois
  `dayOfMonth`, rang `rank`, ordre `order`, horizon `horizonYears`) ;
- `text[]` pour les listes de textes natives (`sourceOperationIds`, `tags`, `_forecast_json_nulls`) ;
- le type des valeurs pour le reste (`text`, `numeric`, `boolean`, `jsonb`).

Les fonctions de date de PostgreSQL s'appliquent donc directement (`+ interval '1 month'`, `date_trunc`,
`generate_series`, `BETWEEN`, `current_date - "dueDate"`). Une date qui n'existe pas (`2026-02-30`) ou des
centimes non entiers sont refusés par la base (`VALIDATION`). Le moteur relit un jour sous la forme
`AAAA-MM-JJ` et un horodatage au format ISO de JavaScript (UTC), comme le code les écrit.
Le site ne fait aucune DDL au démarrage : toute évolution de colonne passe par
[declarations.mjs](../base-de-donnees/schema/declarations.mjs) et une réinstallation suivie du rechargement
(`npm run base:mettre-a-jour`, voir [base-de-donnees/README.md](../base-de-donnees/README.md)), puis
`npm run base:champs` pour actualiser le dictionnaire. Toutes les colonnes qui ont du sens pour un objet sont
déclarées, même inutilisées.

## Filtres standard

Chaque condition métier qui choisit des lignes est écrite une seule fois, sous un nom, dans
[00-filtres.sql](../base-de-donnees/objets/00-filtres.sql) (13 filtres métier `FUNC_*`) ; la primitive moteur
`"M_FUNC_in_period"` est quant à elle définie dans [m_core.sql](../m_moteur/base-de-donnees/m_core.sql) (les objets
`M_*` sont interdits dans `objets/` par `controle:moteur`). Les fonctions et procédures de section ainsi que les lectures
nommées les appellent par leur nom : changer un filtre à cet endroit change toutes les requêtes.

| Filtre | Source | Vrai quand |
| --- | --- | --- |
| `"FUNC_MQ_mouvement_compte"(statut)` | `00-filtres.sql` | le mouvement n'est pas annulé |
| `"FUNC_MQ_mouvement_regle"(statut)` | `00-filtres.sql` | le mouvement est réglé |
| `"FUNC_MB_budget_de_projet"(role)` | `00-filtres.sql` | le budget est celui d'un projet de la vie |
| `"M_FUNC_in_period"(jour, debut, fin)` | `m_core.sql` *(moteur `M_`)* | le jour est dans la période, bornes incluses |
| `"FUNC_MB_recurrence_annulee"(annulee)` | `00-filtres.sql` | la récurrence est annulée |
| `"FUNC_MB_recurrence_active"(annulee, fin, jour)` | `00-filtres.sql` | la récurrence n'est ni annulée ni terminée au jour donné |
| `"FUNC_MB_echeance_depassee"(echeance, jour)` | `00-filtres.sql` | l'échéance est passée au jour donné |
| `"FUNC_MP_mouvement_valide"(…)` | `00-filtres.sql` | le mouvement est validé pour son projet de la vie (réglé, après l'attribution de l'enveloppe, ou gain indépendant) |
| `"FUNC_MP_tache_terminee"(statut)` | `00-filtres.sql` | la tâche est terminée |
| `"FUNC_PT_objectif_visible"(retire)` | `00-filtres.sql` | l'objectif n'est pas retiré |
| `"FUNC_FN_enveloppe_active"(statut)` | `00-filtres.sql` | l'enveloppe de financement (`FN_`) est active |
| `"FUNC_FN_enveloppe_en_regime"(montant, attribution)` | `00-filtres.sql` | l'enveloppe est attribuée (montant et date présents) |
| `"FUNC_FN_demande_ouverte"(statut)` | `00-filtres.sql` | la demande de ventilation est en attente (`pending` ou `awaiting-life`) |
| `"FUNC_FN_depassement_en_attente" / _accorde / _facture(statut)` | `00-filtres.sql` | le dépassement d'enveloppe est à cet état |

Un filtre répond toujours vrai ou faux (une valeur absente ne passe pas). PostgreSQL recopie ces
fonctions dans la requête : les index restent utilisés. Ils n'existent qu'ici : aucun filtre jumeau
en JavaScript.

Depuis la V1.1, il n'existe plus aucune vue métier dans `base-de-donnees/objets/` (plafond `0` vérifié par
`controle:procedures`) : seules subsistent les `7` vues d'admission `M_EXT_0_*` et les `3` vues techniques `M_VIEW_*`.
Chaque fonction ou procédure de section et chaque lecture commence par un bloc de commentaire qui dit, au niveau
fonctionnel, pourquoi ces données sont reliées. Jointure ouverte (`LEFT JOIN`) quand la ligne de départ doit rester
même sans correspondance ; jointure interne quand la ligne n'a de sens qu'avec les deux côtés. Une fonction lit
directement les tables quand elle n'a besoin d'aucun libellé (flux du jour, calendrier).

## Échéances en base

[06-echeances.sql](../base-de-donnees/objets/06-echeances.sql) calcule les dates à venir :

- `"FUNC_MB_occurrences"(premiere, cadence, fin, debut, jusqua)` : les occurrences d'une récurrence dans une
  fenêtre (hebdomadaire tous les 7 jours ; mensuelle et annuelle au même jour du mois, ramené au dernier jour
  quand il n'existe pas) ;
- `"FUNC_MB_echeances"(profil, debut, jusqua, aujourdhui)` : les échéances d'un profil par date prévue, mouvements
  et occurrences attendues pas encore réglées, avec la marque « dépassée ».

```sql
SELECT "plannedDate", label, "plannedCents", depassee
FROM "FUNC_MB_echeances"('usr_…', '2026-12-01', '2027-11-30', current_date) ORDER BY 1;
```

Le test de concordance compare ces dates à celles du calcul JS (`occurrenceDates`, `budgetLines`).

Les écrans lisent ces échéances par la lecture nommée `echeances` : les occurrences attendues de la fenêtre
`"FUNC_MB_fenetre_debut"(jour)` → `"FUNC_MB_fenetre_fin"(jour)` (trois ans avant et après le jour de lecture).
`budgetLines` (lignes de budget par date prévue, utilisées par les mouvements, le calendrier, la projection, la
clôture, les plafonds…) prend ses occurrences dans ce lot quand la base l'a préparé et que la période demandée y
tient ; sinon (brouillon d'une commande, période plus large) il les calcule lui-même, avec le même résultat.

## Cycles en base

[07-cycles.sql](../base-de-donnees/objets/07-cycles.sql) calcule les périodes des cycles, avec les mêmes
règles que [periods.mjs](../api/src/modules/cycle/periods.mjs) : une période commence le jour d'ancrage (1 à 28)
d'un mois et finit la veille du même jour le mois suivant.

- `"FUNC_CL_periode_rang"(jour, ancrage)` : rang de la période qui contient un jour (mois depuis l'an 0) ;
- `"FUNC_CL_periode_debut"(rang, ancrage)`, `"FUNC_CL_periode_fin"(rang, ancrage)`, `"FUNC_CL_periode_cle"(rang)`
  (AAAA-MM) ;
- `"FUNC_CL_id_cycle"(rang, premier_rang)` : identifiant MMMAA_NNNNN (NOV26_00001) ;
- `"FUNC_CL_periodes"(profil, jour)` : une ligne par période de chaque cycle actif, de la première à celle du jour,
  avec son identifiant (celui enregistré dans `M_cycles`, sinon celui qu'elle recevra) et si elle est ouverte.

```sql
SELECT "periodKey", "periodStart", "periodEnd", "idCycle", opened, "current"
FROM "FUNC_CL_periodes"('usr_…', current_date) ORDER BY rank;
```

Les écrans du cycle (tableau de bord, historique des périodes, horloge du cycle, clôture, bilans, règlements)
lisent l'identifiant et l'ouverture des périodes par la lecture nommée `periodes`.

## Domaine M_ : le moteur technique unifié (`42` tables `M_*` dans `public`)

Toutes les tables, fonctions, vues, procédures et pistons du moteur portent le préfixe absolu **`M_`** sur le schéma
courant (zéro schéma `outils`, zéro table `PARAM_*`) :
- **Catalogues, infrastructure et applications (`M1`–`M5`, `28` tables)** : `M_tables`, `M_entities`, `M_relations`,
  `M_columns`, `M_details`, `M_object_meta`, `M_store`, `M_partitions`, `M_journal`, `M_limits`, `M_sql_objects`,
  `M_readings`, `M_formulas`, `M_settings`, `M_states`, `M_transitions`, `M_diagnostics`, `M_lists`, `M_versions`,
  `M_treatments`, `M_procedures`, `M_fingerprints`, `M_runs`, `M_interfaces`, `M_app_signatures`,
  `M_app_module_params`, `M_app_groups`, `M_app_group_members` ;
- **Organes métier-agnostiques (`M6`–`M9`, `14` tables)** : `M_calendar_preferences` (M6), `M_cycle_links`, `M_cycles`,
  `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items` (M7), `M_envelopes`, `M_envelope_requests`,
  `M_envelope_overruns`, `M_envelope_returns`, `M_envelope_abandonments`, `M_envelope_sources` (M8), `M_budget_caps` (M9) ;
- **Transmission SQL (`M_EXT_*`)** : bus d'admission `M_EXT_0_*` (`7` vues), projections `M_EXT_1_*` et agrégations `M_EXT_2_*`.

Voir le guide complet dans [MOTEUR-M-EXT.md](socle/MOTEUR-M-EXT.md).

```sql
SELECT sorte, nom, fichier FROM "M_sql_objects" ORDER BY fichier, sorte, nom;
```

## Architecture multi-schémas PostgreSQL 17 (V2.0 — `5` schémas actifs)

La base live PostgreSQL 17 `rjs_forecast` héberge **`5` schémas actifs** cloisonnés :

| Schéma PG 17 | Rôle / Rattachement | Tables | Vues | Fonctions | Procédures | Sections / Préfixes |
| --- | --- | :-: | :-: | :-: | :-: | --- |
| **`public`** | Jambe 1 · Plateforme Forecast (`:3410`) | `128` | `10` | `268` | `122` | `M_*`, `SY_`, `MQ_`, `MB_`, `MP_`, `PT_`, `CL_`, `FN_`, `FB_`, `REG_`, `AA_MP_` |
| **`Program`** | Jambe 2 · Moteur 2 Programme & Pilotage (`:3420`) | `98` | `10` | `102` | `52` | `M_*`, `PRG_`, `EP_res_*`, `MP_`, `AA_MP_`, `REG_`, `SY_` |
| **`Operations`** | Jambe 2 · Suite Exploitation (`:3420`) | `35` | `0` | `0` | `0` | `EP_<TRIG>_*` (`EP_OUT_`, `EP_FID_`, `EP_IAM_`, `EP_MCO_`, `EP_SUP_`, …) |
| **`Ticketing`** | Jambe 2 · Ticketing, sœur de Programme (`:3420`) | `2` | `0` | `0` | `0` | `TCK_*` (ses calculs `FUNC_TCK_*`, `PROC_TCK_*` sont dans `Program`) |
| **`Knowledge`** | Jambe 2 · Connaissance, sœur de Programme (`:3420`) | `3` | `0` | `0` | `0` | `KB_*` (ses recherches `FUNC_KB_*` sont dans `Program`) |
| **`Financement`** | Moteur Autonome `F_` hors-jambe (`:3440`, Option 3A, détaché J2, `0` dép. externe) | `31` | `8` | `32` | `13` | `F_*`, `F_EXT_*`, `F_FUNC_*`, `F_PROC_*`, `F_res_*` |
| **`2IAM`** | Moteur Autonome `2M_` hors-jambe (`:3430`, SSOT unique, `0` dép. externe) | `31` | `14` | `27` | `12` | `2M_*`, `2M_EXT_*`, `2M_FUNC_*`, `2M_PROC_*`, `2M_res_*` |

## Procédures de calcul

Tout calcul en base est une procédure de section (`PROC_CL_periodes`, `PROC_CL_lot`…) au mécanisme commun : invalidation
O(1) via `M_versions`, empreinte, résultat enregistré dans `<SEC>_res_*` réutilisé tant que les entrées ne changent pas,
enregistrement en arrière-plan sinon. Boîte à outils commune : fonctions et procédures moteur `M_FUNC_*` / `M_PROC_*` sur
`current_schema()` (zéro schéma `outils`). Traces : `M_fingerprints`, `M_runs`.
Détail et marche à suivre : [PROCEDURES.md](PROCEDURES.md).

```sql
SELECT procedure, issue, "lanceLe", "dureeMs", lignes FROM "M_runs" ORDER BY id DESC LIMIT 20;
```

## Règles en base

Chaque règle de gestion répétée par les vues est une fonction SQL unique, définie dans
[00-regles.sql](../base-de-donnees/objets/00-regles.sql) : date d'imputation,
montant affiché, écart, effet sur la trésorerie, coût pour un projet, moyenne mensuelle,
source de financement et référence du poste. Ces fonctions `IMMUTABLE` d'une seule
expression sont recopiées par PostgreSQL dans la requête : elles ne coûtent rien à
l'exécution. On les appelle aussi dans DBeaver, par exemple
`SELECT "FUNC_MB_moyenne_mensuelle"(5200, 'weekly')`. Ces règles ne sont écrites qu'en SQL.

Les liens entre objets sont indexés sur `(user_id, champ)`, dans l'ordre des jointures des
vues (déclarés dans `CORE_INDEXES` de `base-de-donnees/schema/declarations.mjs`, créés par l’installateur).

## Garanties en base

L'installateur pose les contrôles `CHECK` (`declaredChecksOf`), les clés étrangères composites multi-tenant
`FOREIGN KEY (user_id, <col>) REFERENCES <parent>(user_id, id) DEFERRABLE INITIALLY DEFERRED`
(`declaredForeignKeysOf`) et les index uniques métier (`CORE_BUSINESS_INDEXES`) déclarés dans
[declarations.mjs](../base-de-donnees/schema/declarations.mjs) :

- `CHECK` (`g_<table>_<champ>_<sorte>`) : montants entiers (`…Cents`), listes fermées (sens, statuts, cadence, source
  de financement, rôle du budget, types d'objet `FN_`), bornes positives, plages (jour d'ancrage 1–31) et ordre de
  dates (`firstDate <= endDate`, `periodStart <= periodEnd`) ;
- `FOREIGN KEY` (`fk_<table>_<col>`) : intégrité référentielle cloisonnée par `user_id` sur tout le cœur
  (`SY_`, `MQ_`, `MB_`, `MP_`, `PT_`, `CL_`, `FN_`) ;
- `UNIQUE` métier (`CORE_BUSINESS_INDEXES`) : unicités fonctionnelles (ex. un seul budget de vie actif par profil,
  un seul cycle par `(cycleLinkId, periodKey)` différable, une seule demande ouverte par `(envelopeId, taskId)`).

Chaque garantie (`CHECK` et `FOREIGN KEY`) est posée `NOT VALID`, puis validée sur les lignes rechargées. Si une ligne
ancienne déroge, elle reste `NOT VALID` sans bloquer le rechargement et apparaît dans `"M_VIEW_guarantees"`
(`validee = false`) jusqu'à correction. Une nouvelle écriture refusée remonte comme une erreur de validation.

## Étendre les lectures

Les [relations communes](../base-de-donnees/objets/01-relations.sql) et les
[lectures simples](../base-de-donnees/objets/02-lectures.sql) forment le socle.
Les [lectures des dossiers](../base-de-donnees/objets/04-application-projets.sql)
s'installent si les tables correspondantes sont présentes. Une procédure peut servir au
diagnostic sans être chargée par le site : elle n'a alors pas de `p_lecture`.

Le site lit les données préparées par la base d'une seule façon : les **lectures nommées**
([m_readings.mjs](../m_moteur/api/m_readings/m_readings.mjs)). Une lecture se déclare une fois, dans le
fichier `lectures.mjs` du module qui en possède les règles (`modules/<module>/lectures.mjs`) :
son nom, sa clé et les pages de l'API qui en ont besoin. Elle n'a aucun calcul en JavaScript.
Elle est toujours servie par une procédure de section, qui porte son nom dans `p_lecture`
([PROCEDURES.md](PROCEDURES.md)) ; sa fonction liste ses champs (jamais de `SELECT *`) et reçoit le profil et le jour typés.

```js
socle.lecture(state, 'operations').get(operationId);   // une ligne
socle.lecture(state, 'postings').par('budgetId', id);  // les lignes dont un champ vaut une valeur
socle.lecture(state, 'monthly').toutes();              // toutes les lignes (Map clé → ligne)
```

La lecture rend toujours un lot calculé par PostgreSQL, jamais un calcul JavaScript :

- vue publiée : lot préparé à la lecture (GET), ou relu dans la transaction qui a écrit la vue (avant le COMMIT) ;
- commande : tant que son brouillon n'est pas modifié, les lots de la vue ; modifié, la base écrit le brouillon dans
  une transaction annulée (ROLLBACK), relit ses lots, et la commande est recalculée avec eux (mêmes identifiants) ;
- aperçu d'une saisie (`store.apercu`, `om.simulate`) : même écriture annulée, lots de l'état simulé ;
- vue complète (administration, exports) : lots de chaque user réunis.

Un lot absent est une erreur explicite (`LOTS_ABSENTS`). Un module ne lit que ses lectures et celles des modules
dont il dépend. Il ne lit jamais `screenData`.

Ajouter une lecture : écrire sa fonction et déclarer sa procédure, la déclarer dans le module (nom, clé, pages), puis joindre les relevés
de la copie (lignes, valeurs, EXPLAIN ANALYZE).

Le pilote conserve les noms et les valeurs nulles. Les champs numériques sélectionnés
dans ces lots sont des entiers en centimes, centièmes d'heure ou unités. Une fraction
ou un entier hors de la plage exacte JavaScript provoque une erreur explicite.
Les champs décimaux bruts restent consultables en SQL. Toute nouvelle lecture de
décimaux non entiers doit définir sa précision et son mode de transport.

Les lots sont lus en transaction à instantané stable, pour une révision du profil.
L'API conserve l'état du socle et réutilise les lots par état et journée. Les calculs
sur brouillon restent nécessaires pour les brouillons d'une commande, les lignes
virtuelles et les révisions incompatibles. Les règles configurables restent dans le moteur.

## Installation et mise à jour de la base

La base est installée de bout en bout par `base-de-donnees/` (voir
[base-de-donnees/README.md](../base-de-donnees/README.md)) ; le site ne fait aucune DDL au démarrage et vérifie
simplement la version d'installation (`@installation` dans `M_store`). Toutes les fonctions
(`FUNC_*`) et procédures (`PROC_*`) sont installées dans la même transaction.

Pour faire évoluer le schéma sur une base existante : arrêter le site, lancer `npm run base:mettre-a-jour`
(sauvegarde `pg_dump`, installation d'une base neuve, rechargement et comparaison ligne à ligne, vérification des
garanties, puis échange atomique en conservant l'ancienne base sous `<base>_avant_<date>`), puis `npm run base:preparer`.
Pour maintenir la documentation synchronisée avec chaque évolution de table, colonne ou vue, exécuter
`npm run base:champs` (contrôlé en CI par `npm run base:champs -- --verifier` et `api/test/champs-base.test.mjs`,
qui exécute aussi les requêtes de [FORECAST-CONTROLES.sql](FORECAST-CONTROLES.sql)).
