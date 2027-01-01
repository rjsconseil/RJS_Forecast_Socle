---
titre: Les espaces par section
chapeau: Cinq espaces mettent une section en avant, sans copier ses données. Ils reposent sur le grand noyau.
---
| Espace | Adresse |
|---|---|
| Mon quotidien | `/quotidien` |
| Gestion de projet | `/gestion-projet` |
| Mon budget | `/budget` |
| Patrimoine | `/patrimoine` |
| Cycles | `/cycles` |

## Trois étages

1. **Le grand noyau** : les fonctionnalités communes à tout le site.
2. **Les fonctionnalités par section** : des calculs et des règles propres à une section, sans écran.
3. **Les applications autonomes ou hybrides** : les écrans, qui appellent les deux premiers étages, jamais une autre application.

Leurs tables commencent par `AA_`, puis le préfixe de la section. Seule la gestion de projet en a aujourd'hui : dossiers, étapes, livrables, risques, qualité, problèmes et rôles, dans `AA_MP_*`.

:::limite Un développement plus lent que les applications
Gestion de projet est la plus avancée. Les quatre autres espaces sont des points d'entrée, à remplir section par section, en mode section.
:::
