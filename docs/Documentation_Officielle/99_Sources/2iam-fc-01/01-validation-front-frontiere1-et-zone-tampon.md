---
titre: Frontière #1 Angular : Anneau 1 pur, ForgeStore et amont CHUB
courant: Frontière #1 & Anneau 1 Pur
chapeau: Comment 2IAM Forecast s’intègre dans les 6 vues Angular de Forge Forecast en Anneau 1 pur (69 séquences, 0 ID long), strictement EN AMONT de CHUB et sans aucun couplage RJSF TM.
image: chaîne complète 2IAM Forecast : Front Angular Anneau 1 pur et Client 2IAM en amont de Bi-CHUB, puis 4 modules N2, 2 relais 2m_shell et SSOT PG 17 "2IAM"
---
## Directive `rjs-2iam.directive.ts` en mode séquence Anneau 1 pur

Ancrée dans **`web/src/app/suite-cadre/rjs-2iam.directive.ts`** (`PF-IF1-0002` `Rjs2iamDirective`, `PF-IF1-0003` `Rjs2iamStatusForDirective`, `PF-IF1-0004` `Rjs2iamActionResult`, `PF-IF1-0005` `Rjs2iamDirective.attributExtrait`), la paire de directives `[rjs2iam]` et `[rjs2iamStatusFor]` applique la **Frontière #1** en **Anneau 1 pur** : les templates Angular ne portent ni logique `2IAM` ni identifiant long `N3...`/`N2...`, mais exclusivement un entier de séquence (`1..94`) et un nom d’attribut court lisible (`attribut="..."`).

| Directive / Entrée (`PF-IF1-0002..0005`) | Attributs DOM projetés en Anneau 1 pur (`1..N`) | Rétrocompatibilité ID long (`N3...`/`N2...`) |
| :--- | :--- | :--- |
| **`[rjs2iam]`** (`rjs2iam="46"`, `attribut="ACT_CHUB_SIMULER"`) | `data-2iam-seq="46"`, **`data-2iam-attribut="ACT_CHUB_SIMULER"`**, `data-2iam-id="46"`, `data-2iam-kind` | `data-2iam-seq` vaut `null` ; `data-2iam-id` porte l’ID complet et `data-2iam-attribut` extrait le suffixe après `AND` |
| **`[rjs2iamTarget]`** / **`[rjs2iamBackend]`** | **`data-2iam-target-seq="40"`**, **`data-2iam-backend-seq="93"`**, `data-2iam-target`, `data-2iam-backend` | Attributs `*-seq` à `null` ; `data-2iam-target` et `data-2iam-backend` restent servis |
| **`[rjs2iamStatusFor]`** + **`[rjs2iamResult]`** | **`data-2iam-status-seq="46"`**, `data-2iam-status-for="46"`, `data-2iam-backend`, `data-2iam-run-id`, `data-2iam-status`, `data-2iam-result-code` | Identique avec l’ID complet sur `data-2iam-status-for` |

L’interface **`Rjs2iamActionResult`** (`PF-IF1-0004`, `protocol: '2IAM-FORECAST-1.0'`) transporte simultanément identifiants canoniques et séquences dans `_2iamResult` (`triggerUiId` / `triggerSeq`, `targetUiId` / `targetSeq`, `backendActionId` / `backendSeq`, `chubDemande`, `runId`, `status`, `resultCode`, `summary`, `startedAt`, `finishedAt`, `durationMs`).

## Purge intégrale de `web/src/app/forge/` : `69` séquences et `0` ID long

Depuis le Lot 4A, le code applicatif **`web/src/app/forge/`** est intégralement purgé des identifiants longs (`0` occurrence `N3...`/`N2...`, hors cas unitaires dédiés à la rétrocompatibilité). La table gelée **`FORGE_SEQ`** dans **`web/src/app/forge/tampon/forge.seq-2iam.ts`** (synchronisée avec `api/data/2iam/2iam-mapping.lock.json` et `"2IAM"."2M_seq_mapping"`) centralise les seules séquences utiles au front : écrans (`1`, `2`, `3`, `4`, `40`), contrôles/zones (`5` à `49`) et actions back de secours (`53` à `94`).

