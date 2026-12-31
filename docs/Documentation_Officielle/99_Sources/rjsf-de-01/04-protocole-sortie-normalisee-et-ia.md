---
titre: Sortie normalisée inter-outils et boucle IA
chapeau: Pour que Pilotage Programme coordonne tous les outils sans couplage ad hoc — et permette aux agents IA codeurs d’ouvrir et suivre des bugs, évolutions et preuves — toute la suite adopte une enveloppe de sortie unique : RJSF-OPS-EVENT v1.0.
image: la prise OBD-II universelle de l’atelier : quel que soit le banc ou le mécanicien — humain ou robot — le rapport d’anomalie arrive toujours dans le même format lisible
pieces: `EP_TCK_tickets`, `EP_TCK_events`, `EP_OUT_tools`, `PRG_evidences`, `PRG_kb_articles`, `M_transitions`, `SY_creation_requests`
---
## Pourquoi normaliser une sortie universelle

Sans format de sortie commun, chaque outil invente son propre pont vers le poste de commandement : la supervision pousse des alertes d’une forme, les nuits produisent un fichier `nuit.json` d’une autre, les incidents exportent un post-mortem Markdown, et un agent IA qui détecte un bug pendant une session de code laisse un simple message dans un fil de discussion qui se perd ensuite.

La standardisation d’une **enveloppe de sortie unique (`RJSF-OPS-EVENT v1.0`)** résout simultanément quatre problèmes :

1. **Lecture uniforme par `Pilotage_Programme_Core`.** Qu’un signal vienne de `Maintenance_Ope`, `MCO_Continuite`, `Supervision_Et_Monitoring_TempsReel`, d’un script CLI, d’un job CI GitHub ou de `Pilotage_Programme_Core` lui-même, le coordinateur le lit et le traite par **un seul guichet**.
2. **Ouverture native de bugs et demandes d’évolution par l’IA.** Un agent IA qui code, teste ou audite un outil d’exploitation (ou la plateforme Forecast elle-même) peut ouvrir un bug reproductible ou une demande d’évolution directement dans le registre officiel, sans intervention manuelle de recopie.
3. **Auto-suivi réflexif sans cas particulier.** `Pilotage_Programme_Core` signale ses propres anomalies ou manques en émettant exactement la même enveloppe avec `outilCible: "Pilotage_Programme_Core"`.
4. **Zéro doublon et traçabilité complète.** Chaque enveloppe porte une clé de déduplication déterministe : dix relances d’une même sonde ou d’un même test CI enrichissent la timeline du ticket ouvert au lieu de polluer le backlog.

{{figure: protocole-enveloppe-ia | Bus d’enveloppes normalisées RJSF-OPS-EVENT v1.0. :: Tous les émetteurs (outils N3, crons/CI, agents IA codeurs et Pilotage_Programme en auto-suivi) émettent le même JSON Schema vers le guichet CHUB.OPS.EMETTRE, qui déduplique, route vers les middlewares N2 et met à jour le Portail en temps réel.}}

