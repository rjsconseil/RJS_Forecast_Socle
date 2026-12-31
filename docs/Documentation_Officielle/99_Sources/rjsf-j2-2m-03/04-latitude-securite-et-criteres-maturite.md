---
titre: Gouvernance 3 crans, anti-boucle CHUB ↔ 2IAM, verrous prod et maturité
courant: Gouvernance 3 Crans & Sécurité
chapeau: Une IA mandatée hérite toujours d’un cran parmi 3 (lecture_seule, simulation_proposition, execution_validee), encadré par la propagation stricte de la session/RBAC (AsyncLocalStorage), la double garde anti-boucle CHUB ↔ 2IAM (422) et deux verrous production natifs.
image: un sélecteur mécanique à trois crans relié aux verrous anti-boucle 422, AsyncLocalStorage, iso_strict et auto_allouer
---
## Frontière absolue : 4 Anneaux étanches (`Code` · `2M_` · `Hôte CHUB` · `Skill IA`)

**`2IAM` est un protocole et un jeu de normes, jamais une application métier.** Conformément à la **Constitution en 4 anneaux étanches** :

1. **Anneau 1 — Code existant de l’application hôte** : **uniquement** les attributs portant la séquence `1..N` (`[rjs2iam]="'46'"`, `data-2iam="46"`). Zéro logique `2IAM` dans le code métier.
2. **Anneau 2 — Moteur autonome `2m_moteur/` (SSOT `"2IAM"`, v2.0.0)** : protocole pur (`2M1–2M10`, `31` tables, `0` Bassine, `0` Catalogue de Modes), aucune logique RBAC hôte, aucun workflow humain d’approbation. Porte les deux verrous production natifs **`reconciliation.auto_allouer`** (`2M7`) et **`protocole.iso_strict`** (`2M9`).
3. **Anneau 3 — Application hôte (`N2`/`N3` & `CHUB`, relais `ops-2iam/pont-moteur-2iam.mjs`)** : authentification, propagation session/RBAC (`AsyncLocalStorage`), **3 crans de latitude**, double garde anti-boucle `CHUB ↔ 2IAM` (`422`) et journal horodaté ACID `EP_IAM_action_logs` (`actorType IN ('humain','ia','systeme')`).
4. **Anneau 4 — Guide opérateur IA externe (`SKILL-2IAM-FORECAST.md`, hors code `2m_moteur/`)** : document externe expliquant à toute IA (quel que soit son fournisseur) comment exploiter la Modélisation 3D (axes X/Y/Z), le Plan du Site, les Écrans Annotés et le client protocole amont.

## Cadre de référence des **3 crans de latitude IA** (retrait définitif de `autonomie_modes`)

En cohérence avec le retrait définitif du Catalogue de Modes stockés en v2.0.0, l’ancien 4e cran **`autonomie_modes` a été retiré** (vérifié automatiquement dans `api/test/2iam-lot4-bi-chub-live.test.mjs` sur `ops2iam.latitudeDefaut`). La gouvernance côté hôte repose désormais sur **3 crans nets**, plafonnés par les droits RBAC serveur de l’utilisateur humain (`min(cranDemande, cranUtilisateur, cranSession)`) avec comportement *Fail-Closed* sur **`lecture_seule`** :

| Cran | Code canonique (`ops2iam.latitudeDefaut`) | Droits exacts de l’IA | Usage recommandé |
| :---: | :--- | :--- | :--- |
| **`0`** | **`lecture_seule`** | Lecture de la projection `O(1)`, du Plan du Site, des Écrans Annotés, de la couverture ISO et de l’audit ; zéro appel d’écriture | Diagnostic, auto-instruction 3D, audit de cohérence |
| **`1`** | **`simulation_proposition`** *(défaut)* | Lecture + appels amont en *dry-run* / simulation + préparation de payloads et de parcours guidés sans validation serveur | Études d’impact, préparation de formulaires Forge & Console CHUB |
| **`2`** | **`execution_validee`** | Exécution réelle d’actions Classe B **explicitement validées** par l’utilisateur mandant, sous RBAC serveur, idempotence (`requestKey`), verrou `protocole.iso_strict` et journal ACID | Opérations métier réelles et lots validés |

> **État au 31 décembre 2026** : ces trois crans sont le cadre visé. Le réglage `ops2iam.latitudeDefaut` est déclaré mais aucun code ne le lit : `CHUB.2IAM.PROTOCOLE.EXECUTER` agit avec les droits du compte connecté, quel que soit le cran choisi.

## Double garde anti-boucle `CHUB ↔ 2IAM` & propagation stricte RBAC (`AsyncLocalStorage`)

Parce que `CHUB.2IAM.PROTOCOLE.EXECUTER` expose le moteur `2IAM` à travers le frontal Bi-CHUB tout en rappelant `CHUB` en amont pour exécuter l’action cible, le relais `ops-2iam/pont-moteur-2iam.mjs` verrouille **deux risques critiques** de sécurité et de disponibilité :

1. **Double garde anti-boucle `CHUB ↔ 2IAM` (blocage immédiat `422 FORBIDDEN_BY_RULE`)** :
   - **Garde 1 — Compteur de saut HTTP (`x-rjs-2iam-hop`)** : toute requête sortante du traducteur amont `creerTransportAmontChub` injecte l’en-tête **`x-rjs-2iam-hop: <hop + 1>`** (et `x-rjs-2iam-origin: 2m-moteur-v2`). Dès que la requête entrante porte **`x-rjs-2iam-hop >= 1`**, toute nouvelle récursion est immédiatement rejetée en **`422 FORBIDDEN_BY_RULE`** ;
   - **Garde 2 — Interdiction d’auto-appel protocole (`estDemandeRecursive2iam`)** : toute cible amont correspondant à **`CHUB.2IAM.PROTOCOLE.*`** (dont `CHUB.2IAM.PROTOCOLE.EXECUTER`) est bloquée en **`422 FORBIDDEN_BY_RULE`** avant même tout appel HTTP.
