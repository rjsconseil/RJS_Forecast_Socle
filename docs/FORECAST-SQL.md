# Forecast — contrôler les données à la source

Le champ PostgreSQL donne son nom à la propriété de lecture. Ainsi, la valeur de
`"amountCents"` se lit dans `row.amountCents`. Les guillemets SQL préservent la casse.
Une transformation reçoit son propre champ. Le contrat HTTP peut ensuite composer
ses objets et conserver ses noms historiques. Par exemple, le registre présente
`row.displayLabel` dans son attribut public `label`.

## Retrouver une valeur dans DBeaver

Actualiser le schéma public, développer Vues et ouvrir [les contrôles](FORECAST-CONTROLES.sql).
Saisir l'identifiant du profil dans le paramètre `:profil`. Les vues sont multi-profils.
Une jointure métier inclut toujours user_id en plus de la clé de l'objet.
Le rôle SQL de consultation doit être autorisé à lire les profils consultés.
Le [dictionnaire](FORECAST-CHAMPS.csv) recense le schéma vérifié le 17 décembre 2026,
sans valeurs utilisateur. La clé de stockage historique peut différer du nom physique
quand le champ technique id est déjà occupé et que le métier utilise data_id.

| Question | Point de contrôle | Unité de lecture |
|---|---|---|
| Quel montant apparaît sur la ligne ? | forecast_mouvements | Un mouvement. displayAmountCents prend le réalisé si disponible sur une ligne réalisée, sinon le prévu. differenceCents vaut réalisé moins prévu sur une ligne réalisée. |
| D'où vient le libellé ? | forecast_mouvements | label reste brut, displayLabel retire les espaces de bord, projectTaskLabel assemble les titres disponibles. |
| Quel budget récurrent ? | forecast_recurrences | Une récurrence. La moyenne mensuelle est arrondie par ligne avant cumul. Le lot monthly applique la date de référence. |
| Quel flux dans le cycle ? | forecast_flux_cycle, forecast_imputations | Les encaissements et dépenses suivent realizedDate. Pour l'imputation, effectiveAccountingDate privilégie accountingDate. |
| Quel financement des projets ? | forecast_projets, forecast_taches, forecast_depassements | Les tâches sont agrégées par projet et les dépassements par budget avant rapprochement. |
| Quelle trace dans le patrimoine ? | forecast_clotures, forecast_capitalisations, forecast_bilans | Le résultat moins la capitalisation donne transfer_gap_cents. Le cumul suit les capitalisations. Le bilan statistique porte sur le lien de cycle. |
| Un lien pointe-t-il dans le vide ? | forecast_orphelins | Un lien cassé : collection, champ, identifiant de l'objet et identifiant visé introuvable chez le même utilisateur. Aucune ligne = modèle sain. |

## Standard d'accès dans les modules

Un module lit une collection par Object Management (`om.get`, `om.owned`, `om.list`, `om.by`), par les index
mémorisés du socle (`objectsWith`, `indexBy`, `tous` de `socle/indexes.mjs`, recalculés seulement quand la partition change)
ou par une lecture nommée (`socle.lecture`). `npm run controle:acces` compte les accès directs restants
(`Object.values(state.<collection>)`, `tx.draft.<collection>[id]`) ; la CI refuse tout dépassement du plafond
(`scripts/controle-acces-plafond.json`), qu'on abaisse avec `-- --abaisser` à chaque migration.
Un parcours complet passe par `tous(state.<collection>)` : liste partagée et figée, à copier avant de la trier
(`[...tous(c)].sort(...)`). Plafond actuel : 0 parcours direct.

## Types des champs

Chaque colonne a son vrai type PostgreSQL, choisi une seule fois par `typeMetier` dans
[pg-schema.mjs](../api/src/socle/data/engines/pg-schema.mjs) :

- `date` pour un jour : `date`, `…Date`, `periodStart`, `periodEnd`, `…On`, et les « …At » du budget qui portent
  un jour (`JOURS_EN_AT` : demandes et dépassements `requestedAt`, `decidedAt`, `billedAt`, `cancelledAt`,
  récurrences `cancelledAt`, budgets `abandonedAt`) ;
- `timestamptz` pour un horodatage (les autres `…At`, `at`) ;
- `bigint` pour un montant en centimes (`…Cents`) et une révision ;
- le type des valeurs pour le reste (`text`, `numeric`, `boolean`, `jsonb`).

