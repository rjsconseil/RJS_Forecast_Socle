---
titre: Gabarit normatif du module N2 transverse unique par famille
courant: Gabarit du module N2 transverse unique
chapeau: Spécification complète, obligatoire et réutilisable de l’architecture interne de tout module N2 transverse de famille (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`), seul habilité à consolider sa famille et à écrire vers la table de communication pivot.
image: un entonnoir normalisé à quatre étages — collecte, validation, écriture pivot et relais descendant — identique pour toutes les familles d’outils
pieces: `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`, `ops-etats-outils`, `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`
---
## Statut obligatoire et conventions de nommage

Toute famille d’outils d’exploitation sur la Jambe 2 — présente ou future — **doit commencer par créer son unique module N2 transverse de synchronisation** avant même de raccorder ses modules N2 métier au Pilotage Programme :

| Famille | Préfixe réservé | Module N2 transverse unique | Emplacement recommandé | Rôle P6 |
|---|---|---|---|---|
| `0 · pilotage_programme` | `ops-` | **`ops-etats-outils`** *(déjà livré)* | `api/src/modules/exploitation/ops-etats-outils/` | `transverse` |
| `1 · maintenance` | `mnt-` | **`mnt-sync`** *(obligatoire)* | `api/src/modules/exploitation/famille-maintenance/mnt-sync/` | `transverse` |
| `2 · mco` | `mco-` | **`mco-sync`** *(obligatoire)* | `api/src/modules/exploitation/famille-mco/mco-sync/` | `transverse` |
| `3 · supervision` | `sup-` | **`sup-sync`** *(obligatoire)* | `api/src/modules/exploitation/famille-supervision/sup-sync/` | `transverse` |
| `4 · metier` | `metier-` | **`metier-sync`** *(obligatoire)* | `api/src/modules/exploitation/famille-metier/metier-sync/` | `transverse` |

Chaque module `<famille>-sync` respecte **cinq règles structurelles** :
1. **Déclaration P6 stricte** : `level: 2`, `role: 'transverse'`, `dependsOn: ['users', 'administration', 'object-management']` — aucune dépendance directe vers un autre module N2 (ni `metier`, ni `transverse`).
2. **Enregistrement isolé Jambe 2** : enregistré exclusivement dans `api/src/modules/exploitation/index.mjs` (jamais dans `api/src/modules/index.mjs`, qui est scellé par `controle:gel-jambe1`).
3. **Zéro table métier propre (ou tampon local léger uniquement)** : `<famille>-sync` n’a pas vocation à dupliquer les tables des N2 métier ni celles d’`ops-etats-outils` ; les faits métier restent détenus en P2 par chaque N2 métier de la famille, et l’état consolidé appartient en P2 à `ops-etats-outils`.
4. **Zéro préfixe moteur** : aucun nom d’objet, de table, de variable ou de fonction ne commence par `M_`/`m_` ni `F_`/`f_` (`controle:moteur = 0`).
5. **Zéro calcul métier en JavaScript** : les agrégats sur volumes importants sont calculés en PostgreSQL 17 par les N2 métier de la famille ; `<famille>-sync` assemble, valide le contrat via `validerMetriquesFamille()` (`shared/produit/contrat-echange-outils.mjs`) et pousse vers le pivot.

{{figure: anatomie-n2-transverse-famille | Anatomie interne normative d’un module N2 transverse unique de famille (`<famille>-sync`). :: Quatre fonctions standardisées isolent totalement les N2 métier de la famille de la plomberie du pivot et du Pilotage Programme.}}

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `api/src/modules/exploitation/index.mjs` (`PF-J2S-0002`) ; `api/src/modules/index.mjs` (`PF-J2S-0010`) ; `validerMetriquesFamille` (`PF-J2S-1000`) ; `shared/produit/contrat-echange-outils.mjs` (`PF-J2S-0901`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`.
:::

## Les quatre étages obligatoires de `<famille>-sync`

### Étage 1 — Porte d’ingestion pour les N2 métier de la famille

Les modules N2 `metier` de la famille (ex. `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle`) déclarent `dependsOn: [..., 'mnt-sync']` et appellent exclusivement les méthodes exposées par le service de `<famille>-sync` :

- **`enregistrerContributionOutil(ctx, { toolCode, providerModuleId, operationalStatus, healthStatus, healthSummary, availabilityPct, latencyP95Ms, errorRatePct, alertsCount, blockers, familyMetricsPart, capabilitiesPart })`** : dépose la contribution partielle d’un N2 métier pour un outil de la famille.
- **`publierCapaciteOutil(ctx, { toolCode, capabilityCode, status, progressPct, verifiedByEvidence, notes })`** : relaie l’état réel d’une capacité vers `EP_OUT_tool_capabilities`.
- **`signalerBlocageFamille(ctx, { toolCode, providerModuleId, motif, details })`** : transmet immédiatement un blocage critique sans attendre la fenêtre d’agrégation périodique.

### Étage 2 — Réconciliation, contrôle des seuils et validation contractuelle

Avant toute émission vers la table de communication `EP_OUT_tool_states`, `<famille>-sync` applique une passe de cohérence uniforme :

1. **Fusion des contributions multi-N2 d’un même outil.** Lorsqu’un outil (ex. `OUT-MCO-01`) agrège des champs venant de plusieurs N2 ou d’un run périodique, `<famille>-sync` fusionne les clés de `familyMetrics` de façon déterministe et horodate chaque contributeur.
2. **Validation contre `RJSF-TOOL-EXCHANGE-1.0`.** Appel obligatoire à `validerMetriquesFamille(familyCode, familyMetrics)` depuis `shared/produit/contrat-echange-outils.mjs`. Toute erreur de type ou hors-borne est rejetée **avant** d’atteindre le pivot.
3. **Synthèse de santé et seuils d’alerte famille.** Si un champ critique franchit son seuil d’alerte contractuel (ex. `backup321Compliant === false`, `pgSchemasIntegrityOk === false`, `sloBreachedCount > 0`, `alertsCriticalCount > 0`), `<famille>-sync` relève automatiquement `healthStatus` à `warn` ou `crit` et renseigne `healthSummary` avec un motif lisible.

### Étage 3 — Porte d’écriture unique vers le pivot `ops-etats-outils`

`<famille>-sync` est **le seul module de sa famille** autorisé à alimenter la table de communication `EP_OUT_tool_states`, selon deux modes compatibles :

- **En mode intégré (même processus Node / Moteur `#2`)** : appel synchrone à l’extension P6 **`opsPivotEchange`** fournie par `ops-etats-outils` (`communiquer`, `battement`, `declarerBlocage`, `enregistrerCapacite`), qui exécute la mutation dans la portée P1/P2 d’`ops-etats-outils` avec `dataOrigin: 'reel'` et `n2ProviderModuleId` renseigné.
- **En mode fédéré (`DE-02 Mode D` / instance distante)** : appel signé sur le goulet CHUB (`CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `BATTEMENT`, `BLOCAGES.DECLARER`, `CAPACITES.ENREGISTRER`) via `creerClientPoolN2()` ou `createChubClient()`.
- **Cadence et sobriété** : un changement d’état, de capacité ou un blocage est poussé **immédiatement** ; les mesures stables passent par **`BATTEMENT`** (fréquence configurable par paramètre `M_app_module_params`, ex. 5 à 15 minutes) afin de ne pas saturer `EP_OUT_tool_state_history`.

### Étage 4 — Relais descendant des directives du Programme

Pour que la communication reste réellement bidirectionnelle, `<famille>-sync` expose aux N2 métier de sa famille deux méthodes de lecture descendante :

- **`lireDirectivesOutil(ctx, toolCode)`** : interroge `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (ou `opsPivotEchange.lireDirectives`) et met en cache court les objectifs, capacités attendues non livrées et alertes Programme ouvertes.
- **`estGeleParProgramme(ctx, toolCode)` / `fenetreMaintenanceAutorisee(ctx, toolCode)`** : permet à un N2 métier (ex. `mnt-deploiement` ou `mco-sauvegardes-rituels`) de vérifier en une ligne si le Programme a activé `freezeActive: true` ou restreint une fenêtre d’intervention avant d’exécuter une opération sensible.

:::detail Clés Pivots `PF-*` (section)
`EP_OUT_tool_capabilities` (`PF-J2M-0711`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `shared/produit/contrat-echange-outils.mjs` (`PF-J2S-0901`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `creerClientPoolN2` (`PF-J2S-0969`) ; `createChubClient` (`PF-CHC-0074`) ; `M_app_module_params` (`PF-J2M-0633`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Résilience en mode dégradé et autonomie de famille

Conformément au principe de robustesse de la Jambe 2 :
- Si la synchronisation vers le pivot échoue temporairement (ex. indisponibilité réseau en mode fédéré), **le module N2 métier de l’outil ne doit jamais échouer son acte opérationnel** (une sauvegarde MCO ou une sonde SLO continue de s’exécuter normalement).
- `<famille>-sync` journalise l’échec de synchronisation, conserve le dernier instantané valide en file de reprise idempotente (`requestKey` stable) et rejoue l’écriture dès le battement suivant.

:::retenir
Avec ce gabarit unique en quatre étages, les quatre futurs synchroniseurs (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) partagent exactement la même structure, les mêmes garanties P1–P6 et le même comportement résilient.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) — Onglet(s) : `03b_J1_Apps_N3_Demo`.
:::
