---
titre: Comprendre un site
chapeau: Avant d'agir, une IA lit trois choses : la documentation, le plan du site et les contrôles de l'écran.
---
## Trois axes

| Axe | Ce qu'on y lit | Ce qu'on y apprend |
|---|---|---|
| X, la documentation | Les règles et le vocabulaire, section par section | Ce que l'application veut faire |
| Y, le plan du site | Les écrans, les liens et leurs préalables | Comment aller d'un écran à l'autre |
| Z, les contrôles | Numéros, états et contrats d'appel | Ce qui peut être fait, et comment |

Un même lien relie les trois : l'écran et l'objet dont on parle.

## Quatre lectures pour démarrer

1. `CHUB.2IAM.PROJECTION.LIRE` donne tout le projet en un appel : numéros, somme de contrôle, contrats.
2. `CHUB.2IAM.SITEMAP.LIRE` donne le chemin le plus court entre deux écrans, préalables compris.
3. `CHUB.2IAM.ECRANS.LIRE` décrit un écran : contrôles, état actif ou non, champs attendus, erreurs possibles, et un dessin de l'écran.
4. `CHUB.2IAM.COHERENCE.AUDITER` dit si la carte est fiable.

:::attention Une case inactive
Un contrôle inactif peut être lu, jamais actionné. Le moteur répond `422 FORBIDDEN_BY_RULE`, comme l'écran qui grise le bouton.
:::
