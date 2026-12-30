---
titre: Avant de commencer
courant: Avant de commencer
chapeau: Ce document est le référentiel unique d’architecture d’ensemble couvrant l’intégralité de la Suite d’Outils d’Exploitation sur la Jambe 2 (v0.1) : symétrie Bi-Jambe, standard `EP_<TRIGRAMME>_*`, découpage 1 N3 par outil et matrice des flux.
---
## Objet et portée unique de `RJSF-J2-EP-01`

Jusqu’en V2.0, les spécifications de la Jambe 2 étaient réparties entre le dossier d’architecture (`RJSF-DA-02`), le protocole d’échange (`RJSF-DE-03`), le catalogue général et dix fiches individuelles (`OUT-*`). Dans la nouvelle base intermédiaire **`04_Forecast_Exploitation_v0.1/`**, **`RJSF-J2-EP-01`** rassemble en **un document unique de référence** toute l’architecture transversale de la **Suite d’Outils d’Exploitation** :

- la **symétrie du socle entre Jambe 1 et Jambe 2** (même Moteur `M_`, même enveloppe `m_shell`, `8` modules socle filtrés via `filtrerModulesJambe2()`) au sein de la topologie **Bi-CHUB 4/4** (`:3410` Jambe 1, `:3420` Jambe 2, `:3430` Pivot Autonome `2IAM`, `:3440` Pivot Autonome Financement Option 3A détaché de la Jambe 2) ;
- le **standard de nommage unifié `EP_<TRIGRAMME>_*` (SQL) et `ep_<trig>_*` (JS/TS)** appliqué dans PostgreSQL 17 sur l’ensemble des **12 trigrammes N3**, **37 tables `"Operations"`** (`35` OM + `2` séquences SQL, `0` table `2M_*`), **12 tables résultats `EP_res_<TRIG>_*`** et **12 lectures nommées `ep<Trig>*`** ;
- le **découpage cible en `1` application N3 par outil d’exploitation**, regroupés fonctionnellement par famille, sous la discipline stricte **`1 Ligne de Service = 1 N2`** et **`1 seul N2 transverse *-sync` par famille** ;
- la **matrice complète des flux inter-outils** et la **table de renvoi officielle vers les 9 fiches individuelles `RJSF-J2-EP-02` à `RJSF-J2-EP-10`**.

## Articulation avec les autres documents de `04_Forecast_Exploitation_v0.1/`

| Document | Périmètre couvert |
| :--- | :--- |
| **`RJSF-J2-2M-01` à `2M-04`** | Pilier 1 : Technologie **`2IAM`** et Pivot Autonome **`2M_`** (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`, 10 organes, 18 pistons `2M_EXT_*`) |
| **`RJSF-J2-EP-00`** | Pilier 2 · Famille 0 : Outil maître de **Gestion du Programme (`PRG_*`, hors `EP_`) & Ticketing Unifié (`EP_TCK_*`)** |
| **`RJSF-J2-EP-01`** *(ce document)* | Pilier 2 · Vue d’Ensemble : **Architecture d’ensemble de toute la Suite d’Outils d’Exploitation** |
| **`RJSF-J2-EP-02` à `EP-10`** | Pilier 2 · Fiches individuelles : les **9 outils spécialisés** (`EP-02` `EP_EXP`, `EP-03` `EP_INS`, `EP-04` `EP_DST`, `EP-05` `EP_MCO`, `EP-06` `EP_INC`, `EP-07` `EP_SUP`, `EP-08` `EP_PRF`, `EP-09` `EP_OUT`/`EP_NTF`, `EP-10` `EP_FRG` Forge) |
