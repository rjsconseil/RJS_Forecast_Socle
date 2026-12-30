---
titre: Les Deux Versants de 2IAM, les Effets Collatéraux et les Cinq Acteurs
courant: Deux Versants & Effets Collatéraux
chapeau: Pour saisir toute la portée de 2IAM v2.0.0, il faut distinguer nettement ses Deux Versants d’usage IA (Cartographie 3D 2M8 et Protocole Amont O(1) 2M9) des six effets collatéraux structurels produits par l’emboîtement .md ⊃ Clé/Objet ⊃ ID/Élément.
image: à gauche les deux versants d’usage IA 2M8 et 2M9, à droite l’emboîtement .md ⊃ Clé/Objet ⊃ ID/Élément et ses six effets collatéraux
---
## Distinguer deux plans complémentaires : Usage IA vs Effets Collatéraux

La technologie **`2IAM` (Interface IA Machine)** — conçue pour être **accueillie par toute application ou plateforme hôte** (et sur RJS Forecast par la plateforme entière et toutes les applications construites dessus) — produit de la valeur sur **deux plans complémentaires** :

1. **Plan A — Les Deux Versants de `2IAM` (le fonctionnement face à une demande utilisateur)** : comment n’importe quelle IA s’auto-instruit sur l’application hôte par la Cartographie 3D (**Versant 1 · `2M8`**) et éclaire l’utilisateur jusqu’à l’essence de son besoin, puis actionne l’interface en amont de la passerelle en `O(1)` sous preuve `100 % ISO` (**Versant 2 · `2M9`**) ;
2. **Plan B — Les 6 Effets Collatéraux sur la plateforme hôte** : tout ce que la simple discipline d’emboîtement **`Hiérarchie de fichiers .md (modélisation 3D)` ⊃ `Clé/Objet (PF-*)` ⊃ `ID/Élément (2IAM)`** apporte en plus à l’ingénierie, à la qualité du code, à la standardisation et à la documentation vivante — indépendamment même d’une requête utilisateur.

## Plan A — Les Deux Versants indissociables de `2IAM`

{{figure: deuxVersants2iam | Plan A — Les Deux Versants indissociables de la technologie 2IAM v2.0.0 : Versant 1 (Cartographie 3D 2M8 : Architecture 3D, Plan du Site, Écrans Annotés & Maïeutique) et Versant 2 (Protocole Amont 2M9 : Surface O(1), Parcours à la Volée & Preuve 100 % ISO). :: Un même couple Clé/Objet (PF-*) + id2IAM / numSeq relie la compréhension profonde et l’action concrète.}}

### Versant 1 — Auto-Instruction autonome, Cartographie 3D (`2M8`) & Maïeutique utilisateur

C’est ce premier versant qui rend la demande de l’utilisateur **totalement indépendante de sa connaissance de l’application ou de la plateforme hôte** :

1. **Auto-instruction directe dans toute la documentation hôte (`2M_DOC_sections_ia` & `corpus-3d.json`)** : dès qu’elle connaît le protocole `2IAM` et reçoit la demande d’un utilisateur (qui peut ne **rien** connaître à la plateforme), l’IA s’instruit seule dans la documentation de l’hôte — fonctionnelle, technico-fonctionnelle, technique et **Corpus IA-First** — quelle qu’en soit la volumétrie.
2. **Plan du Site & Écrans Annotés (`2M_sitemap_*`, `2M_ecrans_elements`)** : l’organe **`2M8` Cartographie** fournit la topologie complète des écrans (`sitemap-2iam.json`, plus court chemin BFS respectant les prérequis séquentiels `#2`) et les **Écrans Annotés** rendus en `JSON`, `Markdown` et `SVG` (`2M_EXT_3_ecrans_annotes`), donnant à l’IA une vision spatiale palpable de chaque contrôle (`bouton`, `input`, `liste`, `checkbox`, `statut_retour`) et de son état actif/inactif sans navigateur graphique.
3. **Descente vérifiée du paragraphe jusqu’au code certifié** : parce que chaque paragraphe documentaire porte ses **Clés/Objets (`PF-*`)** englobant les **`id2IAM / numSeq`**, l’IA peut à tout moment comparer la documentation au code exact correspondant pour comprendre **sans jamais mal interpréter**.
4. **Maïeutique jusqu’à l’essence pure du besoin** : si la demande initiale est floue, incomplète ou contradictoire, l’IA **instruit l’utilisateur**, dépouille la demande de tout jargon erroné pour revenir à **l’essence pure du besoin métier**, et propose la vraie solution offerte par la plateforme.

