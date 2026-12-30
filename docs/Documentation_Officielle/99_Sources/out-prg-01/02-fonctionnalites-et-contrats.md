---
titre: Périmètre fonctionnel et contrats CHUB
chapeau: Les 8 vues opérationnelles de OUT-PRG-01 et les 5 middlewares N2 qui en garantissent la réutilisabilité.
pieces: CHUB.PRG.*, CHUB.OPS.ETATS_OUTILS.*, CHUB.OPS.GOUVERNANCE.*, CHUB.OPS.TICKETS.*, CHUB.OPS.MCO.*
---
## Les 8 écrans de l’habitacle `OUT-PRG-01`

L’application reprend la grammaire ergonomique éprouvée de *Mon projet de vie* (navigation latérale gauche, barre contextuelle, rail d’outils droit rétractable) tout en conservant sa **propre architecture de l’information** :

| # | Vue UI (`/programme/...`) | Capacités principales | Source N2 principale |
| --- | --- | --- | --- |
| 1 | **Tableau de bord** | Avancement global, météo par famille, alertes SLA, synthèse 360° pivot, santé live | `ops-gouvernance`, `ops-etats-outils` |
| 2 | **Programmes & Projets** | Cycle formel (`actif → cloture → archive`), fiche projet, audit complet, budget `j2::` | `ops-gouvernance`, `financement` |
| 3 | **Tâches, Kanban & Gantt** | Planification, replanification Gantt, vue charge par responsable, dépendances | `ops-gouvernance` |
| 4 | **Livrables & Promotion** | Porte bloquante `C1..C8`, synchro empreintes SHA-256 disque, preuves et lacunes | `ops-gouvernance`, `ops-savoir` |
| 5 | **Risques & Décisions ADR** | Matrice criticité, plans de mitigation, registre ADR avec remplacement formel (`remplacee`) | `ops-gouvernance` |
| 6 | **Tickets & Incidents** | Unification tickets + incidents MCO, calcul SLA, commentaires, liaison incident ↔ KB | `ops-tickets` |
| 7 | **Base de Connaissance (KB)** | Articles structurés, recherche plein texte, historique de révisions, diff et restauration | `ops-savoir` |
| 8 | **Portail Outils & MCO** | Carte des 4 familles, lancement direct des outils, ordonnanceur Cron et supervision live | `ops-etats-outils`, `ops-mco` |

:::detail Clés Pivots `PF-*` (section)
`ops-gouvernance` (`PF-J2N-0241`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `financement` (`PF-J2N-0692`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Contrats CHUB exposés (`148` demandes disponibles)

Toutes les interactions passent sans exception par le Goulet **CHUB #2** :

- **`63` demandes `CHUB.PRG.*`** : façade d’application N3 pour les 8 vues de `OUT-PRG-01` (lecture consolidée, création/édition de programmes, projets, tâches, livrables, tickets, articles KB, export comité et portail).
- **`85` demandes `CHUB.OPS.*` (Pool N2 #1)** : consommables directement par `OUT-PRG-01`, par toute autre application N3 de la Jambe 2, par la CLI ou par un agent IA autorisé :
  - `ops-savoir` (`31` demandes) : capacités du pool, recherche transverse, KB + révisions/diff, pièces jointes, catalogue familles, RBAC, canaux de notifications ;
  - `ops-etats-outils` (`16` demandes) : contrat pivot, vue 360°, familles, historique, capacités, communication, pilotage, simulation, directives, battement, blocages ;
  - `ops-gouvernance` (`16` demandes) : programmes, projets, audit, Gantt, charge, livrables, preuves, lacunes, analyse risques, ADR, export comité ;
  - `ops-tickets` (`12` demandes) : émission normalisée `CHUB.OPS.EMETTRE`, SLA, vue unifiée, synchronisation incidents, cycle ticket, capitalisation KB ;
  - `ops-mco` (`10` demandes) : statut/tick/pilotage de l’ordonnanceur Cron, exécution liste blanche (`execFile`, zéro shell libre) et captures supervision.

:::detail Clés Pivots `PF-*` (section)
`ops-savoir` (`PF-J2N-0163`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `ops-mco` (`PF-J2N-0367`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`.
:::
