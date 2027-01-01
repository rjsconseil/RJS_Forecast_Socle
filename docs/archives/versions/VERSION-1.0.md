# RJS Forecast 1.0

La première version complète du socle : un seul site pour suivre son budget, ses projets, ses tâches, ses cycles et son patrimoine, avec les mêmes chiffres partout.

## Ce qu'elle permet

- **Mon quotidien** : saisir et régler une dépense, voir ce qui est à payer, la météo du cycle et la trésorerie des prochains cycles.
- **Mes projets** : donner une enveloppe à un projet, la répartir entre ses tâches, autoriser un dépassement, abandonner et reprendre un projet.
- **Mon budget** : lignes récurrentes, postes et plafonds, budget type.
- **Mes cycles** : clore un cycle pas à pas. Un bilan clos ne change plus.
- **Patrimoine** : point de départ, objectifs datés, projection.
- **Réglages** : textes, formats, couleurs, seuils, listes et calculs se changent sans toucher au code.

## Ce qui la tient

- **Un seul chemin.** Toutes les demandes du site passent par CHUB. Les adresses directes sont fermées.
- **Une seule source de calcul.** Les calculs métier sont dans PostgreSQL, et chaque chiffre s'explique jusqu'aux opérations qui le composent.
- **Une base réinstallable.** Elle se reconstruit avec les scripts du dépôt, puis les données sont rechargées et comparées ligne à ligne.
- **Des contrôles à chaque PR.** Tests de l'API et du site, parcours dans un vrai navigateur, sur ordinateur et sur téléphone, installation à neuf, et [chiffres de la Bible](../../socle/CHIFFRES-DE-LA-BIBLE.md) comparés au code.

## Ses limites connues

- Les sauvegardes sont sur le même disque que la base. Elles protègent d'une erreur, pas de la perte du poste.
- Le site tourne sur le poste. La mise en ligne est prête et documentée ([guide](../../DEPLOIEMENT.md)), elle n'a pas été faite.
- Les applications autonomes en sont à des degrés différents. Mes projets est la plus avancée, les autres ont surtout leur entrée.
- Un projet compte dans le budget quand il a une enveloppe d'argent. L'enveloppe de temps et les scénarios de calcul au choix sont des idées notées, pas commencées.

## Pour commencer

[Installer](../../../README.md) · [comprendre](../../socle/README.md) · [sauvegarder et revenir en arrière](../../SAUVEGARDE-ET-RETOUR-ARRIERE.md) · [journal des changements](../../../CHANGELOG.md)
