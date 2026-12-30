# Manuel Complet Utilisateur & IA-First 3D — Mon projet de vie (BPM · Jambe 1)

> **Référence** : `RJSF-BPM-01` · **Version** : `1.0` · **Date** : 30 décembre 2026
> **Projet `2IAM`** : `forecast-bpm` · **115 séquences (`1..115`)**, `Σ(seq) = 6670`, **18 écrans**, **43 contrats CHUB documentés avec schémas exacts**
> **Indexation 3D** : ce document est conçu pour être lu directement par un humain **et** indexé par l’organe `2M8` (`2M_DOC_sections_ia`) pour relier chaque paragraphe aux Clés Pivots `PF-J1A-*` et aux couples `id2IAM / numSeq`.

## 1. Chaîne complète des liens de référence (3D : Doc ↔ Pivot ↔ Code ↔ `2IAM`)

- **PDF officiel** : [RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf](./RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf)
- **Portail des liens BPM** : [00_INDEX_BPM_ET_LIENS_3D.md](./00_INDEX_BPM_ET_LIENS_3D.md)
- **Inventaire BPM Clés Pivots `PF-J1A-*`** : [02a_Application_N3_BPM_Mon_Projet_de_Vie.md](../Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md)
- **Inventaire complet Jambe 1 N3** : [02_Applications_N3_Jambe_1_Demo.md](../Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md)
- **Classeur Pilotage Plateforme** : [00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx](../Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx)
- **Classeur Cartographie `2IAM` BPM** : [03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx](../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx)
- **Manuel JSON vivant RAM (`< 1 ms`)** : [mon-projet-de-vie.manuel-2iam.json](../../../../api/data/2iam/mon-projet-de-vie.manuel-2iam.json)
- **Pool JSON IDs `2IAM` BPM** : [mon-projet-de-vie.ids-2iam.json](../../../../api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json)
- **Lockfile séquences `1..115`** : [2iam-mapping-bpm.lock.json](../../../../api/data/2iam/2iam-mapping-bpm.lock.json)
- **Règles métier & comptabilité sources** : [MON-PROJET-DE-VIE.md](../../../MON-PROJET-DE-VIE.md) · [COMPTABILITE-PROJET-DE-VIE.md](../../../COMPTABILITE-PROJET-DE-VIE.md) · [FINANCEMENT-PROJETS.md](../../../FINANCEMENT-PROJETS.md)
- **Architecture & Protocole `2IAM`** : [RJSF-DA-00](../../02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf) · [RJSF-DA-01](../../02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf) · [RJSF-J2-2M-03](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf) · [RJSF-J2-2M-04](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf)

## 2. Règles métier fondamentales de Mon projet de vie (BPM)

- **Parcours en 6 étapes (`PF-J1A-0531`)** : `0. Mon quotidien & Prévisions`, `1. Préparer le cycle (Budget récurrent)`, `2. Vivre le cycle (Mouvements, Plafonds, Postes, Calendrier, Tâches)`, `3. Mener mes projets (Projets de la vie, Fiche projet, Règlements)`, `4. Clôturer le cycle (Clôture, Réglages, Bilans)`, `5. Faire grandir mon patrimoine (Patrimoine, Actifs, Objectif & Projection, Objectifs datés)`.
- **Verrou de clôture séquentielle (`CYCLE_AWAITING_CLOSURE`)** : dès qu’un cycle passé est terminé et non clos, aucune écriture n’est acceptée dans le mois courant tant que les cycles antérieurs n’ont pas été clôturés dans l’ordre (écran `mpv-cloture` · `PF-J1A-0533` · `N3BPM61END / 7`).
- **Double destination comptable** : une dépense/entrée imputée au **Cycle** affecte le résultat du cycle (capitalisé au Patrimoine à la clôture) ; imputée au **Patrimoine**, elle ajuste directement `bpm.patrimoineDisponible` sans toucher au cycle ni aux plafonds.
- **Enveloppes et parts** : réserver une enveloppe ou une part de tâche ne crée aucun flux financier ; seuls les flux validés sur les tâches consomment la trésorerie. Le budget restant d’une tâche est calculé au prorata du temps restant.
- **Plafonds automatiques (non bloquants)** : créés automatiquement au niveau du total des entrées récurrentes mensuelles lors de la première charge ; un retrait explicite les passe à `removed` sans réinitialisation ultérieure.
- **Idempotence & Concurrence optimiste** : toute création exige `requestKey` (clé unique) ; toute modification/suppression exige `expectedRevision` (`409 STALE_VERSION` en cas d’accès concurrent).
- **Protocole `2IAM` Pivot Autonome (`:3430`)** : l’IA interroge `CHUB.2IAM.SITEMAP.LIRE` + `CHUB.2IAM.ECRANS.LIRE` (`idProjet: "forecast-bpm"`) puis exécute via `CHUB.2IAM.PROTOCOLE.EXECUTER` (Dispatcheur `:3400` → Service Autonome `2IAM` `:3430` → Dispatcheur `:3400` → Jambe 1 `:3410`) avec sa session HMAC unique et verrou `protocole.iso_strict`, sans aucune dépendance à la Jambe 2.

## 3. Cartographie écran par écran (18 écrans · Clés Pivots · `id2IAM / numSeq` · Paramètres CHUB)

### Écran `mpv-quotidien` — Mon quotidien [`PF-J1A-0546` · `N3BPM01END / 1`]

- **Route Angular** : `/mon-projet-de-vie` · **Étape parcours** : Étape 0 · **Parent Sitemap** : Point d’entrée racine
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html) · **Clé Pivot** : `PF-J1A-0546`
- **Rôle fonctionnel** : Point d’entrée central du parcours : synthèse du cycle actif, prochaine action recommandée et ponts vers les 5 étapes.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0531` | **#10** | `N3BPM91ANDNAV_MPV_ACCUEIL` | `NAV_MPV_ACCUEIL` | Retour Mon quotidien | Navigation / UI | — |
| `PF-J1A-0531` | **#11** | `N3BPM102ANDACT_MPV_PERIODE_PRECEDENTE` | `ACT_MPV_PERIODE_PRECEDENTE` | Période précédente | Navigation / UI | — |
| `PF-J1A-0531` | **#12** | `N3BPM112ANDACT_MPV_PERIODE_SUIVANTE` | `ACT_MPV_PERIODE_SUIVANTE` | Période suivante | Navigation / UI | — |
| `PF-J1A-0531` | **#13** | `N3BPM122ANDACT_MPV_PERIODE_AUJOURDHUI` | `ACT_MPV_PERIODE_AUJOURDHUI` | Revenir à aujourd’hui | Navigation / UI | — |
| `PF-J1A-0531` | **#14** | `N3BPM132ANDNAV_MPV_MENU_NOUVEAU` | `NAV_MPV_MENU_NOUVEAU` | Menu Nouveau | Navigation / UI | — |
| `PF-J1A-0531` | **#15** | `N3BPM142ANDNAV_MPV_OUTILS_RAIL` | `NAV_MPV_OUTILS_RAIL` | Afficher les outils | Navigation / UI | — |
| `PF-J1A-0531` | **#16** | `N3BPM152ANDNAV_MPV_PAGE_PRECEDENTE` | `NAV_MPV_PAGE_PRECEDENTE` | Page précédente du parcours | Navigation / UI | — |
| `PF-J1A-0531` | **#17** | `N3BPM162ANDNAV_MPV_PAGE_SUIVANTE` | `NAV_MPV_PAGE_SUIVANTE` | Page suivante du parcours | Navigation / UI | — |
| `PF-J1A-0531` | **#18** | `N3BPM172ANDNAV_MPV_FINALISER_CLOTURE` | `NAV_MPV_FINALISER_CLOTURE` | Finaliser la clôture | Navigation / UI | — |
| `PF-J1A-0101` | **#19** | `N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE` | `ACT_MPV_CREER_DEPENSE_RAPIDE` | Créer une dépense rapide | `CHUB.ENTREE.CREER` | `{"direction":"charge","label":"Courses hebdomadaires","amount":85,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers","status":"planned","requestKey":"rk-entree-exemple"}` |
| `PF-J1A-0101` | **#20** | `N3BPM192ANDACT_MPV_CREER_ENTREE_RAPIDE` | `ACT_MPV_CREER_ENTREE_RAPIDE` | Créer une entrée rapide | `CHUB.ENTREE.CREER` | `{"direction":"charge","label":"Courses hebdomadaires","amount":85,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers","status":"planned","requestKey":"rk-entree-exemple"}` |
| `PF-J1A-0546` | **#21** | `N3BPM202ANDNAV_MPV_PROCHAINE_ETAPE` | `NAV_MPV_PROCHAINE_ETAPE` | Aller à la prochaine étape | Navigation / UI | — |
| `PF-J1A-0546` | **#22** | `N3BPM212ANDNAV_MPV_REGLER_ECHEANCES` | `NAV_MPV_REGLER_ECHEANCES` | Régler les échéances | Navigation / UI | — |
| `PF-J1A-0135` | **#44** | `N2BPM01ANDBACK_MPV_SYNTHESE` | `BACK_MPV_SYNTHESE` | Lire synthèse BPM | `CHUB.PILOTAGE.SYNTHESE.LIRE` | `{}` |
| `PF-J1A-0136` | **#95** | `N2BPM81ANDBACK_MPV_TABLEAU_BORD` | `BACK_MPV_TABLEAU_BORD` | Lire le tableau de bord BPM complet | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | `{}` |

### Écran `mpv-previsions` — Prévisions & Météo [`PF-J1A-0542` · `N3BPM11END / 2`]

- **Route Angular** : `/mon-projet-de-vie/previsions` · **Étape parcours** : Étape 0 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html) · **Clé Pivot** : `PF-J1A-0542`
- **Rôle fonctionnel** : Météo consolidée 3 sections, perspective de trésorerie 3/6/12 cycles et directives d’épargne.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0133` | **#23** | `N3BPM222ANDZONE_MPV_METEO` | `ZONE_MPV_METEO` | Lire la météo BPM | `CHUB.PILOTAGE.METEO.LIRE` | `{}` |
| `PF-J1A-0542` | **#24** | `N3BPM232ANDCHAMP_MPV_HORIZON_CYCLES` | `CHAMP_MPV_HORIZON_CYCLES` | Horizon de cycles (3/6/12) | Navigation / UI | — |
| `PF-J1A-0134` | **#25** | `N3BPM242ANDZONE_MPV_TRESORERIE` | `ZONE_MPV_TRESORERIE` | Lire la perspective trésorerie | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | `{"cycles":6}` |
| `PF-J1A-0542` | **#26** | `N3BPM252ANDNAV_MPV_REGLER_OBJECTIF` | `NAV_MPV_REGLER_OBJECTIF` | Régler mon objectif | Navigation / UI | — |
| `PF-J1A-0130` | **#27** | `N3BPM262ANDZONE_MPV_DIRECTIVES` | `ZONE_MPV_DIRECTIVES` | Lire les directives d’épargne | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | `{}` |

### Écran `mpv-budget` — Budget récurrent [`PF-J1A-0530` · `N3BPM21END / 3`]

- **Route Angular** : `/mon-projet-de-vie/budget` · **Étape parcours** : Étape 1 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html) · **Clé Pivot** : `PF-J1A-0530`
- **Rôle fonctionnel** : Étape 1 : construction des revenus et charges récurrents qui structurent chaque cycle et initialisent les plafonds.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0084` | **#28** | `N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE` | `ACT_MPV_BUDGET_ACTION_PRIMAIRE` | Action primaire budget type | `CHUB.BUDGET.TYPE.LIRE` | `{}` |
| `PF-J1A-0101` | **#29** | `N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC` | `ACT_MPV_AJOUTER_ENTREE_REC` | Ajouter une entrée récurrente | `CHUB.ENTREE.CREER` | `{"direction":"charge","label":"Courses hebdomadaires","amount":85,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers","status":"planned","requestKey":"rk-entree-exemple"}` |
| `PF-J1A-0101` | **#30** | `N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC` | `ACT_MPV_AJOUTER_DEPENSE_REC` | Ajouter une dépense récurrente | `CHUB.ENTREE.CREER` | `{"direction":"charge","label":"Courses hebdomadaires","amount":85,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers","status":"planned","requestKey":"rk-entree-exemple"}` |
| `PF-J1A-0530` | **#31** | `N3BPM302ANDNAV_MPV_VERIFIER_ECHEANCES` | `NAV_MPV_VERIFIER_ECHEANCES` | Vérifier les échéances à régler | Navigation / UI | — |
| `PF-J1A-0530` | **#32** | `N3BPM312ANDNAV_MPV_FIXER_PLAFONDS` | `NAV_MPV_FIXER_PLAFONDS` | Fixer mes plafonds | Navigation / UI | — |
| `PF-J1A-0084` | **#48** | `N2BPM41ANDBACK_MPV_BUDGET_TYPE` | `BACK_MPV_BUDGET_TYPE` | Lire le budget type | `CHUB.BUDGET.TYPE.LIRE` | `{}` |
| `PF-J1A-0102` | **#49** | `N2BPM51ANDBACK_MPV_SIMULER_OPERATION` | `BACK_MPV_SIMULER_OPERATION` | Simuler aperçu d’une opération | `CHUB.MOUVEMENTS.APERCU.SIMULER` | `{"direction":"charge","label":"Aperçu dépense simulée","amount":120,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers"}` |
| `PF-J1A-0162` | **#100** | `N2BPM132ANDBACK_MPV_REGLER_RECURRENCE` | `BACK_MPV_REGLER_RECURRENCE` | Régler une échéance récurrente | `CHUB.RECURRENCE.REGLER_ECHEANCE` | `{"id":"rec_xxx","occurrenceDate":"2026-12-05","realizedAmount":850,"realizedDate":"2026-12-05","requestKey":"rk-settle-exemple"}` |

### Écran `mpv-patrimoine` — Patrimoine [`PF-J1A-0502` · `N3BPM31END / 4`]

- **Route Angular** : `/mon-projet-de-vie/patrimoine` · **Étape parcours** : Étape 5 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html`](../../../../web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html) · **Clé Pivot** : `PF-J1A-0502`
- **Rôle fonctionnel** : Étape 5 : stock patrimonial constitué, liquidités, actifs patrimoniaux, capitalisations et mouvements de projets.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0502` | **#33** | `N3BPM322ANDNAV_MPV_PREPARER_CLOTURE` | `NAV_MPV_PREPARER_CLOTURE` | Préparer la clôture du cycle | Navigation / UI | — |
| `PF-J1A-0502` | **#34** | `N3BPM332ANDNAV_MPV_OBJECTIF_PROJECTION` | `NAV_MPV_OBJECTIF_PROJECTION` | Régler objectif & projection | Navigation / UI | — |
| `PF-J1A-0127` | **#35** | `N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE` | `ZONE_MPV_STOCK_PATRIMOINE` | Lire le stock patrimonial | `CHUB.PATRIMOINE.DETAIL.LIRE` | `{}` |
| `PF-J1A-0502` | **#36** | `N3BPM352ANDNAV_MPV_TOUS_LES_BILANS` | `NAV_MPV_TOUS_LES_BILANS` | Tous les bilans | Navigation / UI | — |
| `PF-J1A-0501` | **#77** | `N3BPM682ANDACT_MPV_OUVRIR_AJOUT_ACTIF` | `ACT_MPV_OUVRIR_AJOUT_ACTIF` | Ouvrir ou fermer le formulaire d’actif patrimonial | Navigation / UI | — |
| `PF-J1A-0122` | **#78** | `N3BPM692ANDACT_MPV_CREER_ACTIF` | `ACT_MPV_CREER_ACTIF` | Enregistrer un actif patrimonial | `CHUB.PATRIMOINE.ACTIFS.CREER` | `{"label":"Livret épargne","assetType":"epargne","acquisitionDate":"2026-12-30","acquisitionValue":5000,"fundingMode":"patrimoine","requestKey":"rk-actif-exemple"}` |
| `PF-J1A-0501` | **#79** | `N3BPM702ANDCHAMP_MPV_LIBELLE_ACTIF` | `CHAMP_MPV_LIBELLE_ACTIF` | Libellé de l’actif patrimonial | Navigation / UI | — |
| `PF-J1A-0501` | **#80** | `N3BPM712ANDCHAMP_MPV_VALEUR_ACTIF` | `CHAMP_MPV_VALEUR_ACTIF` | Valeur d’acquisition de l’actif (€) | Navigation / UI | — |
| `PF-J1A-0501` | **#81** | `N3BPM722ANDCHAMP_MPV_FINANCEMENT_ACTIF` | `CHAMP_MPV_FINANCEMENT_ACTIF` | Mode de financement de l’actif (patrimoine / budget / mixte) | Navigation / UI | — |
| `PF-J1A-0124` | **#111** | `N2BPM242ANDBACK_MPV_ACTIFS_LISTER` | `BACK_MPV_ACTIFS_LISTER` | Lister les actifs patrimoniaux | `CHUB.PATRIMOINE.ACTIFS.LISTER` | `{}` |
| `PF-J1A-0126` | **#112** | `N2BPM252ANDBACK_MPV_ACTIFS_REEVALUER` | `BACK_MPV_ACTIFS_REEVALUER` | Réévaluer un actif patrimonial | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | `{"id":"ast_xxx","expectedRevision":1,"date":"2026-12-30","value":5200,"note":"Valorisation fin d’année"}` |
| `PF-J1A-0121` | **#113** | `N2BPM262ANDBACK_MPV_ACTIFS_CEDER` | `BACK_MPV_ACTIFS_CEDER` | Céder un actif patrimonial | `CHUB.PATRIMOINE.ACTIFS.CEDER` | `{"id":"ast_xxx","expectedRevision":1,"disposalDate":"2026-12-30","disposalValue":5100}` |

