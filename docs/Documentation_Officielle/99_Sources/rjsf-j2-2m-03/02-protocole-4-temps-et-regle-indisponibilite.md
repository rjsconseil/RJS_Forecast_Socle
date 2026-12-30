---
titre: Protocole complet en cinq temps et règle stricte d’indisponibilité
courant: Protocole en 5 temps
chapeau: Du besoin brut d’un utilisateur novice jusqu’à l’actionnement amont O(1) certifié 100 % ISO : comment les cinq temps du protocole 2IAM enchaînent auto-instruction 3D, maïeutique, lecture de surface O(1), parcours à la volée et exécution gouvernée.
image: cinq étapes numérotées reliant Auto-Instruction 3D, Maïeutique, Surface O(1), Parcours à la volée et Exécution ISO
---
## Déroulement canonique complet d’une demande en cinq temps

L’unification des **Deux Versants de `2IAM` v2.0.0** structure le traitement de toute demande utilisateur en **cinq temps ordonnés**, sans aucun détour par un catalogue de Modes stockés ni par une Bassine :

1. **Temps 1 — Auto-instruction autonome dans la Modélisation 3D (Versant 1 · `2M8`)** : l’IA reçoit la demande de l’utilisateur (sans prérequis de connaissance de l’outil) et parcourt la documentation hôte ancrée (`corpus-3d.json`, `2M_DOC_sections_ia`, `2M_EXT_3_graphe_360`). Dès qu’une règle mérite confirmation, elle suit la **Clé Objet (`PF-*`)** et le couple **`id2IAM / numSeq`** cités dans le paragraphe pour vérifier l’implémentation exacte dans le code certifié, éliminant toute erreur d’interprétation.
2. **Temps 2 — Maïeutique et clarification jusqu’à l’essence du besoin (Versant 1)** : si la demande est floue, incomplète ou contradictoire, l’IA **instruit l’utilisateur** à partir de sa connaissance exacte de la plateforme. Elle dépouille la demande de tout jargon erroné pour revenir à **l’essence pure du besoin métier**, puis formule la solution concrète offerte par l’application hôte.
3. **Temps 3 — Inspection spatiale & lecture `O(1)` de la surface d’exécution (`2M8` + `2M9`)** : l’IA charge la projection consolidée **`2M_EXT_6_projection_o1`** (ou la projection RAM `entries[0..N]` `< 0,001 ms`), inspecte l’**Écran Annoté** cible (`2M_EXT_3_ecrans_annotes`, rendu JSON/MD/SVG) et consulte l’état courant de chaque contrôle sur **`2M_EXT_4_surface_execution`** (`est_visible`, `est_actif_controle`, `etat_initial`, `prerequis_ecran`, `prerequis_controle`, `iso_verifie`, `politique_iso_strict`).
4. **Temps 4 — Planification libre ou parcours guidé à la volée (`2M8` + `2M9`)** :
   - **Action unitaire directe** : l’IA cible directement un `seqCode` (ou `id_2iam`) si les prérequis séquentiels sont satisfaits ;
   - **Navigation prérequis (`#2`)** : si l’écran cible exige des écrans préalables, `2M8` (`trouverChemin`, algorithme BFS) calcule le plus court chemin légal (ou `autoNaviguer: true` l’exécute automatiquement) ;
   - **Parcours guidé à la volée** : pour un enchaînement multi-étapes (avec ou sans branches conditionnelles de reprise `$etapes.*`), l’IA soumet directement sa séquence à **`2M9` (`executerParcours`)** — aucun catalogue de Modes n’est stocké dans le moteur.
5. **Temps 5 — Simulation (dry-run), appel amont `100 % ISO` (`2IAM → CHUB`) et trace ACID (Versant 2 · `2M9`)** : l’IA exécute en **amont de `CHUB`** (exactement iso avec l’IHM, sous double garde anti-boucle et propagation RBAC `AsyncLocalStorage`). En Classe A (`NAV`), le changement d’écran est résolu localement sans appel serveur ; en Classe B, le verrou **`protocole.iso_strict`** contrôle la preuve ISO, `CHUB` applique ses règles souveraines, et l’opération est journalisée (`2M_journal`, `2M_EXT_E_trace` et `EP_IAM_action_logs` côté Forecast).

## Contrat d’état de la surface `O(1)` (`2M_EXT_4_surface_execution`) et règle de la case inactive

Chaque élément exposé sur la surface d’exécution **`2M_EXT_4_surface_execution`** (alimentée par `2M_seq_mapping`, `2M_ecrans_elements`, `2M_sitemap_noeuds` et `2M_ihm_captures`) porte une enveloppe d’état déterministe :

| Champ (`2M_EXT_4_surface_execution`) | Rôle exact | Garanties |
| :--- | :--- | :--- |
| **`seq_code` / `id_2iam` / `couple_lisible`** | Identifiants stables co-présents (`46` ↔ `N3FRG452ANDACT_CHUB_SIMULER`) | Découplés des libellés et du visuel ; sentinelle `0` et tombstones refusés (`422`) |
| **`classe_interaction`** | Classe **`A`** (`NAV`, navigation pure) ou Classe **`B`** (appel amont passerelle) | Classe B exige un `cible_amont` et respecte `protocole.iso_strict` |
| **`est_visible`** | Visibilité du contrôle sur l’écran annoté | Exposé à l’IA pour comprendre l’interface réelle |
| **`est_actif_controle`** | Possibilité réelle d’actionner ou d’écrire à l’instant `t` | **`false` = lisible uniquement, action bloquée en `422 FORBIDDEN_BY_RULE`** |
| **`etat_initial`** | Valeur/état courant lisible (`jsonb`, ex. `{ "coche": false }`) | Permet à l’IA d’expliquer pourquoi le contrôle est verrouillé |
| **`prerequis_ecran` / `prerequis_controle`** | Écrans devant être visités avant d’actionner le contrôle (`#2`) | Refus `422` (`protocole.prerequisitesMissing`) avec `cheminSuggere` BFS si absents |
| **`iso_verifie` / `politique_iso_strict`** | Statut de preuve `100 % ISO` et verrou production du projet | Si `politique_iso_strict = true` et `iso_verifie = false`, Classe B bloquée en `422` |

:::retenir
**Règle fondatrice de symétrie de la case inactive** : une case à cocher grisée (`est_actif_controle = false`) reste **visible (`est_visible: true`) et lisible (`etat_initial`)** par l’IA afin qu’elle comprenne la situation et puisse l’expliquer à l’utilisateur, mais toute tentative d’actionnement ou d’écriture est rejetée immédiatement en **`422 FORBIDDEN_BY_RULE`** (`protocole.controlInactive`) — **strictement de la même manière que pour l’utilisateur humain**.
:::