:::retenir
**Échelle de puissance de `2IAM`** : utiliser ponctuellement une Clé/Objet ou un `ID 2IAM` pour demander de corriger un élément précis du code est **le cas le moins puissant** de `2IAM`. Le **cas le plus puissant** est une IA d’usage qui s’auto-instruit seule sur 100 % d’une plateforme documentée et cartographiée en 3D, éclaire un utilisateur novice jusqu’à l’essence de son besoin, puis exécute la solution à sa place en toute symétrie avec l’IHM.
:::

### Versant 2 — Protocole Amont `O(1)`, Parcours à la Volée & Preuve `100 % ISO` (`2M9`)

Une fois la solution métier arrêtée avec l’utilisateur, l’IA mobilise exactement les **mêmes Clés/Objets (`PF-*`)** et **couples `id2IAM / numSeq`** pour agir sur la plateforme selon **quatre principes stricts** :

- **`2IAM` se place en AMONT de `CHUB` (en parallèle de l’IHM), jamais en dessous** : `2IAM` reproduit côté appelant exactement les mêmes demandes que l’IHM Angular envoie à `CHUB`, prouvées à **100 % ISO** par capture et rejeu (`2M_ihm_captures`), puis protégées en production par le verrou **`protocole.iso_strict`**. **`CHUB` reste l’unique goulet souverain** — zéro verrue sous `CHUB` ;
- **Hot path `O(1)` & Liberté d’exploration** : chaque appel unitaire passe par la vue indexée **`2M_EXT_4_surface_execution`** (médiane `1,79 ms` · P95 `2,93 ms`). `2IAM` reste un outil pur, jamais une intelligence : l’IA choisit librement accès direct par `seqCode`, navigation Plan du Site (BFS `#2`), ou observation Front seul / Back seul / Front + Back ;
- **Parcours guidés à la volée (sans catalogue de Modes stockés)** : `2M9` exécute des séquences dynamiques (`executerParcours`) dotées d’interpolation `$etapes.*`, de branches de reprise conditionnelles et d’une garde anti-boucle infinie, **sans stocker de catalogue de Modes ni de Bassine dans le moteur** ;
- **Constitution en 4 Anneaux étanches** : le code hôte ne porte **que les séquences `1..N`**, le moteur `2m_moteur/` reste un protocole pur (`"2IAM"`), l’application hôte porte le RBAC, l’anti-boucle `CHUB ↔ 2IAM` et les **3 crans de latitude**, et le guide opérateur IA vit dans **`SKILL-2IAM-FORECAST.md`** (hors code).

## Plan B — La Modélisation en 3D, la Double Boucle et ses 6 Effets Collatéraux

Avant même qu’un utilisateur ne pose une question, la mécanique d’ancrage qui fonde `2IAM` opère une véritable **modélisation en 3D de l’architecture** traversée par **deux boucles emboîtées** :

- **Boucle 1 — Architecture 3D, Objets & Documentation (`2M8`)** : relie la **hiérarchie de fichiers `.md`** (miroir 1:1 des boîtes de l’architecture globale) au **classeur Excel de pilotage** via la Clé Pivot (**`idClé/Objet`**, `PF-*`), aux **paragraphes documentaires (`2M_DOC_sections_ia`)** et au **Plan du Site (`sitemap-2iam.json`)** ;
- **Boucle 2 — Éléments atomiques `id2IAM / numSeq`, Contrats & Écrans Annotés (`2M6` + `2M8` + `2M9`)** : prolonge la Boucle 1 via le SSOT `"2IAM"` en associant chaque objet à son **couple co-présent `id2IAM / numSeq`** (sans réconciliation préalable), son `type_element` parmi les `19` types neutres, ses propriétés *de facto*, ses **écrans annotés** et ses **captures amont ISO**.

{{figure: doubleBoucle3dEtSousChub | Modélisation en 3D, Double Boucle et positionnement exact de 2IAM en AMONT de CHUB : Boucle 1 (.md, Excel, PDF & Plan du Site 2M8) + Boucle 2 (id2IAM/numSeq, checksum Σ(seq), écrans annotés & captures ISO 2M9), 2IAM appelant CHUB exactement comme l’IHM sous double garde anti-boucle et RBAC propagé. :: Le code hôte existant ne porte que les attributs de séquence 1..N ; CHUB reste l’unique goulet souverain.}}

{{figure: emboitementEtEffetsCollateraux | Plan B — L’emboîtement strict à trois niveaux (Hiérarchie .md ⊃ Clé/Objet PF-* ⊃ ID/Élément 2IAM) et les six effets collatéraux structurels qu’il produit sur la plateforme hôte. :: La hiérarchie des fichiers .md est le miroir exact des boîtes de l’architecture globale ; chaque Clé/Objet englobe ses IDs/Éléments atomiques.}}

