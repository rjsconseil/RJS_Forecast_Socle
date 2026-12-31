---
titre: La pyramide documentaire complète — Boussole de lecture
courant: Pyramide documentaire et boussole
chapeau: Comment s’emboîtent les quatre étages de la documentation RJS Forecast — du présent Document Chapeau jusqu’aux manuels d’exploitation et fiches par outil — pour toujours ouvrir immédiatement le bon document.
image: la pyramide complète de la documentation en quatre niveaux, reliant la vision démonstrative (Niveau 0) aux deux Bibles (Niveau 1), aux manuels/spécifications (Niveau 2) et aux fiches terrain (Niveau 3)
detail: Tout le corpus officiel dans `docs/Documentation_Officielle/` ; tout l’atelier exploitation dans `docs/Documentation_Exploitation/` et `docs/Documentation_Outils/`
---
## Architecture de la documentation (Niveaux 0 à 3)

{{figure: pyramide-documentaire-complete | Pyramide documentaire complète de la plateforme RJS Forecast sur quatre niveaux de profondeur. :: Chaque niveau répond à un besoin distinct : démontrer (Niveau 0), expliquer l’architecture de chaque jambe (Niveau 1), spécifier les moteurs et contrats (Niveau 2), guider l’exploitation quotidienne (Niveau 3).}}

## Boussole immédiate : quel document ouvrir dans `docs/Documentation_Officielle/` ?

Depuis la **V2.0**, l’intégralité du corpus vivant réside dans **`docs/Documentation_Officielle/`** (**53 PDF uniques**, zéro doublon interne), organisé autour des piliers **`01_Methodes_et_Technologies/`**, **`02_Architecture/`** (`9` PDF), **`03_Operationnel/`** (`18` PDF), **`04_Forecast_Exploitation_v0.1/`** (`15` PDF : technologie `2IAM` + Suite Outils Exploitation `RJSF-J2-EP-00..10`), **`98_Travail/`** (`7` PDF : GIAM, 2IAM, Forge, BPM) + **`4` PDF Stratégie V2→V3** à la racine (`RJSF-ST-00..03`) et **`99_Sources/`** :

| Besoin précis | Document à ouvrir | Emplacement dans `Documentation_Officielle/` |
|---|---|---|
| Cartographie maître (53 PDF, versions, dates, empreintes SHA-256) | **`00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx`** | Racine (`/`) |
| Stratégie de bascule V2 → V3 (nommage, paliers, mapping `PF-*` ↔ `2IAM`) | **`RJSF-ST-00`** à **`RJSF-ST-03`** (`4` PDF) | Racine (`/`) |
| Présenter la plateforme globale (Bi-CHUB 4/4, Pivots `:3430`/`:3440`, Cellules) | **`RJSF-DA-00`** (`v1.2`, *ce Chapeau*) | `02_Architecture/` |
| Référence interne des moteurs `M_` et `F_` + Guide Développeur `app:creer` | **`RJSF-MR-01`** (`v1.2`), **`RJSF-MR-02`** (`v1.2`), **`RJSF-MD-01`** (`v1.1`) scellés | `02_Architecture/1_Socle_et_Moteurs/` |
| Architecture détaillée de la **Jambe 1** (Forecast nue + démos) | **`RJSF-DA-01`** (`v1.1` scellé, *Bible J1*) | `02_Architecture/2_Plateforme_Forecast/` |
| Architecture détaillée de la **Jambe 2** (Exploitation, 14 N2, Forge, 2IAM) | **`RJSF-DA-02`** (`v1.2`, *Bible J2*) | `02_Architecture/3_Plateforme_Forecast_Exploitation/` |
| Spécifications Jambe 2 : Exploitation (`DE-01`), Autonomie JSON (`DE-02`), Pivot (`DE-03`) | **`RJSF-DE-01`**, **`RJSF-DE-02`**, **`RJSF-DE-03`** | `02_Architecture/3_Plateforme_Forecast_Exploitation/` |
| Procédures terrain (`ME-00..03`, `PE-01..02`) & Fiches outils (`OUT-PRG/MNT/MCO/SUP`) | `18` PDF opérationnels (`v2.0`) | `03_Operationnel/` |
| **Technologie 2IAM v2.0** (`RJSF-J2-2M-01..04`) & **Suite Outils `EP_*`** (`RJSF-J2-EP-00..10`) | `15` PDF intermédiaires (`v0.1`/`v0.3`) | `04_Forecast_Exploitation_v0.1/` |
| **Méthode `GIAM`**, **`2IAM`**, **`Forge Forecast`** & **Manuel BPM (`RJSF-BPM-01`)** | **`GIAM-FC-01`**, **`2IAM-01/FC-01/02`**, **`RJSF-DEV-01/02`**, **`RJSF-BPM-01`** (`7` PDF) | `98_Travail/` |

:::retenir
Vous avez désormais devant vous **l’édifice méthodologique, architectural et opérationnel complet de RJS Forecast V2.0** : les actifs transverses (`GIAM Forecast`, `2IAM` `:3430`), l’incarnation bi-jambe (`RJSF-DA-00`, `DA-01`, `DA-02`, moteurs `M_`/`F_` `:3440`), l’exploitation outillée (`03_Operationnel/` & `04_Forecast_Exploitation_v0.1/`) et l’usine de construction (`Forge Forecast`).
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-IF1-0001..PF-IF1-0055` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J1I-0001..PF-J1I-0001` | **Jambe 1 · Instance CHUB #1 (serveur-jambe1.mj…** | `03a_J1_CHUB_Instance` |
| `PF-J1A-0001..PF-J1A-2309` | **Jambe 1 · Applications N3 de Démonstration** | `03b_J1_Apps_N3_Demo` |
| `PF-J1N-0001..PF-J1N-0796` | **Jambe 1 · Socle N0–N2 & Middlewares N2 Histor…** | `03c_J1_Socle_N0_N2` |
| `PF-J1S-0001..PF-J1S-0803` | **Jambe 1 · Enveloppe m_shell (Bootstrap, Régla…** | `03d_J1_m_shell` |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (M_ #1 · Schéma PostgreSQL…** | `03e_J1_Moteur1_public` |
| `PF-J2I-0001..PF-J2I-0003` | **Jambe 2 · Instance CHUB #2 & Projecteur SSO Z…** | `04a_J2_CHUB_Instance_SSO` |
| `PF-J2A-0001..PF-J2A-0908` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1055` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1093` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1978` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0358` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-J1I-0001` | `serveur-jambe1.mjs` | `03a_J1_CHUB_Instance` |