### Écran `mpv-objectifs-dates` — Objectifs datés [`PF-J1A-0537` · `N3BPM41END / 5`]

- **Route Angular** : `/mon-projet-de-vie/objectif/echeances` · **Étape parcours** : Étape 5 · **Parent Sitemap** : `mpv-objectif`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html) · **Clé Pivot** : `PF-J1A-0537`
- **Rôle fonctionnel** : Fiche patrimoniale : création, filtrage et couverture des objectifs datés (achat, études, retraite, sécurité, transmission).

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0112` | **#37** | `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE` | `ACT_MPV_OBJECTIF_PRIMAIRE` | Créer un objectif daté | `CHUB.OBJECTIFS.CREER` | `{"label":"Apport résidence principale","type":"achat","date":"2030-06-01","targetToday":25000,"requestKey":"rk-objectif-exemple"}` |
| `PF-J1A-0113` | **#38** | `N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER` | `ACT_MPV_OBJECTIFS_ACTUALISER` | Actualiser les objectifs datés | `CHUB.OBJECTIFS.LISTER` | `{}` |
| `PF-J1A-0537` | **#39** | `N3BPM382ANDCHAMP_MPV_RECHERCHE_OBJECTIF` | `CHAMP_MPV_RECHERCHE_OBJECTIF` | Rechercher un objectif | Navigation / UI | — |
| `PF-J1A-0537` | **#40** | `N3BPM392ANDCHAMP_MPV_FILTRE_TYPE_OBJECTIF` | `CHAMP_MPV_FILTRE_TYPE_OBJECTIF` | Filtrer par type d’objectif | Navigation / UI | — |
| `PF-J1A-0537` | **#41** | `N3BPM402ANDCHAMP_MPV_FILTRE_STATUT_OBJECTIF` | `CHAMP_MPV_FILTRE_STATUT_OBJECTIF` | Filtrer par situation | Navigation / UI | — |
| `PF-J1A-0537` | **#42** | `N3BPM412ANDCHAMP_MPV_TRI_OBJECTIF` | `CHAMP_MPV_TRI_OBJECTIF` | Trier les objectifs | Navigation / UI | — |
| `PF-J1A-0537` | **#43** | `N3BPM422ANDNAV_MPV_OUVRIR_PROJETS` | `NAV_MPV_OUVRIR_PROJETS` | Ouvrir mes projets de la vie | Navigation / UI | — |
| `PF-J1A-0116` | **#51** | `N2BPM71ANDBACK_MPV_SUPPRIMER_OBJECTIF` | `BACK_MPV_SUPPRIMER_OBJECTIF` | Retirer un objectif daté | `CHUB.OBJECTIFS.SUPPRIMER` | `{"id":"obj_xxx","expectedRevision":1}` |
| `PF-J1A-0114` | **#115** | `N2BPM282ANDBACK_MPV_MODIFIER_OBJECTIF` | `BACK_MPV_MODIFIER_OBJECTIF` | Modifier un objectif daté | `CHUB.OBJECTIFS.MODIFIER` | `{"id":"obj_xxx","expectedRevision":1,"label":"Apport révisé","targetToday":30000}` |

### Écran `mpv-objectif` — Objectif & Projection [`PF-J1A-0536` · `N3BPM51END / 6`]

- **Route Angular** : `/mon-projet-de-vie/objectif` · **Étape parcours** : Étape 5 · **Parent Sitemap** : `mpv-patrimoine`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts) · **Clé Pivot** : `PF-J1A-0536`
- **Rôle fonctionnel** : Étape 5 : réglage du cap patrimonial cible, rendement annuel, inflation, horizon et simulation de trajectoire.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0171` | **#73** | `N3BPM642ANDACT_MPV_ENREGISTRER_CAP` | `ACT_MPV_ENREGISTRER_CAP` | Enregistrer le cap patrimonial et les hypothèses | `CHUB.VISION.MODIFIER` | `{"horizonYears":15,"annualReturnPct":3.5,"inflationPct":2,"contribution":400,"contributionCadence":"monthly","wealthTarget":{"objective":120000,"expectedRevision":1}}` |
| `PF-J1A-0112` | **#74** | `N3BPM652ANDACT_MPV_CREER_OBJECTIF_PROJ` | `ACT_MPV_CREER_OBJECTIF_PROJ` | Créer un objectif daté depuis Projection | `CHUB.OBJECTIFS.CREER` | `{"label":"Apport résidence principale","type":"achat","date":"2030-06-01","targetToday":25000,"requestKey":"rk-objectif-exemple"}` |
| `PF-J1A-0497` | **#75** | `N3BPM662ANDACT_MPV_REINITIALISER_CAP` | `ACT_MPV_REINITIALISER_CAP` | Revenir au cap enregistré | Navigation / UI | — |
| `PF-J1A-0497` | **#76** | `N3BPM672ANDCHAMP_MPV_RENDEMENT_ANNUEL` | `CHAMP_MPV_RENDEMENT_ANNUEL` | Hypothèse de rendement annuel (%) | Navigation / UI | — |
| `PF-J1A-0145` | **#110** | `N2BPM232ANDBACK_MPV_PROJECTION` | `BACK_MPV_PROJECTION` | Calculer la projection patrimoniale | `CHUB.PROJECTION.CALCULER` | `{}` |

### Écran `mpv-cloture` — Clôture du cycle [`PF-J1A-0533` · `N3BPM61END / 7`]

- **Route Angular** : `/mon-projet-de-vie/cloture` · **Étape parcours** : Étape 4 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts) · **Clé Pivot** : `PF-J1A-0533`
- **Rôle fonctionnel** : Étape 4 : parcours en 4 sections (points à valider, contrôles de cohérence, synthèse provisoire, finalisation irréversible).

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0478` | **#82** | `N3BPM732ANDNAV_MPV_TOGGLE_POINTS_CLOTURE` | `NAV_MPV_TOGGLE_POINTS_CLOTURE` | Déplier ou replier les points à valider | Navigation / UI | — |
| `PF-J1A-0478` | **#83** | `N3BPM742ANDNAV_MPV_BILAN_DETAIL_CLOTURE` | `NAV_MPV_BILAN_DETAIL_CLOTURE` | Lire le bilan détaillé du cycle | Navigation / UI | — |
| `PF-J1A-0088` | **#84** | `N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE` | `ACT_MPV_OUVRIR_FINALISER_CLOTURE` | Clôturer définitivement le cycle et lancer le suivant | `CHUB.CLOTURE.FINALISER` | `{"periodKey":"2026-11","requestKey":"rk-cloture-exemple"}` |
| `PF-J1A-0089` | **#107** | `N2BPM202ANDBACK_MPV_CLOTURE_LIRE` | `BACK_MPV_CLOTURE_LIRE` | Lire le parcours de clôture du cycle | `CHUB.CLOTURE.PARCOURS.LIRE` | `{}` |
| `PF-J1A-0086` | **#108** | `N2BPM212ANDBACK_MPV_CLOTURE_DECIDER` | `BACK_MPV_CLOTURE_DECIDER` | Enregistrer une décision sur un point de clôture | `CHUB.CLOTURE.DECIDER` | `{"periodKey":"2026-11","itemId":"op_xxx","action":"defer","targetPeriodKey":"2026-12","expectedRevision":1}` |
| `PF-J1A-0088` | **#109** | `N2BPM222ANDBACK_MPV_CLOTURE_FINALISER` | `BACK_MPV_CLOTURE_FINALISER` | Finaliser la clôture du cycle | `CHUB.CLOTURE.FINALISER` | `{"periodKey":"2026-11","requestKey":"rk-cloture-exemple"}` |

### Écran `mpv-projets` — Projets de la vie [`PF-J1A-0545` · `N3BPM71END / 8`]

- **Route Angular** : `/mon-projet-de-vie/projets` · **Étape parcours** : Étape 3 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts) · **Clé Pivot** : `PF-J1A-0545`
- **Rôle fonctionnel** : Étape 3 : création et suivi des projets de la vie, enveloppes réservées et financement Cycle vs Patrimoine.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0158` | **#45** | `N2BPM11ANDBACK_MPV_PROJETS` | `BACK_MPV_PROJETS` | Lire vue d’ensemble des projets | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | `{}` |
| `PF-J1A-0156` | **#102** | `N2BPM152ANDBACK_MPV_CREER_PROJET` | `BACK_MPV_CREER_PROJET` | Créer un projet de la vie | `CHUB.PROJETS.CREER` | `{"title":"Rénovation cuisine","fundingSource":"cycle","requestKey":"rk-projet-exemple"}` |

### Écran `mpv-bilans` — Bilans des cycles [`PF-J1A-0529` · `N3BPM81END / 9`]

- **Route Angular** : `/mon-projet-de-vie/bilans` · **Étape parcours** : Étape 4 · **Parent Sitemap** : `mpv-cloture`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts) · **Clé Pivot** : `PF-J1A-0529`
- **Rôle fonctionnel** : Étape 4 : historique figé de tous les cycles clos, résultats capitalisés et répartition des charges par nature.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0082` | **#47** | `N2BPM31ANDBACK_MPV_BILANS` | `BACK_MPV_BILANS` | Lister les bilans des cycles | `CHUB.BILANS.LISTER` | `{}` |
| `PF-J1A-0466` | **#88** | `N3BPM792ANDNAV_MPV_LIRE_BILAN_EN_COURS` | `NAV_MPV_LIRE_BILAN_EN_COURS` | Lire le bilan du cycle en cours | Navigation / UI | — |
| `PF-J1A-0466` | **#89** | `N3BPM802ANDNAV_MPV_CLOTURER_DEPUIS_BILANS` | `NAV_MPV_CLOTURER_DEPUIS_BILANS` | Clôturer un cycle depuis Bilans | Navigation / UI | — |

### Écran `mpv-mouvements` — Mouvements (Registre) [`PF-J1A-0535` · `N3BPM432END / 52`]

- **Route Angular** : `/mon-projet-de-vie/mouvements` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts) · **Clé Pivot** : `PF-J1A-0535`
- **Rôle fonctionnel** : Étape 2 : registre complet des entrées/dépenses du cycle, import bancaire CSV/OFX et onglets vers Plafonds/Postes.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0535` | **#61** | `N3BPM522ANDNAV_MPV_VOLET_MOUVEMENTS` | `NAV_MPV_VOLET_MOUVEMENTS` | Basculer de volet (Registre / Plafonds / Postes) | Navigation / UI | — |
| `PF-J1A-0101` | **#62** | `N3BPM532ANDACT_MPV_SAISIR_OPERATION` | `ACT_MPV_SAISIR_OPERATION` | Saisir ou régler une opération | `CHUB.ENTREE.CREER` | `{"direction":"charge","label":"Courses hebdomadaires","amount":85,"date":"2026-12-30","cadence":"once","costCenterRef":"std:divers","status":"planned","requestKey":"rk-entree-exemple"}` |
| `PF-J1A-0486` | **#63** | `N3BPM542ANDNAV_MPV_IMPORT_BANCAIRE` | `NAV_MPV_IMPORT_BANCAIRE` | Ouvrir l’import bancaire CSV/OFX | Navigation / UI | — |
| `PF-J1A-0486` | **#64** | `N3BPM552ANDACT_MPV_REINIT_FILTRES_MOUV` | `ACT_MPV_REINIT_FILTRES_MOUV` | Effacer filtres et recherche du registre | Navigation / UI | — |
| `PF-J1A-0486` | **#65** | `N3BPM562ANDNAV_MPV_REVOIR_PLAFONDS` | `NAV_MPV_REVOIR_PLAFONDS` | Revoir les plafonds dépassés | Navigation / UI | — |
| `PF-J1A-0106` | **#90** | `N3BPM812ANDACT_MPV_ANALYSER_IMPORT` | `ACT_MPV_ANALYSER_IMPORT` | Analyser un relevé bancaire CSV / OFX | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | `{"contenu":"date;libelle;montant\n2026-12-15;Courses;-64.50","format":"auto","defaultCostCenterRef":"std:divers"}` |
| `PF-J1A-0107` | **#91** | `N3BPM822ANDACT_MPV_EXECUTER_IMPORT` | `ACT_MPV_EXECUTER_IMPORT` | Exécuter l’import bancaire sélectionné | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | `{"requestKey":"rk-import-exemple","lignes":[{"date":"2026-12-15","direction":"charge","label":"Courses","amount":64.5,"costCenterRef":"std:divers"}],"status":"realized","ignorerDoublons":true}` |
| `PF-J1A-0498` | **#92** | `N3BPM832ANDCHAMP_MPV_CADENCE_OPERATION` | `CHAMP_MPV_CADENCE_OPERATION` | Basculer opération ponctuelle / récurrente | Navigation / UI | — |
| `PF-J1A-0498` | **#93** | `N3BPM842ANDCHAMP_MPV_MONTANT_OPERATION` | `CHAMP_MPV_MONTANT_OPERATION` | Montant de l’opération (€) | Navigation / UI | — |
| `PF-J1A-0498` | **#94** | `N3BPM852ANDCHAMP_MPV_POSTE_OPERATION` | `CHAMP_MPV_POSTE_OPERATION` | Poste de dépense ou revenu (`costCenterRef`) | Navigation / UI | — |
| `PF-J1A-0109` | **#96** | `N2BPM91ANDBACK_MPV_REGISTRE` | `BACK_MPV_REGISTRE` | Lire le registre des flux du cycle | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | `{"direction":"all"}` |
| `PF-J1A-0119` | **#97** | `N2BPM102ANDBACK_MPV_MODIFIER_OPERATION` | `BACK_MPV_MODIFIER_OPERATION` | Modifier une opération existante | `CHUB.OPERATION.MODIFIER` | `{"id":"op_xxx","expectedRevision":1,"label":"Libellé corrigé","amount":90}` |
| `PF-J1A-0120` | **#98** | `N2BPM112ANDBACK_MPV_REGLER_OPERATION` | `BACK_MPV_REGLER_OPERATION` | Valider / régler une opération prévue | `CHUB.OPERATION.REGLER` | `{"id":"op_xxx","expectedRevision":1,"realizedAmount":85,"realizedDate":"2026-12-30"}` |
| `PF-J1A-0117` | **#99** | `N2BPM122ANDBACK_MPV_ANNULER_OPERATION` | `BACK_MPV_ANNULER_OPERATION` | Annuler logiquement une opération | `CHUB.OPERATION.ANNULER` | `{"id":"op_xxx","expectedRevision":1}` |

### Écran `mpv-plafonds` — Plafonds de dépenses [`PF-J1A-0539` · `N3BPM442END / 53`]

