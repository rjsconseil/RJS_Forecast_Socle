# CHUB · Catalogue des Demandes, Interfaces `M_interfaces` & Clients CHUB

> **Clé Pivot de l’élément** : `PF-CHC-0001` .. `PF-CHC-0099` (onglet Excel : `02c_CHUB_Catalogue_Client` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Goulet CHUB · Contrats, Interfaces & Clients Front/SDK  
> **Périmètre** : Catalogue global des **563 demandes CHUB** (`CHUB_CATALOGUE`, incluant **+6 `CHUB.MOTEUR_FINANCEMENT.*`** sur Pivot Autonome `:3440` et **8 `CHUB.2IAM.*`** routées en priorité sur Pivot Autonome `:3430` parmi 13 `CHUB.2IAM.*` ; 564 routes HTTP, 52 contrats d’écriture), **6 interfaces** (`M_interfaces` ids `2..7`), fiches d’applications, contrats TypeScript générés, adaptateurs moteurs autonomes (`shared/moteurs-autonomes/*`) et client Angular `ChubClient`.  
> **Inventaire** : **21 fichiers** (21 code/config · 0 SQL) + **2 adaptateurs Pivots Autonomes** (`shared/moteurs-autonomes/adaptateur-{2iam,financement}.mjs`) · **99 objets & fonctions code** (`PF-CHC-0001..0099`).

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `api/src/moteur/m_reglages/m_chub.mjs` | MJS | Partagé Contrats CHUB | Gelé SHA-256 | 7 | Registre générique d'interface active CHUB (Enveloppe JS Moteur N-1 — 100 % agnostique produit). Enregistre les paramètres site 'chub.interfaceActive' (id enti… |
| `api/src/moteur/m_services/m_chub_client.mjs` | MJS | Partagé Contrats CHUB | Gelé SHA-256 | 4 | Client Node générique du bus CHUB (Central HUB — Enveloppe JS Moteur N-1, 100 % agnostique produit). Utilisé par les scripts d'exploitation, les jeux d'essai, … |
| `api/src/produit/chub-catalogue.mjs` | MJS | Partagé Contrats CHUB | Gelé SHA-256 | 2 | Catalogue exécutable intégral des demandes uniques CHUB (Central HUB) — Tome 10 & Lot 1.1. Aligne 100 % des capacités back-office du site sur des demandes norm… |
| `api/src/produit/chub-champs.mjs` | MJS | Partagé Contrats CHUB | Gelé SHA-256 | 1 | Charge la photo des champs relevés CHUB ('api/test/contrat/champs-chub.json') pour alimenter l'auto-publication JSON Schema 2020-12 et OpenAPI 3.1.0 du bus CHU… |
| `api/src/produit/chub-interfaces.mjs` | MJS | Partagé Contrats CHUB | Gelé SHA-256 | 3 | Catalogue produit des interfaces RJS Forecast stocké dans la table statique 'M_interfaces'. Chaque interface est décrite dans la fiche de son application ('sha… |
| `shared/applications/exp.json` | JSON | Partagé Contrats CHUB | Ouvert | 1 | Manifeste / configuration JSON (exp.json) |
| `shared/applications/famille.json` | JSON | Partagé Contrats CHUB | Gelé SHA-256 | 1 | Manifeste / configuration JSON (famille.json) |
| `shared/applications/financer.json` | JSON | Partagé Contrats CHUB | Gelé SHA-256 | 1 | Manifeste / configuration JSON (financer.json) |
| `shared/applications/forge.json` | JSON | Partagé Contrats CHUB | Ouvert | 1 | Manifeste / configuration JSON (forge.json) |
| `shared/applications/mon-projet-de-vie.json` | JSON | Partagé Contrats CHUB | Gelé SHA-256 | 1 | Manifeste / configuration JSON (mon-projet-de-vie.json) |
| `shared/applications/programme.json` | JSON | Partagé Contrats CHUB | Ouvert | 1 | Manifeste / configuration JSON (programme.json) |
| `scripts/generer-contrats-chub.mjs` | MJS | Partagé Contrats CHUB | Ouvert | 7 | Génère le contrat TypeScript strict côté navigateur ('web/src/app/chub/chub-contrats.gen.ts') directement depuis la source de vérité serveur 'CHUB_CATALOGUE' (… |
| `scripts/generer-schemas-chub.mjs` | MJS | Partagé Contrats CHUB | Ouvert | 2 | Auto-publie les artefacts JSON Schema (Draft 2020-12) et OpenAPI 3.1.0 de 100 % du catalogue CHUB dans 'api/generated/chub-schemas.json' et 'api/generated/chub… |
| `scripts/generer-sdk-chub.mjs` | MJS | Partagé Contrats CHUB | Ouvert | 13 | Générateur de SDK client CHUB autonome ('@rjs/forecast-chub-sdk') dérivé de CHUB_CATALOGUE + champs-chub.json. Produit un paquet ESM zéro-dépendance ('index.mj… |
| `web/src/app/chub/chub-client.service.ts` | TS | Client Front CHUB | Ouvert | 20 | — |
| `web/src/app/chub/chub-contrats.gen.ts` | TS | Client Front CHUB | Ouvert | 8 | Fichier généré automatiquement par 'scripts/generer-contrats-chub.mjs' depuis 'api/src/produit/chub-catalogue.mjs'. Ne pas éditer à la main : relancer 'npm run… |
| `web/src/app/chub/chub-file-hors-ligne.service.ts` | TS | Client Front CHUB | Ouvert | 6 | — |
| `web/src/app/chub/chub-route.guard.ts` | TS | Client Front CHUB | Ouvert | 4 | — |
| `web/src/app/chub/chub-testing.ts` | TS | Client Front CHUB | Ouvert | 3 | — |
| `web/src/app/chub/forecast-host.page.ts` | TS | Client Front CHUB | Ouvert | 1 | — |
| `web/src/app/core/chub-interface.ts` | TS | Client Front CHUB | Gelé SHA-256 | 12 | — |
| `shared/moteurs-autonomes/adaptateur-2iam.mjs` | MJS | Pivot Autonome 2IAM (`:3430`) | Ouvert | — | Adaptateur CHUB du Pivot Autonome 2IAM v2.0.0 hors-jambe (`8` demandes `CHUB.2IAM.*` directes, schéma `"2IAM"`). |
| `shared/moteurs-autonomes/adaptateur-financement.mjs` | MJS | Pivot Autonome Financement (`:3440`) | Ouvert | — | Adaptateur CHUB du Pivot Autonome Financement Option 3A hors-jambe (`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`, schéma `"Financement"`). |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-CHC-0001` .. `PF-CHC-0099` | 99 | 55 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-CHC-0001` .. `PF-CHC-0099` | 99 | 55 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-CHC-0001` .. `PF-CHC-0099` | 99 | 55 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-CHC-0001` .. `PF-CHC-0099` | 99 | 55 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-CHC-0011` .. `PF-CHC-0074` | 12 | 12 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-CHC-0001` .. `PF-CHC-0073` | 10 | 10 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-CHC-0011` .. `PF-CHC-0068` | 6 | 6 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-CHC-0001` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-CHC-0011` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-CHC-0011` .. `PF-CHC-0015` | 4 | 4 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-CHC-0011` .. `PF-CHC-0068` | 3 | 3 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-CHC-0012` .. `PF-CHC-0015` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-CHC-0014` .. `PF-CHC-0086` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-CHC-0011` .. `PF-CHC-0015` | 2 | 2 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0068` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-CHC-0011` .. `PF-CHC-0011` | 1 | 1 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-CHC-0011` .. `PF-CHC-0011` | 1 | 1 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-CHC-0014` .. `PF-CHC-0014` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-CHC-0014` .. `PF-CHC-0014` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-CHC-0015` .. `PF-CHC-0015` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-CHC-0068` .. `PF-CHC-0068` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Catalogue Global des Demandes CHUB (563 demandes · 564 routes · 52 écritures) & Champs Documentés (3)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHC-0001` | `CHUB_CATALOGUE` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/produit/chub-catalogue.mjs` | `Object.freeze([…])` — Catalogue live de **563 demandes CHUB** (dont **6 `CHUB.MOTEUR_FINANCEMENT.*`** sur `:3440` et **13 `CHUB.2IAM.*`** dont **8** routées en priorité vers `:3430`). |
| `PF-CHC-0002` | `CHUB_EXPOSITIONS` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/produit/chub-catalogue.mjs` | Étiquettes d'exposition : où une demande sert dans le site (CHUB, socle, administration, applications autonomes, middlewares N2 et cha… |
| `PF-CHC-0003` | `lireChampsChub` | Fonction exportée | Partagé Contrats CHUB | `api/src/produit/chub-champs.mjs` | () |

### 3.2 Registre des Interfaces (`M_interfaces`) & Fiches d’Applications (16)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHC-0004` | `CHUB_EXPOSE_MIDDLEWARE_PARAM` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | 'chub.exposerVuesMiddleware'; |
| `PF-CHC-0005` | `CHUB_INTERFACE_PARAM` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | 'chub.interfaceActive'; |
| `PF-CHC-0006` | `CHUB_INTERFACES` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/produit/chub-interfaces.mjs` | Les interfaces de chaque application inscrite, par numéro. 'actif' et 'parametres' se règlent ensuite en base. |
| `PF-CHC-0007` | `CHUB_LOCK_INACTIVE_PARAM` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | 'chub.verrouillerInterfacesInactives'; |
| `PF-CHC-0008` | `CHUB_STANDARD_INTERFACE` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/produit/chub-interfaces.mjs` | 'mon-projet-de-vie'; |
| `PF-CHC-0009` | `CHUB_STANDARD_INTERFACE_ID` | Constante / Contrat exporté | Partagé Contrats CHUB | `api/src/produit/chub-interfaces.mjs` | 2; |
| `PF-CHC-0010` | `fiche:exp` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/exp.json` | moteur=exploitation · ordre=5 · interfaces=6:exploitation(/exploitation) |
| `PF-CHC-0011` | `fiche:famille` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/famille.json` | moteur=principal · ordre=2 · interfaces=3:famille(/famille) |
| `PF-CHC-0012` | `fiche:financer` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/financer.json` | moteur=principal · ordre=3 · interfaces=4:financement(/financement) |
| `PF-CHC-0013` | `fiche:forge` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/forge.json` | moteur=exploitation · ordre=6 · interfaces=7:forge(/forge) |
| `PF-CHC-0014` | `fiche:mon-projet-de-vie` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/mon-projet-de-vie.json` | moteur=principal · ordre=1 · interfaces=2:mon-projet-de-vie(/mon-projet-de-vie) |
| `PF-CHC-0015` | `fiche:programme` | Fiche Application (JSON) | Partagé Contrats CHUB | `shared/applications/programme.json` | moteur=exploitation · ordre=4 · interfaces=5:programme(/programme) |
| `PF-CHC-0016` | `chubInterfaceOf` | Fonction exportée | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | (parameters, state, { interfaces = [], defautId = 1, rowsBase = null, paramBase = undefined } = {}) — Résout l'état CHUB depuis les lignes … |
| `PF-CHC-0017` | `registerChubInterface` | Fonction exportée | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | (parameters, { interfaces = [], defautId = 1 } = {}) |
| `PF-CHC-0018` | `requetesSyncChubInterface` | Fonction exportée | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | (change) — Écriture dérivée ('sgbd.ecrituresDerivees') : synchronise atomiquement 'M_interfaces.actif' dans la transaction SQL. |
| `PF-CHC-0019` | `resoudreInterfaceId` | Fonction exportée | Partagé Contrats CHUB | `api/src/moteur/m_reglages/m_chub.mjs` | (value, interfaces) — Résout une valeur d'identifiant (entier >= 1 ou code historique) vers un id entier connu, sinon null. |

### 3.3 Client CHUB Angular (`ChubClient`, Contrats générés, Résolution d’interface) (54)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHC-0020` | `ForecastHostPage` | Composant Angular | Client Front CHUB | `web/src/app/chub/forecast-host.page.ts` | selector="rjs-forecast-host" — — |
| `PF-CHC-0021` | `CHUB_CONTRATS` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | — |
| `PF-CHC-0022` | `CHUB_DEMANDE_URL` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0023` | `CHUB_ENTETES` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Le site ne lit que 'donnees' : il demande l'enveloppe sans la copie des mêmes données en 'vueUtilisateur' et 'pilotage'. |
| `PF-CHC-0024` | `CHUB_URL_PREFIX` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Préfixe canonique unique des transports CHUB côté navigateur (seul fichier autorisé à porter '/api/chub/*'). |
| `PF-CHC-0025` | `chubMiddlewareGuard` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-route.guard.ts` | Garde des vues de test middleware (N2) : lorsque 'chub.exposerVuesMiddleware' est désactivé en administration, les routes '/socle/budg… |
| `PF-CHC-0026` | `espacesAutonomesGuard` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-route.guard.ts` | Garde des applications autonomes : fermées en administration ('applications.activerEspacesAutonomes'), leurs adresses mènent à l'accue… |
| `PF-CHC-0027` | `estDemandeSansEcriture` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Déduit si un nom canonique d'intention CHUB est une lecture ou un aperçu sans écriture (U1). |
| `PF-CHC-0028` | `estUrlChub` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0029` | `SILENT_WRITE` | Constante / Déclaration TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Écriture qui ne change pas les données lues (lecture, aperçu, préférences déjà appliquées) : n'avance pas DataChanges. |
| `PF-CHC-0030` | `chubInterfaceGuard` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-route.guard.ts` | Garde d'interface CHUB : lorsque 'chub.verrouillerInterfacesInactives' est activé en administration, tout accès direct à une interface… |
| `PF-CHC-0031` | `enveloppeChub` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-testing.ts` | Fabrique une enveloppe de réponse CHUB conforme au protocole '1.0.0' pour les tests unitaires Angular. |
| `PF-CHC-0032` | `estDemandeLectureUtilisateur` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | Retourne vrai si la demande CHUB est une lecture qui exige un profil utilisateur actif. |
| `PF-CHC-0033` | `estDemandeSansEcritureContrat` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | Retourne vrai si la demande CHUB est garantie sans écriture (lecture, aperçu, flux, téléchargement). |
| `PF-CHC-0034` | `expectChub` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-testing.ts` | Attend un appel 'POST /api/chub/demande' portant exactement l'intention 'demande'. |
| `PF-CHC-0035` | `flushChub` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-testing.ts` | Envoie une réponse CHUB de succès sur une requête interceptée. |
| `PF-CHC-0036` | `forecastMatcher` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-route.guard.ts` | Matcher Angular de la porte d'entrée neutre CHUB : capture '/forecast' ainsi que tout sous-chemin sémantique '/forecast/**' (ex. '/for… |
| `PF-CHC-0037` | `resoudreDemandeDepuisRoute` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | Traduit une cible dynamique '{ method, url }' (ex. replanification déclarative du Calendrier) en demande CHUB canonique + paramètres d… |
| `PF-CHC-0038` | `semanticTargetFromSubPath` | Fonction TS exportée | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Traduit un sous-chemin neutre sous '/forecast/<sous-chemin>' en cible sémantique sans nommer d'interface. |
| `PF-CHC-0039` | `separerEntreeContexte` | Fonction TS exportée | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Sépare proprement un objet de commande en '{ entree, contexte }' sans jamais dupliquer une clé (Tome 10 U2). Les clés techniques Class… |
| `PF-CHC-0040` | `ChubAbonnementFluxOptions` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0041` | `ChubCatalogueEntree` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0042` | `ChubCatalogueReponse` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0043` | `ChubContexte` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0044` | `ChubContratMeta` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | — |
| `PF-CHC-0045` | `ChubFluxEvenement` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0046` | `ChubFluxPilotage` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Enveloppe de pilotage CHUB (Classe 4 — sous-types normés '4a'..'4f' de 'shared/moteur/m_flux.mjs'). |
| `PF-CHC-0047` | `ChubInterfaceInfo` | Interface / Contrat TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | — |
| `PF-CHC-0048` | `ChubInterfaceState` | Interface / Contrat TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | — |
| `PF-CHC-0049` | `ChubReponse` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Réponse normalisée renvoyée par le bus CHUB ('POST /api/chub/demande'). |
| `PF-CHC-0050` | `ChubTelechargementResultat` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | — |
| `PF-CHC-0051` | `MutationHorsLigne` | Interface / Contrat TS | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | Mutation CHUB idempotente mise en file hors-ligne (clé unique = 'requestKey'). |
| `PF-CHC-0052` | `ChubClient.abonnerFlux` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Primitive #4 — Abonnement au flux temps réel SSE CHUB ('GET /api/chub/flux' · 'CHUB.TEMPS_REEL.ABONNER'). Retourne une fonction de fer… |
| `PF-CHC-0053` | `ChubClient.catalogue` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Consulte le catalogue exécutable exposé par le back-office via 'CHUB.CATALOGUE.LIRE'. |
| `PF-CHC-0054` | `ChubClient.declencherTelechargement` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Déclenche l'enregistrement navigateur d'un fichier téléchargé via 'telecharger()'. |
| `PF-CHC-0055` | `ChubClient.rejouerFileHorsLigne` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | Rejoue dans l'ordre FIFO les mutations idempotentes stockées hors-ligne dans IndexedDB. |
| `PF-CHC-0056` | `ChubFileHorsLigneService.lister` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | () |
| `PF-CHC-0057` | `ChubFileHorsLigneService.rafraichirCompteur` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | () |
| `PF-CHC-0058` | `ChubFileHorsLigneService.retirer` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | (id: string) |
| `PF-CHC-0059` | `ChubFileHorsLigneService.vider` | Méthode publique TS | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | () |
| `PF-CHC-0060` | `ChubInterfaceService.activeApplication` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Déclaration d'application de l'interface active (repli sur le rôle ''standard'' si non chargée). |
| `PF-CHC-0061` | `ChubInterfaceService.apply` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | (data: Partial<ChubInterfaceState> ¦ null ¦ undefined) |
| `PF-CHC-0062` | `ChubInterfaceService.bandeOuverte` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Les bandes de l'accueil que l'administration a fermées : vues de test des middlewares, applications autonomes. |
| `PF-CHC-0063` | `ChubInterfaceService.load` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | () |
| `PF-CHC-0064` | `ChubInterfaceService.loadAndResolveSubPath` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Relit en direct le back-office puis résout un sous-chemin neutre sous '/forecast/**'. |
| `PF-CHC-0065` | `ChubInterfaceService.loadAndResolveUrl` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Relit en direct le paramètre back-office ('CHUB.INTERFACE.RESOUDRE') puis résout l'interface à charger. |
| `PF-CHC-0066` | `ChubInterfaceService.resolveSubPath` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Résout un sous-chemin neutre ('/forecast/<subPath>') vers la route propre de l'interface active. |
| `PF-CHC-0067` | `ChubInterfaceService.resolveTargetUrl` | Méthode publique TS | Client Front CHUB | `web/src/app/core/chub-interface.ts` | Calcule l'adresse d'entrée de l'interface active sélectionnée par le back-office. Si l'interface active est l'interface standard et qu… |
| `PF-CHC-0068` | `ChubClient` | Service / Store Angular | Client Front CHUB | `web/src/app/chub/chub-client.service.ts` | providedIn: root — — |
| `PF-CHC-0069` | `ChubFileHorsLigneService` | Service / Store Angular | Client Front CHUB | `web/src/app/chub/chub-file-hors-ligne.service.ts` | providedIn: root — — |
| `PF-CHC-0070` | `ChubInterfaceService` | Service / Store Angular | Client Front CHUB | `web/src/app/core/chub-interface.ts` | providedIn: root — — |
| `PF-CHC-0071` | `ChubDemande` | Type TS | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | — |
| `PF-CHC-0072` | `ChubEffet` | Type TS | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | Fichier généré automatiquement par 'scripts/generer-contrats-chub.mjs' depuis 'api/src/produit/chub-catalogue.mjs'. Ne pas éditer à la… |
| `PF-CHC-0073` | `ChubTransport` | Type TS | Client Front CHUB | `web/src/app/chub/chub-contrats.gen.ts` | — |

### 3.4 Client CHUB Node.js Serveur / Tests (`createChubClient`) (4)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHC-0074` | `createChubClient` | Fonction exportée | Partagé Contrats CHUB | `api/src/moteur/m_services/m_chub_client.mjs` | ({ base, catalogue = [], headers: defaultHeaders = {} }) — Construit un client HTTP CHUB contre une base URL donnée ('http://127.0.0.1:PORT… |
| `PF-CHC-0075` | `compilerCatalogue` | Fonction interne | Partagé Contrats CHUB | `api/src/moteur/m_services/m_chub_client.mjs` | (catalogue) |
| `PF-CHC-0076` | `estRouteCiblageAdmin` | Fonction interne | Partagé Contrats CHUB | `api/src/moteur/m_services/m_chub_client.mjs` | (path) |
| `PF-CHC-0077` | `extraireCookie` | Fonction interne | Partagé Contrats CHUB | `api/src/moteur/m_services/m_chub_client.mjs` | (res) |

### 3.5 Générateurs de Contrats, Schémas OpenAPI/JSON & SDK CHUB (22)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHC-0078` | `ForecastChubError` | Classe exportée | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | — |
| `PF-CHC-0079` | `CHUB_DEMANDES` | Constante / Contrat exporté | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | Object.freeze(${JSON.stringify(catalogue, null, 2)}); |
| `PF-CHC-0080` | `CHUB_PROTOCOL_VERSION` | Constante / Contrat exporté | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | Ne pas modifier à la main : régénérer par \'npm run chub:sdk\'. |
| `PF-CHC-0081` | `construireArtefactsSchemas` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-schemas-chub.mjs` | () |
| `PF-CHC-0082` | `construireContratsTs` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | () |
| `PF-CHC-0083` | `construireFichiersSdk` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | () |
| `PF-CHC-0084` | `construireInterfacesTs` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | () — Les interfaces de chaque application inscrite, dans l'ordre de leur numéro : la première s'ouvre par défaut. |
| `PF-CHC-0085` | `construireNaturesTs` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | () — Natures d'objet par préfixe d'identifiant, telles que chaque module les déclare (sans celles des applications autonomes). |
| `PF-CHC-0086` | `createForecastSdk` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | ({ baseUrl, headers: defaultHeaders = {}, fetch: fetchImpl = globalThis.fetch, userId: defaultUserId = null, cookie: defaultCookie = null }… |
| `PF-CHC-0087` | `ecrireSdk` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (sortie = DEFAULT_OUT) |
| `PF-CHC-0088` | `estDemandeLectureUtilisateur` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | (demande: string ¦ undefined ¦ null) — Retourne vrai si la demande CHUB est une lecture qui exige un profil utilisateur actif. |
| `PF-CHC-0089` | `estDemandeSansEcritureContrat` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | (demande: string) — Retourne vrai si la demande CHUB est garantie sans écriture (lecture, aperçu, flux, téléchargement). |
| `PF-CHC-0090` | `resoudreDemandeDepuisRoute` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | (…) — Traduit une cible dynamique \'{ method, url }\' (ex. replanification déclarative du Calendrier) en demande CHUB canonique + paramètre… |
| `PF-CHC-0091` | `verifierArtefactsSchemas` | Fonction exportée | Partagé Contrats CHUB | `scripts/generer-schemas-chub.mjs` | ({ bundle, openapi }) |
| `PF-CHC-0092` | `construireArbre` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (entries) — Construit un arbre ergonomique de méthodes à partir des codes 'CHUB.A.B.C'. |
| `PF-CHC-0093` | `emettreInterfaceArbre` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (node, indent = ' ') |
| `PF-CHC-0094` | `enCamel` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (segment) |
| `PF-CHC-0095` | `exigeUtilisateurLecture` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-contrats-chub.mjs` | (methode, route) |
| `PF-CHC-0096` | `extraireCookie` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (res) |
| `PF-CHC-0097` | `monterArbre` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (noeud, executer) |
| `PF-CHC-0098` | `typeEntreeTs` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (champsDemande) |
| `PF-CHC-0099` | `typeTsDeChub` | Fonction interne | Partagé Contrats CHUB | `scripts/generer-sdk-chub.mjs` | (spec) |
