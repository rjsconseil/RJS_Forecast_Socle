---
titre: Lire une réponse
chapeau: CHUB sépare ce que la personne doit voir de ce que l'écran doit savoir.
---
## Quatre classes de données

{{figure: classes | Ce qui entre et ce qui sort. :: L'écran n'affiche que la classe 1 et ne collecte que la classe 2. La zone tampon s'occupe du reste.}}

| Classe | Contenu | Exemple |
|---|---|---|
| 1, la vue | Ce qui s'affiche | Libellé, montant, date |
| 2, la collecte | Ce que la personne saisit | « Régler cette ligne » |
| 3, le contexte entrant | Ce qui protège l'envoi | Clé, révision, interface |
| 4, le pilotage | Ce qui guide l'écran | Identités, liens, droits, fraîcheur, alertes |

La **zone tampon** (`web/src/app/platform/tampon/`) garde les classes 3 et 4. Un écran ne manipule jamais une révision ni un code d'erreur.

## Trois règles de sens

- **Inconnu n'est pas zéro.** Une valeur absente reste `null`. Un champ omis veut dire « inchangé », `null` veut dire « effacer », `0` veut dire « zéro ».
- **Réserver n'est pas dépenser.** Seule une opération réalisée crée un mouvement d'argent.
- **Un chiffre arrêté le reste.** Un bilan de cycle clos ne se recalcule pas.
