---
titre: Découpage en 1 N3 par outil regroupés par famille
courant: Découpage 1 N3 par Outil
chapeau: Comment la Suite d’Outils d’Exploitation passe du conteneur historique exp vers un découpage industriel en 1 application N3 autonome par outil, regroupés fonctionnellement en familles cohérentes sur la Jambe 2.
image: une constellation ordonnée d’applications N3 autonomes regroupées par famille au-dessus d’un bassin N2 normé
pieces: `programme`, `exp`, `forge`, `EP_EXP_*`, `EP_INS_*`, `EP_DST_*`, `EP_MCO_*`, `EP_INC_*`, `EP_SUP_*`, `EP_PRF_*`, `EP_OUT_*`, `EP_NTF_*`
---
## Principe structurant : `1` application N3 par outil d’exploitation

En V1/V2 initiale, les modules techniques d’exploitation ont été amorcés dans une application N3 modulaire unique `exp` (`api/src/modules/exp/`, **`58` demandes `CHUB.EXP.*`** : `44` base + `8` P3 + `1` maintenance v2 + `3` MCO v2 + `2` supervision v2) afin de prouver rapidement le fonctionnement de bout en bout sur le Moteur `#2`. L’architecture cible formalisée pour la fin de V2 (bootstrap par **Forge Forecast**, palier `2.5–2.6` de `RJSF-ST-02`) et consolidée en V3 repose sur un principe net :

> **1 outil d’exploitation = 1 application N3 autonome**, regroupée fonctionnellement dans sa famille de rattachement, avec son propre trigramme, ses propres écrans `Cadre 1` MPV, son propre jeu d’identifiants `2IAM` et ses propres lignes N2 dédiées.

Ce découpage garantit quatre bénéfices immédiats :
1. **Déploiement et cycle de vie indépendants** : chaque outil évolue de `L0_concept` à `L4_eprouve_officiel` dans `EP_OUT_tool_states` sans bloquer les autres outils de sa famille ;
2. **Empreinte `2IAM` lisible et non ambiguë** : chaque application N3 possède son propre espace `<N3><TRIG>` dans `2M_elements_detail` ;
3. **Isolation des pannes et des droits RBAC** : un incident ou une mise à jour d’un outil de Supervision n’affecte jamais l’outil d’Installation ni l’outil MCO ;
4. **Génération industrielle par Forge Forecast** : le bootstrap 100 % structurel par Forge Forecast devient l’épreuve de validation définitive de l’atelier avant l’entrée en V3.

{{figure: cartographieFamillesN3N2 | Cartographie d’ensemble de la Suite d’Outils d’Exploitation sur la Jambe 2 :: Regroupement fonctionnel des applications N3 par famille au-dessus du Pool N2 #1, des synchroniseurs uniques `*-sync` et du bassin Forge / `2IAM`.}}

## Regroupement fonctionnel par famille sur la Jambe 2

L’ensemble des outils de la Jambe 2 s’organise en **six ensembles fonctionnels complémentaires** (les 4 familles opérationnelles `0` à `3`, la couche transverse Exploitation et l’Atelier industriel Forge + `2IAM`) :

| Ensemble / Famille | Trigrammes SQL | Applications N3 & Outils rattachés | Mission fonctionnelle clé |
| :--- | :--- | :--- | :--- |
| **Famille 0 · Programme & Ticketing** | **`PRG_*`** *(hors `EP_`)* + **`EP_TCK_*`** | **`RJSF-J2-EP-00`** (`programme` · `PRG-00`) | Conduite de programme, Gantt/charge, risques 5×5, Porte 8/8 `C1..C8`, ADR, Ticketing unifié et auto-évolution |
| **Famille 1 · Maintenance & Déploiement** | **`EP_EXP_*`**, **`EP_INS_*`**, **`EP_DST_*`** | **`RJSF-J2-EP-02`** (`EP_EXP`), **`RJSF-J2-EP-03`** (`EP_INS`), **`RJSF-J2-EP-04`** (`EP_DST`) | Socle Parc multi-instances & manifestes `forecast-instance.yaml`, installation/déploiement/réception, catalogue & distribution paquets `.rjs-app.tgz` |
| **Famille 2 · Maintien en Condition Opérationnelle (MCO)** | **`EP_MCO_*`**, **`EP_INC_*`** *(+ `EP_TCK_*` / `PRG_kb_*`)* | **`RJSF-J2-EP-05`** (`EP_MCO`), **`RJSF-J2-EP-06`** (`EP_INC`) | Nuits vérifiées, preuve 3-2-1, rituels, rotation de secrets, ordonnanceur Cron liste blanche, incidents, 12 runbooks `I-01..I-12` et Game Day PRA |
| **Famille 3 · Supervision, Disponibilité & Performances** | **`EP_SUP_*`**, **`EP_PRF_*`** | **`RJSF-J2-EP-07`** (`EP_SUP`), **`RJSF-J2-EP-08`** (`EP_PRF`) | 29 métriques Prometheus/MCO, 12 alertes SQL, 5 sondes synthétiques, disponibilité (`/exploitation/disponibilite`) & Error Budget SLO, baselines PG 17 MVCC et simulateur T1–T4 |
| **Transverse Exploitation** | **`EP_OUT_*`**, **`EP_NTF_*`** | **`RJSF-J2-EP-09`** (`EP_OUT` & `EP_NTF`, porté par Pool N2 #1) | Zone d’échange Pivot 360° (`EP_OUT_tool_states`), portail unifié (`EP_OUT_tools`), alerting externe HMAC (`EP_NTF_*`), RBAC et `Cmd+K` |
| **Atelier Industriel (`Forge` + `2IAM`)** | **`EP_FID_*`**, **`EP_IAM_*`** + **`"2IAM"."2M_*"`** | **`RJSF-J2-EP-10`** (`EP_FRG` · `forge` `N3FRG`, `24 CHUB.DEV.*`) + **Pivot Autonome `2IAM` `:3430`** (`13 CHUB.2IAM.*`) | Génération et validation des N3/N2/CHUB/IDs (`94` Forge), Console CHUB 4 colonnes, contrats *de facto* & codage par exception (`31` tables `"2IAM"`), boucle 360° `PF-* ↔ 2IAM` |

## Cohabitation maîtrisée pendant la transition V2 → V3

Pour ne jamais interrompre l’exploitation quotidienne pendant la bascule vers `1` N3 par outil :
- **Existant opérationnel V2** : le conteneur `exp` expose déjà **`58` demandes `CHUB.EXP.*`** couvrant les lots P1, P2 et P3 (`core`, `install`, `mco`, `incidents`, `supervision`, `perf`, `distrib`), avec 100 % de ses **37 tables `"Operations"`** déjà migrées sous **`EP_<TRIG>_*`** ;
- **Trajectoire V2.5 → V2.6 (`Forge Forecast`)** : chaque famille est générée en applications N3 distinctes consommant exactement les mêmes tables `EP_<TRIG>_*`, les mêmes 12 lectures `ep<Trig>*` et le même Pool N2 #1 — zéro rupture de schéma PostgreSQL ni perte de données ;
- **Cap V3** : chaque outil spécialisé atteint la même profondeur fonctionnelle, ergonomique (`Cadre 1` MPV) et `2IAM` que *Mon projet de vie* sur la Jambe 1.
