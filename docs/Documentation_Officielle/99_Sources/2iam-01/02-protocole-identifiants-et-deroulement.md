---
titre: Indirection par séquences, protocole en 5 temps et symétrie d’état
courant: Indirection & Protocole 5 Temps
chapeau: Comment l’indirection par séquences 1..N protège le code hôte, comment une demande se déroule en cinq temps et comment la surface O(1) impose la symétrie de la case inactive.
---
## Indirection par séquences `1..N`, types neutres et Codage par Exception

Piloter une application par reconnaissance visuelle ou par sélecteurs fragiles casse au moindre changement de libellé, de langue ou de mise en page. À l’inverse, injecter des identifiants composites longs partout dans le code source hôte pollue les gabarits et couple le code métier à une taxonomie externe. `2IAM` v2.0.0 résout simultanément les deux défauts par **trois mécanismes complémentaires** :

1. **Anneau 1 minimal — Séquences `1..N` seules dans le code hôte** : le code de l’application hôte ne porte que des entiers positifs stables (`1..N`, la valeur **`0`** étant réservée comme **sentinelle** non actionnable) accompagnés d’un nom d’attribut court. Toute correspondance entre le numéro de séquence (`numSeq`) et l’identifiant canonique complet (`id2IAM`) est assurée en `O(1)` par le moteur `2M_` (`2M_seq_mapping`) et son fichier de verrouillage synchronisé, contrôlé par empreinte arithmétique **`Σ(seq)`** et **SHA-256**.
2. **Découplage absolu des libellés humains** : la traduction, la reformulation ou le repositionnement visuel d’un contrôle ne modifie jamais son couple `id2IAM / numSeq`.
3. **19 types neutres & Codage par Exception** : chaque élément du graphe est classé dans l’un des **`19` types canoniques neutres** (écrans, boutons de navigation, liens, onglets, boutons d’action serveur, formulaires, champs de saisie, listes de sélection, cases à cocher, zones d’affichage, tables/grilles, statuts de retour, modules applicatifs, services métier, services transverses, entrées de passerelle, tables de stockage, routines de calcul, variables structurantes). Il hérite automatiquement d’un contrat *de facto* ; toute dérogation exige une exception explicite et motivée, validée côté moteur.

## Déroulement canonique d’une demande en cinq temps

L’unification des **Deux Versants** structure toute requête utilisateur en **cinq temps ordonnés**, sans recourir à aucun catalogue de Modes stockés ni à aucune Bassine :

1. **Temps 1 — Auto-instruction autonome dans la Modélisation 3D (Versant 1)** : l’IA parcourt la documentation hôte ancrée au paragraphe (`2M_DOC_sections_ia`, corpus 3D) et suit les clés pivots d’architecture jusqu’au code certifié dès qu’une règle mérite confirmation.
2. **Temps 2 — Maïeutique jusqu’à l’essence du besoin (Versant 1)** : l’IA éclaire un utilisateur éventuellement novice, retire le jargon erroné, explicite les options réellement disponibles dans l’application hôte et stabilise la cible métier.
3. **Temps 3 — Inspection spatiale & lecture `O(1)` de la surface d’exécution** : l’IA lit la projection consolidée `O(1)`, consulte l’**Écran Annoté** cible (`JSON`, `Markdown` ou `SVG`) et inspecte sur la surface d’exécution **`2M_EXT_4_surface_execution`** l’état réel de chaque contrôle (`est_visible`, `est_actif_controle`, `etat_initial`, prérequis, contrat amont et statut ISO).
4. **Temps 4 — Planification directe, navigation BFS ou parcours guidé à la volée** :
   - **Action unitaire directe** : l’IA cible directement un `seqCode` (ou `id_2iam`) si les prérequis d’écran et de contrôle sont satisfaits ;
   - **Navigation par Plan du Site (BFS)** : si des écrans préalables sont exigés, le moteur calcule le plus court chemin légal (ou l’exécute automatiquement si `autoNaviguer: true`) ;
   - **Parcours guidé à la volée** : pour une chaîne multi-étapes, l’IA soumet directement sa liste d’étapes avec interpolation `$etapes.*` et branches conditionnelles, sans rien stocker dans un catalogue moteur.
5. **Temps 5 — Simulation (dry-run), appel amont `100 % ISO` et trace ACID (Versant 2)** : en privilégiant d’abord l’aperçu/simulation selon le cran de latitude, l’appel transite **en amont de la passerelle hôte** sous identité propagée et garde anti-boucle. En **Classe A** (navigation pure), l’effet reste local ; en **Classe B** (interaction serveur), le verrou `protocole.iso_strict` s’applique, la passerelle hôte exécute ses règles souveraines et l’opération est journalisée de façon corrélée.

## Contrat d’état de la surface `O(1)` et symétrie stricte de la case inactive

Toute interrogation d’un contrôle sur la surface d’exécution **`2M_EXT_4_surface_execution`** retourne une enveloppe déterministe exposant au minimum les champs suivants :

| Champ de surface (`2M_EXT_4_surface_execution`) | Signification exacte | Garantie normative |
| :--- | :--- | :--- |
| **`seq_code` / `id_2iam`** | Couple co-présent identifiant l’élément | Découplé du visuel ; sentinelle `0` et séquences archivées refusées en `422` |
| **`classe_interaction`** | **`A`** (navigation pure `NAV`) ou **`B`** (appel amont passerelle) | Classe B exige une cible amont et respecte `protocole.iso_strict` |
| **`est_visible`** | Visibilité du contrôle sur l’écran courant | Expose à l’IA exactement ce que voit l’utilisateur |
| **`est_actif_controle`** | Possibilité réelle d’actionner ou d’écrire à l’instant `t` | **`false`** = lecture autorisée, action/écriture bloquée en **`422`** |
| **`etat_initial`** | Valeur et état courants lisibles (`jsonb`) | Permet à l’IA d’expliquer la raison d’un verrouillage à l’utilisateur |
| **`prerequis_ecran` / `prerequis_controle`** | Écrans devant avoir été visités avant l’action | Refus **`422`** assorti d’un `cheminSuggere` BFS si un prérequis manque |
| **`iso_verifie` / `politique_iso_strict`** | Certification `100 % ISO` et verrou production du projet | Si `politique_iso_strict = true` et `iso_verifie = false`, Classe B refusée en **`422`** |

:::retenir
**Règle normative de symétrie de la case inactive** : un élément désactivé (`est_actif_controle = false`) reste **visible (`est_visible = true`) et lisible (`etat_initial`)** par l’IA afin qu’elle comprenne l’état de l’écran, mais toute demande d’actionnement ou de modification est immédiatement refusée en **`422 FORBIDDEN_BY_RULE`** (`protocole.controlInactive`), en parfaite symétrie avec l’interface humaine.
:::