- **Route Angular** : `/mon-projet-de-vie/mouvements?volet=plafonds` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-mouvements`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts) · **Clé Pivot** : `PF-J1A-0539`
- **Rôle fonctionnel** : Volet de Mouvements : jauges de consommation par poste, fixation, modification et retrait explicite des plafonds.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0139` | **#46** | `N2BPM21ANDBACK_MPV_PLAFONDS` | `BACK_MPV_PLAFONDS` | Lire plafonds de dépenses | `CHUB.PLAFONDS.LIRE` | `{}` |
| `PF-J1A-0137` | **#50** | `N2BPM61ANDBACK_MPV_SIMULER_PLAFONDS` | `BACK_MPV_SIMULER_PLAFONDS` | Simuler aperçu des plafonds | `CHUB.PLAFONDS.APERCU.SIMULER` | `{"caps":{"std:divers":500}}` |
| `PF-J1A-0138` | **#66** | `N3BPM572ANDACT_MPV_FIXER_PLAFOND` | `ACT_MPV_FIXER_PLAFOND` | Fixer ou modifier un plafond de dépense | `CHUB.PLAFONDS.DEFINIR` | `{"expectedRevision":1,"caps":{"std:divers":500}}` |
| `PF-J1A-0472` | **#67** | `N3BPM582ANDNAV_MPV_AJOUTER_POSTE_PLAFOND` | `NAV_MPV_AJOUTER_POSTE_PLAFOND` | Ajouter un poste de dépenses | Navigation / UI | — |

### Écran `mpv-postes` — Postes et sources [`PF-J1A-0541` · `N3BPM452END / 54`]

- **Route Angular** : `/mon-projet-de-vie/mouvements?volet=postes` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-mouvements`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html) · **Clé Pivot** : `PF-J1A-0541`
- **Rôle fonctionnel** : Volet de Mouvements : catalogue des postes standards (`std:*`) et création de postes personnels (`pers:*`).

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0142` | **#68** | `N3BPM592ANDACT_MPV_CREER_POSTE` | `ACT_MPV_CREER_POSTE` | Ajouter un poste personnel | `CHUB.POSTES.CREER` | `{"label":"Animaux","direction":"charge","requestKey":"rk-poste-exemple"}` |
| `PF-J1A-0141` | **#69** | `N3BPM602ANDACT_MPV_ACTUALISER_POSTES` | `ACT_MPV_ACTUALISER_POSTES` | Actualiser le catalogue des postes | `CHUB.POSTES.CATALOGUE.LIRE` | `{}` |
| `PF-J1A-0541` | **#70** | `N3BPM612ANDCHAMP_MPV_NOM_POSTE` | `CHAMP_MPV_NOM_POSTE` | Libellé du nouveau poste ou source | Navigation / UI | — |
| `PF-J1A-0541` | **#71** | `N3BPM622ANDCHAMP_MPV_SENS_POSTE` | `CHAMP_MPV_SENS_POSTE` | Sens du poste (charge / revenu) | Navigation / UI | — |
| `PF-J1A-0541` | **#72** | `N3BPM632ANDNAV_MPV_VERS_PLAFONDS` | `NAV_MPV_VERS_PLAFONDS` | Fixer un plafond sur ces postes | Navigation / UI | — |
| `PF-J1A-0141` | **#101** | `N2BPM142ANDBACK_MPV_POSTES_LIRE` | `BACK_MPV_POSTES_LIRE` | Lire le catalogue des postes standards et personnels | `CHUB.POSTES.CATALOGUE.LIRE` | `{}` |

### Écran `mpv-poste` — Détail d’un poste [`PF-J1A-0540` · `N3BPM462END / 55`]

- **Route Angular** : `/mon-projet-de-vie/mouvements?volet=poste` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-plafonds`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts) · **Clé Pivot** : `PF-J1A-0540`
- **Rôle fonctionnel** : Volet de Mouvements : détail des flux et évolution d’un poste de dépenses ou de revenus spécifique.

*(Écran d’enveloppe / composition directe ; navigation via le cadre `mpv-cadre.ts` `PF-J1A-0531` · `#10..#20`.)*

### Écran `mpv-calendrier` — Calendrier budgétaire [`PF-J1A-0532` · `N3BPM472END / 56`]

- **Route Angular** : `/mon-projet-de-vie/calendrier` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-quotidien`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts) · **Clé Pivot** : `PF-J1A-0532`
- **Rôle fonctionnel** : Étape 2 : vue calendaire des échéances, événements patrimoniaux et jalons de projets (moteur Calendrier partagé).

*(Écran d’enveloppe / composition directe ; navigation via le cadre `mpv-cadre.ts` `PF-J1A-0531` · `#10..#20`.)*

### Écran `mpv-taches` — Tâches par statut [`PF-J1A-0549` · `N3BPM482END / 57`]

- **Route Angular** : `/mon-projet-de-vie/taches` · **Étape parcours** : Étape 2 · **Parent Sitemap** : `mpv-calendrier`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts) · **Clé Pivot** : `PF-J1A-0549`
- **Rôle fonctionnel** : Étape 2 : tableau des tâches libres et de projets, suivi du temps saisi et rattachement à un projet.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0170` | **#104** | `N2BPM172ANDBACK_MPV_TACHES_LIRE` | `BACK_MPV_TACHES_LIRE` | Lister les tâches par statut | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | `{}` |
| `PF-J1A-0169` | **#105** | `N2BPM182ANDBACK_MPV_CREER_TACHE` | `BACK_MPV_CREER_TACHE` | Créer une tâche libre ou de projet | `CHUB.TACHES.CREER` | `{"title":"Commander plans de travail","coreProjectId":"prj_xxx","plannedHours":8,"requestKey":"rk-tache-exemple"}` |

### Écran `mpv-cycle-reglages` — Réglages du cycle [`PF-J1A-0534` · `N3BPM492END / 58`]

- **Route Angular** : `/mon-projet-de-vie/cloture/reglages` · **Étape parcours** : Étape 4 · **Parent Sitemap** : `mpv-cloture`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html`](../../../../web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html) · **Clé Pivot** : `PF-J1A-0534`
- **Rôle fonctionnel** : Écran secondaire Clôture : configuration du jour d’ancrage (1..28), date de démarrage et historique des clôtures.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0094` | **#85** | `N3BPM762ANDACT_MPV_ENREGISTRER_CYCLE` | `ACT_MPV_ENREGISTRER_CYCLE` | Enregistrer les réglages d’ancrage du cycle | `CHUB.CYCLE.CONFIGURER` | `{"anchorDay":1,"startDate":"2026-12-01","expectedRevision":1}` |
| `PF-J1A-0089` | **#86** | `N3BPM772ANDACT_MPV_ACTUALISER_CYCLE` | `ACT_MPV_ACTUALISER_CYCLE` | Actualiser les réglages et l’état du cycle | `CHUB.CLOTURE.PARCOURS.LIRE` | `{}` |
| `PF-J1A-0534` | **#87** | `N3BPM782ANDNAV_MPV_VERS_CLOTURE` | `NAV_MPV_VERS_CLOTURE` | Ouvrir les cycles à clôturer | Navigation / UI | — |

### Écran `mpv-reglements` — Règlements par cycle [`PF-J1A-0548` · `N3BPM502END / 59`]

- **Route Angular** : `/mon-projet-de-vie/reglements` · **Étape parcours** : Étape 3 · **Parent Sitemap** : `mpv-projets`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts) · **Clé Pivot** : `PF-J1A-0548`
- **Rôle fonctionnel** : Fiche Projets : matrice par cycle des montants attribués et réellement payés sur chaque projet de la vie.

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0110` | **#114** | `N2BPM272ANDBACK_MPV_REGLEMENTS_CYCLE` | `BACK_MPV_REGLEMENTS_CYCLE` | Lire les règlements de projets par cycle | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | `{}` |

### Écran `mpv-projet` — Fiche du projet [`PF-J1A-0544` · `N3BPM512END / 60`]

- **Route Angular** : `/mon-projet-de-vie/projets/:id` · **Étape parcours** : Étape 3 · **Parent Sitemap** : `mpv-projets`
- **Composant source** : [`web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts`](../../../../web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts) · **Clé Pivot** : `PF-J1A-0544`
- **Rôle fonctionnel** : Fiche détaillée d’un projet de la vie (3 vues : aperçu, budget/enveloppe/décisions, tâches et parts).

| Clé Pivot | Seq | ID `2IAM` | Attribut | Libellé | Demande CHUB | Modèle `entree` JSON |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0150` | **#103** | `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE` | `BACK_MPV_ALLOUER_ENVELOPPE` | Allouer une enveloppe à un projet | `CHUB.PROJET.ENVELOPPE.ALLOUER` | `{"id":"bud_xxx","expectedRevision":1,"allocation":4500,"fundingSource":"cycle"}` |
| `PF-J1A-0166` | **#106** | `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE` | `BACK_MPV_DEFINIR_PART_TACHE` | Attribuer une part d’enveloppe à une tâche | `CHUB.TACHE.PART.DEFINIR` | `{"id":"bud_xxx","taskId":"tsk_xxx","expectedRevision":1,"amount":1200}` |

## 4. Parcours opérationnels complets (Humain & IA · 8 scénarios guidés)

### Parcours 1 — Consulter la météo, la trésorerie prévisionnelle et les directives (`bpm.parcours.meteo-et-pilotage`)

> **Objectif** : Évaluer en 3 lectures la santé du cycle en cours, la trajectoire à 6 cycles et les provisions d’épargne conseillées.

1. **#17** (`N3BPM162ANDNAV_MPV_PAGE_SUIVANTE` · `PF-J1A-0531`) — Passer de Mon quotidien à Prévisions & Météo.
2. **#23** (`N3BPM222ANDZONE_MPV_METEO` · `PF-J1A-0133` → `CHUB.PILOTAGE.METEO.LIRE`) — Lire la météo consolidée des 3 sections (CHUB.PILOTAGE.METEO.LIRE).
3. **#25** (`N3BPM242ANDZONE_MPV_TRESORERIE` · `PF-J1A-0134` → `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`) — Lire la perspective de trésorerie sur 3, 6 ou 12 cycles (CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE).
4. **#27** (`N3BPM262ANDZONE_MPV_DIRECTIVES` · `PF-J1A-0130` → `CHUB.PILOTAGE.DIRECTIVES.LIRE`) — Consulter les directives d’épargne liées aux objectifs datés (CHUB.PILOTAGE.DIRECTIVES.LIRE).

### Parcours 2 — Construire le budget récurrent du cycle (Étape 1) (`bpm.parcours.budget-recurrent`)

> **Objectif** : Déclarer les revenus mensuels (base des plafonds automatiques) et les charges fixes récurrentes.

1. **#21** (`N3BPM202ANDNAV_MPV_PROCHAINE_ETAPE` · `PF-J1A-0546`) — Ouvrir l’écran Budget récurrent depuis Mon quotidien.
2. **#28** (`N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE` · `PF-J1A-0084` → `CHUB.BUDGET.TYPE.LIRE`) — Lire le budget type en vigueur (CHUB.BUDGET.TYPE.LIRE).
3. **#29** (`N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC` · `PF-J1A-0101` → `CHUB.ENTREE.CREER`) — Ajouter une entrée récurrente (CHUB.ENTREE.CREER, direction: income, cadence: monthly).
4. **#30** (`N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC` · `PF-J1A-0101` → `CHUB.ENTREE.CREER`) — Ajouter une charge récurrente (CHUB.ENTREE.CREER, direction: charge, cadence: monthly).

### Parcours 3 — Simuler puis enregistrer une opération ponctuelle (Étape 2) (`bpm.parcours.saisie-et-apercu`)

> **Objectif** : Vérifier l’impact sur le solde attendu et les plafonds avant toute écriture ACID.

1. **#62** (`N3BPM532ANDACT_MPV_SAISIR_OPERATION` · `PF-J1A-0101` → `CHUB.ENTREE.CREER`) — Ouvrir l’éditeur d’opération dans Mouvements.
2. **#93** (`N3BPM842ANDCHAMP_MPV_MONTANT_OPERATION` · `PF-J1A-0498`) — Saisir le montant et choisir le poste (`costCenterRef`, ex. std:divers).
3. **#49** (`N2BPM51ANDBACK_MPV_SIMULER_OPERATION` · `PF-J1A-0102` → `CHUB.MOUVEMENTS.APERCU.SIMULER`) — Simuler sans mutation via CHUB.MOUVEMENTS.APERCU.SIMULER et contrôler `capAlerts`.
4. **#19** (`N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE` · `PF-J1A-0101` → `CHUB.ENTREE.CREER`) — Enregistrer l’opération via CHUB.ENTREE.CREER avec `requestKey` idempotent.

### Parcours 4 — Créer un poste personnel et régler son plafond (Étape 2) (`bpm.parcours.plafonds-et-postes`)

> **Objectif** : Ajouter un poste dédié et ajuster ou retirer son plafond de dépense sur le cycle.

1. **#61** (`N3BPM522ANDNAV_MPV_VOLET_MOUVEMENTS` · `PF-J1A-0535`) — Basculer sur l’onglet Plafonds / Postes dans Mouvements.
2. **#67** (`N3BPM582ANDNAV_MPV_AJOUTER_POSTE_PLAFOND` · `PF-J1A-0472`) — Ouvrir le volet Postes et sources.
3. **#70** (`N3BPM612ANDCHAMP_MPV_NOM_POSTE` · `PF-J1A-0541`) — Renseigner le libellé du nouveau poste et son sens (charge ou income).
4. **#68** (`N3BPM592ANDACT_MPV_CREER_POSTE` · `PF-J1A-0142` → `CHUB.POSTES.CREER`) — Créer le poste personnel via CHUB.POSTES.CREER.
5. **#72** (`N3BPM632ANDNAV_MPV_VERS_PLAFONDS` · `PF-J1A-0541`) — Revenir sur le volet Plafonds.
6. **#66** (`N3BPM572ANDACT_MPV_FIXER_PLAFOND` · `PF-J1A-0138` → `CHUB.PLAFONDS.DEFINIR`) — Fixer ou modifier le plafond via CHUB.PLAFONDS.DEFINIR (`expectedRevision` requis).

### Parcours 5 — Importer un relevé bancaire CSV ou OFX sans doublon (Étape 2) (`bpm.parcours.import-bancaire`)

> **Objectif** : Analyser le relevé en aperçu sans écriture, vérifier la déduplication puis exécuter l’import atomique.

1. **#63** (`N3BPM542ANDNAV_MPV_IMPORT_BANCAIRE` · `PF-J1A-0486`) — Ouvrir la boîte de dialogue d’import bancaire depuis Mouvements.
2. **#90** (`N3BPM812ANDACT_MPV_ANALYSER_IMPORT` · `PF-J1A-0106` → `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`) — Analyser le contenu CSV/OFX via CHUB.MOUVEMENTS.IMPORT.APERCEVOIR.
3. **#91** (`N3BPM822ANDACT_MPV_EXECUTER_IMPORT` · `PF-J1A-0107` → `CHUB.MOUVEMENTS.IMPORT.EXECUTER`) — Confirmer les lignes retenues via CHUB.MOUVEMENTS.IMPORT.EXECUTER (`requestKey`).

### Parcours 6 — Créer un projet de la vie, allouer son enveloppe et doter une tâche (Étape 3) (`bpm.parcours.projet-et-taches`)

> **Objectif** : Organiser un projet financé par le cycle ou le patrimoine sans créer de charge comptable tant qu’aucun flux n’est validé.

1. **#43** (`N3BPM422ANDNAV_MPV_OUVRIR_PROJETS` · `PF-J1A-0537`) — Ouvrir l’espace Projets de la vie.
2. **#102** (`N2BPM152ANDBACK_MPV_CREER_PROJET` · `PF-J1A-0156` → `CHUB.PROJETS.CREER`) — Créer le projet via CHUB.PROJETS.CREER (title, fundingSource, requestKey).
3. **#103** (`N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE` · `PF-J1A-0150` → `CHUB.PROJET.ENVELOPPE.ALLOUER`) — Allouer l’enveloppe via CHUB.PROJET.ENVELOPPE.ALLOUER (réservation uniquement).
4. **#105** (`N2BPM182ANDBACK_MPV_CREER_TACHE` · `PF-J1A-0169` → `CHUB.TACHES.CREER`) — Créer une tâche avec heures prévues via CHUB.TACHES.CREER.
5. **#106** (`N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE` · `PF-J1A-0166` → `CHUB.TACHE.PART.DEFINIR`) — Attribuer sa part d’enveloppe via CHUB.TACHE.PART.DEFINIR.

### Parcours 7 — Clôturer un cycle terminé et capitaliser son résultat (Étape 4) (`bpm.parcours.cloture-cycle`)

> **Objectif** : Traiter les points ouverts pour débloquer `canClose`, figer le bilan et transférer une seule fois le résultat au patrimoine.

1. **#18** (`N3BPM172ANDNAV_MPV_FINALISER_CLOTURE` · `PF-J1A-0531`) — Ouvrir l’écran Clôture du cycle.
2. **#107** (`N2BPM202ANDBACK_MPV_CLOTURE_LIRE` · `PF-J1A-0089` → `CHUB.CLOTURE.PARCOURS.LIRE`) — Lire les 4 sections et les points ouverts via CHUB.CLOTURE.PARCOURS.LIRE.
3. **#108** (`N2BPM212ANDBACK_MPV_CLOTURE_DECIDER` · `PF-J1A-0086` → `CHUB.CLOTURE.DECIDER`) — Arbitrer chaque point ouvert via CHUB.CLOTURE.DECIDER (defer / keep / cancel).
4. **#84** (`N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE` · `PF-J1A-0088` → `CHUB.CLOTURE.FINALISER`) — Finaliser irréversiblement le cycle via CHUB.CLOTURE.FINALISER.
5. **#83** (`N3BPM742ANDNAV_MPV_BILAN_DETAIL_CLOTURE` · `PF-J1A-0478`) — Consulter le bilan figé dans Bilans des cycles.

### Parcours 8 — Piloter le patrimoine, créer un actif et poser un objectif daté (Étape 5) (`bpm.parcours.patrimoine-objectifs-actifs`)

> **Objectif** : Consulter liquidités et actifs, ajuster le cap de projection et créer un objectif daté suivi en euros courants.

1. **#35** (`N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE` · `PF-J1A-0127` → `CHUB.PATRIMOINE.DETAIL.LIRE`) — Lire la décomposition patrimoniale via CHUB.PATRIMOINE.DETAIL.LIRE.
2. **#78** (`N3BPM692ANDACT_MPV_CREER_ACTIF` · `PF-J1A-0122` → `CHUB.PATRIMOINE.ACTIFS.CREER`) — Enregistrer un actif patrimonial via CHUB.PATRIMOINE.ACTIFS.CREER (patrimoine / budget / mixte).
3. **#34** (`N3BPM332ANDNAV_MPV_OBJECTIF_PROJECTION` · `PF-J1A-0502`) — Ouvrir Objectif & Projection.
4. **#73** (`N3BPM642ANDACT_MPV_ENREGISTRER_CAP` · `PF-J1A-0171` → `CHUB.VISION.MODIFIER`) — Enregistrer les hypothèses et le cap via CHUB.VISION.MODIFIER.
5. **#37** (`N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE` · `PF-J1A-0112` → `CHUB.OBJECTIFS.CREER`) — Créer un objectif daté via CHUB.OBJECTIFS.CREER (label, type, date, targetToday, requestKey).
6. **#38** (`N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER` · `PF-J1A-0113` → `CHUB.OBJECTIFS.LISTER`) — Relire la liste des objectifs via CHUB.OBJECTIFS.LISTER.

## 5. Récapitulatif structuré Clé Pivot → ID `2IAM` & Séquence (`1..115`) → Toutes commandes `CHUB`

> Regroupé par **Clé Pivot (`PF-J1A-*`)** et trié par **séquence croissante (`#1` → `#115`)** avec retour arrière uniquement pour garder ensemble tous les IDs `2IAM` d’une même Clé Pivot.

