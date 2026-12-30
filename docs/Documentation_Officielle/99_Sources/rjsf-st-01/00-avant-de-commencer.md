---
titre: Avant de commencer
chapeau: Pourquoi la standardisation commence par le nom des objets avant de descendre vers les variables, et comment ce document guide votre revue du classeur Excel.
---
## Un nom qui dit où vit la pièce

Dans une plateforme qui dépassait déjà **1 115 fichiers**, **8 164 objets/fonctions code** et **2 399 objets SQL live** au 29 décembre 2026 *(enrichie depuis le 30 décembre par `2m_moteur/` `73` fichiers, `shared/moteurs-autonomes/` `4` fichiers et `f_moteur/` `67` fichiers Option 3A)*, un nom ne peut plus être un simple choix local de développeur. En passant en version 3 au niveau **Technologie**, tout identifiant significatif doit porter sa propre adresse topologique.

La démarche suit un ordre descendant strict :

1. **Sommet (`Forecast`)** : le nom global de la plateforme et des technologies transverses/internes nommées grâce à GIAM (`RJSF-ST-03`).
2. **Standardisation du nom des objets** : l’espace de nommage immédiatement inférieur à `Forecast`, qui fixe une fois pour toutes le nom canonique de chaque famille d’objets présente dans les **18 fichiers `.md`**.
3. **Propagation aux variables (1 ou 2 lettres de contexte)** : une fois les objets nommés, chaque variable structurante hérite d’un préfixe court (1 à 2 lettres) qui conserve ce premier niveau de nommage et révèle immédiatement le contexte d’objet dans lequel elle opère.
4. **Granularité saine** : on protège le code de toute lourdeur inutile en sortant les compteurs locaux (`i`) de l’enjeu de contexte, en marquant la hauteur des constantes en MAJUSCULES, et en concentrant la rigueur sur les **variables structurantes** (cycles, moteur de Financement, contrats transverses).

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-MD-01 · GIAM-FC-01** et s’appuie sur la colonne **`Diagnostic Nommage & Langue`** des **17 onglets d’architecture** de `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`PF-IF0-0001..PF-GOU-0343`).
:::
