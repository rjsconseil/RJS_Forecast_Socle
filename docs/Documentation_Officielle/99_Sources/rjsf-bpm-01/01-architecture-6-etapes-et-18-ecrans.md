---
titre: Architecture de BPM : 6 Étapes, 18 Écrans & Inventaire PF-J1A-*
courant: Architecture & 18 Écrans
chapeau: Comment Mon projet de vie (BPM) se déploie sur la Jambe 1 de RJS Forecast, comment ses 18 écrans s’enchaînent en 6 étapes, et comment chaque écran est ancré par sa Clé Pivot PF-J1A-* et sa séquence 2IAM.
image: le graphe des 6 étapes et 18 écrans de Mon projet de vie (BPM)
---
## Ancrage de BPM dans la Jambe 1 de RJS Forecast

Au sein de la Plateforme **RJS Forecast** (`RJSF-DA-00`, `RJSF-DA-01`), **Mon projet de vie (`BPM`)** est une application métier **Niveau 3 (`N3`)** de la **Jambe 1** (`:3410`, accessible en mode nominal `bi-jambe` via le Dispatcheur Bi-CHUB `:3400`). Elle s’appuie strictement sur le **goulet unique `CHUB`** (`POST /api/chub/demande`) et sur les middlewares **Niveau 2 (`N2`)** de la Jambe 1 (`budget`, `patrimoine`, `cycle`, `calendar`, `navigation`, `financement`, `applications`), adossés au Moteur du site **`M_`** (`"public"`) et au **Moteur Autonome de Financement** (`"Financement"` · `:3440`, 100 % hermétique).

L’inventaire automatisé (`02a_Application_N3_BPM_Mon_Projet_de_Vie.md`) recense **`1 394` objets BPM** répartis sur **`228` fichiers** de code et de base de données, tous munis d’une Clé Pivot stable **`PF-J1A-XXXX`** :
- **`91` demandes `CHUB.*`** propres à BPM dans `api/src/modules/mon-projet-de-vie/demandes.mjs` (`PF-J1A-0081` à `PF-J1A-0171`), organisées en `9` domaines (`composition`, `cycle`, `pilotage`, `mouvements`, `operations`, `postes`, `cloture`, `patrimoine`, `projets`) — auxquelles s’ajoutent les `5` demandes partagées `CHUB.CALENDRIER.*` du middleware N2 `calendar` utilisées sur l’écran `mpv-calendrier` ;
- **`18` écrans applicatifs** assemblés autour du cadre partagé `mpv-cadre.ts` (`PF-J1A-0531`) et d’un parcours linéaire en **6 étapes (`0` à `5`)** ;
- **`27` fichiers Angular greffés en Anneau 1 pur** (`105` attributs `rjs2iam="1..94"`, **`0` ID long** dans `web/src/app/mon-projet-de-vie/`), conformes au scellement SHA-256 (`1 381 / 1 381`, `0` anomalie).

{{figure: parcoursSixEtapes | Architecture fonctionnelle en 6 étapes et 18 écrans de Mon projet de vie (BPM) sur Jambe 1. :: Chaque écran porte une Clé Pivot PF-J1A-* et un numéro de séquence 2IAM unique dans 2M_seq_mapping (1..9 pour les 9 écrans fondateurs, 52..60 pour les 9 écrans complémentaires).}}

## Table exhaustive des 18 écrans BPM (Route · Pivot `PF-J1A-*` · `id2IAM / numSeq`)

Le tableau suivant constitue le **graphe Sitemap canonique** retourné en direct par `CHUB.2IAM.SITEMAP.LIRE` (`idProjet: "forecast-bpm"`) et stocké dans `"2IAM"."2M_sitemap_noeuds"` :