### 5.1 Clés Pivots (séquence minimale #1 à #43)

| Clé Pivot (`PF-J1A-*`) · Objet | ID `2IAM` (en propre) | Séq. | Rôle / Type | Toutes les commandes `CHUB` associées |
| :--- | :--- | :---: | :--- | :--- |
| **`PF-J1A-0546`** · `MpvQuotidienPage` | `N3BPM01END` | **#1** | Écran `mpv-quotidien` | *(Écran)* `CHUB.PILOTAGE.SYNTHESE.LIRE`, `CHUB.PILOTAGE.TABLEAU_BORD.LIRE`, `CHUB.PILOTAGE.GESTION_VIE.LIRE`, `CHUB.PILOTAGE.METEO.LIRE`, `CHUB.PILOTAGE.CHIFFRE.LIRE`, `CHUB.ENTREE.CREER`, `CHUB.MOUVEMENTS.LIGNE.DETAIL`, `CHUB.OPERATION.REGLER`, `CHUB.RECURRENCE.REGLER_ECHEANCE`, `CHUB.PLAFONDS.APERCU.SIMULER` |
| ↳ `PF-J1A-0546` | `N3BPM202ANDNAV_MPV_PROCHAINE_ETAPE` | **#21** | Aller à la prochaine étape (`mpv-quotidien`) | Navigation UI → `/mon-projet-de-vie/budget` |
| ↳ `PF-J1A-0546` | `N3BPM212ANDNAV_MPV_REGLER_ECHEANCES` | **#22** | Régler les échéances (`mpv-quotidien`) | Navigation UI → `/mon-projet-de-vie/budget` |
| **`PF-J1A-0542`** · `MpvPrevisionsPage` | `N3BPM11END` | **#2** | Écran `mpv-previsions` | *(Écran)* `CHUB.PILOTAGE.METEO.LIRE`, `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`, `CHUB.PILOTAGE.DIRECTIVES.LIRE` |
| ↳ `PF-J1A-0542` | `N3BPM232ANDCHAMP_MPV_HORIZON_CYCLES` | **#24** | Horizon de cycles (3/6/12) (`mpv-previsions`) | *(Form/Nav)* `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` |
| ↳ `PF-J1A-0542` | `N3BPM252ANDNAV_MPV_REGLER_OBJECTIF` | **#26** | Régler mon objectif (`mpv-previsions`) | Navigation UI → `/mon-projet-de-vie/objectif` |
| **`PF-J1A-0530`** · `MpvBudgetPage` | `N3BPM21END` | **#3** | Écran `mpv-budget` | *(Écran)* `CHUB.BUDGET.TYPE.LIRE`, `CHUB.PILOTAGE.GESTION_VIE.LIRE`, `CHUB.ENTREE.CREER`, `CHUB.MOUVEMENTS.APERCU.SIMULER`, `CHUB.POSTES.CATALOGUE.LIRE`, `CHUB.RECURRENCE.MODIFIER`, `CHUB.RECURRENCE.REGLER_ECHEANCE`, `CHUB.RECURRENCE.ANNULER` |
| ↳ `PF-J1A-0530` | `N3BPM302ANDNAV_MPV_VERIFIER_ECHEANCES` | **#31** | Vérifier les échéances à régler (`mpv-budget`) | Navigation UI → `/mon-projet-de-vie` |
| ↳ `PF-J1A-0530` | `N3BPM312ANDNAV_MPV_FIXER_PLAFONDS` | **#32** | Fixer mes plafonds (`mpv-budget`) | Navigation UI → `/mon-projet-de-vie/mouvements?volet=plafonds` |
| **`PF-J1A-0502`** · `BpmPatrimoineOverviewPage` | `N3BPM31END` | **#4** | Écran `mpv-patrimoine` | *(Écran)* `CHUB.PATRIMOINE.DETAIL.LIRE`, `CHUB.PATRIMOINE.ACTIFS.LISTER`, `CHUB.PATRIMOINE.ACTIFS.LIRE`, `CHUB.PATRIMOINE.ACTIFS.CREER`, `CHUB.PATRIMOINE.ACTIFS.MODIFIER`, `CHUB.PATRIMOINE.ACTIFS.REEVALUER`, `CHUB.PATRIMOINE.ACTIFS.CEDER`, `CHUB.CLOTURES.LISTER`, `CHUB.PILOTAGE.GESTION_VIE.LIRE` |
| ↳ `PF-J1A-0502` | `N3BPM322ANDNAV_MPV_PREPARER_CLOTURE` | **#33** | Préparer la clôture du cycle (`mpv-patrimoine`) | Navigation UI → `/mon-projet-de-vie/cloture` |
| ↳ `PF-J1A-0502` | `N3BPM332ANDNAV_MPV_OBJECTIF_PROJECTION` | **#34** | Régler objectif & projection (`mpv-patrimoine`) | Navigation UI → `/mon-projet-de-vie/objectif` |
| ↳ `PF-J1A-0502` | `N3BPM352ANDNAV_MPV_TOUS_LES_BILANS` | **#36** | Tous les bilans (`mpv-patrimoine`) | Navigation UI → `/mon-projet-de-vie/bilans` |
| **`PF-J1A-0537`** · `MpvObjectifsDatesPage` | `N3BPM41END` | **#5** | Écran `mpv-objectifs-dates` | *(Écran)* `CHUB.OBJECTIFS.LISTER`, `CHUB.OBJECTIFS.CREER`, `CHUB.OBJECTIFS.MODIFIER`, `CHUB.OBJECTIFS.SUPPRIMER`, `CHUB.PROJECTION.CALCULER`, `CHUB.DEMARRAGE.PROFIL.LIRE`, `CHUB.PILOTAGE.SYNTHESE.LIRE` |
| ↳ `PF-J1A-0537` | `N3BPM382ANDCHAMP_MPV_RECHERCHE_OBJECTIF` | **#39** | Rechercher un objectif (`mpv-objectifs-dates`) | *(Form/Nav)* `CHUB.OBJECTIFS.LISTER` |
| ↳ `PF-J1A-0537` | `N3BPM392ANDCHAMP_MPV_FILTRE_TYPE_OBJECTIF` | **#40** | Filtrer par type d’objectif (`mpv-objectifs-dates`) | *(Form/Nav)* `CHUB.OBJECTIFS.LISTER` |
| ↳ `PF-J1A-0537` | `N3BPM402ANDCHAMP_MPV_FILTRE_STATUT_OBJECTIF` | **#41** | Filtrer par situation (`mpv-objectifs-dates`) | *(Form/Nav)* `CHUB.OBJECTIFS.LISTER` |
| ↳ `PF-J1A-0537` | `N3BPM412ANDCHAMP_MPV_TRI_OBJECTIF` | **#42** | Trier les objectifs (`mpv-objectifs-dates`) | *(Form/Nav)* `CHUB.OBJECTIFS.LISTER` |
| ↳ `PF-J1A-0537` | `N3BPM422ANDNAV_MPV_OUVRIR_PROJETS` | **#43** | Ouvrir mes projets de la vie (`mpv-objectifs-dates`) | Navigation UI → `/mon-projet-de-vie/projets` |
| **`PF-J1A-0536`** · `MpvObjectifPage` | `N3BPM51END` | **#6** | Écran `mpv-objectif` | *(Écran)* `CHUB.VISION.MODIFIER`, `CHUB.PATRIMOINE.MODIFIER`, `CHUB.PROJECTION.CALCULER`, `CHUB.OBJECTIFS.CREER`, `CHUB.DEMARRAGE.PROFIL.LIRE`, `CHUB.PILOTAGE.GESTION_VIE.LIRE` |
| **`PF-J1A-0533`** · `MpvCloturePage` | `N3BPM61END` | **#7** | Écran `mpv-cloture` | *(Écran)* `CHUB.CLOTURE.PARCOURS.LIRE`, `CHUB.CLOTURE.DECIDER`, `CHUB.CLOTURE.FINALISER`, `CHUB.BILANS.DETAIL.LIRE`, `CHUB.OPERATION.REGLER`, `CHUB.RECURRENCE.REGLER_ECHEANCE`, `CHUB.PLAFONDS.LIRE`, `CHUB.PROJETS.DETAIL.LIRE`, `CHUB.PROJET.DEPASSEMENT.DECIDER` |
| **`PF-J1A-0545`** · `MpvProjetsPage` | `N3BPM71END` | **#8** | Écran `mpv-projets` | *(Écran)* `CHUB.PROJETS.VUE_ENSEMBLE.LIRE`, `CHUB.PROJETS.CREER`, `CHUB.PROJETS.ADOPTER_NOYAU`, `CHUB.PROJET.ENVELOPPE.ALLOUER`, `CHUB.PROJET.REGLES_COUT.MODIFIER`, `CHUB.TACHES.CREER`, `CHUB.TACHE.PART.DEFINIR`, `CHUB.TACHE.PART.LIBERER`, `CHUB.TACHE.BUDGET.DECIDER`, `CHUB.PROJET.DEPASSEMENT.DEMANDER`, `CHUB.PROJET.DEPASSEMENT.DECIDER`, `CHUB.PROJET.DEPASSEMENTS.FACTURER` |
| **`PF-J1A-0529`** · `MpvBilansPage` | `N3BPM81END` | **#9** | Écran `mpv-bilans` | *(Écran)* `CHUB.BILANS.LISTER`, `CHUB.BILANS.DETAIL.LIRE`, `CHUB.PILOTAGE.GESTION_VIE.LIRE` |
| **`PF-J1A-0531`** · `MpvCadre` | `N3BPM91ANDNAV_MPV_ACCUEIL` | **#10** | Retour Mon quotidien (`mpv-quotidien`) | *(Form/Nav)* `CHUB.CLOTURE.RESUME_CADRE.LIRE`, `CHUB.CYCLE.OUVRIR`, `CHUB.DEMARRAGE.PROFIL.LIRE`, `CHUB.PILOTAGE.GESTION_VIE.LIRE` |
| ↳ `PF-J1A-0531` | `N3BPM102ANDACT_MPV_PERIODE_PRECEDENTE` | **#11** | Période précédente (`mpv-quotidien`) | *(Form/Nav)* `CHUB.PILOTAGE.SYNTHESE.LIRE`, `CHUB.MOUVEMENTS.REGISTRE.LIRE` |
| ↳ `PF-J1A-0531` | `N3BPM112ANDACT_MPV_PERIODE_SUIVANTE` | **#12** | Période suivante (`mpv-quotidien`) | *(Form/Nav)* `CHUB.PILOTAGE.SYNTHESE.LIRE`, `CHUB.MOUVEMENTS.REGISTRE.LIRE` |
| ↳ `PF-J1A-0531` | `N3BPM122ANDACT_MPV_PERIODE_AUJOURDHUI` | **#13** | Revenir à aujourd’hui (`mpv-quotidien`) | *(Form/Nav)* `CHUB.PILOTAGE.SYNTHESE.LIRE`, `CHUB.MOUVEMENTS.REGISTRE.LIRE` |
| ↳ `PF-J1A-0531` | `N3BPM132ANDNAV_MPV_MENU_NOUVEAU` | **#14** | Menu Nouveau (`mpv-quotidien`) | *(Form/Nav)* `CHUB.ENTREE.CREER` |
| ↳ `PF-J1A-0531` | `N3BPM142ANDNAV_MPV_OUTILS_RAIL` | **#15** | Afficher les outils (`mpv-quotidien`) | Navigation UI → `/mon-projet-de-vie` |
| ↳ `PF-J1A-0531` | `N3BPM152ANDNAV_MPV_PAGE_PRECEDENTE` | **#16** | Page précédente du parcours (`mpv-quotidien`) | Navigation UI → `/mon-projet-de-vie/bilans` |
| ↳ `PF-J1A-0531` | `N3BPM162ANDNAV_MPV_PAGE_SUIVANTE` | **#17** | Page suivante du parcours (`mpv-quotidien`) | Navigation UI → `/mon-projet-de-vie/previsions` |
| ↳ `PF-J1A-0531` | `N3BPM172ANDNAV_MPV_FINALISER_CLOTURE` | **#18** | Finaliser la clôture (`mpv-quotidien`) | *(Form/Nav)* `CHUB.CLOTURE.PARCOURS.LIRE`, `CHUB.CLOTURE.FINALISER` |
| **`PF-J1A-0101`** · `CHUB.ENTREE.CREER` | `N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE` | **#19** | Créer une dépense rapide (`mpv-quotidien`) | `CHUB.ENTREE.CREER` |
| ↳ `PF-J1A-0101` | `N3BPM192ANDACT_MPV_CREER_ENTREE_RAPIDE` | **#20** | Créer une entrée rapide (`mpv-quotidien`) | `CHUB.ENTREE.CREER` |
| ↳ `PF-J1A-0101` | `N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC` | **#29** | Ajouter une entrée récurrente (`mpv-budget`) | `CHUB.ENTREE.CREER` |
| ↳ `PF-J1A-0101` | `N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC` | **#30** | Ajouter une dépense récurrente (`mpv-budget`) | `CHUB.ENTREE.CREER` |
| ↳ `PF-J1A-0101` | `N3BPM532ANDACT_MPV_SAISIR_OPERATION` | **#62** | Saisir ou régler une opération (`mpv-mouvements`) | `CHUB.ENTREE.CREER` |
| **`PF-J1A-0133`** · `CHUB.PILOTAGE.METEO.LIRE` | `N3BPM222ANDZONE_MPV_METEO` | **#23** | Lire la météo BPM (`mpv-previsions`) | `CHUB.PILOTAGE.METEO.LIRE` |
| **`PF-J1A-0134`** · `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | `N3BPM242ANDZONE_MPV_TRESORERIE` | **#25** | Lire la perspective trésorerie (`mpv-previsions`) | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` |
| **`PF-J1A-0130`** · `CHUB.PILOTAGE.DIRECTIVES.LIRE` | `N3BPM262ANDZONE_MPV_DIRECTIVES` | **#27** | Lire les directives d’épargne (`mpv-previsions`) | `CHUB.PILOTAGE.DIRECTIVES.LIRE` |
| **`PF-J1A-0084`** · `CHUB.BUDGET.TYPE.LIRE` | `N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE` | **#28** | Action primaire budget type (`mpv-budget`) | `CHUB.BUDGET.TYPE.LIRE` |
| ↳ `PF-J1A-0084` | `N2BPM41ANDBACK_MPV_BUDGET_TYPE` | **#48** | Lire le budget type (`mpv-budget`) | `CHUB.BUDGET.TYPE.LIRE` |
| **`PF-J1A-0127`** · `CHUB.PATRIMOINE.DETAIL.LIRE` | `N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE` | **#35** | Lire le stock patrimonial (`mpv-patrimoine`) | `CHUB.PATRIMOINE.DETAIL.LIRE` |
| **`PF-J1A-0112`** · `CHUB.OBJECTIFS.CREER` | `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE` | **#37** | Créer un objectif daté (`mpv-objectifs-dates`) | `CHUB.OBJECTIFS.CREER` |
| ↳ `PF-J1A-0112` | `N3BPM652ANDACT_MPV_CREER_OBJECTIF_PROJ` | **#74** | Créer un objectif daté depuis Projection (`mpv-objectif`) | `CHUB.OBJECTIFS.CREER` |
| **`PF-J1A-0113`** · `CHUB.OBJECTIFS.LISTER` | `N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER` | **#38** | Actualiser les objectifs datés (`mpv-objectifs-dates`) | `CHUB.OBJECTIFS.LISTER` |

