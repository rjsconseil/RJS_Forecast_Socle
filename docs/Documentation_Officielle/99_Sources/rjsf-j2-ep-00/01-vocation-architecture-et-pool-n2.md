---
titre: Vocation, architecture N3 et Pool N2 #1
courant: Architecture N3 & Pool N2 #1
chapeau: L’application N3 `programme` (`PRG-00`) est le poste de commandement souverain de la Jambe 2 : une façade mince de 63 demandes `CHUB.PRG.*` adossée aux 5 middlewares réutilisables du Pool N2 #1 (85 demandes `CHUB.OPS.*`).
image: un poste de commandement N3 mince alimenté par 5 middlewares N2 derrière le goulet CHUB #2
pieces: `programme`, `ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `CHUB.PRG.*`, `CHUB.OPS.*`
---
## Quatre missions de l’outil maître (`PRG-00`)

Au sommet de la Suite d’Outils d’Exploitation (Famille 0), **`RJSF-J2-EP-00`** assure quatre responsabilités complémentaires sans jamais empiéter sur le périmètre métier scellé de la Jambe 1 :

1. **Gouverner le portefeuille Programme & Projets (`PRG_*`)** : structurer les programmes, chantiers/vagues, projets, tâches Kanban/Gantt, charges horaires, risques 5×5 brut et résiduel, livrables documentaires ou applicatifs, preuves terrain, lacunes, porte de promotion bloquante 8/8 (`C1..C8`) et arbitrages ADR.
2. **Opérer le centre de Ticketing unifié de la Jambe 2 (`EP_TCK_*`)** : centraliser tous les bugs, incidents, alertes MCO/Supervision et demandes d’évolution émis par les humains, les outils d’exploitation ou les agents IA / `2IAM` — y compris pour les propres défauts et évolutions de `PRG-00` — jusqu’à résolution SLA et capitalisation en Base de Connaissance.
3. **Orchestrer le Pivot 360° et le Portail des Outils (`EP_OUT_*`)** : consolider en temps réel l’état, la santé, les capacités et les **48 `familyMetrics`** de toutes les familles d’outils, publier les directives descendantes (gel, fenêtres de maintenance) et ouvrir n’importe quel outil en un clic.
4. **Exécuter le MCO planifié et capitaliser le savoir (`EP_MCO_*`, `PRG_kb_*`)** : ordonnancer les tâches d’exploitation réelles via une liste blanche fermée (`execFile`, zéro shell libre) sous verrou consultatif PostgreSQL, puis ancrer chaque retour d’expérience dans une Base de Connaissance versionnée et indexée plein texte.

## Architecture en couches sur `CHUB #2` (Jambe 2)

