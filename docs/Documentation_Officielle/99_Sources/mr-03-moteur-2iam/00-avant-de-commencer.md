---
titre: Avant de commencer
chapeau: Le moteur 2IAM permet à une intelligence artificielle de comprendre un site et d'agir dessus par les mêmes portes qu'une personne, sans regarder d'écran.
---
## L'idée

Chaque bouton, champ et liste d'un écran porte un numéro. Le moteur sait ce que fait chaque numéro, quel écran le contient et quelle demande CHUB il déclenche. Une IA lit cette carte, puis envoie un numéro et ses données. Le moteur contrôle, puis transmet la vraie demande au vrai serveur.

:::retenir
2IAM ne contourne rien. Une action faite par une IA passe par CHUB, avec les droits du compte connecté et les mêmes refus qu'à l'écran.
:::

## Les mots

| Mot | Sens |
|---|---|
| Projet hôte | Une application décrite dans le moteur, comme `forecast-bpm` |
| Séquence | Le numéro d'un contrôle dans son projet, de 1 à N |
| Identifiant 2IAM | Le nom lisible du même contrôle, comme `N3FRG452ANDACT_CHUB_SIMULER` |
| Contrôle | Un bouton, un champ, une liste, une case ou un message de retour |
| Classe A | Une action de navigation, sans appel au serveur |
| Classe B | Une action qui appelle le serveur par CHUB |

## Ce qui est décrit aujourd'hui

| Projet hôte | Application | Numéros | Écrans |
|---|---|---:|---:|
| `forecast-bpm` | Mon projet de vie | 115 | 18 |
| `forecast-forge` | Forge Forecast | 94 | 5 |

Le détail des 209 numéros est dans le répertoire `RJSF-RP-01`.
