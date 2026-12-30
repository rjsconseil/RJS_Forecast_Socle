---
titre: Modèle Maître / Fournisseurs et partitionnement du bassin N2
courant: Modèle Maître / Fournisseurs et bassin N2
chapeau: Pourquoi le bassin N2 de la Jambe 2 est divisé en deux versants étanches, comment la règle de l’unique module N2 transverse par famille élimine le couplage spaghetti et comment cette hiérarchie respecte intégralement les six principes P1–P6 du moteur M_.
image: deux versants N2 face à face séparés par une frontière de communication unique qui ramène soixante liaisons anarchiques à quatre ponts normalisés
pieces: `ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`, `EP_OUT_tool_states`, `M_app_signatures`, `M_app_groups`, `M_app_module_params`
---
## Partitionnement bipolaire du bassin N2 de la Jambe 2

La couche N2 de la Jambe 2 porte à la fois les services de pilotage du programme de création et les services techniques des outils d’exploitation eux-mêmes. Pour ne jamais mélanger le **pilote** et le **piloté**, le bassin N2 est strictement réparti en **deux versants** :

1. **Versant A — Les modules N2 de l’Outil de Pilotage Programme (l’Orchestrateur Maître).** Ce sont les `5` middlewares du **Pool N2 #1** (`ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) résidant sous `api/src/modules/exploitation/`. Ils forment la colonne vertébrale de l’application N3 `Pilotage_Programme_Core` (`programme`). Côté Programme, aucun de ces modules ne connaît l’implémentation interne des outils fournisseurs : ils lisent, consolident et réagissent exclusivement aux données normalisées publiées dans la **table de communication pivot** `EP_OUT_tool_states`.
2. **Versant B — Les familles d’outils d’exploitation (les Fournisseurs).** Chaque famille (`maintenance`, `mco`, `supervision`, `metier`) possède ses propres modules N2 `metier` spécialisés (collecte d’inventaire, distribution `.rjs-app.tgz`, preuves 3-2-1, runbooks, métriques Prometheus, sondes SLO, baselines PG 17…) **et obligatoirement un seul et unique module N2 `transverse` de synchronisation**.

