---
titre: Cadre GIAM V6 et mouvement bidirectionnel
chapeau: Définition formelle du cadre (Frame) GIAM Forecast selon GIAM V6 (E.2–E.3) et de sa boucle récursive avec le réel.
image: Descente d’héritage (GIAM V6 → GIAM Forecast → RJS Forecast) et remontée d’expérience du réel vers la méthode.
---
## Définition du Cadre (*Frame*) `GIAM Forecast` selon GIAM V6 (`E.2`)

Conformément au protocole de création de méthode spécialisée de **GIAM V6 (`E.2`–`E.3`)**, le cadre **`GIAM Forecast`** déclare explicitement ses cinq frontières constitutives :

| Élément du *Frame* GIAM V6 | Déclaration normative pour `GIAM Forecast` (Méthode SI DSI) |
| --- | --- |
| **1. Nature, finalité & cadre parent** | Méthode d’architecture des Systèmes d’Information modulaires pour DSI, héritant directement du manuel de base **GIAM V6** (familles `Platform` + `Software` + `Technical System`). |
| **2. Classe de cas & limite de portée** | Plateformes applicatives multi-domaines à forte exigence d’intégrité de données, d’isolation des pannes, d’auto-exploitation et de passage à l’échelle progressif (de la PME au SI multi-cellules). *Hors périmètre* : temps réel embarqué matériel, calcul scientifique pur sans modèle métier persistant. |
| **3. Invariants hérités & contrats** | Les **12 principes de GIAM V6** (à commencer par le *Juste Niveau de Précision*), les **3 Faces**, la **Loi de Distance**, les **4 contrôles du *Living Mirror* (`D.5`)** et la **Continuité d’intermédiaire (`C.4`)**. |
| **4. Propriétés visées & critères du réel** | Maintenabilité à long terme, absence de dérive horizontale, isolation réelle des pannes entre métier et exploitation, réplicabilité par moules vivants, autonomie d’une DSI sans dépendance à la mémoire du fondateur. |
| **5. Décisions laissées ouvertes à la DSI** | Choix des applications métier déployées sur la Jambe 1 nue, rythme des livraisons, dimensionnement du nombre de cellules utilisateurs, activation optionnelle de `2IAM`, gouvernance organisationnelle propre à chaque DSI. |

## La boucle bidirectionnelle (mouvement descendant + mouvement ascendant)

GIAM V6 (`B.2`, `H.1`) insiste sur un point essentiel : la relation entre une méthode et son incarnation n’est jamais à sens unique. Historiquement, RJS Forecast est né de besoins concrets (projets, cycles, budget, patrimoine) avant de servir d’objet de référence pour affiner GIAM V6 ; aujourd’hui, **`GIAM Forecast`** formalise le cadre qui guide la suite (`Forge Forecast` et `2IAM Forecast`), dont les preuves terrain remonteront affiner les versions futures.

{{figure: boucleBidirectionnelle | Boucle récursive GIAM V6 ↔ GIAM Forecast ↔ RJS Forecast V2.0 :: La descente transmet les invariants et moules ; la remontée soumet chaque règle à l’Autorité du Réel.}}

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::

## Un seul mécanisme lu selon trois axes (*The Three Faces*)

Au cœur de `GIAM Forecast`, un même niveau hérité partagé produit simultanément les trois propriétés critiques d’un SI de DSI — sans multiplier les cadres contradictoires :

{{figure: troisFacesForecast | Les Trois Faces de GIAM V6 incarnées dans GIAM Forecast :: Cohérence verticale (Face 1), réplication par moules vivants (Face 2) et communication par miroir régie par la Loi de Distance (Face 3).}}