### 5.2 Clés Pivots (séquence minimale #44 à #79)

| Clé Pivot (`PF-J1A-*`) · Objet | ID `2IAM` (en propre) | Séq. | Rôle / Type | Toutes les commandes `CHUB` associées |
| :--- | :--- | :---: | :--- | :--- |
| **`PF-J1A-0135`** · `CHUB.PILOTAGE.SYNTHESE.LIRE` | `N2BPM01ANDBACK_MPV_SYNTHESE` | **#44** | Lire synthèse BPM (`mpv-quotidien`) | `CHUB.PILOTAGE.SYNTHESE.LIRE` |
| **`PF-J1A-0158`** · `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | `N2BPM11ANDBACK_MPV_PROJETS` | **#45** | Lire vue d’ensemble des projets (`mpv-projets`) | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` |
| **`PF-J1A-0139`** · `CHUB.PLAFONDS.LIRE` | `N2BPM21ANDBACK_MPV_PLAFONDS` | **#46** | Lire plafonds de dépenses (`mpv-plafonds`) | `CHUB.PLAFONDS.LIRE` |
| **`PF-J1A-0082`** · `CHUB.BILANS.LISTER` | `N2BPM31ANDBACK_MPV_BILANS` | **#47** | Lister les bilans des cycles (`mpv-bilans`) | `CHUB.BILANS.LISTER` |
| **`PF-J1A-0102`** · `CHUB.MOUVEMENTS.APERCU.SIMULER` | `N2BPM51ANDBACK_MPV_SIMULER_OPERATION` | **#49** | Simuler aperçu d’une opération (`mpv-budget`) | `CHUB.MOUVEMENTS.APERCU.SIMULER` |
| **`PF-J1A-0137`** · `CHUB.PLAFONDS.APERCU.SIMULER` | `N2BPM61ANDBACK_MPV_SIMULER_PLAFONDS` | **#50** | Simuler aperçu des plafonds (`mpv-plafonds`) | `CHUB.PLAFONDS.APERCU.SIMULER` |
| **`PF-J1A-0116`** · `CHUB.OBJECTIFS.SUPPRIMER` | `N2BPM71ANDBACK_MPV_SUPPRIMER_OBJECTIF` | **#51** | Retirer un objectif daté (`mpv-objectifs-dates`) | `CHUB.OBJECTIFS.SUPPRIMER` |
| **`PF-J1A-0535`** · `MpvMouvementsPage` | `N3BPM432END` | **#52** | Écran `mpv-mouvements` | *(Écran)* `CHUB.MOUVEMENTS.REGISTRE.LIRE`, `CHUB.MOUVEMENTS.LIGNE.DETAIL`, `CHUB.MOUVEMENTS.APERCU.SIMULER`, `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`, `CHUB.MOUVEMENTS.IMPORT.EXECUTER`, `CHUB.ENTREE.CREER`, `CHUB.OPERATION.MODIFIER`, `CHUB.OPERATION.REGLER`, `CHUB.OPERATION.ANNULER`, `CHUB.OPERATION.ANNULER_REGLEMENT`, `CHUB.RECURRENCE.MODIFIER`, `CHUB.RECURRENCE.ANNULER`, `CHUB.RECURRENCE.ECARTER_ECHEANCE`, `CHUB.RECURRENCE.RETABLIR_ECHEANCE`, `CHUB.PLAFONDS.LIRE`, `CHUB.POSTES.CATALOGUE.LIRE` |
| ↳ `PF-J1A-0535` | `N3BPM522ANDNAV_MPV_VOLET_MOUVEMENTS` | **#61** | Basculer de volet (Registre / Plafonds / Postes) (`mpv-mouvements`) | Navigation UI → `/mon-projet-de-vie/mouvements?volet=plafonds` |
| **`PF-J1A-0539`** · `MpvPlafondsPage` | `N3BPM442END` | **#53** | Écran `mpv-plafonds` | *(Écran)* `CHUB.PLAFONDS.LIRE`, `CHUB.PLAFONDS.APERCU.SIMULER`, `CHUB.PLAFONDS.DEFINIR`, `CHUB.POSTES.SYNTHESE.LIRE`, `CHUB.POSTES.DETAIL.LIRE` |
| **`PF-J1A-0541`** · `MpvPostesPage` | `N3BPM452END` | **#54** | Écran `mpv-postes` | *(Écran)* `CHUB.POSTES.CATALOGUE.LIRE`, `CHUB.POSTES.CREER`, `CHUB.POSTES.SYNTHESE.LIRE`, `CHUB.PILOTAGE.SYNTHESE.LIRE` |
| ↳ `PF-J1A-0541` | `N3BPM612ANDCHAMP_MPV_NOM_POSTE` | **#70** | Libellé du nouveau poste ou source (`mpv-postes`) | *(Form/Nav)* `CHUB.POSTES.CREER` |
| ↳ `PF-J1A-0541` | `N3BPM622ANDCHAMP_MPV_SENS_POSTE` | **#71** | Sens du poste (charge / revenu) (`mpv-postes`) | *(Form/Nav)* `CHUB.POSTES.CREER` |
| ↳ `PF-J1A-0541` | `N3BPM632ANDNAV_MPV_VERS_PLAFONDS` | **#72** | Fixer un plafond sur ces postes (`mpv-postes`) | Navigation UI → `/mon-projet-de-vie/mouvements?volet=plafonds` |
| **`PF-J1A-0540`** · `MpvPostePage` | `N3BPM462END` | **#55** | Écran `mpv-poste` | *(Écran)* `CHUB.POSTES.DETAIL.LIRE`, `CHUB.PLAFONDS.APERCU.SIMULER`, `CHUB.PLAFONDS.DEFINIR` |
| **`PF-J1A-0532`** · `MpvCalendrierPage` | `N3BPM472END` | **#56** | Écran `mpv-calendrier` | *(Écran)* `CHUB.CALENDRIER.LIRE`, `CHUB.CALENDRIER.LISTER`, `CHUB.CALENDRIER.APERCU.SIMULER`, `CHUB.CALENDRIER.FORMATS.MODIFIER`, `CHUB.CALENDRIER.PREFERENCES.MODIFIER` |
| **`PF-J1A-0549`** · `MpvTachesPage` | `N3BPM482END` | **#57** | Écran `mpv-taches` | *(Écran)* `CHUB.TACHES.VUE_ENSEMBLE.LIRE`, `CHUB.TACHES.CREER`, `CHUB.PROJETS.CREER`, `CHUB.PROJET.REGLES_COUT.MODIFIER` |
| **`PF-J1A-0534`** · `MpvCycleReglagesPage` | `N3BPM492END` | **#58** | Écran `mpv-cycle-reglages` | *(Écran)* `CHUB.CYCLE.CONFIGURER`, `CHUB.CLOTURE.PARCOURS.LIRE`, `CHUB.CLOTURES.LISTER`, `CHUB.PILOTAGE.SYNTHESE.LIRE`, `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` |
| ↳ `PF-J1A-0534` | `N3BPM782ANDNAV_MPV_VERS_CLOTURE` | **#87** | Ouvrir les cycles à clôturer (`mpv-cycle-reglages`) | Navigation UI → `/mon-projet-de-vie/cloture` |
| **`PF-J1A-0548`** · `MpvReglementsPage` | `N3BPM502END` | **#59** | Écran `mpv-reglements` | *(Écran)* `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` |
| **`PF-J1A-0544`** · `MpvProjetPage` | `N3BPM512END` | **#60** | Écran `mpv-projet` | *(Écran)* `CHUB.PROJETS.DETAIL.LIRE`, `CHUB.PROJET.ENVELOPPE.ALLOUER`, `CHUB.PROJET.REGLES_COUT.MODIFIER`, `CHUB.PROJET.ABANDONNER`, `CHUB.PROJET.REPRENDRE`, `CHUB.PROJET.DEPASSEMENT.DEMANDER`, `CHUB.PROJET.DEPASSEMENT.DECIDER`, `CHUB.PROJET.DEPASSEMENTS.FACTURER`, `CHUB.TACHES.CREER`, `CHUB.TACHE.PART.DEFINIR`, `CHUB.TACHE.PART.LIBERER`, `CHUB.TACHE.RETOUR.CONFIGURER`, `CHUB.TACHE.BUDGET.DEMANDER`, `CHUB.TACHE.BUDGET.DECIDER`, `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE`, `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` |
| **`PF-J1A-0486`** · `BpmExpensesPage` | `N3BPM542ANDNAV_MPV_IMPORT_BANCAIRE` | **#63** | Ouvrir l’import bancaire CSV/OFX (`mpv-mouvements`) | *(Form/Nav)* `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`, `CHUB.MOUVEMENTS.IMPORT.EXECUTER` |
| ↳ `PF-J1A-0486` | `N3BPM552ANDACT_MPV_REINIT_FILTRES_MOUV` | **#64** | Effacer filtres et recherche du registre (`mpv-mouvements`) | Navigation UI → `/mon-projet-de-vie/mouvements` |
| ↳ `PF-J1A-0486` | `N3BPM562ANDNAV_MPV_REVOIR_PLAFONDS` | **#65** | Revoir les plafonds dépassés (`mpv-mouvements`) | Navigation UI → `/mon-projet-de-vie/mouvements?volet=plafonds` |
| **`PF-J1A-0138`** · `CHUB.PLAFONDS.DEFINIR` | `N3BPM572ANDACT_MPV_FIXER_PLAFOND` | **#66** | Fixer ou modifier un plafond de dépense (`mpv-plafonds`) | `CHUB.PLAFONDS.DEFINIR` |
| **`PF-J1A-0472`** · `BpmCapsPage` | `N3BPM582ANDNAV_MPV_AJOUTER_POSTE_PLAFOND` | **#67** | Ajouter un poste de dépenses (`mpv-plafonds`) | Navigation UI → `/mon-projet-de-vie/mouvements?volet=postes` |
| **`PF-J1A-0142`** · `CHUB.POSTES.CREER` | `N3BPM592ANDACT_MPV_CREER_POSTE` | **#68** | Ajouter un poste personnel (`mpv-postes`) | `CHUB.POSTES.CREER` |
| **`PF-J1A-0141`** · `CHUB.POSTES.CATALOGUE.LIRE` | `N3BPM602ANDACT_MPV_ACTUALISER_POSTES` | **#69** | Actualiser le catalogue des postes (`mpv-postes`) | `CHUB.POSTES.CATALOGUE.LIRE` |
| ↳ `PF-J1A-0141` | `N2BPM142ANDBACK_MPV_POSTES_LIRE` | **#101** | Lire le catalogue des postes standards et personnels (`mpv-postes`) | `CHUB.POSTES.CATALOGUE.LIRE` |
| **`PF-J1A-0171`** · `CHUB.VISION.MODIFIER` | `N3BPM642ANDACT_MPV_ENREGISTRER_CAP` | **#73** | Enregistrer le cap patrimonial et les hypothèses (`mpv-objectif`) | `CHUB.VISION.MODIFIER` |
| **`PF-J1A-0497`** · `BpmObjectifPage` | `N3BPM662ANDACT_MPV_REINITIALISER_CAP` | **#75** | Revenir au cap enregistré (`mpv-objectif`) | *(Form/Nav)* `CHUB.PROJECTION.CALCULER` |
| ↳ `PF-J1A-0497` | `N3BPM672ANDCHAMP_MPV_RENDEMENT_ANNUEL` | **#76** | Hypothèse de rendement annuel (%) (`mpv-objectif`) | *(Form/Nav)* `CHUB.VISION.MODIFIER`, `CHUB.PROJECTION.CALCULER` |
| **`PF-J1A-0501`** · `BpmPatrimoineAssetsPanel` | `N3BPM682ANDACT_MPV_OUVRIR_AJOUT_ACTIF` | **#77** | Ouvrir ou fermer le formulaire d’actif patrimonial (`mpv-patrimoine`) | *(Form/Nav)* `CHUB.PATRIMOINE.ACTIFS.CREER` |
| ↳ `PF-J1A-0501` | `N3BPM702ANDCHAMP_MPV_LIBELLE_ACTIF` | **#79** | Libellé de l’actif patrimonial (`mpv-patrimoine`) | *(Form/Nav)* `CHUB.PATRIMOINE.ACTIFS.CREER` |
| ↳ `PF-J1A-0501` | `N3BPM712ANDCHAMP_MPV_VALEUR_ACTIF` | **#80** | Valeur d’acquisition de l’actif (€) (`mpv-patrimoine`) | *(Form/Nav)* `CHUB.PATRIMOINE.ACTIFS.CREER` |
| ↳ `PF-J1A-0501` | `N3BPM722ANDCHAMP_MPV_FINANCEMENT_ACTIF` | **#81** | Mode de financement de l’actif (patrimoine / budget / mixte) (`mpv-patrimoine`) | *(Form/Nav)* `CHUB.PATRIMOINE.ACTIFS.CREER` |
| **`PF-J1A-0122`** · `CHUB.PATRIMOINE.ACTIFS.CREER` | `N3BPM692ANDACT_MPV_CREER_ACTIF` | **#78** | Enregistrer un actif patrimonial (`mpv-patrimoine`) | `CHUB.PATRIMOINE.ACTIFS.CREER` |

### 5.3 Clés Pivots (séquence minimale #80 à #115)

