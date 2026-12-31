---
titre: Stratification serveur N0 à N3 et cinq sections métier
chapeau: Comment les 14 modules du serveur s'empilent en quatre niveaux sans jamais inverser le sens des dépendances, et comment les cinq sections métier structurent le domaine.
pieces: `M_tables`, `M_procedures`, `M_readings`, `M_transitions`
---
## La hiérarchie stricte des quatre niveaux

Au-dessus de l'enveloppe moteur `m_shell` (niveau `N-1`), le back-office assemble **14 modules** ordonnés en quatre niveaux (`api/src/modules/index.mjs`). Un module ne peut consommer que des services de niveau strictement inférieur ou de même niveau explicitement autorisé :

| Niveau | Rôle | Modules inscrits |
|---|---|---|
| **N0 · Socle transverse** | Identité, administration, réglages et inspection d'objets | `users`, `administration`, `object-management` |
| **N1 · Noyau métier générique** | Projets et tâches neutres, sans logique financière | `core` (`MP_core_projects`, `MP_tasks`) |
| **N2 · Middlewares métier & transverses** | Services spécialisés exposés aux applications | `cycle`, `calendar`, `navigation`, `financement` (relais `F_`), `budget`, `patrimoine`, `applications` (`AA_*`) |
| **N3 · Applications souveraines** | Parcours applicatifs complets inscrits par fiche JSON | `mon-projet-de-vie`, `famille`, `financer` |

{{figure: couches-n0-n3-dependances | Stratification N0 à N3, sens unique des dépendances et verrous hors modules. :: Les modules N2 servent les applications N3 sans jamais les nommer ; les appels N3 ↔ N3 sont encadrés par M_app_groups.}}

:::detail Clés Pivots `PF-*` (section)
`api/src/modules/index.mjs` (`PF-J1S-0006`) ; `users` (`PF-J1N-0001`) ; `administration` (`PF-J1N-0045`) ; `core` (`PF-J1N-0167`) ; `MP_tasks` (`PF-J1M-0661`) ; `cycle` (`PF-J1N-0227`) ; `calendar` (`PF-J1N-0276`) ; `navigation` (`PF-J1N-0292`) ; *+6 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03d_J1_m_shell`, `03c_J1_Socle_N0_N2`, `03e_J1_Moteur1_public`.
:::

## Les cinq sections métier et quatre zones techniques

Le catalogue `shared/sections.json` organise les tables et procédures de calcul en **cinq sections métier souveraines** (héritées du cycle complet d'un projet de vie) et **quatre zones techniques** (`technique: true`) :

- **Sections métier** : `MQ_` (Mon quotidien), `MP_` (Mes projets), `MB_` (Mon budget), `PT_` (Mon patrimoine), `CL_` (Cycles et clôtures).
- **Zones techniques** : `M_` (Moteur du site), `FN_` (interface historique et ponts Financement), `REG_` (Réglages et cartographie), `SY_` (Reçus d'idempotence et infrastructure système).
- **Espaces dédiés** : `FB_` (tables et 24 procédures de Budget Famille) et `AA_*` (tables des 5 applications autonomes hors socle, dont 18 tables `AA_MP_*`).

:::detail Clés Pivots `PF-*` (section)
`shared/sections.json` (`PF-J1S-0803`) — Onglet(s) : `03d_J1_m_shell`.
:::

## Zéro contournement des services propriétaires

Un module n'écrit jamais directement dans les tables d'un autre module. Toutes les mutations passent par Object Management ({{MR-01 § 17}}) ou par le service propriétaire, sous transaction unique. De même, les lectures s'effectuent exclusivement via les **76 lectures nommées** (`M_readings`) adossées aux **84 procédures de calcul** (`M_procedures`), avec `0` lecture directe hors procédure (`npm run controle:procedures -- --verifier`).

:::retenir
Les 14 modules forment un graphe acyclique contrôlé au démarrage par le registre et vérifié statiquement en CI : aucun middleware N2 ne sait quelle application N3 l'appelle, sauf par sa signature résolue en base.
:::

:::detail
Registre et ordre de chargement : `api/src/modules/index.mjs`, `shared/sections.json`, `api/test/architecture-isolation.test.mjs`, `scripts/controle-acces.mjs`, `scripts/controle-etats.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_readings` (`PF-J1M-0598`) ; `M_procedures` (`PF-J1M-0604`) ; `api/src/modules/index.mjs` (`PF-J1S-0006`) ; `shared/sections.json` (`PF-J1S-0803`) ; `scripts/controle-acces.mjs` (`PF-GOU-0001`) ; `scripts/controle-etats.mjs` (`PF-GOU-0004`) — Onglet(s) : `03e_J1_Moteur1_public`, `03d_J1_m_shell`, `05_Gouvernance_CI_Liv`.
:::
