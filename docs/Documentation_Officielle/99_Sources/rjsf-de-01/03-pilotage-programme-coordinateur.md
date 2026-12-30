---
titre: Pilotage Programme, application principale et auto-suivie
chapeau: Pourquoi l’outil de gestion du programme est la clé de voûte de toute la suite d’exploitation : il gouverne la construction des autres outils, coordonne leurs activités quotidiennes et suit son propre avancement.
image: la tour de contrôle de l’atelier qui planifie la fabrication des bancs d’essai, reçoit leurs alertes et tient aussi son propre carnet de maintenance
pieces: `PRG_programs`, `PRG_streams`, `PRG_projects`, `PRG_project_tasks`, `PRG_risks`, `PRG_deliverables`, `PRG_decisions`, `PRG_gaps`, `PRG_kb_articles`, `EP_OUT_tools`, `EP_TCK_tickets`, `EP_MCO_tasks`
---
## Une application principale à triple vocation

Dans la suite d’exploitation de RJS Forecast, toutes les applications ne jouent pas au même rang fonctionnel. L’application **`Pilotage_Programme_Core`** (inscrite sous `/programme`, identifiant Pré-V1 `PRG-00`) est l’**application principale** de toute la deuxième jambe. Elle ne disparaîtra pas une fois le premier corpus documentaire livré : c’est un produit durable qui valorise directement la plateforme Forecast et remplit simultanément trois missions :

1. **Gouverner la constitution des outils et du corpus.** Organiser les vagues (`V0`–`V5`), les projets, les tâches/jalons pondérés, le calcul SQL du chemin critique, la matrice de risques 5×5, les arbitrages d’architecture (ADR) et la montée en maturité des livrables (`L0` Ébauche → `L4` Promu Officiel) jusqu’à la Porte bloquante 8/8.
2. **Coordonner les activités réalisées à travers tous les autres outils.** Servir de portail central classé par familles (lancement 1-clic de chaque outil, contrôle SHA-256 des spécifications), porter l’ordonnanceur MCO, centraliser les tickets/incidents et capitaliser les solutions dans la Base de Connaissance vivante (KB).
3. **Se suivre elle-même en boucle fermée (`self-hosting`).** L’outil recense ses propres lacunes (`PRG_gaps`, onglet *Auto-évolution P0*), suit la couverture de ses 9 blocs fonctionnels (41 acquis Pré-V1 vs 43 évolutions cibles V1/V2) et **ouvre des tickets sur ses propres bugs à corriger et ses propres évolutions demandées**, qu’il suit exactement comme ceux de n’importe quel autre outil.

{{figure: boucle-pilotage-programme | Les trois boucles de Pilotage_Programme_Core. :: L’application principale unifie la gestion de projet (constitution), la coordination quotidienne des outils spécialisés et l’auto-suivi réflexif de sa propre montée en maturité.}}