| Clé Pivot (`PF-J1A-*`) · Objet | ID `2IAM` (en propre) | Séq. | Rôle / Type | Toutes les commandes `CHUB` associées |
| :--- | :--- | :---: | :--- | :--- |
| **`PF-J1A-0478`** · `BpmClosingPage` | `N3BPM732ANDNAV_MPV_TOGGLE_POINTS_CLOTURE` | **#82** | Déplier ou replier les points à valider (`mpv-cloture`) | Navigation UI → `/mon-projet-de-vie/cloture` |
| ↳ `PF-J1A-0478` | `N3BPM742ANDNAV_MPV_BILAN_DETAIL_CLOTURE` | **#83** | Lire le bilan détaillé du cycle (`mpv-cloture`) | Navigation UI → `/mon-projet-de-vie/bilans` |
| **`PF-J1A-0088`** · `CHUB.CLOTURE.FINALISER` | `N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE` | **#84** | Clôturer définitivement le cycle et lancer le suivant (`mpv-cloture`) | `CHUB.CLOTURE.FINALISER` |
| ↳ `PF-J1A-0088` | `N2BPM222ANDBACK_MPV_CLOTURE_FINALISER` | **#109** | Finaliser la clôture du cycle (`mpv-cloture`) | `CHUB.CLOTURE.FINALISER` |
| **`PF-J1A-0094`** · `CHUB.CYCLE.CONFIGURER` | `N3BPM762ANDACT_MPV_ENREGISTRER_CYCLE` | **#85** | Enregistrer les réglages d’ancrage du cycle (`mpv-cycle-reglages`) | `CHUB.CYCLE.CONFIGURER` |
| **`PF-J1A-0089`** · `CHUB.CLOTURE.PARCOURS.LIRE` | `N3BPM772ANDACT_MPV_ACTUALISER_CYCLE` | **#86** | Actualiser les réglages et l’état du cycle (`mpv-cycle-reglages`) | `CHUB.CLOTURE.PARCOURS.LIRE` |
| ↳ `PF-J1A-0089` | `N2BPM202ANDBACK_MPV_CLOTURE_LIRE` | **#107** | Lire le parcours de clôture du cycle (`mpv-cloture`) | `CHUB.CLOTURE.PARCOURS.LIRE` |
| **`PF-J1A-0466`** · `BpmBilansPage` | `N3BPM792ANDNAV_MPV_LIRE_BILAN_EN_COURS` | **#88** | Lire le bilan du cycle en cours (`mpv-bilans`) | Navigation UI → `/mon-projet-de-vie/bilans` |
| ↳ `PF-J1A-0466` | `N3BPM802ANDNAV_MPV_CLOTURER_DEPUIS_BILANS` | **#89** | Clôturer un cycle depuis Bilans (`mpv-bilans`) | Navigation UI → `/mon-projet-de-vie/cloture` |
| **`PF-J1A-0106`** · `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | `N3BPM812ANDACT_MPV_ANALYSER_IMPORT` | **#90** | Analyser un relevé bancaire CSV / OFX (`mpv-mouvements`) | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` |
| **`PF-J1A-0107`** · `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | `N3BPM822ANDACT_MPV_EXECUTER_IMPORT` | **#91** | Exécuter l’import bancaire sélectionné (`mpv-mouvements`) | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` |
| **`PF-J1A-0498`** · `BpmOperationEditor` | `N3BPM832ANDCHAMP_MPV_CADENCE_OPERATION` | **#92** | Basculer opération ponctuelle / récurrente (`mpv-mouvements`) | *(Form/Nav)* `CHUB.ENTREE.CREER`, `CHUB.MOUVEMENTS.APERCU.SIMULER`, `CHUB.OPERATION.MODIFIER`, `CHUB.RECURRENCE.MODIFIER` |
| ↳ `PF-J1A-0498` | `N3BPM842ANDCHAMP_MPV_MONTANT_OPERATION` | **#93** | Montant de l’opération (€) (`mpv-mouvements`) | *(Form/Nav)* `CHUB.ENTREE.CREER`, `CHUB.MOUVEMENTS.APERCU.SIMULER`, `CHUB.OPERATION.MODIFIER`, `CHUB.RECURRENCE.MODIFIER` |
| ↳ `PF-J1A-0498` | `N3BPM852ANDCHAMP_MPV_POSTE_OPERATION` | **#94** | Poste de dépense ou revenu (`costCenterRef`) (`mpv-mouvements`) | *(Form/Nav)* `CHUB.ENTREE.CREER`, `CHUB.POSTES.CATALOGUE.LIRE`, `CHUB.MOUVEMENTS.APERCU.SIMULER` |
| **`PF-J1A-0136`** · `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | `N2BPM81ANDBACK_MPV_TABLEAU_BORD` | **#95** | Lire le tableau de bord BPM complet (`mpv-quotidien`) | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` |
| **`PF-J1A-0109`** · `CHUB.MOUVEMENTS.REGISTRE.LIRE` | `N2BPM91ANDBACK_MPV_REGISTRE` | **#96** | Lire le registre des flux du cycle (`mpv-mouvements`) | `CHUB.MOUVEMENTS.REGISTRE.LIRE` |
| **`PF-J1A-0119`** · `CHUB.OPERATION.MODIFIER` | `N2BPM102ANDBACK_MPV_MODIFIER_OPERATION` | **#97** | Modifier une opération existante (`mpv-mouvements`) | `CHUB.OPERATION.MODIFIER` |
| **`PF-J1A-0120`** · `CHUB.OPERATION.REGLER` | `N2BPM112ANDBACK_MPV_REGLER_OPERATION` | **#98** | Valider / régler une opération prévue (`mpv-mouvements`) | `CHUB.OPERATION.REGLER` |
| **`PF-J1A-0117`** · `CHUB.OPERATION.ANNULER` | `N2BPM122ANDBACK_MPV_ANNULER_OPERATION` | **#99** | Annuler logiquement une opération (`mpv-mouvements`) | `CHUB.OPERATION.ANNULER` |
| **`PF-J1A-0162`** · `CHUB.RECURRENCE.REGLER_ECHEANCE` | `N2BPM132ANDBACK_MPV_REGLER_RECURRENCE` | **#100** | Régler une échéance récurrente (`mpv-budget`) | `CHUB.RECURRENCE.REGLER_ECHEANCE` |
| **`PF-J1A-0156`** · `CHUB.PROJETS.CREER` | `N2BPM152ANDBACK_MPV_CREER_PROJET` | **#102** | Créer un projet de la vie (`mpv-projets`) | `CHUB.PROJETS.CREER` |
| **`PF-J1A-0150`** · `CHUB.PROJET.ENVELOPPE.ALLOUER` | `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE` | **#103** | Allouer une enveloppe à un projet (`mpv-projet`) | `CHUB.PROJET.ENVELOPPE.ALLOUER` |
| **`PF-J1A-0170`** · `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | `N2BPM172ANDBACK_MPV_TACHES_LIRE` | **#104** | Lister les tâches par statut (`mpv-taches`) | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` |
| **`PF-J1A-0169`** · `CHUB.TACHES.CREER` | `N2BPM182ANDBACK_MPV_CREER_TACHE` | **#105** | Créer une tâche libre ou de projet (`mpv-taches`) | `CHUB.TACHES.CREER` |
| **`PF-J1A-0166`** · `CHUB.TACHE.PART.DEFINIR` | `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE` | **#106** | Attribuer une part d’enveloppe à une tâche (`mpv-projet`) | `CHUB.TACHE.PART.DEFINIR` |
| **`PF-J1A-0086`** · `CHUB.CLOTURE.DECIDER` | `N2BPM212ANDBACK_MPV_CLOTURE_DECIDER` | **#108** | Enregistrer une décision sur un point de clôture (`mpv-cloture`) | `CHUB.CLOTURE.DECIDER` |
| **`PF-J1A-0145`** · `CHUB.PROJECTION.CALCULER` | `N2BPM232ANDBACK_MPV_PROJECTION` | **#110** | Calculer la projection patrimoniale (`mpv-objectif`) | `CHUB.PROJECTION.CALCULER` |
| **`PF-J1A-0124`** · `CHUB.PATRIMOINE.ACTIFS.LISTER` | `N2BPM242ANDBACK_MPV_ACTIFS_LISTER` | **#111** | Lister les actifs patrimoniaux (`mpv-patrimoine`) | `CHUB.PATRIMOINE.ACTIFS.LISTER` |
| **`PF-J1A-0126`** · `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | `N2BPM252ANDBACK_MPV_ACTIFS_REEVALUER` | **#112** | Réévaluer un actif patrimonial (`mpv-patrimoine`) | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` |
| **`PF-J1A-0121`** · `CHUB.PATRIMOINE.ACTIFS.CEDER` | `N2BPM262ANDBACK_MPV_ACTIFS_CEDER` | **#113** | Céder un actif patrimonial (`mpv-patrimoine`) | `CHUB.PATRIMOINE.ACTIFS.CEDER` |
| **`PF-J1A-0110`** · `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | `N2BPM272ANDBACK_MPV_REGLEMENTS_CYCLE` | **#114** | Lire les règlements de projets par cycle (`mpv-reglements`) | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` |
| **`PF-J1A-0114`** · `CHUB.OBJECTIFS.MODIFIER` | `N2BPM282ANDBACK_MPV_MODIFIER_OBJECTIF` | **#115** | Modifier un objectif daté (`mpv-objectifs-dates`) | `CHUB.OBJECTIFS.MODIFIER` |

### 5.4 Complément des 48 autres commandes `CHUB` BPM (`91 / 91` = 100 % de `demandes.mjs`)

| Clé Pivot (`PF-J1A-*`) | Demande `CHUB` BPM (hors ID `2IAM` direct) | Domaine | Méthode & Route | Exposition |
| :---: | :--- | :--- | :--- | :---: |
| `PF-J1A-0081` | `CHUB.BILANS.DETAIL.LIRE` | cloture | `GET /api/mon-projet-de-vie/bilans/:periodKey` | ecran |
| `PF-J1A-0083` | `CHUB.BUDGET.RECURRENCES.LISTER` | mouvements | `GET /api/mon-projet-de-vie/recurrences` | mon-projet-de-vie-bo |
| `PF-J1A-0085` | `CHUB.CLOTURE.APERCU.LIRE` | cloture | `GET /api/mon-projet-de-vie/closures/preview` | mon-projet-de-vie-bo |
| `PF-J1A-0087` | `CHUB.CLOTURE.DIRECTE.EXECUTER` | cloture | `POST /api/mon-projet-de-vie/closures` | mon-projet-de-vie-bo |
| `PF-J1A-0090` | `CHUB.CLOTURE.RESUME_CADRE.LIRE` | cloture | `GET /api/mon-projet-de-vie/closing/brief` | ecran |
| `PF-J1A-0091` | `CHUB.CLOTURES.LISTER` | cloture | `GET /api/mon-projet-de-vie/closures` | ecran |
| `PF-J1A-0092` | `CHUB.COMPOSITION.PREPARATION.LIRE` | composition | `GET /api/mon-projet-de-vie/preparation` | mon-projet-de-vie-bo |
| `PF-J1A-0093` | `CHUB.COMPOSITION.PREPARER` | composition | `POST /api/mon-projet-de-vie/prepare` | mon-projet-de-vie-bo |
| `PF-J1A-0095` | `CHUB.CYCLE.HORLOGE.LIRE` | cycle | `GET /api/mon-projet-de-vie/cycle/clock` | mon-projet-de-vie-bo |
| `PF-J1A-0096` | `CHUB.CYCLE.OUVRIR` | cycle | `POST /api/mon-projet-de-vie/cycle/open` | ecran |
| `PF-J1A-0097` | `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE` | cycle | `GET /api/mon-projet-de-vie/periods/by-date` | mon-projet-de-vie-bo |
| `PF-J1A-0098` | `CHUB.CYCLE.PERIODES.LISTER` | cycle | `GET /api/mon-projet-de-vie/periods` | mon-projet-de-vie-bo |
| `PF-J1A-0099` | `CHUB.DEMARRAGE.EXECUTER` | composition | `POST /api/mon-projet-de-vie/setup` | mon-projet-de-vie-bo |
| `PF-J1A-0100` | `CHUB.DEMARRAGE.PROFIL.LIRE` | composition | `GET /api/mon-projet-de-vie/setup` | ecran |
| `PF-J1A-0103` | `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE` | mouvements | `GET /api/mon-projet-de-vie/due` | mon-projet-de-vie-bo |
| `PF-J1A-0104` | `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE` | mouvements | `GET /api/mon-projet-de-vie/project-flows` | ecran |
| `PF-J1A-0105` | `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` | mouvements | `GET /api/mon-projet-de-vie/history` | ecran |
| `PF-J1A-0108` | `CHUB.MOUVEMENTS.LIGNE.DETAIL` | mouvements | `GET /api/mon-projet-de-vie/lines/:id` | ecran |
| `PF-J1A-0111` | `CHUB.MOUVEMENTS.REVENUS.LIRE` | mouvements | `GET /api/mon-projet-de-vie/incomes` | mon-projet-de-vie-bo |
| `PF-J1A-0115` | `CHUB.OBJECTIFS.PROVISIONS.LIRE` | patrimoine | `GET /api/mon-projet-de-vie/events` | mon-projet-de-vie-bo |
| `PF-J1A-0118` | `CHUB.OPERATION.ANNULER_REGLEMENT` | operations | `POST /api/mon-projet-de-vie/operations/:id/cancel-realization` | ecran |
| `PF-J1A-0123` | `CHUB.PATRIMOINE.ACTIFS.LIRE` | patrimoine | `GET /api/mon-projet-de-vie/patrimoine/assets/:id` | ecran |
| `PF-J1A-0125` | `CHUB.PATRIMOINE.ACTIFS.MODIFIER` | patrimoine | `PUT /api/mon-projet-de-vie/patrimoine/assets/:id` | ecran |
| `PF-J1A-0128` | `CHUB.PATRIMOINE.MODIFIER` | patrimoine | `PUT /api/mon-projet-de-vie/patrimoine` | ecran |
| `PF-J1A-0129` | `CHUB.PILOTAGE.CHIFFRE.LIRE` | pilotage | `GET /api/mon-projet-de-vie/figures/:key` | ecran |
| `PF-J1A-0131` | `CHUB.PILOTAGE.GESTION_VIE.LIRE` | pilotage | `GET /api/mon-projet-de-vie/life-management` | ecran |
| `PF-J1A-0132` | `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` | pilotage | `GET /api/mon-projet-de-vie/impact` | mon-projet-de-vie-bo |
| `PF-J1A-0140` | `CHUB.PLAFONDS.REVUE.LIRE` | postes | `GET /api/mon-projet-de-vie/caps-review` | mon-projet-de-vie-bo |
| `PF-J1A-0143` | `CHUB.POSTES.DETAIL.LIRE` | postes | `GET /api/mon-projet-de-vie/centers/:ref` | ecran |
| `PF-J1A-0144` | `CHUB.POSTES.SYNTHESE.LIRE` | postes | `GET /api/mon-projet-de-vie/centers` | ecran |
| `PF-J1A-0146` | `CHUB.PROJET.ABANDONNER` | projets | `POST /api/mon-projet-de-vie/project-budgets/:id/abandon` | ecran |
| `PF-J1A-0147` | `CHUB.PROJET.DEPASSEMENT.DECIDER` | projets | `POST /api/mon-projet-de-vie/overruns/:id/decision` | ecran |
| `PF-J1A-0148` | `CHUB.PROJET.DEPASSEMENT.DEMANDER` | projets | `POST /api/mon-projet-de-vie/project-budgets/:id/overruns` | ecran |
| `PF-J1A-0149` | `CHUB.PROJET.DEPASSEMENTS.FACTURER` | projets | `POST /api/mon-projet-de-vie/overruns/bill` | ecran |
| `PF-J1A-0151` | `CHUB.PROJET.REGLES_COUT.MODIFIER` | projets | `PUT /api/mon-projet-de-vie/project-budgets/:id/task-cost` | ecran |
| `PF-J1A-0152` | `CHUB.PROJET.REPRENDRE` | projets | `POST /api/mon-projet-de-vie/project-budgets/:id/resume` | ecran |
| `PF-J1A-0153` | `CHUB.PROJETS.ADOPTER_NOYAU` | projets | `POST /api/mon-projet-de-vie/projects/adopt` | ecran |
| `PF-J1A-0154` | `CHUB.PROJETS.BRANCHE_VIE.CREER` | projets | `POST /api/mon-projet-de-vie/life-projects` | mon-projet-de-vie-bo |
| `PF-J1A-0155` | `CHUB.PROJETS.BRANCHES_VIE.LISTER` | projets | `GET /api/mon-projet-de-vie/life-projects` | mon-projet-de-vie-bo |
| `PF-J1A-0157` | `CHUB.PROJETS.DETAIL.LIRE` | projets | `GET /api/mon-projet-de-vie/projects/:id` | ecran |
| `PF-J1A-0159` | `CHUB.RECURRENCE.ANNULER` | operations | `POST /api/mon-projet-de-vie/recurrences/:id/cancel` | ecran |
| `PF-J1A-0160` | `CHUB.RECURRENCE.ECARTER_ECHEANCE` | operations | `POST /api/mon-projet-de-vie/recurrences/:id/skip` | ecran |
| `PF-J1A-0161` | `CHUB.RECURRENCE.MODIFIER` | operations | `PUT /api/mon-projet-de-vie/recurrences/:id` | ecran |
| `PF-J1A-0163` | `CHUB.RECURRENCE.RETABLIR_ECHEANCE` | operations | `POST /api/mon-projet-de-vie/recurrences/:id/restore` | ecran |
| `PF-J1A-0164` | `CHUB.TACHE.BUDGET.DECIDER` | projets | `POST /api/mon-projet-de-vie/task-budget-requests/:id/decision` | ecran |
| `PF-J1A-0165` | `CHUB.TACHE.BUDGET.DEMANDER` | projets | `POST /api/mon-projet-de-vie/project-budgets/:id/requests/:taskId` | ecran |
| `PF-J1A-0167` | `CHUB.TACHE.PART.LIBERER` | projets | `POST /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release` | ecran |
| `PF-J1A-0168` | `CHUB.TACHE.RETOUR.CONFIGURER` | projets | `PUT /api/mon-projet-de-vie/project-budgets/:id/returns/:taskId` | ecran |

