---
titre: L’Outil Maître — Pilotage du Programme et des Outils d’Exploitation
courant: Outil Maître Pilotage Programme (PRG-00)
chapeau: Architecture complète de l’application principale PRG-00 (Pilotage_Programme_Core), de son Pool N2 #1 déjà livré et vérifié sur PostgreSQL 17, de sa posture d’orchestrateur maître, de son auto-suivi réflexif et de sa boucle ouverte aux agents IA.
image: une tour de contrôle composée de cinq middlewares N2 en étoile autour de la table EP_OUT_tool_states, qui pilote tous les outils d’exploitation autant qu’elle se pilote elle-même
pieces: `PRG-00`, `ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `EP_OUT_tool_states`, `CHUB.OPS.POOL.CAPACITES.LIRE`, `CHUB.OPS.EMETTRE`
---
## Triple vocation de l’outil maître `PRG-00`

L’application **`Pilotage_Programme_Core`** (`PRG-00`, groupe `grp_pilotage`, route `/programme`) n’est pas un tableau de bord temporaire destiné à disparaître une fois les outils créés. Elle est **l’organe directeur permanent** de la Plateforme Forecast d’Exploitation, avec une **triple vocation** :

1. **Gouverner le programme de création et d’évolution.** Gérer les programmes, chantiers, projets, tâches, chemins critiques SQL, charge, risques 5×5 (brut et résiduel), livrables documentaires et logiciels (`L0` à `L4`), preuves terrain, lacunes bloquantes (`PRG_gaps`), arbitrages ADR et la **Porte de promotion 8/8** vers la Documentation Officielle.
2. **Orchestrer et consolider l’ensemble des outils d’exploitation.** Offrir une vue 360° en direct sur les **5 familles d’outils** via la table pivot `EP_OUT_tool_states`, diffuser les directives Programme (jalons, gel `freezeActive`, fenêtres de maintenance, capacités attendues), déclencher automatiquement les réflexes de gouvernance, tickets et alerting, et ouvrir chaque outil depuis le **Portail central**.
3. **S’auto-piloter et intégrer les agents IA.** Suivre ses propres bugs, demandes d’évolution, arbitrages et indicateurs de maturité dans les mêmes tables (`PRG-00` est lui-même une ligne de `EP_OUT_tool_states`), et recevoir de manière normalisée les tickets, preuves et diagnostics émis par les **agents IA** chargés du développement et du débogage (`role: agent_ia`).

{{figure: outil-maitre-pool-n2-pivot | Anatomie de l’outil maître Pilotage_Programme_Core (PRG-00), de son Pool N2 #1 et de sa boucle IA. :: Les cinq middlewares N2 du Pool #1 forment un écosystème 360° déjà livré et prouvé sur PostgreSQL 17 (47/47 tests PASS), centré sur le pivot ops-etats-outils.}}

:::detail Clés Pivots `PF-*` (section)
`PRG_gaps` (`PF-J2M-0719`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Le Pool N2 #1 — Colonne vertébrale livrée et ouverte (`v1.1.0`)

Conformément au principe qu’une application N3 ne porte ni table métier propre ni calcul JavaScript, toute l’intelligence de `PRG-00` est portée par le **Pool N2 #1** (`6` middlewares `ops-*` dont le pont `ops-2iam` vers le Pivot Autonome `:3430`, complétés dans `MIDDLEWARES_EXPLOITATION_N2` par les `8` modules Forge `dev-*` = **`14` middlewares N2**, `98` demandes = `85 CHUB.OPS.*` + `13 CHUB.2IAM.*`), enregistrés dans l’ordre P6 strict sous `api/src/modules/exploitation/` :

| Ordre | Module N2 | Rôle P6 | Tables P2 (`26`) | Demandes CHUB (`85`) | Mission dans l’écosystème |
|---:|---|---|---|---:|---|
| `1` | **`ops-savoir`** | `transverse` | `PRG_kb_*`, `PRG_attachments`, `PRG_role_assignments`, `EP_OUT_tools`, `EP_NTF_*` (`7`) | `31` | RBAC 5 rôles, Base KB plein texte `tsvector` + diff, pièces jointes SHA-256, Portail outils, `Cmd+K`, alerting externe et introspection du Pool. |
| `2` | **`ops-etats-outils`** | `transverse` | `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history` (`3`) | `16` | **Pivot 360°** : zone d’échange centrale, contrat `48` `familyMetrics`, simulation / bascule `simule → reel`, directives descendantes, `3` SQL 360°. |
| `3` | **`ops-gouvernance`** | `metier` | `PRG_programs`, `PRG_streams`, `PRG_projects`, `PRG_project_tasks`, `PRG_risks`, `PRG_deliverables`, `PRG_sections`, `PRG_evidences`, `PRG_gaps`, `PRG_promotion_checks`, `PRG_decisions` (`11`) | `16` | Gouvernance de programme, Gantt & chemin critique SQL, charge, risques 5×5, livrables L0–L4, Porte 8/8, ADR et Comité. |
| `4` | **`ops-tickets`** | `metier` | `EP_TCK_tickets`, `EP_TCK_events` (`2`) | `12` | Tickets & incidents unifiés (`M_transitions`), SLA/MTTA/MTTR SQL, unification `EP_INC_tickets` et guichet universel `CHUB.OPS.EMETTRE`. |
| `5` | **`ops-mco`** | `metier` | `EP_MCO_tasks`, `EP_MCO_runs`, `EP_SUP_checks` (`3`) | `10` | Ordonnanceur cron autonome (`pg_try_advisory_lock`), exécution par liste blanche (`shell: false`) et contrôles de supervision live. |

### Ouverture du Pool N2 #1 comme socle commun n° 1

Le Pool N2 #1 est **ouvert sur l’extérieur** pour servir tous les futurs outils d’exploitation sans jamais avoir à le recoder (`shared/produit/pool-n2-exploitation.mjs`) :
- **Auto-découverte dynamique** via `CHUB.OPS.POOL.CAPACITES.LIRE` (liste les 5 modules, leurs 85 demandes, leurs 7 points d’extension P6 et les contrats en vigueur).
- **Client d’intégration léger** (`creerClientPoolN2`) permettant à tout futur module ou outil de consommer le Pool en mode intégré ou fédéré.
- **Points d’extension P6 prêts** : `opsRechercheFournisseurs` (`Cmd+K`), `opsSanteFournisseurs` (`PortalCardContract`), `onOpsEvent` (`RJSF-OPS-EVENT v1.0`) et `onToolStateChange` (réactions 360°).

:::detail Clés Pivots `PF-*` (section)
`shared/produit/pool-n2-exploitation.mjs` (`PF-J2S-0929`) ; `CHUB.OPS.POOL.CAPACITES.LIRE` (`PF-J2S-0093`) ; `creerClientPoolN2` (`PF-J2S-0969`) — Onglet(s) : `04d_J2_m_shell`.
:::

## Rôle des agents IA et garde-fous souverains

Un agent IA qui développe, teste ou dépanne un outil d’exploitation (ou `PRG-00` lui-même) interagit avec la Jambe 2 sous le rôle dédié **`agent_ia`** :
- **Autorisé** : émettre des bugs, évolutions, rapports d’exécution, preuves terrain et articles de connaissance via `CHUB.OPS.EMETTRE`, communiquer un état/blocage outil (`etats_outils.communiquer`) et consulter les contrats (`CONTRAT.LIRE`, `DIRECTIVES.LIRE`).
- **Interdit par RBAC (`403`)** : promouvoir seul un livrable ou une phase de cycle de vie (`etats_outils.piloter`), valider une Porte 8/8, lever un gel `freezeActive` ou modifier un arbitrage ADR souverain. **L’IA produit les faits et propose ; le responsable humain tranche et promeut.**

:::retenir
`PRG-00` + le Pool N2 #1 constituent déjà un **socle de pilotage complet, auto-suivi et vérifié sur PostgreSQL 17**. Tous les outils d’exploitation futurs viennent se greffer sur cet orchestrateur sans jamais en modifier le cœur.
:::

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.EMETTRE` (`PF-J2S-0026`) — Onglet(s) : `04d_J2_m_shell`.
:::
