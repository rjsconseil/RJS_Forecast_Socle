---
titre: Frontière #1 Angular, Directives [rjs2iam] et Anneau 1 Pur (Lot 4A)
courant: Frontière #1 & Anneau 1 Pur
chapeau: Intégrer 2IAM dans les écrans Angular de Forecast en mode séquence pur (0 ID long dans les sources Forge), sans aucune logique dans les templates, sans jamais contourner CHUB et sans aucun couplage avec RJSF TM.
image: la Frontière #1 séparant un template Angular pur en séquences 1..94 d’une Zone Tampon doublement indexée
---
## La directive `rjs-2iam.directive.ts` en mode séquence Anneau 1 pur

Située dans `web/src/app/suite-cadre/rjs-2iam.directive.ts`, la paire de directives **`Rjs2iamDirective`** (`[rjs2iam]`) et **`Rjs2iamStatusForDirective`** (`[rjs2iamStatusFor]`) matérialise la **Frontière #1** en **Anneau 1 pur** (Lot 4A). Les templates HTML n’embarquent ni logique métier ni identifiant long `N3...`/`N2...` : ils portent uniquement des entiers positifs (`1..94`) et un nom d’attribut court lisible (`attribut="..."`).

| Directive / Entrée | Attributs DOM projetés en mode séquence (`1..N`) | Rétrocompatibilité ID long (`N3...`/`N2...`) |
| :--- | :--- | :--- |
| **`[rjs2iam]`** (`rjs2iam="46"`, `attribut="ACT_CHUB_SIMULER"`) | `data-2iam-seq="46"`, `data-2iam-id="46"`, **`data-2iam-attribut="ACT_CHUB_SIMULER"`** (résolu depuis `attribut="..."` même sans `AND`), `data-2iam-kind` | `data-2iam-seq` vaut `null` ; `data-2iam-id` porte l’ID complet et `data-2iam-attribut` extrait le suffixe après `AND` |
| **`[rjs2iamTarget]`** / **`[rjs2iamBackend]`** | `data-2iam-target-seq="40"`, `data-2iam-backend-seq="93"`, `data-2iam-target`, `data-2iam-backend` | `data-2iam-target-seq` / `data-2iam-backend-seq` valent `null` ; les attributs `data-2iam-target` / `data-2iam-backend` restent renseignés |
| **`[rjs2iamStatusFor]`** + **`[rjs2iamResult]`** | **`data-2iam-status-seq="46"`**, `data-2iam-status-for="46"`, `data-2iam-target`, `data-2iam-backend`, `data-2iam-run-id`, `data-2iam-status`, `data-2iam-result-code` | Identique avec l’ID déclencheur complet sur `data-2iam-status-for` |

L’interface TypeScript **`Rjs2iamActionResult`** (`protocol: '2IAM-FORECAST-1.0'`) transporte simultanément les identifiants canoniques et leurs numéros de séquence dans `_2iamResult` : `triggerUiId` / **`triggerSeq`**, `targetUiId` / **`targetSeq`**, `backendActionId` / **`backendSeq`**, ainsi que `chubDemande`, `runId`, `status`, `resultCode`, `summary`, `startedAt`, `finishedAt` et `durationMs`.

## Purge intégrale de `web/src/app/forge/` : `0` ID long et `69` séquences

Depuis le **Lot 4A**, la totalité du code applicatif **`web/src/app/forge/`** (hors cas de test dédiés à la rétrocompatibilité dans `forge.spec.ts`) est **100 % purgée des IDs longs** (`0` occurrence `N3...` ou `N2...`) :

1. **Table Anneau 1 pure `web/src/app/forge/tampon/forge.seq-2iam.ts`** : exporte la constante gelée `FORGE_SEQ` (`Object.freeze`) recensant les seules séquences utiles au front : écrans (`1`, `2`, `3`, `4`, `40`), contrôles et zones (`5` à `49`) et actions back de secours (`53` à `94`). Toute traduction `seqCode ↔ id_2iam` s’effectue exclusivement côté serveur (`ops-2iam` en RAM `O(1)` et Moteur `2IAM`).
2. **Zone `rjs2iam="49"` factorisée en 1 bloc unique** dans `web/src/app/forge/vues/forge-chub.page.ts` : l’affichage du verdict `ZONE_RESULTAT_CHUB` ne duplique plus deux blocs conditionnels ; le signal calculé `statutZoneChub()` bascule proprement `[rjs2iamStatusFor]` et `[rjs2iamResult]` entre `'46'` (Dry-Run) et `'47'` (Appliquer).
3. **Inspecteur global `rjs2iam="21"`** dans `web/src/app/forge/cadre/forge-cadre.page.ts` : la zone `ZONE_INSPECTEUR_2IAM` est ancrée sur la séquence `21` avec `[rjs2iamStatusFor]="res2iam.triggerSeq ? String(res2iam.triggerSeq) : (res2iam.triggerUiId ?? '21')"`.
4. **Couverture exhaustive des `69` attributs séquences sur les 6 vues pilotes** :

