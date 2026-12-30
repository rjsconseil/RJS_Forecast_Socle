---
titre: Avant de commencer
chapeau: Position de l’outil EP_INC dans la Suite d’Outils d’Exploitation (Jambe 2 · v0.1) et principes d’architecture communs.
---

L’outil **`EP_INC`** (référencé **`OUT-MCO-02`** dans le catalogue des familles et porté par la route `/exploitation/incidents`) assure la **gestion opérationnelle des incidents, des 12 runbooks `I-01..I-12` et des exercices PRA / Game Day** de la plateforme RJS Forecast. Il constitue la sixième fiche de la série `RJSF-J2-EP-01..10` consacrée aux outils d’exploitation de la **Jambe 2** (`Moteur #2`, schéma `"Operations"`).

À la différence d’un simple gestionnaire de tickets généraliste (`EP_TCK`, fiche `RJSF-J2-EP-02`), **`EP_INC`** est conçu pour la **conduite guidée d’une crise technique ou d’un exercice de résilience** : chaque ticket s’adosse à un runbook structuré, trace l’exécution horodatée de chaque étape, calcule son temps moyen de rétablissement (`MTTR`) directement dans PostgreSQL 17 et convertit l’expérience terrain en savoir réutilisable (`PRG_kb_articles`) et en preuve de promotion (`PRG_evidences`).

| Attribut | Valeur de référence (`v0.1` · code live) |
| --- | --- |
| **Trigramme SQL / JS** | `EP_INC_*` / `ep_inc_*` (`eir` runbooks, `eit` tickets) |
| **Code catalogue & Famille** | `OUT-MCO-02` · Famille 2 (`2_MCO` · Maintien en Condition Opérationnelle) |
| **Modules backend** | `api/src/modules/exp/incidents/index.mjs`, `demandes-mco-v2.mjs`, `seed-exp.mjs` |
| **Procédure & lecture SQL** | `FUNC_EP_INC_statistiques` → `EP_res_INC_statistiques` (`epIncStatistiques`) |
| **Vue croisée N2** | `FUNC_EP_TCK_incidents_unifies` (pont bidirectionnel `EP_INC_tickets` ↔ `EP_TCK_tickets`) |

:::retenir Principe directeur zéro calcul JavaScript
L’intégralité des indicateurs de crise (incidents ouverts par gravité `P1`/`P2`/`P3`, nombre d’exercices Game Day, `mttrMinutes`, nombre de runbooks éprouvés et `couvertureRunbooksPct`) est calculée en PostgreSQL 17 par `FUNC_EP_INC_statistiques` avec invalidation `O(1)`. Le code JavaScript se limite à la validation, aux mutations Object Management et au formatage de l’export Markdown.
:::
