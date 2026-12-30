---
titre: Définition, 4 Anneaux étanches, Deux Versants et Continuité
courant: Principes & Deux Versants
chapeau: Étymologie officielle de 2IAM, séparation en 4 Anneaux étanches, Deux Versants indissociables, Modélisation 3D et répartition stricte des 5 responsabilités.
image: à gauche le Versant 1 de cartographie 3D et maïeutique, à droite le Versant 2 d’actionnement amont O(1) et preuve ISO
---
## Définition officielle et étymologie de `2IAM`

**`2IAM` — Interface IA Machine** (les deux « I » d’*Interface* et d’*IA* fusionnés en `2I`, en préservant `IA` au centre ; préfixe moteur **`2M_`**) est un **protocole pur et un jeu de normes** qui permet à une intelligence artificielle choisie par l’utilisateur de **comprendre l’état réel d’une application hôte**, d’**éclairer un besoin métier jusqu’à son essence pure** et d’**actionner les capacités autorisées de cette application en amont de sa passerelle**, en parfaite symétrie avec l’interface humaine.

L’interface humaine reste en permanence visible, simple et utilisable. En parallèle exact, `2IAM` offre à l’IA une voie machine documentée, adressée par des **séquences stables (`1..N`)** et prouvée **`100 % ISO`** par rapport aux appels de l’interface humaine. **L’application hôte reste seule souveraine** : elle porte l’authentification, les droits, les règles métier et la persistance transactionnelle.

> **Exemple fondateur (règle de symétrie de la case inactive)** : une case à cocher inactive dans un écran reste **visible** et son état demeure **lisible** par l’IA afin qu’elle comprenne le contexte et l’explique à l’utilisateur ; toute tentative d’écriture ou d’actionnement est en revanche rejetée en **`422 FORBIDDEN_BY_RULE`**, strictement de la même manière que pour l’utilisateur humain.

## Constitution en 4 Anneaux étanches

**`2IAM` n’est jamais une application métier** : son architecture repose sur une étanchéité stricte entre **quatre anneaux** afin de protéger à la fois la légèreté du code hôte, la neutralité du moteur et la souveraineté de sécurité.

| Anneau | Périmètre exact | Ce qu’il contient exclusivement | Interdit absolu |
| :---: | :--- | :--- | :--- |
| **Anneau 1** | **Code de l’application hôte** | Uniquement des **attributs de séquence `1..N`** (ex. `data-2iam-seq="46"`) et un nom d’attribut court lisible. | Aucune logique `2IAM`, aucun identifiant long composite codé en dur dans le code applicatif. |
| **Anneau 2** | **Moteur protocole pur `2M_`** (`v2.0.0`) | **`31` tables** (`19` socle général + `12` protocole `2IAM`), `19` types neutres, `18` pistons SQL (`8` prises étage 0 + `10` pistons étages 1 à 6), verrous `protocole.iso_strict` et `reconciliation.auto_allouer`. | **`0` RBAC hôte**, **`0` Bassine**, **`0` Catalogue de Modes stocké**, zéro couplage produit ou framework. |
| **Anneau 3** | **Application hôte & passerelle** | Authentification, RBAC serveur, **double garde anti-boucle** (`422`), journalisation ACID et **3 crans de latitude** (`lecture_seule`, `simulation_proposition`, `execution_validee`). | Contournement de la passerelle applicative ou élévation silencieuse des droits de l’utilisateur. |
| **Anneau 4** | **Guide opérateur IA (`SKILL`)** | Mode d’emploi externe (strictement hors code moteur) expliquant à toute IA comment lire la Modélisation 3D, le Plan du Site, les Écrans Annotés et appeler le protocole amont. | Couplage à un fournisseur d’IA unique ou intégration dans le noyau `2M_`. |

## Plan A — Les Deux Versants indissociables de `2IAM`

Face à une demande utilisateur, `2IAM` s’exerce à travers **deux versants complémentaires** reliés par les mêmes clés d’architecture et les mêmes identifiants stables :

{{figure: deuxVersants2iam | Les Deux Versants indissociables de 2IAM v2.0.0 :: Le Versant 1 permet à toute IA de s’auto-instruire en 3D et de clarifier le besoin utilisateur ; le Versant 2 exécute en amont de la passerelle hôte en O(1) sous preuve 100 % ISO.}}

### Versant 1 — Auto-instruction autonome, Cartographie 3D & Maïeutique utilisateur

- **Auto-instruction dans la documentation ancrée** : même face à un utilisateur qui ne connaît rien à l’application hôte, l’IA s’instruit seule dans la documentation hôte structurée en **Modélisation 3D** (sections documentaires ancrées au niveau de chaque paragraphe sur leurs clés pivots d’architecture et couples `id2IAM / numSeq`), puis vérifie le code source certifié au moindre doute pour éliminer toute interprétation erronée.
- **Vision spatiale sans navigateur graphique** : le **Plan du Site** (graphe orienté d’écrans doté du plus court chemin **BFS** respectant les prérequis séquentiels) et les **Écrans Annotés** exportables en **`JSON`**, **`Markdown`** et **`SVG`** exposent chaque contrôle, sa zone, sa visibilité et son état actif/inactif.
- **Maïeutique jusqu’à l’essence du besoin** : face à une demande floue, incomplète ou chargée de jargon inexact, l’IA **instruit l’utilisateur** et l’amène à l’essence pure de son besoin métier avant de proposer l’action réelle offerte par l’application.

