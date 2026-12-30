---
titre: Avant de commencer
courant: Avant de commencer
chapeau: Ce manuel fonde l’architecture du troisième moteur boîte noire de RJS Forecast : le Moteur 2IAM (2M_), livré en v2.0.0 (73 fichiers, 0 dépendance externe, SSOT PostgreSQL 17 "2IAM") sur le modèle industriel de M_ et F_.
---
## Ce que pose ce manuel (`v0.3` — aligné `2m_moteur/` `v2.0.0`)

Ce document ouvre la série **Technologie `2IAM`** de la **Jambe 2 (Plateforme Forecast d’Exploitation)**, qui partage une symétrie complète avec la Jambe 1 sur le socle (`M_`, `m_shell`, `F_`, `CHUB`) tout en portant les deux richesses propres à l’exploitation :

1. **La technologie `2IAM`** et son **Moteur autonome `2M_`** (`2m_moteur/`, paquet `@2iam/moteur`, version livrée **`2.0.0`**, empreinte **`v2.0.0+8f16939ff3c5`**), documentés par la quadrilogie officielle **`RJSF-J2-2M-01` à `RJSF-J2-2M-04`** (tous synchronisés en **`v0.3`**) ;
2. **La Suite d’Outils d’Exploitation** (`PRG_*` pour le programme et le ticketing `EP_TCK_*`, et `EP_<TRIG>_*` pour les outils spécialisés, couverts par `RJSF-J2-EP-00` à `EP-10`).

La version **`0.3`** reflète avec **0 % d’écart** le moteur **`2m_moteur/` `v2.0.0`** livré aux Lots 1 à 4 : schéma PostgreSQL 17 unique **`"2IAM"`** (SSOT, exact miroir de `"Financement"`, `31` tables), Partie II purifiée en **1 organe = 1 pilier pur** (`2M6` à `2M10`), **18 pistons SQL** (`8` prises étage 0 + `10` pistons étages 1 à 6) et retrait définitif hors protocole de la Bassine et du catalogue de Modes stocké.

## Étymologie officielle de `2IAM` et du préfixe `2M_`

- **`2IAM`** signifie **Interface IA Machine** : le sigle regroupe volontairement les deux `I` d’*Interface* et d’*IA* en **`2I`**, tout en conservant le terme **`IA`** visible au cœur de `2IAM`.
- Par continuité directe, le préfixe top-level **`2M_`** du Moteur `2IAM` conserve les deux caractères extérieurs qui encadrent `IA` (`2`…`M`), tout en respectant la **règle universelle des préfixes top-level en 2 caractères** des moteurs et applications N3 de Forecast (`M_`, `F_`, `EP_`, `2M_`).
- **Règle d’extension des modules** : **`2M_*`** désigne le **noyau du Moteur `2IAM`** ; **tout module reposant sur le Moteur `2IAM`** porte le préfixe **`2M_<TRIGRAMME>_*`** (trigramme 3 lettres majuscules hors sortes SQL réservées, ex. `2M_DOC_sections_ia` dans `2M8`, ou `2M_FID_*` pour un module satellite).

## Comment lire ce manuel et la quadrilogie `2M` (`v0.3`)

Calqué sur **`RJSF-MR-01`** (`M_`) et **`RJSF-MR-02`** (`F_`), **`RJSF-J2-2M-01`** se déroule en quatre parties : **Partie I** (filiation `M_ → F_ → 2M_`, protocole pur `v2.0.0`, 2 couches / 10 organes et grammaire `2M_*`) ; **Partie II** (anatomie des 10 organes `2M1–2M5` et `2M6–2M10`) ; **Partie III** (transmission : 18 pistons SQL `2M_EXT_{0-9}_` et 8 familles JS `2M_EXT_{A-Z}_`) ; **Partie IV** (parcours bout-en-bout, contrôle statique `2m_control.mjs` et banc PG 17).

Les trois manuels compagnons en **`v0.3`** couvrent le modèle SSOT `"2IAM"` (**`RJSF-J2-2M-02`**), le protocole Deux Versants & preuve `100 % ISO` (**`RJSF-J2-2M-03`**) et l’intégration Forecast Anneau 1 / `13` `CHUB.2IAM.*` / Bi-CHUB / Forge (**`RJSF-J2-2M-04`**).
