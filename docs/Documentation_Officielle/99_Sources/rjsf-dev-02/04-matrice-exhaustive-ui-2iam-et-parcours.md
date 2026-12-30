---
titre: Matrice exhaustive UI ↔ 2IAM et les 8 parcours de référence
chapeau: Inventaire complet des 57 écrans, contrôles et zones de Forge Forecast V1 (25 existants + 32 à créer dès N3FRG392END) et leurs 8 parcours Humain + IA.
---
## Carte exhaustive des écrans, contrôles et zones (`N3FRG` continu)

Cette matrice est générée depuis la même source de vérité que le classeur `01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx`. Les **25 IDs Front existants** restent strictement inchangés ; les **32 nouveaux IDs V1** poursuivent la séquence `EXP_2iam_seq_n3` sans aucun trou ni retour à 0 à partir de **`N3FRG392END`**.

| ID 2IAM (valeur exacte) | Écran & Statut | Classe & CHUB | Rôle dans l’interface |
| :--- | :--- | :--- | :--- |
| `N3FRG202AND​ZONE_​INSPECTEUR_​2IAM` | Cadre commun (*Existant*) | zone | Bandeau Inspecteur 2IAM (dernier statut taggué + lien log Back). |
| `N3FRG402AND​NAV_​ONGLET_​CHUB` | Cadre commun (*Implémenté V1*) | ui_navigation | Accès direct, onglet et pont chiffré vers la Console Paramètres CHUB (`/forge/chub`). |
| `N3FRG532AND​NAV_​MENU_​NOUVEAU` | Cadre commun (*À créer V1*) | ui_navigation | Menu MPV `+ Nouveau` (raccourci `+`) ouvrant les créations rapides de Forge. |
| `N3FRG542AND​NAV_​ONGLET_​TRANSVERSES` | Cadre commun (*À créer V1*) | ui_navigation | Onglet & étape horizontale vers le Catalogue Transverses N2 & Perf (`/forge/transverses`). |
| `N3FRG552AND​ZONE_​BANNIERE_​ALERTE` | Cadre commun (*À créer V1*) | zone | Bannière MPV `.astra-closing-banner` signalant IDs sync=0, orphelins VCI ou violations R1/R2/R3. |
| `N3FRG01END` | 1. Catalogue (*Existant*) | ecran · `CHUB.​DEV.​VUE.​LIRE` | Écran principal : KPIs, liste des applications N3 et statut conformité Living Mirror. |
| `N3FRG41AND​NAV_​NOUVELLE_​APP` | 1. Catalogue (*Existant*) | ui_navigation | Ouvre le formulaire vierge de création d’une application N3 + Lignes N2. |
| `N3FRG51AND​NAV_​MODIFIER_​APP` | 1. Catalogue (*Existant*) | ui_navigation | Ouvre le formulaire d’édition de l’application N3 sélectionnée (Jambe 2 uniquement). |
| `N3FRG61AND​ACT_​RAFRAICHIR` | 1. Catalogue (*Existant*) | back_action · `CHUB.​DEV.​VUE.​LIRE` | Force le rechargement de l’introspection N3/N2/Transverses et met à jour les KPIs. |
| `N3FRG71AND​ACT_​VERIFIER_​CONFORMITE` | 1. Catalogue (*Existant*) | back_action · `CHUB.​DEV.​CONFORMITE.​VERIFIER` | Lance l’audit Living Mirror R1/R2/R3 sur toutes les apps et taggue la zone conformité. |
| `N3FRG222AND​ZONE_​STATUT_​CONF` | 1. Catalogue (*Existant*) | zone | Zone badge + tiroir des éventuelles anomalies R1/R2/R3 tagguée par ACT_VERIFIER_CONFORMITE. |
| `N3FRG562AND​CHAMP_​FILTRE_​JAMBE` | 1. Catalogue (*À créer V1*) | ui_field | Filtre dans la boîte à outils droite : Toutes | Jambe 2 active | Jambe 1 gelée. |
| `N3FRG572AND​ACT_​AJOUTER_​LIGNE_​RAPIDE` | 1. Catalogue (*À créer V1*) | back_action · `CHUB.​DEV.​LIGNES.​APPLIQUER` | Tiroir latéral d’ajout/simulation rapide d’une Ligne de Service N2 seule sur une app existante. |
| `N3FRG11END` | 2. Atelier N3/N2 (*Existant*) | ecran · `CHUB.​DEV.​APPS.​DETAIL` | Écran de création ou modification d’une application N3 et de ses Lignes de Service 1:1 N2. |
| `N3FRG81AND​CHAMP_​CODE_​N3` | 2. Atelier N3/N2 (*Existant*) | ui_field | Saisie du code technique unique de l’application N3 (^[a-z][a-z0-9-]{1,40}$). |
| `N3FRG91AND​CHAMP_​NOM_​N3` | 2. Atelier N3/N2 (*Existant*) | ui_field | Saisie du nom métier de l’application N3. |
| `N3FRG102AND​CHAMP_​DESC_​N3` | 2. Atelier N3/N2 (*Existant*) | ui_field | Description fonctionnelle de la mission de l’application N3. |
| `N3FRG112AND​CHAMP_​JAMBE_​N3` | 2. Atelier N3/N2 (*Existant*) | ui_field | Choix de la jambe cible (Jambe 2 active par défaut ; Jambe 1 verrouillée/gelée). |
| `N3FRG122AND​NAV_​AJOUTER_​LIGNE` | 2. Atelier N3/N2 (*Existant*) | ui_navigation | Ajoute localement un bloc Ligne de Service (1:1 N2) dans le formulaire. |
| `N3FRG132AND​CHAMP_​TRANSVERSES_​N2` | 2. Atelier N3/N2 (*Existant*) | ui_field | Sélecteur groupé Transverses Communes vs Plateforme avec badges coût/latence. |
| `N3FRG142AND​NAV_​RETOUR_​LISTE` | 2. Atelier N3/N2 (*Existant*) | ui_navigation | Retour sans enregistrement au catalogue `/forge`. |
| `N3FRG152AND​ACT_​SIMULER_​APP` | 2. Atelier N3/N2 (*Existant*) | back_action · `CHUB.​DEV.​APPS.​SIMULER` | Exécute le Dry-Run complet, évalue le budget performance et liste les fichiers prévus. |
| `N3FRG162AND​ACT_​CREER_​APP` | 2. Atelier N3/N2 (*Existant*) | back_action · `CHUB.​DEV.​APPS.​CREER` | Crée atomiquement N3 + Lignes N2 + Manuel 2IAM et ramène au catalogue. |
| `N3FRG172AND​ACT_​MODIFIER_​APP` | 2. Atelier N3/N2 (*Existant*) | back_action · `CHUB.​DEV.​APPS.​MODIFIER` | Enregistre les modifications d’une application N3 et de ses lignes de service. |
| `N3FRG212AND​ZONE_​RESULTAT_​SIMUL` | 2. Atelier N3/N2 (*Existant*) | zone | Zone de sortie tagguée affichant erreurs, avertissements perf et plan de fichiers Dry-Run. |
| `N3FRG582AND​ZONE_​BUDGET_​PERF` | 2. Atelier N3/N2 (*À créer V1*) | zone | Module 1 du rail droit MPV : jauge temps réel score/latence cumulée des transverses cochés. |
| `N3FRG522END` | 3. Transverses N2 (*À créer V1*) | ecran · `CHUB.​DEV.​TRANSVERSES.​LISTER` | Catalogue gouverné des N2 transverses (Communes vs Plateforme) et matrice d’utilisation. |
| `N3FRG592AND​CHAMP_​FILTRE_​PORTEE_​N2` | 3. Transverses N2 (*À créer V1*) | ui_field | Filtre rail droit : Tous | Transverses Communes | Transverses Plateforme. |
| `N3FRG602AND​CHAMP_​FILTRE_​PERF_​TIER` | 3. Transverses N2 (*À créer V1*) | ui_field | Filtre rail droit par impact performance : Tous | Léger | Modéré | Lourd. |
| `N3FRG612AND​ZONE_​MATRICE_​USAGE_​N2` | 3. Transverses N2 (*À créer V1*) | zone | Tableau montrant pour chaque transverse quelles lignes N2 le consomment et son coût ms. |
| `N3FRG21END` | 4. Usine IDs 2IAM (*Existant*) | ecran · `CHUB.​DEV.​IDS.​LISTER` | Tour de contrôle 2IAM : séquences PG 17 N3/N2, visualiseur d’IDs découpé, synchro FID, MAJ code FMI, audit VCI et manuel. |
| `N3FRG192AND​ACT_​SYNCHRO_​IDS_​JSON` | 4. Usine IDs 2IAM (*Existant*) | back_action · `CHUB.​DEV.​IDS.​SYNCHRONISER_​JSON` | Extrait les IDs en base (bit 0) vers le pool JSON serveur RAM et bascule à 1. |
| `N3FRG232AND​ACT_​MAJ_​CODE_​IDS` | 4. Usine IDs 2IAM (*Existant*) | back_action · `CHUB.​DEV.​MAJ_​IDS.​APPLIQUER` | Applique dans tous les fichiers source les IDs exacts de la table EXP_2iam_ids (Ligne #4). |
| `N3FRG242AND​ACT_​VERIFIER_​COHERENCE_​IDS` | 4. Usine IDs 2IAM (*Existant*) | back_action · `CHUB.​DEV.​MAJ_​IDS.​VERIFIER_​COHERENCE` | Exécute l’audit VCI Base ↔ Code ↔ Pool JSON + continuité N3/N2 seul. |
| `N3FRG622AND​ACT_​SIMULER_​MAJ_​CODE` | 4. Usine IDs 2IAM (*À créer V1*) | back_action · `CHUB.​DEV.​MAJ_​IDS.​SIMULER` | Lance un Dry-Run de MAJ du code et prévisualise les fichiers/occurrences avant écriture. |
| `N3FRG632AND​ACT_​GENERER_​ID_​2IAM` | 4. Usine IDs 2IAM (*À créer V1*) | back_action · `CHUB.​DEV.​IDS.​GENERER` | Tiroir de génération d’un nouvel ID (espace N3/N2, trigramme, attribut) via trigger PG 17 (bit 0). |
| `N3FRG642AND​ACT_​CHANGER_​STATUT_​ID` | 4. Usine IDs 2IAM (*À créer V1*) | back_action · `CHUB.​DEV.​IDS.​STATUT` | Bascule le statut d’un ID (actif / deprecie / desactive) et repasse synchroniseJson à 0. |
| `N3FRG652AND​ACT_​REINIT_​SEQ_​DEV` | 4. Usine IDs 2IAM (*À créer V1*) | back_action · `CHUB.​DEV.​MAJ_​IDS.​REINITIALISER_​SEQUENCES` | Action dev protégée par confirmation : remet EXP_2iam_seq_n3/n2 à 0 et renumérote en continu. |
| `N3FRG662AND​CHAMP_​FILTRE_​IDS` | 4. Usine IDs 2IAM (*À créer V1*) | ui_field | Filtres rail droit sur la table IDs : Espace (N3/N2), Couche, Fin (END/AND), Sync (0/1), Recherche. |
| `N3FRG672AND​ZONE_​VISUALISEUR_​IDS` | 4. Usine IDs 2IAM (*À créer V1*) | zone | Table avec composant <rjs-id2iam-pill> découpant chaque ID en 5 pastilles colorées + compteurs N3/N2. |
| `N3FRG682AND​ZONE_​RESULTAT_​VCI` | 4. Usine IDs 2IAM (*À créer V1*) | zone | Tableau de bord de certification VCI : 4 voyants, liste manquants/orphelins + bouton corriger. |
| `N3FRG392END` | 5. Console CHUB (*Implémenté V1*) | ecran · `CHUB.​DEV.​CHUB.​PARAMETRES.​LIRE` | Écran dédié CHUB : pilotage Multi-Instances + table canonique 4 colonnes (Amont / Aval / Nom / Valeur). |
| `N3FRG412AND​CHAMP_​CHUB_​MODE` | 5. Console CHUB (*Implémenté V1*) | ui_field | Sélecteur du mode topologique : bi-jambe | jambe2-seule | jambe1-seule | federe. |
| `N3FRG422AND​CHAMP_​CHUB_​MULTI_​ACTIF` | 5. Console CHUB (*Implémenté V1*) | ui_field | Interrupteur d’activation du comportement multi-instances / cellulaire de CHUB. |
| `N3FRG432AND​CHAMP_​CHUB_​NB_​INSTANCES` | 5. Console CHUB (*Implémenté V1*) | ui_field | Compteurs numériques du nombre d’instances CHUB Jambe 1 / Jambe 2 et cellules (1k/10k/100k). |
| `N3FRG442AND​CHAMP_​CHUB_​FILTRE` | 5. Console CHUB (*Implémenté V1*) | ui_field | Filtres temps réel sur le registre CHUB : Catégorie, Origine (json/env/bdd), Amont, Aval, Recherche. |
| `N3FRG452AND​ACT_​CHUB_​SIMULER` | 5. Console CHUB (*Implémenté V1*) | back_action · `CHUB.​DEV.​CHUB.​PARAMETRES.​SIMULER` | Dry-Run d’une modification de topologie / nb d’instances (vérifie ports, schémas et validité JSON). |
| `N3FRG462AND​ACT_​CHUB_​APPLIQUER` | 5. Console CHUB (*Implémenté V1*) | back_action · `CHUB.​DEV.​CHUB.​PARAMETRES.​APPLIQUER` | Applique atomiquement le réglage CHUB validé dans plateforme-topologie.json (verrouillé avant Dry-Run). |
| `N3FRG472AND​ZONE_​TABLE_​CHUB` | 5. Console CHUB (*Implémenté V1*) | zone | Table canonique 4 colonnes obligatoires : Amont | Aval | Nom du paramètre | Valeur active (secrets ***). |
| `N3FRG482AND​ZONE_​RESULTAT_​CHUB` | 5. Console CHUB (*Implémenté V1*) | zone | Zone résultat tagguée affichant erreurs, avertissements et diff champ par champ Dry-Run / Appliquer. |
| `N3FRG31END` | 6. Journal Back (*Existant*) | ecran · `CHUB.​DEV.​LOGS_​2IAM.​LIRE` | Écran de diagnostic horodaté des actions Back-Office 2IAM et KPIs P95 SQL. |
| `N3FRG182AND​ACT_​RECHERCHER_​LOGS` | 6. Journal Back (*Existant*) | back_action · `CHUB.​DEV.​LOGS_​2IAM.​LIRE` | Interroge FUNC_DEV_logs_par_action selon les filtres actifs. |
| `N3FRG692AND​CHAMP_​LOG_​FILTRE_​BACK` | 6. Journal Back (*À créer V1*) | ui_field | Champ de filtrage par clé backendActionId (autocomplété depuis le pool JSON RAM). |
| `N3FRG702AND​CHAMP_​LOG_​FILTRE_​UI` | 6. Journal Back (*À créer V1*) | ui_field | Champ de filtrage par élément déclencheur triggerUiId. |
| `N3FRG712AND​CHAMP_​LOG_​FILTRE_​RUN` | 6. Journal Back (*À créer V1*) | ui_field | Champ de filtrage exact par runId (pré-rempli depuis le lien de l’Inspecteur 2IAM). |
| `N3FRG722AND​ACT_​VOIR_​DETAIL_​LOG` | 6. Journal Back (*À créer V1*) | back_action · `CHUB.​2IAM.​LOGS.​DETAIL` | Ouvre le tiroir latéral affichant stepsJson et contextJson (secrets purgés) d’un runId. |
| `N3FRG732AND​ZONE_​STATS_​P95_​LOGS` | 6. Journal Back (*À créer V1*) | zone · `CHUB.​2IAM.​LOGS.​STATS` | Bandeau KPIs & table SQL FUNC_DEV_logs_stats (total, erreurs, moyenne ms, P95 ms). |

:::detail Clés Pivots `PF-*` (section)
`EXP_2iam_seq_n3` (`PF-J2N-0136`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Les 8 parcours de référence (Humain + Agent IA via `2IAM`)

| Code | Parcours & Acteurs | Chaîne d’identifiants `2IAM` | Résultat certifié |
| :--- | :--- | :--- | :--- |
| **P1** | **Créer une application N3 + Lignes de Service (1:1 N2) avec budget perf** (*Humain & IA (2IAM)*) | 1) N3FRG41AND​NAV_​NOUVELLE_​APP (Classe A → N3FRG11END) · 2) N3FRG81AND​CHAMP_​CODE_​N3 + N3FRG91AND​CHAMP_​NOM_​N3 + N3FRG102AND​CHAMP_​DESC_​N3 · 3) N3FRG122AND​NAV_​AJOUTER_​LIGNE + N3FRG132AND​CHAMP_​TRANSVERSES_​N2 (lecture jauge N3FRG472AND​ZONE_​BUDGET_​PERF) · 4) N3FRG152AND​ACT_​SIMULER_​APP (Dry-Run → verdict taggué sur N3FRG212AND​ZONE_​RESULTAT_​SIMUL) · 5) N3FRG162AND​ACT_​CREER_​APP (Classe B → N2FAP41AND​BACK_​CREER_​APP → retour N3FRG01END) | Application N3 + Lignes N2 + Manuel 2IAM créés atomiquement, log Back horodaté consultable par runId. |
| **P2** | **Auditer la conformité Living Mirror N3 ↔ N2 et ajouter rapidement une ligne** (*Humain & IA (2IAM)*) | 1) N3FRG71AND​ACT_​VERIFIER_​CONFORMITE (Classe B → N2FLG172AND​BACK_​VERIFIER_​CONFORMITE) · 2) Lecture badge & anomalies sur N3FRG222AND​ZONE_​STATUT_​CONF · 3) Si besoin : N3FRG462AND​ACT_​AJOUTER_​LIGNE_​RAPIDE (tiroir latéral → CHUB.​DEV.​LIGNES.​APPLIQUER) | Verdict R1/R2/R3 à 100 % conforme visible à l’écran et tracé en base. |
| **P3** | **Gouverner les modules N2 Transverses (Communes vs Plateforme)** (*Architecte / Humain*) | 1) N3FRG432AND​NAV_​ONGLET_​TRANSVERSES (Classe A → N3FRG402END) · 2) Filtrage via N3FRG482AND​CHAMP_​FILTRE_​PORTEE_​N2 et N3FRG492AND​CHAMP_​FILTRE_​PERF_​TIER · 3) Inspection de la matrice de dépendance N3FRG502AND​ZONE_​MATRICE_​USAGE_​N2 | Repérage immédiat des transverses lourds ou sur-utilisés avant qu’ils ne ralentissent la DSI. |
| **P4** | **Générer un nouvel ID 2IAM (bit 0) et le publier dans le Pool JSON RAM (bit 1)** (*Humain & IA (2IAM)*) | 1) N3FRG522AND​ACT_​GENERER_​ID_​2IAM (INSERT PG 17 → trigger EXP_​2iam_​seq_​n3/​n2 → synchroniseJson = 0) · 2) Bannière MPV N3FRG442AND​ZONE_​BANNIERE_​ALERTE signale 1 ID en attente (bit 0) · 3) Inspection de l’ID découpé en 5 pastilles dans N3FRG562AND​ZONE_​VISUALISEUR_​IDS · 4) N3FRG192AND​ACT_​SYNCHRO_​IDS_​JSON (extraction JSON RAM → bascule bit 0 → 1) | ID forgé par PG 17 sans retour à 0, immédiatement servi en RAM (< 0,01 ms). |
| **P5** | **Propager les IDs de la base vers le code (Dry-Run → Appliquer) & Certifier VCI** (*Humain & IA (2IAM)*) | 1) N3FRG512AND​ACT_​SIMULER_​MAJ_​CODE (Dry-Run Ligne #4 → liste des fichiers & occurrences) · 2) N3FRG332AND​ACT_​MAJ_​CODE_​IDS (réécriture atomique mono-passe du code source) · 3) N3FRG342AND​ACT_​VERIFIER_​COHERENCE_​IDS (audit VCI → 4 voyants verts sur N3FRG572AND​ZONE_​RESULTAT_​VCI) | 100 % alignement Base ↔ Code ↔ Pool JSON, 0 ID orphelin, séquences continues N3/N2. |
| **P6** | **Déprécier ou désactiver un ID 2IAM et resynchroniser** (*Humain & IA (2IAM)*) | 1) Recherche dans N3FRG552AND​CHAMP_​FILTRE_​IDS · 2) N3FRG532AND​ACT_​CHANGER_​STATUT_​ID (statut → deprecie, synchroniseJson repasse à 0) · 3) N3FRG192AND​ACT_​SYNCHRO_​IDS_​JSON (ré-extraction pool JSON → bit 1) | Cycle de vie tracé en base et propagé au pool JSON sans suppression destructive. |
| **P7** | **Consulter et piloter la Console Paramètres CHUB & Multi-Instances (Implémenté V1)** (*Admin Plateforme / IA (2IAM)*) | 1) N3FRG402AND​NAV_​ONGLET_​CHUB (Classe A → N3FRG392END) · 2) Lecture filtrée (N3FRG442AND​CHAMP_​CHUB_​FILTRE) de la table 4 colonnes Amont /​ Aval /​ Nom /​ Valeur (N3FRG472AND​ZONE_​TABLE_​CHUB) · 3) Réglage N3FRG412AND​CHAMP_​CHUB_​MODE + N3FRG422AND​CHAMP_​CHUB_​MULTI_​ACTIF + N3FRG432AND​CHAMP_​CHUB_​NB_​INSTANCES · 4) N3FRG452AND​ACT_​CHUB_​SIMULER (Dry-Run anti-conflit de ports) puis N3FRG462AND​ACT_​CHUB_​APPLIQUER | Visibilité 100 % transparente Amont → CHUB → Aval et pilotage sûr du multi-instances. |
| **P8** | **Diagnostiquer une action Back-Office & vérifier les latences P95 DSI** (*Humain & IA (2IAM)*) | 1) Clic `Voir le log Back` depuis le bandeau Inspecteur 2IAM (ou navigation directe vers N3FRG31END) · 2) Lecture des KPIs SQL P95/​moyenne/​erreurs sur N3FRG692AND​ZONE_​STATS_​P95_​LOGS · 3) Filtrage N3FRG652.​.​N3FRG672 + N3FRG182AND​ACT_​RECHERCHER_​LOGS · 4) N3FRG682AND​ACT_​VOIR_​DETAIL_​LOG (tiroir latéral stepsJson + contextJson sans secret) | Diagnostic horodaté en < 10 secondes sans ouvrir de terminal ni requêter PostgreSQL à la main. |

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops) — Onglet(s) : `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`, `04c_J2_MW_N2_Exp_Forge`.
:::