### Versant 2 — Actionnement amont de la passerelle en `O(1)`, Parcours à la volée & Preuve `100 % ISO`

- **Positionnement strictement EN AMONT de la passerelle hôte** : `2IAM` opère côté appelant, **en parallèle exact de l’interface humaine**, jamais en dessous ni en contournement de la passerelle.
- **Exécution `O(1)` & liberté d’exploration** : une unique requête indexée sur la surface d’exécution (`2M_EXT_4_surface_execution`) résout séquence, contrôle, prérequis, contrat amont et verrou ISO. L’IA choisit librement accès direct par `seqCode`, navigation via le Plan du Site (BFS), ou observation Front, Back ou les deux.
- **Parcours guidés à la volée & Preuve `100 % ISO`** : les séquences multi-étapes (avec interpolation `$etapes.*` et branches conditionnelles) s’exécutent **à la volée** sans catalogue de Modes stocké, tandis que la campagne `100 % ISO` sur 4 classes et le verrou **`protocole.iso_strict`** certifient l’équivalence stricte avec l’interface humaine.

:::retenir
**Échelle de puissance de `2IAM`** : cibler ponctuellement un identifiant pour modifier un élément technique constitue le cas le plus élémentaire. La pleine puissance de `2IAM` apparaît lorsqu’une IA s’auto-instruit sur une application modélisée en 3D, éclaire un utilisateur novice jusqu’à l’essence de son besoin, puis actionne la solution en amont de la passerelle en parfaite symétrie `100 % ISO`.
:::

## Plan B — Modélisation en 3D, Double Boucle et 6 Effets Collatéraux

L’emboîtement discipliné **`Hiérarchie documentaire .md (3D)` ⊃ `Clé Pivot / Objet d’architecture` ⊃ `ID / Élément 2IAM (id2IAM / numSeq)`** engendre deux boucles de réconciliation — **Boucle 1** (architecture 3D, inventaire de pilotage, paragraphes documentaires et Plan du Site) et **Boucle 2** (transcodage `id2IAM / numSeq`, types neutres, contrats *de facto*, Écrans Annotés et captures ISO) — produisant **six effets collatéraux structurels** :

1. **Architecture vivante et navigable** reliant sans rupture la vue de haut niveau aux composants réels.
2. **Fin de la documentation morte** grâce à l’**ancrage granulaire des Clés Pivots au niveau de chaque paragraphe** (et non en bloc générique de fin de chapitre).
3. **Standardisation stricte & Codage par Exception** : chaque élément hérite d’un contrat *de facto* par couple `(type_element, localisation)` ; seules les exceptions explicites et motivées subsistent.
4. **Pilotage de masse & revue récursive** permettant d’auditer les symétries et normes sur toute une base applicative.
5. **Corpus documentaire « IA-First »** déroulant automatiquement les scénarios nominaux et cas limites pour nourrir le Versant 1.
6. **Analyse d’impact chirurgicale** bidirectionnelle : un seul identifiant modifié révèle instantanément son objet parent, sa section documentaire et ses écrans dépendants.

## Continuité d’intermédiaire (`GIAM V6 · C.4`) et 5 responsabilités étanches

Selon le cadre de continuité d’intermédiaire **`GIAM V6 · C.4`**, `2IAM` relie l’intention humaine à l’état réel de l’application sans jamais confondre les responsabilités des **cinq acteurs** :

{{figure: continuite2iam | Continuité d’intermédiaire 2IAM (GIAM V6 · C.4) et 4 Anneaux étanches :: L’utilisateur fixe l’objectif et le cran de latitude ; son IA opère via le protocole pur 2M_ en amont de la passerelle hôte, en parallèle exact de l’interface humaine.}}

| Acteur / Composant | Responsabilité exclusive | Interdit absolu |
| :--- | :--- | :--- |
| **1. Utilisateur** | Définir son objectif métier, dialoguer avec l’IA et fixer son cran parmi les **3 crans de latitude**. | Subir une mutation silencieuse hors périmètre autorisé. |
| **2. IA choisie** | S’auto-instruire via le Versant 1 (et le `SKILL` externe), clarifier le besoin, planifier des appels unitaires ou **parcours à la volée**. | Contourner un droit, inventer une règle métier ou écrire directement en base. |
| **3. Moteur `2M_` (Anneau 2)** | Exposer Cartographie 3D, Surface `O(1)`, Preuve `100 % ISO`, verrous natifs et audit de cohérence (`31` tables). | Porter le RBAC hôte, stocker des intentions privées (Bassine) ou un Catalogue de Modes. |
| **4. Application hôte (Anneau 3)** | Accueillir `2IAM` en amont de sa passerelle, appliquer RBAC serveur, **3 crans**, double garde anti-boucle (`422`) et journal ACID. | Confondre une proposition IA avec une écriture validée ou contourner sa passerelle. |
| **5. Moteurs métier** | Appliquer préconditions, révisions optimistes, idempotence, calculs et persistance transactionnelle. | Accorder un passe-droit à une requête issue de `2IAM`. |