2. **Propagation stricte de la session & du RBAC utilisateur (`AsyncLocalStorage`)** :
   - `executerDansContexteHttp2iam` capture le contexte HTTP de la requête entrante (`cookie`, `authorization`, `userId`, `hop`) dans un **`AsyncLocalStorage`** Node.js isolé par requête asynchrone ;
   - `creerTransportAmontChub` propage exactement ces en-têtes (`cookie`, `authorization`, `x-user-id`) vers `POST /api/chub/demande` — garantissant **zéro élévation de droits** : une IA ne peut jamais exécuter une demande `CHUB` refusée à l’utilisateur humain qui l’a mandatée.

## Les deux verrous production natifs du Moteur `2IAM`

| Verrou natif (`2M4` `2M_reglages`) | Organe | Défaut | Effet lorsqu’activé / basculé en production |
| :--- | :---: | :---: | :--- |
| **`reconciliation.auto_allouer`** | `2M7` | `true` | Basculé à **`false`** (gel strict) : toute réplication Shadow Workspace introduisant un `id_2iam` non encore alloué est bloquée (`404`), empêchant toute dérive d’identifiants hors cycle |
| **`protocole.iso_strict`** | `2M9` | `false` | Basculé à **`true`** (mode production) : toute action Classe B sur `2M_EXT_4_surface_execution` dont `iso_verifie = false` est bloquée en **`422 FORBIDDEN_BY_RULE`** (`protocole.isoRequired`) |

## Les sept exigences non négociables de sécurité

Toute implémentation revendiquant la conformité `2IAM` (`RJSF-J2-2M-04`) doit prouver sept garanties :

1. **Authentification & RBAC côté serveur** : propagation intégrale de la session entrante (`AsyncLocalStorage`), zéro déclaration de droits côté client IA.
2. **Gouvernance 3 crans explicite et révocable** : `lecture_seule` / `simulation_proposition` / `execution_validee`, *Fail-Closed* sur `lecture_seule`.
3. **Versionnement strict du protocole, des contrats et des identifiants** : schéma `"2IAM"` auto-contrôlé (`2M_VIEW_integrite`, `2M_EXT_6_audit_coherence`).
4. **Concurrence optimiste, idempotence & verrou SHA-256** : `expectedRevision` / `requestKey` sur toute écriture Classe B, verrou SHA-256 (`409 STALE_VERSION`) sur toute réplication Shadow Workspace.
5. **Erreurs machine déterministes** : chaque refus (`422` case inactive, `422` prérequis manquants avec `cheminSuggere`, `422` `protocole.iso_strict`, `422` anti-boucle) renvoie un code stable.
6. **Journalisation ACID corrélée & purge des secrets** : `"2M_journal"` + `"Operations"."EP_IAM_action_logs"` (`actorType IN ('humain','ia','systeme')`, `triggerUiId`, `backendActionId`, `durationMs`), avec masquage récursif (`purgerSecrets`) des mots de passe, tokens et cookies.
7. **Double garde anti-boucle & zéro stockage d’intentions privées** : blocage `422` sur `x-rjs-2iam-hop >= 1` et `CHUB.2IAM.PROTOCOLE.*`, et zéro table Bassine dans `"2IAM"`.

## Guide externe `SKILL-2IAM-FORECAST.md` et critères de maturité `v0.3 → v1.0`

Le gabarit **`SKILL-2IAM-FORECAST.md`** (Anneau 4, strictement hors de `2m_moteur/`, rangé dans `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/`) permet à n’importe quelle IA externe (Claude, Gemini, GPT, modèle local) d’opérer une application hôte sans couplage fournisseur en suivant les axes **X / Y / Z** de la Modélisation 3D et le client protocole amont.

| Preuve | Critère vérifiable (`Autorité du Réel · GIAM V6`) | Statut (`v0.3` · `v2.0.0`) |
| :---: | :--- | :--- |
| **`P1`** | Moteur autonome pur SSOT `"2IAM"` (`31` tables, `0` doublon `"Operations"`, `0` Bassine, `0` Mode stocké) & contrôle statique CI | **Acquis** (`2iam-modele-2m`, `controle:moteur2iam = 0`) |
| **`P2`** | Pilote complet sur **`Forge Forecast`** (`94` IDs `1..94`, `Σ=4 465`, `6` demandes `CHUB.2IAM.*`, `4/4` classes `100 % ISO` amont Bi-CHUB, anti-boucle `422` & RBAC) | **Acquis** (`2iam-lot4-bi-chub-live`, `2m-moteur-l10-forecast`) |
| **`P3`** | Portabilité multi-hôtes & multi-IA (`3` montages : Nu · Mini-App HTTP externe · Forecast Bi-CHUB + `SKILL-2IAM-FORECAST.md`) | **Acquis** (`2m-moteur-l11-trois-montages`, 3/3 PASS) |
| **`P4`** | Hot path `O(1)` (`1,79 ms` méd. / `2,93 ms` P95 sur 40 écrans / 200 contrôles), verrous `protocole.iso_strict` & `reconciliation.auto_allouer`, stress `S01→S10` | **Acquis** (`2m-moteur-l09`, `stress-10-scenarios`) |
