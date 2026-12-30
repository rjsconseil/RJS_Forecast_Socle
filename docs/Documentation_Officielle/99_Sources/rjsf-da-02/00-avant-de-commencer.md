---
titre: Avant de commencer
courant: Avant de commencer
chapeau: Ce que couvre cette Bible de la Plateforme Forecast d’Exploitation (Jambe 2), comment elle s’articule en miroir avec RJSF-DA-01 (Jambe 1) sous le Document Chapeau RJSF-DA-00 et dans quel ordre la lire.
---
## Place de ce document dans la pyramide documentaire

La documentation de la plateforme RJS Forecast s’organise en **trois étages hiérarchiques** où chaque document a un rôle précis et sans recouvrement :

| Étage | Document(s) | Rôle souverain |
|---|---|---|
| **Niveau 0 · Chapeau** | **`RJSF-DA-00`** *(Vision & Architecture d’ensemble)* | Document **démonstratif et visuel** présentant la plateforme globale (Bi-CHUB 4/4 : Jambe 1 `:3410`, Jambe 2 `:3420`, Pivots Autonomes `2IAM` `:3430` & `F_` `:3440`) en long, en large et en travers par l’image. |
| **Niveau 1 · Les deux Bibles** | **`RJSF-DA-01`** *(Bible Jambe 1 · Officielle)* · **`RJSF-DA-02`** *(ce document · Bible Jambe 2)* | Explication architecturale complète et normative de **chaque jambe** : la Jambe 1 livrée nue + démonstrations (`DA-01`), et la Jambe 2 d’exploitation livrée complète avec tous ses outils et ses lois de communication (`DA-02`). |
| **Niveau 2 · Spécifications & Manuels** | `RJSF-MR-01` (`M_`), `RJSF-MR-02` (`F_`), `RJSF-MD-01` (Dev), `RJSF-DE-01` (Plateforme nue), `RJSF-DE-02` (Autonomie & JSON), `RJSF-DE-03` (Dictionnaire 48 champs & 16 CHUB) | Références techniques détaillées, dictionnaires complets de champs, schémas SQL, catalogues d’API, manuels d’exploitation et fiches par outil. |

## Ce que cette Bible tranche définitivement

`RJSF-DA-02` fait autorité pour tout travail présent ou futur sur la **Plateforme Forecast d’Exploitation (Jambe 2)** :

1. **Un seul outil maître orchestrateur** : `Pilotage_Programme_Core` (`PRG-00`) pilote le programme de création, les évolutions, les bugs (y compris les siens et ceux ouverts par l’IA) et la santé consolidée de tous les outils d’exploitation.
2. **Un outil d’exploitation = une application N3 dédiée** : chaque outil est un module N3 souverain (`signature: 'sig:app:<outil>'`), packagé et livrable indépendamment, **regroupé fonctionnellement par famille dans son groupe natif `M_app_groups`** (`grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`).
3. **Un seul module N2 `transverse` obligatoire par famille (`<famille>-sync`)** : tous les modules N2 `metier` d’une famille convergent vers cet unique transverse, seul habilité à écrire vers la **table de communication pivot `EP_OUT_tool_states`** (`ops-etats-outils`) et à relire les directives descendantes du Programme.
4. **Six sens de communication normés sans zone grise** : toute interaction — Pilotage ↔ Outils, Outil ↔ Outil dans la même famille, Outil ↔ Outil entre deux familles, entre middlewares du Pool #1, entre Angular et CHUB, ou entre Jambe 2 et Jambe 1 — obéit à une règle unique, vérifiée par le moteur `M_` et la CI.

:::retenir
Si tu conçois, spécifies, codes ou audites un outil d’exploitation, un module N2, un module N3 ou une interface de la Jambe 2, **cette Bible (`RJSF-DA-02`) est la loi d’architecture**, et `RJSF-DE-03` en est le cahier des charges technique détaillé.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-MR-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0055` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) (+2 onglets dans `00_INDEX`).
:::
