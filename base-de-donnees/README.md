# Base de données : code d'installation

Ce dossier contient **tout ce qui met en place la base PostgreSQL du site**, et rien d'autre. C'est le code
d'installation de la plateforme, à part du code du site (`api/`, `web/`), qui ne fait qu'utiliser la base installée.

La base elle-même (les tables, les données, les objets en service) n'est que **l'implémentation** de ce dossier : on
peut toujours la reconstruire avec ces scripts, puis y recharger les données.

| Dossier | Contenu |
|---|---|
| `objets/` | Les objets stockés en base : fonctions `FUNC_`, procédures `PROC_` et déclencheurs `TRIG_`. Chaque lecture du site est servie par une procédure ; les plus simples sont dans `02-lectures.sql`. |
| `schema/` | La déclaration du schéma : entités, détails, et pour chaque collection du site ses colonnes typées, ses index, ses garanties (CHECK). |
| `moteur/` | Le moteur `M_` : ses objets SQL, l'installateur (une transaction, tout ou rien), le rechargement (`m_reload.mjs`), la version de l'installation, les bases d'essai (`m_test_database.mjs`). |
| `installation/` | Le registre des changements de noms entre deux versions (`migrations/`), lu par le rechargement. |
| `scripts/` | Les commandes `npm run base:…`. |
| `sauvegardes/` | Les sauvegardes des données (`.dump` + empreinte `.sha256`). **Hors Git**. Copie sur un disque externe chiffré possible, si `SOCLE_SAUVEGARDE_EXTERNE` est réglée. |

## Règles

1. **Le site ne fait aucune DDL.** Il ne crée ni table, ni colonne, ni vue, ni fonction. À l'ouverture, il vérifie que
   la base a été installée par les scripts de ce dossier (version de l'installation) et refuse sinon, avec la commande
   à lancer. Une collection ou un champ qui n'a pas sa table ou sa colonne est refusé. Garde-fou CI :
   `npm run controle:procedures -- --verifier` (aucune DDL dans `api/src`, noms des objets).
2. **Quand la base change** (nouvel objet, nouvelle colonne, objet modifié) : on modifie ce dossier, puis on
   **réinstalle et on recharge** (pas de script de montée de version). Toute l'installation est retestée à chaque
   fois : chaque test, jeu d'essai et e2e installe sa propre base d'essai avec ces mêmes scripts.
3. **Noms** : chaque objet porte sa sorte puis sa section (`PROC_CL_periodes`, `FUNC_MB_moyenne_mensuelle`,
   `FUNC_PT_objectifs`, `TRIG_PRE_…`, `TRIG_AFT_…`, `TRIG_UPD_…`). Voir [docs/PROCEDURES.md](../docs/PROCEDURES.md).

## Commandes

L'adresse de la base vient de `--url`, sinon de `SOCLE_PG_URL`, sinon de `api/data/site.env`.

```sh
npm run base:installer        # installe une base vide
npm run base:installer:chub   # installe les schémas chub_<id> et Financement_chub_<id> des CHUB déclarés (idempotent)
npm run base:verifier         # base installée par les scripts à jour ? tables, colonnes, garanties, objets, liens, cache
npm run base:sauvegarder      # .dump + empreinte dans base-de-donnees/sauvegardes/, puis copie hors du poste
npm run base:copier           # copie hors du poste les sauvegardes qui n'y sont pas encore
npm run base:eprouver         # restaure la copie dans une base jetable et compare chaque table à l'original
npm run base:mettre-a-jour    # le site arrêté : sauvegarde, base neuve installée, données rechargées (site + CHUB de la base), vérifiées, échange
npm run base:mettre-a-jour -- --jambe2  # sur place, le site arrêté : seule la jambe 2 est réinstallée, le reste de la base ne bouge pas
npm run base:renommer-moteur  # une seule fois, le site arrêté : anciens noms français du moteur → anglais, sur place, sans recopier les données
npm run base:preparer         # prépare à chaud les 4 lots (CL, FN, MB, MP) pour le jour courant ou --jour AAAA-MM-JJ
npm run base:nettoyer         # purge M_runs (> --retention-jours 30) et lignes de cache orphelines
npm run base:champs           # régénère docs/FORECAST-CHAMPS.csv depuis une base vierge (--verifier contrôle en CI)
```

### Copie hors du poste et restauration

Pour restaurer une sauvegarde ou annuler une mise à jour, suivre le [guide de sauvegarde et de retour arrière](../docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md).

`SOCLE_SAUVEGARDE_EXTERNE` (dans `api/data/site.env`) désigne un dossier **existant** d'un disque externe **chiffré**,
par exemple `/Volumes/Sauvegardes/Forecast`. Chaque sauvegarde y est copiée, puis relue pour contrôler son empreinte.
Disque débranché : la sauvegarde se fait quand même sur le poste, avec un avertissement, et la copie suivante rattrape
le retard. La copie est refusée sur le disque du poste, sur une image disque ou sur un
disque non chiffré. `base:copier -- --dossier <chemin>` copie aussi les sauvegardes d'un autre dossier.

`base:eprouver` prouve que la copie est utilisable, sans toucher à la base du site : il la restaure avec
`deploy/restore-pg.sh` dans une base jetable et compare toutes les tables. Les anciennes sauvegardes `.sql` se relisent
avec `psql` sur une base vide.

`base:renommer-moteur` (grosse base aux anciens noms français du moteur) : sauvegarde, base modèle vide `<base>_modele` installée à
côté, renommage dans une seule transaction, comparaison de la structure avec le modèle, puis suppression du modèle. Au moindre écart,
rien n'est changé. Les formules réglées et toutes les données restent en place. Un moteur de Financement installé dans une autre version
est remis à niveau dans la même transaction, données gardées.
`-- --sans-sauvegarde` ne garde que l'ancienne structure (quelques Mo, aucune donnée), pour une base trop grosse pour le disque.

`base:mettre-a-jour` :

1. refuse si une autre connexion est ouverte sur la base (le site doit être arrêté) ;
2. sauvegarde la base (`sauvegardes/<base>-avant-mise-a-jour-<date>.dump`) ;
3. crée `<base>_neuve`, l'installe avec les scripts à jour et y recharge, **dans la même transaction**, les données
   de l'ancienne (schéma principal **et tous les schémas `chub_<id>` + `Financement_chub_<id>`** partageant cette base ;
   pour un CHUB sur base dédiée, lancer `npm run base:mettre-a-jour -- --url <adresse>`) : chaque table de collection,
   les partitions, le journal des commandes et les valeurs du site.
   Une colonne qui disparaît et qui porte une valeur **arrête tout** ; chaque table est comparée ligne à ligne après
   la copie (nombre de lignes et empreinte de toutes les valeurs). Les résultats des procédures sont recalculés ;
