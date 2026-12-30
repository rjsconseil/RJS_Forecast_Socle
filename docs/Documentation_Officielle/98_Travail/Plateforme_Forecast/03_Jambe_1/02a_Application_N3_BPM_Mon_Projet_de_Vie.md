# Jambe 1 · Application N3 — Mon projet de vie (BPM) · Inventaire Clés Pivots `PF-J1A-*` & Mapping `2IAM`

> **Clés Pivots exactes (identiques à `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` onglet `03b_J1_Apps_N3_Demo`)** : **1394 objets & fonctions** sur **228 fichiers** (Back, SQL et Front Angular)
> **Couverture `2IAM` (`forecast-bpm` · SSOT `"2IAM"` · Pivot Autonome `:3430`)** : **115 séquences actives (`1..115`)**, `Σ(seq) = 6670`, **18 écrans**, **69 Clés Pivots porteuses**, **43 contrats CHUB documentés** sur **91 demandes BPM**, **27 fichiers Angular greffés en Anneau 1 pur**
> **Documents liés** : [Manuel BPM PDF `RJSF-BPM-01`](../../BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf) · [Manuel IA-First 3D](../../BPM_Mon_Projet_de_Vie/MANUEL-BPM-IA-FIRST-3D.md) · [Index Liens 3D](../../BPM_Mon_Projet_de_Vie/00_INDEX_BPM_ET_LIENS_3D.md) · [Cartographie Excel 2IAM BPM](../../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx) · [Pilotage Plateforme Excel](../00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx)

---

## 1. Récapitulatif structuré par Clé Pivot `PF-J1A-*` → ID `2IAM` & Séquence (`1..115`) → Toutes commandes `CHUB`

> **Règle de tri** : regroupement strict par **Clé Pivot (`PF-J1A-*`)**, ordonné par **séquence minimale croissante (`#1` → `#115`)** (avec retour arrière ponctuel uniquement pour maintenir ensemble tous les IDs `2IAM` d’une même Clé Pivot).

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

---

## 2. Complément des 48 autres commandes `CHUB` BPM (`demandes.mjs` · couverture totale 91/91)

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

---

## 3. Index séquentiel plat `1..115` (`numSeq` croissant)

| Clé Pivot | Seq | ID `2IAM` | Attribut | Type | Écran | Demande CHUB | Fichier source (ligne) |
| :--- | ---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0546` | 1 | `N3BPM01END` | — | ecran | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html:1` |
| `PF-J1A-0542` | 2 | `N3BPM11END` | — | ecran | `mpv-previsions` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:1` |
| `PF-J1A-0530` | 3 | `N3BPM21END` | — | ecran | `mpv-budget` | — | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:1` |
| `PF-J1A-0502` | 4 | `N3BPM31END` | — | ecran | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html:1` |
| `PF-J1A-0537` | 5 | `N3BPM41END` | — | ecran | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:1` |
| `PF-J1A-0536` | 6 | `N3BPM51END` | — | ecran | `mpv-objectif` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts:11` |
| `PF-J1A-0533` | 7 | `N3BPM61END` | — | ecran | `mpv-cloture` | — | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts:11` |
| `PF-J1A-0545` | 8 | `N3BPM71END` | — | ecran | `mpv-projets` | — | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts:11` |
| `PF-J1A-0529` | 9 | `N3BPM81END` | — | ecran | `mpv-bilans` | — | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts:11` |
| `PF-J1A-0531` | 10 | `N3BPM91ANDNAV_MPV_ACCUEIL` | `NAV_MPV_ACCUEIL` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:31` |
| `PF-J1A-0531` | 11 | `N3BPM102ANDACT_MPV_PERIODE_PRECEDENTE` | `ACT_MPV_PERIODE_PRECEDENTE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:56` |
| `PF-J1A-0531` | 12 | `N3BPM112ANDACT_MPV_PERIODE_SUIVANTE` | `ACT_MPV_PERIODE_SUIVANTE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:58` |
| `PF-J1A-0531` | 13 | `N3BPM122ANDACT_MPV_PERIODE_AUJOURDHUI` | `ACT_MPV_PERIODE_AUJOURDHUI` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:59` |
| `PF-J1A-0531` | 14 | `N3BPM132ANDNAV_MPV_MENU_NOUVEAU` | `NAV_MPV_MENU_NOUVEAU` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:63` |
| `PF-J1A-0531` | 15 | `N3BPM142ANDNAV_MPV_OUTILS_RAIL` | `NAV_MPV_OUTILS_RAIL` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:76` |
| `PF-J1A-0531` | 16 | `N3BPM152ANDNAV_MPV_PAGE_PRECEDENTE` | `NAV_MPV_PAGE_PRECEDENTE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:83` |
| `PF-J1A-0531` | 17 | `N3BPM162ANDNAV_MPV_PAGE_SUIVANTE` | `NAV_MPV_PAGE_SUIVANTE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:89` |
| `PF-J1A-0531` | 18 | `N3BPM172ANDNAV_MPV_FINALISER_CLOTURE` | `NAV_MPV_FINALISER_CLOTURE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:101` |
| `PF-J1A-0101` | 19 | `N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE` | `ACT_MPV_CREER_DEPENSE_RAPIDE` | bouton_action_back | `mpv-quotidien` | `CHUB.ENTREE.CREER` | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:157` |
| `PF-J1A-0101` | 20 | `N3BPM192ANDACT_MPV_CREER_ENTREE_RAPIDE` | `ACT_MPV_CREER_ENTREE_RAPIDE` | bouton_action_back | `mpv-quotidien` | `CHUB.ENTREE.CREER` | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts:160` |
| `PF-J1A-0546` | 21 | `N3BPM202ANDNAV_MPV_PROCHAINE_ETAPE` | `NAV_MPV_PROCHAINE_ETAPE` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html:6` |
| `PF-J1A-0546` | 22 | `N3BPM212ANDNAV_MPV_REGLER_ECHEANCES` | `NAV_MPV_REGLER_ECHEANCES` | bouton_navigation | `mpv-quotidien` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.html:9` |
| `PF-J1A-0133` | 23 | `N3BPM222ANDZONE_MPV_METEO` | `ZONE_MPV_METEO` | zone_affichage | `mpv-previsions` | `CHUB.PILOTAGE.METEO.LIRE` | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:3` |
| `PF-J1A-0542` | 24 | `N3BPM232ANDCHAMP_MPV_HORIZON_CYCLES` | `CHAMP_MPV_HORIZON_CYCLES` | liste_selection | `mpv-previsions` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:41` |
| `PF-J1A-0134` | 25 | `N3BPM242ANDZONE_MPV_TRESORERIE` | `ZONE_MPV_TRESORERIE` | zone_affichage | `mpv-previsions` | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:37` |
| `PF-J1A-0542` | 26 | `N3BPM252ANDNAV_MPV_REGLER_OBJECTIF` | `NAV_MPV_REGLER_OBJECTIF` | bouton_navigation | `mpv-previsions` | — | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:86` |
| `PF-J1A-0130` | 27 | `N3BPM262ANDZONE_MPV_DIRECTIVES` | `ZONE_MPV_DIRECTIVES` | zone_affichage | `mpv-previsions` | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.html:83` |
| `PF-J1A-0084` | 28 | `N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE` | `ACT_MPV_BUDGET_ACTION_PRIMAIRE` | bouton_action_back | `mpv-budget` | `CHUB.BUDGET.TYPE.LIRE` | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:12` |
| `PF-J1A-0101` | 29 | `N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC` | `ACT_MPV_AJOUTER_ENTREE_REC` | bouton_action_back | `mpv-budget` | `CHUB.ENTREE.CREER` | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:14` |
| `PF-J1A-0101` | 30 | `N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC` | `ACT_MPV_AJOUTER_DEPENSE_REC` | bouton_action_back | `mpv-budget` | `CHUB.ENTREE.CREER` | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:15` |
| `PF-J1A-0530` | 31 | `N3BPM302ANDNAV_MPV_VERIFIER_ECHEANCES` | `NAV_MPV_VERIFIER_ECHEANCES` | bouton_navigation | `mpv-budget` | — | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:16` |
| `PF-J1A-0530` | 32 | `N3BPM312ANDNAV_MPV_FIXER_PLAFONDS` | `NAV_MPV_FIXER_PLAFONDS` | bouton_navigation | `mpv-budget` | — | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.html:17` |
| `PF-J1A-0502` | 33 | `N3BPM322ANDNAV_MPV_PREPARER_CLOTURE` | `NAV_MPV_PREPARER_CLOTURE` | bouton_navigation | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html:13` |
| `PF-J1A-0502` | 34 | `N3BPM332ANDNAV_MPV_OBJECTIF_PROJECTION` | `NAV_MPV_OBJECTIF_PROJECTION` | bouton_navigation | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html:15` |
| `PF-J1A-0127` | 35 | `N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE` | `ZONE_MPV_STOCK_PATRIMOINE` | zone_affichage | `mpv-patrimoine` | `CHUB.PATRIMOINE.DETAIL.LIRE` | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html:18` |
| `PF-J1A-0502` | 36 | `N3BPM352ANDNAV_MPV_TOUS_LES_BILANS` | `NAV_MPV_TOUS_LES_BILANS` | bouton_navigation | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.html:60` |
| `PF-J1A-0112` | 37 | `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE` | `ACT_MPV_OBJECTIF_PRIMAIRE` | bouton_action_back | `mpv-objectifs-dates` | `CHUB.OBJECTIFS.CREER` | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:4` |
| `PF-J1A-0113` | 38 | `N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER` | `ACT_MPV_OBJECTIFS_ACTUALISER` | bouton_action_back | `mpv-objectifs-dates` | `CHUB.OBJECTIFS.LISTER` | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:8` |
| `PF-J1A-0537` | 39 | `N3BPM382ANDCHAMP_MPV_RECHERCHE_OBJECTIF` | `CHAMP_MPV_RECHERCHE_OBJECTIF` | champ_saisie | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:12` |
| `PF-J1A-0537` | 40 | `N3BPM392ANDCHAMP_MPV_FILTRE_TYPE_OBJECTIF` | `CHAMP_MPV_FILTRE_TYPE_OBJECTIF` | liste_selection | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:13` |
| `PF-J1A-0537` | 41 | `N3BPM402ANDCHAMP_MPV_FILTRE_STATUT_OBJECTIF` | `CHAMP_MPV_FILTRE_STATUT_OBJECTIF` | liste_selection | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:16` |
| `PF-J1A-0537` | 42 | `N3BPM412ANDCHAMP_MPV_TRI_OBJECTIF` | `CHAMP_MPV_TRI_OBJECTIF` | liste_selection | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:20` |
| `PF-J1A-0537` | 43 | `N3BPM422ANDNAV_MPV_OUVRIR_PROJETS` | `NAV_MPV_OUVRIR_PROJETS` | bouton_navigation | `mpv-objectifs-dates` | — | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.html:80` |
| `PF-J1A-0135` | 44 | `N2BPM01ANDBACK_MPV_SYNTHESE` | `BACK_MPV_SYNTHESE` | entree_passerelle | `mpv-quotidien` | `CHUB.PILOTAGE.SYNTHESE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0158` | 45 | `N2BPM11ANDBACK_MPV_PROJETS` | `BACK_MPV_PROJETS` | entree_passerelle | `mpv-projets` | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0139` | 46 | `N2BPM21ANDBACK_MPV_PLAFONDS` | `BACK_MPV_PLAFONDS` | entree_passerelle | `mpv-plafonds` | `CHUB.PLAFONDS.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0082` | 47 | `N2BPM31ANDBACK_MPV_BILANS` | `BACK_MPV_BILANS` | entree_passerelle | `mpv-bilans` | `CHUB.BILANS.LISTER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0084` | 48 | `N2BPM41ANDBACK_MPV_BUDGET_TYPE` | `BACK_MPV_BUDGET_TYPE` | entree_passerelle | `mpv-budget` | `CHUB.BUDGET.TYPE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0102` | 49 | `N2BPM51ANDBACK_MPV_SIMULER_OPERATION` | `BACK_MPV_SIMULER_OPERATION` | entree_passerelle | `mpv-budget` | `CHUB.MOUVEMENTS.APERCU.SIMULER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0137` | 50 | `N2BPM61ANDBACK_MPV_SIMULER_PLAFONDS` | `BACK_MPV_SIMULER_PLAFONDS` | entree_passerelle | `mpv-plafonds` | `CHUB.PLAFONDS.APERCU.SIMULER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0116` | 51 | `N2BPM71ANDBACK_MPV_SUPPRIMER_OBJECTIF` | `BACK_MPV_SUPPRIMER_OBJECTIF` | entree_passerelle | `mpv-objectifs-dates` | `CHUB.OBJECTIFS.SUPPRIMER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0535` | 52 | `N3BPM432END` | — | ecran | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts:19` |
| `PF-J1A-0539` | 53 | `N3BPM442END` | — | ecran | `mpv-plafonds` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts:12` |
| `PF-J1A-0541` | 54 | `N3BPM452END` | — | ecran | `mpv-postes` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:2` |
| `PF-J1A-0540` | 55 | `N3BPM462END` | — | ecran | `mpv-poste` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts:16` |
| `PF-J1A-0532` | 56 | `N3BPM472END` | — | ecran | `mpv-calendrier` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts:15` |
| `PF-J1A-0549` | 57 | `N3BPM482END` | — | ecran | `mpv-taches` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts:11` |
| `PF-J1A-0534` | 58 | `N3BPM492END` | — | ecran | `mpv-cycle-reglages` | — | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html:3` |
| `PF-J1A-0548` | 59 | `N3BPM502END` | — | ecran | `mpv-reglements` | — | `web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts:11` |
| `PF-J1A-0544` | 60 | `N3BPM512END` | — | ecran | `mpv-projet` | — | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts:11` |
| `PF-J1A-0535` | 61 | `N3BPM522ANDNAV_MPV_VOLET_MOUVEMENTS` | `NAV_MPV_VOLET_MOUVEMENTS` | bouton_navigation | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts:20` |
| `PF-J1A-0101` | 62 | `N3BPM532ANDACT_MPV_SAISIR_OPERATION` | `ACT_MPV_SAISIR_OPERATION` | bouton_action_back | `mpv-mouvements` | `CHUB.ENTREE.CREER` | `web/src/app/mon-projet-de-vie/vues/expenses.html:11` |
| `PF-J1A-0486` | 63 | `N3BPM542ANDNAV_MPV_IMPORT_BANCAIRE` | `NAV_MPV_IMPORT_BANCAIRE` | bouton_navigation | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/vues/expenses.html:18` |
| `PF-J1A-0486` | 64 | `N3BPM552ANDACT_MPV_REINIT_FILTRES_MOUV` | `ACT_MPV_REINIT_FILTRES_MOUV` | bouton_navigation | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/vues/expenses.html:20` |
| `PF-J1A-0486` | 65 | `N3BPM562ANDNAV_MPV_REVOIR_PLAFONDS` | `NAV_MPV_REVOIR_PLAFONDS` | bouton_navigation | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/vues/expenses.html:24` |
| `PF-J1A-0138` | 66 | `N3BPM572ANDACT_MPV_FIXER_PLAFOND` | `ACT_MPV_FIXER_PLAFOND` | bouton_action_back | `mpv-plafonds` | `CHUB.PLAFONDS.DEFINIR` | `web/src/app/mon-projet-de-vie/vues/caps.html:11` |
| `PF-J1A-0472` | 67 | `N3BPM582ANDNAV_MPV_AJOUTER_POSTE_PLAFOND` | `NAV_MPV_AJOUTER_POSTE_PLAFOND` | bouton_navigation | `mpv-plafonds` | — | `web/src/app/mon-projet-de-vie/vues/caps.html:13` |
| `PF-J1A-0142` | 68 | `N3BPM592ANDACT_MPV_CREER_POSTE` | `ACT_MPV_CREER_POSTE` | bouton_action_back | `mpv-postes` | `CHUB.POSTES.CREER` | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:13` |
| `PF-J1A-0141` | 69 | `N3BPM602ANDACT_MPV_ACTUALISER_POSTES` | `ACT_MPV_ACTUALISER_POSTES` | bouton_action_back | `mpv-postes` | `CHUB.POSTES.CATALOGUE.LIRE` | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:22` |
| `PF-J1A-0541` | 70 | `N3BPM612ANDCHAMP_MPV_NOM_POSTE` | `CHAMP_MPV_NOM_POSTE` | champ_saisie | `mpv-postes` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:81` |
| `PF-J1A-0541` | 71 | `N3BPM622ANDCHAMP_MPV_SENS_POSTE` | `CHAMP_MPV_SENS_POSTE` | liste_selection | `mpv-postes` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:86` |
| `PF-J1A-0541` | 72 | `N3BPM632ANDNAV_MPV_VERS_PLAFONDS` | `NAV_MPV_VERS_PLAFONDS` | bouton_navigation | `mpv-postes` | — | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.html:27` |
| `PF-J1A-0171` | 73 | `N3BPM642ANDACT_MPV_ENREGISTRER_CAP` | `ACT_MPV_ENREGISTRER_CAP` | bouton_action_back | `mpv-objectif` | `CHUB.VISION.MODIFIER` | `web/src/app/mon-projet-de-vie/vues/objectif.page.html:16` |
| `PF-J1A-0112` | 74 | `N3BPM652ANDACT_MPV_CREER_OBJECTIF_PROJ` | `ACT_MPV_CREER_OBJECTIF_PROJ` | bouton_action_back | `mpv-objectif` | `CHUB.OBJECTIFS.CREER` | `web/src/app/mon-projet-de-vie/vues/objectif.page.html:18` |
| `PF-J1A-0497` | 75 | `N3BPM662ANDACT_MPV_REINITIALISER_CAP` | `ACT_MPV_REINITIALISER_CAP` | bouton_navigation | `mpv-objectif` | — | `web/src/app/mon-projet-de-vie/vues/objectif.page.html:22` |
| `PF-J1A-0497` | 76 | `N3BPM672ANDCHAMP_MPV_RENDEMENT_ANNUEL` | `CHAMP_MPV_RENDEMENT_ANNUEL` | champ_saisie | `mpv-objectif` | — | `web/src/app/mon-projet-de-vie/vues/objectif.page.html:27` |
| `PF-J1A-0501` | 77 | `N3BPM682ANDACT_MPV_OUVRIR_AJOUT_ACTIF` | `ACT_MPV_OUVRIR_AJOUT_ACTIF` | bouton_navigation | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html:8` |
| `PF-J1A-0122` | 78 | `N3BPM692ANDACT_MPV_CREER_ACTIF` | `ACT_MPV_CREER_ACTIF` | bouton_action_back | `mpv-patrimoine` | `CHUB.PATRIMOINE.ACTIFS.CREER` | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html:86` |
| `PF-J1A-0501` | 79 | `N3BPM702ANDCHAMP_MPV_LIBELLE_ACTIF` | `CHAMP_MPV_LIBELLE_ACTIF` | champ_saisie | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html:32` |
| `PF-J1A-0501` | 80 | `N3BPM712ANDCHAMP_MPV_VALEUR_ACTIF` | `CHAMP_MPV_VALEUR_ACTIF` | champ_saisie | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html:48` |
| `PF-J1A-0501` | 81 | `N3BPM722ANDCHAMP_MPV_FINANCEMENT_ACTIF` | `CHAMP_MPV_FINANCEMENT_ACTIF` | liste_selection | `mpv-patrimoine` | — | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.html:52` |
| `PF-J1A-0478` | 82 | `N3BPM732ANDNAV_MPV_TOGGLE_POINTS_CLOTURE` | `NAV_MPV_TOGGLE_POINTS_CLOTURE` | bouton_navigation | `mpv-cloture` | — | `web/src/app/mon-projet-de-vie/vie/closing.page.html:45` |
| `PF-J1A-0478` | 83 | `N3BPM742ANDNAV_MPV_BILAN_DETAIL_CLOTURE` | `NAV_MPV_BILAN_DETAIL_CLOTURE` | bouton_navigation | `mpv-cloture` | — | `web/src/app/mon-projet-de-vie/vie/closing.page.html:182` |
| `PF-J1A-0088` | 84 | `N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE` | `ACT_MPV_OUVRIR_FINALISER_CLOTURE` | bouton_action_back | `mpv-cloture` | `CHUB.CLOTURE.FINALISER` | `web/src/app/mon-projet-de-vie/vie/closing.page.html:234` |
| `PF-J1A-0094` | 85 | `N3BPM762ANDACT_MPV_ENREGISTRER_CYCLE` | `ACT_MPV_ENREGISTRER_CYCLE` | bouton_action_back | `mpv-cycle-reglages` | `CHUB.CYCLE.CONFIGURER` | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html:16` |
| `PF-J1A-0089` | 86 | `N3BPM772ANDACT_MPV_ACTUALISER_CYCLE` | `ACT_MPV_ACTUALISER_CYCLE` | bouton_action_back | `mpv-cycle-reglages` | `CHUB.CLOTURE.PARCOURS.LIRE` | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html:28` |
| `PF-J1A-0534` | 87 | `N3BPM782ANDNAV_MPV_VERS_CLOTURE` | `NAV_MPV_VERS_CLOTURE` | bouton_navigation | `mpv-cycle-reglages` | — | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.html:38` |
| `PF-J1A-0466` | 88 | `N3BPM792ANDNAV_MPV_LIRE_BILAN_EN_COURS` | `NAV_MPV_LIRE_BILAN_EN_COURS` | bouton_navigation | `mpv-bilans` | — | `web/src/app/mon-projet-de-vie/vie/bilans.page.html:8` |
| `PF-J1A-0466` | 89 | `N3BPM802ANDNAV_MPV_CLOTURER_DEPUIS_BILANS` | `NAV_MPV_CLOTURER_DEPUIS_BILANS` | bouton_navigation | `mpv-bilans` | — | `web/src/app/mon-projet-de-vie/vie/bilans.page.html:10` |
| `PF-J1A-0106` | 90 | `N3BPM812ANDACT_MPV_ANALYSER_IMPORT` | `ACT_MPV_ANALYSER_IMPORT` | bouton_action_back | `mpv-mouvements` | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.html:26` |
| `PF-J1A-0107` | 91 | `N3BPM822ANDACT_MPV_EXECUTER_IMPORT` | `ACT_MPV_EXECUTER_IMPORT` | bouton_action_back | `mpv-mouvements` | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.html:30` |
| `PF-J1A-0498` | 92 | `N3BPM832ANDCHAMP_MPV_CADENCE_OPERATION` | `CHAMP_MPV_CADENCE_OPERATION` | case_a_cocher | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/ui/operation-editor.html:54` |
| `PF-J1A-0498` | 93 | `N3BPM842ANDCHAMP_MPV_MONTANT_OPERATION` | `CHAMP_MPV_MONTANT_OPERATION` | champ_saisie | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/ui/operation-editor.html:96` |
| `PF-J1A-0498` | 94 | `N3BPM852ANDCHAMP_MPV_POSTE_OPERATION` | `CHAMP_MPV_POSTE_OPERATION` | liste_selection | `mpv-mouvements` | — | `web/src/app/mon-projet-de-vie/ui/operation-editor.html:120` |
| `PF-J1A-0136` | 95 | `N2BPM81ANDBACK_MPV_TABLEAU_BORD` | `BACK_MPV_TABLEAU_BORD` | entree_passerelle | `mpv-quotidien` | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0109` | 96 | `N2BPM91ANDBACK_MPV_REGISTRE` | `BACK_MPV_REGISTRE` | entree_passerelle | `mpv-mouvements` | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0119` | 97 | `N2BPM102ANDBACK_MPV_MODIFIER_OPERATION` | `BACK_MPV_MODIFIER_OPERATION` | entree_passerelle | `mpv-mouvements` | `CHUB.OPERATION.MODIFIER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0120` | 98 | `N2BPM112ANDBACK_MPV_REGLER_OPERATION` | `BACK_MPV_REGLER_OPERATION` | entree_passerelle | `mpv-mouvements` | `CHUB.OPERATION.REGLER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0117` | 99 | `N2BPM122ANDBACK_MPV_ANNULER_OPERATION` | `BACK_MPV_ANNULER_OPERATION` | entree_passerelle | `mpv-mouvements` | `CHUB.OPERATION.ANNULER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0162` | 100 | `N2BPM132ANDBACK_MPV_REGLER_RECURRENCE` | `BACK_MPV_REGLER_RECURRENCE` | entree_passerelle | `mpv-budget` | `CHUB.RECURRENCE.REGLER_ECHEANCE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0141` | 101 | `N2BPM142ANDBACK_MPV_POSTES_LIRE` | `BACK_MPV_POSTES_LIRE` | entree_passerelle | `mpv-postes` | `CHUB.POSTES.CATALOGUE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0156` | 102 | `N2BPM152ANDBACK_MPV_CREER_PROJET` | `BACK_MPV_CREER_PROJET` | entree_passerelle | `mpv-projets` | `CHUB.PROJETS.CREER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0150` | 103 | `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE` | `BACK_MPV_ALLOUER_ENVELOPPE` | entree_passerelle | `mpv-projet` | `CHUB.PROJET.ENVELOPPE.ALLOUER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0170` | 104 | `N2BPM172ANDBACK_MPV_TACHES_LIRE` | `BACK_MPV_TACHES_LIRE` | entree_passerelle | `mpv-taches` | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0169` | 105 | `N2BPM182ANDBACK_MPV_CREER_TACHE` | `BACK_MPV_CREER_TACHE` | entree_passerelle | `mpv-taches` | `CHUB.TACHES.CREER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0166` | 106 | `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE` | `BACK_MPV_DEFINIR_PART_TACHE` | entree_passerelle | `mpv-projet` | `CHUB.TACHE.PART.DEFINIR` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0089` | 107 | `N2BPM202ANDBACK_MPV_CLOTURE_LIRE` | `BACK_MPV_CLOTURE_LIRE` | entree_passerelle | `mpv-cloture` | `CHUB.CLOTURE.PARCOURS.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0086` | 108 | `N2BPM212ANDBACK_MPV_CLOTURE_DECIDER` | `BACK_MPV_CLOTURE_DECIDER` | entree_passerelle | `mpv-cloture` | `CHUB.CLOTURE.DECIDER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0088` | 109 | `N2BPM222ANDBACK_MPV_CLOTURE_FINALISER` | `BACK_MPV_CLOTURE_FINALISER` | entree_passerelle | `mpv-cloture` | `CHUB.CLOTURE.FINALISER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0145` | 110 | `N2BPM232ANDBACK_MPV_PROJECTION` | `BACK_MPV_PROJECTION` | entree_passerelle | `mpv-objectif` | `CHUB.PROJECTION.CALCULER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0124` | 111 | `N2BPM242ANDBACK_MPV_ACTIFS_LISTER` | `BACK_MPV_ACTIFS_LISTER` | entree_passerelle | `mpv-patrimoine` | `CHUB.PATRIMOINE.ACTIFS.LISTER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0126` | 112 | `N2BPM252ANDBACK_MPV_ACTIFS_REEVALUER` | `BACK_MPV_ACTIFS_REEVALUER` | entree_passerelle | `mpv-patrimoine` | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0121` | 113 | `N2BPM262ANDBACK_MPV_ACTIFS_CEDER` | `BACK_MPV_ACTIFS_CEDER` | entree_passerelle | `mpv-patrimoine` | `CHUB.PATRIMOINE.ACTIFS.CEDER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0110` | 114 | `N2BPM272ANDBACK_MPV_REGLEMENTS_CYCLE` | `BACK_MPV_REGLEMENTS_CYCLE` | entree_passerelle | `mpv-reglements` | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |
| `PF-J1A-0114` | 115 | `N2BPM282ANDBACK_MPV_MODIFIER_OBJECTIF` | `BACK_MPV_MODIFIER_OBJECTIF` | entree_passerelle | `mpv-objectifs-dates` | `CHUB.OBJECTIFS.MODIFIER` | `api/src/modules/mon-projet-de-vie/demandes.mjs:1` |

