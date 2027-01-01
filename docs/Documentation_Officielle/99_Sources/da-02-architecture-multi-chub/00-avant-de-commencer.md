---
titre: L'essentiel
chapeau: La plateforme est un ensemble de CHUB indépendants derrière une seule façade. On en ajoute autant que nécessaire en écrivant une fiche, sans toucher au code.
---
## En cinq phrases

Un CHUB pilote un lot d'applications et possède toute sa pile : ses services, son moteur du site, sa copie du moteur de Financement, ses comptes et ses données. La façade est la seule adresse visible ; elle choisit le CHUB, puis le service. La jambe 2 (Programme, Exploitation, Forge) ne dépend d'aucun CHUB. Pour porter plus de charge, on ajoute des **répliques** à un CHUB. Pour séparer un public, un lot d'applications ou un volume de données, on ajoute un **CHUB**.

## Ce qui est prouvé, ce qui ne l'est pas

| Mot employé | Sens dans ce document |
|---|---|
| Mesuré | Relevé pendant la campagne de charge du 31 décembre 2026, sur une base réelle |
| Essayé | Vérifié par un essai automatique ou réel, sans charge |
| Conçu | Déduit du code, à vérifier |

:::attention La limite principale
Un seul CHUB, en quatre répliques, a été mesuré sous charge. Plusieurs CHUB distincts n'ont **jamais** été chargés en même temps. C'est le premier essai de la suite des travaux.
:::

## Huit règles

1. **Un CHUB, une pile complète.** Services, moteurs, comptes et données lui appartiennent.
2. **Une seule façade.** Le navigateur ne connaît qu'une adresse.
3. **Aucun emprunt.** Un CHUB ne lit ni n'utilise rien d'un autre.
4. **La jambe 2 passe par l'annuaire signé.** Elle n'ouvre jamais les tables d'un CHUB.
5. **Le même code partout.** Seuls les réglages changent d'un CHUB à l'autre.
6. **La topologie déclare tout.** Un CHUB qui n'y figure pas n'existe pas.
7. **Refuser plutôt que remplacer.** Un CHUB inconnu ou arrêté donne une erreur claire, jamais la réponse d'un autre.
8. **Les moteurs ne nomment aucune application.** N'importe quel CHUB peut les employer.
