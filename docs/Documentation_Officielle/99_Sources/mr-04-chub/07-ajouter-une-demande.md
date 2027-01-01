---
titre: Ajouter une demande
chapeau: Déclarer, écrire la route, régénérer, prouver.
---
## Les étapes

1. Déclarer la demande, dans le catalogue pour le socle ou dans la fiche de l'application.
2. Écrire la route du module, avec les lectures qu'elle recalcule après une écriture.
3. Régénérer : `npm run chub:contrats`, `chub:schemas`, `chub:sdk`, puis `npm run contrat -- --maj`.
4. L'appeler depuis un relais d'écran, jamais depuis un composant.
5. Contrôler : `npm run controle:chub`, `npm run contrat`, puis les essais du module.

## À vérifier avant de publier

- Le nom dit une intention, pas une table.
- Une écriture a une clé ou une révision, ou les deux.
- L'aperçu et l'écriture utilisent la même règle.
- Une erreur connue rend un code de la liste.
- L'application n'est nommée dans aucun service.

Le détail du développement est dans `RJSF-MD-01`.

## Performances de référence

| Mesure | Résultat |
|---|---|
| Surcoût de CHUB par rapport à un appel direct | 1,18 fois |
| Créer une entrée, dix ans et 10 800 opérations | 9,03 ms en médiane, 10,24 ms pour 95 % |
| Créer une entrée, 50 400 opérations | 17,94 ms en médiane, 20,81 ms pour 95 % |

Les mesures sous forte charge sont dans {{DA-02 § 7}}.