---

## 4. Inventaire exhaustif des objets BPM (Back, SQL & Front Angular — Clés Pivots exactes `PF-J1A-*`)

| Clé Pivot | Nom de l’objet / fonction | Nature | Fichier source | IDs `2IAM` rattachés | Rôle résumé |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0001` | `budget.chargesDesLignes` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0002` | `budget.chargesDesLignes` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0003` | `budget.enAttenteDEnveloppe` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0004` | `budget.entreesAttendues` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0005` | `budget.entreesDesLignes` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0006` | `budget.exceptionnel` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0007` | `budget.nonRealise` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0008` | `budget.ouvert` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0009` | `budget.paye` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0010` | `budget.prevu` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0011` | `budget.recu` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0012` | `budget.regle` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0013` | `budget.solde` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0014` | `budget.solde` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0015` | `budget.soldePrevu` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0016` | `budget.soldeRegle` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0017` | `budget.sortiesAttendues` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0018` | `cycle.disponibleDeLaPeriode` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0019` | `cycle.disponibleParSemaine` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0020` | `cycle.enAttenteDeCloture` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0021` | `cycle.patrimoineApresCycle` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0022` | `cycle.patrimoineDeDepart` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0023` | `cycle.provisionsDesObjectifs` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0024` | `cycle.soldeAttenduDuCycle` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0025` | `financement.epargneAffectee` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/index.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0026` | `financement.provisionCumulee` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/index.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0027` | `financement.sommeDesEnveloppes` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0028` | `patrimoine.attenduApresCloture` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/life.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0029` | `patrimoine.progression` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0030` | `patrimoine.stockApres` | Calcul serveur déclaré | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0031` | `accorde` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | PREDICATS_ETATS.estDepassementAccorde; |
| `PF-J1A-0032` | `ACTION_CATEGORIES` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | [ |
| `PF-J1A-0033` | `BILAN_VERSION` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | 1; |
| `PF-J1A-0034` | `BPM_MIGRATIONS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/migrations.mjs` | — | [ |
| `PF-J1A-0035` | `BPM_VARIABLES` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/variables.mjs` | — | [ |
| `PF-J1A-0036` | `bpmCompositions` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/extensions.mjs` | — | { |
| `PF-J1A-0037` | `bpmConsommationsLectures` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | [ |
| `PF-J1A-0038` | `bpmExtensions` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/extensions.mjs` | — | { |
| `PF-J1A-0039` | `bpmInspection` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/inspection.mjs` | — | { |
| `PF-J1A-0040` | `bpmLectures` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | [ |
| `PF-J1A-0041` | `bpmServices` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/services.mjs` | — | Ce que BPM dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers un autre c… |
| `PF-J1A-0042` | `CALENDAR_BUDGET_PATRIMOINE` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | — | { |
| `PF-J1A-0043` | `DEFAULT_DASHBOARD` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | [ |
| `PF-J1A-0044` | `DEFAULT_ESSENTIALS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | ['std:logement', 'std:alimentation', 'std:transport', 'std:sante', 'st |
| `PF-J1A-0045` | `DUE_ELEMENTS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | new Set(['revenu', 'revenu-recurrent', 'depense', 'depense-recurrente' |
| `PF-J1A-0046` | `enAttente` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | PREDICATS_ETATS.estDepassementEnAttente; |
| `PF-J1A-0047` | `ESSENTIALS_PARAMETER` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | 'bpm.chargesIndispensables'; |
| `PF-J1A-0048` | `essentialsParameter` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | Paramètre administrable : centres de charge (standards ou personnalisés) tenus pour indispensables. |
| `PF-J1A-0049` | `ETAPE_PAR_DEFAUT` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | Étape proposée quand rien n'est à faire : le geste du quotidien, noter ce qui est reçu et dépensé. |
| `PF-J1A-0050` | `ETAPES_DU_PARCOURS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | Les étapes, dans l'ordre du parcours. |
| `PF-J1A-0051` | `ETAT_POINT` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/closing-checks.mjs` | — | Object.freeze({ open: 'open', closed: 'closed', deferred: 'deferred', |
| `PF-J1A-0052` | `FAMILLE_LABEL` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | listeSysteme('budget.famille'); |
| `PF-J1A-0053` | `FAMILLES` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | [...FAMILLES_REVENUS, ...FAMILLES_DEPENSES]; |
| `PF-J1A-0054` | `FAMILLES_DEPENSES` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | ['depense.recurrente.essentielle', 'depense.recurrente.non-essentielle |
| `PF-J1A-0055` | `FAMILLES_REVENUS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | ['revenu.recurrent', 'revenu.ponctuel']; |
| `PF-J1A-0056` | `HEALTH_LABEL` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | Libellés des états d'un signal : liste système réglable, la même pour le projet de vie et la météo. |
| `PF-J1A-0057` | `KEYS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | [ |
| `PF-J1A-0058` | `LIFE_BUDGET_KEYS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | Métriques du cycle en cours lues pour la variante non standard (budget de vie). |
| `PF-J1A-0059` | `LOCK_PARAMETER` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | 'bpm.verrouCycleSuivant'; |
| `PF-J1A-0060` | `METEO_SEUILS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | Seuils d'origine de la météo (Réglages › Paramètres du site › Seuils et règles les remplacent). |
| `PF-J1A-0061` | `METRICS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | withTargets([ |
| `PF-J1A-0062` | `NATURE_LABEL` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | listeSysteme('charges.nature'); |
| `PF-J1A-0063` | `NATURE_ORDER` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | ['entrees', ...NATURES]; |
| `PF-J1A-0064` | `NATURES` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | ['indispensable', 'courante', 'projet']; |
| `PF-J1A-0065` | `OPEN` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | ['late', 'due', 'pending']; |
| `PF-J1A-0066` | `PRIORITE_DU_PARCOURS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | Ordre de priorité pour choisir la prochaine étape : un cycle terminé à clôturer passe avant tout, puis un cycle à préparer, puis les r… |
| `PF-J1A-0067` | `projectExtensions` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | Période du cycle de l'application qui contient une date : fournie aux middlewares Budget et Financement pour dater la facturation. |
| `PF-J1A-0068` | `PROVIDED_FIELDS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | — | Champs fournis par chaque nature : le calendrier refuse une configuration qui en nommerait un autre. |
| `PF-J1A-0069` | `regrouperLesActions` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | Une action par commande, objet et jour : les répétitions (plafonds réglés plusieurs fois) se comptent. |
| `PF-J1A-0070` | `RESULT` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | 'bpm.resultatPeriode'; |
| `PF-J1A-0071` | `RESULT` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | 'bpm.resultatPeriode'; |
| `PF-J1A-0072` | `RESULT_METRIC` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Métriques administrées de BPM et tableau de bord par défaut : formules lisibles, sans code. 'usages' : les pages qui affichent le même… |
| `PF-J1A-0073` | `SCOPE_LABELS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | { |
| `PF-J1A-0074` | `SOURCES_DE_FINANCEMENT` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | [ETATS.source.cycle, ETATS.source.patrimoine]; |
| `PF-J1A-0075` | `STATUS_LABEL` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | Libellés des statuts d'échéance : liste système réglable. |
| `PF-J1A-0076` | `SUMMARY_KEYS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | ['bpm.revenus', 'bpm.charges', RESULT, 'bpm.resteARecevoir', 'bpm.rest |
| `PF-J1A-0077` | `SURPLUS_USE_NOTE` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | 'L’usage de l’excédent capitalisé (placements, affectations) relève d’ |
| `PF-J1A-0078` | `WEATHER_RULE` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | weatherRule(); |
| `PF-J1A-0079` | `WEATHERS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | { |
| `PF-J1A-0080` | `WITH_PROJECTS` | Constante / Contrat exporté | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | 'life-with-projects'; |
| `PF-J1A-0081` | `CHUB.BILANS.DETAIL.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /bilans/:periodKey |
| `PF-J1A-0082` | `CHUB.BILANS.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#47` | GET /bilans |
| `PF-J1A-0083` | `CHUB.BUDGET.RECURRENCES.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /recurrences |
| `PF-J1A-0084` | `CHUB.BUDGET.TYPE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#28`, `#48` | GET /budget-type |
| `PF-J1A-0085` | `CHUB.CLOTURE.APERCU.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /closures/preview |
| `PF-J1A-0086` | `CHUB.CLOTURE.DECIDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#108` | POST /closing/decisions |
| `PF-J1A-0087` | `CHUB.CLOTURE.DIRECTE.EXECUTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /closures |
| `PF-J1A-0088` | `CHUB.CLOTURE.FINALISER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#84`, `#109` | POST /closing/finalize |
| `PF-J1A-0089` | `CHUB.CLOTURE.PARCOURS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#86`, `#107` | GET /closing |
| `PF-J1A-0090` | `CHUB.CLOTURE.RESUME_CADRE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /closing/brief |
| `PF-J1A-0091` | `CHUB.CLOTURES.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /closures |
| `PF-J1A-0092` | `CHUB.COMPOSITION.PREPARATION.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /preparation |
| `PF-J1A-0093` | `CHUB.COMPOSITION.PREPARER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /prepare |
| `PF-J1A-0094` | `CHUB.CYCLE.CONFIGURER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#85` | PUT /cycle |
| `PF-J1A-0095` | `CHUB.CYCLE.HORLOGE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /cycle/clock |
| `PF-J1A-0096` | `CHUB.CYCLE.OUVRIR` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /cycle/open |
| `PF-J1A-0097` | `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /periods/by-date |
| `PF-J1A-0098` | `CHUB.CYCLE.PERIODES.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /periods |
| `PF-J1A-0099` | `CHUB.DEMARRAGE.EXECUTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /setup |
| `PF-J1A-0100` | `CHUB.DEMARRAGE.PROFIL.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /setup |
| `PF-J1A-0101` | `CHUB.ENTREE.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#19`, `#20`, `#29`, `#30`, `#62` | POST /operations |
| `PF-J1A-0102` | `CHUB.MOUVEMENTS.APERCU.SIMULER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#49` | POST /operations/preview |
| `PF-J1A-0103` | `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /due |
| `PF-J1A-0104` | `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /project-flows |
| `PF-J1A-0105` | `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /history |
| `PF-J1A-0106` | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#90` | POST /operations/import/preview |
| `PF-J1A-0107` | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#91` | POST /operations/import |
| `PF-J1A-0108` | `CHUB.MOUVEMENTS.LIGNE.DETAIL` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /lines/:id |
| `PF-J1A-0109` | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#96` | GET /register |
| `PF-J1A-0110` | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#114` | GET /reglements-par-cycle |
| `PF-J1A-0111` | `CHUB.MOUVEMENTS.REVENUS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /incomes |
| `PF-J1A-0112` | `CHUB.OBJECTIFS.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#37`, `#74` | POST /goals |
| `PF-J1A-0113` | `CHUB.OBJECTIFS.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#38` | GET /goals |
| `PF-J1A-0114` | `CHUB.OBJECTIFS.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#115` | PUT /goals/:id |
| `PF-J1A-0115` | `CHUB.OBJECTIFS.PROVISIONS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /events |
| `PF-J1A-0116` | `CHUB.OBJECTIFS.SUPPRIMER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#51` | POST /goals/:id/remove |
| `PF-J1A-0117` | `CHUB.OPERATION.ANNULER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#99` | POST /operations/:id/cancel |
| `PF-J1A-0118` | `CHUB.OPERATION.ANNULER_REGLEMENT` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /operations/:id/cancel-realization |
| `PF-J1A-0119` | `CHUB.OPERATION.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#97` | PUT /operations/:id |
| `PF-J1A-0120` | `CHUB.OPERATION.REGLER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#98` | POST /operations/:id/realize |
| `PF-J1A-0121` | `CHUB.PATRIMOINE.ACTIFS.CEDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#113` | POST /patrimoine/assets/:id/dispose |
| `PF-J1A-0122` | `CHUB.PATRIMOINE.ACTIFS.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#78` | POST /patrimoine/assets |
| `PF-J1A-0123` | `CHUB.PATRIMOINE.ACTIFS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /patrimoine/assets/:id |
| `PF-J1A-0124` | `CHUB.PATRIMOINE.ACTIFS.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#111` | GET /patrimoine/assets |
| `PF-J1A-0125` | `CHUB.PATRIMOINE.ACTIFS.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | PUT /patrimoine/assets/:id |
| `PF-J1A-0126` | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#112` | POST /patrimoine/assets/:id/revalue |
| `PF-J1A-0127` | `CHUB.PATRIMOINE.DETAIL.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#35` | GET /patrimoine/detail |
| `PF-J1A-0128` | `CHUB.PATRIMOINE.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | PUT /patrimoine |
| `PF-J1A-0129` | `CHUB.PILOTAGE.CHIFFRE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /figures/:key |
| `PF-J1A-0130` | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#27` | GET /directives |
| `PF-J1A-0131` | `CHUB.PILOTAGE.GESTION_VIE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /life-management |
| `PF-J1A-0132` | `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /impact |
| `PF-J1A-0133` | `CHUB.PILOTAGE.METEO.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#23` | GET /meteo |
| `PF-J1A-0134` | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#25` | GET /financial-outlook |
| `PF-J1A-0135` | `CHUB.PILOTAGE.SYNTHESE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#44` | GET /summary |
| `PF-J1A-0136` | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#95` | GET /dashboard |
| `PF-J1A-0137` | `CHUB.PLAFONDS.APERCU.SIMULER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#50` | POST /caps/preview |
| `PF-J1A-0138` | `CHUB.PLAFONDS.DEFINIR` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#66` | PUT /caps |
| `PF-J1A-0139` | `CHUB.PLAFONDS.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#46` | GET /spending-caps |
| `PF-J1A-0140` | `CHUB.PLAFONDS.REVUE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /caps-review |
| `PF-J1A-0141` | `CHUB.POSTES.CATALOGUE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#69`, `#101` | GET /cost-centers |
| `PF-J1A-0142` | `CHUB.POSTES.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#68` | POST /cost-centers |
| `PF-J1A-0143` | `CHUB.POSTES.DETAIL.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /centers/:ref |
| `PF-J1A-0144` | `CHUB.POSTES.SYNTHESE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /centers |
| `PF-J1A-0145` | `CHUB.PROJECTION.CALCULER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#110` | GET /projection |
| `PF-J1A-0146` | `CHUB.PROJET.ABANDONNER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /project-budgets/:id/abandon |
| `PF-J1A-0147` | `CHUB.PROJET.DEPASSEMENT.DECIDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /overruns/:id/decision |
| `PF-J1A-0148` | `CHUB.PROJET.DEPASSEMENT.DEMANDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /project-budgets/:id/overruns |
| `PF-J1A-0149` | `CHUB.PROJET.DEPASSEMENTS.FACTURER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /overruns/bill |
| `PF-J1A-0150` | `CHUB.PROJET.ENVELOPPE.ALLOUER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#103` | PUT /project-budgets/:id/allocation |
| `PF-J1A-0151` | `CHUB.PROJET.REGLES_COUT.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | PUT /project-budgets/:id/task-cost |
| `PF-J1A-0152` | `CHUB.PROJET.REPRENDRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /project-budgets/:id/resume |
| `PF-J1A-0153` | `CHUB.PROJETS.ADOPTER_NOYAU` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /projects/adopt |
| `PF-J1A-0154` | `CHUB.PROJETS.BRANCHE_VIE.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /life-projects |
| `PF-J1A-0155` | `CHUB.PROJETS.BRANCHES_VIE.LISTER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /life-projects |
| `PF-J1A-0156` | `CHUB.PROJETS.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#102` | POST /projects |
| `PF-J1A-0157` | `CHUB.PROJETS.DETAIL.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | GET /projects/:id |
| `PF-J1A-0158` | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#45` | GET /projects |
| `PF-J1A-0159` | `CHUB.RECURRENCE.ANNULER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /recurrences/:id/cancel |
| `PF-J1A-0160` | `CHUB.RECURRENCE.ECARTER_ECHEANCE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /recurrences/:id/skip |
| `PF-J1A-0161` | `CHUB.RECURRENCE.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | PUT /recurrences/:id |
| `PF-J1A-0162` | `CHUB.RECURRENCE.REGLER_ECHEANCE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#100` | POST /recurrences/:id/settle |
| `PF-J1A-0163` | `CHUB.RECURRENCE.RETABLIR_ECHEANCE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /recurrences/:id/restore |
| `PF-J1A-0164` | `CHUB.TACHE.BUDGET.DECIDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /task-budget-requests/:id/decision |
| `PF-J1A-0165` | `CHUB.TACHE.BUDGET.DEMANDER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /project-budgets/:id/requests/:taskId |
| `PF-J1A-0166` | `CHUB.TACHE.PART.DEFINIR` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#106` | PUT /project-budgets/:id/shares/:taskId |
| `PF-J1A-0167` | `CHUB.TACHE.PART.LIBERER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | POST /project-budgets/:id/shares/:taskId/release |
| `PF-J1A-0168` | `CHUB.TACHE.RETOUR.CONFIGURER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | — | PUT /project-budgets/:id/returns/:taskId |
| `PF-J1A-0169` | `CHUB.TACHES.CREER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#105` | POST /tasks |
| `PF-J1A-0170` | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#104` | GET /tasks |
| `PF-J1A-0171` | `CHUB.VISION.MODIFIER` | Demande CHUB | `api/src/modules/mon-projet-de-vie/demandes.mjs` | `#73` | PUT /vision |
| `PF-J1A-0172` | `actionsSnapshot` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | (actions) — Forme compacte gardée dans la clôture (historisation des actions du cycle). |
| `PF-J1A-0173` | `awaitingClosure` | Fonction exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | (cs) — Cycle qui attend sa clôture [P] : la première période non close est terminée. Elle est en clôture (ses points sont figés) ; la pério… |
| `PF-J1A-0174` | `bpmRoutes` | Fonction exportée | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | (socle) |
| `PF-J1A-0175` | `calculDiagnostic` | Fonction exportée | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | — | (cle, valeurs) — Rattache le diagnostic à la formule administrée indiquée par son catalogue. |
| `PF-J1A-0176` | `calendarSources` | Fonction exportée | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | — | (socle) — Contrat de l'extension : natures fournies au calendrier, lues dans la portée de BPM, avec leurs champs. |
| `PF-J1A-0177` | `closingChecks` | Fonction exportée | `api/src/modules/mon-projet-de-vie/closing-checks.mjs` | — | (s, t) |
| `PF-J1A-0178` | `closingContract` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (state, userId, socle, periodKey) — Contrat commun de la clôture (C02) : conditions et montant qui sera effectivement capitalisé. La confir… |
| `PF-J1A-0179` | `closingModeMessage` | Fonction exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | (lock) — Mode clôture : la liste des points du cycle terminé est figée ; ce qui a eu lieu se saisit toujours. |
| `PF-J1A-0180` | `collectSources` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (inputs) — Objets sources d'une explication, à toute profondeur (variables et métriques imbriquées). |
| `PF-J1A-0181` | `createBilans` | Fonction exportée | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | (socle, h, reads) |
| `PF-J1A-0182` | `createCalendarSources` | Fonction exportée | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | — | ({ reads, projects }) |
| `PF-J1A-0183` | `createCapsReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | (socle, h, { budget, base, contextOf, statusOf, decorate, validatedProjectLines }) |
| `PF-J1A-0184` | `createCenterReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-centers.mjs` | — | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0185` | `createClosing` | Fonction exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | (socle, h, reads) — recordClosure, closureView, figuresFor |
| `PF-J1A-0186` | `createImportBancaire` | Fonction exportée | `api/src/modules/mon-projet-de-vie/import-bancaire.mjs` | — | (socle, kit) |
| `PF-J1A-0187` | `createLife` | Fonction exportée | `api/src/modules/mon-projet-de-vie/life.mjs` | — | (socle, h, reads, projects, calendar = () |
| `PF-J1A-0188` | `createMeteo` | Fonction exportée | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | ({ life, projects, bilans, reads, calendar, seuils = () |
| `PF-J1A-0189` | `createOutlookReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0190` | `createProjectCommands` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-commands.mjs` | — | (socle, projectDetail) |
| `PF-J1A-0191` | `createProjectReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-reads.mjs` | — | (socle, h) |
| `PF-J1A-0192` | `createProjects` | Fonction exportée | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | (socle, h) |
| `PF-J1A-0193` | `createReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads.mjs` | — | (socle, h) |
| `PF-J1A-0194` | `createRegisterReads` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0195` | `createReglementsParCycle` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | (socle, h, reads, projects) |
| `PF-J1A-0196` | `cycleActions` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | (state, userId, period, x) — Actions du cycle 'period' pour 'userId', lues sur 'state' (stockage ou brouillon d'écriture). 'x' : Budget de … |
| `PF-J1A-0197` | `cycleChecks` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, b, fig = projectBudget(state, b) — Contrôles de fin de cycle d'un projet en régime : le budget attribué correspond-il à la somme de… |
| `PF-J1A-0198` | `cycleDeTresorerie` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | ({ stock, actualCents, planned, projects, wealth }) — Un cycle de la projection de trésorerie, à partir de ses échéances (vie, projets sur … |
| `PF-J1A-0199` | `cycleOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/composition.mjs` | — | (state, compositionOrBudgetId) — Liaison de cycle par budget principal (ou par identifiant de composition BPM, résolu via son 'budgetId'). |
| `PF-J1A-0200` | `cycleState` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (state, cycle, now = today() — État du cycle sans énumération (C10) : bornes, clôtures par clé, première période ouverte (les clôtures sont… |
| `PF-J1A-0201` | `departDeTresorerie` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | (stockCents, waiting) — Résultats en attente de clôture et patrimoine de départ de la projection. |
| `PF-J1A-0202` | `estEssentielle` | Fonction exportée | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | (line, essentials, state) — Vrai si une dépense est essentielle : poste indispensable, ou projet de la vie marqué essentiel. |
| `PF-J1A-0203` | `evaluerDiagnostic` | Fonction exportée | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | — | (domaine, propositions) |
| `PF-J1A-0204` | `faitsDeRecurrence` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | (rec, dateDeLaLigne) — Faits d'une charge tirés de sa définition récurrente seule : rang de l'échéance depuis la première date, montant par… |
| `PF-J1A-0205` | `familleOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | (line, essentials, state) — La case d'un élément du budget : toujours une, et une seule, parmi FAMILLES. |
| `PF-J1A-0206` | `frozenSavingsTargetOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/composition.mjs` | — | (closure, state = null) — Épargne visée figée à la clôture d'un cycle (règle de Roosevelt, 1/12/2026 : un cycle clos se juge partout sur l'… |
| `PF-J1A-0207` | `groupesDuRegistre` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | (lines, keyOf, montantAffiche) — Groupes du registre : lignes affichées rangées par clé, avec leurs sommes (charges spéciales présentées à … |
| `PF-J1A-0208` | `jalonsDeProjection` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | ({ startDate, anchor, horizonYears, depuisUnCycleClos, premierIndex }) — Jalons d'une projection de l'épargne (dates seules) : un point par… |
| `PF-J1A-0209` | `joursDeLaPeriode` | Fonction exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (debut, fin, jour) — Jours d'une période au jour donné : total, écoulés (bornés à la période), restants, part écoulée. |
| `PF-J1A-0210` | `legacyResultFigure` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (closure, current, calculation = closure.calculation) — Clôture antérieure à l'instantané des chiffres : seul le résultat capitalisé est en… |
| `PF-J1A-0211` | `lifeChecks` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, fig, { toCloseCount = 0, billableCents = 0, now = today() — Contrôles de fin de cycle de la variante non standard (budget de vie) :… |
| `PF-J1A-0212` | `lifeFunding` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, children, cs, { lecture, vie = null }) |
| `PF-J1A-0213` | `lifeProjectBudget` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, comp, { figures, period, children, overruns, synthese = null, funding = null, now = today() — Variante non standard de 'projectBudg… |
| `PF-J1A-0214` | `lockMessage` | Fonction exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | (lock) |
| `PF-J1A-0215` | `manqueSurLeBudgetInitial` | Fonction exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (ecartCents, revenusPrevusCents) — Écart défavorable au budget initial au-delà du seuil réglé, en centimes. |
| `PF-J1A-0216` | `metricContext` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (state, userId, socle, { periodKey } = {}) — Contexte de calcul : Budget « Projet de vie », Patrimoine, période et date d'arrêté du Patrimo… |
| `PF-J1A-0217` | `moisEcoules` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | (from, to) — Mois entiers écoulés entre deux dates (AAAA-MM-JJ), jamais négatif. |
| `PF-J1A-0218` | `natureOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | (line, essentials) |
| `PF-J1A-0219` | `nextCycleLock` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (state, socle, userId, budgetId) — Verrou du cycle suivant [P] (paramètre 'bpm.verrouCycleSuivant') : tant qu'un cycle terminé attend sa cl… |
| `PF-J1A-0220` | `parcoursOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | (volets, { clotureProche }) — Le parcours du cycle d'après les volets du projet de vie. |
| `PF-J1A-0221` | `periodesFutures` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | (currentIndex, count, anchor) — Liste des 'count' périodes futures suivant 'currentIndex' (dates et clés de cycle pures). |
| `PF-J1A-0222` | `postesDe` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | (socle, b, direction) — Postes du budget de vie d'une période lue, calculés par la base (lecture 'postes', procédure PROC_MB_postes) : ceux… |
| `PF-J1A-0223` | `preparationOf` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (state, userId) — État de préparation BPM d'un user (C06), en lecture seule : exactement un Budget « Projet de vie », un Patrimoine, une co… |
| `PF-J1A-0224` | `principalCommands` | Fonction exportée | `api/src/modules/mon-projet-de-vie/principal.mjs` | — | (socle, kit) — Commandes et lectures de l'ensemble principal ; 'kit' : la portée de BPM et ses services assemblés (index.mjs). |
| `PF-J1A-0225` | `projectBudget` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, b, now = today() — Chiffres d'un projet standard : ceux du financement (middleware Budget), plus le réglé de la période du cycle. |
| `PF-J1A-0226` | `rangsAffiches` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | (premier, enCours, n) — Rangs des cycles affichés : les n derniers jusqu'au cycle en cours (jamais avant le premier), puis le suivant. |
| `PF-J1A-0227` | `reperesDeDepense` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | ({ attendu, epargneVisee, objectifs, fin, jour }) — Repères de dépense de la période (directives) à partir de chiffres déjà connus : provis… |
| `PF-J1A-0228` | `resumeDesActions` | Fonction exportée | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | (items, journalFrom, complete) — Résumé des actions affichées : nombre par catégorie, montant réalisé, premières et dernières dates. |
| `PF-J1A-0229` | `specialProjectLines` | Fonction exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | () — Compatibilité de lecture : les réservations n'apparaissent plus parmi les flux. |
| `PF-J1A-0230` | `texteDiagnostic` | Fonction exportée | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | — | (cle, parametres) — Texte d'une règle unique quand le contexte de l'écran a déjà déterminé la situation. |
| `PF-J1A-0231` | `totalDe` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | (rows, cycles, prochain) — Totaux d'une source de financement : somme des lignes affichées, colonne par colonne. |
| `PF-J1A-0232` | `totauxDe` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | (socle, b) — Totaux des postes d'une période lue, calculés par la base (lecture 'postesTotaux', procédure PROC_MB_postes_totaux). |
| `PF-J1A-0233` | `totauxDesFlux` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | (lines, pending = []) — Totaux de flux affichés : réglé, reçu, net, et ce qui reste prévu ('pendingCount' compte toutes les lignes annoncée… |
| `PF-J1A-0234` | `totauxDesReglements` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | (sources, enCours) — Totaux de la page : projets, enveloppes, reste, réglé au cycle en cours par source, dépassements. |
| `PF-J1A-0235` | `totauxDuRegistre` | Fonction exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | (lines, unfilteredCount) — Totaux du registre : ils suivent les filtres (lignes affichées), entrées et charges séparées. |
| `PF-J1A-0236` | `weatherRule` | Fonction exportée | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | (orage = METEO_SEUILS.meteoOrage) — La règle de la météo, d'après le nombre d'alertes qui fait l'orage (cadre unique PARAM_diagnostics). |
| `PF-J1A-0237` | `addMonthsKey` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (key, n) => { |
| `PF-J1A-0238` | `apportPropose` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Apport proposé et écarts année par année entre une projection et sa projection de référence. |
| `PF-J1A-0239` | `atteint` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | Un résultat atteint l'épargne visée à partir de la part réglée ('atteinte', en %, Réglages › Seuils et règles). |
| `PF-J1A-0240` | `attenduApresCloture` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life.mjs` | — | Attendu après la clôture : patrimoine à date plus solde attendu, deux chiffres déjà lus (figés à la clôture). |
| `PF-J1A-0241` | `centerRefOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | Référence du centre d'une ligne : centre personnalisé (ID) ou centre standard ('std:<clé>'). |
| `PF-J1A-0242` | `cents` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | Euros (nombre) → centimes entiers ; null reste null. |
| `PF-J1A-0243` | `chargesPrevues` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | Charges prévues d'une liste d'échéances. |
| `PF-J1A-0244` | `cleImpact` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | Clé d'une ligne de la lecture 'impactBudgets' : la période et le budget. |
| `PF-J1A-0245` | `clePaiements` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | Clé d'une ligne de règlements ('payments') : '<cycle>¦<budget>¦<début>¦<fin>'. |
| `PF-J1A-0246` | `clePeriode` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | Clé d'une période de cycle dans la lecture 'periodes'. |
| `PF-J1A-0247` | `clePoste` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/lectures.mjs` | — | Clé d'une ligne de la lecture 'postes' : la période, le poste et son sens. |
| `PF-J1A-0248` | `closureCapitalizationOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/composition.mjs` | — | Capitalisation Patrimoine créée pour une clôture ('PT_capitalizations.sourceKind = 'closure', sourceId = closure.id'). |
| `PF-J1A-0249` | `closureSnapshotOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/composition.mjs` | — | Charge utile de l'instantané figé 'M_snapshots' d'une clôture ('calculation', 'figures', 'bilan', 'journey', patrimoine). |
| `PF-J1A-0250` | `cloturesActives` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | BPM tient-il des clôtures ? Réglé pour lui sur la page du module Cycle. |
| `PF-J1A-0251` | `compositionOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/composition.mjs` | — | (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId |
| `PF-J1A-0252` | `cycleStandardsOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | Projets financés par le cycle : leurs dépenses validées comptent dans le cycle où elles sont réglées. |
| `PF-J1A-0253` | `days` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 8640000 |
| `PF-J1A-0254` | `ecartsDeProjection` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | (rows, reference) => |
| `PF-J1A-0255` | `essentialRefsOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/natures.mjs` | — | (socle, state) => new Set(socle.parameters.value(state, ESSENTIALS_PAR |
| `PF-J1A-0256` | `estimationDuStock` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Estimation du patrimoine après la période : stock à date plus solde attendu (inconnue si l'un manque). |
| `PF-J1A-0257` | `estRecurrente` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/familles.mjs` | — | Vrai si la ligne vient d'une échéance récurrente (occurrence attendue ou réglée). |
| `PF-J1A-0258` | `eur` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (c) => centsInsecables(c); |
| `PF-J1A-0259` | `euros` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | Centimes → euros (affichage). |
| `PF-J1A-0260` | `facturable` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (x, jour) => accorde(x.status) && (!x.billingDate ¦¦ x.billingDate <= |
| `PF-J1A-0261` | `fmt` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | Centimes → « 1 234,50 € » (formats réglés, espaces simples). |
| `PF-J1A-0262` | `frDate` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | « 2026-11-03 » → « 3 nov. 2026 » (selon le format des dates réglé) ; chaîne vide sans date. |
| `PF-J1A-0263` | `fundedStandardsOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', |
| `PF-J1A-0264` | `health` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (state, alert = null) => ({ health: state, healthLabel: HEALTH_LABEL[s |
| `PF-J1A-0265` | `lignesComptees` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Lignes qui comptent dans un total : ni charge spéciale, ni dépense d'un projet qui attend son enveloppe. |
| `PF-J1A-0266` | `lineOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | Ligne réduite pour l'affichage (le détail complet se lit par '/api/bpm/lines/:id'). |
| `PF-J1A-0267` | `lockRefusal` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (lock, date) => fail('CYCLE_AWAITING_CLOSURE', lockMessage(lock), { pe |
| `PF-J1A-0268` | `pad` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (n) => String(n).padStart(2, '0'); |
| `PF-J1A-0269` | `partDuProjet` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | — | Part d'un projet dans un cycle de la projection : prévu sur le cycle et sur le patrimoine. |
| `PF-J1A-0270` | `patrimoineStandardsOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | — | Projets financés par le patrimoine : leurs dépenses validées sont prélevées sur le patrimoine, hors cycle. |
| `PF-J1A-0271` | `pct` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (part, whole) => (whole > 0 && part !== null ? Math.round((part / whol |
| `PF-J1A-0272` | `periodeSuivante` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Période qui suit celle d'une date, dans un cycle d'ancrage donné. |
| `PF-J1A-0273` | `periodStatus` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | — | (p, now, closure) => (closure ? 'closed' : p.end < now ? 'ended' : p.s |
| `PF-J1A-0274` | `plural` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | « 1 point », « 2 points ». |
| `PF-J1A-0275` | `posteDe` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | — | Un poste d'une période lue (lecture 'postes'), ou null. |
| `PF-J1A-0276` | `queryMoney` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | Montant venant d'une adresse (texte « 12,50 » ou « 12.50 ») : converti à la frontière, puis validé en centimes. |
| `PF-J1A-0277` | `regleSurLesCycles` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | — | Réglé sur l'ensemble des cycles affichés d'une ligne. |
| `PF-J1A-0278` | `sign` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | — | (direction) => (direction === ETATS.sens.income ? 1 : -1); |
| `PF-J1A-0279` | `signed` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | — | (c) => (c > 0 ? '+' : '') + eur(c); |
| `PF-J1A-0280` | `soldeMoyen` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | — | Solde moyen du budget type quand le moteur ne le donne pas : entrées moins charges moyennes (budget.solde). |
| `PF-J1A-0281` | `stockApres` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | Stock en euros après un versement en centimes (null si le stock est inconnu). |
| `PF-J1A-0282` | `sum` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/format.mjs` | — | (xs, f) => xs.reduce((s, x) => s + (f(x) ?? 0), 0); |
| `PF-J1A-0283` | `totalDesPlafonds` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | — | Total des plafonds d'un réglage de plafonds (montants du réglage tels que journalisés). |
| `PF-J1A-0284` | `verrouActif` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/closing.mjs` | — | Le cycle suivant attend-il la clôture du précédent ? Jamais si BPM ne tient pas de clôtures. |
| `PF-J1A-0285` | `weatherOf` | Fonction fléchée exportée | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | La météo d'un ensemble de signaux, d'après la règle ('orage' : nombre d'alertes qui fait l'orage). |
| `PF-J1A-0286` | `caps` | Fonction interne | `api/src/modules/mon-projet-de-vie/variables.mjs` | — | (ctx, socle, field) |
| `PF-J1A-0287` | `cloturer` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | ({ cycle, results }, { clotureProche }) |
| `PF-J1A-0288` | `dotationEtalement` | Fonction interne | `api/src/modules/mon-projet-de-vie/index.mjs` | — | (ligne, doter) — Calcul pur de la dotation de clôture d'une enveloppe étalée (formules administrées Financement). |
| `PF-J1A-0289` | `evaluerEtape` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | (cle, propositions) — Le parcours apporte les conditions et les valeurs. La sélection de la phrase et du ton est commune. |
| `PF-J1A-0290` | `grouperContributionsActifs` | Fonction interne | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | (lignes) — Agrégation pure des contributions par actif. |
| `PF-J1A-0291` | `guarded` | Fonction interne | `api/src/modules/mon-projet-de-vie/variables.mjs` | — | (ctx, read, note) — Une lecture BPM qui échoue (profil sans budget de vie, cycle à configurer) rend un chiffre inconnu, jamais 0. |
| `PF-J1A-0292` | `life` | Fonction interne | `api/src/modules/mon-projet-de-vie/variables.mjs` | — | (ctx, socle, field) |
| `PF-J1A-0293` | `ligneDe` | Fonction interne | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | (lecture, cle, nom) — La ligne d'une lecture des bilans, ou l'erreur explicite d'un lot que la base n'a pas calculé. |
| `PF-J1A-0294` | `meteoDuCycle` | Fonction interne | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | ({ receivedCents, spentCents, resultCents }, vise, seuil) — La météo d'un cycle d'après son bilan : orage si déficitaire, nuages à l'équili… |
| `PF-J1A-0295` | `patrimoine` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | ({ patrimoine: p }) |
| `PF-J1A-0296` | `patrimoineDuBilan` | Fonction interne | `api/src/modules/mon-projet-de-vie/bilans.mjs` | — | ({ stockBeforeCents, capitalizedCents, flowCents, objectiveCents, projectsCents, withdrawnCents }) — Patrimoine d'un bilan, d'après les chi… |
| `PF-J1A-0297` | `preparer` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | ({ cycle, natures, budgetType }) |
| `PF-J1A-0298` | `projets` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | ({ projects }) |
| `PF-J1A-0299` | `quietly` | Fonction interne | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | — | (read) |
| `PF-J1A-0300` | `recurring` | Fonction interne | `api/src/modules/mon-projet-de-vie/variables.mjs` | — | (ctx, socle, direction) |
| `PF-J1A-0301` | `reglement` | Fonction interne | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | — | (id, libelle, sens, couleur, { occurrence }) |
| `PF-J1A-0302` | `resumerHorizon` | Fonction interne | `api/src/modules/mon-projet-de-vie/meteo.mjs` | — | (items, lim, days) — Résumé pur d'un horizon d'échéances déjà préparées par le calendrier (sans accès direct à l'état). |
| `PF-J1A-0303` | `tacheDeProjet` | Fonction interne | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | — | (id, libelle, champ, repere, couleur, branche) |
| `PF-J1A-0304` | `vivre` | Fonction interne | `api/src/modules/mon-projet-de-vie/parcours.mjs` | — | ({ dueSoon }) |
| `PF-J1A-0305` | `module:mon-projet-de-vie` | Module Forecast | `api/src/modules/mon-projet-de-vie/index.mjs` | — | N3 · Mon projet de vie |
| `PF-J1A-0306` | `bpm.aRepartir` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | À répartir entre les tâches |
| `PF-J1A-0307` | `bpm.charges` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Dépensé |
| `PF-J1A-0308` | `bpm.chargesHorsParts` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Charges hors parts |
| `PF-J1A-0309` | `bpm.chargesPrevues` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Charges prévues (initial) |
| `PF-J1A-0310` | `bpm.chargesProjets` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Projets de la vie · réglé validé |
| `PF-J1A-0311` | `bpm.chargesType` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Charges types par mois |
| `PF-J1A-0312` | `bpm.consommationCharges` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Charges consommées |
| `PF-J1A-0313` | `bpm.ecartResultat` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Écart au budget initial |
| `PF-J1A-0314` | `bpm.engageBudgetVie` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Engagé du budget de vie |
| `PF-J1A-0315` | `bpm.entreesType` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Entrées types par mois |
| `PF-J1A-0316` | `bpm.enveloppes` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Enveloppes attribuées |
| `PF-J1A-0317` | `bpm.enveloppesReservees` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Enveloppes réservées sur le cycle |
| `PF-J1A-0318` | `bpm.nonEngageBudgetVie` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Non engagé du budget de vie |
| `PF-J1A-0319` | `bpm.partsAccordees` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Accordé aux tâches |
| `PF-J1A-0320` | `bpm.patrimoineConstitue` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Point de départ du cycle |
| `PF-J1A-0321` | `bpm.patrimoineDisponible` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Patrimoine à date |
| `PF-J1A-0322` | `bpm.patrimoineFinPeriode` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Patrimoine après la clôture |
| `PF-J1A-0323` | `bpm.payeAvance` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Payé d’avance |
| `PF-J1A-0324` | `bpm.plafondsEngage` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Consommé (payé + à payer) |
| `PF-J1A-0325` | `bpm.plafondsTotal` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Total des plafonds |
| `PF-J1A-0326` | `bpm.prelevementsProjets` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Prélevé par les projets |
| `PF-J1A-0327` | `bpm.progressionObjectif` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Part du patrimoine visé |
| `PF-J1A-0328` | `bpm.recuAvance` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Reçu d’avance |
| `PF-J1A-0329` | `bpm.regleEnveloppes` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Réglé sur les enveloppes |
| `PF-J1A-0330` | `bpm.resteAPayer` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | À payer |
| `PF-J1A-0331` | `bpm.resteAPayerProjets` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Projets de la vie · à payer |
| `PF-J1A-0332` | `bpm.resteARecevoir` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | À recevoir |
| `PF-J1A-0333` | `bpm.resteARecevoirProjets` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Projets de la vie · à recevoir |
| `PF-J1A-0334` | `bpm.resteBudgetVie` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Reste du budget de vie |
| `PF-J1A-0335` | `bpm.resteObjectif` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Reste à constituer |
| `PF-J1A-0336` | `bpm.resultatPrevu` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Budget initial du cycle |
| `PF-J1A-0337` | `bpm.revenus` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Reçu |
| `PF-J1A-0338` | `bpm.revenusPrevus` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Revenus prévus (initial) |
| `PF-J1A-0339` | `bpm.revenusProjets` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Revenus des tâches de projets |
| `PF-J1A-0340` | `bpm.soldeAttendu` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Solde prévu à la clôture |
| `PF-J1A-0341` | `bpm.soldeAvecAvances` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Solde prévu, avances comprises |
| `PF-J1A-0342` | `bpm.soldeType` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Solde type par mois |
| `PF-J1A-0343` | `bpm.tableauDeBord` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/index.mjs` | — | Sections du tableau de bord |
| `PF-J1A-0344` | `bpm.tauxEpargne` | Paramètre REG_parameters | `api/src/modules/mon-projet-de-vie/metrics.mjs` | — | Taux d’épargne |
| `PF-J1A-0345` | `countsInCycle` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0346` | `drawsOnPatrimoine` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0347` | `fundingSourceOf` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0348` | `inRegime` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0349` | `isValidatedCharge` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0350` | `isValidatedMove` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0351` | `isValidatedRefund` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0352` | `OVERRUN_REASONS` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0353` | `OVERRUN_STATUS` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0354` | `projectMoveCents` | Ré-export façade (P3) | `api/src/modules/mon-projet-de-vie/projects.mjs` | — | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0355` | `GET /api/mon-projet-de-vie/bilans` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0356` | `GET /api/mon-projet-de-vie/bilans/:periodKey` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0357` | `GET /api/mon-projet-de-vie/budget-type` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0358` | `GET /api/mon-projet-de-vie/caps-review` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0359` | `GET /api/mon-projet-de-vie/centers` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0360` | `GET /api/mon-projet-de-vie/centers/:ref` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0361` | `GET /api/mon-projet-de-vie/closing` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0362` | `GET /api/mon-projet-de-vie/closing/brief` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0363` | `GET /api/mon-projet-de-vie/closures` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0364` | `GET /api/mon-projet-de-vie/closures/preview` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0365` | `GET /api/mon-projet-de-vie/cost-centers` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0366` | `GET /api/mon-projet-de-vie/cycle/clock` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0367` | `GET /api/mon-projet-de-vie/dashboard` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0368` | `GET /api/mon-projet-de-vie/directives` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0369` | `GET /api/mon-projet-de-vie/due` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0370` | `GET /api/mon-projet-de-vie/events` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0371` | `GET /api/mon-projet-de-vie/figures/:key` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0372` | `GET /api/mon-projet-de-vie/financial-outlook` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0373` | `GET /api/mon-projet-de-vie/goals` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0374` | `GET /api/mon-projet-de-vie/history` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0375` | `GET /api/mon-projet-de-vie/impact` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0376` | `GET /api/mon-projet-de-vie/incomes` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0377` | `GET /api/mon-projet-de-vie/life-management` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0378` | `GET /api/mon-projet-de-vie/life-projects` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0379` | `GET /api/mon-projet-de-vie/lines/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0380` | `GET /api/mon-projet-de-vie/meteo` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0381` | `GET /api/mon-projet-de-vie/patrimoine/assets` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0382` | `GET /api/mon-projet-de-vie/patrimoine/assets/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0383` | `GET /api/mon-projet-de-vie/patrimoine/detail` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0384` | `GET /api/mon-projet-de-vie/periods` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0385` | `GET /api/mon-projet-de-vie/periods/by-date` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0386` | `GET /api/mon-projet-de-vie/preparation` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0387` | `GET /api/mon-projet-de-vie/project-flows` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0388` | `GET /api/mon-projet-de-vie/projection` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0389` | `GET /api/mon-projet-de-vie/projects` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0390` | `GET /api/mon-projet-de-vie/projects/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0391` | `GET /api/mon-projet-de-vie/recurrences` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0392` | `GET /api/mon-projet-de-vie/register` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0393` | `GET /api/mon-projet-de-vie/reglements-par-cycle` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0394` | `GET /api/mon-projet-de-vie/setup` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0395` | `GET /api/mon-projet-de-vie/spending-caps` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0396` | `GET /api/mon-projet-de-vie/summary` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0397` | `GET /api/mon-projet-de-vie/tasks` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0398` | `POST /api/mon-projet-de-vie/caps/preview` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0399` | `POST /api/mon-projet-de-vie/closing/decisions` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0400` | `POST /api/mon-projet-de-vie/closing/finalize` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0401` | `POST /api/mon-projet-de-vie/closures` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0402` | `POST /api/mon-projet-de-vie/cost-centers` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0403` | `POST /api/mon-projet-de-vie/cycle/open` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0404` | `POST /api/mon-projet-de-vie/goals` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0405` | `POST /api/mon-projet-de-vie/goals/:id/remove` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0406` | `POST /api/mon-projet-de-vie/life-projects` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0407` | `POST /api/mon-projet-de-vie/operations` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0408` | `POST /api/mon-projet-de-vie/operations/:id/cancel` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0409` | `POST /api/mon-projet-de-vie/operations/:id/cancel-realization` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0410` | `POST /api/mon-projet-de-vie/operations/:id/realize` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0411` | `POST /api/mon-projet-de-vie/operations/import` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0412` | `POST /api/mon-projet-de-vie/operations/import/preview` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0413` | `POST /api/mon-projet-de-vie/operations/preview` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0414` | `POST /api/mon-projet-de-vie/overruns/:id/decision` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0415` | `POST /api/mon-projet-de-vie/overruns/bill` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0416` | `POST /api/mon-projet-de-vie/patrimoine/assets` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0417` | `POST /api/mon-projet-de-vie/patrimoine/assets/:id/dispose` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0418` | `POST /api/mon-projet-de-vie/patrimoine/assets/:id/revalue` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0419` | `POST /api/mon-projet-de-vie/prepare` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0420` | `POST /api/mon-projet-de-vie/project-budgets/:id/abandon` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0421` | `POST /api/mon-projet-de-vie/project-budgets/:id/overruns` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0422` | `POST /api/mon-projet-de-vie/project-budgets/:id/requests/:taskId` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0423` | `POST /api/mon-projet-de-vie/project-budgets/:id/resume` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0424` | `POST /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0425` | `POST /api/mon-projet-de-vie/projects` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0426` | `POST /api/mon-projet-de-vie/projects/adopt` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0427` | `POST /api/mon-projet-de-vie/recurrences/:id/cancel` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0428` | `POST /api/mon-projet-de-vie/recurrences/:id/restore` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0429` | `POST /api/mon-projet-de-vie/recurrences/:id/settle` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0430` | `POST /api/mon-projet-de-vie/recurrences/:id/skip` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0431` | `POST /api/mon-projet-de-vie/setup` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0432` | `POST /api/mon-projet-de-vie/task-budget-requests/:id/decision` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0433` | `POST /api/mon-projet-de-vie/tasks` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0434` | `PUT /api/mon-projet-de-vie/caps` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0435` | `PUT /api/mon-projet-de-vie/cycle` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0436` | `PUT /api/mon-projet-de-vie/goals/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0437` | `PUT /api/mon-projet-de-vie/operations/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0438` | `PUT /api/mon-projet-de-vie/patrimoine` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0439` | `PUT /api/mon-projet-de-vie/patrimoine/assets/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0440` | `PUT /api/mon-projet-de-vie/project-budgets/:id/allocation` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0441` | `PUT /api/mon-projet-de-vie/project-budgets/:id/returns/:taskId` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0442` | `PUT /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0443` | `PUT /api/mon-projet-de-vie/project-budgets/:id/task-cost` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0444` | `PUT /api/mon-projet-de-vie/recurrences/:id` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0445` | `PUT /api/mon-projet-de-vie/vision` | Route HTTP | `api/src/modules/mon-projet-de-vie/routes.mjs` | — | Exposée par le module / serveur |
| `PF-J1A-0446` | `metricContext` | Service métier (setup) | `api/src/modules/mon-projet-de-vie/index.mjs` | — | (state, userId, options) |
| `PF-J1A-0447` | `MpvBudgetController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.controller.ts` | — | Mon projet de vie › Préparer le cycle › Budget récurrent : copie de la vue « Budget type » ('life-budget') de la gestion du projet de … |
| `PF-J1A-0448` | `MpvCadreController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.controller.ts` | — | Cadre commun des pages de Mon projet de vie : - le bandeau du parcours : Mon quotidien, puis les cinq étapes du cycle, l'étape ouverte… |
| `PF-J1A-0449` | `MpvCycleReglagesController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | — | Mon projet de vie, étape 4 « Clôturer le cycle » › Réglages du cycle : copie de la vue « cycle » des réglages de BPM (bpm/settings.*, … |
| `PF-J1A-0450` | `MpvObjectifsDatesController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.controller.ts` | — | Objectifs datés (étape 5 du parcours) : copie de l'écran BPM « Patrimoine et objectifs » ('bpm/objectives'), réduite au suivi des obje… |
| `PF-J1A-0451` | `MpvPostesController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | — | Mouvements › Postes et sources. Le catalogue reste indépendant du cycle. La liste des postes (standard puis personnels) et l'ajout d'u… |
| `PF-J1A-0452` | `MpvPrevisionsController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.controller.ts` | — | Météo et prévisions : ce qui demande attention aujourd'hui, ce que donneront les prochains cycles et ce que l'épargne demande. Trois l… |
| `PF-J1A-0453` | `MpvQuotidienController` | Classe TypeScript | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.controller.ts` | — | Mon quotidien : la page principale de Mon projet de vie. Tout le parcours en part et y revient. 1. Où j'en suis : le cycle lu (ID, dat… |
| `PF-J1A-0454` | `ProjectEnvelope` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | — |
| `PF-J1A-0455` | `ProjectReveal` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | — | À construire dans un contexte d'injection (champ d'un composant). |
| `PF-J1A-0456` | `ProjectSelection` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | — | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0457` | `ProjectTaskCommands` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | — |
| `PF-J1A-0458` | `ProjectTaskFunding` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — | — |
| `PF-J1A-0459` | `ProjectTaskWindow` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0460` | `ProjectWindows` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0461` | `ProjectWriteFlow` | Classe TypeScript | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | — |
| `PF-J1A-0462` | `Settlement` | Classe TypeScript | `web/src/app/mon-projet-de-vie/ui/settlement.ts` | — | Règlement d'une échéance, commun à la ligne rapide et à la fiche détaillée (audit ARCH-02) : même vérification des plafonds, même conf… |
| `PF-J1A-0463` | `BpmActBudgetType` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | selector="bpm-act-budget-type" — — |
| `PF-J1A-0464` | `BpmActBudgetTypeRead` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/act-budget-type-read.ts` | — | selector="bpm-act-budget-type-read" — — |
| `PF-J1A-0465` | `BpmBankImportDialog` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.ts` | — | selector="bpm-bank-import-dialog" — — |
| `PF-J1A-0466` | `BpmBilansPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/bilans.page.ts` | `#88`, `#89` | selector="bpm-bilans-page" — — |
| `PF-J1A-0467` | `BpmBudgetMeterComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | — | selector="bpm-budget-meter" — — |
| `PF-J1A-0468` | `BpmBudgetStateComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | — | selector="bpm-budget-state" — — |
| `PF-J1A-0469` | `BpmCapChart` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/charts.ts` | — | selector="bpm-cap-chart" — — |
| `PF-J1A-0470` | `BpmCapDialog` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | — | selector="bpm-cap-dialog" — — |
| `PF-J1A-0471` | `BpmCapGauge` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | selector="bpm-cap-gauge" — — |
| `PF-J1A-0472` | `BpmCapsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/caps.ts` | `#67` | selector="app-bpm-caps-page" — — |
| `PF-J1A-0473` | `BpmCenterPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/center.ts` | — | selector="bpm-page-center" — — |
| `PF-J1A-0474` | `BpmClosingBoxes` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | selector="bpm-closing-boxes" — — |
| `PF-J1A-0475` | `BpmClosingCap` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.ts` | — | selector="bpm-closing-cap" — — |
| `PF-J1A-0476` | `BpmClosingDecision` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.ts` | — | selector="bpm-closing-decision" — — |
| `PF-J1A-0477` | `BpmClosingJournal` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-journal.ts` | — | selector="bpm-closing-journal" — — |
| `PF-J1A-0478` | `BpmClosingPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing.page.ts` | `#82`, `#83` | selector="app-bpm-closing-page" — — |
| `PF-J1A-0479` | `BpmClosingResolution` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | — | selector="bpm-closing-resolution" — — |
| `PF-J1A-0480` | `BpmClosingTable` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | selector="bpm-closing-table" — — |
| `PF-J1A-0481` | `BpmCompass` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/compass.ts` | — | selector="bpm-compass" — — |
| `PF-J1A-0482` | `BpmCycleSetup` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/state.ts` | — | selector="bpm-cycle-setup" — — |
| `PF-J1A-0483` | `BpmEntryFlow` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/entry-flow.ts` | — | selector="bpm-entry-flow" — — |
| `PF-J1A-0484` | `BpmEnvelopeDialog` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.ts` | — | selector="bpm-envelope-dialog" — — |
| `PF-J1A-0485` | `BpmExpenseFilters` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/expense-filters.ts` | — | selector="bpm-expense-filters" — — |
| `PF-J1A-0486` | `BpmExpensesPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/expenses.ts` | `#63`, `#64`, `#65` | selector="bpm-page-expenses" — — |
| `PF-J1A-0487` | `BpmExpenseSynthesis` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/expense-synthesis.ts` | — | selector="section[bpmExpenseSynthesis]" — — |
| `PF-J1A-0488` | `BpmFigureEntree` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/figure-entree.ts` | — | selector="li[bpmFigureEntree]" — — |
| `PF-J1A-0489` | `BpmFigureTrace` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/figure-trace.ts` | — | selector="bpm-figure-trace" — — |
| `PF-J1A-0490` | `BpmFormActions` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/form-actions.ts` | — | selector="bpm-form-actions" — — |
| `PF-J1A-0491` | `BpmGoalEditor` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | — | selector="bpm-goal-editor" — — |
| `PF-J1A-0492` | `BpmLifeFundingComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | — | selector="bpm-life-funding" — — |
| `PF-J1A-0493` | `BpmLifeProjectCockpit` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/life-project-cockpit.ts` | — | selector="bpm-life-project-cockpit" — — |
| `PF-J1A-0494` | `BpmLineDetail` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | selector="bpm-line-detail" — — |
| `PF-J1A-0495` | `BpmLineDetailHistory` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/line-detail-history.ts` | — | selector="bpm-line-detail-history" — — |
| `PF-J1A-0496` | `BpmModal` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/modal.ts` | — | selector="bpm-modal" — — |
| `PF-J1A-0497` | `BpmObjectifPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/objectif.page.ts` | `#75`, `#76` | selector="bpm-objectif-page" — — |
| `PF-J1A-0498` | `BpmOperationEditor` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/operation-editor.ts` | `#92`, `#93`, `#94` | selector="bpm-operation-editor" — — |
| `PF-J1A-0499` | `BpmOverrunRequestComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | — | selector="bpm-overrun-request" — — |
| `PF-J1A-0500` | `BpmPageFrame` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/page-frame.ts` | — | selector="bpm-page" — — |
| `PF-J1A-0501` | `BpmPatrimoineAssetsPanel` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | `#77`, `#79`, `#80`, `#81` | selector="bpm-patrimoine-assets-panel" — — |
| `PF-J1A-0502` | `BpmPatrimoineOverviewPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.ts` | `#4`, `#33`, `#34`, `#36` | selector="bpm-patrimoine-overview" — — |
| `PF-J1A-0503` | `BpmPostingImpact` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/posting-impact.ts` | — | selector="bpm-posting-impact" — — |
| `PF-J1A-0504` | `BpmProfilePicker` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/profile-picker.ts` | — | selector="bpm-profile-picker" — — |
| `PF-J1A-0505` | `BpmProjectAbandonPanel` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-abandon-panel.ts` | — | selector="bpm-project-abandon-panel" — — |
| `PF-J1A-0506` | `BpmProjectBanner` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-banner.ts` | — | selector="bpm-project-banner" — — |
| `PF-J1A-0507` | `BpmProjectChargeList` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-charge-list.ts` | — | selector="bpm-project-charge-list" — — |
| `PF-J1A-0508` | `BpmProjectEditor` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | — | selector="bpm-project-editor" — — |
| `PF-J1A-0509` | `BpmProjectEnvelopeForm` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-envelope-form.ts` | — | selector="bpm-project-envelope-form" — — |
| `PF-J1A-0510` | `BpmProjectFlowsPanel` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/project-flows.ts` | — | selector="bpm-project-flows" — — |
| `PF-J1A-0511` | `BpmProjectFundingFlows` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-funding-flows.ts` | — | selector="bpm-project-funding-flows" — — |
| `PF-J1A-0512` | `BpmProjectOverrunsPanel` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-overruns-panel.ts` | — | selector="bpm-project-overruns-panel" — — |
| `PF-J1A-0513` | `BpmProjectOverviewSummaryComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-overview-summary.ts` | — | selector="bpm-project-overview-summary" — — |
| `PF-J1A-0514` | `BpmProjectPage` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project.page.ts` | — | selector="app-bpm-project" — — |
| `PF-J1A-0515` | `BpmProjectsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/projects.page.ts` | — | selector="app-bpm-projects" — — |
| `PF-J1A-0516` | `BpmProjectTaskBoard` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-task-board.ts` | — | selector="bpm-project-task-board" — — |
| `PF-J1A-0517` | `BpmProjectTaskPanel` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-task-panel.ts` | — | selector="bpm-project-task-panel" — — |
| `PF-J1A-0518` | `BpmQuickSettle` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | — | selector="bpm-quick-settle" — — |
| `PF-J1A-0519` | `BpmReglementsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/reglements.page.ts` | — | selector="bpm-reglements-page" — — |
| `PF-J1A-0520` | `BpmStartPage` | Composant Angular | `web/src/app/mon-projet-de-vie/vues/start.ts` | — | selector="bpm-start-page" — — |
| `PF-J1A-0521` | `BpmState` | Composant Angular | `web/src/app/mon-projet-de-vie/ui/state.ts` | — | selector="bpm-state" — — |
| `PF-J1A-0522` | `BpmTaskEditor` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | — | selector="bpm-task-editor" — — |
| `PF-J1A-0523` | `BpmTaskMoney` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | — | selector="bpm-task-money" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0524` | `BpmTaskRequestsComponent` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | — | selector="bpm-task-requests" — — |
| `PF-J1A-0525` | `BpmTaskShareDialog` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.ts` | — | selector="bpm-task-share-dialog" — — |
| `PF-J1A-0526` | `BpmTasksPage` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/tasks.page.ts` | — | selector="app-bpm-tasks" — — |
| `PF-J1A-0527` | `BpmTaskStatusButtons` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | — | selector="bpm-task-status-buttons" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0528` | `BpmTaskTime` | Composant Angular | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | — | selector="bpm-task-time" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0529` | `MpvBilansPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts` | `#9` | selector="mpv-bilans" — — |
| `PF-J1A-0530` | `MpvBudgetPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.ts` | `#3`, `#31`, `#32` | selector="mpv-budget" — — |
| `PF-J1A-0531` | `MpvCadre` | Composant Angular | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts` | `#10`, `#11`, `#12`, `#13`, `#14`, `#15`, `#16`, `#17`, `#18` | selector="mpv-cadre" — — |
| `PF-J1A-0532` | `MpvCalendrierPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts` | `#56` | selector="mpv-calendrier" — — |
| `PF-J1A-0533` | `MpvCloturePage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts` | `#7` | selector="mpv-cloture" — — |
| `PF-J1A-0534` | `MpvCycleReglagesPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.ts` | `#58`, `#87` | selector="mpv-cycle-reglages" — — |
| `PF-J1A-0535` | `MpvMouvementsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts` | `#52`, `#61` | selector="mpv-mouvements" — — |
| `PF-J1A-0536` | `MpvObjectifPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts` | `#6` | selector="mpv-objectif" — — |
| `PF-J1A-0537` | `MpvObjectifsDatesPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.ts` | `#5`, `#39`, `#40`, `#41`, `#42`, `#43` | selector="mpv-objectifs-dates" — — |
| `PF-J1A-0538` | `MpvPatrimoinePage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-patrimoine.page.ts` | — | selector="mpv-patrimoine" — — |
| `PF-J1A-0539` | `MpvPlafondsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts` | `#53` | selector="mpv-plafonds" — — |
| `PF-J1A-0540` | `MpvPostePage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts` | `#55` | selector="mpv-poste" — — |
| `PF-J1A-0541` | `MpvPostesPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.ts` | `#54`, `#70`, `#71`, `#72` | selector="mpv-postes" — — |
| `PF-J1A-0542` | `MpvPrevisionsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.ts` | `#2`, `#24`, `#26` | selector="mpv-previsions" — — |
| `PF-J1A-0543` | `MpvProfil` | Composant Angular | `web/src/app/mon-projet-de-vie/cadre/mpv-profil.ts` | — | selector="mpv-profil" — — |
| `PF-J1A-0544` | `MpvProjetPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts` | `#60` | selector="mpv-projet" — — |
| `PF-J1A-0545` | `MpvProjetsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts` | `#8` | selector="mpv-projets" — — |
| `PF-J1A-0546` | `MpvQuotidienPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.ts` | `#1`, `#21`, `#22` | selector="mpv-quotidien" — — |
| `PF-J1A-0547` | `MpvRegistre` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-registre.ts` | — | selector="mpv-registre" — — |
| `PF-J1A-0548` | `MpvReglementsPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts` | `#59` | selector="mpv-reglements" — — |
| `PF-J1A-0549` | `MpvTachesPage` | Composant Angular | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts` | `#57` | selector="mpv-taches" — — |
| `PF-J1A-0550` | `ALERT_ORDER` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | — |
| `PF-J1A-0551` | `BPM_COMPANIONS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — | — |
| `PF-J1A-0552` | `BPM_CORE_LINKS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | — | Liens techniques vers le noyau transverse (fiches et tableaux du noyau). Une application qui présente les écrans métier à l'utilisateu… |
| `PF-J1A-0553` | `BPM_GOAL_CREATOR` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | — | Déclencheur optionnel de création d'un objectif daté dans la fenêtre du cadre hôte. |
| `PF-J1A-0554` | `BPM_PAGE_PATH` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | — | Adresse d'un écran métier dans l'application qui le présente. |
| `PF-J1A-0555` | `BPM_SCREEN_ROUTES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | Écrans de premier niveau (et leurs données de route). |
| `PF-J1A-0556` | `BPM_SCREEN_SECTIONS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | Sections de contenu de chaque écran (ancres de l'écran), sous la clé de l'écran. |
| `PF-J1A-0557` | `BPM_SCREEN_WORKSPACES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | Écrans de second niveau : titre, présentation et écran ; leur parent est l'écran qui les ouvre. |
| `PF-J1A-0558` | `BUDGET_STATE_LABEL` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | — | Libellés d'état budgétaire d'un projet (source unique RJSF). |
| `PF-J1A-0559` | `CADENCE_LABEL` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | — |
| `PF-J1A-0560` | `capitalize` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Action refusée faute de budget, en attente de la décision du budget de vie. |
| `PF-J1A-0561` | `CHARGE_NATURE_LABEL` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0562` | `ETAPE_CLOTURER` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/cloturer.ts` | — | Étape 4 : clôturer le cycle (valider le cycle, verser son résultat au patrimoine, relire les bilans). |
| `PF-J1A-0563` | `ETAPE_PATRIMOINE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/patrimoine.ts` | — | Étape 5 : faire grandir mon patrimoine (le patrimoine à date, le point d'arrivée visé, les objectifs datés). |
| `PF-J1A-0564` | `ETAPE_PREPARER` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/preparer.ts` | — | Étape 1 : préparer le cycle (le budget qui revient à chaque cycle). |
| `PF-J1A-0565` | `ETAPE_PROJETS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/projets.ts` | — | — |
| `PF-J1A-0566` | `ETAPE_QUOTIDIEN` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/quotidien.ts` | — | Page principale : Mon quotidien. Tout le parcours en part et y revient. |
| `PF-J1A-0567` | `ETAPE_VIVRE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/parcours/vivre.ts` | — | Étape 2 : vivre le cycle (ce qui entre, ce qui sort, les dates à venir). |
| `PF-J1A-0568` | `FUNDING` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | — | Vocabulaire unique du financement des projets de la vie. Pages sources (projet, projet de vie) et raccourcis (fiche d'échéance) l'empl… |
| `PF-J1A-0569` | `FUNDING_ACTIONS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | — | Libellés des actions de financement : un même geste porte le même nom partout. |
| `PF-J1A-0570` | `FUNDING_RESULTS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | — | Messages de résultat, identiques quelle que soit la page d'où part la décision. |
| `PF-J1A-0571` | `isLate` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — | — |
| `PF-J1A-0572` | `isSettleable` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | — | Une échéance que l'on peut encore régler : une opération ou une occurrence prévue, due ou en retard. |
| `PF-J1A-0573` | `isUrgent` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | — |
| `PF-J1A-0574` | `keep` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | — |
| `PF-J1A-0575` | `MPV_ACTION_PARAMS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | Paramètres d'adresse qui font d'un lien une action (ouvrir une fenêtre de saisie), pas une navigation. |
| `PF-J1A-0576` | `MPV_APPLICATION` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv.application.ts` | — | — |
| `PF-J1A-0577` | `MPV_BASE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Adresse de base de l'interface. |
| `PF-J1A-0578` | `MPV_CREATIONS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | Les créations de Mon projet de vie : une seule entrée, ouverte en fenêtre depuis n'importe quelle page du parcours. 'teinte' : la tein… |
| `PF-J1A-0579` | `MPV_ECRANS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | — |
| `PF-J1A-0580` | `MPV_ETAPES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Les étapes dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. |
| `PF-J1A-0581` | `MPV_ETAPES_DU_CYCLE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Les cinq étapes du cycle (sans la page principale). |
| `PF-J1A-0582` | `MPV_FICHES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | — |
| `PF-J1A-0583` | `MPV_ID` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Identifiant de l'application et de sa zone (plan du site, coquille). |
| `PF-J1A-0584` | `MPV_ORDRE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Ordre de lecture de tout le parcours : chaque page du menu, suivie de ses fiches puis de ses écrans secondaires. Les flèches « précéde… |
| `PF-J1A-0585` | `MPV_PAGES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | — |
| `PF-J1A-0586` | `MPV_RUBRIQUES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | La navigation regroupe les usages quotidiens. Le bandeau conserve les cinq étapes métier du cycle. Chaque ligne commence par la page p… |
| `PF-J1A-0587` | `mpvAide` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Clé de la phrase d'aide d'une adresse. |
| `PF-J1A-0588` | `mpvEtape` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Étape par sa clé. |
| `PF-J1A-0589` | `mpvLibelle` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Clé du libellé d'une adresse (page, écran secondaire ou fiche). |
| `PF-J1A-0590` | `mpvMenuSlug` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Page du menu à laquelle se rattache une adresse (« projets/:id/budget » → « projets »). |
| `PF-J1A-0591` | `mpvNomDEtape` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Le nom d'une étape tel qu'il s'affiche, numéro compris (« 1. Préparer le cycle »). |
| `PF-J1A-0592` | `mpvTeinte` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Teinte d'une étape, au nom du jeu de teintes d'Astra ('astra-<teinte>'). |
| `PF-J1A-0593` | `mpvUrl` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | — |
| `PF-J1A-0594` | `needsFunding` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — | — |
| `PF-J1A-0595` | `NOMBRES_DE_CYCLES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | — | Nombres de cycles proposés (le serveur borne de 1 à 12). |
| `PF-J1A-0596` | `OBJECTIF_CHART_DIM` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | — |
| `PF-J1A-0597` | `pct` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | — |
| `PF-J1A-0598` | `plural` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | — |
| `PF-J1A-0599` | `PROJECT_HOME` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | — |
| `PF-J1A-0600` | `PROJECT_LIST` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | — |
| `PF-J1A-0601` | `PROJECT_PAGE` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/project-page-host.ts` | — | — |
| `PF-J1A-0602` | `projectLink` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — | — |
| `PF-J1A-0603` | `RETURN_CADENCES` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | Cadences d'un retour au budget de vie : libellés de la liste système des cadences. |
| `PF-J1A-0604` | `signed` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | — |
| `PF-J1A-0605` | `STATUS_LABEL` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | — | — |
| `PF-J1A-0606` | `STEP_LABEL` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | Libellés courts des étapes, pour le tableau. |
| `PF-J1A-0607` | `VOLETS` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | — | Le registre, les plafonds et le catalogue partagent la période et les filtres. Seuls les paramètres d'un détail ou d'un formulaire se … |
| `PF-J1A-0608` | `worst` | Constante / Déclaration TS | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | Le plus grave de plusieurs tons. |
| `PF-J1A-0609` | `BpmAmount` | Directive Angular | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — | selector="[bpmAmount]" — — |
| `PF-J1A-0610` | `BpmFormDraft` | Directive Angular | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | — | selector="form[bpmFormDraft]" — — |
| `PF-J1A-0611` | `BpmFragmentNavigation` | Directive Angular | `web/src/app/mon-projet-de-vie/ui/fragment-navigation.ts` | — | selector="[bpmFragmentNavigation]" — — |
| `PF-J1A-0612` | `BpmOverflowDirective` | Directive Angular | `web/src/app/mon-projet-de-vie/ui/overflow.ts` | — | selector="[bpmOverflow]" — — |
| `PF-J1A-0613` | `BpmRouterLink` | Directive Angular | `web/src/app/mon-projet-de-vie/ui/bpm-router-link.ts` | — | selector="[routerLink]" — — |
| `PF-J1A-0614` | `absenceReasons` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | — | Raisons factuelles de l'absence d'une ligne, déduites des filtres actifs et de la ligne lue. |
| `PF-J1A-0615` | `amountSemantics` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — | La direction d'un mouvement prime sur son montant absolu ; un remboursement inverse le sens. |
| `PF-J1A-0616` | `bpmCompanion` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — | (path: string) |
| `PF-J1A-0617` | `capAlertText` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Une alerte en une phrase : la dépense n'est jamais bloquée. |
| `PF-J1A-0618` | `capEuroText` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Plafond en centimes vers la saisie en euros (« 120,5 ») ; vide = sans plafond. |
| `PF-J1A-0619` | `capGaugeText` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Lecture d'un plafond en une ligne : marge restante, ou dépassement (jamais bloquant). |
| `PF-J1A-0620` | `capInput` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Montant saisi en euros (« 120,50 ») vers euros numériques ; vide = sans plafond ; invalide = undefined. |
| `PF-J1A-0621` | `capLevel` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Niveau de consommation d'un plafond (consommé = payé + à payer, rapporté au plafond), qui donne la couleur de ses jauges partout : ver… |
| `PF-J1A-0622` | `capLevelLegend` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Légende des cinq niveaux, dans l'ordre, avec les seuils lus. |
| `PF-J1A-0623` | `capSliderStep` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | — | Pas du curseur (centimes) selon l'étendue de l'échelle : 5 €, 10 €, 50 € ou 100 €. |
| `PF-J1A-0624` | `chargeState` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | — | (c: ProjectChargeLine) |
| `PF-J1A-0625` | `checkBoxes` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | ---------- 3. cohérence ---------- |
| `PF-J1A-0626` | `checkColumns` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (c: ClosingChecks ¦ null ¦ undefined) |
| `PF-J1A-0627` | `checkTone` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | — | Ton d'alerte d'un contrôle : vert s'il est bon, puis du bleu au rouge selon son niveau et son état. |
| `PF-J1A-0628` | `closeBoxes` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (j: ClosingJourney ¦ null, conditions: CloseCondition[]) |
| `PF-J1A-0629` | `closeConditions` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | Ce qui manque encore pour clôturer : points à valider, points bloquants. |
| `PF-J1A-0630` | `closeTone` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (j: ClosingJourney ¦ null, conditions: CloseCondition[]) |
| `PF-J1A-0631` | `companionQuery` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — | Les commandes ouvertes et filtres de l'écran ne voyagent pas vers une autre page. |
| `PF-J1A-0632` | `creerColonneTerminee` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/colonne-terminee.ts` | — | La colonne « Terminé » montre ses premières cartes ; les suivantes s'ouvrent à la demande. Une carte 'aSignaler' (un dépassement à fac… |
| `PF-J1A-0633` | `cycleReadingText` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/life-cycle-summary.ts` | — | (reading: LifeCycle['reading']) |
| `PF-J1A-0634` | `defaultDate` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | — | (c: ProjectChargeLine) |
| `PF-J1A-0635` | `filterProjectTasks` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (…) |
| `PF-J1A-0636` | `fundingMarks` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | — | (row: LifeFundingRow, key: string) |
| `PF-J1A-0637` | `fundingPeriodWindow` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | — | Garde la période consultée visible, même lorsqu’elle est ancienne. Aucun calcul budgétaire ici. |
| `PF-J1A-0638` | `groupProjectTasksByColumn` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (tasks: readonly BpmTaskCard[]) |
| `PF-J1A-0639` | `isCycleRefusal` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/state.ts` | — | Refus de l'API « Cycle à configurer » (règle sur la période), distinct d'une panne : réessayer ne changerait rien. |
| `PF-J1A-0640` | `isProjectTaskLate` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (t: BpmTaskCard, referenceDate: string) |
| `PF-J1A-0641` | `matchesProjectTaskAttention` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (…) |
| `PF-J1A-0642` | `mpvEtapeOf` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Étape d'une adresse de l'interface. |
| `PF-J1A-0643` | `mpvLienDoubleUnOnglet` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | Un lien des commandes d'un écran qui mène à une page déjà présente en onglet (sans ancre ni paramètre d'action) double l'onglet : le c… |
| `PF-J1A-0644` | `mpvOngletsDe` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | Onglets de la famille ouverte. Les flèches parcourent le menu et ses détails, sans inventer d'identifiant. |
| `PF-J1A-0645` | `mpvPagePath` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | (path: string) |
| `PF-J1A-0646` | `mpvPonts` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/cadre/mpv-ponts.ts` | — | Les deux ponts de chaque étape vers les autres. Ils lisent tous la même réponse (gestion du projet de vie) : aucun chiffre n'est recal… |
| `PF-J1A-0647` | `needsAttention` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — | La tâche répond-elle au filtre « À surveiller » choisi (adresse 'attention=') ? |
| `PF-J1A-0648` | `nextBoxes` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (j: ClosingJourney ¦ null) |
| `PF-J1A-0649` | `nextOpenLine` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/line-priority.ts` | — | Échéance à relire : retard, aujourd'hui, puis prochaine date. Aucune écriture implicite. |
| `PF-J1A-0650` | `normalizedSearch` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/objectifs/objectives-model.ts` | — | (text: string) |
| `PF-J1A-0651` | `objectiveRows` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/objectifs/objectives-model.ts` | — | Le scénario est une estimation, jamais la preuve d'un financement ou d'une réalisation. |
| `PF-J1A-0652` | `overCapsOf` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Postes dépassés de la période lue avec le registre. |
| `PF-J1A-0653` | `pathBoxes` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (x: PathInput) |
| `PF-J1A-0654` | `pathColumns` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | Une colonne par étape : son libellé, puis ce qui est fait sur ce qu'il fallait faire. |
| `PF-J1A-0655` | `postingCycle` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/posting-impact.ts` | — | Cycle d'une date, y compris les ancrages en fin de mois. Ne calcule aucun montant. |
| `PF-J1A-0656` | `projectBudgetTiles` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-budget-tiles.ts` | — | (b: NonNullable<BpmProjectDetail['budget']>) |
| `PF-J1A-0657` | `projectNextActionLabel` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | — | Libellé de l'action principale de la fiche (« Attribuer l’enveloppe », « Préparer le prochain règlement »…). |
| `PF-J1A-0658` | `projectPageFocus` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | — | Phrase de tête de la fiche : la situation la plus urgente du projet, sinon son avancement. |
| `PF-J1A-0659` | `projectTaskProgressPct` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (doneCount: number, totalCount: number) |
| `PF-J1A-0660` | `projectTaskTimeWidth` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-0661` | `resolveMpvTarget` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/mpv.application.ts` | — | (target: SemanticTarget) |
| `PF-J1A-0662` | `resultBoxes` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | (b: Bilan ¦ null, j: ClosingJourney ¦ null) |
| `PF-J1A-0663` | `resultTone` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | ---------- 2. résultat et cycle suivant ---------- |
| `PF-J1A-0664` | `settleDateWarnings` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/settlement.helpers.ts` | — | Avertissement propre à la ligne : une date réelle très antérieure à la date prévue est rarement voulue. |
| `PF-J1A-0665` | `settlementOutsideWindow` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vues/period-presentation.ts` | — | Repère d'affichage seulement : les montants et leur rattachement viennent des lectures métier. |
| `PF-J1A-0666` | `shortDay` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | « 1 déc. » |
| `PF-J1A-0667` | `signesDeLaFormule` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/figure-signes.ts` | — | Signe de chaque terme d'une formule faite d'additions et de soustractions ; 'null' pour toute autre formule. |
| `PF-J1A-0668` | `summarizeGroups` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | — | Entrées, sorties et solde de chaque groupe, au prévu ou au réglé ('null' : un montant réglé manque). |
| `PF-J1A-0669` | `tasksFocus` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — | La première chose à faire dans cette vue, de la plus pressante à la plus calme. |
| `PF-J1A-0670` | `timeTone` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-0671` | `vueMouvements` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | — | (volet: Volet, poste: string ¦ null = null) |
| `PF-J1A-0672` | `whenOf` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/vie/closing-journal.ts` | — | « 22 nov. · 15 h 35 » (heure locale). |
| `PF-J1A-0673` | `withCapAlerts` | Fonction TS exportée | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Message après enregistrement : l'action réussie, suivie des plafonds dépassés s'il y en a. |
| `PF-J1A-0674` | `ApercuImportBancaire` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — | — |
| `PF-J1A-0675` | `AssetRateOption` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0676` | `Bilan` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0677` | `BilanHighlight` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0678` | `BilanPeriod` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0679` | `BilanProject` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0680` | `BilanProjectLedger` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0681` | `BilanSummary` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0682` | `BlockingPoint` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | Ce qui empêche la clôture : vérification du compte, contrôle bloquant en échec. |
| `PF-J1A-0683` | `BpmBilanDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0684` | `BpmBilans` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-0685` | `BpmBudgetRef` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0686` | `BpmBudgetType` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0687` | `BpmCenterBranch` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0688` | `BpmCenterDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0689` | `BpmCenters` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0690` | `BpmCompanion` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — | — |
| `PF-J1A-0691` | `BpmCompanionLink` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — | Repères BPM : des liens de travail entre les pages, complémentaires au plan de navigation. |
| `PF-J1A-0692` | `BpmContextInfo` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0693` | `BpmDirectives` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0694` | `BpmDue` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0695` | `BpmFinancialOutlook` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0696` | `BpmHistory` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0697` | `BpmImpact` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0698` | `BpmLifeManagement` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0699` | `BpmMeteo` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0700` | `BpmProjectCard` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0701` | `BpmProjectDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0702` | `BpmProjectFlows` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0703` | `BpmProjectInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0704` | `BpmProjection` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0705` | `BpmProjectsOverview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0706` | `BpmRegister` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0707` | `BpmReglementsParCycle` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0708` | `BpmSummary` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0709` | `BpmTaskCard` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0710` | `BpmTaskInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0711` | `BpmTasksOverview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0712` | `BudgetTypeNewDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | — |
| `PF-J1A-0713` | `BudgetTypeRowDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | — |
| `PF-J1A-0714` | `CapAlert` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Plafond de poste dépassé. |
| `PF-J1A-0715` | `CapLevelThresholds` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Seuils des niveaux, en % du plafond consommé (Budget) ; au-delà de 100 %, le plafond est dépassé. |
| `PF-J1A-0716` | `CapMeasure` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Mesure d'un poste sur la période. |
| `PF-J1A-0717` | `CapPreview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Aperçu sans écriture, sur la période de la dépense. |
| `PF-J1A-0718` | `CapRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/charts.ts` | — | — |
| `PF-J1A-0719` | `CenterBackLink` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/center.ts` | — | — |
| `PF-J1A-0720` | `CenterCapRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | — |
| `PF-J1A-0721` | `CenterRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0722` | `ChargeSettlement` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-charge-list.ts` | — | Validation d'un règlement saisie dans la liste : la page fait l'écriture (avec relecture), la liste la demande. |
| `PF-J1A-0723` | `ChecksBaseline` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | — | Ce qu'était chaque contrôle au dernier passage sur la page (pour dire ce que l'action a changé). |
| `PF-J1A-0724` | `CloseCondition` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | Une condition restante avant de pouvoir clôturer. |
| `PF-J1A-0725` | `ClosingAction` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Une action enregistrée sur Astra qui touche le cycle (les répétitions du même jour sur le même objet se comptent). |
| `PF-J1A-0726` | `ClosingActionCategory` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0727` | `ClosingActions` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Actions du cycle : ce qui a été fait, classé par catégorie ; la clôture les fige. |
| `PF-J1A-0728` | `ClosingBrief` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Résumé pour le cadre des pages : mode clôture et états des points (un point clos se signale à l'instant). |
| `PF-J1A-0729` | `ClosingCheck` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Contrôle de cohérence : bloquant (la clôture attend), à voir (gardé dans la clôture), pour information. |
| `PF-J1A-0730` | `ClosingChecks` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0731` | `ClosingCounts` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0732` | `ClosingCriterion` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0733` | `ClosingDecision` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0734` | `ClosingFinalized` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0735` | `ClosingFix` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | — | Une étape ou un élément d'un contrôle, à régler en fenêtre : le contrôle, la cible, l'élément s'il y en a un. |
| `PF-J1A-0736` | `ClosingFlows` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0737` | `ClosingImpacts` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Ce que le cycle qui se clôture laisse au suivant (et au-delà pour les points reportés plus loin). |
| `PF-J1A-0738` | `ClosingJourney` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0739` | `ClosingPeriod` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0740` | `ClosingPoint` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Point à suivre du cycle : un évènement qui demande une revue, ouvert puis clos là où il vit sur le site. |
| `PF-J1A-0741` | `ClosingTarget` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-0742` | `CreateAssetDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0743` | `CycleCheck` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0744` | `DirectiveItem` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0745` | `DisposeAssetDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0746` | `EntryInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | Saisie de l'éditeur partagé (euros en nombre à la frontière ; l'API convertit en centimes). |
| `PF-J1A-0747` | `EntryPreview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0748` | `ErreurAffichage` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/state.ts` | — | Erreur affichable (structurellement compatible avec ApiError sans couplage réseau). |
| `PF-J1A-0749` | `EtapeAffichee` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.controller.ts` | — | Une étape du parcours telle que la page la montre : l'état du serveur, plus son nom, son rôle et son adresse. |
| `PF-J1A-0750` | `ForecastHorizon` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0751` | `ForecastItem` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0752` | `FundingMarks` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | — | Marques d'une cellule projet × période : enveloppe attribuée, dépassements décidés dans la période. |
| `PF-J1A-0753` | `GoalCoverage` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0754` | `GoalEditorError` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | — |
| `PF-J1A-0755` | `GoalTypeOption` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | — | — |
| `PF-J1A-0756` | `HistoryRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0757` | `KeyBox` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | Encadré de chiffres clés : un libellé, une valeur mise en valeur, un « dont » coloré, des précisions, une jauge. |
| `PF-J1A-0758` | `KeyColumn` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | Colonne d'un tableau sur deux lignes : libellé dessus, valeur dessous. |
| `PF-J1A-0759` | `LifeBudgetExtension` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Extension de la variante non standard : accès au projet de vie, au patrimoine, au cycle et aux budgets fils. |
| `PF-J1A-0760` | `LifeClosingPreview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0761` | `LifeClosureRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0762` | `LifeCycle` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0763` | `LifeEtape` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0764` | `LifeFunding` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Financement des projets fils par le budget de vie, cycle par cycle. |
| `PF-J1A-0765` | `LifeFundingRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0766` | `LifeGoal` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0767` | `LifeHealthInfo` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0768` | `LifeLine` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0769` | `LifeNature` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0770` | `LifeNatureRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0771` | `LifeOverrunDecision` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/life-project-cockpit.ts` | — | Décision du projet de vie sur un dépassement demandé par l'un de ses projets. |
| `PF-J1A-0772` | `LifeParcours` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0773` | `LifePatrimoine` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0774` | `LifeProjectRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0775` | `LifeProjects` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0776` | `LifeResults` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0777` | `LifeSummary` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0778` | `LigneImportBancaire` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — | — |
| `PF-J1A-0779` | `LineDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0780` | `LinePeriod` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0781` | `MeteoProject` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0782` | `MeteoSection` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0783` | `MeteoSignal` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0784` | `MpvEcranSecondaire` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Un écran secondaire, ouvert depuis une page du menu : il en suit les onglets. |
| `PF-J1A-0785` | `MpvEtape` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | — |
| `PF-J1A-0786` | `MpvOnglet` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — | — |
| `PF-J1A-0787` | `MpvPage` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Une page du menu. |
| `PF-J1A-0788` | `MpvPont` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/cadre/mpv-ponts.ts` | — | Un pont mène d'une étape à une autre avec le chiffre qui les relie. |
| `PF-J1A-0789` | `MpvToast` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | — |
| `PF-J1A-0790` | `ObjectifDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | — |
| `PF-J1A-0791` | `OperationEditorError` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | — |
| `PF-J1A-0792` | `OutlookCycle` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0793` | `OverCap` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/caps.ts` | — | Plafond dépassé, prêt à afficher (bandeaux du tableau de bord et des dépenses). |
| `PF-J1A-0794` | `OverrunFlow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | — |
| `PF-J1A-0795` | `OverrunReason` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — | — |
| `PF-J1A-0796` | `OverrunRefusal` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Détails d'un refus « autorisation de dépassement requise » (API). |
| `PF-J1A-0797` | `PathInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — | ---------- 1. à valider ---------- |
| `PF-J1A-0798` | `PendingOverrun` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | — |
| `PF-J1A-0799` | `ProjectAbandonPreview` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Ce qu'abandonner un projet changerait (aperçu avant confirmation), ou ce qu'il a changé. |
| `PF-J1A-0800` | `ProjectBudget` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0801` | `ProjectChargeLine` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0802` | `ProjectEditorBudgetRef` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | — |
| `PF-J1A-0803` | `ProjectEditorForm` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | — |
| `PF-J1A-0804` | `ProjectEnvelopeHost` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | — |
| `PF-J1A-0805` | `ProjectFlowTotals` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0806` | `ProjectFocusInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | — | — |
| `PF-J1A-0807` | `ProjectionHypotheses` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0808` | `ProjectionRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0809` | `ProjectOverrun` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0810` | `ProjectsContext` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0811` | `ProjectTaskCommandsHost` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | — |
| `PF-J1A-0812` | `ProjectTaskFundingHost` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — | — |
| `PF-J1A-0813` | `ProjectWriteHost` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | — |
| `PF-J1A-0814` | `Recurrence` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0815` | `RegisterCaps` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | — |
| `PF-J1A-0816` | `RegisterLine` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0817` | `RegisterQuery` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0818` | `ReglementsColonne` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | Une colonne de cycle : réglé validé (cycles lus) ou échéances planifiées (cycle prévu). |
| `PF-J1A-0819` | `ReglementsCycle` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | Règlements par cycle : un cycle lu (clos, à clôturer, en cours) ou le cycle suivant (prévu). |
| `PF-J1A-0820` | `ReglementsProjet` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0821` | `ReglementsTotaux` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-0822` | `ResultatImportBancaire` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — | — |
| `PF-J1A-0823` | `RevalueAssetDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0824` | `SettledInCycle` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0825` | `SetupInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0826` | `SetupProfile` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0827` | `SetupResult` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0828` | `ShareFlow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Règlement refusé faute de part suffisante (projet en mode strict) : la part est accordée avec le règlement. |
| `PF-J1A-0829` | `ShareGap` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | — |
| `PF-J1A-0830` | `SpendingCaps` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | — |
| `PF-J1A-0831` | `SummaryFigure` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-0832` | `SurplusProgress` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0833` | `TaskBudget` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Financement d'une tâche, calculé par le middleware Budget ('taskFunding'). |
| `PF-J1A-0834` | `TaskBudgetRequest` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0835` | `TaskCostSettings` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0836` | `TaskEditorForm` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | — |
| `PF-J1A-0837` | `TaskProjectOption` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | — | — |
| `PF-J1A-0838` | `TaskReturn` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-0839` | `TasksFocusInput` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — | — |
| `PF-J1A-0840` | `TaskWindowSources` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | — |
| `PF-J1A-0841` | `TrendRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0842` | `UpdateAssetDraft` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0843` | `VisibleAssetRow` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0844` | `VisibleAssetsDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — | — |
| `PF-J1A-0845` | `Vision` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — | — |
| `PF-J1A-0846` | `WealthAsset` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0847` | `WealthDetail` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-0848` | `Weather` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0849` | `WeatherCounts` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0850` | `WeatherReading` | Interface / Contrat TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-0851` | `BankImportRelais.analyser` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | (budgetId?: string) |
| `PF-J1A-0852` | `BankImportRelais.basculerLigne` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | (fingerprint: string, checked: boolean) |
| `PF-J1A-0853` | `BankImportRelais.changerPoste` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | (fingerprint: string, costCenterRef: string) |
| `PF-J1A-0854` | `BankImportRelais.definirContenu` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | (texte: string) |
| `PF-J1A-0855` | `BankImportRelais.fermer` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | () |
| `PF-J1A-0856` | `BankImportRelais.importer` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | () |
| `PF-J1A-0857` | `BankImportRelais.lireFichier` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | (event: Event) |
| `PF-J1A-0858` | `BankImportRelais.ouvrir` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | () |
| `PF-J1A-0859` | `BpmActBudgetType.addRecurring` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | (direction: Direction) |
| `PF-J1A-0860` | `BpmActBudgetType.keepLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0861` | `BpmActBudgetType.removeLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0862` | `BpmActBudgetType.saveAll` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | () |
| `PF-J1A-0863` | `BpmActBudgetType.saveNewLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | (n: BudgetTypeNewDraft) |
| `PF-J1A-0864` | `BpmActBudgetType.saveRow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0865` | `BpmActBudgetType.startEditing` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | () |
| `PF-J1A-0866` | `BpmActBudgetType.stopEditing` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | — | () |
| `PF-J1A-0867` | `BpmActBudgetTypeRelais.addLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (direction: Direction) |
| `PF-J1A-0868` | `BpmActBudgetTypeRelais.askRemove` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (id: string) |
| `PF-J1A-0869` | `BpmActBudgetTypeRelais.countsInCycle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0870` | `BpmActBudgetTypeRelais.dropNew` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (key: string) |
| `PF-J1A-0871` | `BpmActBudgetTypeRelais.isDirty` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0872` | `BpmActBudgetTypeRelais.isLeaving` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0873` | `BpmActBudgetTypeRelais.keepLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0874` | `BpmActBudgetTypeRelais.patch` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (id: string, p: Partial<BudgetTypeRowDraft>) |
| `PF-J1A-0875` | `BpmActBudgetTypeRelais.patchNew` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (key: string, p: Partial<BudgetTypeNewDraft>) |
| `PF-J1A-0876` | `BpmActBudgetTypeRelais.removalNotice` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0877` | `BpmActBudgetTypeRelais.removeLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0878` | `BpmActBudgetTypeRelais.resetRow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (id: string) |
| `PF-J1A-0879` | `BpmActBudgetTypeRelais.saveAll` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | () |
| `PF-J1A-0880` | `BpmActBudgetTypeRelais.saveNewLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (n: BudgetTypeNewDraft) |
| `PF-J1A-0881` | `BpmActBudgetTypeRelais.saveRow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0882` | `BpmActBudgetTypeRelais.settledNotice` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0883` | `BpmActBudgetTypeRelais.settledToFix` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | (r: BudgetTypeRowDraft) |
| `PF-J1A-0884` | `BpmActBudgetTypeRelais.startEditing` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | () |
| `PF-J1A-0885` | `BpmActBudgetTypeRelais.stopEditing` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | () |
| `PF-J1A-0886` | `BpmBankImportDialog.open` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.ts` | — | () |
| `PF-J1A-0887` | `BpmBilansController.formatAnnouncementTrace` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | — | (t: { label: string; plannedDate?: string ¦ null; accountingDate?: string ¦ null }) |
| `PF-J1A-0888` | `BpmBilansController.formatPaymentTrace` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | — | (t: { label: string; realizedDate?: string ¦ null; accountingDate?: string ¦ null }) |
| `PF-J1A-0889` | `BpmCapDialogRelais.effacerErreur` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/cap-dialog.relais.ts` | — | Nouvelle saisie : le refus précédent ne la concerne plus. |
| `PF-J1A-0890` | `BpmCapsController.fill` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (c: CenterCapRow) |
| `PF-J1A-0891` | `BpmCapsController.open` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (ref: string) |
| `PF-J1A-0892` | `BpmCapsController.openChooser` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | () |
| `PF-J1A-0893` | `BpmCapsController.overFocusDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (list: string) |
| `PF-J1A-0894` | `BpmCapsController.saved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (message: string) |
| `PF-J1A-0895` | `BpmCapsController.spendText` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (c: CenterCapRow) |
| `PF-J1A-0896` | `BpmCapsController.stateText` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (c: CenterCapRow) |
| `PF-J1A-0897` | `BpmCapsController.uncappedFocusDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (count: number) |
| `PF-J1A-0898` | `BpmCapsController.usedText` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | (c: CenterCapRow) |
| `PF-J1A-0899` | `BpmCenterController.closeDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | () |
| `PF-J1A-0900` | `BpmCenterController.closeEditor` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | () |
| `PF-J1A-0901` | `BpmCenterController.lineQuery` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | (l: RegisterLine) |
| `PF-J1A-0902` | `BpmCenterController.onCapSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | (text: string) |
| `PF-J1A-0903` | `BpmCenterController.onSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | (msg: string) |
| `PF-J1A-0904` | `BpmCenterController.openCreate` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | () |
| `PF-J1A-0905` | `BpmCenterController.openEdit` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | (l: RegisterLine) |
| `PF-J1A-0906` | `BpmCenterController.reviewNext` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | () |
| `PF-J1A-0907` | `BpmClosingController.afficherTout` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (group: ClosingGroup) |
| `PF-J1A-0908` | `BpmClosingController.capSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (text: string) |
| `PF-J1A-0909` | `BpmClosingController.closeLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | () |
| `PF-J1A-0910` | `BpmClosingController.decided` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (text: string) |
| `PF-J1A-0911` | `BpmClosingController.defer` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint, toPeriodKey: string ¦ null) |
| `PF-J1A-0912` | `BpmClosingController.deferNotice` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (label: string, periodLabel: string, targetLabel: string ¦ null) |
| `PF-J1A-0913` | `BpmClosingController.editLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (line: RegisterLine) |
| `PF-J1A-0914` | `BpmClosingController.finalize` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | () |
| `PF-J1A-0915` | `BpmClosingController.finalizeNotice` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (periodLabel: string, result: number, nextLabel: string, deferredCount: number) |
| `PF-J1A-0916` | `BpmClosingController.fix` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0917` | `BpmClosingController.fixable` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0918` | `BpmClosingController.fixCheck` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (f: ClosingFix) |
| `PF-J1A-0919` | `BpmClosingController.foldAll` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (value: boolean) |
| `PF-J1A-0920` | `BpmClosingController.goTo` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (id: string) |
| `PF-J1A-0921` | `BpmClosingController.isFresh` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0922` | `BpmClosingController.natureSummary` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (natures: Bilan['natures']) |
| `PF-J1A-0923` | `BpmClosingController.openLine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (id: string ¦ null) |
| `PF-J1A-0924` | `BpmClosingController.ouvertsAffiches` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (group: ClosingGroup) |
| `PF-J1A-0925` | `BpmClosingController.pending` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | ---------- points ---------- |
| `PF-J1A-0926` | `BpmClosingController.runningFocusTitle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (periodLabel: string, openCount: number) |
| `PF-J1A-0927` | `BpmClosingController.runPrimary` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | () |
| `PF-J1A-0928` | `BpmClosingController.saved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (text: string) |
| `PF-J1A-0929` | `BpmClosingController.settle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0930` | `BpmClosingController.targetsOf` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0931` | `BpmClosingController.timeOf` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0932` | `BpmClosingController.toggle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (key: SectionKey) |
| `PF-J1A-0933` | `BpmClosingController.whereTo` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | (p: ClosingPoint) |
| `PF-J1A-0934` | `BpmEntryFlowRelais.close` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/entry-flow.relais.ts` | — | (clearOnClose: string[]) |
| `PF-J1A-0935` | `BpmEnvelopeDialogRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | — | (b: ProjectBudget, total: number ¦ null, source: FundingSource) |
| `PF-J1A-0936` | `BpmExpensesController.capSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (message: string) |
| `PF-J1A-0937` | `BpmExpensesController.clearAll` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0938` | `BpmExpensesController.clearOne` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (key: string) |
| `PF-J1A-0939` | `BpmExpensesController.clearRefine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0940` | `BpmExpensesController.closeDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0941` | `BpmExpensesController.closeEditor` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0942` | `BpmExpensesController.expandAllGroups` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (open: boolean) |
| `PF-J1A-0943` | `BpmExpensesController.focusLineDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (line: RegisterLine) |
| `PF-J1A-0944` | `BpmExpensesController.groupCap` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | Plafond d'un poste quand le registre lit une période du budget de vie, regroupé par poste. |
| `PF-J1A-0945` | `BpmExpensesController.isNoneGroup` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (key: string) |
| `PF-J1A-0946` | `BpmExpensesController.lineQuery` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (l: RegisterLine) |
| `PF-J1A-0947` | `BpmExpensesController.onSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (msg: string) |
| `PF-J1A-0948` | `BpmExpensesController.onSearch` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (value: string) |
| `PF-J1A-0949` | `BpmExpensesController.openCap` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (event: Event, ref: string) |
| `PF-J1A-0950` | `BpmExpensesController.openCreate` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0951` | `BpmExpensesController.openEdit` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (l: RegisterLine) |
| `PF-J1A-0952` | `BpmExpensesController.openNetCents` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | Reste à régler net (à recevoir − à payer) : la ligne du bas du cadre « Solde des flux réglés ». |
| `PF-J1A-0953` | `BpmExpensesController.reviewNext` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | () |
| `PF-J1A-0954` | `BpmExpensesController.rowStatus` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | État source de la ligne : réglée = « recorded », ouverte = « pending », sinon non réalisée. |
| `PF-J1A-0955` | `BpmExpensesController.setBudget` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (v: string) |
| `PF-J1A-0956` | `BpmExpensesController.setDateBasis` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (value: string) |
| `PF-J1A-0957` | `BpmExpensesController.setDirection` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | ---------- filtres ---------- |
| `PF-J1A-0958` | `BpmExpensesController.setGroup` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (g: string) |
| `PF-J1A-0959` | `BpmExpensesController.setGroupExpanded` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (key: string, open: boolean) |
| `PF-J1A-0960` | `BpmExpensesController.setNature` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | Une nature ne classe que des charges : la choisir ramène le sens sur « Charges ». |
| `PF-J1A-0961` | `BpmExpensesController.setWindow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | (k: 'from' ¦ 'to', v: string) |
| `PF-J1A-0962` | `BpmExpensesController.showDate` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | Lecture libre centrée sur la date prévue de la ligne demandée (sans changer le cycle). |
| `PF-J1A-0963` | `BpmFormDraft.clear` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | — | () |
| `PF-J1A-0964` | `BpmFormDraft.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | — | () |
| `PF-J1A-0965` | `BpmGoalEditor.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | — | () |
| `PF-J1A-0966` | `BpmGoalEditorRelais.clearDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | () |
| `PF-J1A-0967` | `BpmGoalEditorRelais.err` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | (field: string) |
| `PF-J1A-0968` | `BpmGoalEditorRelais.init` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | (g: LifeGoal ¦ null) |
| `PF-J1A-0969` | `BpmGoalEditorRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | (g: LifeGoal ¦ null) |
| `PF-J1A-0970` | `BpmLineDetail.approvePendingAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (po: PendingOverrun) |
| `PF-J1A-0971` | `BpmLineDetail.authorizeAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | () |
| `PF-J1A-0972` | `BpmLineDetail.cancel` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail) |
| `PF-J1A-0973` | `BpmLineDetail.cancelEntry` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail) |
| `PF-J1A-0974` | `BpmLineDetail.deleteDefinition` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail) |
| `PF-J1A-0975` | `BpmLineDetail.grantShareAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (gap: ShareGap) |
| `PF-J1A-0976` | `BpmLineDetail.restoreOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) |
| `PF-J1A-0977` | `BpmLineDetail.settle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail, fund?: { notice: string }) |
| `PF-J1A-0978` | `BpmLineDetail.skipOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | — | (v: LineDetail) |
| `PF-J1A-0979` | `BpmLineDetailRelais.approvePendingAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (po: PendingOverrun) |
| `PF-J1A-0980` | `BpmLineDetailRelais.authorizeAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | () |
| `PF-J1A-0981` | `BpmLineDetailRelais.cancel` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail) |
| `PF-J1A-0982` | `BpmLineDetailRelais.cancelEntry` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail) |
| `PF-J1A-0983` | `BpmLineDetailRelais.deleteDefinition` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail) |
| `PF-J1A-0984` | `BpmLineDetailRelais.grantShareAndSettle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (_gap: ShareGap) |
| `PF-J1A-0985` | `BpmLineDetailRelais.restoreOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) |
| `PF-J1A-0986` | `BpmLineDetailRelais.settle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail, fund?: { notice: string }) |
| `PF-J1A-0987` | `BpmLineDetailRelais.settleWarnings` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail) |
| `PF-J1A-0988` | `BpmLineDetailRelais.skipOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | (v: LineDetail) |
| `PF-J1A-0989` | `BpmObjectifRelais.createGoal` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | () |
| `PF-J1A-0990` | `BpmObjectifRelais.pickYear` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | (value: string) |
| `PF-J1A-0991` | `BpmObjectifRelais.reset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | () |
| `PF-J1A-0992` | `BpmObjectifRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | () |
| `PF-J1A-0993` | `BpmObjectifRelais.set` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | (field: keyof ObjectifDraft, value: string) |
| `PF-J1A-0994` | `BpmOperationEditor.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.ts` | — | (fund = false) |
| `PF-J1A-0995` | `BpmOperationEditorRelais.clearDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | () |
| `PF-J1A-0996` | `BpmOperationEditorRelais.fieldErr` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | (name: string) |
| `PF-J1A-0997` | `BpmOperationEditorRelais.init` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | () |
| `PF-J1A-0998` | `BpmOperationEditorRelais.keepPlanned` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | Refus d'autorisation écarté : la dépense reste prévue. |
| `PF-J1A-0999` | `BpmOperationEditorRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | (fund = false) |
| `PF-J1A-1000` | `BpmOperationEditorRelais.selectBudget` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | (id: string) |
| `PF-J1A-1001` | `BpmOperationEditorRelais.setDirection` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | (d: Direction) |
| `PF-J1A-1002` | `BpmOperationEditorRelais.setRealized` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | (value: boolean) |
| `PF-J1A-1003` | `BpmOperationEditorRelais.toggleCadence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | () |
| `PF-J1A-1004` | `BpmPatrimoineOverviewRelais.createAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | — | (draft: CreateAssetDraft) |
| `PF-J1A-1005` | `BpmPatrimoineOverviewRelais.disposeAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | — | (draft: DisposeAssetDraft) |
| `PF-J1A-1006` | `BpmPatrimoineOverviewRelais.revalueAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | — | (draft: RevalueAssetDraft) |
| `PF-J1A-1007` | `BpmPatrimoineOverviewRelais.updateAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | — | (draft: UpdateAssetDraft) |
| `PF-J1A-1008` | `BpmProfilePickerRelais.openProfile` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/profile-picker.relais.ts` | — | () |
| `PF-J1A-1009` | `BpmProjectController.abandonProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1010` | `BpmProjectController.addExpense` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (taskId: string ¦ null) |
| `PF-J1A-1011` | `BpmProjectController.attach` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (taskId: string) |
| `PF-J1A-1012` | `BpmProjectController.bill` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (budgetId?: string) |
| `PF-J1A-1013` | `BpmProjectController.cadenceLabel` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (c: ReturnCadence) |
| `PF-J1A-1014` | `BpmProjectController.closeCharge` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1015` | `BpmProjectController.decide` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (o: ProjectOverrun, decision: 'approve' ¦ 'refuse') |
| `PF-J1A-1016` | `BpmProjectController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1017` | `BpmProjectController.onSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (message: string) |
| `PF-J1A-1018` | `BpmProjectController.projectSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1019` | `BpmProjectController.projectsBasePath` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1020` | `BpmProjectController.projectScopeText` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (title: string, visibleCount: number, totalCount: number) |
| `PF-J1A-1021` | `BpmProjectController.resumeProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1022` | `BpmProjectController.runNextAction` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | () |
| `PF-J1A-1023` | `BpmProjectController.shareSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (message: string) |
| `PF-J1A-1024` | `BpmProjectController.showTask` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | Ouvre la fenêtre de la tâche, au besoin sur sa part (demande) ou ses dépenses. |
| `PF-J1A-1025` | `BpmProjectController.statusLabel` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (s: TaskStatus) |
| `PF-J1A-1026` | `BpmProjectController.taskSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (text: string) |
| `PF-J1A-1027` | `BpmProjectController.timeWidth` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-1028` | `BpmProjectEditorRelais.clearDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | () |
| `PF-J1A-1029` | `BpmProjectEditorRelais.connectDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | (target: object, p: CoreProject ¦ null) |
| `PF-J1A-1030` | `BpmProjectFlowsRelais.ouvrirEdition` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/project-flows.relais.ts` | — | (coreProjectId: string, line: RegisterLine) |
| `PF-J1A-1031` | `BpmProjectsController.adopt` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | () |
| `PF-J1A-1032` | `BpmProjectsController.bill` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | () |
| `PF-J1A-1033` | `BpmProjectsController.decide` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (o: ProjectOverrun, decision: 'approve' ¦ 'refuse') |
| `PF-J1A-1034` | `BpmProjectsController.envelopeSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (message: string) |
| `PF-J1A-1035` | `BpmProjectsController.init` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | () |
| `PF-J1A-1036` | `BpmProjectsController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | () |
| `PF-J1A-1037` | `BpmProjectsController.openTask` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (projectId = '') |
| `PF-J1A-1038` | `BpmProjectsController.pendingRequestsTitle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (count: number) |
| `PF-J1A-1039` | `BpmProjectsController.progressLabel` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (p: BpmProjectCard) |
| `PF-J1A-1040` | `BpmProjectsController.progressTitle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (p: BpmProjectCard) |
| `PF-J1A-1041` | `BpmProjectsController.projectSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (project: { projectId: string; title: string }) |
| `PF-J1A-1042` | `BpmProjectsController.reviewStep` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (p: BpmProjectCard) |
| `PF-J1A-1043` | `BpmProjectsController.scopeText` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (visibleCount: number, totalCount: number) |
| `PF-J1A-1044` | `BpmProjectsController.summaryTitle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (visibleCount: number, fundedCount: number) |
| `PF-J1A-1045` | `BpmProjectsController.taskSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (message: string) |
| `PF-J1A-1046` | `BpmProjectsController.unfundedTitle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | (count: number) |
| `PF-J1A-1047` | `BpmQuickSettleRelais.settle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | — | (line: SettleableLine) |
| `PF-J1A-1048` | `BpmReglementsRelais.choisir` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | — | (valeur: string) |
| `PF-J1A-1049` | `BpmTaskEditorRelais.clearDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | () |
| `PF-J1A-1050` | `BpmTaskEditorRelais.connectDraft` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | (target: object, task: BpmTaskCard ¦ null, defaultProjectId: string) |
| `PF-J1A-1051` | `BpmTaskEditorRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | (form: TaskEditorForm, task: BpmTaskCard ¦ null, defaultProjectId: string) |
| `PF-J1A-1052` | `BpmTasksController.cancelDrag` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | () |
| `PF-J1A-1053` | `BpmTasksController.capture` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (input: HTMLInputElement) |
| `PF-J1A-1054` | `BpmTasksController.changeStatus` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | Commande du noyau 'changeTaskStatus', avec la version lue ; l'état du projet et les effets BPM sont annoncés. |
| `PF-J1A-1055` | `BpmTasksController.createdInProjectNotice` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (title: string, projectTitle: string ¦ null) |
| `PF-J1A-1056` | `BpmTasksController.destinations` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | Projets proposés pour une tâche : les projets de la vie, et son projet actuel s'il est la racine du budget de vie. |
| `PF-J1A-1057` | `BpmTasksController.dropped` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (e: CdkDragDrop<TaskStatus, TaskStatus, BpmTaskCard>) |
| `PF-J1A-1058` | `BpmTasksController.init` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | () |
| `PF-J1A-1059` | `BpmTasksController.isAttachable` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-1060` | `BpmTasksController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | () |
| `PF-J1A-1061` | `BpmTasksController.move` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | Rattachement (ou détachement) par les commandes du noyau ; une tâche porteuse de données budgétaires est retenue. |
| `PF-J1A-1062` | `BpmTasksController.openEditor` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (task: BpmTaskCard ¦ null = null) |
| `PF-J1A-1063` | `BpmTasksController.started` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | () |
| `PF-J1A-1064` | `BpmTasksController.statusSavedMessage` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (r: TaskMutationResult) |
| `PF-J1A-1065` | `BpmTasksController.taskSaved` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | (message: string) |
| `PF-J1A-1066` | `BpmTaskShareDialogRelais.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | — | (b: ProjectBudget, t: BpmTaskCard, value: number ¦ null ¦ 'invalid', overrun: number) |
| `PF-J1A-1067` | `MpvAcces.abandonProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, body: { expectedRevision: number; reason?: string }) |
| `PF-J1A-1068` | `MpvAcces.addCostCenter` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: { requestKey: string; label: string; direction: 'income' ¦ 'charge' }) |
| `PF-J1A-1069` | `MpvAcces.adoptProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Budgéter un projet du noyau : il devient un projet standard du budget de vie. |
| `PF-J1A-1070` | `MpvAcces.asset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string) |
| `PF-J1A-1071` | `MpvAcces.assets` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1072` | `MpvAcces.bilan` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (periodKey: string) |
| `PF-J1A-1073` | `MpvAcces.bilans` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Bilans des cycles : historique, du plus récent au plus ancien, et coût des projets par cycle. |
| `PF-J1A-1074` | `MpvAcces.billOverruns` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Fin de cycle : facture au budget de vie les dépassements autorisés dont la date est atteinte (U3 : idempotent via CHUB). |
| `PF-J1A-1075` | `MpvAcces.budgetType` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1076` | `MpvAcces.cancelOperation` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Annule une saisie ponctuelle (doublon, erreur) : elle sort des sommes, refusé dans une période close. |
| `PF-J1A-1077` | `MpvAcces.cancelRealization` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, expectedRevision: number) |
| `PF-J1A-1078` | `MpvAcces.cancelRecurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Supprime une définition saisie par erreur, tant qu'aucune échéance n'est réglée. |
| `PF-J1A-1079` | `MpvAcces.center` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (ref: string, period?: string) |
| `PF-J1A-1080` | `MpvAcces.centers` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (q: { period?: string; direction?: 'charge' ¦ 'income'; all?: boolean } = {}) |
| `PF-J1A-1081` | `MpvAcces.closingBrief` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Résumé de clôture pour le cadre des pages : mode clôture et états des points. |
| `PF-J1A-1082` | `MpvAcces.closingDecision` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Décision de clôture (report d'une échéance), une fois le cycle terminé (U3 : porte expectedRevision). |
| `PF-J1A-1083` | `MpvAcces.closingJourney` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Parcours de clôture : phase, points à suivre (ouverts, clos), complétude, aperçu, impacts, verrou. |
| `PF-J1A-1084` | `MpvAcces.closures` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1085` | `MpvAcces.configureCycle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: { anchorDay: number ¦ null; startDate?: string ¦ null; frequency?: string; expectedRevision: number }) |
| `PF-J1A-1086` | `MpvAcces.costCenters` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1087` | `MpvAcces.createAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: Record<string, unknown>) |
| `PF-J1A-1088` | `MpvAcces.createEntry` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Éditeur partagé : ponctuelle → opération ; cadence → définition récurrente. |
| `PF-J1A-1089` | `MpvAcces.createGoal` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: { requestKey: string; label: string; type: string; date: string; targetToday: number }) |
| `PF-J1A-1090` | `MpvAcces.createProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (input: BpmProjectInput) |
| `PF-J1A-1091` | `MpvAcces.createTask` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (input: BpmTaskInput) |
| `PF-J1A-1092` | `MpvAcces.dashboard` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | ---------- tableau de bord, chiffres, cycle et clôtures ---------- |
| `PF-J1A-1093` | `MpvAcces.decideOverrun` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, decision: 'approve' ¦ 'refuse', expectedRevision: number) |
| `PF-J1A-1094` | `MpvAcces.decideTaskBudget` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, decision: 'approve' ¦ 'refuse' ¦ 'cancel', expectedRevision: number, expectedBudgetRevision?: number) |
| `PF-J1A-1095` | `MpvAcces.directives` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (period?: string) |
| `PF-J1A-1096` | `MpvAcces.disposeAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1097` | `MpvAcces.due` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1098` | `MpvAcces.figure` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Chiffre et explication de son calcul (formule, révision, valeurs, objets sources). |
| `PF-J1A-1099` | `MpvAcces.finalizeClosing` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Clôture à 100 % : bilan figé, résultat capitalisé, reports inscrits, cycle suivant lancé. |
| `PF-J1A-1100` | `MpvAcces.financialOutlook` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (horizon = 3) |
| `PF-J1A-1101` | `MpvAcces.goals` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1102` | `MpvAcces.history` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (q: { before?: number ¦ null; limit?: number; future?: number } = {}) |
| `PF-J1A-1103` | `MpvAcces.impact` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (period?: string) |
| `PF-J1A-1104` | `MpvAcces.lifeManagement` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Gestion du projet de vie : cycle, charges par nature, projets financés, résultats des cycles, patrimoine. |
| `PF-J1A-1105` | `MpvAcces.line` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, period?: string) |
| `PF-J1A-1106` | `MpvAcces.meteo` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Météo : l'état des deux sections, les prévisions et les tendances des cycles. |
| `PF-J1A-1107` | `MpvAcces.openCycles` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Ouverture des cycles que le temps a ouverts : chacun reçoit son ID_CYCLE (CL_cycles). Sans effet si tout est enregistré. |
| `PF-J1A-1108` | `MpvAcces.previewCaps` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | ---------- aperçu (aucune mutation) ---------- |
| `PF-J1A-1109` | `MpvAcces.previewEntry` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (input: Partial<EntryInput>) |
| `PF-J1A-1110` | `MpvAcces.projectDetail` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (coreProjectId: string) |
| `PF-J1A-1111` | `MpvAcces.projectFlows` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (q: { source: 'cycle' ¦ 'patrimoine' ¦ 'all'; period?: string; projectId?: string }) |
| `PF-J1A-1112` | `MpvAcces.projection` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Projection ou simulation (paramètres facultatifs : aucune écriture). |
| `PF-J1A-1113` | `MpvAcces.projectsOverview` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | ---------- projets de la vie (projets et tâches du noyau, budgets portés par le middleware Budget) ---------- |
| `PF-J1A-1114` | `MpvAcces.realizeOperation` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | 'fund' : la part et le dépassement nécessaires au règlement sont accordés dans la même écriture. |
| `PF-J1A-1115` | `MpvAcces.register` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (q: RegisterQuery = {}) |
| `PF-J1A-1116` | `MpvAcces.reglementsParCycle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Règlements des projets de la vie sur les derniers cycles, séparés budget du cycle / patrimoine. |
| `PF-J1A-1117` | `MpvAcces.releaseTaskShare` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, taskId: string, expectedRevision: number) |
| `PF-J1A-1118` | `MpvAcces.removeGoal` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, expectedRevision: number) |
| `PF-J1A-1119` | `MpvAcces.requestOverrun` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, body: { requestKey: string; taskId?: string ¦ null; reason: 'ventilation' ¦ 'reglement'; amount: number; note?: string; … |
| `PF-J1A-1120` | `MpvAcces.requestTaskBudget` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, taskId: string, input: { requestKey: string; amount: number; note?: string }) |
| `PF-J1A-1121` | `MpvAcces.restoreOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Rétablit une échéance écartée : elle redevient attendue (U4 : transmet operationId si fourni). |
| `PF-J1A-1122` | `MpvAcces.resumeProject` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, expectedRevision: number) |
| `PF-J1A-1123` | `MpvAcces.revalueAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1124` | `MpvAcces.setCaps` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Plafonds des centres (euros) ; 'merge' ne change que les centres fournis (null retire le plafond). |
| `PF-J1A-1125` | `MpvAcces.setTaskCost` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, body: { expectedRevision: number; mode?: 'time-left' ¦ 'time-spent'; hourlyRate?: number ¦ null; essential?: boolean }) |
| `PF-J1A-1126` | `MpvAcces.setTaskReturn` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, taskId: string, body: { label?: string; amount: number ¦ null; cadence?: ReturnCadence; expectedRevision: number }) |
| `PF-J1A-1127` | `MpvAcces.setTaskShare` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (budgetId: string, taskId: string, amount: number ¦ null, expectedRevision: number, opts: { authorizeOverrun?: boolean; note?: string } = {… |
| `PF-J1A-1128` | `MpvAcces.settleOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (recurrenceId: string, body: { requestKey: string; occurrenceDate: string; realizedAmount?: number; realizedDate?: string; accountingDate?:… |
| `PF-J1A-1129` | `MpvAcces.setup` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (input: SetupInput) |
| `PF-J1A-1130` | `MpvAcces.setupProfile` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1131` | `MpvAcces.skipOccurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | Écarte une échéance qui n'aura pas lieu : elle sort des sommes, la définition continue. |
| `PF-J1A-1132` | `MpvAcces.spendingCaps` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | ---------- plafonds de dépenses : un par poste (jamais bloquants) ---------- |
| `PF-J1A-1133` | `MpvAcces.summary` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | ---------- lectures ---------- |
| `PF-J1A-1134` | `MpvAcces.tasksOverview` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | () |
| `PF-J1A-1135` | `MpvAcces.updateAsset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1136` | `MpvAcces.updateGoal` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: { expectedRevision: number; label?: string; type?: string; date?: string; targetToday?: number }) |
| `PF-J1A-1137` | `MpvAcces.updateOperation` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1138` | `MpvAcces.updatePatrimoine` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: { expectedRevision: number; openingStock?: number ¦ null; openingDate?: string ¦ null; objective?: number ¦ null }) |
| `PF-J1A-1139` | `MpvAcces.updateRecurrence` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (id: string, body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1140` | `MpvAcces.updateVision` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | (body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1141` | `MpvActions.close` | Méthode publique TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | () |
| `PF-J1A-1142` | `MpvActions.create` | Méthode publique TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | (kind: MpvCreation, opts: { projectId?: string } = {}) |
| `PF-J1A-1143` | `MpvActions.notify` | Méthode publique TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | (toast: MpvToast) |
| `PF-J1A-1144` | `MpvBudgetController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.controller.ts` | — | () |
| `PF-J1A-1145` | `MpvCycleReglagesController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | — | () |
| `PF-J1A-1146` | `MpvCycleReglagesController.reloadCycle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | — | () |
| `PF-J1A-1147` | `MpvCycleReglagesController.saveCycle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | — | () |
| `PF-J1A-1148` | `MpvImportAcces.apercevoir` | Méthode publique TS | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — | (entree: { contenu: string; format?: 'auto' ¦ 'csv' ¦ 'ofx'; budgetId?: string }) |
| `PF-J1A-1149` | `MpvPostesController.addCenter` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | — | () |
| `PF-J1A-1150` | `MpvPostesController.load` | Méthode publique TS | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | — | () |
| `PF-J1A-1151` | `ProjectEnvelope.applyCheck` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | Exécute le geste proposé par un contrôle : l'enveloppe ramenée à ce qui a servi (règle et refus côté API). |
| `PF-J1A-1152` | `ProjectEnvelope.edit` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | () |
| `PF-J1A-1153` | `ProjectEnvelope.refresh` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | Relecture de la fiche : le montant suit la base tant qu'aucune saisie n'est ouverte. |
| `PF-J1A-1154` | `ProjectEnvelope.reset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | Autre projet affiché : la saisie en cours est abandonnée. |
| `PF-J1A-1155` | `ProjectEnvelope.save` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | (budgetId: string, revision: number) |
| `PF-J1A-1156` | `ProjectEnvelope.setMode` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — | (mode: 'total' ¦ 'add') |
| `PF-J1A-1157` | `ProjectFunding.decide` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — | Décision du projet de vie ; le message rendu explique si une demande liée revient au projet. |
| `PF-J1A-1158` | `ProjectFunding.releaseShare` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — | Tâche terminée : la part non consommée revient à l'enveloppe (le middleware la calcule et la vérifie). |
| `PF-J1A-1159` | `ProjectFunding.request` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — | Demande seulement : la décision reste à prendre côté projet de vie. |
| `PF-J1A-1160` | `ProjectReveal.control` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | — | Contrôle à compléter : au centre de l'écran, avec le focus. |
| `PF-J1A-1161` | `ProjectReveal.section` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | — | Section ou volet : déplié et placé en haut. |
| `PF-J1A-1162` | `ProjectSelection.isLate` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-1163` | `ProjectSelection.reset` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | — | () |
| `PF-J1A-1164` | `ProjectSelection.sync` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | — | () |
| `PF-J1A-1165` | `ProjectTaskCommands.attach` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | (t: BpmTaskCard ¦ undefined) |
| `PF-J1A-1166` | `ProjectTaskCommands.cancelDrag` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | () |
| `PF-J1A-1167` | `ProjectTaskCommands.changeStatus` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | (t: BpmTaskCard, status: TaskStatus, select?: HTMLSelectElement) |
| `PF-J1A-1168` | `ProjectTaskCommands.detach` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-1169` | `ProjectTaskCommands.dragEnded` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | () |
| `PF-J1A-1170` | `ProjectTaskCommands.dragStarted` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | () |
| `PF-J1A-1171` | `ProjectTaskCommands.dropped` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | (e: CdkDragDrop<TaskStatus, TaskStatus, BpmTaskCard>) |
| `PF-J1A-1172` | `ProjectTaskCommands.settle` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — | (c: ProjectChargeLine, f: HTMLFormControlsCollection, draft?: BpmFormDraft) |
| `PF-J1A-1173` | `ProjectTaskFunding.releaseShare` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — | Tâche terminée : la part non consommée revient à l'enveloppe (part ramenée au réglé, par le middleware). |
| `PF-J1A-1174` | `ProjectTaskFunding.removeReturn` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — | (budgetId: string, t: BpmTaskCard, revision: number) |
| `PF-J1A-1175` | `ProjectTaskWindow.charges` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | (id: string) |
| `PF-J1A-1176` | `ProjectTaskWindow.close` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | () |
| `PF-J1A-1177` | `ProjectTaskWindow.history` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | (id: string) |
| `PF-J1A-1178` | `ProjectTaskWindow.open` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | Ouvre la fenêtre de 't', au besoin sur le formulaire de sa demande de part. |
| `PF-J1A-1179` | `ProjectTaskWindow.overruns` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | (id: string) |
| `PF-J1A-1180` | `ProjectTaskWindow.sync` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — | Relit l'adresse après un changement de route (autre projet, arrière, avant). |
| `PF-J1A-1181` | `ProjectWindows.closeExpense` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | Refermer la saisie rend la fenêtre de la tâche telle qu'elle était : son contexte de saisie quitte l'adresse. |
| `PF-J1A-1182` | `ProjectWindows.createTask` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | () |
| `PF-J1A-1183` | `ProjectWindows.editCharge` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | (line: RegisterLine) |
| `PF-J1A-1184` | `ProjectWindows.editTask` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | (t: BpmTaskCard) |
| `PF-J1A-1185` | `ProjectWindows.openCharge` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | (c: ProjectChargeLine) |
| `PF-J1A-1186` | `ProjectWindows.openExpense` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | (taskId: string, direction: 'charge' ¦ 'income') |
| `PF-J1A-1187` | `ProjectWindows.sync` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | — | Relit l'adresse après un changement de route (autre projet, arrière, avant). |
| `PF-J1A-1188` | `ProjectWriteFlow.authorizeFlow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Geste nominal : vous pilotez aussi le projet de vie, l'écriture refusée est rejouée avec son dépassement autorisé. |
| `PF-J1A-1189` | `ProjectWriteFlow.decideFlow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Décision du budget de vie sur la demande ouverte par une écriture refusée ; autoriser rejoue l'écriture. |
| `PF-J1A-1190` | `ProjectWriteFlow.grantShareFlow` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Rejoue l'écriture refusée en la finançant : la part (et son dépassement éventuel) est accordée dans la même écriture. |
| `PF-J1A-1191` | `ProjectWriteFlow.requestAuthorization` | Méthode publique TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Variante : déposer la demande sans décider ; elle attend dans les décisions du projet de vie. |
| `PF-J1A-1192` | `Settlement.effacerErreur` | Méthode publique TS | `web/src/app/mon-projet-de-vie/ui/settlement.ts` | — | () |
| `PF-J1A-1193` | `export*:./modeles/bilans.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/bilans.models |
| `PF-J1A-1194` | `export*:./modeles/caps.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/caps.models |
| `PF-J1A-1195` | `export*:./modeles/closing.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/closing.models |
| `PF-J1A-1196` | `export*:./modeles/flow.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/flow.models |
| `PF-J1A-1197` | `export*:./modeles/life.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/life.models |
| `PF-J1A-1198` | `export*:./modeles/meteo.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/meteo.models |
| `PF-J1A-1199` | `export*:./modeles/models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/models |
| `PF-J1A-1200` | `export*:./modeles/projects.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/projects.models |
| `PF-J1A-1201` | `export*:./modeles/vision.models` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./modeles/vision.models |
| `PF-J1A-1202` | `export*:./mpv-acces` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./mpv-acces |
| `PF-J1A-1203` | `export*:./mpv-import-acces` | Ré-export baril TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Ré-export complet de ./mpv-import-acces |
| `PF-J1A-1204` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | — | Depuis ./declaration |
| `PF-J1A-1205` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | — | Depuis ./declaration |
| `PF-J1A-1206` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | — | Depuis ./declaration |
| `PF-J1A-1207` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../ui/bpm-page-path |
| `PF-J1A-1208` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | — | Depuis ./declaration |
| `PF-J1A-1209` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | — | Depuis ./declaration |
| `PF-J1A-1210` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | — | Depuis ./declaration |
| `PF-J1A-1211` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | — | Depuis ./declaration |
| `PF-J1A-1212` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | — | Depuis ./declaration |
| `PF-J1A-1213` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | — | Depuis ./declaration |
| `PF-J1A-1214` | `BPM_CORE_LINKS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ./declaration |
| `PF-J1A-1215` | `BPM_GOAL_CREATOR` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../ui/bpm-page-path |
| `PF-J1A-1216` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | — | Depuis ./declaration |
| `PF-J1A-1217` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | — | Depuis ./declaration |
| `PF-J1A-1218` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../ui/bpm-page-path |
| `PF-J1A-1219` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | — | Depuis ./declaration |
| `PF-J1A-1220` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | — | Depuis ./declaration |
| `PF-J1A-1221` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | — | Depuis ./declaration |
| `PF-J1A-1222` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | — | Depuis ./declaration |
| `PF-J1A-1223` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | — | Depuis ./declaration |
| `PF-J1A-1224` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | — | Depuis ./declaration |
| `PF-J1A-1225` | `BPM_PAGE_PATH` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ./declaration |
| `PF-J1A-1226` | `BPM_SCREEN_ROUTES` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../mpv-ecrans |
| `PF-J1A-1227` | `BPM_SCREEN_SECTIONS` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../mpv-ecrans |
| `PF-J1A-1228` | `BPM_SCREEN_WORKSPACES` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../mpv-ecrans |
| `PF-J1A-1229` | `BpmActBudgetType` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | — | Depuis ../vues/act-budget-type |
| `PF-J1A-1230` | `BpmAmount` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | — | Depuis ../ui/amount |
| `PF-J1A-1231` | `BpmAmount` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../ui/amount |
| `PF-J1A-1232` | `BpmAmount` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/previsions.ts` | — | Depuis ../ui/amount |
| `PF-J1A-1233` | `BpmAmount` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | — | Depuis ../ui/amount |
| `PF-J1A-1234` | `BpmBilansPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | — | Depuis ../vie/bilans.page |
| `PF-J1A-1235` | `BpmCapsPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../vues/caps |
| `PF-J1A-1236` | `BpmCenterPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../vues/center |
| `PF-J1A-1237` | `BpmClosingPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | — | Depuis ../vie/closing.page |
| `PF-J1A-1238` | `BpmExpensesPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../vues/expenses |
| `PF-J1A-1239` | `BpmFigureTrace` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | — | Depuis ../ui/figure-trace |
| `PF-J1A-1240` | `BpmGoalEditor` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1241` | `BpmGoalEditor` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1242` | `BpmHeading` | Ré-export TS | `web/src/app/mon-projet-de-vie/ui/heading.ts` | — | Depuis ../../shared/page-heading.component |
| `PF-J1A-1243` | `BpmModal` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../ui/modal |
| `PF-J1A-1244` | `BpmObjectifPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | — | Depuis ../vues/objectif.page |
| `PF-J1A-1245` | `BpmOperationEditor` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../ui/operation-editor |
| `PF-J1A-1246` | `BpmPageBanner` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | — | Depuis ../ui/page-banner |
| `PF-J1A-1247` | `BpmPageBanner` | Ré-export TS | `web/src/app/mon-projet-de-vie/ui/page-banner.ts` | — | Depuis ../../shared/page-banner.component |
| `PF-J1A-1248` | `BpmPageFrame` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | — | Depuis ../ui/page-frame |
| `PF-J1A-1249` | `BpmPageFrame` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../ui/page-frame |
| `PF-J1A-1250` | `BpmPageFrame` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../ui/page-frame |
| `PF-J1A-1251` | `BpmPatrimoineOverviewPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | — | Depuis ../vues/patrimoine-overview.page |
| `PF-J1A-1252` | `BpmProfilePicker` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/profil.ts` | — | Depuis ../ui/profile-picker |
| `PF-J1A-1253` | `BpmProjectEditor` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../projets/project-editors |
| `PF-J1A-1254` | `BpmProjectPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | — | Depuis ../projets/project.page |
| `PF-J1A-1255` | `BpmProjectsPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | — | Depuis ../projets/projects.page |
| `PF-J1A-1256` | `BpmQuickSettle` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | — | Depuis ../ui/quick-settle |
| `PF-J1A-1257` | `BpmReglementsPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | — | Depuis ../projets/reglements.page |
| `PF-J1A-1258` | `BpmRouterLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | — | Depuis ../ui/bpm-router-link |
| `PF-J1A-1259` | `BpmRouterLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | — | Depuis ../ui/bpm-router-link |
| `PF-J1A-1260` | `BpmRouterLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../ui/bpm-router-link |
| `PF-J1A-1261` | `BpmRouterLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../ui/bpm-router-link |
| `PF-J1A-1262` | `BpmState` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../ui/state |
| `PF-J1A-1263` | `BpmState` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/previsions.ts` | — | Depuis ../ui/state |
| `PF-J1A-1264` | `BpmState` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | — | Depuis ../ui/state |
| `PF-J1A-1265` | `BpmTaskEditor` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../projets/project-editors |
| `PF-J1A-1266` | `BpmTasksPage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | — | Depuis ../projets/tasks.page |
| `PF-J1A-1267` | `CenterBackLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | — | Depuis ../vues/center |
| `PF-J1A-1268` | `CHARGE_NATURE_LABEL` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1269` | `ChargeurTampon` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1270` | `creerChargeurTampon` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1271` | `creerEcriture` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1272` | `creerEcriture` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1273` | `creerEcritureParLigne` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1274` | `creerEcritureParLigne` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1275` | `creerLectureTampon` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1276` | `creerLectureTampon` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1277` | `cycleReadingText` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | — | Depuis ../vie/life-cycle-summary |
| `PF-J1A-1278` | `DraftHandle` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1279` | `etatRequeteUrl` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1280` | `etatRequeteUrl` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1281` | `GoalTypeOption` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1282` | `MpvAcces` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1283` | `newRequestKey` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1284` | `newRequestKey` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../core/api-error |
| `PF-J1A-1285` | `normalizedSearch` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../objectifs/objectives-model |
| `PF-J1A-1286` | `objectiveRows` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | — | Depuis ../objectifs/objectives-model |
| `PF-J1A-1287` | `projectLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ./declaration |
| `PF-J1A-1288` | `projectLink` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | — | Depuis ../mpv-ecrans |
| `PF-J1A-1289` | `shiftPeriod` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | — | Depuis ../../shared/page-banner.component |
| `PF-J1A-1290` | `TamponBrouillons` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1291` | `TamponBrouillons` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1292` | `TamponContextePage` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1293` | `TamponContextePage` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1294` | `TamponRafraichissement` | Ré-export TS | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | — | Depuis ../tampon |
| `PF-J1A-1295` | `TamponRafraichissement` | Ré-export TS | `web/src/app/mon-projet-de-vie/tampon/index.ts` | — | Depuis ../../platform/tampon |
| `PF-J1A-1296` | `BankImportRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | — | local — — |
| `PF-J1A-1297` | `BpmActBudgetTypeRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | local — — |
| `PF-J1A-1298` | `BpmBilansController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | — | local — — |
| `PF-J1A-1299` | `BpmCapDialogRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/cap-dialog.relais.ts` | — | local — — |
| `PF-J1A-1300` | `BpmCapsController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | — | local — — |
| `PF-J1A-1301` | `BpmCenterController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | — | local — — |
| `PF-J1A-1302` | `BpmClosingCapRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.relais.ts` | — | local — — |
| `PF-J1A-1303` | `BpmClosingController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | — | local — — |
| `PF-J1A-1304` | `BpmClosingDecisionRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.relais.ts` | — | local — — |
| `PF-J1A-1305` | `BpmEntryFlowRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/entry-flow.relais.ts` | — | local — — |
| `PF-J1A-1306` | `BpmEnvelopeDialogRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | — | local — — |
| `PF-J1A-1307` | `BpmExpensesController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | — | local — — |
| `PF-J1A-1308` | `BpmFigureTraceRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/figure-trace.relais.ts` | — | local — — |
| `PF-J1A-1309` | `BpmGoalEditorRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — | local — — |
| `PF-J1A-1310` | `BpmLineDetailRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — | local — — |
| `PF-J1A-1311` | `BpmObjectifRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — | local — — |
| `PF-J1A-1312` | `BpmOperationEditorRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | local — — |
| `PF-J1A-1313` | `BpmPatrimoineOverviewRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | — | local — — |
| `PF-J1A-1314` | `BpmProfilePickerRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/profile-picker.relais.ts` | — | local — — |
| `PF-J1A-1315` | `BpmProjectController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | — | local — — |
| `PF-J1A-1316` | `BpmProjectEditorRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | local — — |
| `PF-J1A-1317` | `BpmProjectFlowsRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/project-flows.relais.ts` | — | local — — |
| `PF-J1A-1318` | `BpmProjectsController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | — | local — — |
| `PF-J1A-1319` | `BpmQuickSettleRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | — | local — — |
| `PF-J1A-1320` | `BpmReglementsRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | — | local — — |
| `PF-J1A-1321` | `BpmTaskEditorRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | local — — |
| `PF-J1A-1322` | `BpmTasksController` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | — | local — — |
| `PF-J1A-1323` | `BpmTaskShareDialogRelais` | Service / Store Angular | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | — | local — — |
| `PF-J1A-1324` | `MpvAcces` | Service / Store Angular | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | — | providedIn: root — — |
| `PF-J1A-1325` | `MpvActions` | Service / Store Angular | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | local — — |
| `PF-J1A-1326` | `MpvImportAcces` | Service / Store Angular | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — | providedIn: root — — |
| `PF-J1A-1327` | `ProjectFunding` | Service / Store Angular | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — | providedIn: root — — |
| `PF-J1A-1328` | `AlertTone` | Type TS | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — | Code couleur d'alerte de la page « Clôture du cycle », le même partout : vert ('ok') : bon, validé ; puis, du moins au plus grave : bl… |
| `PF-J1A-1329` | `BilanSource` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-1330` | `BilanStatus` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-1331` | `BpmAmountFlow` | Type TS | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — | — |
| `PF-J1A-1332` | `BpmAmountTone` | Type TS | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — | — |
| `PF-J1A-1333` | `BudgetFamille` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | Case du budget [P] : chaque élément du budget dans une case, et une seule. |
| `PF-J1A-1334` | `Cadence` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1335` | `CapBrief` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Résumé d'un plafond joint au registre : plafond, engagé, marge, consommation, dépassement. |
| `PF-J1A-1336` | `CapDialogCenter` | Type TS | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | — | Poste proposé dans la fenêtre : son nom et ce qu'il engage sur le cycle lu. |
| `PF-J1A-1337` | `CapLevel` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — | Niveau de consommation d'un plafond, rendu par le middleware Budget (seule source des seuils) : none (sans plafond), low, mid, high, n… |
| `PF-J1A-1338` | `CenterOption` | Type TS | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — | — |
| `PF-J1A-1339` | `ChargeNature` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | Nature des charges du projet de vie [P] : indispensables, courantes (vie de tous les jours), projets de la vie. |
| `PF-J1A-1340` | `ClosingActionTarget` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Où retrouver l'objet d'une action sur le site. |
| `PF-J1A-1341` | `ClosingCheckState` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-1342` | `ClosingCheckTarget` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | Où agir pour résoudre une incohérence : une ligne, une page du site, une section de cette page… |
| `PF-J1A-1343` | `ClosingCriterionState` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | done : traité ; todo : à traiter maintenant ; later : pas encore faisable ; none : sans objet ce cycle. |
| `PF-J1A-1344` | `ClosingGroup` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | — |
| `PF-J1A-1345` | `ClosingPhase` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | running : le cycle court (suivi des points) ; to_close : son dernier jour est passé, le cycle est en clôture. |
| `PF-J1A-1346` | `ClosingPointState` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — | open : à traiter ; closed : traité (réglé, écarté, décidé, vérifié) ; deferred : non validé ici, revu dans un cycle à venir ; later : … |
| `PF-J1A-1347` | `CoverageStatus` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1348` | `Direction` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1349` | `EtapeDuParcours` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | Les cinq étapes du parcours du cycle, dans l'ordre. |
| `PF-J1A-1350` | `EtatDEtape` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | État d'une étape : à faire (la prochaine en sort), à surveiller, à jour. |
| `PF-J1A-1351` | `FundingSource` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Source de financement d'un projet de la vie (docs/COMPTABILITE-PROJET-DE-VIE.md). |
| `PF-J1A-1352` | `GoalType` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1353` | `HighlightTone` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — | — |
| `PF-J1A-1354` | `LifeHealth` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-1355` | `LifeVoletKey` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — | — |
| `PF-J1A-1356` | `LineStatus` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1357` | `MpvCreation` | Type TS | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — | — |
| `PF-J1A-1358` | `MpvEcranCharge` | Type TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Un écran chargé à la demande (copie propre à Mon projet de vie, rangée dans 'pages/<etape>/'). |
| `PF-J1A-1359` | `MpvEtapeCle` | Type TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Les étapes, dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. |
| `PF-J1A-1360` | `MpvFiche` | Type TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Une fiche ou un détail suit la page qui l'ouvre. |
| `PF-J1A-1361` | `MpvTeinte` | Type TS | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — | Teinte d'Astra qui repère une étape dans le bandeau (la page entière garde la teinte de Mon quotidien). |
| `PF-J1A-1362` | `OverrunReason` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-1363` | `OverrunStatus` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-1364` | `ProjectBudgetKind` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Variante du budget d'un projet : 'standard' (projet de la vie financé) ou 'life' (projet de vie, non standard). |
| `PF-J1A-1365` | `ProjectBudgetState` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Projets de la vie (contrats de 'api/src/modules/mon-projet-de-vie/projects.mjs'). Les projets et les tâches sont ceux du noyau ; le mo… |
| `PF-J1A-1366` | `ProjectTaskView` | Type TS | `web/src/app/mon-projet-de-vie/projets/project-page-host.ts` | — | Une tâche telle que la fiche projet l'affiche (carte, fenêtre de la tâche). |
| `PF-J1A-1367` | `QuickSettleOutcome` | Type TS | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | — | — |
| `PF-J1A-1368` | `RecCadence` | Type TS | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — | — |
| `PF-J1A-1369` | `RegisterLineStatus` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | État d'une charge spéciale de projet (budget attribué, dépassement) : présentée, jamais totalisée. |
| `PF-J1A-1370` | `RegisterScope` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — | — |
| `PF-J1A-1371` | `ReturnCadence` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | — |
| `PF-J1A-1372` | `SettleableLine` | Type TS | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | — | Une échéance telle qu'une page l'affiche : la ligne complète du registre, ou sa forme allégée (Gestion du projet de vie), dont la lign… |
| `PF-J1A-1373` | `SignalHealth` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-1374` | `SourceDeFinancement` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — | — |
| `PF-J1A-1375` | `TaskCostMode` | Type TS | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — | — |
| `PF-J1A-1376` | `TaskCostMode` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — | Budget restant d'une tâche : selon le temps restant (part × temps restant) ou selon le temps consommé (taux × heures). |
| `PF-J1A-1377` | `Volet` | Type TS | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | — | — |
| `PF-J1A-1378` | `WeatherKey` | Type TS | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — | — |
| `PF-J1A-1379` | `Write` | Type TS | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — | Écriture de la page. 'fund' : rejouée après un refus de financement, elle demande au middleware Budget d'accorder dans la même écritur… |
| `PF-J1A-1380` | `FUNC_CL_vie_a_traiter` | Fonction SQL | `base-de-donnees/objets/14-projet-de-vie.sql` | — | (profil text, jour date) |
| `PF-J1A-1381` | `FUNC_CL_vie_cycle` | Fonction SQL | `base-de-donnees/objets/14-projet-de-vie.sql` | — | (profil text, jour date) |
| `PF-J1A-1382` | `FUNC_CL_vie_lignes` | Fonction SQL | `base-de-donnees/objets/14-projet-de-vie.sql` | — | (profil text, jour date) |
| `PF-J1A-1383` | `FUNC_CL_vie_natures` | Fonction SQL | `base-de-donnees/objets/14-projet-de-vie.sql` | — | (profil text, jour date) |
| `PF-J1A-1384` | `FUNC_MP_vie_financement` | Fonction SQL | `base-de-donnees/objets/15-projets-finances.sql` | — | (profil text, jour date) |
| `PF-J1A-1385` | `FUNC_CL_vie_projets` | Fonction SQL (pré-compilée @formule) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1386` | `FUNC_CL_vie_resultats` | Fonction SQL (pré-compilée @formule) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1387` | `FUNC_MP_vie_synthese` | Fonction SQL (pré-compilée @formule) | `base-de-donnees/objets/15-projets-finances.sql` | — | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1388` | `PROC_CL_vie_a_traiter` | Procédure SQL (calcul générée) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Section CL · traitement vie_a_traiter |
| `PF-J1A-1389` | `PROC_CL_vie_cycle` | Procédure SQL (calcul générée) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Section CL · traitement vie_cycle |
| `PF-J1A-1390` | `PROC_CL_vie_natures` | Procédure SQL (calcul générée) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Section CL · traitement vie_natures |
| `PF-J1A-1391` | `PROC_CL_vie_projets` | Procédure SQL (calcul générée) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Section CL · traitement vie_projets |
| `PF-J1A-1392` | `PROC_CL_vie_resultats` | Procédure SQL (calcul générée) | `base-de-donnees/objets/14-projet-de-vie.sql` | — | Section CL · traitement vie_resultats |
| `PF-J1A-1393` | `PROC_MP_vie_financement` | Procédure SQL (calcul générée) | `base-de-donnees/objets/15-projets-finances.sql` | — | Section MP · traitement vie_financement |
| `PF-J1A-1394` | `PROC_MP_vie_synthese` | Procédure SQL (calcul générée) | `base-de-donnees/objets/15-projets-finances.sql` | — | Section MP · traitement vie_synthese |
