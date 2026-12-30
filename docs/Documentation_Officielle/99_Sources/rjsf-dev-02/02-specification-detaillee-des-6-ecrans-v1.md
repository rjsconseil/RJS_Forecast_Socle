---
titre: Spécification détaillée des 6 écrans V1 de Forge Forecast
chapeau: Architecture fonctionnelle, zones, actions CHUB et boîte à outils droite de chacun des 6 écrans formant l’Interface V1 complète de `/forge`.
---
## Carte d’ensemble des 6 écrans V1

{{figure: grapheSixEcransV1 | Graphe des 6 écrans V1 de Forge Forecast :: 4 écrans existants rehaussés (Catalogue, Atelier N3/N2, Usine IDs 2IAM, Journal Back) et 2 nouveaux écrans V1 (Transverses N2 & Perf, Console Paramètres CHUB), tous portés par la Zone Tampon unique.}}

| # | ID Écran | Route Angular | Statut | Lignes N2 appelées | Rôle principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `N3FRG01END` | `/forge` | Existant → Rehaussé | `FAP` + `FLG` | Catalogue N3, KPIs, conformité R1/R2/R3 & ajout rapide ligne |
| 2 | `N3FRG11END` | `/forge/creer`, `/modifier/:code` | Existant → Rehaussé | `FAP` + `FLG` | Formulaire N3 + Lignes 1:1 N2 + Jauge Budget Perf + Dry-Run |
| 3 | `N3FRG402END` | `/forge/transverses` | **Nouveau V1** | `FLG` | Transverses Communes vs Plateforme & matrice de dépendance |
| 4 | `N3FRG21END` | `/forge/manuel` | Existant → Rehaussé majeur | `FID` + `FMI` (`VCI`) | Compteurs PG 17 N3/N2, Visualiseur IDs, Synchro, MAJ Code & VCI |
| 5 | `N3FRG392END` | `/forge/chub` | **Nouveau V1** | `FCH` *(Ligne #5 V1)* | Pilotage Multi-Instances CHUB & Table 4 colonnes Amont/Aval |
| 6 | `N3FRG31END` | `/forge/journal-2iam` | Existant → Rehaussé | `FAP` (`ops-2iam`) | KPIs SQL P95, recherche horodatée & tiroir détail `runId` |

:::detail Clés Pivots `PF-*` (section)
`ops-2iam` (`PF-J2N-0110`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Écran 1 · Catalogue Applications N3 & Conformité (`N3FRG01END` · `/forge`)

- **Zone KPIs (`.rjs-suite-kpi-strip`)** : `Applications N3`, `Transverses N2`, `Conformité R1/R2/R3`, `IDs 2IAM & Cohérence VCI` (cliquables pour aller directement à l’écran cible).
- **Table principale** : une ligne par application N3 avec : Identité & code, Jambe (`Jambe 2 active` ou `Jambe 1 gelée · lecture seule`), Lignes de Service (`code → moduleN2`), Transverses & badge Perf (`leger | modere | lourd`), Actions par ligne (`Modifier`, `+ Ligne N2`, `Manuel 2IAM`, `Logs Back`).
- **Tiroir latéral Ajout rapide d’une Ligne N2 (`N3FRG462ANDACT_AJOUTER_LIGNE_RAPIDE`)** : permet de simuler (`CHUB.DEV.LIGNES.SIMULER`) puis d’ajouter (`CHUB.DEV.LIGNES.APPLIQUER`) une Ligne de Service unique sur une application existante sans rouvrir le formulaire complet.
- **Panneau de détail Conformité (`N3FRG222ANDZONE_STATUT_CONF`)** : déplie les éventuelles violations `R1` (1:1 ligne↔N2), `R2` (0 transverse direct sur N3) et `R3` (unicité).
- **Rail droit MPV** : Focus conformité · Filtre Jambe (`N3FRG452ANDCHAMP_FILTRE_JAMBE`) · Actions `Nouvelle app`, `Vérifier conformité`, `Rafraîchir`.

:::detail Clés Pivots `PF-*` (section)
`CHUB.DEV.LIGNES.SIMULER` (`PF-J2A-0019`) ; `CHUB.DEV.LIGNES.APPLIQUER` (`PF-J2A-0018`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::

## Écran 2 · Atelier Création / Édition N3 & Lignes N2 (`N3FRG11END` · `/forge/creer`)

- **Section 1 — Identité N3** : `code` (`CHAMP_CODE_N3`), `nom` (`CHAMP_NOM_N3`), `description` (`CHAMP_DESC_N3`), `jambe` (`CHAMP_JAMBE_N3`, avec `disabledReason` sur Jambe 1 gelée) et case `genererCode`.
- **Section 2 — Lignes de Service au démarrage (1:1 N2)** : ajout (`NAV_AJOUTER_LIGNE`) et retrait dynamique de lignes, pré-remplissage automatique du nom du module N2 (`<codeN3>-<codeLigne>`), contrôle visuel immédiat de non-duplication.
- **Section 3 — Sélection gouvernée des Transverses N2 (`CHAMP_TRANSVERSES_N2`)** : séparation visuelle claire en deux sous-blocs :
  1. **Transverses Communes (à privilégier)** : `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids` ;
  2. **Transverses Plateforme (à limiter au structurant)** : `ops-2iam`, `ops-savoir`, `ops-etats-outils`, `calendar`, `navigation`, `financement`…
- **Rail droit MPV — Jauge Budget Performance (`N3FRG472ANDZONE_BUDGET_PERF`)** : calculée en temps réel dès qu’on coche un transverse (score total, latence ms cumulée, avertissements sur les transverses `lourd`).
- **Actions & Résultat** : `Simuler (Dry-Run)` (`ACT_SIMULER_APP`) → affichage du plan de fichiers dans `ZONE_RESULTAT_SIMUL` → `Créer` (`ACT_CREER_APP`) ou `Enregistrer` (`ACT_MODIFIER_APP`).

:::detail Clés Pivots `PF-*` (section)
`dev-introspection` (`PF-J2N-0067`) ; `dev-val-coherence-ids` (`PF-J2N-0068`) ; `ops-2iam` (`PF-J2N-0110`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; `financement` (`PF-J2N-0692`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Écran 3 · Catalogue Transverses N2 & Budgets Perf (`N3FRG402END` · `/forge/transverses`)

- **Objectif** : rendre tangible la règle de gouvernance N2 pour éviter d’alourdir les applications avec des transverses inutiles.
- **Vue en 2 sections** :
  1. **Transverses Communes d’Application** (badges verts, lien vers l’application parente) ;
  2. **Transverses Plateforme Multi-Apps** (badges ambre/rouge selon le tier `leger | modere | lourd`, flags techniques `ram-cache`, `pg-write`, `sse-broadcast`, `fts-gin`).
- **Matrice « Qui consomme quoi » (`N3FRG502ANDZONE_MATRICE_USAGE_N2`)** : indique pour chaque transverse la liste exacte des Lignes de Service N2 qui le déclarent et la latence estimée.
- **Rail droit MPV** : Filtres Portée (`CHAMP_FILTRE_PORTEE_N2`) et Niveau Perf (`CHAMP_FILTRE_PERF_TIER`).

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Écran 4 · Usine IDs 2IAM & Cohérence (`N3FRG21END` · `/forge/manuel`)

Rehaussé en **3 sous-vues à onglets internes** (navigation instantanée sans changement de page) :
1. **Sous-vue A · Séquences PG 17 & Visualiseur d’IDs (`ZONE_VISUALISEUR_IDS`)** :
   - 2 cartes compteurs live des 2 tables SQL : `EXP_2iam_seq_n3` (`N3` seul : dernier `382`, prochain `392`) et `EXP_2iam_seq_n2` (`N2` seul : dernier `372`, prochain `382`) ;
   - Table complète des IDs rendus via le **Visualiseur découpé `<rjs-id2iam-pill>`**, bit de sync (`0` ambre / `1` vert), statut (`actif / deprecie / desactive`) modifiable en 1 clic (`ACT_CHANGER_STATUT_ID`), fichier + ligne source ;
   - Tiroir latéral **`+ Générer un ID 2IAM`** (`ACT_GENERER_ID_2IAM` → `CHUB.DEV.IDS.GENERER`, espace `N3`/`N2`, trigramme, attribut optionnel, fichier cible).
2. **Sous-vue B · Pipelines Synchro (`FID`), MAJ Code (`FMI`) & Audit Cohérence (`VCI`)** :
   - Barre d’actions séquentielle : `Synchroniser Base (0) → Pool JSON (1)` (`ACT_SYNCHRO_IDS_JSON`) · `Simuler MAJ Code` (`ACT_SIMULER_MAJ_CODE`) · `Appliquer MAJ Code` (`ACT_MAJ_CODE_IDS`) · `Valider Cohérence Base ↔ Code` (`ACT_VERIFIER_COHERENCE_IDS`) · action dev protégée par modale de confirmation `Réinitialiser séquences N3/N2 à 0` (`ACT_REINIT_SEQ_DEV`) ;
   - **Panneau de Certification VCI (`ZONE_RESULTAT_VCI`)** : 4 voyants (`Séquences N3/N2 seul`, `Base → Code`, `Code → Base / 0 orphelin`, `Base ↔ Pool JSON`), table détaillée des éventuels écarts avec fichier/ligne et bouton `Corriger le code depuis la base`.
3. **Sous-vue C · Manuel Utilisateur Vivant & Parcours 2IAM** : vue actuelle des parcours documentés et du contrat machine servi depuis `api/data/2iam/forge.manuel-2iam.json` (RAM `< 0,01 ms`).

:::detail Clés Pivots `PF-*` (section)
`EXP_2iam_seq_n3` (`PF-J2N-0136`) ; `EXP_2iam_seq_n2` (`PF-J2N-0135`) ; `CHUB.DEV.IDS.GENERER` (`PF-J2A-0014`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Écran 5 · Console Paramètres CHUB & Multi-Instances (`N3FRG392END` · `/forge/chub`)

Détaillé intégralement au Chapitre 3 ci-après : Volet 1 (pilotage Multi-Instances & Cellules en Dry-Run → Appliquer) + Volet 2 (table canonique obligatoire `Amont | Aval | Nom du paramètre | Valeur active`, masquage `***` sur tous les secrets).

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Écran 6 · Journal & Diagnostic Back-Office 2IAM (`N3FRG31END` · `/forge/journal-2iam`)

- **Bandeau KPIs & Tableau P95 SQL (`N3FRG692ANDZONE_STATS_P95_LOGS`)** alimenté par `CHUB.2IAM.LOGS.STATS` (`FUNC_DEV_logs_stats`) : total d’exécutions, taux de succès, latence moyenne et **P95 ms par `backendActionId`** (clic sur une ligne = filtre immédiat de la table dessous).
- **Table des traces horodatées** : `startedAt → finishedAt`, durée `ms`, `triggerUiId` (rendu via `<rjs-id2iam-pill>`), `backendActionId`, `runId`, statut et résumé.
- **Tiroir latéral Détail d’exécution (`N3FRG682ANDACT_VOIR_DETAIL_LOG` → `CHUB.2IAM.LOGS.DETAIL`)** : affiche la timeline des étapes `stepsJson` et le `contextJson` nettoyé des secrets.
- **Rail droit MPV** : champs `CHAMP_LOG_FILTRE_BACK`, `CHAMP_LOG_FILTRE_UI`, `CHAMP_LOG_FILTRE_RUN`, filtres statut/acteur et bouton `ACT_RECHERCHER_LOGS`.

:::detail Clés Pivots `PF-*` (section)
`CHUB.2IAM.LOGS.STATS` (`PF-J2S-0021`) ; `FUNC_DEV_logs_stats` (`PF-J2N-0096`) ; `CHUB.2IAM.LOGS.DETAIL` (`PF-J2S-0019`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::
