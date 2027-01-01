---
titre: Installer, mettre à jour, enlever
chapeau: Le Moteur du site se reconstruit à côté puis s'échange. Celui-ci vit dans la base d'un autre : il doit pouvoir arriver, se remettre à niveau et repartir sans toucher à ce qui n'est pas à lui.
image: un moteur sur silentblocs, que l'on dépose sans démonter la voiture
origine: le chapitre 22 de RJSF-MR-01 pour la transaction unique et l'empreinte de version ; la remise à niveau sur place est propre à ce moteur
pieces: `F_objects`, `F_VIEW_integrity`, `f_installer.mjs`, `f_script.mjs`, `f_version.mjs`
---
## Une fonction, une transaction

L'installation tient dans une fonction, `f_install`. On lui donne une connexion et un assemblage. Elle n'a besoin de rien d'autre que PostgreSQL.

{{figure: installation | Les seize étapes de l'installation. :: Une seule transaction. Une étape qui échoue annule tout, et l'erreur porte son nom.}}

Deux précautions accompagnent chaque installation. Un verrou empêche deux programmes d'installer en même temps dans le même schéma. Et si la base porte déjà la bonne version, la fonction ne touche à rien.

## Une version calculée

La version s'écrit par exemple `1.0.0+c9ac1b5df9d2`. La première partie est choisie par une personne ; son premier nombre change quand une prise ou un levier change de forme. La seconde est une **empreinte** du script d'installation. Elle change au moindre caractère modifié : une formule d'usine, un champ, un piston, ou une table que l'hôte a branchée.

Le serveur part du même assemblage et calcule la même empreinte. À la première connexion, il la compare à celle de la base. Si elles diffèrent, il refuse de travailler : « la base porte telle version, ce code attend telle autre ».

## Remettre à niveau sans reconstruire

Le Moteur du site refait une base neuve, y transporte les données et échange les deux ({{MR-01 § 22}}). C'est possible parce que la base est à lui. Le Moteur de Financement est un invité : il ne peut pas demander à son hôte de changer de base pour une formule.

Il fait donc autrement.

{{figure: mise-a-jour | Deux façons de changer de version. :: À gauche, le Moteur du site. À droite, celui-ci : les pièces calculées sont refaites, les tables de données restent en place.}}

À chaque installation, il inscrit ce qu'il crée dans un registre, `F_objects`. Pour changer de version, il relit ce registre, retire toutes ses vues, ses fonctions, ses procédures, ses déclencheurs et ses tables calculées, puis les repose. Les tables de **données** ne sont pas retirées. Une colonne nouvelle est ajoutée, ses valeurs d'usine sont remplies, et les garanties sont reposées.

Une colonne qui aurait changé de type arrête tout. Le moteur ne devine pas comment convertir des données.

## Ne jamais rien emporter d'autre

PostgreSQL offre un raccourci dangereux : supprimer un objet **et tout ce qui en dépend**. Le moteur ne l'emploie jamais. Si l'hôte a construit une vue sur une des siennes, la mise à jour s'arrête et PostgreSQL nomme la vue en question. À l'hôte de décider.

## Vérifier avant de confirmer

La dernière étape relit la base. La vue [[F_VIEW_integrity <- M_VIEW_guarantees]] compare ce qui est là et ce que dit le registre. Une pièce qui manque, une pièce de trop, et rien n'est confirmé.

## Partir proprement

`f_uninstall` fait le chemin inverse. Par défaut, elle retire le moteur et **garde les données** : les enveloppes restent lisibles dans leurs tables. Il faut le demander expressément pour effacer aussi les données. Le schéma disparaît alors, à condition qu'il ne contienne rien d'autre.

:::exemple
Une association essaie le moteur pendant trois mois, puis change d'outil. Elle le désinstalle en gardant les données, exporte ses enveloppes tranquillement, puis relance la commande en demandant d'effacer. Ses autres tables n'ont jamais été touchées.
:::

:::branchement L'installation aujourd'hui
Au 30 décembre 2026, le moteur s'installe avec la base du site, dans la même transaction : si l'un échoue, rien n'est confirmé. Un script du site, `base-de-donnees/installation/financement.mjs`, appelle `f_install`, puis pose ce qui relie les deux schémas. Le moteur peut aussi être réinstallé seul, avec `npm run base:installer:financement`.

La commande `npm run base:verifier` contrôle ensuite que le schéma est entier et qu'il ne dépend d'aucun autre. Les scripts du moteur comptent dans la version de la base du site : c'est elle que le site compare à son ouverture. Le service autonome, lui, compare directement celle du moteur.
:::

:::retenir
Il s'installe d'un bloc, se remet à niveau en gardant les données, et n'enlève que ce qu'il a posé.
:::

:::detail
**Dans le code :** `f_moteur/base-de-donnees/f_installer.mjs`, `f_script.mjs` et `f_version.mjs`. **Le registre :** la table `F_objects` donne la sorte, le nom et la signature de chaque pièce. **La liste complète :** RJSF-RP-01.
:::
