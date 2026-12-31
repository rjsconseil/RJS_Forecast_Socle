---
titre: Cartographie des 14 modules serveur
chapeau: Inventaire complet des modules assemblés dans api/src/modules/index.mjs, classés par niveau architectural.
---
| Niveau | Module (`id`) | Emplacement | Rôle principal |
|---|---|---|---|
| **N0** | `users` | `api/src/modules/users/` | Profils, inscription, authentification, sessions et mots de passe. |
| **N0** | `administration` | `api/src/modules/administration/` | Paramètres `REG_*`, pages `/admin/<Module>`, interfaces CHUB, signatures, groupes, carte des réglages et état de la nuit. |
| **N0** | `object-management` | `m_moteur/api/m_objects/m_inspector.mjs` | Inventaire, graphe des relations, reçus, journal, diagnostics et exports CSV/ZIP. |
| **N1** | `core` | `api/src/modules/core/` | Noyau neutre de projets (`MP_core_projects`) et de tâches (`MP_tasks`). |
| **N2** | `cycle` | `api/src/modules/cycle/` | Cadence, ouverture, clôture et instantanés de cycles (`CL_*`). |
| **N2** | `calendar` | `api/src/modules/calendar/` | Projection calendaire transverse configurable par page (`calendrier.<id>`). |
| **N2** | `navigation` | `api/src/modules/navigation/` | Atelier de configuration dynamique du système de navigation. |
| **N2** | `financement` | `api/src/modules/financement/` | Relais N2 mince vers le Moteur de Financement `F_` (schéma `"Financement"`). |
| **N2** | `budget` | `api/src/modules/budget/` | Revenus, dépenses, récurrences, plafonds, postes, import CSV/OFX (`MB_*`, `MQ_*`). |
| **N2** | `patrimoine` | `api/src/modules/patrimoine/` | Stocks, capitalisations, actifs dépréciables/appréciables, objectifs datés (`PT_*`). |
| **N2** | `applications` | `api/src/modules/applications/` | Hébergement et cycle de vie des 5 espaces autonomes `AA_*`. |
| **N3** | `mon-projet-de-vie` | `api/src/modules/mon-projet-de-vie/` | Application N3 standard (91 routes) : pilotage personnel quotidien, projets, patrimoine et bilans. |
| **N3** | `famille` | `api/src/modules/famille/` | Application N3 collaborative (72 routes) : foyer multi-utilisateurs, clés, projets et votes. |
| **N3** | `financer` | `api/src/modules/financer/` | Application N3 cockpit du Moteur de Financement `F_` (5 routes). |

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J1N-0001`) ; `administration` (`PF-J1N-0045`) ; `m_moteur/api/m_objects/m_inspector.mjs` (`PF-J1M-0001`) ; `core` (`PF-J1N-0167`) ; `MP_tasks` (`PF-J1M-0661`) ; `cycle` (`PF-J1N-0227`) ; `calendar` (`PF-J1N-0276`) ; `navigation` (`PF-J1N-0292`) ; *+6 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03c_J1_Socle_N0_N2`, `03e_J1_Moteur1_public`.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J1I-0001..PF-J1I-0001` | **Jambe 1 · Instance CHUB #1 (serveur-jambe1.mj…** | `03a_J1_CHUB_Instance` |
| `PF-J1A-0001..PF-J1A-2309` | **Jambe 1 · Applications N3 de Démonstration (G…** | `03b_J1_Apps_N3_Demo` |
| `PF-J1N-0001..PF-J1N-0796` | **Jambe 1 · Socle N0–N2 & Middlewares N2 Histor…** | `03c_J1_Socle_N0_N2` |
| `PF-J1S-0001..PF-J1S-0803` | **Jambe 1 · Enveloppe m_shell (Bootstrap, Régla…** | `03d_J1_m_shell` |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (M_ #1 · Schéma PostgreSQL…** | `03e_J1_Moteur1_public` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-J1M-0604` | `M_procedures` | `03e_J1_Moteur1_public` |
| `PF-J1M-0605` | `M_settings` | `03e_J1_Moteur1_public` |
| `PF-J1M-0614` | `REG_parameters` | `03e_J1_Moteur1_public` |
| `PF-J1N-0337` | `financement` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0331` | `10-financement-fn.sql` | `03c_J1_Socle_N0_N2` |
| `PF-GOU-0006` | `scripts/controle-moteur.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-J1S-0006` | `api/src/modules/index.mjs` | `03d_J1_m_shell` |
| `PF-J1N-0001` | `users` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0045` | `administration` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0167` | `core` | `03c_J1_Socle_N0_N2` |
| `PF-J1M-0661` | `MP_tasks` | `03e_J1_Moteur1_public` |
| `PF-J1N-0227` | `cycle` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0276` | `calendar` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0292` | `navigation` | `03c_J1_Socle_N0_N2` |
| `PF-J1N-0573` | `budget` | `03c_J1_Socle_N0_N2` |
| `PF-J1A-0295` | `patrimoine` | `03b_J1_Apps_N3_Demo` |
| `PF-J1A-0305` | `mon-projet-de-vie` | `03b_J1_Apps_N3_Demo` |
| `PF-J1A-1462` | `famille` | `03b_J1_Apps_N3_Demo` |
| `PF-J1A-2240` | `financer` | `03b_J1_Apps_N3_Demo` |
| `PF-J1S-0803` | `shared/sections.json` | `03d_J1_m_shell` |
| `PF-J1M-0598` | `M_readings` | `03e_J1_Moteur1_public` |
| `PF-GOU-0001` | `scripts/controle-acces.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0004` | `scripts/controle-etats.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-J1M-0576` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J1M-0577` | `M_app_signatures` | `03e_J1_Moteur1_public` |
| *+49 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
