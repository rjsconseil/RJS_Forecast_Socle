---
titre: Parcours complets de bout en bout sur les deux versants
courant: Parcours bout-en-bout
chapeau: Pour vérifier qu’aucun organe ne manque ni ne se chevauche en v2.0.0, suivons cinq scénarios réels traversant 2M1–2M10 : Versant 1 → Versant 2, Codage par Exception, parcours guidé à la volée, refus normatifs 422 et réconciliation Shadow.
image: cinq trajectoires traversant de gauche à droite les organes 2M1–2M10 et les pistons 2M_EXT_*
---
## Vue d’ensemble du flux d’exécution `v2.0.0`

{{figure: parcoursExecution2m | Trajectoire protocole pur v2.0.0 : compréhension sur le Versant 1 (2M8), résolution hot path O(1) via 2M_EXT_4_surface_execution (2M9), contrôle des gardes normatives et appel amont passerelle (2M_EXT_T_host), journalisation ACID et audit consolidé (2M10). :: Zéro Bassine et zéro catalogue de Modes stocké dans le moteur : le protocole exécute à la volée les interactions unitaires et les parcours guidés.}}

## Parcours 0 — Utilisateur novice : Versant 1 (`2M8`) → Maïeutique → Versant 2 (`2M9` en `O(1)`)

Un utilisateur qui ne connaît pas l’application demande : *« Vérifie la conformité de mon application Forge et consulte l’état du routage Bi-CHUB »*.

1. **Apprentissage 3D & Plan du Site (`2M8`)** : l’IA lit `corpus-3d.json` et `sitemap-2iam.json` (alimentés par `2M_EXT_3_graphe_360` et la lecture 2-RTT `2M_EXT_3_plan_du_site`), puis inspecte l’écran annoté `forge-chub` via `2M_EXT_L_exporterEcranAnnote` (`2M_EXT_3_ecrans_annotes`, rendu JSON/MD/SVG).
2. **Chemin le plus court (`2M8`)** : `clientIa.allerVers('forge-chub')` appelle `2M_EXT_L_trouverChemin` (BFS respectant tous les prérequis séquentiels `#2`).
3. **Actionnement amont `O(1)` (`2M9` + `T_host`)** : l’IA actionne les contrôles par leur simple entier de séquence (`seqCode`) ou leur `id_2iam`. `2M_EXT_4_surface_execution` résout la cible en **1 requête indexée** (`~1,79 ms` médiane), relaie la demande via `2M_EXT_T_host` en amont de `CHUB` (le RBAC de `CHUB` s’applique exactement comme pour un humain) et restitue la réponse brute + la trace `"2M_journal"` / `2M_EXT_E_trace`.

## Parcours 1 — Allocation `1..N`, Codage par Exception et Projection `O(1)` (`2M6`)

Un outil hôte enregistre un bouton d’action serveur `N3FRG452ANDACT_CHUB_SIMULER` dans le projet `forecast-forge`, avec une dérogation motivée (`confirmation_requise: true`) sur le contrat spécialisé `CTR_FC_bouton_action_METIER_v1`.

1. **Allocation atomique (`2M6`)** : `2M_EXT_L_allouerSeq` exécute `"2M_FUNC_allouer_seq"` sous verrou `FOR UPDATE` sur `"2M_projets_hotes"`, valide la grammaire auto-délimitée (`2M_FUNC_valider_id_2iam`) et attribue la séquence immuable `#46` dans `"2M_seq_mapping"`.
2. **Gouvernance en base (`2M6`)** : l’insertion dans `"2M_elements_detail"` déclenche **`"2M_TRIG_BEF_valider_detail"`**. Toute modification silencieuse d’une clé `proprietes_defacto` dans `proprietes_element` est rejetée (`2M_DERIVE`) ; la dérogation placée dans `exceptions_acceptees` est acceptée car `confirmation_requise` figure dans `cles_surchargeables` et `motif_exceptions` compte `>= 8` caractères.
3. **Lecture 2-RTT & Projection RAM (`2M4` + `2M6` + `P`)** : `2M_EXT_L_listerElementsComplets` exécute `2M_EXT_2_elements_complets` via `2M_PROC_ouvrir_lot` (empreinte `md5` mise en cache dans `"2M_res_elementsComplets"`). `2M_EXT_L_construireProjection` reconstruit le tableau contigu `entries[0..N]` (`< 0,01 ms` à la lecture) et `2M_EXT_6_audit_coherence` reste à **`0` anomalie**.

## Parcours 2 — Parcours guidé à la volée avec branches de reprise (`2M9`)

Sans stocker aucun catalogue de Modes dans `"2IAM"`, un agent IA ou un adaptateur soumet à **`2M_EXT_L_executerParcours`** un enchaînement multi-étapes (par exemple : lecture catalogue → vérification conditionnelle → reprise sur anomalie).

