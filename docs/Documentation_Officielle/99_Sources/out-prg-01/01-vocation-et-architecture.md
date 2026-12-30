---
titre: Vocation et architecture de OUT-PRG-01
chapeau: Un poste de commandement souverain sur la Jambe 2, adossé au Pool N2 #1 et isolé de la Jambe 1.
image: De l’habitacle Angular Cadre 1 MPV jusqu’à PostgreSQL 17 ("Program" + "Operations") en passant par CHUB #2.
pieces: programme, ops-savoir, ops-etats-outils, ops-gouvernance, ops-tickets, ops-mco, EXP_tool_states
---
## Raison d’être de l’outil maître (Famille 0)

**OUT-PRG-01 (`Pilotage Programme`)** remplit simultanément trois missions durables sur la Plateforme RJS Forecast V2.0 :

1. **Piloter le cycle de vie des programmes et livrables** : organiser les programmes, projets, tâches (Kanban et Gantt), risques, lacunes, décisions ADR et preuves de promotion vers la documentation officielle.
2. **Orchestrer et superviser l’ensemble des familles d’outils** : lire en temps réel l’état consolidé de chaque outil d’exploitation dans la table pivot `EXP_tool_states`, émettre des directives et ouvrir en un clic l’interface de n’importe quel outil depuis le portail unifié (`/programme/portail`).
3. **Centraliser les incidents, tickets et la Base de Connaissance (KB)** : recueillir les anomalies émises par les humains, les outils ou les agents IA (`CHUB.OPS.EMETTRE`) — y compris les propres bugs et évolutions de `OUT-PRG-01` — et capitaliser chaque résolution en article KB versionné.

:::detail Clés Pivots `PF-*` (section)
`EXP_tool_states` (`PF-J2M-0713`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Architecture technique sur la Jambe 2

`OUT-PRG-01` est l’application N3 `programme` (`PRG-00`) montée exclusivement sur l’instance **CHUB #2** (Jambe 2, port `3420`). Elle repose intégralement sur le **Pool N2 #1** (5 middlewares conformes à `P6` : 2 transverses et 3 métier) sans aucune dépendance vers les applications de la Jambe 1.

{{figure: architecturePrg | Architecture complète de OUT-PRG-01 :: L’application N3 `programme` orchestre les 5 middlewares du Pool N2 #1 derrière CHUB #2 et consolide les retours des familles dans la table pivot `EXP_tool_states`.}}

| Couche | Composants | Responsabilité exacte |
| --- | --- | --- |
| **Interface UI** | `web/src/app/programme/` + `suite-cadre/` | Habitacle `Cadre 1` au style visuel MPV (navigation propre, volet gauche, rail d’outils droit, 0 texte en dur) |
| **Goulet CHUB #2** | `serveur-jambe2.mjs` · `63 CHUB.PRG.*` + `85 CHUB.OPS.*` | Authentification SSO zéro-secret, validation JSON Schema, idempotence et SSE temps réel |
| **Application N3** | `api/src/modules/programme/` | Assemblage des 8 écrans de pilotage, sans duplication de la logique métier N2 |
| **Pool N2 #1** | `ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco` | Services réutilisables, RBAC, pièces jointes, KB, pivot 360°, Gantt/charge, tickets/SLA, ordonnanceur Cron |
| **PostgreSQL 17** | `"Program"` (`PRG_*`) + `"Operations"` (`EXP_*`) | Intégrité relationnelle, triggers d’états `M_transitions` (`SQLSTATE 23514`), verrou distribué `pg_try_advisory_lock` |

:::detail Clés Pivots `PF-*` (section)
`programme` (`PF-J2A-0243`) ; `EXP_tool_states` (`PF-J2M-0713`) ; `serveur-jambe2.mjs` (`PF-J2I-0001`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `04a_J2_CHUB_Instance_SSO`.
:::
