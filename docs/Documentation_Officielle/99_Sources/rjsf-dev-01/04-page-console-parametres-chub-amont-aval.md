---
titre: Page dédiée — Console et Registre des Paramètres CHUB (Amont / Aval & Multi-Instances)
chapeau: Spécification normative de l’écran maître de pilotage CHUB dans Forge Forecast : comportement multi-instances et cartographie intégrale Amont → CHUB → Aval de chaque paramètre.
image: De l’Amont (UI, 2IAM, JSON, env) vers CHUB (multi-instances et routage) jusqu’à l’Aval (N3, N2, M_, F_, PG 17) dans une table canonique à 4 colonnes.
---
## Exigence produit fondatrice

Parce que **CHUB est la frontière unique** entre tout ce qui est au-dessus (Coquille, Humains, IA `2IAM`) et tout ce qui est en dessous (Jambes `:3410/:3420`, Pivots Autonomes `:3430` `2IAM` & `:3440` Financement, Cellules, Modules N3/N2, Moteurs `M_`/`F_`/`2M_`, PostgreSQL 17 à **5 schémas**), **`Forge Forecast` embarque une page dédiée de premier rang déjà livrée en V1 (`/forge/chub`)** — servie par **`dev-fab-chub`** et **`dev-introspection`** (`CHUB.DEV.CHUB.PARAMETRES.LIRE` / `SIMULER` / `APPLIQUER`, avec extension cible `dev-fab-topologie` en V2/V3) — permettant de **voir, comprendre et piloter 100 % des paramètres de CHUB en un seul endroit**.

{{figure: consoleParametresChub | Console & Registre Paramètres CHUB dans Forge Forecast :: Deux volets complémentaires alimentant une table canonique unique à 4 colonnes obligatoires (Amont, Aval, Nom du paramètre, Valeur active) pilotable par l’humain et par 2IAM.}}