1. **Interpolation dynamique (`2m_client_protocole.mjs`)** : chaque étape peut injecter dans son `payload` des valeurs produites par les étapes précédentes (`$etapes.<idEtape>.<chemin>`) ou par le contexte initial (`$contexte.<chemin>`).
2. **Verrou `protocole.iso_strict` (`2M4` + `2M9`)** : pour chaque étape de Classe B, `2M_EXT_4_surface_execution` expose `politique_iso_strict` (lu depuis `"2M_FUNC_reglage"('protocole.iso_strict', id_projet)`) et `iso_verifie`. Si le verrou est actif (`true`) et le contrôle non encore certifié `100 % ISO`, l’exécution est bloquée immédiatement en **`422 FORBIDDEN_BY_RULE`** (`protocole.isoRequired`).
3. **Branches de reprise `#8`** : selon le `statutSortie`, `ok` ou un champ `champReponse` de la réponse serveur, le moteur suit la branche correspondante (`FIN`, `ECHEC` ou saut vers une étape de reprise), avec garde anti-boucle (`maxEtapes <= 200`).
4. **Traçabilité ACID & couverture (`2M2` + `2M5` + `2M9` + `2M10`)** : chaque étape Classe B est journalisée dans `"2M_journal"` et émise sur `2M_EXT_E_trace` ; la santé globale reste mesurable en 2-RTT via `2M_EXT_5_couverture_iso` et `2M_EXT_6_projection_o1`.

## Parcours 3 — Refus normatifs `422` : case inactive et prérequis séquentiels (`2M9` + `2M8`)

Deux garde-fous fondamentaux du protocole s’exécutent avant tout appel au transport `2M_EXT_T_host` :

1. **Règle de la case inactive (`est_actif_controle = false`)** : un contrôle désactivé reste visible et son état initial lisible sur l’écran annoté (`2M8`), mais `2M_EXT_L_executerInteraction` renvoie **`422 FORBIDDEN_BY_RULE`** (`protocole.controlInactive`) avec `{ estVisible, estActif: false, etatInitial }`. **Aucun appel n’atteint la passerelle hôte.**
2. **Prérequis séquentiels manquants (`#2`)** : si l’écran ou le contrôle exige des écrans préalables absents de `ecransVisites`, `2M9` interroge paresseusement `2M8` (`trouverChemin`). Si `autoNaviguer` vaut `false`, l’appel est refusé en **`422`** (`protocole.prerequisitesMissing`) en retournant `cheminSuggere` ; si `autoNaviguer` vaut `true`, `2M9` traverse le chemin BFS calculé et enregistre `navigationPrealable` avant d’exécuter la cible.
3. **Protection sentinelle `0` & tombstone** : toute tentative d’actionner la sentinelle `0` ou une séquence archivée est également refusée en `422` (`protocole.sentinelNotActionable` / `protocole.archivedNotActionable`).

## Parcours 4 — Réconciliation Code Hôte ↔ `2M6` : *Shadow Workspace*, SHA-256 & Lockfile (`2M7`)

Une IA codeuse intervient sur des fichiers sources hôtes qui ne portent en production que de simples entiers (`data-2iam="1..N"` ou `[rjs2iam]="1..N"` — Anneau 1) :

1. **Hydratation (`2M_EXT_L_hydraterEspace`)** : `2M7` lit les fichiers via `2M_EXT_R_parseurAttributs`, remplace `1..N → id_2iam` lisibles dans un *Shadow Workspace* et fige les empreintes SHA-256 dans `.2iam-shadow-manifest.json`.
2. **Verrou anti-écrasement concurrent (`409 STALE_VERSION`)** : lors de `2M_EXT_L_repliquerVersCode` (`id_2iam → 1..N`), si un développeur humain a modifié un fichier source entre-temps, son SHA-256 diverge et la réplication est bloquée en **`409 STALE_VERSION`** (`reconciliation.concurrentEdit`).
3. **Gel ou auto-allocation (`reconciliation.auto_allouer`)** : si le réglage vaut `true` (défaut), un nouvel `id_2iam` introduit dans le *Shadow Workspace* reçoit automatiquement une séquence dans `2M6` ; s’il vaut `false`, la réplication est refusée (`reconciliation.unknownId`).
4. **Preuve bit-à-bit & Lockfile (`G_preuveAllerRetour`)** : `2M_EXT_L_prouverAllerRetour` certifie `dehydrater(hydrater(f)) === f` octet pour octet et l’invariance de `Σ(seq)`. `2M_EXT_L_exporterLockfile` génère `2iam-mapping.lock.json`, capable de reconstruire intégralement `"2M_seq_mapping"` sur une base vierge (`2M_EXT_L_restaurerLockfile`) avec vérification stricte du `checksumSha256`.