:::detail Clés Pivots `PF-*` (section)
`PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Spécification du contrat `RJSF-OPS-EVENT v1.0`

Toute sortie émise par un outil, un script ou un agent IA est validée par JSON Schema 2020-12 sur le bus CHUB (`CHUB.OPS.EMETTRE`, porté par le middleware N2 `ops-tickets`) :

```json
{
  "schema": "rjs-ops-envelope-v1",
  "horodatage": "2026-12-27T18:10:00Z",
  "emetteur": {
    "acteurType": "agent_ia | outil | humain | cron | ci",
    "acteurId": "agent:codage-ops-v1",
    "outilCode": "OUT-SUP-01",
    "famille": "Supervision_Et_Monitoring",
    "version": "0.5.0",
    "instanceId": "inst_mac_local"
  },
  "nature": "bug | evolution | alerte | rapport_execution | statut_sante | preuve_terrain | connaissance",
  "severite": "P1 | P2 | P3 | P4 | INFO",
  "cible": {
    "familleCible": "MCO",
    "outilCible": "MCO_Ordonnanceur",
    "composant": "ops-mco",
    "route": "/programme/exploitation",
    "demandeChub": "CHUB.PRG.MCO.EXECUTER_REEL",
    "projetCode": "LOT-V1-02",
    "livrableCode": "RJSF-ME-01"
  },
  "correlation": {
    "requestId": "req_9f2a8c10",
    "traceCommitSha": "1716c4b0",
    "cleDeduplication": "bug:MCO_Ordonnanceur:cron-lock-timeout"
  },
  "contenu": {
    "titre": "Verrou consultatif non libéré après timeout commande MCO",
    "resume": "Diagnostic concis en 2 phrases.",
    "etapesReproduction": ["1. Lancer ...", "2. Observer ..."],
    "attendu": "Libération garantie dans finally.",
    "observe": "Le verrou reste tenu jusqu’à fin de session PG.",
    "metriques": { "dureeMs": 30012, "exitCode": 124 },
    "artefacts": [{ "nom": "trace.log", "sha256": "..." }]
  },
  "actionsDemandees": ["ouvrir_ticket", "mettre_a_jour_sante"]
}
```

### Les sept natures normalisées et leur routage automatique

Chaque enveloppe déclare une `nature` choisie dans une liste fermée contrôlée par `M_states` :

| Nature (`nature`) | Émetteurs typiques | Effet déterministe dans le Moteur `#2` |
|---|---|---|
| `statut_sante` | Tous les outils N3 (périodique ou fin d’action) | Met à jour la météo live de l’outil dans `EP_OUT_tools` pour affichage direct sur sa carte du Portail (`/programme/portail`). |
| `rapport_execution` | `MCO_Ordonnanceur`, `MCO_Continuite`, `Maintenance_Ope`, CI | Journalise le run horodaté ; si statut `echec` et levier actif, ouvre automatiquement un ticket `P2`. |
| `alerte` | `Supervision_Et_Monitoring_*` | Évalue la sévérité ; si seuil critique franchi, crée ou enrichit un incident relié au runbook `I-01..I-12` approprié. |
| `bug` | **Agents IA codeurs**, tests E2E/CI, opérateurs, `Pilotage_Programme` | Crée ou enrichit un ticket de type `bug` (avec étapes de reproduction, commit SHA et `cleDeduplication`), rattaché au projet et à l’outil cible. |
| `evolution` | **Agents IA**, chef de programme, retours terrain, auto-suivi | Crée une demande d’évolution tracée dans le backlog du projet / livrable cible (`PRG_gaps` + `EP_TCK_tickets`), prête pour arbitrage. |
| `preuve_terrain` | `MCO_Incidents` (Game Day), bancs perf, CI, agents IA | Attache une preuve horodatée et signée SHA-256 dans `PRG_evidences`, créditant directement le livrable L0–L4 et la Porte 8/8. |
| `connaissance` | `MCO_Incidents` (post-mortem), `Pilotage_Programme`, agents IA | Crée un brouillon d’article structuré dans `PRG_kb_articles` prêt à être relu et publié dans la Base KB. |

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `ops-tickets` (`PF-J2N-0314`) ; `M_states` (`PF-J2M-0649`) ; `EP_OUT_tools` (`PF-J2M-0714`) ; `PRG_gaps` (`PF-J2M-0719`) ; `EP_TCK_tickets` (`PF-J2M-0710`) ; `PRG_evidences` (`PF-J2M-0718`) ; `PRG_kb_articles` (`PF-J2M-0720`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## La boucle fermée Humain ↔ Outils ↔ Intelligence Artificielle

Ce protocole transforme la manière dont l’IA assiste le développement et la maintenance de Forecast :

1. **Détection & ouverture.** Pendant une session de développement, un audit de code ou une campagne de tests, l’agent IA découvre un défaut sur `Maintenance_Distrib` ou un manque sur `Pilotage_Programme_Core`. Au lieu de le mentionner dans un texte éphémère, il appelle `CHUB.OPS.EMETTRE` via le SDK `@rjs/forecast-chub-sdk` avec `acteurType: "agent_ia"` et `nature: "bug"` (ou `"evolution"`).
2. **Déduplication & rattachement.** Le guichet `ops-tickets` vérifie `cleDeduplication` : si un ticket ouvert porte déjà cette clé, il ajoute simplement un événement daté dans `EP_TCK_events` avec le nouveau commit et les nouveaux logs ; sinon, il crée un ticket `TCK-*` rattaché au projet et à l’outil concernés.
3. **Priorisation & traitement.** Dans `/programme/tickets` ou la Fiche Projet, le responsable humain voit en un coup d’œil les bugs ouverts par les outils, par les opérateurs et par les agents IA (badge d’origine distinct). Il priorise et lance une session de correction (humaine ou assistée par IA).
4. **Preuve & clôture.** Une fois le correctif fusionné et vérifié en CI, la pipeline ou l’agent IA émet une enveloppe `nature: "preuve_terrain"` référençant le ticket et le commit SHA : le ticket passe en `resolu`, une fiche KB est proposée si le bug était non trivial, et la santé de l’outil repasse au vert dans le Portail.

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `ops-tickets` (`PF-J2N-0314`) ; `EP_TCK_events` (`PF-J2M-0709`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Garde-fous sur les émetteurs automatiques et IA

Donner à un outil ou à un agent IA la capacité d’écrire dans le poste de pilotage exige des barrières strictes, cohérentes avec la défense en profondeur de Forecast ({{DA-01 § 10.1}}) :

- **Passage exclusif par CHUB et identité dédiée.** Aucun agent IA n’écrit directement en SQL : il s’authentifie avec un jeton de service à rôle borné (`role: "agent_ia"`), soumis au rate-limit `429` et à la validation JSON Schema 2020-12.
- **Cloisonnement des pouvoirs.** Un acteur `agent_ia` peut émettre des enveloppes `bug`, `evolution`, `rapport_execution`, `preuve_terrain` et proposer des brouillons `connaissance`. Il **ne peut jamais** valider seul un arbitrage (`PRG_decisions`), forcer une Porte 8/8, ni promouvoir un document vers `docs/Documentation_Officielle/` : la validation finale reste humaine.
- **Traçabilité irréfutable.** Chaque enveloppe est inscrite dans `M_journal` avec son `acteurId`, son `traceCommitSha` et son empreinte d’idempotence (`SY_creation_requests`).

:::branchement État actuel des sorties inter-outils au jalon mi-parcours
En Pré-V1 (27 décembre 2026), plusieurs ponts ponctuels prouvent déjà la valeur de cette boucle : l’échec d’une tâche MCO ouvre automatiquement un ticket (`CHUB.PRG.MCO.EXECUTER_REEL`), une alerte de supervision s’escalade en 1 clic vers `/exploitation/incidents` (`CHUB.EXP.SUPERVISION.ALERTES.ESCALADER`), un incident capitalise en 1 clic vers la KB et injecte une preuve terrain sur un livrable (`CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME`). L’objectif du premier lot V1-Alpha est de **remplacer ces ponts spécifiques par l’unique contrat `RJSF-OPS-EVENT v1.0`** afin que tous les outils et agents IA parlent enfin la même langue.
:::

:::retenir
Avec `RJSF-OPS-EVENT v1.0`, tout outil, tout cron, toute CI et tout agent IA devient un citoyen de première classe de `Pilotage_Programme_Core` : un seul format d’entrée, zéro doublon, une traçabilité totale et une validation humaine préservée sur les décisions critiques.
:::

:::detail
Ponts Pré-V1 existants à unifier : `api/src/modules/exp/demandes-mco-v2.mjs`, `api/src/modules/exp/demandes-supervision-v2.mjs`, `api/src/modules/programme/index.mjs` (`PROTOCOLE_KB_SCHEMA` et auto-ticket MCO).
:::

:::detail Clés Pivots `PF-*` (section)
`PRG_decisions` (`PF-J2M-0716`) ; `M_journal` (`PF-J2M-0652`) ; `SY_creation_requests` (`PF-J2M-0675`) ; `CHUB.PRG.MCO.EXECUTER_REEL` (`PF-J2A-0191`) ; `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` (`PF-J2A-0612`) ; `CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME` (`PF-J2A-0583`) ; `api/src/modules/exp/demandes-mco-v2.mjs` (`PF-J2A-0547`) ; `demandes-supervision-v2.mjs` (`PF-J2A-0549`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`.
:::
