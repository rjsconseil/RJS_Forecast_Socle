---
titre: Symétrie Bi-Jambe, sécurité et Clés Pivots PF-*
courant: Symétrie, Sécurité & Clés PF-*
chapeau: Comment l’Outil de Gestion du Programme & Ticketing s’inscrit dans la symétrie stricte Jambe 2 / Jambe 1, quels garde-fous techniques verrouillent son exploitation et comment chaque pièce du code est rattachée à sa Clé Pivot PF-*.
image: deux jambes jumelles sur un socle identique, isolées de panne en panne et reliées à la documentation par des clés pivots immuables
pieces: `M_transitions`, `M_envelopes`, `CHUB #2`, `PF-J2A-*`, `PF-J2N-*`, `PF-J2M-*`
---
## Symétrie parfaite Jambe 2 / Jambe 1

L’Outil **`RJSF-J2-EP-00`** ne repose sur aucun bricolage parallèle : il tourne sur **exactement le même socle technique** que les applications métier de la Jambe 1 (`RJSF-J2-EP-01` développe cette symétrie à l’échelle de toute la Suite) :

| Dimension architecturale | Jambe 1 (Plateforme Forecast) | Jambe 2 (Outil Programme & Ticketing) | Nature du lien |
| :--- | :--- | :--- | :--- |
| **Moteur du site** | Moteur `M_` `#1` (`"public"`) | Moteur `M_` `#2` (`"Program"` + `"Operations"`) | Même code noyau `m_noyau` et organes `M6→M9` |
| **Enveloppe JS** | `m_shell` (OM, états, lectures, idempotence) | Même `m_shell` + enregistrement isolé `exploitation/index.mjs` | Zéro divergence du noyau |
| **Moteur de Financement** | Accès direct à l’unique `"Financement"` (`F_`) | Accès symétrique **`j2::`** à l’unique `"Financement"` (`F_`) | Non dupliqué, isolation stricte par espace de noms |
| **Goulet d’API** | Instance `CHUB #1` (port `3410`) | Instance dédiée **`CHUB #2`** (port `3420`, SSO zéro-secret) | Isolation totale de panne prouvée (`200 OK` si `CHUB #1` coupé) |
| **Habitacle UI** | Cadre 0 + Cadre 1 MPV + `RJSF Texte Management` | Même Cadre 0 + Cadre 1 MPV (`suite-cadre`) + `RJSF TM` | Grammaire ergonomique unifiée |
| **Protection du périmètre** | `1 381+` fichiers scellés (`controle:gel-jambe1`) | Zéro écriture dans la Jambe 1 ; tests sur `"Program_<sch>"` | Étanchéité vérifiée en CI |

## Garde-fous de sécurité et de conformité

Chaque contrat sensible de `RJSF-J2-EP-00` fait l’objet d’une vérification automatisée exécutable sur PostgreSQL 17 réel :

| Garde-fou | Mécanisme vérifié dans le dépôt | Preuve / Commande de contrôle |
| :--- | :--- | :--- |
| **Zéro shell arbitraire MCO** | `COMMANDES_MCO_AUTORISEES` (`7` commandes `npm`), `execFile(..., { shell: false })`, masquage des URL et jetons | `api/src/modules/exploitation/commun/corpus-sync.mjs` / tests `ops-mco` |
| **Verrouillage d’états SQL** | Triggers `M_transitions` (`SQLSTATE 23514`) sur `PRG_programs`, `PRG_deliverables`, `PRG_decisions`, `EP_TCK_tickets`, `EP_OUT_tool_states` | `npm run base:verifier:jambe2` |
| **Souveraineté humaine RBAC** | Matrice 5 rôles (`PRG_role_assignments`), interdiction serveur au rôle `agent_ia` d’arbitrer, promouvoir ou lancer MCO réel | `shared/produit/rbac-ops.mjs` |
| **Intégrité 4 schémas PG 17** | `0` garantie non validée (`M_VIEW_garanties`), `0` lien orphelin (`M_VIEW_orphelins`), branchement `F_` vérifié (`TRIG_AFT_FN_miroir_enveloppes`) | `npm run base:verifier` |
| **Zéro calcul métier en JS** | 11 fonctions `FUNC_PRG_*`, 4 fonctions `FUNC_EP_*` (`TCK_sla`, `OUT_sante_live`, `OUT_pivot_360`, `OUT_avancement_familles`) + 7 lectures directes SQL | `programme-moteur2.sql` & `ops-n2-moteur2.sql` |
| **Isolation Bi-CHUB & Gel J1** | Coupure de `CHUB #1` sans impact sur `/programme` (`CHUB #2`) ; intégrité SHA-256 Jambe 1 intacte | `topologie-bi-chub.test.mjs` & `controle:gel-jambe1` |