Deux points d’ergonomie et de propreté sont spécifiquement verrouillés :
- **Zone `49` factorisée (`ZONE_RESULTAT_CHUB`)** dans `forge-chub.page.ts` (`PF-J2A-0079`) : un bloc unique piloté par le signal `statutZoneChub()` bascule `[rjs2iamStatusFor]` et `[rjs2iamResult]` entre `'46'` (Dry-Run) et `'47'` (Appliquer) sans dupliquer de DOM ;
- **Inspecteur global `21` (`ZONE_INSPECTEUR_2IAM`)** dans `forge-cadre.page.ts` (`PF-J2A-0077`) : ancré sur `rjs2iam="21"`, il relaie le statut du dernier déclencheur via `triggerSeq` (ou repli `'21'`).

| Vue pilote Angular (`web/src/app/forge/...`) | Clé Pivot | Séquences (`1..94`) | IDs longs | Périmètre fonctionnel |
| :--- | :---: | :---: | :---: | :--- |
| `cadre/forge-cadre.page.ts` | `PF-J2A-0077` | `3` | `0` | Cadre `rjs-suite-shell`, onglet `41 → 40`, inspecteur **`21`** |
| `vues/forge-catalogue.page.ts` | `PF-J2A-0078` | `12` | `0` | Écran `1` (`/forge`), catalogue N3/N2, conformité `8` |
| `vues/forge-formulaire.page.ts` | `PF-J2A-0080` | `25` | `0` | Écran `2` (`/forge/creer`), champs `9..14`, Dry-Run `16`, Créer `17` |
| `vues/forge-manuel.page.ts` | `PF-J2A-0082` | `9` | `0` | Écran `3` (`/forge/manuel`), synchro `20`, MAJ code `24`, audit `25` |
| `vues/forge-logs.page.ts` | `PF-J2A-0081` | `3` | `0` | Écran `4` (`/forge/journal-2iam`), recherche journal `19` |
| `vues/forge-chub.page.ts` | `PF-J2A-0079` | `17` | `0` | Écran `40` (`/forge/chub`), filtres `45`, `46`, `47`, zone unique **`49`** |
| **Total 6 vues pilotes Forge** | `PF-J2A-0077..0082` | **`69`** | **`0`** | **Aller-retour Shadow Workspace `1..94 ↔ id_2iam` bit-à-bit prouvé** |

## Double indexation `ForgeStore` et positionnement strict EN AMONT de `CHUB`

Dans la Zone Tampon **`web/src/app/forge/tampon/forge.store.ts`** (`PF-J2A-0150` `ForgeStore`, `PF-J2A-0144` `ForgeStore.statutDe`) et **`forge.acces.ts`** (`PF-J2A-0149` `ForgeAcces`), la méthode interne `enregistrerStatut2iam` stocke chaque `_2iamResult` sous **toutes ses clés simultanément** : `triggerRef`, `String(triggerSeq)` et `triggerUiId`. Un composant Anneau 1 lit ainsi `store.statutDe('46')` pendant qu’un consommateur historique peut lire `store.statutDe('N3FRG452ANDACT_CHUB_SIMULER')` et obtenir exactement le même objet typé.

Les quatre règles Front-End sont strictement vérifiées en CI (`controle:chub`, `PF-GOU-0025` / `PF-GOU-0056`) :

1. **Présentation pure (`@Component`)** : aucune logique `2IAM` dans les templates — uniquement des attributs séquences `1..94` et `attribut="..."` (`PF-IF1-0002`).
2. **Vérité d’état portée par la Zone Tampon (`PF-J2A-0150`)** : une case désactivée reste verrouillée dans le template, dans `ForgeStore` et refusée en `422` côté protocole `2M9` et côté serveur `CHUB`.
3. **Positionnement STRICTEMENT EN AMONT de `CHUB`** : `2IAM` opère **en parallèle exact de l’IHM Angular**, côté appelant, jamais en dessous ni en contournement du goulet `POST /api/chub/demande` (`PF-CHF-0019`, `PF-CHF-0020`). Humain et IA franchissent exactement la même porte.
4. **Découplage total `2IAM ≠ RJSF TM` & transparence SSE** : les libellés humains demeurent dans `RJSF TM` (`api/src/produit/textes/contenus/`), sans jamais affecter les séquences `1..94`, tandis que le flux SSE `/api/chub/flux` reflète en direct les effets validés.

{{figure: ancrageForecast2iam | Architecture bout-en-bout de 2IAM Forecast (Lots 1–4) :: Front Angular Anneau 1 pur et Client 2IAM opèrent strictement EN AMONT de Bi-CHUB ; en aval, les 4 modules N2 et les 2 seuls relais 2m_shell connectent le SSOT PG 17 "2IAM" (31 tables) et la frontière "Operations".}}
