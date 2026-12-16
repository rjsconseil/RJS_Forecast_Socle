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
Le [dictionnaire](FORECAST-CHAMPS.csv) recense le schéma vérifié le 16 décembre 2026,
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

## Étendre les lectures

Les [relations](../api/src/socle/data/engines/sql/01-relations.sql) et les
[calculs](../api/src/socle/data/engines/sql/02-calculs.sql) forment le socle.
Les [vues des dossiers](../api/src/socle/data/engines/sql/04-application-projets.sql)
s'installent si les tables correspondantes sont présentes. Les
[requêtes des écrans](../api/src/socle/data/engines/sql/03-lectures.sql)
sélectionnent seulement les champs nécessaires. Chaque en-tête SQL désigne un lot.
Ajouter ce lot aux routes concernées dans screen-data.mjs et tester aussi la lecture
sans PostgreSQL. Une vue peut servir au diagnostic sans être chargée par le site.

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
Les documents composites, configurations et archives data_obsolete sont conservés.
Les 22 vues exposent uniquement des colonnes simples. pg-screens.mjs installe les
vues dans une transaction distincte et vérifie leur version au démarrage.

Avant restauration, arrêter les écritures et sauvegarder les changements intervenus
depuis la migration. Restaurer le dump antérieur dans une base vide séparée,
contrôler les lignes et les révisions, puis raccorder la version précédente du site
à cette base après rapprochement des écritures récentes.
