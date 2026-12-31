---
titre: Vue d'ensemble
chapeau: Les CHUB sont côte à côte et ne se parlent jamais. Seuls les services communs leur parlent.
---
## Les programmes et leurs ports

{{figure: ensemble | Plusieurs CHUB derrière une façade. :: Chaque CHUB a sa pile entière. La jambe 2 et le moteur 2IAM sont uniques et servent tous les CHUB.}}

| Service | Port | Nombre |
|---|---|---|
| Façade | 4300 en production, 3400 en développement | 1 |
| CHUB principal | 3410, puis 3411 et suivants pour ses répliques | 1, jusqu'à 32 répliques |
| CHUB ajouté | Celui de sa fiche, par exemple 3510 | Autant que voulu |
| Service de Financement | 3440 pour le principal, un port par CHUB ajouté | 0 ou 1 par CHUB |
| Jambe 2 | 3420 | 1 |
| Moteur 2IAM | 3430 | 1 pour tous |

## L'intérieur d'un CHUB

{{figure: pile-d-un-chub | La pile d'un CHUB. :: Le lot d'applications est la seule partie qui varie d'un CHUB à l'autre.}}

- **Le lot décide de ce qui est servi, pas de ce qui est installé.** La base d'un CHUB contient toujours les tables de toutes les applications. On ajoute ou retire une application de son lot en modifiant sa fiche et en le redémarrant, sans toucher aux données.
- **Un CHUB nu** (`delivery: "nue"`) sert les services communs sans aucune application. C'est un socle prêt à recevoir les siennes.
- **Une application nouvelle** s'inscrit par une seule fiche, `shared/applications/<id>.json`. N'importe quel CHUB peut ensuite la prendre.

## Réplique ou CHUB ?

C'est la seule question à se poser avant de grandir.

| | Réplique | CHUB |
|---|---|---|
| Comptes et données | Les mêmes | Les siens |
| Applications | Le même lot | Son propre lot |
| Moteur de Financement | Celui de son CHUB | Sa propre copie |
| Ce que l'on règle | `replicas`, 32 au plus | Une fiche dans `chubs` |
| Quand l'ajouter | Trop de demandes pour un programme | Autre public, autre lot, autre base |
| Preuve | Mesuré avec quatre répliques | Essayé avec trois CHUB, sans charge |

:::retenir
Une réplique partage la charge, un CHUB sépare.
:::
