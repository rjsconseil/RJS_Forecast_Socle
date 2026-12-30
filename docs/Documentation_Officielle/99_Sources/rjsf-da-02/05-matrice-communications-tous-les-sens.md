---
titre: Les lois universelles de communication — Matrice complète dans les six sens
courant: Lois de communication dans les 6 sens
chapeau: Codification exhaustive et sans zone grise de toutes les règles qui régissent les communications sur la Jambe 2 : entre Pilotage et familles, à l’intérieur d’une famille, entre deux familles distinctes, au sein du Pool #1, à travers CHUB et entre les deux jambes.
image: un plan de circulation aérienne à six couloirs normalisés où chaque trajectoire autorisée a son canal, sa signature et son verrou moteur, et chaque raccourci sauvage est mécaniquement bloqué
pieces: `EP_OUT_tool_states`, `M_app_groups`, `M_app_signatures`, `M_app_module_params`, `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`, `CHUB.OPS.EMETTRE`, `ops-etats-outils`, `ops-tickets`
---
## Vue d’ensemble : les six axes de communication

Pour qu’un écosystème de `10+` applications N3 et de `20+` middlewares N2 reste maintenable à long terme sans jamais dégénérer en couplage spaghetti, **toute communication sur la Jambe 2 appartient à l’un des six sens suivants**, et **aucun septième canal implicite n’est toléré** :

{{figure: matrice-6-sens-communication | Matrice visuelle des six sens de communication de la Plateforme Forecast d’Exploitation. :: Chaque sens possède un canal unique, une autorité claire et un verrou exécutoire vérifié par le moteur M_ ou PostgreSQL 17.}}

## Sens ① — Pilotage Programme ↔ Outils d’exploitation (toutes familles)

C’est la colonne vertébrale verticale entre l’**Orchestrateur Maître (`PRG-00`)** et les **familles fournisseurs** (`maintenance`, `mco`, `supervision`, `metier`) :

