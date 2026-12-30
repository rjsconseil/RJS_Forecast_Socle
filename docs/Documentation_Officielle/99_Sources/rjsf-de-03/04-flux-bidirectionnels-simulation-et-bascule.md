---
titre: Flux bidirectionnels, RBAC, mode simulation et bascule vers le réel
courant: Flux bidirectionnels, RBAC et bascule réel
chapeau: Cinématique complète des échanges montants et descendants à travers la zone d’échange, gouvernance des droits sur cinq rôles, exploitation du simulateur en phase de conception et bascule automatique non destructive vers les futurs modules N2 réels.
image: deux tapis roulants de sens opposé reliés par une écluse de validation qui transforme sans coupure des données simulées en données réelles
pieces: `ops-etats-outils`, `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`, `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `CHUB.OPS.ETATS_OUTILS.PILOTER`, `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`, `CHUB.OPS.ETATS_OUTILS.SIMULER`
---
## Cinématique des flux montants et descendants

Une zone d’échange pivot n’a de sens que si la communication circule **dans les deux sens** avec des règles d’autorité indiscutables : **le Programme ne falsifie jamais la télémétrie d’un outil, et un outil ne modifie jamais sa propre phase officielle ni ses jalons Programme**.

{{figure: flux-bidirectionnels-bascule-reel | Flux bidirectionnels montant/descendant, simulation de conception et bascule automatique simulé → réel. :: Le flux montant remonte les faits vérifiés depuis les N2 métier via l’unique N2 transverse de famille ; le flux descendant distribue les directives et fenêtres du Programme.}}

### Volet montant : de l’outil vers le Pilotage Programme

1. Un module N2 `metier` d’une famille (ex. `mco-sauvegardes-rituels`) produit un fait mesuré (sauvegarde 3-2-1 vérifiée, RPO/RTO, rotation de secret).
2. Il transmet ce fait à l’**unique module N2 transverse de sa famille** (`mco-sync`).
3. `mco-sync` consolide l’état complet de l’outil cible (`OUT-MCO-01`), valide localement ses `familyMetrics` via `validerMetriquesFamille()`, puis appelle `ops-etats-outils` (`CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` pour un état complet, `BATTEMENT` pour un heartbeat léger, `BLOCAGES.DECLARER` pour un blocage critique ou `CAPACITES.ENREGISTRER` pour l’avancement d’une capacité).
4. `ops-etats-outils` re-valide le contrat côté serveur, calcule `contractCompletenessPct` et les éventuels écarts (`hasDiscrepancy`), écrit dans `"Operations"."EP_OUT_tool_states"` et `"Operations"."EP_OUT_tool_state_history"`, puis diffuse `onToolStateChange` aux 4 autres N2 du Pool #1.

### Volet descendant : du Pilotage Programme vers les familles

1. Le responsable de programme pilote la trajectoire de chaque outil via `CHUB.OPS.ETATS_OUTILS.PILOTER` (rattachement projet/livrable, version cible, maturité cible, prochain jalon, directives `programDirectives`) et `CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER` (verrouillé SQL `23514`).
2. Le module N2 transverse unique de chaque famille relit périodiquement ou sur notification `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` pour chaque outil de son périmètre ; il reçoit les **cinq blocs descendants** ci-dessous.
3. Le module N2 transverse de la famille applique ces directives (ex. suspend un déploiement si `freezeActive === true` ou adapte le créneau de maintenance) et les relaie aux N2 métier de sa famille.

Contenu normalisé de la réponse `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` :

- **`objectifsProgramme`** : version cible, maturité attendue, phase courante, jalon et livrable associé ;
- **`directives`** : actions demandées (`requestedActions`), capacités exigées (`requiredCapabilities`), fenêtre de maintenance autorisée (`maintenanceWindow`) et **drapeau de gel (`freezeActive`)** ;
- **`capacitesAttendues`** : liste exacte des capacités de `EP_OUT_tool_capabilities` non encore opérationnelles ;
- **`contratMetriquesFamille`** : dictionnaire des champs attendus et liste `requiredMissing` des champs L3 manquants ;
- **`alertesProgrammeAssociees`** : tickets, lacunes et risques actuellement ouverts contre cet outil dans le Pilotage.

:::detail Clés Pivots `PF-*` (section)
`validerMetriquesFamille` (`PF-J2S-1000`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `CHUB.OPS.ETATS_OUTILS.PILOTER` (`PF-J2S-0039`) ; `CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER` (`PF-J2S-0038`) ; `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`PF-J2S-0034`) ; `EP_OUT_tool_capabilities` (`PF-J2M-0711`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Matrice RBAC sur la zone d’échange (`5` rôles)

L’accès en écriture à la zone d’échange est contrôlé par l’extension P6 `opsRbacVerifier` (`shared/produit/rbac-ops.mjs`), qui sépare strictement deux permissions distinctes :

| Rôle OPS | `etats_outils.communiquer` *(Volet Outil : `COMMUNIQUER`, `BATTEMENT`, `BLOCAGES`, capacité outil)* | `etats_outils.piloter` *(Volet Programme : `PILOTER`, `PHASE`, `SIMULER`, `SYNCHRONISER_CATALOGUE`)* | Portée opérationnelle |
|---|---|---|---|
| **`admin_programme`** | Autorisé | Autorisé | Administration complète des deux volets et de la simulation. |
| **`chef_projet`** | Autorisé | Autorisé | Pilotage programme, phases, directives et simulation. |
| **`exploitant_mco`** | Autorisé | Refusé (`403`) | Remontée d’états terrain, battements et blocages uniquement. |
| **`agent_ia`** | Autorisé | Refusé (`403`) | Un agent IA ou un N2 automatisé peut communiquer un état/blocage, jamais modifier un jalon souverain ni promouvoir une phase. |
| **`observateur`** | Refusé (`403`) | Refusé (`403`) | Consultation seule (`VUE_360`, `FAMILLES.LIRE`, `DETAIL_360`, `CONTRAT.LIRE`). |

:::detail Clés Pivots `PF-*` (section)
`shared/produit/rbac-ops.mjs` (`PF-J2S-0905`) — Onglet(s) : `04d_J2_m_shell`.
:::

## Mode Conception / Simulation et bascule transparente `simule → reel`

Tant que les modules N2 spécialisés des familles `maintenance`, `mco`, `supervision` et `metier` ne sont pas encore tous développés, il serait contre-productif de piloter le Programme sur une table vide. Le pivot `ops-etats-outils` embarque donc un **simulateur déterministe officiel** (`shared/produit/contrat-echange-outils.mjs` → `CHUB.OPS.ETATS_OUTILS.SIMULER`) régi par quatre règles strictes :

1. **Traçabilité explicite de la provenance.** Toute ligne injectée par le simulateur porte `dataOrigin = 'simule'`, `n2ProviderConnected = false`, `simulatedScenario` (`nominal_complet`, `montee_v2_en_cours` ou `tension_exploitation`) et `syncDirection = 'simulateur'`. Les vues SQL `expOutilsPivot` et `expOutilsAvancementFamilles` distinguent en permanence `toolsReal` et `toolsSimulated` pour qu’aucune donnée simulée ne puisse jamais être confondue avec de la télémétrie réelle.
2. **Zéro pollution des N2 de gouvernance et tickets.** Lors d’une simulation en masse (`estSimulation = true`), les réflexes d’ouverture automatique de tickets (`ops-tickets`), de lacunes (`ops-gouvernance`) et d’alerting externe (`ops-savoir`) sont neutralisés par conception.
3. **Bascule automatique au premier push réel.** Le jour où le module N2 transverse réel d’une famille (ex. `mco-sync`) appelle `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` avec ses vraies mesures (`dataOrigin = 'reel'`, valeur par défaut), le pivot détecte la transition, retourne **`basculeVersReel: true`**, passe `dataOrigin = 'reel'` et `n2ProviderConnected = true`, préserve 100 % des liens Programme (`projectId`, `deliverableId`, `programDirectives`, jalons) et consigne un événement **`bascule_reel`** dans `EP_OUT_tool_state_history`.
4. **Verrou de protection contre toute re-simulation.** Une fois un outil (ou une capacité de `EP_OUT_tool_capabilities`) basculé en `dataOrigin = 'reel'`, le réglage `opsEtatsOutils.protegerDonneesReellesContreSimulation` (`true` par défaut) interdit à toute simulation ultérieure de l’écraser : il est listé dans `ignoresReels` et demeure intouché.

:::retenir
Grâce à la provenance `simule → reel`, les 5 familles peuvent être développées **une par une, dans l’ordre souhaité** : le Pilotage Programme dispose dès aujourd’hui d’un tableau 360° complet sur 11 outils simulés, et chaque famille bascule silencieusement en réel dès que son N2 transverse est livré.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `shared/produit/contrat-echange-outils.mjs` (`PF-J2S-0901`) ; `CHUB.OPS.ETATS_OUTILS.SIMULER` (`PF-J2S-0040`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-savoir` (`PF-J2N-0163`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `EP_OUT_tool_state_history` (`PF-J2M-0712`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::
