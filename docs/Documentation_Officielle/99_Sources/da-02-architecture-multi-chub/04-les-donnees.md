---
titre: Les données
chapeau: Un schéma par CHUB, une base par CHUB ou un serveur par CHUB. Le choix se fait dans la fiche.
---
## Trois rangements

{{figure: rangements | Où vivent les données d'un CHUB. :: Le code est le même dans les trois cas ; seuls `pgUrlEnv` et `schema` changent.}}

| Rangement | Quand le choisir | À savoir |
|---|---|---|
| Un schéma, même base | Petit CHUB, même responsable | Le plus simple ; charge et sauvegardes communes |
| Une base, même serveur | Volume ou rythme de sauvegarde différent | Mise à jour et sauvegarde à part |
| Un serveur | Forte charge, isolement complet | Même réglage, adresse différente |

La copie du moteur de Financement vit toujours dans la base de son CHUB : ses entrées et ses résultats s'écrivent dans la même transaction que les données du CHUB. Le moteur 2IAM, lui, peut avoir sa propre base.

Deux CHUB ne doivent jamais partager la même base **et** le même schéma. La topologie le refuse quand ils utilisent la même variable d'adresse ; elle ne voit pas deux variables différentes qui mènent à la même base.

## Compter les connexions

| Programme | Connexions au plus |
|---|---:|
| Une réplique de CHUB | 15 (10 pour les écrans, 4 rapides, 1 pour l'écoute) |
| Le service de Financement d'un CHUB | 8 |
| La jambe 2 | 19 |
| Le moteur 2IAM | 16 |

Un CHUB à quatre répliques avec tous ses services en demande donc 103 au plus. La campagne en a compté 91, pour une limite de 200.

## Des répliques toujours d'accord

Les répliques d'un CHUB se préviennent de chaque écriture par PostgreSQL, sur un canal propre à leur schéma. Aucun CHUB n'entend les annonces d'un autre.

:::limite Travail de nuit
La sauvegarde, le contrôle et l'entretien ne connaissent que la base qu'on leur donne. Une base à part doit être entretenue et sauvegardée séparément.
:::