4. vérifie la base neuve, puis échange les noms : la neuve prend le nom de l'ancienne, l'ancienne est **gardée** sous
   `<base>_avant_<date>`. Rien n'est supprimé. `--sans-bascule` s'arrête avant l'échange.

`base:mettre-a-jour -- --jambe2` (grosse base où seule la jambe 2 a changé) travaille sur place :

1. installe à côté une base modèle `<base>_modele`, vide, avec les seules données de la jambe 2, comparées ligne à ligne ;
2. compare à ce modèle la structure et les catalogues de tout le reste (`public`, `Financement`, `2IAM`, CHUB). Au premier écart,
   arrêt : rien n'a été changé, il faut passer par la mise à jour complète. Deux écarts sont dits (`left`) sans rien bloquer ni
   écrire : un objet présent mais absent de l'inventaire `M_sql_objects`, et une fonction nommée par
   `--laisser <schéma.nom>[,<schéma.nom>]`, gardée telle quelle ;
3. met de côté `Program`, `Operations`, `Ticketing`, `Knowledge`, `Financement_Program` et `Genealogie`, les réinstalle, recharge leurs données, pose la version et vérifie.
   Un échec ici remet les anciens schémas à leur place.

Les schémas remplacés sont gardés sous `<schéma>_avant_<date>` jusqu'à la mise à jour suivante, qui les retire. Avec
`--sans-bascule`, seules les étapes 1 et 2 sont faites : le compte rendu dit ce qui bloquerait.

Une table de l'ancienne base qu'aucune collection ne déclare n'est pas reprise : elle est signalée et reste dans
l'ancienne base et dans la sauvegarde.
