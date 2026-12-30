---
titre: Contrats CHUB, Récapitulatif Structuré Clés Pivots ↔ 2IAM & Index 3D
courant: Contrats CHUB & Récapitulatif Structuré
chapeau: Découverte autonome des 43 contrats CHUB documentés, récapitulatif structuré intégral des 69 Clés Pivots englobant les 115 IDs 2IAM (ID en propre + Séquence + toutes les commandes CHUB associées), complément des 48 autres commandes BPM (91/91) et index alphabétique.
image: la boucle 3D complète de BPM reliant Documentation, Clés Pivots PF-J1A-*, Pivot Autonome 2IAM (:3430) et Jambe 1 (:3410)
---
## Comment l’IA sait exactement quels paramètres envoyer à `CHUB`

Dans **RJS Forecast + `2IAM` v2.0.0**, l’IA **n’invente jamais un paramètre**. Elle suit une **chaîne de découverte déterministe en 3 appels de lecture** vers le **Service Autonome `2IAM` (`:3430`, routé automatiquement par `:3400`)** :

1. **Découvrir les écrans et chemins (`CHUB.2IAM.SITEMAP.LIRE`)** : avec `{ "idProjet": "forecast-bpm" }`, l’IA obtient les **`18` écrans** (`mpv-quotidien` à `mpv-projet`), leurs routes, leurs parents et le calcul de plus court chemin ;
2. **Lire les contrôles et leurs contrats amont exacts (`CHUB.2IAM.ECRANS.LIRE`)** : avec `{ "idProjet": "forecast-bpm", "codeEcran": "mpv-objectifs-dates" }`, chaque contrôle retourné porte directement son **`seqCode`** (`37`), son **`id2iam`** (`N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE`), sa **`clePivot`** (`PF-J1A-0112`) et son bloc **`contratAmont`** extrait de `2M_elements_detail.proprietes_element` (`cibleAmont`, `requeteModele`, `schemaEntree`, `reglesMetier`, `erreursPossibles`) ;
3. **Compléter avec le manuel vivant (`CHUB.2IAM.MANUEL.LIRE`)** : avec `{ "appCode": "mon-projet-de-vie" }`, l’IA récupère en `< 1 ms` le manuel JSON validé (`18` écrans, `97` contrôles, `8` parcours guidés) et peut interroger les sections 3D indexées dans `"2IAM"."2M_DOC_sections_ia"`.

{{figure: chaine3dBpm2iam | Boucle 3D intégrale BPM ↔ Pivot Autonome 2IAM (:3430) : Axe X (Documentation PDF/MD 3D), Axe Y (Clés Pivots PF-J1A-* & Classeurs Excel), Axe Z (SSOT "2IAM" 115 séquences · 27 vues Anneau 1 pur · 43 contrats CHUB / 91 demandes BPM) et exécution 100 % ISO vers Jambe 1 (:3410). :: L’IA découvre ses paramètres de façon autonome, même lorsque la Jambe 2 est éteinte.}}

## Référentiel synthétique exact des 43 contrats `CHUB` BPM documentés

Ce tableau est **généré directement depuis le code source** (`scripts/donnees-contrats-chub-bpm.mjs`, `api/src/modules/mon-projet-de-vie/demandes.mjs` et `api/data/2iam/bpm.catalogue-2iam.json`) — **zéro écart garanti** :

