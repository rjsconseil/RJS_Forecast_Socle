---
titre: La Table des 12 Lois de GIAM Forecast
chapeau: L’ensemble des principes directeurs d’un SI de DSI organisé en quatre axes cohérents, directement dérivés de GIAM V6.
---
Pour supprimer toute dispersion conceptuelle et permettre à une DSI comme à une IA de maîtriser la méthode en une lecture, **`GIAM Forecast`** synthétise **tous** les principes de plateforme en **douze lois numérotées (`L1` à `L12`)**, groupées selon les quatre axes de **GIAM V6**.

## Axe I — Cohérence Verticale (Face 1 · Descente sans dérive)

1. **Loi `L1` — Niveau Englobant et Sens Unique** *(GIAM V6 : Niveau englobant + Héritage)* : chaque strate d’un SI hérite du cadre qui la porte (`Stockage ACID → Moteur → Socle N0/N1 → Middlewares N2 → Applications N3 → Goulet Contractuel → Habitacle`) et ne peut jamais inverser le sens de dépendance (`P1`).
2. **Loi `L2` — Juste Niveau d’Ancrage et de Précision** *(GIAM V6 : Principe 1 — Juste Niveau de Précision `A.2`)* : chaque règle vit au niveau le plus englobant où son sens complet et ses conditions sont garantis (les invariants, transitions d’états et calculs en base relationnelle ; la logique métier réutilisable en `N2` ; l’assemblage en `N3`), en évitant à la fois la sous-spécification (qui force chaque équipe à réinventer) et la sur-spécification (qui confisque la liberté métier de la DSI).
3. **Loi `L3` — Souveraineté d’Écriture et Cloisonnement** *(GIAM V6 : Non-dérive)* : une donnée n’est écrite que par son module propriétaire unique (`P2`) et uniquement dans la partition de son contexte autorisé (`P5` / `userId`).
4. **Loi `L4` — Déclinaison Pure des Couches** *(GIAM V6 : Déclinaison + Spécialisation + Modularité)* : chaque couche ne produit que des objets compatibles avec sa nature (`N2` transverses vs métier sans couplage latéral `P6` ; Zone Tampon traduisant l’état ; composants d’affichage limités à la présentation pure sans texte ni calcul en dur).

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-J1N-0001..PF-J1N-0796` (03c_J1_Socle_N0_N2) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `01a_IFACE_Cadre0`, `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Axe II — Réplication par Moules Vivants (Face 2 · Scalabilité)

5. **Loi `L5` — Discipline du Moule Vivant (*Living Mirror*)** *(GIAM V6 : Moule réutilisable + `D.5`)* : on ne réplique jamais une brique par copier-coller latéral (*counterfeit*) ; toute variante hérite d’une source autoritative maintenue (`M_`, `CHUB`, socle `N0–N2` greffé par projection, cadres `Poupées Russes`).
6. **Loi `L6` — Réplication Fonctionnelle et Cellulaire** *(GIAM V6 : Multi-échelle + Réplication)* : un même moule d’instance serveur + base relationnelle permet indifféremment le **sharding fonctionnel** (Jambe 1 Métier DSI vs Jambe 2 Auto-Exploitation, avec isolation totale des pannes) et le **sharding cellulaire par lots d’utilisateurs** (paquets pré-provisionnés de `1 000`, `10 000` ou `100 000` utilisateurs ou tenants DSI dédiés).
7. **Loi `L7` — Ascension et Promotion en Moule** *(GIAM V6 : `D.2` + Cycle récursif `F.3`)* : tout assemblage éprouvé par le réel peut se promouvoir en moule réutilisable — qu’il s’agisse d’un **Blueprint d’usine** (`Forge Forecast`) ou d’un **parcours guidé IA-First** documenté sur la modélisation 3D (`2IAM` v2.0.0, sans catalogue de Modes stocké ni Bassine).

:::detail Clés Pivots `PF-*` (section)
`PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-J1N-0001..PF-J1N-0796` (03c_J1_Socle_N0_N2) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `03c_J1_Socle_N0_N2`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Axe III — Communication par Miroir et Loi de Distance (Face 3 · Interopérabilité)

8. **Loi `L8` — Goulet Miroir Unique** *(GIAM V6 : Interopérabilité par construction + Continuité `C.4`)* : le monde au-dessus (interfaces humaines, clients, agents IA) et le monde en dessous (moteurs, jambes, cellules) ne communiquent qu’à travers un **unique goulet contractuel** (`CHUB` + topologie déclarative JSON) vérifié en continu.
9. **Loi `L9` — Distance Maîtrisée et Interfaçage Explicite** *(GIAM V6 : Loi de Distance `D.4`)* :
   - *Ancêtre proche (même moule moteur)* → interopérabilité conçue à coût quasi nul (groupes applicatifs signés `M_app_groups`, SSO zéro-secret inter-jambes, entonnoir unique `*-sync` vers table pivot) ;
   - *Lignées indépendantes (boîtes noires hermétiques **`M_` ≠ `F_` ≠ `2M_`**)* → zéro mutualisation cachée, échange exclusif par contrat explicite et borné : **Moteur de Financement `F_`** en **Option 3A hermétique** (`:3440`, `0` dépendance `pg_depend` cross-schéma, boîtes d’entrée `F_*` → `6` tables `F_res_*`, **détaché de la Jambe 2**, `prefixeJambe2 = null`) et **Moteur `2IAM` `2M_`** hors-jambe (`:3430`, schéma `"2IAM"`), tous deux exposés sur le **Pivot `rjs-moteur-autonome-v1`**.
10. **Loi `L10` — Continuité Humain–Machine** *(GIAM V6 : Continuité `C.4`)* : un SI moderne expose la même vérité métier et les mêmes droits simultanément à l’humain (libellés éditables et localisés) et à la machine/IA (protocole stable **`2IAM`**), sans contournement ni double logique.

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J1M-0575` · `PF-J2M-0632`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Axe IV — Falsification, Réel et Liberté du Créateur (Pérennité)

11. **Loi `L11` — Double Évaluation (Conformité CI et Autorité du Réel)** *(GIAM V6 : Part G `G.1`–`G.3`)* : toute loi du cadre est protégée par une vérification mécanique de **conformité** (portes CI, contrats, gel SHA-256), mais sa valeur ultime reste jugée par **l’Autorité du Réel** (exploitation effective, pannes vécues, opérateurs indépendants).
12. **Loi `L12` — Liberté du Créateur et Plateforme Nue** *(GIAM V6 : Creator Focus + Manuel)* : la méthode, les manuels, les portes CI et l’atelier (`Forge Forecast`) portent la charge de cohérence afin que le créateur — comme la DSI cliente recevant la **Plateforme Nue** — consacre son énergie à l’intention métier et non à la surveillance manuelle de la plomberie.

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::
