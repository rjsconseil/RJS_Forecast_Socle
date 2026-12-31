---
titre: Contrats CHUB, calculs SQL et interface MPV
chapeau: Les 8 demandes CHUB de l’outil EP-EXP, la formule intégrale du score de santé dans FUNC_EP_EXP_synthese et les parcours utilisateurs dans le Cadre 1 MPV.
pieces: PROC_EP_EXP_synthese, FUNC_EP_EXP_synthese, EP_res_EXP_synthese
---
## Catalogue des contrats CHUB (`CHUB.EXP.CORE.*` et amorçage)

Toutes les interactions passent obligatoirement par le goulet CHUB `#2` (`/api/chub/demande` ou `/api/exp/*` en interne). Chaque écriture déclenche l’invalidation ciblée `LOTS_APRES` sur les huit lectures nommées de `exp`, dont `epExpSynthese`.

| Demande CHUB | Méthode & Route | Protections CHUB | Effet principal |
| :--- | :--- | :--- | :--- |
| `CHUB.EXP.INITIALISER` | `POST /initialiser` | `idempotence` · utilisateur | Amorçage idempotent `MAC-LOCAL` + manifeste + rituels + runbooks + P2/P3 |
| `CHUB.EXP.CORE.INSTANCES.LISTER` | `GET /core/instances` | Utilisateur · filtres `environment`, `status` | Liste triée (`isLocal DESC, code ASC`) enrichie de `synthese` SQL |
| `CHUB.EXP.CORE.INSTANCES.CREER` | `POST /core/instances` | `idempotence` · utilisateur | Crée une instance `eci` via `M_EXT_L_mutate` |
| `CHUB.EXP.CORE.INSTANCES.MODIFIER` | `PUT /core/instances/:id` | `revision` optimiste · `M_transitions` | Met à jour les métadonnées ou fait évoluer `status` |
| `CHUB.EXP.CORE.SYNTHESE.LIRE` | `GET /core/synthese` | Utilisateur · paramètre `instanceId` | Agrège `epExpSynthese`, `epMcoEtat` et `epIncStatistiques` |
| `CHUB.EXP.CORE.MANIFESTES.LISTER` | `GET /core/manifestes` | Utilisateur · filtre `instanceId` | Historique trié par `validatedAt DESC` |
| `CHUB.EXP.CORE.MANIFESTES.ENREGISTRER` | `POST /core/manifestes` | `idempotence` · validation YAML | Archive une nouvelle révision `ecm` et son verdict |
| `CHUB.EXP.CORE.MANIFESTES.VALIDER` | `POST /core/manifestes/:id/valider` | `revision` optimiste · validation YAML | Revalide (et met à jour si fourni) une révision existante |

## Formule 100 % SQL de `FUNC_EP_EXP_synthese` (`epExpSynthese`)

Déclarée dans `base-de-donnees/installation/exp-moteur2.sql` via `CALL "M_PROC_declare_procedure"('EP', 'EXP_synthese', 1, 'exp-moteur2.sql', 'epExpSynthese')`, la fonction **`FUNC_EP_EXP_synthese(profil text, jour date)`** produit 23 colonnes par instance dans la table matérialisée `"Program"."EP_res_EXP_synthese"`. Son invalidation est `O(1)` multi-schémas sur toute écriture dans `"Operations"."EP_*"`.

{{figure: calculScoreSante | Pipeline de calcul 100 % SQL dans FUNC_EP_EXP_synthese :: Six familles de faits opérationnels alimentent des pénalités additives bornées sur [0, 100], puis déterminent le niveau de santé consolidé.}}

Le score démarre à **`100`** puis subit sept pénalités cumulables, bornées entre `0` et `100` (`LEAST(100, GREATEST(0, ...))`) :

| Facteur contrôlé en SQL | Table source (`"Operations"`) | Règle de pénalité exacte |
| :--- | :--- | :--- |
| Incidents P1 / P2 ouverts | `EP_INC_tickets` (`ouvert\|diagnostic\|remediation`) | `- LEAST(40, incidentsP1P2Ouverts * 25)` |
| État de la dernière nuit | `EP_MCO_nights` (triée `ranAt DESC, ord DESC`) | `-20` si `echec`, `-10` si `anomalies`, `0` sinon |
| Fraîcheur de la dernière nuit | `EP_MCO_nights` vs `((jour + 1) AT TIME ZONE 'UTC')` | `-15` si `ageDerniereNuitHeures > 36` |
| Conformité règle 3-2-1 | `EP_MCO_backups` (`local` + externe chiffrée + vérifiée) | `-10` si `regle321Conforme = false` |
| Rituels MCO en retard | `EP_MCO_rituals` (`status = 'actif'` et `nextDueAt < jour`) | `- LEAST(20, rituelsEnRetard * 5)` |
| Dernier déploiement | `EP_INS_deployments` (trié `startedAt DESC, ord DESC`) | `-15` si `dernierDeploiementStatut = 'echec'` |
| Dernier contrôle de réception | `EP_INS_checks` (trié `checkedAt DESC, ord DESC`) | `-15` si `fail`, `-5` si `warning`, `0` si `ok` |

Le verdict **`niveauSante`** applique ensuite trois paliers stricts :

- **`critique`** : `incidentsP1P2Ouverts > 0` OU `scoreSante < 50` OU `dernierEtatNuit = 'echec'` OU `dernierControleStatut = 'fail'`.
- **`attention`** : `scoreSante < 80` OU `rituelsEnRetard > 0` OU `regle321Conforme = false` OU `dernierEtatNuit = 'anomalies'`.
- **`en_ordre`** : tous les autres cas (instance nominale, 3-2-1 prouvé, zéro retard et zéro P1/P2 ouvert).

## Interface Cadre 1 MPV (`web/src/app/exp/`)

Déclarée par `EP_EXP_APPLICATION` (`web/src/app/exp/exp.application.ts`, tonalité `nav-teal`, habillage `ExpCadrePage`), l’interface de l’outil `EP-EXP` se déploie sur deux écrans complémentaires du Cadre 1 MPV, reliés au store réactif `ExpStore` (`web/src/app/exp/tampon/exp.store.ts`) :

### Vue Parc & Inventaire (`/exploitation`, `exp-inventaire.page.ts`)

- **Phase 1 (État)** : ruban `rjs-suite-kpi-strip` affichant `scoreSante`, `niveauSante`, nuits, conformité 3-2-1 et incidents, suivi du panneau Topologie 4 schémas + SBOM (`OUT-MNT-03`).
- **Phase 2 (Agir)** : barre `rjs-suite-toolbar` (recherche libre + filtre `local|staging|prod`), raccourcis d’action rapide (`Contrôle local`, `Synchroniser nuits`, création d’instance) et tiroir `rjs-suite-drawer` pour créer ou modifier une instance avec respect des transitions d’état.

### Onglet Manifestes YAML (`/exploitation/installation`, `exp-installation.page.ts`)

- **Éditeur et validateur YAML** : édition de révisions `forecast-instance.yaml` avec validation immédiate et restitution détaillée des `validationErrors`.
- **Comparateur visuel LCS ligne à ligne** (`calculerDiffLignesYaml`) : comparaison entre deux révisions choisies (lignes `ctx`, `add`, `del`, repli linéaire au-delà de 300 lignes pour rester instantané sans aucun calcul métier).
- **Pont capacitaire** : bandeau d’import automatique d’un brouillon YAML produit par le simulateur de paliers `T1–T4` de l’outil `EP-PRF` (`store.brouillonYamlCapacite()`).