| Domaine | Demande `CHUB` exacte | Clé Pivot | Méthode & Route | Séq(s) `2IAM` | Champs requis / clés |
| :--- | :--- | :---: | :--- | :---: | :--- |
| pilotage | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | `PF-J1A-0136` | `GET /dashboard` | `#95` | Opt. : `periodKey` |
| pilotage | `CHUB.PILOTAGE.SYNTHESE.LIRE` | `PF-J1A-0135` | `GET /summary` | `#44` | Opt. : `periodKey` |
| pilotage | `CHUB.PILOTAGE.METEO.LIRE` | `PF-J1A-0133` | `GET /meteo` | `#23` | `{}` |
| pilotage | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | `PF-J1A-0134` | `GET /financial-outlook` | `#25` | Opt. : `cycles` |
| pilotage | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | `PF-J1A-0130` | `GET /directives` | `#27` | `{}` |
| mouvements | `CHUB.BUDGET.TYPE.LIRE` | `PF-J1A-0084` | `GET /budget-type` | `#28`, `#48` | `{}` |
| mouvements | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | `PF-J1A-0109` | `GET /register` | `#96` | Opt. : `periodKey`, `direction`, `scope` |
| mouvements | `CHUB.MOUVEMENTS.APERCU.SIMULER` | `PF-J1A-0102` | `POST /operations/preview` | `#49` | **Requis** : `direction`, `amount`, `costCenterRef` · opt. `label`, `date`, `firstDate` |
| mouvements | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | `PF-J1A-0106` | `POST /operations/import/preview` | `#90` | **Requis** : `contenu` · opt. `format`, `budgetId`, `defaultCostCenterRef` |
| operations | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | `PF-J1A-0107` | `POST /operations/import` | `#91` | **Requis** : `requestKey` · opt. `contenu`, `lignes`, `status` |
| operations | `CHUB.ENTREE.CREER` | `PF-J1A-0101` | `POST /operations` | `#19`, `#20`, `#29`, `#30`, `#62` | **Requis** : `direction`, `label`, `amount`, `costCenterRef`, `requestKey` · opt. `date`, `firstDate`, `cadence` |
| operations | `CHUB.OPERATION.MODIFIER` | `PF-J1A-0119` | `PUT /operations/:id` | `#97` | **Requis** : `id`, `expectedRevision` · opt. `label`, `amount`, `date` |
| operations | `CHUB.OPERATION.REGLER` | `PF-J1A-0120` | `POST /operations/:id/realize` | `#98` | **Requis** : `id`, `expectedRevision` · opt. `realizedAmount`, `realizedDate`, `accountingDate` |
| operations | `CHUB.OPERATION.ANNULER` | `PF-J1A-0117` | `POST /operations/:id/cancel` | `#99` | **Requis** : `id`, `expectedRevision` |
| operations | `CHUB.RECURRENCE.REGLER_ECHEANCE` | `PF-J1A-0162` | `POST /recurrences/:id/settle` | `#100` | **Requis** : `id`, `occurrenceDate`, `requestKey` · opt. `realizedAmount`, `realizedDate` |
| postes | `CHUB.POSTES.CATALOGUE.LIRE` | `PF-J1A-0141` | `GET /cost-centers` | `#69`, `#101` | `{}` |
| postes | `CHUB.POSTES.CREER` | `PF-J1A-0142` | `POST /cost-centers` | `#68` | **Requis** : `label`, `direction`, `requestKey` |
| postes | `CHUB.PLAFONDS.LIRE` | `PF-J1A-0139` | `GET /spending-caps` | `#46` | Opt. : `periodKey` |
| postes | `CHUB.PLAFONDS.APERCU.SIMULER` | `PF-J1A-0137` | `POST /caps/preview` | `#50` | **Requis** : `caps` |
| postes | `CHUB.PLAFONDS.DEFINIR` | `PF-J1A-0138` | `PUT /caps` | `#66` | **Requis** : `expectedRevision`, `caps` |
| cycle | `CHUB.CYCLE.CONFIGURER` | `PF-J1A-0094` | `PUT /cycle` | `#85` | **Requis** : `anchorDay`, `expectedRevision` · opt. `startDate` |
| cloture | `CHUB.CLOTURE.PARCOURS.LIRE` | `PF-J1A-0089` | `GET /closing` | `#86`, `#107` | Opt. : `periodKey` |
| cloture | `CHUB.CLOTURE.DECIDER` | `PF-J1A-0086` | `POST /closing/decisions` | `#108` | **Requis** : `periodKey`, `itemId`, `action`, `expectedRevision` · opt. `targetPeriodKey` |
| cloture | `CHUB.CLOTURE.FINALISER` | `PF-J1A-0088` | `POST /closing/finalize` | `#84`, `#109` | **Requis** : `periodKey`, `requestKey` |
| cloture | `CHUB.BILANS.LISTER` | `PF-J1A-0082` | `GET /bilans` | `#47` | `{}` |
| patrimoine | `CHUB.PATRIMOINE.DETAIL.LIRE` | `PF-J1A-0127` | `GET /patrimoine/detail` | `#35` | `{}` |
| patrimoine | `CHUB.PATRIMOINE.ACTIFS.LISTER` | `PF-J1A-0124` | `GET /patrimoine/assets` | `#111` | `{}` |
| patrimoine | `CHUB.PATRIMOINE.ACTIFS.CREER` | `PF-J1A-0122` | `POST /patrimoine/assets` | `#78` | **Requis** : `label`, `assetType`, `acquisitionDate`, `acquisitionValue`, `fundingMode`, `requestKey` · opt. `patrimoinePart`, `budgetPart`, `annualRatePct` |
| patrimoine | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | `PF-J1A-0126` | `POST /patrimoine/assets/:id/revalue` | `#112` | **Requis** : `id`, `expectedRevision`, `date`, `value` · opt. `note` |
| patrimoine | `CHUB.PATRIMOINE.ACTIFS.CEDER` | `PF-J1A-0121` | `POST /patrimoine/assets/:id/dispose` | `#113` | **Requis** : `id`, `expectedRevision`, `disposalDate`, `disposalValue` |
| patrimoine | `CHUB.VISION.MODIFIER` | `PF-J1A-0171` | `PUT /vision` | `#73` | Opt. : `horizonYears`, `annualReturnPct`, `inflationPct` |
| patrimoine | `CHUB.PROJECTION.CALCULER` | `PF-J1A-0145` | `GET /projection` | `#110` | Opt. : `horizonYears`, `annualReturnPct`, `inflationPct` |
| patrimoine | `CHUB.OBJECTIFS.LISTER` | `PF-J1A-0113` | `GET /goals` | `#38` | `{}` |
| patrimoine | `CHUB.OBJECTIFS.CREER` | `PF-J1A-0112` | `POST /goals` | `#37`, `#74` | **Requis** : `label`, `type`, `date`, `targetToday`, `requestKey` |
| patrimoine | `CHUB.OBJECTIFS.MODIFIER` | `PF-J1A-0114` | `PUT /goals/:id` | `#115` | **Requis** : `id`, `expectedRevision` · opt. `label`, `type`, `date` |
| patrimoine | `CHUB.OBJECTIFS.SUPPRIMER` | `PF-J1A-0116` | `POST /goals/:id/remove` | `#51` | **Requis** : `id`, `expectedRevision` |
| projets | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | `PF-J1A-0158` | `GET /projects` | `#45` | `{}` |
| projets | `CHUB.PROJETS.CREER` | `PF-J1A-0156` | `POST /projects` | `#102` | **Requis** : `title`, `requestKey` · opt. `fundingSource` |
| projets | `CHUB.PROJET.ENVELOPPE.ALLOUER` | `PF-J1A-0150` | `PUT /project-budgets/:id/allocation` | `#103` | **Requis** : `id`, `expectedRevision`, `allocation` · opt. `fundingSource` |
| projets | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | `PF-J1A-0170` | `GET /tasks` | `#104` | Opt. : `project` |
| projets | `CHUB.TACHES.CREER` | `PF-J1A-0169` | `POST /tasks` | `#105` | **Requis** : `title`, `requestKey` · opt. `coreProjectId`, `plannedHours` |
| projets | `CHUB.TACHE.PART.DEFINIR` | `PF-J1A-0166` | `PUT /project-budgets/:id/shares/:taskId` | `#106` | **Requis** : `id`, `taskId`, `expectedRevision`, `amount` |
| mouvements | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | `PF-J1A-0110` | `GET /reglements-par-cycle` | `#114` | `{}` |

