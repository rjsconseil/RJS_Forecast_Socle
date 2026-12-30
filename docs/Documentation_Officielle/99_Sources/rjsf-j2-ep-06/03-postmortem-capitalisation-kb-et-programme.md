---
titre: Post-mortem, capitalisation KB et vue unifiée Programme
chapeau: Comment un incident ou un exercice résolu alimente automatiquement le savoir, les preuves de promotion et le ticketing unifié du Pool N2 #1.
pieces: PRG_kb_articles, PRG_evidences, EP_TCK_tickets, FUNC_EP_TCK_incidents_unifies
---

## Export post-mortem Markdown déterministe

À tout moment du cycle de vie, la demande `CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM` (`GET /api/exp/incidents/tickets/:id/postmortem`) invoque la fonction pure `genererPostmortemMarkdown(ticket, runbook, instance)` (`api/src/modules/exp/utilitaires.mjs`). Elle renvoie une enveloppe JSON versionnée **`rjs-forecast-postmortem/1.0`** contenant le ticket, le runbook, l’instance et le document Markdown complet :

- **Cartouche structuré** : type (`Incident réel` ou `Exercice Game Day`), gravité, statut, instance, runbook et les trois horodatages (`openedAt`, `resolvedAt`, `closedAt`).
- **Symptôme observé & Cause probable** : reprise automatique du référentiel runbook lorsque le champ ticket n’est pas surchargé.
- **Chronologie des étapes exécutées** : cases cochées `- [x] Étape N (horodatage) — libellé : note` générées depuis `completedSteps`.
- **Analyse & Actions préventives** : contenu du champ `postmortem` rédigé lors de la résolution ou clôture.

```markdown
# Post-mortem INC-004 — Exercice PRA restauration PG 17
- **Type** : Exercice Game Day | **Gravité** : P1 | **Runbook** : I-12
## Chronologie des étapes exécutées
- [x] Étape 1 (2026-12-29T09:10:00Z) — Contrôle base:verifier (0 anomalie)
```

## Capitalisation 1-clic dans la Base de Connaissance (`PRG_kb_articles`)

L’extension V2 `ep_mco_creerServiceMcoV2` (`api/src/modules/exp/demandes-mco-v2.mjs`) expose la passerelle **`CHUB.EXP.INCIDENTS.CAPITALISER_KB`** (`POST /api/exp/incidents/tickets/:id/capitaliser-kb`, idempotente). Elle applique trois règles métier strictes :

1. **Condition d’éligibilité** : seul un incident au statut **`resolu` ou `clos`** peut être capitalisé ; tout appel sur un ticket encore ouvert renvoie `FORBIDDEN_BY_RULE`.
2. **Enrichissement automatique** : si l’appelant ne précise pas la catégorie, l’outil sélectionne `postmortem` lorsque `isDrill = true` et `incident_resolu` sinon. Le titre par défaut est `${inc.code} — ${inc.title}`, le contenu reprend le post-mortem Markdown complet et les tags agrègent `[severity, 'game-day'|'incident', runbookCode]`.
3. **Délégation propre au Pool N2 `#1`** : le service appelle `ops-savoir.creerKb` (résolution du programme par défaut via `ops-gouvernance`), en renseignant `status: 'publie'`, `sourceTicketCode: inc.code`, `sourceToolCode: 'OUT-MCO-02'` et `runbookCode`, rendant l’article immédiatement indexé en plein texte français (`IDX_PRG_kb_articles_tsv_fr`).

## Enregistrement de preuve terrain dans Programme (`PRG_evidences`)

En complément de la capitalisation KB, la passerelle **`CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME`** (`POST /api/exp/incidents/tickets/:id/preuve-programme`) dépose une preuve horodatée sur le livrable cible (par défaut **`RJSF-ME-02`** — Manuel d’Exploitation MCO) via `ops-gouvernance.ajouterPreuve` :

| Cas d’usage `EP_INC` | `evidenceType` inscrit | `commandOrRef` | `result` calculé |
| --- | --- | --- | --- |
| **Exercice Game Day résolu/clos** (`isDrill = true`) | `game_day` | `runbookCode \|\| code` | `pass` |
| **Incident réel résolu/clos** (`isDrill = false`) | `test_terrain` | `runbookCode \|\| code` | `pass` |
| **Ticket encore en cours** (preuve intermédiaire) | `game_day` ou `test_terrain` | `runbookCode \|\| code` | `partial` |

Cette preuve contribue directement à la validation du critère **`C3`** (« Au moins une preuve terrain réussie et horodatée ») de la Porte de Promotion `8/8` dans Pilotage Programme.

## Vue unifiée bidirectionnelle `INC-* ↔ TCK-*` et escalade `EP_SUP`

Pour éviter toute double saisie entre l’astreinte technique (`EP_INC_tickets`, `INC-*`) et le pilotage des tickets (`EP_TCK_tickets`, `TCK-*`), le Moteur `#2` fournit la fonction SQL **`FUNC_EP_TCK_incidents_unifies(profil)`** (`ops-n2-moteur2.sql`). Elle réalise une `UNION ALL` des deux tables avec jointure sur `EP_TCK_tickets."externalIncidentId" = EP_INC_tickets.id` et expose l’indicateur booléen `isSynced` permettant à `ops-tickets` (`CHUB.OPS.TICKETS.SYNCHRONISER_INCIDENTS`) de réconcilier les deux référentiels.

En amont, l’outil de supervision **`EP_SUP`** (`RJSF-J2-EP-07`) peut ouvrir automatiquement un ticket `EP_INC_tickets` par escalade idempotente (`CHUB.EXP.SUPERVISION.ALERTES.ESCALADER`) : une alerte `critical` crée un incident `P1` (sinon `P2`), hérite du `runbookCode` de la règle et mémorise la liaison dans `EP_SUP_alerts.linkedTicketId`.
