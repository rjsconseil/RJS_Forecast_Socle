---
titre: Avant de commencer
chapeau: Comment l’outil EP-MCO articule la conformité 3-2-1, les rotations de secrets zéro-stockage et l’ordonnanceur MCO verrouillé en PostgreSQL 17.
---
## Ce que couvre la fiche `RJSF-J2-EP-05`

Le Maintien en Condition Opérationnelle (MCO) sur la **Jambe 2** est porté par un binôme parfaitement découplé qui partage le trigramme SQL **`EP_MCO_*`** dans le schéma `"Operations"` :

- Le sous-module applicatif **`exp/mco/`** (`api/src/modules/exp/mco/index.mjs` + `demandes-mco-v2.mjs`, fiche `OUT-MCO-01`) pilote les **nuits** (`api/data/nuit.json`), les **sauvegardes 3-2-1**, le **RPO effectif**, les **rituels** et les **rotations de secrets zéro-stockage** (fenêtre double-secret 14 j).
- Le middleware métier du Pool N2 `#1` **`ops-mco`** (`api/src/modules/exploitation/ops-mco/`, fiche `OUT-MCO-03`) pilote l’**ordonnanceur MCO autonome** (`EP_MCO_tasks`, `EP_MCO_runs`), son **verrou consultatif PostgreSQL 17** (`FUNC_EP_MCO_cle_verrou`), l’**exécution sur liste blanche fermée** et l’**escalade automatique vers `EP_TCK_tickets`** en cas d’échec (`autoOpenTicketOnFail`).

Cette fiche documente en quatre chapitres les 6 tables `"Operations"."EP_MCO_*"`, les objets JS `ep_mco_*` et `ops-mco`, les contrats `CHUB.EXP.MCO.*` et `CHUB.OPS.MCO.*`, les fonctions SQL `FUNC_EP_MCO_etat` et `FUNC_EP_MCO_cle_verrou`, l’interface MPV `/exploitation/mco`, le pivot `EP_OUT_tool_states` (`mco-sync`), la pré-structuration `2IAM` et les clés pivots `PF-*`.

:::retenir Règles critiques de sécurité et d’exécution de EP-MCO
- **Zéro valeur de secret stockée** : `noterRotationSecret` et `cloreRotationSecret` rejettent immédiatement (`VALIDATION`) toute charge contenant `secret`, `secretValue` ou `value`.
- **Zéro chevauchement multi-instances** : toute exécution réelle ou Cron acquiert `pg_try_advisory_lock(hashtext(lockKey))` libéré dans `finally`.
- **Zéro shell arbitraire** : `executerCommandeMcoWhitelist` invoque uniquement `execFile` (`shell: false`) sur `7` commandes `npm` explicitement autorisées et masque tout jeton/URL PG dans les sorties capturées.
:::