## Récapitulatif structuré des clés : Clé Pivot (`PF-J1A-*`) → ID `2IAM` (en propre) & Séquence (`#1..#115`) → Toutes commandes `CHUB`

Ce tableau rassemble de façon **structurée** l’intégralité des **69 Clés Pivots** porteuses des **115 IDs `2IAM`** (`Σ(seq) = 6670`). Chaque **Clé Pivot** englobe tous ses **IDs `2IAM` en propre** avec leur **numéro de séquence (`#`) juste à côté**, et en face **toutes les commandes `CHUB` associées** (toutes les commandes invoquées lorsqu’une clé/un écran en porte plusieurs). Le rangement suit l’ordre croissant des séquences (`#1` → `#115`), en revenant en arrière uniquement pour maintenir groupés tous les IDs d’une même Clé Pivot :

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

### Complément exhaustif des 48 autres commandes `CHUB` BPM (`91 / 91` = 100 % de `demandes.mjs`)

Pour garantir une exhaustivité de **100 %** sur les `91` demandes `CHUB.*` déclarées dans `api/src/modules/mon-projet-de-vie/demandes.mjs`, voici les `48` commandes BPM complémentaires (principalement back-office et sous-actions de fiches), chacune rattachée à sa Clé Pivot exacte :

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

## Preuves de réconciliation et de conformité certifiées

- **Anneau 1 pur & Shadow Workspace 27/27** : les `27` fichiers Angular BPM portent **`105` attributs de séquence pure (`1..94`)** et **`0` identifiant long**. L’aller-retour `1..94 → id2IAM → 1..94` dans le Shadow Workspace est prouvé **bit-à-bit SHA-256** sur `27/27` fichiers ;
- **Parité mathématique SSOT `"2IAM"`** : **`115` séquences actives (`1..115`, sentinelle `0`)**, `Σ(seq) = 115 × 116 / 2 = 6 670`, parité SQL ≡ Lockfile ≡ Pool JSON ≡ Excel **`03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx`** ;
- **Architecture 4/4 & Herméticité** : exécution `2IAM` via le **Pivot Autonome `:3430`** (`100 %` agnostique des jambes, prouvé par `2iam-pivot-autonome-option-b.test.mjs`), **Moteur Autonome de Financement `:3440`** (`0` dépendance `pg_depend`, prouvé par `financement-autonome-3a.test.mjs`) et scellement `controle:gel-jambe1` à **`1 381 / 1 381` (`0` anomalie)**.

## Table des figures

{{liste: figures}}

## Index alphabétique des clés `PF-J1A-*`, identifiants `2IAM` et demandes `CHUB`

{{liste: index}}