:::detail Clés Pivots `PF-*` (section)
`PRG_gaps` (`PF-J2M-0719`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Périmètre fonctionnel complet : les neuf blocs (`FP-01` à `FP-09`)

L’audit exhaustif consigné dans le classeur compagnon `01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx` découpe le périmètre complet de `Pilotage_Programme_Core` en **9 fonctionnalités principales** totalisant **84 fonctionnalités secondaires** (**41 présentes et effectives** en Pré-V1, **43 identifiées comme utiles** pour la cible V1/V2, soit **49 %** de couverture actuelle) :

| ID | Fonctionnalité principale | Écran(s) `/programme/*` | Eff. | À aj. | Priorité vers la vraie V1 |
|---|---|---|---:|---:|---|
| `FP-01` | Cockpit Exécutif & Multi-Programmes | `/programme` | 8 | 5 | Export comité PDF/XLSX, tendances burn-up, clôture programme, templates. |
| `FP-02` | Portefeuille Projets, Vagues, Tâches & Chemin Critique | `/projets`, `/projets/:id` | 6 | 7 | Diagramme de Gantt SVG interactif, suivi charge/budget, journal d’audit projet, drag-and-drop. |
| `FP-03` | Gouvernance Documentaire, Livrables L0–L4 & Porte 8/8 | `/gouvernance` | 5 | 4 | Pièces jointes sur preuves (SHA-256), visionneuse PDF intégrée, circuit de promotion officielle. |
| `FP-04` | Gestion des Risques Programme & Projet (Matrice 5×5) | `/gouvernance`, `/projets/:id` | 2 | 4 | Double cotation brut vs résiduel, escalade 1-clic risque → ticket, lien mitigation → tâches. |
| `FP-05` | Décisions, Arbitrages & Traçabilité (ADR) | `/gouvernance`, `/programme` | 2 | 3 | Comparateur multi-options A/B/C, liaison objets impactés, export ADR Markdown. |
| `FP-06` | Ordonnanceur MCO, Calendrier & Sondes Live | `/exploitation` | 5 | 5 | Vrai démon cron serveur autonome (`pg_try_advisory_lock`), alerting externe, fenêtres maintenance. |
| `FP-07` | Gestion des Tickets, Incidents & Workflow SQL | `/tickets` | 4 | 5 | Unification complète avec `/exploitation/incidents`, compteurs SLA/MTTR, assignation & pièces jointes. |
| `FP-08` | Base de Connaissance Vivante (KB) & Capitalisation | `/connaissance` | 4 | 5 | Recherche plein texte SQL `tsvector`, historique révisions + diff, suggestion auto sur ticket. |
| `FP-09` | Portail Central des Outils & Cadre Transversal | `/portail`, cadre global | 5 | 5 | Recherche globale `Cmd+K`, santé live sur chaque carte outil, RBAC fin 4 rôles, notifications. |
| **Total** | **Ensemble `Pilotage_Programme_Core`** | **1 cadre + 8 pages** | **41** | **43** | **49 % effectif en Pré-V1 → 100 % structuré dans les lots V1/V2.** |

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.
:::

## Architecture de l’information propre (5 rubriques, 8 pages)

Un principe ergonomique strict a été acté : `Pilotage_Programme_Core` reprend la **grammaire visuelle** de *Mon projet de vie* (volet gauche numéroté, bandeau supérieur teinté, contenu en deux temps *État des lieux* / *Agir*, boîte à outils droite), mais possède **100 % sa propre navigation et ses propres pages** :

1. **Rubrique 1 · Cockpit (`PG-01` · `/programme`)** — Sélecteur multi-programmes, 6 KPIs SQL cliquables, feuille de route V0–V5, top 6 chemin critique, santé des 2 moteurs, dernière nuit, tickets récents et arbitrages pendants.
2. **Rubrique 2 · Projets (`PG-02` · `/programme/projets` et `PG-03` · `/programme/projets/:id`)** — Trois vues commutables (Liste, Kanban, Frise Vagues — demain 4e vue Gantt) et Fiche Projet dédiée avec jauge SQL pondérée, tâches/jalons, livrables, risques et décisions.
3. **Rubrique 3 · Gouvernance (`PG-04` · `/programme/gouvernance`)** — Six onglets dédiés aux livrables L0–L4 (sections, preuves terrain, Porte 8/8), projets, arbitrages, lacunes, auto-évolution P0 et matrice thermique Risques 5×5.
4. **Rubrique 4 · Opérations (`PG-05` · `/programme/exploitation`, `PG-06` · `/programme/tickets`, `PG-07` · `/programme/connaissance`)** — Le trépied opérationnel permanent : prévenir par l’ordonnanceur MCO, traiter par les tickets verrouillés en SQL (`M_transitions`), apprendre par la Base KB Markdown.
5. **Rubrique 5 · Portail Outils (`PG-08` · `/programme/portail`)** — Hub central de lancement 1-clic de tous les outils de la Jambe 2 répartis dans les familles `Maintenance`, `MCO` et `Supervision_Et_Monitoring`, avec contrôle live SHA-256 contre `docs/Documentation_Outils/manifeste-outils.json` et tiroir Fiche Spécification. Conformément à la règle d’étanchéité par jambe, ce portail couvre exclusivement la suite d’exploitation tournant sur le Moteur `#2`.

:::exemple Boucle d’auto-suivi sur Pilotage_Programme_Core lui-même
Lorsqu’un développeur ou un agent IA constate que la vue `/programme/projets` ne dispose pas encore du diagramme de Gantt (`FP-02.A01`), ou qu’une régression apparaît sur un filtre de `/programme/tickets`, la demande est enregistrée directement dans `Pilotage_Programme_Core` avec pour cible `Pilotage_Programme_Core`. Le ticket suit le même workflow SQL (`ouvert` → `en_cours` → `resolu` → `clos`), se rattache au projet `LOT-V1-01` et, une fois livré avec ses tests CI, alimente automatiquement une preuve terrain et fait progresser le taux de couverture du programme.
:::

:::retenir
`Pilotage_Programme_Core` n’est pas un tableau de bord passif : c’est le système nerveux qui fabrique, coordonne, dépanne et fait évoluer toute la suite d’exploitation — y compris lui-même.
:::

:::detail
Cartographie exhaustive des 84 fonctionnalités et des 9 écrans : `docs/Documentation_Exploitation/01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx`. Code Pré-V1 actuel : `api/src/modules/programme/` (`59` demandes `CHUB.PRG.*`, `18` tables, `7` fonctions SQL) et `web/src/app/programme/`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_transitions` (`PF-J2M-0668`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::
