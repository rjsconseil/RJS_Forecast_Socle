---
titre: Contrats CHUB et critère de validation ultime V2 → V3
chapeau: Inventaire complet des 37 demandes CHUB (`24 CHUB.DEV.*` et `13 CHUB.2IAM.*`) et protocole de validation finale de Forge Forecast avant la bascule V3.
pieces: EP_FID_ids, EP_IAM_action_logs
---

## Catalogue complet des demandes CHUB (`CHUB.DEV.*` & `CHUB.2IAM.*`)

L’atelier expose **24 demandes `CHUB.DEV.*`** (`api/src/modules/forge/demandes.mjs`) sur **CHUB `#2`** et s’appuie sur **13 demandes transverses `CHUB.2IAM.*`** (`ops-2iam`, dont **8** routées directement par le dispatcheur Bi-CHUB vers le **Pivot Autonome `2IAM` `:3430`** via `pont-moteur-2iam.mjs`) :

| Ligne / Domaine | Demandes CHUB exposées | Effet / Garde-fou |
| --- | --- | --- |
| **Ligne #1 `FAP`** (Apps N3) | `VUE.LIRE`, `APPS.LISTER`, `APPS.DETAIL`, `APPS.SIMULER`, `APPS.CREER`, `APPS.MODIFIER`, `MANUEL_2IAM.LIRE`, `LOGS_2IAM.LIRE` | `SIMULER` (`apercu`), `CREER` (idempotent), audit Gel J1 |
| **Ligne #2 `FLG`** (Lignes N2) | `TRANSVERSES.LISTER`, `LIGNES.SIMULER`, `LIGNES.APPLIQUER`, `CONFORMITE.VERIFIER` | Loi R1 `1:1`, budget perf transverses |
| **Ligne #3 `FID`** (IDs 2IAM) | `IDS.LISTER`, `IDS.GENERER`, `IDS.CATALOGUER_FORGE`, `IDS.SYNCHRONISER_JSON`, `IDS.STATUT` | Trigger SQL `sync = 0`, bascule `0 → 1` après disque |
| **Ligne #4 `FMI`** (MAJ Code) | `MAJ_IDS.REINITIALISER_SEQUENCES`, `MAJ_IDS.SIMULER`, `MAJ_IDS.APPLIQUER`, `MAJ_IDS.VERIFIER_COHERENCE` | Remplacement mono-passe + certification `VCI` |
| **Ligne #5 `FCH`** (Console CHUB) | `CHUB.DEV.CHUB.PARAMETRES.LIRE`, `CHUB.DEV.CHUB.PARAMETRES.SIMULER`, `CHUB.DEV.CHUB.PARAMETRES.APPLIQUER` | 4 colonnes, anti-conflit ports, écriture atomique |
| **Transverse `ops-2iam` & `:3430`** | `13` demandes `CHUB.2IAM.*` (`MANUELS.LISTER`, `MANUEL.LIRE`, `IDS.POOL.LIRE`, `REGISTRE.VALIDER`, `LOGS.LIRE/DETAIL/STATS` + `6` demandes Pivot `:3430` : projection O(1), couverture ISO, mapping, cartographie 3D) | Lecture RAM `< 1 ms`, pont `:3430` (`"2IAM"`), journal ACID PG 17 |

## Critère ultime de validation de Forge avant la bascule V3

Dans la stratégie de bascule incrémentale **V2 → V3** (`RJSF-ST-00`, `RJSF-ST-02`), Forge Forecast n’est pas un simple outil annexe : elle est le **verrou de qualification industrielle** qui prouve que la grammaire d’architecture Forecast est entièrement mécanisable.

La validation finale de Forge Forecast avant ouverture de la V3 repose sur **un critère unique, objectif et mesurable** : **prouver que Forge génère et valide 100 % de la structure de tous les outils d’exploitation de la Jambe 2** (`RJSF-J2-EP-00` et fiches `RJSF-J2-EP-02` à `EP-10` selon l’architecture `EP-01`), sans exception manuelle cachée :

1. **Couverture intégrale des fiches outils** : génération complète des enveloppes N3, des lignes de service N2 1:1 (`mnt-*`, `mco-*`, `sup-*`, `prg-*`, `dev-fab-*`), du transverse unique `*-sync` par famille, des schémas déclaratifs `"Operations"`/`"Program"`, des contrats CHUB et des squelettes Front Cadre 1.
2. **Zéro écart Living Mirror (`CHUB.DEV.CONFORMITE.VERIFIER`)** : 100 % des applications générées satisfont la loi R1 (`1 ligne = 1 N2`), la loi R2 (`0 appel direct N3 → transverse`) et le plafond performance des transverses.
3. **Zéro orphelin `2IAM` (`CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE`)** : 100 % des IDs présents dans le code correspondent à une ligne active dans `EP_FID_ids` (`94` IDs Forge synchronisés à `1` dans le Pool JSON RAM et `2iam-mapping.lock.json`) ainsi qu’à leur miroir dans `"2IAM"."2M_seq_mapping"` (`209` séq. sur `:3430`, `0` anomalie `2M_VIEW_integrite`).
4. **Zéro violation du Gel Jambe 1** : aucun fichier scellé du Moteur `#1` ou de la Jambe 1 (`1 381` fichiers SHA-256) n’est altéré lors de la régénération complète de la Suite Exploitation.
5. **Topologie Bi-CHUB 4/4 & Cellules validée en Dry-Run** : `dev-fab-chub` vérifie sans conflit de port les profils bi-jambe (`:3410/:3420/:3430/:3440`), mono-instance et cellulaires (`1 000 / 10 000 / 100 000` utilisateurs).

:::retenir Franchissement de la porte V2 → V3
Dès que ces cinq vérifications affichent `0 anomalie` sur l’ensemble du parc d’outils d’exploitation, la grammaire Forecast est prouvée reproductible par construction : adossée au Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`) déjà opérationnel, la plateforme peut basculer en V3 et générer industriellement ses outils métier DSI par la même Forge.
:::