- **Flux montant (Outils → Pilotage Programme)** : les modules N2 `metier` d’une famille remettent leurs faits mesurés à leur **unique module N2 `transverse` (`<famille>-sync`)** via `dependsOn`. Seul `<famille>-sync` valide les `familyMetrics` (`validerMetriquesFamille`) et écrit dans le pivot via `opsPivotEchange` (in-process) ou `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` / `BATTEMENT` / `BLOCAGES.DECLARER` / `CAPACITES.ENREGISTRER` (CHUB signé).
- **Flux descendant (Pilotage Programme → Outils)** : `PRG-00` pilote la trajectoire via `CHUB.OPS.ETATS_OUTILS.PILOTER` et `PHASE.TRANSITIONNER` (`SQLSTATE 23514`). Seul `<famille>-sync` relit `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`objectifsProgramme`, `directives` dont `freezeActive` et `maintenanceWindow`, `capacitesAttendues`, `contratMetriquesFamille`, `alertesProgrammeAssociees`) et ventile ces consignes vers les N2 métier et les N3 de sa famille.
- **Verrous exécutoires** : **P2** (`WRITE_OUTSIDE_DOMAIN` : seul `ops-etats-outils` écrit physiquement dans `EP_OUT_tool_states`), **P6** (`transverse` ne dépend pas de `transverse`), et **RBAC** (`etats_outils.communiquer` ≠ `etats_outils.piloter`).

:::detail Clés Pivots `PF-*` (section)
`validerMetriquesFamille` (`PF-J2S-1000`) ; `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` (`PF-J2S-0031`) ; `CHUB.OPS.ETATS_OUTILS.PILOTER` (`PF-J2S-0039`) ; `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` (`PF-J2S-0034`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Sens ② — Outil ↔ Outil à l’intérieur d’une même famille (intra-famille)

C’est la grande force du découpage **« 1 outil = 1 application N3 »** combiné aux **groupes natifs `M_app_groups`** :

- **À l’étage N3 (coopération fonctionnelle autorisée)** : tous les outils N3 d’une même famille partagent **le même groupe actif dans `M_app_groups`** (`grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`). Lorsque `OUT-MNT-01` appelle une opération exposée par `OUT-MNT-02` (ou `OUT-MCO-02` interroge `OUT-MCO-01`), le moteur `M_` (`verifierHabilitation` dans `api/src/moteur/m_reglages/m_services_apps.mjs`) contrôle la signature de l’appelant et vérifie l’appartenance à un groupe actif commun. Aucun module N3 n’a besoin de coder lui-même sa propre logique d’autorisation d’appelant.
- **À l’étage N2 (étanchéité P6 absolue)** : au sein d’une même famille, **deux modules N2 `metier` ne se parlent jamais directement** (`m_registre.mjs` interdit `metier → metier`). Ils convergent tous vers leur unique N2 `transverse` `<famille>-sync` (`metier → transverse`), ou coordonnent leurs actes à travers l’étage N3 de leur groupe familial.

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `m_services_apps.mjs` (`PF-J2S-0236`) ; `m_registre.mjs` (`PF-J2S-0001`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Sens ③ — Outil d’une famille A ↔ Outil d’une famille B (inter-familles)

Pour éviter que les familles ne s’enchevêtrent en un graphe ingérable, **tout appel direct entre deux outils de familles différentes est interdit par défaut** :

- **Blocage automatique par le moteur `M_`** : en N3, `OUT-MNT-01` (`grp_maintenance`) et `OUT-SUP-03` (`grp_supervision`) ne partagent aucun groupe `M_app_groups` actif → tout appel inter-N3 direct est rejeté par `verifierHabilitation`. En N2, aucun module d’une famille A ne peut déclarer un module d’une famille B dans `dependsOn` (`R5`, vérifié par `principles.test.mjs`).

Les **trois canaux normalisés et exclusifs** pour coordonner deux familles sont :

1. **Canal 1 — La table de communication pivot `EP_OUT_tool_states` (pilotage d’état & réactions 360°)** : lorsqu’un outil de Supervision (`OUT-SUP-03`) détecte un dépassement de capacité `T1 → T4` ou qu’un outil MCO (`OUT-MCO-01`) signale une sauvegarde 3-2-1 KO, il remonte son état via son `*-sync` dans `EP_OUT_tool_states` ; le Pilotage Programme consolide et répercute directives, fenêtres ou gels (`freezeActive`) vers la famille Maintenance via `DIRECTIVES.LIRE`.
2. **Canal 2 — Le bus d’événements `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`)** : lorsqu’une alerte critique en Supervision (`OUT-SUP-01`) doit ouvrir un incident en MCO (`OUT-MCO-02`), ou lorsqu’une régression de performance (`OUT-SUP-03`) ouvre un bug de déploiement, l’outil émet une enveloppe normalisée `RJSF-OPS-EVENT` vers `ops-tickets` (`onOpsEvent`), qui déduplique, trace et notifie le pivot.
3. **Canal 3 — Groupe transverse exceptionnel sur arbitrage ADR** : si un cas opérationnel majeur exigeait demain un appel N3 synchrone direct entre deux outils précis de deux familles distinctes (ex. transfert direct d’un profil capacitaire `OUT-SUP-03` → `OUT-MNT-01`), il ne peut être ouvert que par **un arbitrage ADR validé dans `ops-gouvernance`** inscrivant un groupe dédié limité à ces deux seuls membres dans `M_app_groups`, sans jamais fusionner les familles.

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-gouvernance` (`PF-J2N-0241`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Sens ④ — Intra-Pilotage : entre les cinq middlewares du Pool N2 #1

À l’intérieur du Versant Orchestrateur, les `5` middlewares du Pool N2 #1 communiquent en **maillage bidirectionnel 360°** autour de `ops-etats-outils` :
- **Sortant du Pivot (`onToolStateChange`)** : vers `ops-savoir` (météo `EP_OUT_tools` + alerte externe P1), `ops-gouvernance` (`PRG_gaps` bloquant), `ops-tickets` (ticket P1/P2 dédupliqué) et `ops-mco` (`mco_coverage_evaluated`).
- **Entrant vers le Pivot (`enregistrerSignalN2` & extensions P6)** : `ops-savoir` fournit `opsRbacVerifier` et `opsCatalogueOutilsSource` et reçoit `Cmd+K` / `PortalCardContract` ; `ops-gouvernance` pousse les preuves terrain ; `ops-tickets` pousse `ticket_sync` et `onOpsEvent` ; `ops-mco` pousse chaque `mco_run`.
- **Trois garde-fous anti-boucles** : séparation des portes d’entrée (`cibleSavoirSeul: true` sur `enregistrerSignalN2`), marqueur transactionnel `_depuisPivotOutil: true` sur les créations automatiques, et déduplication déterministe par balise ouverte.

:::detail Clés Pivots `PF-*` (section)
`ops-savoir` (`PF-J2N-0163`) ; `EP_OUT_tools` (`PF-J2M-0714`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `PRG_gaps` (`PF-J2M-0719`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Sens ⑤ — Habitacle Angular ↔ Bi-CHUB 4/4 ↔ Moteur `#2` & Pivots Autonomes (`:3430` / `:3440`)

- **Frontière #1 stricte** : aucun composant Angular (`@Component`) n’appelle `fetch` ou `HttpClient` directement ; tout passe par sa Zone Tampon (`*.relais.ts` / `*.controller.ts`) puis par l’unique client `web/src/app/chub/` (`controle:chub = 0`).
- **Temps réel unifié** : `m_http.mjs` s’abonne aux changements des DataManagers et diffuse les événements sur le flux SSE `/api/chub/flux`.
- **Routage Bi-CHUB vers les Pivots Autonomes (Financement détaché de J2)** : le dispatcheur Bi-CHUB (`:3400`) aiguille directement `8/13` demandes `CHUB.2IAM.*` vers le **Pivot Autonome 2IAM (`:3430`)** et les `6` demandes `CHUB.MOTEUR_FINANCEMENT.*` vers le **Pivot Autonome Financement (`:3440`, Option 3A)**. Tout flux financier local `j2::` depuis la Jambe 2 est supprimé (`jambe2Detachee: true`, `MODULES_EXCLUS_JAMBE2_FINANCEMENT`).

:::detail Clés Pivots `PF-*` (section)
`m_http.mjs` (`PF-CHS-0024`) ; `financement` (`PF-J2N-0692`) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Sens ⑥ — Jambe 2 ↔ Jambe 1 (autonomie temporaire & raccrochage JSON)

- **En mode nominal `bi-jambe` (4/4 upstreams actifs)** : Jambe 1 (`:3410`), Jambe 2 (`:3420`), Pivot `2IAM` (`:3430`) et Pivot `Financement` (`:3440`) tournent simultanément derrière `plateforme-topologie.json` (`rjs-plateforme-topologie-v2`, modes `bi-jambe`, `jambe2-seule`, `jambe1-seule`, `federe`). Le garde-fou SHA-256 `controle:gel-jambe1` (`1 381` fichiers) reste activable/rescellable.
- **Observation inter-jambes** : tout futur suivi des applications Jambe 1 (`metier-sync`) passera exclusivement par le bus Bi-CHUB en lecture seule, sans aucun accès local Moteur `#2` aux données financières.

:::retenir
Les six sens de communication couvrent **100 % des interactions possibles** sur la Jambe 2 : aucune zone grise, aucun couplage caché, et chaque interdiction est appliquée mécaniquement par `M_`, `M_app_groups`, `P1–P6`, RBAC ou PostgreSQL 17.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::
