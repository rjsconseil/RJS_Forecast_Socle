---
titre: Avant de commencer
chapeau: Comment utiliser Mon projet de vie (BPM) au quotidien et comment une IA externe découvre, comprend et pilote l’intégralité de l’application en 100 % ISO grâce à la réconciliation 3D (Documentation ↔ Clés Pivots PF-J1A-* ↔ Séquences 2IAM 1..115 ↔ 91 Demandes CHUB).
---
**Mon projet de vie (`BPM`)** est l’application métier de référence déployée sur la **Jambe 1** de la Plateforme **RJS Forecast** (`:3410`, route `/mon-projet-de-vie`). Elle rassemble dans un seul espace cohérent le suivi quotidien de trésorerie, le budget mensuel récurrent, les plafonds par poste, le calendrier budgétaire, les tâches, les projets de la vie, la clôture séquentielle de cycle et la projection patrimoniale de long terme.

Depuis la greffe complète en **Anneau 1 pur** du protocole **`2IAM` (`v2.0.0`)** sur l’ensemble des **`18` écrans** (`27` fichiers Angular, `105` attributs de séquence pure `1..94`, **`0` identifiant long** en source) et le peuplement du projet **`forecast-bpm`** dans le schéma PostgreSQL 17 **`"2IAM"`** (**`115` séquences actives `1..115`**, `Σ(seq) = 6 670`, **`43` contrats `CHUB` documentés** sur les **`91` demandes `CHUB` BPM**), BPM est intégralement pilotable par une IA externe via le **Service Autonome `2IAM` hors-jambe (`:3430`)** : `:3400 → :3430 → :3400 → :3410`, sous verrou **`protocole.iso_strict = true`** et sans aucune dépendance à la Jambe 2.

## Carte complète des liens de référence du dossier BPM & `2IAM`

Ce manuel PDF (`RJSF-BPM-01`) appartient à une **chaîne documentaire et technique 3D sans rupture**, dans laquelle chaque document et chaque artefact machine renvoie aux mêmes clés de pivot (`PF-J1A-*`) et aux mêmes couples `id2IAM / numSeq` :

| Couche / Axe 3D | Artefact canonique sur le dépôt | Rôle exact |
| :--- | :--- | :--- |
| **Axe X · PDF Officiel** | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` | Le présent manuel complet Utilisateur, Métier & Protocole `2IAM` (sources `99_Sources/rjsf-bpm-01/`, récapitulatif structuré `Pivot → ID 2IAM + Séq. → CHUB` + index) |
| **Axe X · Portail & MD 3D** | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/00_INDEX_BPM_ET_LIENS_3D.md` & `MANUEL-BPM-IA-FIRST-3D.md` | Portail cliquable de tous les artefacts BPM + Manuel Markdown indexé dans `"2IAM"."2M_DOC_sections_ia"` |
| **Axe X · Règles sources** | `docs/MON-PROJET-DE-VIE.md`, `docs/COMPTABILITE-PROJET-DE-VIE.md`, `docs/FINANCEMENT-PROJETS.md` | Référentiels des règles métier, comptables et de financement de projets |
| **Axe Y · Inventaire `PF-*`** | `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md` | Inventaire exhaustif des **`1 394` objets BPM** (`228` fichiers) ancrés par leurs Clés Pivots `PF-J1A-*` + récapitulatif structuré `Pivot → ID 2IAM + Séq. → CHUB` |
| **Axe Y · Pilotage Global** | `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` | Classeur maître `18` onglets (BLEU/VERT) reliant chaque Clé Pivot `PF-*` aux `.md` d’architecture et aux PDFs officiels |
| **Axe Z · Excel `2IAM` BPM** | `docs/Documentation_Officielle/98_Travail/2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx` | Classeur `6` onglets BLEU/VERT de pilotage des `115` séquences BPM (`Σ = 6 670`), `18` écrans, **vue structurée Pivot → ID 2IAM + Séq. → CHUB**, `43` contrats CHUB et `8` parcours |
| **Axe Z · JSON & Lockfile** | `api/data/2iam/mon-projet-de-vie.manuel-2iam.json`, `api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json`, `api/data/2iam/2iam-mapping-bpm.lock.json` | Manuel vivant RAM (`CHUB.2IAM.MANUEL.LIRE`), Pool IDs (`CHUB.2IAM.IDS.POOL.LIRE`), Catalogue (`bpm.catalogue-2iam.json`) et Lockfile déterministe `0..115` |
| **Architecture & Protocole** | `RJSF-DA-00`, `RJSF-DA-01`, `RJSF-J2-2M-01..04 (v0.3)`, `2IAM-01` & `2IAM-FC-01 (v0.2)`, `RJSF-MA-01` | Vision Bi-Jambe, architecture Jambe 1, Moteur `2M_` (`:3430`) et Moteur Autonome de Financement (`:3440`) |

## Conventions de lecture de ce manuel

Tout au long des chapitres, chaque écran, bouton, champ ou demande serveur est ancré de façon **inline** par trois marqueurs standardisés, tous vérifiés contre le code source (`demandes.mjs` et `bpm.catalogue-2iam.json`) :
1. **Sa Clé Pivot `PF-J1A-XXXX`** (ex. `PF-J1A-0537` pour l’écran *Objectifs datés*, `PF-J1A-0112` pour la demande `CHUB.OBJECTIFS.CREER`) : point de jonction universel entre le classeur Excel de pilotage, les fichiers `.md` d’inventaire et la documentation PDF ;
2. **Son couple `id2IAM / numSeq`** (ex. `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE / #37`) : la séquence entière (`37`) est le seul attribut gravé dans le code Angular Anneau 1 (`rjs2iam="37"`), tandis que l’identifiant long n’existe que dans le schéma SSOT `"2IAM"` et le *Shadow Workspace* ;
3. **Sa demande `CHUB.*` et son schéma `entree`** (ex. `CHUB.OBJECTIFS.CREER` avec `{ label, type, date, targetToday, requestKey }`) : contrat amont exact vérifié 100 % ISO entre l’IHM Angular et le protocole `2IAM`.
