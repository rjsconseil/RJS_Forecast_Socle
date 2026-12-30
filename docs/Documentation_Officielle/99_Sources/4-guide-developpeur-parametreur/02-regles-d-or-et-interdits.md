---
titre: Règles d'or et interdits du socle
chapeau: Les sept règles bloquantes qu'un développeur doit connaître dès sa première ligne de code pour que sa PR passe les 30 portes CI du premier coup.
pieces: `M_`, `F_`, `M_EXT_`, `F_EXT_`
---
## Les sept interdits absolus (bloquants en CI)

| Interdit | Pourquoi | Porte CI qui bloque |
|---|---|---|
| **Préfixer hors moteur par `M_`/`m_` ou `F_`/`f_`** | Ces préfixes identifient exclusivement les deux moteurs autonomes. | `controle:moteur -- --verifier` |
| **Mutualiser du code entre `M_` et `F_`** | Chaque moteur doit rester 100 % extractible en boîte noire. | `controle:moteur -- --verifier` |
| **Calculer un chiffre métier en JS ou en template** | Une seule vérité financière, dans PostgreSQL 17. | `controle:calculs-js`, `controle:calculs`, `controle:procedures` |
| **Appeler `/api/*` directement depuis Angular** | 100 % des échanges front passent par `ChubClient` (`web/src/app/chub/`). | `controle:chub -- --verifier` |
| **Écrire un texte, une couleur ou un seuil en dur** | Tout passe par RJSF TM, les jetons CSS et `M_reglages`. | `controle:textes`, `controle:couleurs`, `controle:seuils` |
| **Supprimer ou renommer une route ou un champ API** | Le contrat CHUB et grand noyau est strictement additif. | `npm run contrat` |
| **Mélanger socle et application dans une même PR** | La gouvernance sépare les évolutions du socle et celles d'une application. | `npm run mode` |

:::detail Clés Pivots `PF-*` (section)
`ChubClient` (`PF-CHC-0068`) ; `M_reglages` (`PF-J1M-0605`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `03e_J1_Moteur1_public`.
:::

## Les bonnes pratiques exigées côté Angular 22

- **Détection de changement** : `ChangeDetectionStrategy.OnPush` obligatoire sur 100 % des composants.
- **Réactivité** : `input()`, `output()`, `signal()`, `computed()`, `effect()` et flux de contrôle natif (`@if`, `@for`, `@switch`) — **zéro `@Input()`**, **zéro `*ngIf`/`*ngFor`**, **zéro `NgZone`**.
- **Frontière #1** : un `@Component` ne reçoit jamais `HttpClient` ni `ChubClient` ; il injecte uniquement son relais (`*.relais.ts`) ou son contrôleur de Zone Tampon.
- **Zéro CSS mort** : toute classe ajoutée dans un `.scss` doit être réellement employée dans un gabarit (`npm run styles:audit`).

:::detail Clés Pivots `PF-*` (section)
`ChubClient` (`PF-CHC-0068`) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::

## Choisir la bonne branche selon le mode PR

Avant de créer une branche, vérifier si le changement touche le grand noyau / socle (`socle/<nom>`) ou uniquement une application isolée (`app/<nom>`). En fin de développement, `npm run mode -- --base origin/main` annonce immédiatement le verdict exact que rendra le job GitHub `Mode de la PR`.

:::retenir
Le chemin le plus court vers une PR verte consiste à respecter ces sept règles dès la conception : chaque outil générateur du dépôt (`app:creer`, `textes:site`, `chub:contrats`, `contrat`) les applique nativement.
:::