| Étape | Seq | Code écran | Titre humain | Route Angular | Clé Pivot | ID `2IAM` (`END`) | Parent Sitemap |
| :---: | :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **0** | **#1** | `mpv-quotidien` | Mon quotidien | `/mon-projet-de-vie` | `PF-J1A-0546` | `N3BPM01END` | Racine (entrée) |
| **0** | **#2** | `mpv-previsions` | Prévisions & Météo | `/mon-projet-de-vie/previsions` | `PF-J1A-0542` | `N3BPM11END` | `mpv-quotidien` |
| **1** | **#3** | `mpv-budget` | Budget récurrent | `/mon-projet-de-vie/budget` | `PF-J1A-0530` | `N3BPM21END` | `mpv-quotidien` |
| **2** | **#52** | `mpv-mouvements` | Mouvements (Registre) | `/mon-projet-de-vie/mouvements` | `PF-J1A-0535` | `N3BPM432END` | `mpv-quotidien` |
| **2** | **#53** | `mpv-plafonds` | Plafonds de dépenses | `/mon-projet-de-vie/mouvements?volet=plafonds` | `PF-J1A-0539` | `N3BPM442END` | `mpv-mouvements` |
| **2** | **#54** | `mpv-postes` | Postes et sources | `/mon-projet-de-vie/mouvements?volet=postes` | `PF-J1A-0541` | `N3BPM452END` | `mpv-mouvements` |
| **2** | **#55** | `mpv-poste` | Détail d’un poste | `/mon-projet-de-vie/mouvements?volet=poste` | `PF-J1A-0540` | `N3BPM462END` | `mpv-plafonds` |
| **2** | **#56** | `mpv-calendrier` | Calendrier budgétaire | `/mon-projet-de-vie/calendrier` | `PF-J1A-0532` | `N3BPM472END` | `mpv-quotidien` |
| **2** | **#57** | `mpv-taches` | Tâches par statut | `/mon-projet-de-vie/taches` | `PF-J1A-0549` | `N3BPM482END` | `mpv-calendrier` |
| **3** | **#8** | `mpv-projets` | Projets de la vie | `/mon-projet-de-vie/projets` | `PF-J1A-0545` | `N3BPM71END` | `mpv-quotidien` |
| **3** | **#60** | `mpv-projet` | Fiche du projet | `/mon-projet-de-vie/projets/:id` | `PF-J1A-0544` | `N3BPM512END` | `mpv-projets` |
| **3** | **#59** | `mpv-reglements` | Règlements par cycle | `/mon-projet-de-vie/reglements` | `PF-J1A-0548` | `N3BPM502END` | `mpv-projets` |
| **4** | **#7** | `mpv-cloture` | Clôture du cycle | `/mon-projet-de-vie/cloture` | `PF-J1A-0533` | `N3BPM61END` | `mpv-quotidien` |
| **4** | **#58** | `mpv-cycle-reglages` | Réglages du cycle | `/mon-projet-de-vie/cloture/reglages` | `PF-J1A-0534` | `N3BPM492END` | `mpv-cloture` |
| **4** | **#9** | `mpv-bilans` | Bilans des cycles | `/mon-projet-de-vie/bilans` | `PF-J1A-0529` | `N3BPM81END` | `mpv-cloture` |
| **5** | **#4** | `mpv-patrimoine` | Patrimoine | `/mon-projet-de-vie/patrimoine` | `PF-J1A-0502` | `N3BPM31END` | `mpv-quotidien` |
| **5** | **#6** | `mpv-objectif` | Objectif & Projection | `/mon-projet-de-vie/objectif` | `PF-J1A-0536` | `N3BPM51END` | `mpv-patrimoine` |
| **5** | **#5** | `mpv-objectifs-dates` | Objectifs datés | `/mon-projet-de-vie/objectif/echeances` | `PF-J1A-0537` | `N3BPM41END` | `mpv-objectif` |

## Organisation du cadre partagé (`mpv-cadre.ts` · `PF-J1A-0531`)

Tous les écrans BPM partagent un cadre unique (`web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts` · `PF-J1A-0531`, appuyé sur `mpv-cadre.controller.ts` qui appelle `CHUB.CLOTURE.RESUME_CADRE.LIRE`, `CHUB.CYCLE.OUVRIR`, `CHUB.DEMARRAGE.PROFIL.LIRE` et `CHUB.PILOTAGE.GESTION_VIE.LIRE`) :
- **Navigation globale** : retour `Mon quotidien` (`N3BPM91ANDNAV_MPV_ACCUEIL / #10`), pagination avant/arrière du parcours (`N3BPM152ANDNAV_MPV_PAGE_PRECEDENTE / #16`, `N3BPM162ANDNAV_MPV_PAGE_SUIVANTE / #17`), tiroir d’outils latéral (`N3BPM142ANDNAV_MPV_OUTILS_RAIL / #15`) et accès direct à la clôture (`N3BPM172ANDNAV_MPV_FINALISER_CLOTURE / #18`) ;
- **Sélecteur de période** : période précédente (`N3BPM102ANDACT_MPV_PERIODE_PRECEDENTE / #11`), suivante (`N3BPM112ANDACT_MPV_PERIODE_SUIVANTE / #12`) et retour à aujourd’hui (`N3BPM122ANDACT_MPV_PERIODE_AUJOURDHUI / #13`) ;
- **Bouton « Nouveau » (`N3BPM132ANDNAV_MPV_MENU_NOUVEAU / #14`)** : ouvre le tiroir de saisie rapide d’une dépense (`N3BPM182ANDACT_MPV_CREER_DEPENSE_RAPIDE / #19`) ou d’une entrée (`N3BPM192ANDACT_MPV_CREER_ENTREE_RAPIDE / #20`) connecté à `CHUB.ENTREE.CREER` (`PF-J1A-0101`).
