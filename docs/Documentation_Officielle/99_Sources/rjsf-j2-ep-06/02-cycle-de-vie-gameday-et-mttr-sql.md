---
titre: Cycle de vie verrouillé, Game Day et MTTR SQL
chapeau: Comment EP_INC_tickets sécurise le déroulement des crises et exercices PRA en base PostgreSQL 17 et mesure automatiquement MTTR et couverture runbooks.
pieces: EP_INC_tickets, M_states, M_transitions, FUNC_EP_INC_statistiques
---

## Structure de la table `EP_INC_tickets` (`eit`)

Chaque incident réel ou exercice PRA est persisté dans `"Operations"."EP_INC_tickets"` (nature `ep_inc_ticket`, préfixe **`eit`**), rattaché obligatoirement à une instance du parc (`instanceId` → `EP_EXP_instances`).

| Champ | Type | Comportement et règles de gestion |
| --- | --- | --- |
| `code` | `text!` | Auto-généré au format `INC-001`, `INC-002`… si non fourni |
| `instanceId` | `fk!:ep_exp_instances` | Instance Forecast impactée ou testée (propriété vérifiée via `om.owned`) |
| `runbookCode` | `text` | Référence optionnelle vers `I-01..I-12` (hérite `severity` et `symptom` par défaut) |
| `isDrill` | `boolean` | `false` = incident réel · `true` = exercice PRA / Game Day |
| `severity` | `enum:P1\|P2\|P3` | Criticité opérationnelle (défaut `runbook.severity` sinon `P2`) |
| `status` | `enum` (5 états) | `ouvert \| diagnostic \| remediation \| resolu \| clos` |
| `openedAt` / `resolvedAt` / `closedAt` | `timestamptz` | Horodatages transactionnels utilisés pour le calcul SQL du MTTR |
| `completedSteps` | `jsonb` | Journal ordonné par `stepIndex` (`label`, `note`, `at`, `by`) |
| `postmortem` | `text` | Analyse racine et actions préventives rédigées à la résolution/clôture |

## Machine à états verrouillée par `M_transitions` (`SQLSTATE 23514`)

Les états de `EP_INC_tickets.status` sont enregistrés dans `M_states` et leurs transitions licites dans `M_transitions` (`api/src/modules/exp/etats.mjs`). Le trigger PostgreSQL rejette physiquement toute transition illégale par une erreur `SQLSTATE 23514`, quelle que soit la couche appelante :

- **Progression nominale** : `ouvert → diagnostic → remediation → resolu → clos`.
- **Raccourcis maîtrisés** : `ouvert → remediation`, `ouvert → resolu` et `diagnostic → resolu` sont autorisés lorsqu’un incident mineur ou évident est résolu immédiatement.
- **Clôture protégée** : il est **strictement interdit** de passer directement de `ouvert` à `clos` (un incident doit d’abord passer par `resolu`, garantissant la pose de `resolvedAt` et le calcul du MTTR).
- **Réouverture contrôlée** : `resolu → remediation` est admis si le symptôme réapparaît avant clôture définitive ; en revanche, l’état **`clos` est terminal** et interdit également tout nouvel appel à `avancerEtape` (`FORBIDDEN_BY_RULE`).

{{figure: cycleIncidentsUnifies | Cycle de vie EP_INC_tickets et passerelles de sortie :: Verrouillage SQL des transitions et transformation d’un incident résolu ou clos en post-mortem, article KB ou preuve Programme.}}

## Conduite pas à pas et mode Exercice PRA / Game Day (`isDrill`)

Lors de l’exécution d’un incident ou d’un Game Day, l’opérateur appelle `avancerEtape` (`CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE`) avec révision optimiste (`expectedRevision`). Chaque validation d’étape :

1. Insère ou met à jour l’entrée de `completedSteps` pour le `stepIndex` donné, en y consignant l’horodatage serveur `tx.now` et l’identité de l’opérateur (`ctx.identity?.email ?? ctx.userId`).
2. Fait progresser automatiquement le statut si aucun statut cible n’est imposé (`ouvert → diagnostic`, puis `diagnostic → remediation`).

Le mode **Game Day** (`isDrill: true`) réutilise exactement le même moteur, les mêmes runbooks `I-01..I-12` et les mêmes garde-fous `M_transitions` qu’un incident réel, tout en restant clairement distingué dans les statistiques (`exercicesTotal`), dans l’en-tête du post-mortem (`Type : Exercice Game Day`) et dans les passerelles Programme (catégorie KB `postmortem`, type de preuve `game_day`).

:::retenir Impact sur le score de santé de l’instance
Dans `FUNC_EP_EXP_synthese` (`exp-moteur2.sql`), chaque incident `P1` ou `P2` ouvert (`status IN ('ouvert', 'diagnostic', 'remediation')`) pénalise le score de santé de l’instance (`-25 pts` par incident, plafonné à `-40 pts`) et bascule immédiatement `niveauSante` en `critique`.
:::

## Statistiques 100 % SQL (`FUNC_EP_INC_statistiques`)

La procédure SQL `FUNC_EP_INC_statistiques(profil, jour)` (`base-de-donnees/installation/exp-moteur2.sql`), déclarée en lecture nommée **`epIncStatistiques`** (table résultat matérialisée `EP_res_INC_statistiques`), calcule en une passe une ligne par instance du parc **plus une ligne agrégée `id = 'global'`** :

| Indicateur retourné | Formule PostgreSQL 17 exacte |
| --- | --- |
| `ticketsTotal` / `incidentsOuverts` | Total des tickets et décompte des statuts `ouvert`, `diagnostic`, `remediation` |
| `incidentsP1/P2/P3Ouverts` | Ventilations `FILTER (WHERE severity = 'P1'\|'P2'\|'P3')` sur les tickets ouverts |
| `incidentsResolus` / `incidentsClos` | Décomptes respectifs des statuts `resolu` et `clos` |
| `exercicesTotal` | Décompte `FILTER (WHERE coalesce("isDrill", false))` |
| `mttrMinutes` | Moyenne arrondie en minutes de `GREATEST(0, EXTRACT(EPOCH FROM ("resolvedAt" - "openedAt")) / 60.0)` |
| `runbooksTotal` / `runbooksEprouves` | Total dans `EP_INC_runbooks` et nombre distinct de `runbookCode` valides déjà exercés |
| `couvertureRunbooksPct` | `round((runbooksEprouves / runbooksTotal) * 100)` (`0` si catalogue vide) |

Ainsi, l’objectif MCO d’éprouver l’ensemble des 12 runbooks `I-01..I-12` en conditions réelles ou Game Day est piloté objectivement en base par `couvertureRunbooksPct` (cible `100 %`).