:::detail Clés Pivots `PF-*` (section)
`dev-fab-chub` (`PF-J2N-0044`) ; `dev-introspection` (`PF-J2N-0067`) ; `CHUB.DEV.CHUB.PARAMETRES.LIRE` (`PF-J2A-0010`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Volet 1 — Paramètres techniques de CHUB & Pilotage Multi-Instances

Ce premier volet expose et permet de configurer (toujours en **Dry-Run → Validation → Certification**) le **comportement propre du Goulet CHUB** et sa capacité à **lancer une ou plusieurs instances** :

| Famille technique CHUB | Paramètres pilotables | Comportement contrôlé |
| --- | --- | --- |
| **Activation & Mode Multi-Instances** | `topologie.mode` (`jambe2-seule \| bascule \| bi-jambe \| federe`), `topologie.multiInstancesActif` (`true \| false`) | Détermine si CHUB fonctionne en instance unique ou déploie plusieurs instances indépendantes derrière la façade Bi-CHUB. |
| **Nombre d’instances & Cellules** | `topologie.jambe1.nbInstances`, `topologie.jambe2.nbInstances`, `topologie.cellules[]` (`cellId`, `capaciteCible: 1000 \| 10000 \| 100000`, `strategie: chaude \| tiede \| reveil_demande`, `pgUrlEnv`) | Définit **explicitement le nombre d’instances CHUB** à lancer par jambe ou par cohorte d’utilisateurs, avec contrôle automatique anti-conflit de ports et de schémas. |
| **Réseau, Proxy & SSE** | `facade.portProduction`, `facade.portDevDispatcheur`, `SOCLE_PROXY_TIMEOUT_MS`, `SOCLE_KEEP_ALIVE_MS`, `SOCLE_MAX_SSE`, `SOCLE_MAX_SSE_PER_USER`, `SOCLE_BODY_LIMIT` | Dimensionne les délais réseau, le multiplexage temps réel `/api/chub/flux` et la taille maximale d’enveloppe JSON. |
| **Sécurité, SSO & Débit** | `SOCLE_AUTH` (`local \| required`), `sso.actif`, `sso.ttlSyncSecondes`, `SOCLE_CHUB_RATE_LIMIT`, `SOCLE_CHUB_RATE_WINDOW_MS`, `SOCLE_ALLOWED_HOSTS`, `SOCLE_ALLOWED_ORIGINS` | Verrouille l’authentification HMAC, la projection SSO zéro-secret inter-instances, le filtrage CSRF/CORS et le rate-limiting CHUB. |
| **Règles de Routage CHUB** | `routageChub.enteteCible` (`x-rjs-jambe`), `routageChub.enteteCellule` (`x-rjs-cell-id`), `routageChub.prefixesDemandesJambe2[]`, `jambe1.modeLivraison` (`demo \| nue`) | Fixe les règles de dispatch entre `CHUB #1`, `CHUB #2` et les futures `Cellules-1..N`, ainsi que le basculement Livraison Nue DSI. |

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2I-0001..PF-J2I-0003` (04a_J2_CHUB_Instance_SSO) — Onglet(s) : `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`, `04a_J2_CHUB_Instance_SSO`.
:::

## Volet 2 — Tous les paramètres transitant par CHUB vers les étages du dessous

Ce second volet agrège en lecture live (via `dev-introspection`) **l’intégralité des paramètres qui traversent CHUB et sont routés vers les couches inférieures** (`N3`, `N2`, `M_`, `F_`, `PG 17`) : réglages système `REG_parameters`, profils applicatifs N3 `M_app_module_params`, formules SQL `M_formulas`, paramètres de demandes CHUB (`champs-chub.json`), paramètres MCO (`opsMco.*`) et paramètres `2IAM` (`2iam.*`).

:::detail Clés Pivots `PF-*` (section)
`dev-introspection` (`PF-J2N-0067`) ; `REG_parameters` (`PF-J2M-0670`) ; `M_app_module_params` (`PF-J2M-0633`) ; `M_formulas` (`PF-J2M-0650`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Modèle de table canonique obligatoire (`4` colonnes clés)

Chaque ligne affichée dans la Console Paramètres CHUB (Volet 1 comme Volet 2) expose **systématiquement les quatre informations obligatoires** demandées, enrichies de l’origine (`usine | json | bdd | env`) et du masquage strict des secrets (`***`, zéro fuite) :

| Amont *(qui émet / configure)* | Aval *(où CHUB route)* | Nom du paramètre | Valeur active |
| --- | --- | --- | --- |
| `plateforme-topologie.json` / UI Forge | `Dispatcheur Bi-CHUB` → `4/4 upstreams` (`:3410/:3420/:3430/:3440`) | `topologie.mode` | `bi-jambe` |
| UI Forge (`/forge/chub`) / JSON | `Orchestrateur start.mjs` → `CHUB #1` (`:3410`) | `topologie.jambe1.nbInstances` | `1` *(extensible `1..32`)* |
| UI Forge (`/forge/chub`) / JSON | `Orchestrateur start.mjs` → `CHUB #2` (`:3420`) | `topologie.jambe2.nbInstances` | `1` |
| Annuaire login + Cookie `rjs_session` | `Dispatcheur` → `Cellule-N (PG_N)` | `topologie.cellules[].capaciteCible` | `10000` *(mode cellulaire)* |
| `plateforme-topologie.json` | `CHUB #1` (`serveur-jambe1.mjs`) | `jambe1.modeLivraison` | `demo` *(ou `nue` DSI)* |
| Env serveur (`site.env`) | `CHUB #1 & #2` (`m_http.mjs`) | `SOCLE_CHUB_RATE_LIMIT` | `600 req/min` |
| Env serveur (`site.env`) | `CHUB #1 & #2` (`m_auth.mjs`) | `SOCLE_AUTH_SECRET` | `*** (masqué)` |
| En-tête HTTP / `CHUB.OPS.*` | `CHUB #2` → `Pool N2 #1 ("Operations")` | `routageChub.prefixesDemandesJambe2` | `CHUB.OPS., PRG., EXP., DEV., 2IAM.` |
| Console CHUB / `CHUB.DEV.CHUB.PARAMETRES.*` | `Moteur #1/#2` → `REG_parameters` | `reglages.<domaine>.<cle>` | *(valeur lue en BDD)* |
| Moteur Financement / `CHUB.MOTEUR_FINANCEMENT.*` | `Pivot Autonome Financement (:3440)` → `"Financement"` (`Option 3A`) | `financement.rattachement` | `jambe1` (`jambe2Detachee: true`) |
| Profil App N3 (`CHUB.MPV.*`, `CHUB.PRG.*`) | `Moteur #1/#2` → `M_app_module_params` | `app.<id>.<service>.<param>` | *(profil N3 actif)* |
| Console MCO / `CHUB.OPS.MCO.*` | `CHUB #2` → `ops-mco` (`"Operations"`) | `opsMco.intervalleCycleMinutes` | `15` |
| Console `2IAM` / `CHUB.2IAM.*` | `Dispatcheur` → `Pivot Autonome 2IAM (:3430 · "2IAM")` | `moteursAutonomes.2iam.port` | `3430` (`8/13` demandes directes) |

:::retenir
Cette Console Paramètres CHUB rend **100 % transparent** ce qui entre dans CHUB (**Amont**), ce que CHUB décide pour son propre multi-instanciation, et où chaque paramètre atterrit en dessous (**Aval**) — aussi bien pour l’administrateur humain que pour une IA via les codes **`forge.chub.params.*`** de `2IAM Forecast`.
:::

:::detail Clés Pivots `PF-*` (section)
`serveur-jambe1.mjs` (`PF-J1I-0001`) ; `m_http.mjs` (`PF-CHS-0024`) ; `m_auth.mjs` (`PF-CHS-0035`) ; `REG_parameters` (`PF-J2M-0670`) ; `budget` (`PF-J2N-0688`) ; `M_formulas` (`PF-J2M-0650`) ; `M_app_module_params` (`PF-J2M-0633`) ; `ops-mco` (`PF-J2N-0367`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03a_J1_CHUB_Instance`, `02b_CHUB_Serveur_Auth`, `04e_J2_Moteur2_Prg_Ops`.
:::