| Fichier vue pilote Angular (`web/src/app/forge/...`) | Attributs séquences (`1..94`) | IDs longs (`N3...`/`N2...`) | Rôle principal |
| :--- | :---: | :---: | :--- |
| `cadre/forge-cadre.page.ts` | `3` | `0` | Cadre `rjs-suite-shell`, bouton `41 → 40`, inspecteur `rjs2iam="21"` |
| `vues/forge-catalogue.page.ts` | `12` | `0` | Écran `1` (`/forge`), navigation création/édition, conformité |
| `vues/forge-formulaire.page.ts` | `25` | `0` | Écran `2` (`/forge/creer`), champs N3/N2, Dry-Run `16`, Créer `17` |
| `vues/forge-manuel.page.ts` | `9` | `0` | Écran `3` (`/forge/manuel`), synchro `20`, MAJ code `24`, audit `25` |
| `vues/forge-logs.page.ts` | `3` | `0` | Écran `4` (`/forge/journal-2iam`), recherche journal `19` |
| `vues/forge-chub.page.ts` | `17` | `0` | Écran `40` (`/forge/chub`), filtres `45`, Dry-Run `46`, Appliquer `47`, zone unique `49` |
| **Total 6 vues pilotes Forge** | **`69`** | **`0`** | **Aller-retour Shadow Workspace (`1..94 → id_2iam → 1..94`) 100 % bit-à-bit prouvé** |

## Double indexation `ForgeStore` et les quatre règles Front-End

Dans la Zone Tampon **`web/src/app/forge/tampon/forge.store.ts`**, la méthode privée `enregistrerStatut2iam` alimente le signal `statutsParElementUi` sous **toutes les clés disponibles** (`triggerRef`, `String(resultat.triggerSeq)` et `resultat.triggerUiId`). Un composant en Anneau 1 pur lit donc indifféremment **`store.statutDe('46')`** pendant qu’un consommateur historique peut encore consulter **`store.statutDe('N3FRG452ANDACT_CHUB_SIMULER')`** et obtenir exactement la même enveloppe `_2iamResult` (portant `triggerSeq`, `targetSeq` et `backendSeq`). En Classe A, `naviguer2iam('5', '2', '/forge/creer')` remplit instantanément `triggerSeq: 5` et `targetSeq: 2` sans aucun appel serveur.

Les quatre règles fondatrices Front-End demeurent strictement verrouillées :

1. **Présentation pure** : aucune logique `2IAM` dans les templates HTML — seuls les attributs séquences `1..94` y figurent.
2. **Vérité d’état portée par la Zone Tampon** (`ForgeStore` / `ForgeAcces`) : un contrôle désactivé reste verrouillé visuellement, dans le store et côté serveur `CHUB`.
3. **Passage obligatoire par le Goulet `CHUB` (`controle:chub`)** : humain comme IA transitent exclusivement par `POST /api/chub/demande` ; **`2IAM` est placé strictement EN AMONT de `CHUB`** (en parallèle exact de l’IHM Angular, zéro contournement et zéro verrue sous `CHUB`).
4. **Découplage absolu `2IAM ≠ RJSF TM`** : les libellés humains restent gérés par `TextePipe` / `RJSF TM` (`api/src/produit/textes/contenus/`). Renommer ou traduire un bouton ne modifie jamais son couple `seqCode / id_2iam`.

{{figure: architecture2iamForecast | Chaîne live complète de 2IAM Forecast (Lots 1–4) : Front Angular Anneau 1 pur (69 séquences, 0 ID long), Zone Tampon ForgeStore, Dispatcheur Bi-CHUB (:3400) & 13 demandes CHUB.2IAM.*, 4 modules N2, 2 relais 2m_shell autorisés et schéma SSOT PG 17 "2IAM" (31 tables). :: Aucun des 1 381 fichiers scellés de la Jambe 1 n’est impacté.}}
