# RJS Forecast 1.1

La version 1.0 donnait les mêmes chiffres partout. La version 1.1 consolide ce qui la porte : la base, la sauvegarde, les contrôles et la documentation.

## Ce que tu vois

- **Champs obligatoires.** Réglages › Règles et paramètres présente les 10 formulaires du site et leurs champs. Une case rend un champ obligatoire, partout à la fois.
- **État du site.** Réglages montre le bilan des dernières nuits : sauvegarde, restauration d'essai, contrôles.
- **Sauvegarde de nuit.** Sur le Mac, à 3 h 30 : la base est sauvegardée, restaurée dans une base jetable, comparée table par table, puis tous les calculs gardés sont refaits. Une nuit en échec ou manquée se voit dans Réglages et envoie une notification.
- **Ouverture automatique.** Le site s'ouvre avec la session du Mac.
- **Clôture sur téléphone.** Cinq points ouverts par groupe, le reste d'un geste.

## Ce qui la tient mieux

- **Toutes les lectures passent par une procédure.** Les 22 vues des sections sont retirées, les 39 lectures du site suivent le même mécanisme. Aucune valeur ne change.
- **Plusieurs fenêtres et plusieurs serveurs.** Une lecture garde le même état du début à la fin, une écriture repart du dernier état. Un essai de charge le vérifie à chaque PR.
- **Une nouvelle application se déclare à un seul endroit.** Les contrôles, le menu et les liens la suivent.
- **Site mieux testé.** 85 % des lignes couvertes, contre 79 %.
- **Documentation comparée au code.** Les champs reçus et les noms cités sont vérifiés, plus seulement les chiffres.

## Ses limites connues

- Les sauvegardes restent sur le même disque que la base, par choix.
- Le site tourne sur le poste. La mise en ligne est prête et documentée ([guide](../../DEPLOIEMENT.md)), elle n'a pas été faite.
- Aucun test d'intrusion n'a été mené.
- L'enveloppe de temps et les scénarios de calcul au choix restent des idées notées.

## Pour passer de 1.0 à 1.1

Une base 1.0 se réinstalle : `npm run livrer:deployer` sauvegarde, réinstalle, recharge et compare. `npm run mac:automatismes -- --installer` pose les deux automatismes du Mac.

[Installer](../../../README.md) · [comprendre](../../socle/README.md) · [sauvegarder et revenir en arrière](../../SAUVEGARDE-ET-RETOUR-ARRIERE.md) · [journal des changements](../../../CHANGELOG.md) · [version 1.0](VERSION-1.0.md)