## Clés Pivots `PF-*` de `RJSF-J2-EP-00`

Conformément à la chaîne de traçabilité **`PDF ↔ .md ↔ .xlsx ↔ 2IAM`** (`RJSF-ST-03`), chaque composant majeur de l’Outil Programme & Ticketing est ancré sur ses Clés Pivots `PF-*` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` :

| Domaine / Composant | Référence Clé Pivot `PF-*` | Onglet `.xlsx` de rattachement |
| :--- | :--- | :--- |
| **Habitacle Cadre 1 MPV & Directives `2IAM` Front** | `PF-IF1-0001..PF-IF1-0051` | `01b_IFACE_Cadre1_MPV_2IAM` |
| **Instance `CHUB #2` & SSO Zéro-Secret (`serveur-jambe2.mjs`)** | `PF-J2I-0001` | `04a_J2_CHUB_Instance_SSO` |
| **Application N3 `programme` (`PRG-00`, `63 CHUB.PRG.*`)** | `PF-J2A-0243` (plage `PF-J2A-0001..PF-J2A-0907`) | `04b_J2_Apps_N3_Exp_Forge` |
| **Middleware transverse `ops-etats-outils` (Pivot 360°)** | `PF-J2N-0140` | `04c_J2_MW_N2_Exp_Forge` |
| **Middleware transverse `ops-savoir` (KB, RBAC, PJ, Portail, Notif)** | `PF-J2N-0163` | `04c_J2_MW_N2_Exp_Forge` |
| **Middleware métier `ops-gouvernance` (Programmes, Gantt, Porte 8/8)** | `PF-J2N-0241` | `04c_J2_MW_N2_Exp_Forge` |
| **Middleware métier `ops-tickets` (Ticketing & `RJSF-OPS-EVENT`)** | `PF-J2N-0314` | `04c_J2_MW_N2_Exp_Forge` |
| **Middleware métier `ops-mco` (Ordonnanceur Cron & Liste blanche)** | `PF-J2N-0367` | `04c_J2_MW_N2_Exp_Forge` |
| **Middleware partagé `financement` (accès `j2::` sur `F_`)** | `PF-J2N-0692` | `04c_J2_MW_N2_Exp_Forge` |
| **Bus `CHUB.OPS.EMETTRE`, `PILOTER`, `contrat-echange-outils.mjs`** | `PF-J2S-0026`, `PF-J2S-0039`, `PF-J2S-0901` (plage `PF-J2S-0001..1087`) | `04d_J2_m_shell` |
| **Moteur `#2` : `15 PRG_*`, `EP_TCK_*`, `EP_OUT_*`, `M_transitions`** | `PF-J2M-0668`, `PF-J2M-0711..PF-J2M-0722` (plage `PF-J2M-0001..1999`) | `04e_J2_Moteur2_Prg_Ops` |
| **Gouvernance CI, Registres & Garde-fous (`controle:*`, `VCI-MAP`)** | `PF-GOU-0001..PF-GOU-0343` | `05_Gouvernance_CI_Liv` |

:::detail Pour poursuivre la lecture
L’intégration de **`RJSF-J2-EP-00`** au sein de l’architecture complète de la Suite d’Outils d’Exploitation (standard `EP_<TRIG>_*`, 12 trigrammes, 42 tables `"Operations"`, découpage 1 N3 par outil et matrice des flux inter-outils) fait l’objet du second document maître **`RJSF-J2-EP-01`**.
:::