## 6. Référence des contrats CHUB BPM (schémas d’entrée exacts & exemples JSON)

### `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` [`PF-J1A-0136`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/dashboard` · **Contrôles `2IAM` liés** : `N2BPM81ANDBACK_MPV_TABLEAU_BORD / 95`
- **Règles métier** : Lecture consolidée du tableau de bord, des métriques du cycle actif et du stock patrimonial.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "periodKey": {
      "type": "string",
      "description": "Période YYYY-MM optionnelle (défaut : cycle courant)."
    }
  }
}
```

### `CHUB.PILOTAGE.SYNTHESE.LIRE` [`PF-J1A-0135`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/summary` · **Contrôles `2IAM` liés** : `N2BPM01ANDBACK_MPV_SYNTHESE / 44`
- **Règles métier** : Retourne le contexte actif (profil, budgets, cycle courant) et les chiffres clés de synthèse.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "periodKey": {
      "type": "string",
      "description": "Clé de période YYYY-MM optionnelle."
    }
  }
}
```

### `CHUB.PILOTAGE.METEO.LIRE` [`PF-J1A-0133`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/meteo` · **Contrôles `2IAM` liés** : `N3BPM222ANDZONE_MPV_METEO / 23`
- **Règles métier** : Calcule la météo consolidée des 3 sections (Mon projet de vie, Gestion de projet, Patrimoine) et la sévérité globale (soleil, eclaircies, nuages, orage).
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` [`PF-J1A-0134`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/financial-outlook` · **Contrôles `2IAM` liés** : `N3BPM242ANDZONE_MPV_TRESORERIE / 25`
- **Règles métier** : Projette la trésorerie et le stock patrimonial sur 3, 6 ou 12 cycles à partir des récurrences et échéances.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "cycles": 6
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "cycles": {
      "type": "integer",
      "enum": [
        3,
        6,
        12
      ],
      "default": 6,
      "description": "Horizon en nombre de cycles."
    }
  }
}
```

### `CHUB.PILOTAGE.DIRECTIVES.LIRE` [`PF-J1A-0130`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/directives` · **Contrôles `2IAM` liés** : `N3BPM262ANDZONE_MPV_DIRECTIVES / 27`
- **Règles métier** : Retourne les provisions mensuelles conseillées pour chaque objectif daté et les échéances à anticiper.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.BUDGET.TYPE.LIRE` [`PF-J1A-0084`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/budget-type` · **Contrôles `2IAM` liés** : `N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE / 28`, `N2BPM41ANDBACK_MPV_BUDGET_TYPE / 48`
- **Règles métier** : Lit les revenus et charges récurrents actifs qui servent de référence au cycle et à l’initialisation automatique des plafonds.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.MOUVEMENTS.REGISTRE.LIRE` [`PF-J1A-0109`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/register` · **Contrôles `2IAM` liés** : `N2BPM91ANDBACK_MPV_REGISTRE / 96`
- **Règles métier** : Liste toutes les opérations ponctuelles et occurrences récurrentes du cycle avec leur état (planned, realized, late, due).
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "direction": "all"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "periodKey": {
      "type": "string",
      "description": "Cycle YYYY-MM (défaut : cycle courant)."
    },
    "direction": {
      "type": "string",
      "enum": [
        "all",
        "charge",
        "income"
      ]
    },
    "scope": {
      "type": "string",
      "enum": [
        "principal",
        "life-with-projects",
        "all"
      ]
    },
    "search": {
      "type": "string"
    }
  }
}
```

### `CHUB.MOUVEMENTS.APERCU.SIMULER` [`PF-J1A-0102`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations/preview` · **Contrôles `2IAM` liés** : `N2BPM51ANDBACK_MPV_SIMULER_OPERATION / 49`
- **Règles métier** : Simulation pure sans écriture en base (`mutation: false`). Retourne before/after du solde attendu, résultat net, stock estimé et alertes de plafonds (`capAlerts`). La date doit appartenir au cycle ouvert ; les cycles antérieurs terminés doivent être clôturés d’abord.
- **Erreurs possibles** : `400 VALIDATION`, `409 CYCLE_AWAITING_CLOSURE`, `422 REFERENCE_NOT_FOUND`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "direction": "charge",
  "label": "Aperçu dépense simulée",
  "amount": 120,
  "date": "2026-12-30",
  "cadence": "once",
  "costCenterRef": "std:divers"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "direction",
    "amount",
    "costCenterRef"
  ],
  "properties": {
    "direction": {
      "type": "string",
      "enum": [
        "charge",
        "income"
      ]
    },
    "label": {
      "type": "string",
      "maxLength": 200
    },
    "amount": {
      "type": "number",
      "minimum": 0.01,
      "description": "Montant positif en euros."
    },
    "date": {
      "type": "string",
      "format": "date",
      "description": "Date YYYY-MM-DD (obligatoire si cadence=once)."
    },
    "firstDate": {
      "type": "string",
      "format": "date",
      "description": "Première date si cadence récurrente."
    },
    "cadence": {
      "type": "string",
      "enum": [
        "once",
        "weekly",
        "monthly",
        "yearly"
      ],
      "default": "once"
    },
    "costCenterRef": {
      "type": "string",
      "description": "Référence de poste (ex. std:divers ou pers:<id> via CHUB.POSTES.CATALOGUE.LIRE)."
    },
    "budgetId": {
      "type": "string",
      "description": "Optionnel : budget principal ou budget de projet."
    },
    "taskId": {
      "type": "string",
      "description": "Optionnel : tâche de projet porteuse du flux."
    }
  }
}
```

### `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` [`PF-J1A-0106`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations/import/preview` · **Contrôles `2IAM` liés** : `N3BPM812ANDACT_MPV_ANALYSER_IMPORT / 90`
- **Règles métier** : Analyse sans écriture les lignes CSV/OFX, détecte les doublons exacts ou probables et prépare la sélection.
- **Erreurs possibles** : `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "contenu": "date;libelle;montant\n2026-12-15;Courses;-64.50",
  "format": "auto",
  "defaultCostCenterRef": "std:divers"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "contenu"
  ],
  "properties": {
    "contenu": {
      "type": "string",
      "minLength": 1,
      "description": "Contenu brut CSV ou OFX."
    },
    "format": {
      "type": "string",
      "enum": [
        "auto",
        "csv",
        "ofx"
      ],
      "default": "auto"
    },
    "budgetId": {
      "type": [
        "string",
        "null"
      ]
    },
    "defaultCostCenterRef": {
      "type": [
        "string",
        "null"
      ]
    },
    "reglesCategorisation": {
      "type": "array",
      "maxItems": 100
    }
  }
}
```

### `CHUB.MOUVEMENTS.IMPORT.EXECUTER` [`PF-J1A-0107`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations/import` · **Contrôles `2IAM` liés** : `N3BPM822ANDACT_MPV_EXECUTER_IMPORT / 91`
- **Règles métier** : Exécution atomique et idempotente de l’import bancaire ; ne recrée jamais les doublons marqués.
- **Erreurs possibles** : `400 VALIDATION`, `409 CYCLE_AWAITING_CLOSURE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "requestKey": "rk-import-exemple",
  "lignes": [
    {
      "date": "2026-12-15",
      "direction": "charge",
      "label": "Courses",
      "amount": 64.5,
      "costCenterRef": "std:divers"
    }
  ],
  "status": "realized",
  "ignorerDoublons": true
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "requestKey"
  ],
  "properties": {
    "requestKey": {
      "type": "string",
      "description": "Clé d’idempotence obligatoire."
    },
    "contenu": {
      "type": "string"
    },
    "lignes": {
      "type": "array",
      "maxItems": 500
    },
    "status": {
      "type": "string",
      "enum": [
        "planned",
        "realized"
      ],
      "default": "realized"
    },
    "ignorerDoublons": {
      "type": "boolean",
      "default": true
    },
    "ignorerDoublonsProbables": {
      "type": "boolean",
      "default": false
    }
  }
}
```

### `CHUB.ENTREE.CREER` [`PF-J1A-0101`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations` · **Contrôles `2IAM` liés** : `N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE / 19`, `N3BPM192ANDACT_MPV_CREER_ENTREE_RAPIDE / 20`, `N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC / 29`, `N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC / 30`, `N3BPM532ANDACT_MPV_SAISIR_OPERATION / 62`
- **Règles métier** : Crée une opération ponctuelle (`cadence: once`) ou une récurrence (`weekly/monthly/yearly`). Une opération réalisée ne peut pas porter une date future (C03). Initialise automatiquement un plafond au montant des entrées récurrentes si le poste n’en a pas encore.
- **Erreurs possibles** : `400 VALIDATION`, `409 CYCLE_AWAITING_CLOSURE`, `422 REFERENCE_NOT_FOUND`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "direction": "charge",
  "label": "Courses hebdomadaires",
  "amount": 85,
  "date": "2026-12-30",
  "cadence": "once",
  "costCenterRef": "std:divers",
  "status": "planned",
  "requestKey": "rk-entree-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "direction",
    "label",
    "amount",
    "costCenterRef",
    "requestKey"
  ],
  "properties": {
    "direction": {
      "type": "string",
      "enum": [
        "charge",
        "income"
      ]
    },
    "label": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "amount": {
      "type": "number",
      "minimum": 0.01
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "firstDate": {
      "type": "string",
      "format": "date"
    },
    "cadence": {
      "type": "string",
      "enum": [
        "once",
        "weekly",
        "monthly",
        "yearly"
      ],
      "default": "once"
    },
    "costCenterRef": {
      "type": "string"
    },
    "status": {
      "type": "string",
      "enum": [
        "planned",
        "realized"
      ],
      "default": "planned"
    },
    "budgetId": {
      "type": "string"
    },
    "taskId": {
      "type": "string"
    },
    "requestKey": {
      "type": "string",
      "description": "Clé d’idempotence obligatoire."
    }
  }
}
```

### `CHUB.OPERATION.MODIFIER` [`PF-J1A-0119`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/operations/:id` · **Contrôles `2IAM` liés** : `N2BPM102ANDBACK_MPV_MODIFIER_OPERATION / 97`
- **Règles métier** : Protégé par verrou optimiste `expectedRevision` ; refusé sur un cycle déjà clos.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`, `409 FORBIDDEN_BY_RULE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "op_xxx",
  "expectedRevision": 1,
  "label": "Libellé corrigé",
  "amount": 90
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    },
    "label": {
      "type": "string"
    },
    "amount": {
      "type": "number",
      "minimum": 0.01
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "costCenterRef": {
      "type": "string"
    }
  }
}
```

### `CHUB.OPERATION.REGLER` [`PF-J1A-0120`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations/:id/realize` · **Contrôles `2IAM` liés** : `N2BPM112ANDBACK_MPV_REGLER_OPERATION / 98`
- **Règles métier** : Fait passer une opération prévue à l’état `realized` ; la date réelle ne peut dépasser la date du jour.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`, `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "op_xxx",
  "expectedRevision": 1,
  "realizedAmount": 85,
  "realizedDate": "2026-12-30"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    },
    "realizedAmount": {
      "type": "number",
      "minimum": 0.01
    },
    "realizedDate": {
      "type": "string",
      "format": "date"
    },
    "accountingDate": {
      "type": "string",
      "format": "date"
    }
  }
}
```

### `CHUB.OPERATION.ANNULER` [`PF-J1A-0117`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/operations/:id/cancel` · **Contrôles `2IAM` liés** : `N2BPM122ANDBACK_MPV_ANNULER_OPERATION / 99`
- **Règles métier** : Annule logiquement une opération (sans suppression physique) et la retire des calculs du cycle.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "op_xxx",
  "expectedRevision": 1
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer"
    }
  }
}
```

### `CHUB.RECURRENCE.REGLER_ECHEANCE` [`PF-J1A-0162`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/recurrences/:id/settle` · **Contrôles `2IAM` liés** : `N2BPM132ANDBACK_MPV_REGLER_RECURRENCE / 100`
- **Règles métier** : Valide une échéance récurrente en opération réalisée idempotente.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 FORBIDDEN_BY_RULE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "rec_xxx",
  "occurrenceDate": "2026-12-05",
  "realizedAmount": 850,
  "realizedDate": "2026-12-05",
  "requestKey": "rk-settle-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "occurrenceDate",
    "requestKey"
  ],
  "properties": {
    "id": {
      "type": "string",
      "description": "Identifiant de la récurrence (`recurrenceId`)."
    },
    "occurrenceDate": {
      "type": "string",
      "format": "date"
    },
    "realizedAmount": {
      "type": "number",
      "minimum": 0.01
    },
    "realizedDate": {
      "type": "string",
      "format": "date"
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.POSTES.CATALOGUE.LIRE` [`PF-J1A-0141`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/cost-centers` · **Contrôles `2IAM` liés** : `N3BPM602ANDACT_MPV_ACTUALISER_POSTES / 69`, `N2BPM142ANDBACK_MPV_POSTES_LIRE / 101`
- **Règles métier** : Liste tous les postes standards (`std:*`) et personnels (`pers:*`) utilisables comme `costCenterRef`.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.POSTES.CREER` [`PF-J1A-0142`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/cost-centers` · **Contrôles `2IAM` liés** : `N3BPM592ANDACT_MPV_CREER_POSTE / 68`
- **Règles métier** : Crée un poste personnel isolé à l’utilisateur connecté (idempotent via `requestKey`).
- **Erreurs possibles** : `400 VALIDATION`, `409 UNIQUENESS_VIOLATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "label": "Animaux",
  "direction": "charge",
  "requestKey": "rk-poste-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "label",
    "direction",
    "requestKey"
  ],
  "properties": {
    "label": {
      "type": "string",
      "minLength": 1,
      "maxLength": 120
    },
    "direction": {
      "type": "string",
      "enum": [
        "charge",
        "income"
      ]
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.PLAFONDS.LIRE` [`PF-J1A-0139`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/spending-caps` · **Contrôles `2IAM` liés** : `N2BPM21ANDBACK_MPV_PLAFONDS / 46`
- **Règles métier** : Lit les plafonds de dépenses par poste, leur consommation du cycle et les dépassements éventuels (informatifs, jamais bloquants).
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "periodKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.PLAFONDS.APERCU.SIMULER` [`PF-J1A-0137`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/caps/preview` · **Contrôles `2IAM` liés** : `N2BPM61ANDBACK_MPV_SIMULER_PLAFONDS / 50`
- **Règles métier** : Simule l’impact d’un ajustement de plafonds sans modifier la base.
- **Erreurs possibles** : `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "caps": {
    "std:divers": 500
  }
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "caps"
  ],
  "properties": {
    "caps": {
      "type": "object",
      "description": "Carte { costCenterRef: montantEuros | null }."
    }
  }
}
```

### `CHUB.PLAFONDS.DEFINIR` [`PF-J1A-0138`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/caps` · **Contrôles `2IAM` liés** : `N3BPM572ANDACT_MPV_FIXER_PLAFOND / 66`
- **Règles métier** : Met à jour les plafonds du budget de vie ; passer `null` retire explicitement un plafond (`status = removed`).
- **Erreurs possibles** : `409 STALE_VERSION`, `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "expectedRevision": 1,
  "caps": {
    "std:divers": 500
  }
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "expectedRevision",
    "caps"
  ],
  "properties": {
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    },
    "caps": {
      "type": "object",
      "description": "Carte { costCenterRef: montantEuros | null (retrait explicite) }."
    }
  }
}
```

### `CHUB.CYCLE.CONFIGURER` [`PF-J1A-0094`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/cycle` · **Contrôles `2IAM` liés** : `N3BPM762ANDACT_MPV_ENREGISTRER_CYCLE / 85`
- **Règles métier** : Configure le jour d’ancrage (1 à 28) et la date de démarrage du cycle mensuel.
- **Erreurs possibles** : `400 VALIDATION`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "anchorDay": 1,
  "startDate": "2026-12-01",
  "expectedRevision": 1
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "anchorDay",
    "expectedRevision"
  ],
  "properties": {
    "anchorDay": {
      "type": "integer",
      "minimum": 1,
      "maximum": 28,
      "description": "Jour d’ancrage mensuel (1..28)."
    },
    "startDate": {
      "type": "string",
      "format": "date"
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    }
  }
}
```

### `CHUB.CLOTURE.PARCOURS.LIRE` [`PF-J1A-0089`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/closing` · **Contrôles `2IAM` liés** : `N3BPM772ANDACT_MPV_ACTUALISER_CYCLE / 86`, `N2BPM202ANDBACK_MPV_CLOTURE_LIRE / 107`
- **Règles métier** : Lit les 4 sections de clôture (points à valider, contrôles de cohérence, synthèse provisoire, verrou `canClose`).
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "periodKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.CLOTURE.DECIDER` [`PF-J1A-0086`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/closing/decisions` · **Contrôles `2IAM` liés** : `N2BPM212ANDBACK_MPV_CLOTURE_DECIDER / 108`
- **Règles métier** : Enregistre la décision de clôture sur un point ouvert (reporter, conserver ou annuler) afin de débloquer `canClose`.
- **Erreurs possibles** : `409 STALE_VERSION`, `409 FORBIDDEN_BY_RULE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "periodKey": "2026-11",
  "itemId": "op_xxx",
  "action": "defer",
  "targetPeriodKey": "2026-12",
  "expectedRevision": 1
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "periodKey",
    "itemId",
    "action",
    "expectedRevision"
  ],
  "properties": {
    "periodKey": {
      "type": "string"
    },
    "itemId": {
      "type": "string"
    },
    "action": {
      "type": "string",
      "enum": [
        "defer",
        "keep",
        "cancel"
      ]
    },
    "targetPeriodKey": {
      "type": [
        "string",
        "null"
      ]
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    }
  }
}
```