L’application N3 **`programme`** (`api/src/modules/programme/`, signature `sig:app:programme`) tourne exclusivement sur l’instance dédiée **`CHUB #2`** (port `3420`, projeteur SSO zéro-secret). Elle est volontairement **mince** : elle ne possède **aucune table propre** (100 % des tables appartiennent en P2 aux middlewares du Pool N2 #1) et **aucun calcul métier en JavaScript** (100 % des indicateurs sont calculés dans PostgreSQL 17 par les procédures `FUNC_PRG_*` et `FUNC_EP_*`).

{{figure: architectureProgrammePoolN2 | Architecture complète de RJSF-J2-EP-00 sur la Jambe 2 :: L’application N3 mince `programme` (63 `CHUB.PRG.*`) orchestre les 5 middlewares du Pool N2 #1 (85 `CHUB.OPS.*`) au-dessus des schémas `"Program"`, `"Operations"` et de l’unique Moteur de Financement `"Financement"` (`j2::`).}}

### Les 8 écrans de l’habitacle `Cadre 1` MPV (`/programme`)

L’interface Angular (`web/src/app/programme/` + `suite-cadre/`) reprend la grammaire visuelle éprouvée de *Mon projet de vie* (barre latérale gauche, en-tête contextuel, rail d’outils droit escamotable, recherche globale `Cmd+K`, zéro libellé en dur via `RJSF Texte Management`), tout en conservant sa propre architecture d’information :

| # | Vue `/programme/...` | Rôle opérationnel | Middlewares N2 consommés |
| :---: | :--- | :--- | :--- |
| 1 | **Cockpit exécutif** | Avancement global, météo des familles, alertes SLA, synthèse 360°, santé processus | `ops-gouvernance`, `ops-etats-outils`, `ops-mco` |
| 2 | **Programmes & Projets** | Cycle programme (`actif → archive`), fiches projet, audit chronologique, budget `j2::` | `ops-gouvernance`, `financement` |
| 3 | **Tâches, Kanban & Gantt** | Tableau Kanban, Gantt SQL, replanification, charge horaire et surcharge par projet | `ops-gouvernance` |
| 4 | **Livrables & Porte 8/8** | Maturité `/10`, critères bloquants `C1..C8`, synchro SHA-256 disque, preuves & lacunes | `ops-gouvernance`, `ops-savoir` |
| 5 | **Risques & Arbitrages ADR** | Matrice 5×5 brut vs résiduel, escalade risque → ticket, registre ADR (`remplacee`) | `ops-gouvernance`, `ops-tickets` |
| 6 | **Tickets & Incidents** | Centre de ticketing unifié `TCK-* ↔ INC-*`, SLA `P1–P4`, tiroir `RJSF-OPS-EVENT` | `ops-tickets`, `ops-savoir` |
| 7 | **Base de Connaissance** | Recherche plein texte `ts_headline`, révisions LCS, diff, restauration et export | `ops-savoir` |
| 8 | **Portail Outils & MCO** | Carte des familles, lancement direct, pivot 360°, ordonnanceur Cron et supervision | `ops-etats-outils`, `ops-mco`, `ops-savoir` |

## Le Pool N2 #1 (`5` middlewares · `85 CHUB.OPS.*`)

Conformément à la règle **P6** de la plateforme (middlewares `transverse` en socle, middlewares `metier` mutuellement indépendants), les services d’exploitation sont portés par le **Pool N2 #1**, enregistré exclusivement dans `api/src/modules/exploitation/index.mjs` (jamais dans `api/src/modules/index.mjs`, scellé par `controle:gel-jambe1`) :

| Middleware N2 | Rôle P6 | Demandes `CHUB.OPS.*` | Périmètre de propriété P2 |
| :--- | :--- | :---: | :--- |
| **`ops-savoir`** | `transverse` | `31` | KB + révisions/diff, recherche globale `Cmd+K`, pièces jointes SHA-256, RBAC 5 rôles, portail `EP_OUT_tools`, canaux & logs `EP_NTF_*` |
| **`ops-etats-outils`** | `transverse` | `16` | Zone d’échange Pivot 360° (`EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`), contrat 48 `familyMetrics`, directives, simulation |
| **`ops-gouvernance`** | `metier` | `16` | Programmes, vagues, projets, Gantt, charge, livrables, sections, preuves, lacunes, porte `C1..C8`, risques brut/résiduel, ADR et export comité |
| **`ops-tickets`** | `metier` | `12` | Ticketing unifié `EP_TCK_tickets`/`EP_TCK_events`, bus `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`), SLA `P1–P4`, sync `EP_INC_tickets`, capitalisation KB |
| **`ops-mco`** | `metier` | `10` | Ordonnanceur Cron autonome (`pg_try_advisory_lock`), exécuteur réel liste blanche (`7` commandes `npm`), `EP_MCO_tasks`/`EP_MCO_runs` et `EP_SUP_checks` |

### Répartition complète des `148` demandes CHUB exposées

- **`63` demandes `CHUB.PRG.*`** (`api/src/modules/programme/demandes.mjs`, routes `/api/programme/*`) :
  - `3` cockpit, initialisation et synchro corpus (`COCKPIT.LIRE`, `EXPLOITATION.INITIALISER`, `CORPUS.SYNCHRONISER`) ;
  - `38` gouvernance programme, vagues, projets, budget/enveloppe `j2::`, tâches, risques, livrables, sections, preuves, porte `C1..C8`, auto-évolution, lacunes et décisions ADR ;
  - `6` ticketing (`TICKETS.*`, dont `CAPITALISER_KB`) et `5` Base de Connaissance (`KB.*`) ;
  - `7` ordonnanceur MCO et supervision (`MCO.*`, `SUPERVISION.*`) ;
  - `4` portail des outils et synchronisation du manifeste (`OUTILS.*`).
- **`85` demandes `CHUB.OPS.*`** (`api/src/modules/exploitation/index.mjs`, routes `/api/ops/*`, `exposition: 'mw-n2'`) : consommables non seulement par `programme`, mais aussi directement par **toute autre application N3 de la Jambe 2** (via `declarerDependancesPoolN2()`), par la CLI d’exploitation ou par un agent IA / `2IAM`.

:::retenir
**Zéro dépendance N3 → N3** : les outils des Familles 1, 2 et 3 ainsi que Forge Forecast ne dépendent jamais de l’application N3 `programme`. Ils dialoguent exclusivement avec le **Pool N2 #1** (`ops-etats-outils`, `ops-tickets`, `ops-savoir`) via le Goulet `CHUB #2`.
:::