| # | Effet collatéral structurel | Mécanisme source (`.md ⊃ Clé/Objet ⊃ ID/Élément`) | Gain concret pour la plateforme |
| :-: | :--- | :--- | :--- |
| **1** | **Modélisation vivante et navigable de l’architecture** | L’arborescence `.md` reflète 1:1 les boîtes du schéma global (Plateforme → Jambe 1 / Jambe 2 / CHUB / Interface / Moteurs) et liste leurs objets (`PF-*`). | Le schéma d’architecture haut niveau (PDF) est branché sans rupture sur le bas niveau réel (`.md` + code). |
| **2** | **Synchronisation certifiée Code ↔ Documentation (fin de la doc morte)** | L’IA codeuse rapproche chaque paragraphe documentaire (`2M_DOC_sections_ia`) de son code exact via les Clés/Objets et `id2IAM / numSeq`. | Élimine le décalage chronique entre documentation et implémentation réelle. |
| **3** | **Standardisation stricte & Codage par Exception** | Chaque élément hérite d’un `type_element` (`19` types) et d’un contrat *de facto* en PG 17 (`2M_TRIG_BEF_valider_detail`). | Zéro dérive silencieuse ; seules les exceptions explicites et motivées (`>= 8 car.`) subsistent. |
| **4** | **Pilotage de masse & revue récursive d’architecture** | La liaison `Excel de pilotage ↔ Hiérarchie .md ↔ Clé/Objet ↔ Code` permet de balayer tout le code de manière structurée. | L’architecte valide ou corrige des symétries et normes de nommage à l’échelle de toute la plateforme. |
| **5** | **Production industrielle de Documentations Techniques « IA-First »** | N’importe quelle IA peut parcourir `.md → Clé/Objet → ID/Élément → Code` pour rédiger des documentations techniques exhaustives. | Tous les scénarios techniques et cas limites sont déroulés avec leurs clés exactes pour le Versant 1. |
| **6** | **Analyse d’impact & maintenance chirurgicale** | La boucle `2M_mapping_pivots` (Table 1) ↔ `2M_elements_detail` (Table 2) ↔ `2M_EXT_3_graphe_360` est navigable dans les deux sens. | Modifier un seul élément (`ID 2IAM`) révèle instantanément l’objet, la boîte `.md` et les paragraphes impactés. |

## Règle éditoriale cible : ancrage granulaire des Clés/Objets **au paragraphe**

Pour accompagner la généralisation à **100 % `ID 2IAM`** sur la plateforme :

- **Limitation d’un bloc en fin de section** : regrouper les Clés/Objets en bloc générique à la fin d’un chapitre oblige l’IA lectrice à deviner quel passage précis correspond à quel objet.
- **Règle cible normative** : chaque **Clé/Objet (`PF-*`)** exacte doit être **attachée directement au paragraphe concerné** (`2M_DOC_sections_ia.cles_pivots`), afin que l’inclusion dans `2M_mapping_pivots` ouvre immédiatement accès à tous ses éléments atomiques `id2IAM / numSeq` sans réécrire la documentation.

## Continuité d’intermédiaire (`GIAM V6 · C.4`) & 5 responsabilités étanches

Dans le cadre de **GIAM V6 (`C.4`)**, `2IAM` assure la continuité de l’intention utilisateur jusqu’à l’état réel de l’application sans brouiller les souverainetés :

{{figure: continuiteCinqActeurs | Chaîne de continuité d’intermédiaire 2IAM v2.0 reliant les 5 responsabilités étanches en parallèle de l’interface humaine. :: Chaque acteur possède un périmètre exclusif et un interdit strict qui garantit la souveraineté métier et la traçabilité.}}

| Acteur | Responsabilité exclusive | Interdit absolu |
| :--- | :--- | :--- |
| **1. Utilisateur** | Exprimer son besoin métier, dialoguer avec l’IA et fixer son cran parmi les **3 crans de latitude**. | Subir une mutation silencieuse hors périmètre autorisé. |
| **2. IA** | **V1** : s’auto-instruire via `2M8` et instruire l’utilisateur ; **V2** : piloter l’interface ou exécuter un **parcours à la volée**. | Inventer un comportement, contourner un droit ou écrire en base. |
| **3. Couche `2IAM`** | Exposer Cartographie 3D (`2M8`), Surface `O(1)` (`2M_EXT_4_surface_execution`), Preuve `100 % ISO` (`2M9`) et audit (`2M10`). | Décider des règles métier hôtes, stocker des intentions privées ou masquer l’IHM. |
| **4. Hôte** | Accueillir `2IAM` en amont de `CHUB`, propager RBAC (`AsyncLocalStorage`), appliquer les **3 crans**, l’anti-boucle (`422`) et `EP_IAM_action_logs`. | Confondre proposition IA et exécution validée ou ouvrir une brèche sous `CHUB`. |
| **5. Moteurs** | Exécuter droits, révisions optimistes, idempotence (`requestKey`), triggers et persistance ACID (`M_`/`F_`/`2M_`). | Accorder un passe-droit à une requête issue de `2IAM`. |