### `CHUB.CLOTURE.FINALISER` [`PF-J1A-0088`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/closing/finalize` · **Contrôles `2IAM` liés** : `N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE / 84`, `N2BPM222ANDBACK_MPV_CLOTURE_FINALISER / 109`
- **Règles métier** : Opération irréversible possible uniquement quand `canClose = true` : fige le bilan, transfère une seule fois le résultat signé au Patrimoine (`PT_capitalizations`) et débloque le cycle suivant.
- **Erreurs possibles** : `409 FORBIDDEN_BY_RULE`, `409 UNIQUENESS_VIOLATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "periodKey": "2026-11",
  "requestKey": "rk-cloture-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "periodKey",
    "requestKey"
  ],
  "properties": {
    "periodKey": {
      "type": "string"
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.BILANS.LISTER` [`PF-J1A-0082`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/bilans` · **Contrôles `2IAM` liés** : `N2BPM31ANDBACK_MPV_BILANS / 47`
- **Règles métier** : Liste l’historique de tous les bilans de cycles (clos figés et cycle en cours provisoire) et le cumul capitalisé.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.PATRIMOINE.DETAIL.LIRE` [`PF-J1A-0127`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/patrimoine/detail` · **Contrôles `2IAM` liés** : `N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE / 35`
- **Règles métier** : Lit la décomposition complète : stock d’ouverture, résultats capitalisés, liquidités, valeur des actifs et patrimoine total.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.PATRIMOINE.ACTIFS.LISTER` [`PF-J1A-0124`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/patrimoine/assets` · **Contrôles `2IAM` liés** : `N2BPM242ANDBACK_MPV_ACTIFS_LISTER / 111`
- **Règles métier** : Liste tous les actifs patrimoniaux (`PT_assets`) avec leur méthode de valorisation (composée/linéaire) et valeur courante.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.PATRIMOINE.ACTIFS.CREER` [`PF-J1A-0122`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/patrimoine/assets` · **Contrôles `2IAM` liés** : `N3BPM692ANDACT_MPV_CREER_ACTIF / 78`
- **Règles métier** : Crée un actif patrimonial en une transaction atomique (patrimoine seul = opération blanche à t0, budget seul ou mixte).
- **Erreurs possibles** : `400 VALIDATION`, `409 FORBIDDEN_BY_RULE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "label": "Livret épargne",
  "assetType": "epargne",
  "acquisitionDate": "2026-12-30",
  "acquisitionValue": 5000,
  "fundingMode": "patrimoine",
  "requestKey": "rk-actif-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "label",
    "assetType",
    "acquisitionDate",
    "acquisitionValue",
    "fundingMode",
    "requestKey"
  ],
  "properties": {
    "label": {
      "type": "string",
      "minLength": 1,
      "maxLength": 160
    },
    "assetType": {
      "type": "string"
    },
    "acquisitionDate": {
      "type": "string",
      "format": "date"
    },
    "acquisitionValue": {
      "type": "number",
      "minimum": 0.01
    },
    "fundingMode": {
      "type": "string",
      "enum": [
        "patrimoine",
        "budget",
        "mixed"
      ]
    },
    "patrimoinePart": {
      "type": "number"
    },
    "budgetPart": {
      "type": "number"
    },
    "annualRatePct": {
      "type": [
        "number",
        "null"
      ]
    },
    "valuationMethod": {
      "type": [
        "string",
        "null"
      ],
      "enum": [
        "compound",
        "linear",
        null
      ]
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.PATRIMOINE.ACTIFS.REEVALUER` [`PF-J1A-0126`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/revalue` · **Contrôles `2IAM` liés** : `N2BPM252ANDBACK_MPV_ACTIFS_REEVALUER / 112`
- **Règles métier** : Enregistre une réévaluation manuelle (`PT_asset_valuations`) sans jamais créer de revenu de cycle.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "ast_xxx",
  "expectedRevision": 1,
  "date": "2026-12-30",
  "value": 5200,
  "note": "Valorisation fin d’année"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision",
    "date",
    "value"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer"
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "value": {
      "type": "number",
      "minimum": 0
    },
    "note": {
      "type": "string"
    }
  }
}
```

### `CHUB.PATRIMOINE.ACTIFS.CEDER` [`PF-J1A-0121`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/patrimoine/assets/:id/dispose` · **Contrôles `2IAM` liés** : `N2BPM262ANDBACK_MPV_ACTIFS_CEDER / 113`
- **Règles métier** : Cède un actif et réintègre le produit dans les liquidités patrimoniales sans créer de revenu de cycle.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "ast_xxx",
  "expectedRevision": 1,
  "disposalDate": "2026-12-30",
  "disposalValue": 5100
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision",
    "disposalDate",
    "disposalValue"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer"
    },
    "disposalDate": {
      "type": "string",
      "format": "date"
    },
    "disposalValue": {
      "type": "number",
      "minimum": 0
    }
  }
}
```

### `CHUB.VISION.MODIFIER` [`PF-J1A-0171`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/vision` · **Contrôles `2IAM` liés** : `N3BPM642ANDACT_MPV_ENREGISTRER_CAP / 73`
- **Règles métier** : Met à jour en une seule écriture les hypothèses de projection et la cible patrimoniale (`expectedRevision` requis si `wealthTarget` présent).
- **Erreurs possibles** : `400 VALIDATION`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "horizonYears": 15,
  "annualReturnPct": 3.5,
  "inflationPct": 2,
  "contribution": 400,
  "contributionCadence": "monthly",
  "wealthTarget": {
    "objective": 120000,
    "expectedRevision": 1
  }
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "horizonYears": {
      "type": "integer",
      "minimum": 1,
      "maximum": 60
    },
    "annualReturnPct": {
      "type": [
        "number",
        "null"
      ]
    },
    "inflationPct": {
      "type": "number"
    },
    "contribution": {
      "type": [
        "number",
        "null"
      ]
    },
    "contributionCadence": {
      "type": "string",
      "enum": [
        "weekly",
        "monthly",
        "yearly"
      ]
    },
    "wealthTarget": {
      "type": "object",
      "properties": {
        "objective": {
          "type": [
            "number",
            "null"
          ]
        },
        "expectedRevision": {
          "type": "integer"
        }
      }
    }
  }
}
```

### `CHUB.PROJECTION.CALCULER` [`PF-J1A-0145`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/projection` · **Contrôles `2IAM` liés** : `N2BPM232ANDBACK_MPV_PROJECTION / 110`
- **Règles métier** : Simulation pure (`m_simulateur`) : projette la courbe du patrimoine en euros courants/constants et évalue la couverture de chaque objectif daté.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "horizonYears": {
      "type": "integer"
    },
    "annualReturnPct": {
      "type": "number"
    },
    "inflationPct": {
      "type": "number"
    }
  }
}
```

### `CHUB.OBJECTIFS.LISTER` [`PF-J1A-0113`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/goals` · **Contrôles `2IAM` liés** : `N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER / 38`
- **Règles métier** : Retourne la liste triée par date des objectifs datés actifs (`PT_life_goals`) de l’utilisateur.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.OBJECTIFS.CREER` [`PF-J1A-0112`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/goals` · **Contrôles `2IAM` liés** : `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE / 37`, `N3BPM652ANDACT_MPV_CREER_OBJECTIF_PROJ / 74`
- **Règles métier** : Crée un objectif daté rattaché au patrimoine de l’utilisateur (`201 Created` puis `200 OK replayed:true` sur même `requestKey`).
- **Erreurs possibles** : `400 VALIDATION`, `404 NOT_FOUND`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "label": "Apport résidence principale",
  "type": "achat",
  "date": "2030-06-01",
  "targetToday": 25000,
  "requestKey": "rk-objectif-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "label",
    "type",
    "date",
    "targetToday",
    "requestKey"
  ],
  "properties": {
    "label": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "type": {
      "type": "string",
      "enum": [
        "etudes",
        "retraite",
        "achat",
        "securite",
        "transmission",
        "autre"
      ]
    },
    "date": {
      "type": "string",
      "format": "date",
      "description": "Date cible YYYY-MM-DD."
    },
    "targetToday": {
      "type": "number",
      "minimum": 0.01,
      "description": "Montant visé en euros d’aujourd’hui."
    },
    "requestKey": {
      "type": "string",
      "description": "Clé d’idempotence obligatoire."
    }
  }
}
```

### `CHUB.OBJECTIFS.MODIFIER` [`PF-J1A-0114`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/goals/:id` · **Contrôles `2IAM` liés** : `N2BPM282ANDBACK_MPV_MODIFIER_OBJECTIF / 115`
- **Règles métier** : Mise à jour partielle d’un objectif daté protégée par `expectedRevision`.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "obj_xxx",
  "expectedRevision": 1,
  "label": "Apport révisé",
  "targetToday": 30000
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    },
    "label": {
      "type": "string"
    },
    "type": {
      "type": "string",
      "enum": [
        "etudes",
        "retraite",
        "achat",
        "securite",
        "transmission",
        "autre"
      ]
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "targetToday": {
      "type": "number",
      "minimum": 0.01
    }
  }
}
```

### `CHUB.OBJECTIFS.SUPPRIMER` [`PF-J1A-0116`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/goals/:id/remove` · **Contrôles `2IAM` liés** : `N2BPM71ANDBACK_MPV_SUPPRIMER_OBJECTIF / 51`
- **Règles métier** : Retrait logique d’un objectif daté (`removed = true`, historique conservé).
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "obj_xxx",
  "expectedRevision": 1
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    }
  }
}
```

### `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` [`PF-J1A-0158`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/projects` · **Contrôles `2IAM` liés** : `N2BPM11ANDBACK_MPV_PROJETS / 45`
- **Règles métier** : Retourne tous les projets de la vie, leurs enveloppes, leurs parts attribuées et leur avancement financier/temps.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```

### `CHUB.PROJETS.CREER` [`PF-J1A-0156`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/projects` · **Contrôles `2IAM` liés** : `N2BPM152ANDBACK_MPV_CREER_PROJET / 102`
- **Règles métier** : Crée un projet de la vie (projet noyau + budget de projet associé) sans créer de flux financier à la création.
- **Erreurs possibles** : `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "title": "Rénovation cuisine",
  "fundingSource": "cycle",
  "requestKey": "rk-projet-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "title",
    "requestKey"
  ],
  "properties": {
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 160
    },
    "fundingSource": {
      "type": "string",
      "enum": [
        "cycle",
        "patrimoine"
      ],
      "default": "cycle"
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.PROJET.ENVELOPPE.ALLOUER` [`PF-J1A-0150`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/project-budgets/:id/allocation` · **Contrôles `2IAM` liés** : `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE / 103`
- **Règles métier** : Réservation de moyens uniquement : ne crée ni dépense ni prélèvement sur le patrimoine.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "bud_xxx",
  "expectedRevision": 1,
  "allocation": 4500,
  "fundingSource": "cycle"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "expectedRevision",
    "allocation"
  ],
  "properties": {
    "id": {
      "type": "string",
      "description": "Identifiant du budget de projet (`budgetId`)."
    },
    "expectedRevision": {
      "type": "integer",
      "minimum": 1
    },
    "allocation": {
      "type": "number",
      "minimum": 0
    },
    "fundingSource": {
      "type": "string",
      "enum": [
        "cycle",
        "patrimoine"
      ]
    }
  }
}
```

### `CHUB.TACHES.VUE_ENSEMBLE.LIRE` [`PF-J1A-0170`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/tasks` · **Contrôles `2IAM` liés** : `N2BPM172ANDBACK_MPV_TACHES_LIRE / 104`
- **Règles métier** : Liste toutes les tâches de l’utilisateur (libres ou rattachées à un projet) groupées par statut.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {
    "project": {
      "type": "string"
    }
  }
}
```

### `CHUB.TACHES.CREER` [`PF-J1A-0169`]

- **Route interne CHUB** : `POST /api/mon-projet-de-vie/tasks` · **Contrôles `2IAM` liés** : `N2BPM182ANDBACK_MPV_CREER_TACHE / 105`
- **Règles métier** : Crée une tâche porteuse de temps prévu et de futurs flux d’achat/prestation.
- **Erreurs possibles** : `400 VALIDATION`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "title": "Commander plans de travail",
  "coreProjectId": "prj_xxx",
  "plannedHours": 8,
  "requestKey": "rk-tache-exemple"
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "title",
    "requestKey"
  ],
  "properties": {
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "coreProjectId": {
      "type": [
        "string",
        "null"
      ]
    },
    "plannedHours": {
      "type": [
        "number",
        "null"
      ],
      "minimum": 0
    },
    "requestKey": {
      "type": "string"
    }
  }
}
```

### `CHUB.TACHE.PART.DEFINIR` [`PF-J1A-0166`]

- **Route interne CHUB** : `PUT /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId` · **Contrôles `2IAM` liés** : `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE / 106`
- **Règles métier** : Attribue une part de l’enveloppe à une tâche ; le budget restant de la tâche se calcule au prorata du temps restant.
- **Erreurs possibles** : `404 NOT_FOUND`, `409 STALE_VERSION`, `409 FORBIDDEN_BY_RULE`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{
  "id": "bud_xxx",
  "taskId": "tsk_xxx",
  "expectedRevision": 1,
  "amount": 1200
}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "required": [
    "id",
    "taskId",
    "expectedRevision",
    "amount"
  ],
  "properties": {
    "id": {
      "type": "string"
    },
    "taskId": {
      "type": "string"
    },
    "expectedRevision": {
      "type": "integer"
    },
    "amount": {
      "type": "number",
      "minimum": 0
    }
  }
}
```

### `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` [`PF-J1A-0110`]

- **Route interne CHUB** : `GET /api/mon-projet-de-vie/reglements-par-cycle` · **Contrôles `2IAM` liés** : `N2BPM272ANDBACK_MPV_REGLEMENTS_CYCLE / 114`
- **Règles métier** : Agrège par projet et par cycle les montants attribués et réellement réglés.
- **Erreurs possibles** : `401 AUTH_REQUIRED`
- **Exemple exact de payload `entree` à transmettre à `CHUB.2IAM.PROTOCOLE.EXECUTER` (`payload`)** :
```json
{}
```
- **Schéma d’entrée déclaratif (`schemaEntree`)** :
```json
{
  "type": "object",
  "properties": {}
}
```
