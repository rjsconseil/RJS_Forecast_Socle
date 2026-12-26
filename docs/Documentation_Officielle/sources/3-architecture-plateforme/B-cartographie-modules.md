---
titre: Cartographie des 14 modules serveur
chapeau: Inventaire complet des modules assemblés dans api/src/modules/index.mjs, classés par niveau architectural.
---
| Niveau | Module (`id`) | Emplacement | Rôle principal |
|---|---|---|---|
| **N0** | `users` | `api/src/modules/users/` | Profils, inscription, authentification, sessions et mots de passe. |
| **N0** | `administration` | `api/src/modules/administration/` | Paramètres `REG_*`, pages `/admin/<Module>`, interfaces CHUB, signatures, groupes, carte des réglages et état de la nuit. |
| **N0** | `object-management` | `api/src/moteur/m_objets/m_inspecteur.mjs` | Inventaire, graphe des relations, reçus, journal, diagnostics et exports CSV/ZIP. |
| **N1** | `core` | `api/src/modules/core/` | Noyau neutre de projets (`MP_projects`) et de tâches (`MP_tasks`). |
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
