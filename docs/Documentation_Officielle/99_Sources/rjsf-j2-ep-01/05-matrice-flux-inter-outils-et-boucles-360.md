---
titre: Matrice des flux inter-outils et boucles à 360°
courant: Matrice des Flux Inter-Outils
chapeau: Comment tous les outils de la Suite, le Programme, le Ticketing unifié, la Base de Connaissance et la technologie 2IAM dialoguent sans aucun couplage direct N3 → N3, à travers cinq boucles normalisées.
image: cinq boucles de circulation d’information traversant le Pivot 360°, le bus RJSF-OPS-EVENT, la KB et 2IAM
pieces: EP_OUT_tool_states, EP_TCK_tickets, EP_INC_tickets, PRG_kb_articles, 2M_mapping_pivots, 2M_EXT_3_graphe_360, CHUB.OPS.EMETTRE
---
## Principes d’échange sans couplage direct

Dans la Suite d’Outils d’Exploitation, **aucune application N3 n’appelle jamais directement une autre application N3**. Tous les flux inter-outils transitent exclusivement par le Goulet **`CHUB #2`** et s’appuient sur quatre médiateurs normalisés du socle Jambe 2 :

1. **La Zone d’échange Pivot 360°** (`ops-etats-outils` · `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`) ;
2. **Le Bus Universel de Ticketing `RJSF-OPS-EVENT v1.0`** (`ops-tickets` · `CHUB.OPS.EMETTRE` → `EP_TCK_tickets` ↔ `EP_INC_tickets`) ;
3. **La Base de Connaissance vivante & l’Alerting externe** (`ops-savoir` · `PRG_kb_articles` & `EP_NTF_channels`/`logs`) ;
4. **Le Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`) et son relais `ops-2iam`** (`2M_mapping_pivots`, `2M_elements_detail`, vue `2M_EXT_3_graphe_360`, audit `2M_EXT_6_audit_coherence` / `2M_VIEW_integrite`, émission d’événements via `CHUB.OPS.EMETTRE`).

{{figure: matriceFluxInterOutils | Matrice complète des 5 boucles de flux inter-outils sur la Jambe 2 :: Programme (`PRG_*`), Familles 1 à 3, Ticketing unifié (`EP_TCK_*`), Base de Connaissance (`PRG_kb_*`) et Moteur `2IAM` (`2M_*`) échangent sans jamais créer de dépendance N3 → N3.}}

## Matrice détaillée des flux inter-outils

Le tableau ci-dessous recense chaque flux normalisé entre producteur, médiateur, consommateur et contrat technique exact :

| Flux | Producteur(s) | Médiateur / Table pivot | Consommateur(s) | Contrat & Effet automatique |
| :--- | :--- | :--- | :--- | :--- |
| **1 · Télémétrie Familles → Programme** | `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync` | `EP_OUT_tool_states` + `capabilities` (`ops-etats-outils`) | `RJSF-J2-EP-00` (Cockpit, Portail, Gouvernance) | `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` / `BATTEMENT` ; 48 `familyMetrics` validés ; ticket P1 + lacune auto si `crit`/`bloque` |
| **2 · Directives Programme → Familles** | `RJSF-J2-EP-00` (`ops-etats-outils`) | `EP_OUT_tool_states.programDirectives` | Tous les `*-sync` et lignes N2 des Familles 1–3 | `CHUB.OPS.ETATS_OUTILS.PILOTER` / `DIRECTIVES.LIRE` ; gel `freezeActive`, fenêtres de maintenance et capacités requises |
| **3 · Inter-familles · Capacité → Déploiement** | Fam. 3 · `OUT-SUP-03` (`EP_PRF_*`) | `FUNC_EP_PRF_dimensionner` + contrat YAML partagé | Fam. 1 · `OUT-MNT-01` (`EP_EXP_manifests`) | Le simulateur T1–T4 produit un brouillon `forecast-instance.yaml` validé par `validerManifesteYaml()` avant déploiement |
| **4 · Inter-familles · Supervision → MCO/Incidents** | Fam. 3 · `OUT-SUP-01`/`02` (`EP_SUP_*`) | `CHUB.OPS.EMETTRE` (`nature: 'alerte'`) | Fam. 0 (`EP_TCK_*`) + Fam. 2 · `OUT-MCO-02` (`EP_INC_*`) | Toute alerte critique ou rupture SLO ouvre/déduplique un ticket lié au runbook `I-01..I-12` et notifie `EP_NTF_*` |
| **5 · Inter-familles · Socle → MCO** | Fam. 1 · `OUT-MNT-03` (`base:verifier`, SBOM) | `EP_MCO_runs` + `EP_OUT_tool_states` | Fam. 2 · `OUT-MCO-01`/`03` (`EP_MCO_*`) | `pgSchemasIntegrityOk` et bilans de nuit `nuit.json` alimentent la conformité MCO et la météo 3-2-1 |
| **6 · Tous outils → Ticketing Unifié** | Familles 0, 1, 2, 3, Cron MCO, CI, Humains | `ops-tickets` (`EP_TCK_tickets`, `EP_TCK_events`) | `RJSF-J2-EP-00` & `OUT-MCO-02`/`03` | `RJSF-OPS-EVENT v1.0` (`7` natures), déduplication `[dedup:*]`, SLA SQL `EP_res_TCK_sla`, sync `EP_TCK ↔ EP_INC` |
| **7 · Ticketing & Runbooks → Base de Savoir** | `ops-tickets`, `OUT-MCO-02` (Game Day), Agents IA | `ops-savoir` (`PRG_kb_articles`, `PRG_kb_revisions`) | Tous les utilisateurs & futurs tickets (`ts_rank`) | `CAPITALISER_KB` 1-clic après résolution ; brouillon IA sur `nature: 'connaissance'` ; suggestion auto sur tout nouveau ticket |
| **8 · Pivot `2IAM` (`:3430`) & Forge → Programme/Ticketing** | Pivot Autonome `2M_` (`:3430`, `ops-2iam`), `forge` (`dev-val-coherence-ids`) | `CHUB.OPS.EMETTRE` (`RJSF-OPS-EVENT v1.0`) + `2M_mapping_pivots` | `RJSF-J2-EP-00` (`EP_TCK_*`, `PRG_gaps`, `PRG_evidences`) | Auto-ticketing IA de bugs/évolutions sur les outils et sur `PRG-00` (`evolution_outil_prg`), dépôt de preuves terrain `C3` |

## Trois scénarios bout-en-bout qui prouvent la boucle 360°

### Scénario A — Dérive de latence PostgreSQL détectée en Supervision
1. **`OUT-SUP-01`** (`EP_SUP_alerts`) évalue `FUNC_EP_SUP_evaluer_alertes` et détecte une latence P95 hors seuil ;
2. L’outil émet un `RJSF-OPS-EVENT` (`nature: 'alerte'`, `severite: 'P1'`, `cleDeduplication: 'sup:latence:p95'`) via `CHUB.OPS.EMETTRE` ;
3. **`ops-tickets`** crée le ticket `TCK-XXX` dans `EP_TCK_tickets`, déclenche l’alerte externe HMAC via `EP_NTF_channels`, joint les suggestions KB (`FUNC_EP_SAV_kb_suggerer`) et le synchronise dans `EP_INC_tickets` ;
4. **`OUT-SUP-03`** (`EP_PRF_sql_health`) diagnostique le ratio `pgDeadTuplesRatioPct` et simule le palier T2 ;
5. L’exploitant résout l’incident via le runbook associé, ferme le ticket (`MTTR` calculé dans `EP_res_TCK_sla`) et clique sur **Capitaliser en KB** (`PRG_kb_articles`).

### Scénario B — Anomalie ou idée d’évolution détectée par `2IAM` sur `PRG-00` lui-même
1. Le Pivot Autonome `2IAM` (`:3430`) repère via `2M_EXT_6_audit_coherence` / `2M_VIEW_integrite` ou lors d’un parcours piloté un écart de contrat sur un écran de `PRG-00` ;
2. Le relais `ops-2iam` émet un `RJSF-OPS-EVENT v1.0` via **`CHUB.OPS.EMETTRE`** (`acteur.type: 'agent_ia'`, `nature: 'evolution'`, `outilCible: 'PRG-00'`) ;
3. `ops-tickets` ouvre le ticket dédupliqué et `ops-gouvernance` inscrit automatiquement une entrée `category = 'evolution_outil_prg'` dans `PRG_gaps`, visible immédiatement dans le carnet d’auto-évolution (`FUNC_PRG_auto_evolution`) ;
4. Le responsable de programme arbitre (souveraineté humaine RBAC), lance Forge Forecast pour régénérer/valider la pièce, puis clôt le ticket avec preuve terrain `PRG_evidences`.

### Scénario C — Gel de déploiement ordonné depuis le Cockpit Programme
1. Avant une opération sensible ou une clôture de palier, le chef de programme active `freezeActive: true` et une fenêtre `maintenanceWindow` dans `EP_OUT_tool_states` via `CHUB.OPS.ETATS_OUTILS.PILOTER` ;
2. `mnt-sync` et `mco-sync` relaient la directive descendante (`estGeleParProgramme()`);
3. `OUT-MNT-01` (`EP_INS_deployments`) et `OUT-MNT-02` (`EP_DST_installations`) bloquent automatiquement toute mise en production hors fenêtre jusqu’à levée explicite du gel.
