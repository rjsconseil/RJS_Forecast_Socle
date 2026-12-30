---
titre: Cadre de construction, branchement et certification des futurs N2
courant: Construction et certification des futurs N2
chapeau: Feuille de route ordonnée de réalisation des quatre modules N2 transverses et des modules N2 métier par famille, protocole standard de branchement en six étapes et critères bloquants de certification avant passage en mode réel.
image: une chaîne d’assemblage certifiée qui fait entrer chaque famille d’outils dans le pivot en six étapes mesurées sans jamais perturber les autres familles
pieces: `ops-etats-outils`, `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`, `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE`, `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`
---
## Ordre recommandé de construction du bassin N2 fournisseurs

La séparation hermétique des familles et la bascule progressive `simule → reel` permettent de construire les familles **en séquence maîtrisée ou en parallèle par famille**, sans jamais bloquer le Pilotage Programme. L’ordre suivant maximise la valeur opérationnelle immédiate :

| Vague | Famille cible | Livrable N2 transverse unique | Livrables N2 métier associés | Bénéfice immédiat en `dataOrigin = reel` |
|---|---|---|---|---|
| **Vague A** *(socle prêt)* | `0 · pilotage_programme` | `ops-etats-outils` *(déjà livré)* | `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco` *(livrés)* | Connecter le collecteur périodique interne `PRG-00` (`8` champs réels). |
| **Vague B** *(priorité 1)* | `2 · mco` | **`mco-sync`** | `mco-sauvegardes-rituels`, `mco-incidents-runbooks` *(extraction propre depuis `exp`)* | Preuve réelle 3-2-1, RPO/RTO, nuits, secrets et runbooks dans le pivot 360°. |
| **Vague C** *(priorité 2)* | `1 · maintenance` | **`mnt-sync`** | `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` | Inventaire réel du parc, dérives YAML, paquets N3 et santé 5 schémas PG 17. |
| **Vague D** *(priorité 3)* | `3 · supervision` | **`sup-sync`** | `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` | 29 métriques réelles, Error Budget SLO, MVCC PG 17 et paliers T1–T4. |
| **Vague E** *(raccrochage)* | `4 · metier` | **`metier-sync`** | Pont lecture seule sur `budget`, `patrimoine`, `financement` (`F_`) | Visibilité 360° des apps clientes DSI dès le raccrochage `DE-02`. |

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `exp` (`PF-J2A-0666`) ; `budget` (`PF-J2N-0688`) ; `patrimoine` (`PF-J2N-0694`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Protocole de branchement d’une famille en six étapes

Toute équipe (humaine ou IA) mandatée pour livrer les modules N2 d’une famille suit exactement ces **six étapes** :

1. **Interroger le contrat en vigueur.** Lire `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE?familyCode=<famille>` et `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` pour chaque outil cible afin d’obtenir la liste exacte des champs `familyMetrics`, des capacités `EP_OUT_tool_capabilities` attendues et des modules N2 prévus.
2. **Créer l’unique module N2 `transverse` `<famille>-sync`.** Respecter le gabarit du chapitre 5 (`role: 'transverse'`, enregistrement dans `api/src/modules/exploitation/index.mjs`, validation `validerMetriquesFamille`, porte d’écriture unique vers `ops-etats-outils`, relais descendant `DIRECTIVES.LIRE`).
3. **Spécifier et coder les modules N2 `metier` de la famille.** Chaque module déclare `role: 'metier'`, `dependsOn: [..., '<famille>-sync']`, ses propres tables P2 dans `"Operations"`, ses lectures SQL 100 % PostgreSQL 17 (zéro calcul métier en JS) et pousse ses faits vers `<famille>-sync`.
4. **Exécuter la première bascule `simule → reel` sur base d’essai PG 17.** Vérifier que `COMMUNIQUER` retourne `basculeVersReel: true`, `dataOrigin: 'reel'`, `n2ProviderConnected: true`, `contractCompletenessPct === 100` (tous les champs `requisL3` fournis) et qu’une re-simulation `SIMULER` laisse bien l’outil intact dans `ignoresReels`.
5. **Prouver les réactions 360° bidirectionnelles.** Vérifier en test PG 17 qu’un blocage ou seuil critique remonté par `<famille>-sync` déclenche les réactions attendues dans `ops-gouvernance`, `ops-tickets`, `ops-savoir` et `ops-mco` sans boucle infinie, et que `freezeActive: true` côté Programme est bien respecté côté famille.
6. **Passer les portes CI complètes.** Régénérer les contrats CHUB (`contrat -- --maj`, `chub:contrats -- --maj`, `chub:schemas`, `chub:sdk`, `bible:chiffres -- --maj`) et valider `100 %` des garde-fous statiques et PG 17.

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`PF-J2S-0034`) ; `EP_OUT_tool_capabilities` (`PF-J2M-0711`) ; `api/src/modules/exploitation/index.mjs` (`PF-J2S-0002`) ; `validerMetriquesFamille` (`PF-J2S-1000`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-savoir` (`PF-J2N-0163`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Porte de certification obligatoire avant passage en `dataOrigin = 'reel'`

Aucun module N2 de famille ne peut être promu en production sur la Jambe 2 sans réunir ces **huit critères vérifiés** :

| Critère | Exigence bloquante | Commande / Preuve |
|---|---|---|
| **N2-C1 · Unicité transverse** | Exactement `1` module `role: 'transverse'` dans la famille ; `0` appel direct des N2 métier vers `EP_OUT_tool_states`. | Revue registre + test `principles.test.mjs` |
| **N2-C2 · Isolation P1–P6** | `0` violation P1/P2/P3/P4/P5/P6 ; `0` dépendance inter-familles ; `0` import interne interdit. | `node --test api/test/principles.test.mjs` |
| **N2-C3 · Garde-fou Gel Jambe 1** | `1 381` fichiers SHA-256 protégés de la Jambe 1 intacts (`0` anomalie · verrou optionnel/rescellable en mode nominal `bi-jambe` actif). | `npm run controle:gel-jambe1` |
| **N2-C4 · Zéro calcul JS & DDL** | `0` calcul métier en JavaScript et `0` DDL dans `api/src`. | `controle:calculs-js` + `controle:procedures` |
| **N2-C5 · Nommage moteurs** | `0` préfixe `M_`/`m_` ou `F_`/`f_` hors moteurs. | `npm run controle:moteur -- --verifier` |
| **N2-C6 · Complétude contrat** | `100 %` des champs `requisL3` de la famille renseignés et validés (`validerMetriquesFamille`). | Test PG 17 dédié + `DETAIL_360` |
| **N2-C7 · Cycle & directives** | `DIRECTIVES.LIRE` consommé (`freezeActive` honoré) ; `bascule_reel` tracé ; protégé contre `SIMULER`. | Test PG 17 dédié |
| **N2-C8 · Bijection CHUB** | Toutes les nouvelles routes enregistrées au catalogue CHUB, contrat TS, JSON Schema, OpenAPI et SDK. | `controle:chub` + `chub:contrats -- --verifier` |
| **N3-G1 · Granularité N3 & `M_app_groups`** | Chaque outil est un module N3 signé (`sig:app:<outil>`) inscrit dans son unique groupe de famille `M_app_groups` ; tout appel N3 inter-familles non autorisé est refusé par `m_services_apps.mjs`. | Test PG 17 `verifierHabilitation` |

:::detail Clés Pivots `PF-*` (section)
`validerMetriquesFamille` (`PF-J2S-1000`) ; `M_app_groups` (`PF-J2M-0632`) ; `m_services_apps.mjs` (`PF-J2S-0236`) — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Gouvernance d’évolution du contrat `RJSF-TOOL-EXCHANGE`

Pour préserver la compatibilité ascendante à mesure que la plateforme grandit :
- **Ajout d’un champ optionnel** dans `CONTRATS_FAMILLES_OUTILS` (`shared/produit/contrat-echange-outils.mjs`) : évolution **mineure** (`1.0 → 1.1`), strictement additive, sans rupture pour les synchroniseurs existants.
- **Ajout d’une nouvelle famille d’outils** (ex. Famille 5 sécurité avancée ou conformité RGPD) : nécessite un arbitrage ADR dans `ops-gouvernance`, l’ajout de sa clé dans l’enum `familyCode`, son contrat `familyMetrics`, son unique module N2 transverse `<famille>-sync` et une mise à jour de `RJSF-DE-03`.
- **Suppression ou renommage d’un champ existant** : **interdit** sans passage en version majeure (`2.0`) et période de double exposition vérifiée par `contrat-additif.test.mjs`.

:::retenir
Cette spécification ferme définitivement le risque d’architecture anarchique sur la Jambe 2 : **chaque outil est un N3 autonome groupé par famille via `M_app_groups`, chaque famille dispose d’un contrat clair, d’une porte transverse unique `*-sync`, d’un simulateur immédiat et d’une grille de certification en 9 critères**.
:::

:::detail Clés Pivots `PF-*` (section)
`CONTRATS_FAMILLES_OUTILS` (`PF-J2S-0902`) ; `shared/produit/contrat-echange-outils.mjs` (`PF-J2S-0901`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::
