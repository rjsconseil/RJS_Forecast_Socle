---
titre: Console Paramètres CHUB et Visualiseur d’IDs 2IAM
chapeau: Spécification UI exacte des deux composants phares de la V1 : le Visualiseur d’IDs découpé par segments et la Console Paramètres CHUB (Multi-Instances + Table 4 colonnes Amont / Aval / Nom / Valeur).
---
## Le Visualiseur d’IDs 2IAM découpé (`<rjs-id2iam-pill>`)

Pour concilier une **grammaire machine compacte sans séparateur** (`N2VCI352ANDBACK_VERIFIER_COHERENCE_IDS`) et une **lecture humaine immédiate** (sans piège visuel sur le séquenceur auto-délimitant où `352` signifie `#35`), l’Interface V1 introduit un composant Angular pur et réutilisable **`<rjs-id2iam-pill>`** alimenté directement par `analyserId2iam()`.

{{figure: visualiseurIdDecoupe | Décomposition visuelle d’un ID 2IAM par <rjs-id2iam-pill> :: Cinq pastilles colorées distinctes rendent l’espace (N2/N3), le trigramme, le rang brut (#35) + code (352), le marqueur END/AND et l’attribut code lisibles en un dixième de seconde.}}

Le composant est affiché partout où un ID apparaît (Écran 4 Usine IDs, Écran 6 Journal Back, Bandeau Inspecteur `ZONE_INSPECTEUR_2IAM`) et propose au clic :
- **Copie 1-clic** de la chaîne brute machine (`N2VCI352ANDBACK_VERIFIER_COHERENCE_IDS`) ;
- **Infobulle de localisation** : fichier source + numéro de ligne + état `synchroniseJson (0/1)` ;
- **Mode compact / étendu** : pastilles courtes dans les tableaux denses, détail complet dans le tiroir et l’Inspecteur.

:::detail Clés Pivots `PF-*` (section)
`analyserId2iam` (`PF-J2S-0962`) — Onglet(s) : `04d_J2_m_shell`.
:::

## La Console Paramètres CHUB (`N3FRG392END` · `/forge/chub`)

### Volet 1 · Comportement Multi-Instances & Cellules CHUB

Placé en tête d’écran pour répondre à l’exigence de visibilité immédiate sur le passage à l’échelle de la plateforme :
- **Mode topologique (`CHAMP_CHUB_MODE`)** : `jambe2-seule` | `bascule` | `bi-jambe` *(actif)* | `federe` ;
- **Activation Multi-Instances (`CHAMP_CHUB_MULTI_ACTIF`)** : interrupteur booléen déterminant si CHUB lance une ou plusieurs instances derrière le dispatcheur ;
- **Nombre d’instances & Cellules (`CHAMP_CHUB_NB_INSTANCES`)** : compteurs dédiés `nbInstances Jambe 1`, `nbInstances Jambe 2`, et table des cellules (`1 000 | 10 000 | 100 000` utilisateurs, stratégie `chaude | tiede | reveil_demande`, variable `pgUrlEnv`) ;
- **Sécurité d’exécution obligatoire** : le bouton `Appliquer` (`ACT_CHUB_APPLIQUER`) reste désactivé (`disabledReason: "Exécuter d’abord une simulation Dry-Run"`) tant que `Simuler` (`ACT_CHUB_SIMULER`) n’a pas vérifié l’absence de conflit de ports/schémas et la validité de `plateforme-topologie.json`.

### Volet 2 · Table Canonique de TOUS les Paramètres CHUB (`4` colonnes obligatoires)

Alimentée en lecture live par la Ligne de Service #5 (`dev-fab-chub` / `N2FCH382END`, agrégeant `plateforme-topologie.json`, l’environnement runtime masqué et les paramètres routés `REG_parameters` / `ops-2iam` / `ops-mco`), cette table (`N3FRG642ANDZONE_TABLE_CHUB`) affiche **strictement les 4 colonnes obligatoires** (complétées par un badge d’origine `json | env | bdd` et filtrables depuis le rail droit MPV) :

| Amont *(émetteur / source)* | Aval *(cible routée par CHUB)* | Nom du paramètre | Valeur active *(extraits réels)* |
| :--- | :--- | :--- | :--- |
| `plateforme-topologie.json` / UI Forge | Dispatcheur Bi-CHUB → `CHUB #1 & #2` | `topologie.mode` | `bi-jambe` |
| UI Forge (`/forge/chub`) / JSON | Orchestrateur `start.mjs` → Instances CHUB | `topologie.multiInstancesActif` | `true` *(bi-jambe)* |
| UI Forge (`/forge/chub`) / JSON | `CHUB #1` (`serveur-jambe1.mjs`) | `topologie.jambe1.nbInstances` | `1` *(extensible `1..N`)* |
| UI Forge (`/forge/chub`) / JSON | `CHUB #2` (`serveur-jambe2.mjs`) | `topologie.jambe2.nbInstances` | `1` *(extensible `1..N`)* |
| UI Forge (`/forge/chub`) / Annuaire | Dispatcheur → Cellules PG dédiées | `topologie.cellules[].capaciteCible` | `10000` *(1k / 10k / 100k)* |
| `plateforme-topologie.json` | `CHUB #1` (Jambe 1) | `jambe1.modeLivraison` | `demo` *(ou `nue` DSI)* |
| En-tête HTTP client / `ChubClient` | Dispatcheur Bi-CHUB → Jambe cible | `routageChub.enteteCible` | `x-rjs-jambe` |
| `POST /api/chub/demande` | `CHUB #2` (`Program` + `Operations`) | `routageChub.prefixesDemandesJambe2` | `CHUB.OPS., PRG., EXP., DEV., 2IAM.` |
| Env serveur (`m_http.mjs`) | Bus CHUB (`/api/chub/demande`) | `SOCLE_CHUB_RATE_LIMIT` / `WINDOW_MS` | `600 req / 60000 ms` |
| Env serveur (`m_http.mjs`) | Flux temps réel SSE (`/api/chub/flux`) | `SOCLE_MAX_SSE` / `MAX_SSE_PER_USER` | `1000` / `10` |
| Env serveur (`m_auth.mjs`) | Cookies HMAC HttpOnly CHUB #1 & #2 | `SOCLE_AUTH_SECRET` | `***` *(masqué, jamais exposé)* |
| `plateforme-topologie.json` (`sso`) | Projection zéro-secret J1 → J2 | `sso.actif` / `sso.ttlSyncSecondes` | `true` / `30 s` |
| `CHUB #1 & #2` (symétrique) | Moteur Financement (`"Financement"`) | `financement.schema` / `prefixeJambe2` | `"Financement"` / `"j2::"` |
| `CHUB.REG.*` (Administration) | Moteurs #1 & #2 → `REG_parameters` | `REG_parameters.*` *(dynamique)* | *(lu en direct par module)* |
| `CHUB.2IAM.*` / `CHUB.DEV.*` | `ops-2iam` (`"Operations"`) | `ops2iam.journalActif` / `latitudeDefaut` | `true` / `simulation_proposition` |

*(L’inventaire intégral des 27 paramètres recensés figure dans l’onglet `3. Console Paramètres CHUB` du classeur Excel `01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx`.)*

:::detail Clés Pivots `PF-*` (section)
`dev-fab-chub` (`PF-J2N-0044`) ; `REG_parameters` (`PF-J2M-0670`) ; `ops-2iam` (`PF-J2N-0110`) ; `ops-mco` (`PF-J2N-0367`) ; `start.mjs` (`PF-CHF-0035`) ; `serveur-jambe1.mjs` (`PF-J1I-0001`) ; `serveur-jambe2.mjs` (`PF-J2I-0001`) ; `ChubClient` (`PF-CHC-0068`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `02a_CHUB_Facade_Topo`.
:::