{{figure: topologie-bipolaire-bassin-n2 | Topologie bipolaire du bassin N2 de la Jambe 2 et règle stricte de l’entonnoir unique par famille. :: Le Versant A (Pool N2 #1 du Pilotage Programme) et le Versant B (familles d’outils fournisseurs) ne communiquent jamais en direct : tous les échanges traversent le module N2 transverse unique de chaque famille puis la table pivot EP_OUT_tool_states.}}

:::detail Clés Pivots `PF-*` (section)
`EP_OUT_tool_states` (`PF-J2M-0713`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## La règle stricte de l’unique module N2 transverse par famille

La discipline suivante s’applique sans exception à toute famille d’outils d’exploitation présente ou future sur la Jambe 2 :

| Règle | Prescription normative | Ce qui est formellement interdit |
|---|---|---|
| **R1 · Unicité du transverse** | Chaque famille d’outils dispose d’**un et un seul** module N2 de rôle `transverse` (`<famille>-sync` : `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`). | Créer deux synchroniseurs concurrents dans une même famille ou laisser un module N2 métier communiquer directement avec `EP_OUT_tool_states`. |
| **R2 · Entonnoir montant unique** | Tous les modules N2 `metier` d’une famille déclarent `dependsOn: [..., '<famille>-sync']` et transmettent leurs faits bruts **uniquement** à ce transverse. | Tout accès direct d’un N2 métier de famille vers `ops-gouvernance`, `ops-tickets`, `ops-savoir` ou `EP_OUT_tool_states` hors protocole. |
| **R3 · Propriété P2 du pivot** | Seul **`ops-etats-outils`** détient le droit physique d’écriture SQL dans `EP_OUT_tool_states`, `EP_OUT_tool_capabilities` et `EP_OUT_tool_state_history`. | Toute écriture SQL directe d’un module de famille dans les tables du pivot (rejetée par P2 `WRITE_OUTSIDE_DOMAIN`). |
| **R4 · Relais descendant unique** | Le module `<famille>-sync` relit les directives du Programme (`CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`) et les distribue aux N2 métier de sa famille. | Interroger directement les tables `PRG_*` de `ops-gouvernance` depuis un module de famille (rejeté par P1/P4). |
| **R5 · Zéro couplage N2 inter-familles** | Aucun module N2 d’une famille A ne dépend d’un module N2 d’une famille B. | Importer ou appeler `mco-*` depuis `mnt-*` : toute coordination inter-familles passe par le pivot ou par `RJSF-OPS-EVENT`. |
| **R6 · 1 outil = 1 N3 + groupe `M_app_groups`** | Chaque outil d’exploitation est une **application N3 dédiée** (`signature: 'sig:app:<outil>'`) ; les N3 d’une même famille sont reliés fonctionnellement par leur **groupe actif `M_app_groups`** (`grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`) contrôlé par `verifierHabilitation` (`m_services_apps.mjs`). | Fusionner tous les outils en un N3 monolithique ou autoriser des appels N3 directs entre deux familles sans groupe actif partagé (automatiquement refusé par le moteur `M_`). |

:::detail Clés Pivots `PF-*` (section)
`EP_OUT_tool_states` (`PF-J2M-0713`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `EP_OUT_tool_capabilities` (`PF-J2M-0711`) ; `EP_OUT_tool_state_history` (`PF-J2M-0712`) ; `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`PF-J2S-0034`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`.
:::

## Maîtrise mathématique de la complexité

Le gain structurel de cette hiérarchie est immédiat lorsque le nombre d’outils et de modules N2 grandit :

| Modèle d’échange | `14` N2 métier × `5` N2 Pilotage | Impact sur la maintenance |
|---|---|---|
| **Sans transverse par famille** *(maillage direct)* | Jusqu’à **`70` couplages** potentiels + duplication des règles de validation dans chaque N2 | Chaque évolution du Pilotage casse potentiellement `14` modules ; incohérences de format entre outils d’une même famille. |
| **Avec 1 unique N2 transverse par famille** *(norme `RJSF-DE-03`)* | **`4` ponts normalisés** (`*-sync` ↔ `ops-etats-outils`) + liaisons strictement intra-famille | **Complexité divisée par plus de 10** ; un seul point de contrôle qualité par famille ; `Pilotage_Programme_Core` reste invariant. |

:::detail Clés Pivots `PF-*` (section)
`PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Conformité intégrale avec les principes P1–P6 du moteur `M_`

Le registre du moteur du site (`api/src/moteur/m_registre.mjs`, {{MR-01 § 1}}) applique mécaniquement la règle **P6** sur les rôles de niveau 2 (`metier`, `technique`, `transverse`) :
- Un module N2 `metier` **peut** dépendre d’un module N2 `transverse` (et jamais d’un autre module N2 `metier`) : les N2 métier d’une famille déclarent donc nativement leur dépendance vers `<famille>-sync` (`role: 'transverse'`).
- Un module N2 `transverse` **ne peut pas** déclarer dans `dependsOn` un autre module N2 `transverse` (`d.level === 2` refusé par `m_registre.mjs`) : c’est précisément ce verrou qui garantit **l’étanchéité parfaite** entre les deux versants !

Pour traverser la frontière entre deux pairs `transverse` (`<famille>-sync` ↔ `ops-etats-outils`) sans jamais contourner P6, la plateforme offre **deux voies strictement sanctionnées** :

1. **Voie synchrone in-process (même instance Moteur `#2`)** : `<famille>-sync` invoque le point d’extension P6 nommé **`opsPivotEchange`** exposé par `ops-etats-outils` (exactement sur le patron déjà éprouvé entre `ops-etats-outils` et `ops-savoir` via `opsRbacVerifier`), ou répond au collecteur P6 **`opsFamilleSynchroniseurs`** appelé par le pivot. Chaque fonction d’extension s’exécute automatiquement dans la portée P1 de son module propriétaire (`inScope`).
2. **Voie CHUB canonique (inter-processus / fédérée `DE-02 Mode D`)** : `<famille>-sync` consomme les demandes `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `BATTEMENT`, `BLOCAGES.DECLARER`, `CAPACITES.ENREGISTRER` et `DIRECTIVES.LIRE` via le client CHUB signé (`M_app_signatures` + `M_app_module_params`).

:::retenir
La règle P6 du moteur `M_` renforce naturellement l’architecture : au sein de chaque famille, tous les N2 `metier` convergent vers **leur unique N2 `transverse`** (`dependsOn`) ; entre chaque famille et le Pilotage, l’échange franchit la frontière uniquement par le contrat typé d’`ops-etats-outils`.
:::

:::detail Clés Pivots `PF-*` (section)
`api/src/moteur/m_registre.mjs` (`PF-J2S-0001`) ; `technique` (`PF-GOU-0092`) ; `m_registre.mjs` (`PF-J2S-0001`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-savoir` (`PF-J2N-0163`) ; `inScope` (`PF-J2S-0148`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `M_app_signatures` (`PF-J2M-0634`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04d_J2_m_shell`, `05_Gouvernance_CI_Liv`, `04c_J2_MW_N2_Exp_Forge`.
:::