Les fonctions de date de PostgreSQL s'appliquent donc directement (`+ interval '1 month'`, `date_trunc`,
`generate_series`, `BETWEEN`, `current_date - "dueDate"`). Une date qui n'existe pas (`2026-02-30`) ou des
centimes non entiers sont refusés par la base (`VALIDATION`). Le moteur relit un jour sous la forme
`AAAA-MM-JJ` et un horodatage au format ISO de JavaScript (UTC), comme le code les écrit.
Au démarrage, une colonne encore en `text` / `numeric` est convertie après contrôle de chaque valeur
(aucune perte possible, sinon la conversion s'arrête et nomme les colonnes à corriger) ; les vues sont
réinstallées. Toutes les colonnes qui ont du sens pour un objet sont déclarées, même inutilisées.

## Règles en base

Chaque règle de gestion répétée par les vues est une fonction SQL unique, définie dans
[00-regles.sql](../api/src/socle/data/engines/sql/00-regles.sql) : date d'imputation,
montant affiché, écart, effet sur la trésorerie, coût pour un projet, moyenne mensuelle,
source de financement et référence du poste. Ces fonctions `IMMUTABLE` d'une seule
expression sont recopiées par PostgreSQL dans la requête : elles ne coûtent rien à
l'exécution. On les appelle aussi dans DBeaver, par exemple
`SELECT forecast_moyenne_mensuelle(5200, 'weekly')`. Le calcul de secours (SQLite) applique
les mêmes règles en JS ; le test de concordance vérifie qu'ils rendent les mêmes lignes.

Les liens entre objets sont indexés sur `(user_id, champ)`, dans l'ordre des jointures des
vues (déclarés dans `CORE_INDEXES` de `pg-schema.mjs`, créés à l'ouverture du moteur).

## Garanties en base

Le moteur pose des contrôles `CHECK` sur les collections du grand noyau (`declaredChecksOf` dans
`pg-schema.mjs`), nommés `g_<table>_<champ>_<sorte>` :

- `entier` : tout montant en centimes (`…Cents`) est un nombre entier ;
- `date` : `date`, `…Date`, `periodStart` et `periodEnd` sont au format `AAAA-MM-JJ` ;
- `liste` : sens, statuts, cadence, source de financement et rôle du budget ne prennent que les valeurs du code
  (le test `garanties` vérifie qu'elles sont identiques) ;
- `positif` : montants des mouvements, récurrences, demandes, dépassements, budgets attribués et heures des tâches.

Chaque garantie est posée `NOT VALID`, puis validée si les lignes existantes la respectent. Sinon elle reste
`NOT VALID` : les nouvelles écritures sont contrôlées, l'ouverture n'est pas bloquée, et la vue
`forecast_garanties` la montre avec `validee = false` jusqu'à correction (elle est retentée à chaque démarrage).
Une écriture refusée remonte comme une erreur de validation.

## Étendre les lectures

Les [relations](../api/src/socle/data/engines/sql/01-relations.sql) et les
[calculs](../api/src/socle/data/engines/sql/02-calculs.sql) forment le socle.
Les [vues des dossiers](../api/src/socle/data/engines/sql/04-application-projets.sql)
s'installent si les tables correspondantes sont présentes. Une vue peut servir au
diagnostic sans être chargée par le site.

Le site lit les données préparées par la base d'une seule façon : les **lectures nommées**
([lectures.mjs](../api/src/socle/data/lectures.mjs)). Une lecture se déclare une fois, dans le
fichier `lectures.mjs` du module qui en possède les règles (`modules/<module>/lectures.mjs`) :
son nom, sa clé, les pages de l'API qui en ont besoin et son calcul de secours en JavaScript.
Son lot SQL porte le même nom dans les [requêtes des écrans](../api/src/socle/data/engines/sql/03-lectures.sql)
et ne sélectionne que les champs nécessaires.

```js
socle.lecture(state, 'operations').get(operationId);   // une ligne
socle.lecture(state, 'postings').par('budgetId', id);  // les lignes dont un champ vaut une valeur
socle.lecture(state, 'monthly').toutes();              // toutes les lignes (Map clé → ligne)
```

La lecture rend le lot préparé par PostgreSQL pour la révision lue ; sinon (SQLite, brouillon
d'une commande, autre révision) son calcul de secours. Les deux rendent les mêmes lignes : le test
`sgbd · lectures nommées` les compare une à une sur la recette BPM complète. Un module ne lit
que ses lectures et celles des modules dont il dépend. Il ne lit jamais `screenData`.

Ajouter une lecture : écrire son lot SQL, la déclarer dans le module (avec ses pages et son calcul
de secours), puis lancer le test de concordance sur une base PostgreSQL de test.

Le pilote conserve les noms et les valeurs nulles. Les champs numériques sélectionnés
dans ces lots sont des entiers en centimes, centièmes d'heure ou unités. Une fraction
ou un entier hors de la plage exacte JavaScript provoque une erreur explicite.
Les champs décimaux bruts restent consultables en SQL. Toute nouvelle lecture de
décimaux non entiers doit définir sa précision et son mode de transport.

Les lots sont lus en transaction à instantané stable, pour une révision du profil.
L'API conserve l'état du socle et réutilise les lots par état et journée. Les calculs
de secours restent nécessaires pour SQLite, les brouillons, les lignes virtuelles
et les révisions incompatibles. Les règles configurables restent dans le moteur.

## Migration locale

Au démarrage, pg-scalars.mjs contrôle le type des valeurs avant conversion des
scalaires historiques puis met à jour le catalogue dans la même transaction.
Les documents composites et configurations sont conservés ; l'archive data_obsolete est
supprimée une fois vérifiée contre les colonnes métier (gardée et signalée sinon).
Les 22 vues exposent uniquement des colonnes simples. pg-screens.mjs installe les
vues dans une transaction distincte et vérifie leur version au démarrage.

Avant restauration, arrêter les écritures et sauvegarder les changements intervenus
depuis la migration. Restaurer le dump antérieur dans une base vide séparée,
contrôler les lignes et les révisions, puis raccorder la version précédente du site
à cette base après rapprochement des écritures récentes.
