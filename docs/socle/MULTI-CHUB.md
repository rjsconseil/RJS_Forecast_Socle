# Plusieurs CHUB sur une même plateforme

Demande de Roosevelt (30/12/2026) : voir CHUB comme une interface qui pilote un lot d'applications à forte demande, entre le
niveau 3 et le moteur du site ; en avoir autant qu'on veut, chacun avec toutes ses couches et son propre moteur de Financement ;
et une jambe 2 qui ne dépend d'aucun CHUB.

## Le modèle

```
                       façade (une seule adresse)
        ┌──────────────────┼──────────────────┐
  CHUB principal      CHUB « retail »    CHUB « … »          jambe 2 (à part)
  applications N3     applications N3    …                   Programme, Exploitation, Forge
  services N2         services N2                            ses schémas, sa base si on veut
  moteur du site M_   moteur du site M_
  Financement F_      Financement F_ (copie)
        └──────── annuaire des comptes (signé) ───────────────┘
```

- **Un CHUB, une pile complète.** Son lot d'applications, ses services, son schéma (ou sa base) avec le moteur du site, et à
  côté sa copie du moteur de Financement. Ses comptes et ses données lui sont propres.
- **Le CHUB principal** est celui d'avant : il vient du bloc `jambe1`. Sans autre CHUB déclaré, rien ne change.
- **Répliques.** Plusieurs instances d'un même CHUB se partagent sa base et sa charge. Ce n'est pas un autre CHUB.
- **La jambe 2** ne lit la table d'aucun CHUB. Elle demande à l'annuaire : « qui est ce compte ? ».

## Ajouter un CHUB

1. Le déclarer dans `api/data/plateforme-topologie.json` :

   ```json
   "chubs": [
     { "id": "retail", "name": "Retail", "port": 3510, "replicas": 2,
       "applications": ["famille"], "financing": { "servicePort": 3540 } }
   ]
   ```

2. `npm run base:installer:chub` : crée le schéma `chub_retail` et son moteur `Financement_chub_retail`. Un CHUB déjà installé
   est seulement vérifié, jamais réécrit.
3. `npm start`, puis ouvrir `/api/c/retail/enter?to=/famille`. Le navigateur reste sur ce CHUB ; `/api/c/principal/enter` ramène
   au principal.

| Champ | Défaut | Rôle |
|---|---|---|
| `id`, `port` | obligatoires | nom court (minuscules) et premier port |
| `applications` | toutes | identifiants des fiches `shared/applications/` ; changer le lot = éditer et relancer ce CHUB |
| `delivery` | `demo` | `nue` : aucune application, le socle seul |
| `replicas` | 1 | instances sur les ports suivants |
| `pgUrlEnv`, `schema` | `SOCLE_PG_URL`, `chub_<id>` | sa base (nom de la variable, dans `site.env`) et son schéma |
| `sessionSecretEnv` | aucun (dérivé par HKDF) | variable d'environnement du secret HMAC dédié à ce CHUB (`<VAR>_PREVIOUS` pris en charge pour la rotation) |
| `financing.servicePort` | aucun | service autonome de son moteur de Financement. Sans lui, ses calculs marchent, mais les demandes `CHUB.MOTEUR_FINANCEMENT.*` n'y sont pas servies |
| `keepRoles` | `false` | `true` : un administrateur de ce CHUB l'est aussi sur la jambe 2 |
| `active` | `true` | `false` : déclaré, pas démarré |

## Qui répond à une demande

La façade choisit d'abord le CHUB : adresse `/api/c/<id>/…`, sinon en-tête `x-rjs-chub`, sinon la porte ouverte dans ce navigateur
(`rjs_chub`), sinon le principal. Les règles d'avant s'appliquent ensuite : jambe 2, moteur autonome ou CHUB choisi. Un nom
inconnu est refusé (404) ; une porte périmée est ignorée.

Chaque CHUB a sa session (`rjs_session_<id>`) : on peut être connecté à plusieurs à la fois, et la session de l'un n'ouvre rien
chez l'autre.

## Isolation cryptographique des sessions par CHUB

Chaque CHUB signe et vérifie ses sessions avec un secret propre, jamais partagé avec un autre CHUB :

- **Par défaut (dérivation HKDF-SHA256)** : le CHUB `principal` conserve `SOCLE_AUTH_SECRET` inchangé (rétro-compatibilité totale).
  Tout CHUB secondaire reçoit un secret déterministe de 256 bits dérivé via HKDF-SHA256 (`deriveChubSessionSecret`, contexte
  `rjs-chub-session-v1:<chubId>`) à partir du secret maître.
- **Secret dédié optionnel (`sessionSecretEnv`)** : en déclarant `sessionSecretEnv` sur un CHUB (ex. `SOCLE_AUTH_SECRET_CHUB_RETAIL`),
  celui-ci utilise exclusivement sa propre variable d'environnement (échec fermé si elle manque en mode `SOCLE_AUTH=required`),
  permettant d'isoler des exploitants ou clients distincts.
- **Rotation sans coupure (`*_PREVIOUS`)** : `SOCLE_AUTH_SECRET_PREVIOUS` (dérivé par CHUB) et `<sessionSecretEnv>_PREVIOUS`
  sont acceptés en vérification le temps d'expirer les anciennes sessions.
- **Processus secondaires sans secret maître** : au démarrage (`scripts/start.mjs`), l'orchestrateur résout le secret de chaque
  CHUB secondaire avant de lancer son processus et ne transmet ni `SOCLE_AUTH_SECRET` maître ni les secrets des autres CHUB
  (`SOCLE_CHUB_SECRET_RESOLVED=<id>` évite toute double dérivation).
- **Jambe 2 et moteurs autonomes** vérifient chaque requête via `createChubSessionsResolver` contre le secret exact du CHUB indiqué
  par `x-rjs-chub` (sans jamais retomber sur un autre CHUB).

## Pilotage 2IAM nativement multi-CHUB

Le moteur autonome 2IAM (`shared/moteurs-autonomes/adaptateur-2iam.mjs`, port `:3430`) ainsi que sa façade Jambe 2
(`api/src/modules/exploitation/ops-2iam/index.mjs`) pilotent indifféremment le CHUB `principal` et tout CHUB secondaire déclaré
dans la topologie :

- **Résolution de la cible CHUB** (`resoudreCibleChub2iam`) selon l'ordre de priorité strict :
  1. `entree.chubId` (explicite dans la demande, y compris `'principal'`) ;
  2. en-tête `x-rjs-chub` (pris en compte uniquement s'il désigne un CHUB non-principal, afin de ne pas masquer le réglage projet) ;
  3. réglage projet `protocole.cible_hote` stocké dans `"2IAM"."2M_reglages_valeurs"` et transmis par `2m_client_protocole.mjs` ;
  4. `'principal'` par défaut.
  Un CHUB inexistant renvoie **404** (`CHUB_INCONNU`), un CHUB inactif renvoie **503** (`CHUB_INACTIF`), et la garde anti-boucle
  **422** (`x-rjs-2iam-hop >= 1` ou récursion `CHUB.2IAM.PROTOCOLE.*`) reste active sur tous les CHUB.
- **Routage amont multi-CHUB** : pour tout CHUB secondaire, `creerClientChubAmontHttp` appelle `/api/c/<chubId>/chub/demande`
  avec l'en-tête `x-rjs-chub: <chubId>` et la session de l'appelant. Une session d'un autre CHUB est refusée en **401**.
  Pour les projets hors BPM/Forge, le point d'entrée de navigation est résolu dynamiquement depuis le sitemap `2M8`.
- **Isolation des journaux et statistiques (`scope_id`)** :
  - sur `'principal'`, les écritures conservent `scope_id = <idProjet>` (100 % rétro-compatible) et les lectures/statistiques
    filtrent par `scopeExcludeDelimiter: '::'` (ou `scope_id = <idProjet>` exact) ;
  - sur un CHUB secondaire, les traces sont écrites sous `scope_id = <chubId>::<idProjet>` et filtrées par `scopePrefix: '<chubId>::'`
    dans `2M_journal` et `2M_journal_stats` (sans scan complet de `2M_journal`, avec cohérence du cache `statsCache`).
  - côté Jambe 2 (`EP_IAM_action_logs`), `contextJson.chubId` isole de même `lireLogs`, `detailLog` et `statsLogs`.
- **Découverte et manuels filtrés** :
  - `CHUB.2IAM.CHUBS.LISTER` (et `GET /api/ops/2iam/chubs` côté Jambe 2) exposent la liste publique des CHUB sans aucun secret
    ni URL PostgreSQL ;
  - `api/data/2iam/chubs/<chubId>/` permet de surcharger localement un manuel, lockfile ou pool d'IDs avant repli vers `api/data/2iam/` ;
  - `CHUB.2IAM.MANUELS.LISTER` filtre automatiquement les manuels selon `chub.delivery` (`nue` / `demo`) et `chub.applications`.

## Cloisonnement navigateur par CHUB

Pour éviter que les brouillons, préférences locales ou files hors-ligne ne se mélangent entre deux CHUB ouverts sur la même
origine :

- Lorsqu'une porte `/api/c/<id>/enter` est franchie, `doorResponse` pose le cookie compagnon non-HttpOnly `rjs_chub_ui=<id>` en
  parallèle du cookie HttpOnly `rjs_chub` (et les efface tous les deux sur `/api/c/principal/enter`). `cookiesForChub` retire
  `rjs_chub_ui` avant de transmettre la requête aux serveurs amont.
- Côté Angular, `ChubContextService` lit `rjs_chub_ui` au démarrage et se synchronise sur l'en-tête de réponse `x-rjs-chub`.
- `ChubContextService.storageKey(baseKey)` conserve `baseKey` inchangé sur `'principal'` et préfixe `chub:<id>:<baseKey>` sur
  tout CHUB secondaire pour cloisonner `sessionStorage` et `localStorage` (brouillons `TamponBrouillons`, contexte de recette,
  préférences d'interface, parcours et cible plateforme).
- La file hors-ligne IndexedDB (`ChubFileHorsLigneService`, base `rjs-forecast-chub-offline`) rattache chaque mutation à son
  `chubId` (les anciens enregistrements sans `chubId` restant rattachés à `'principal'`) et ne rejoue que les écritures du CHUB actif.

## La jambe 2 et l'annuaire

`shared/exploitation/identity-directory.mjs` est le seul lien entre la jambe 2 et les CHUB. La question part signée, datée d'une
minute au plus et adressée à un CHUB précis ; la réponse ne contient ni mot de passe ni secret. La même adresse e-mail sur deux CHUB
donne deux profils distincts (`retail:nora@…`).

Un CHUB arrêté ne coupe ni la jambe 2, ni les autres : ses comptes déjà venus y travaillent encore, un compte jamais vu attend son
retour. Pendant l'arrêt, une déconnexion faite sur ce CHUB n'est pas encore connue de la jambe 2.

## Mettre à jour, sauvegarder

- `npm run base:mettre-a-jour` réinstalle le site et tous les CHUB de la même base, avec leurs données. Pour un CHUB qui a sa
  base : `npm run base:mettre-a-jour -- --url <adresse>`.
- La sauvegarde de la nuit prend toute la base principale, CHUB compris. Une base à part se sauvegarde à part.

## Anciennes limites levées

Les trois limites historiques du mode multi-CHUB sont désormais résolues :

- **Secrets de session par CHUB** : isolation cryptographique HKDF-SHA256 + `sessionSecretEnv` + rotation `*_PREVIOUS` (zéro
  partage de secret entre CHUB, secret maître absent des processus secondaires).
- **2IAM multi-CHUB** : pilotage simultané, résolution `protocole.cible_hote`, isolation `scope_id`, `CHUB.2IAM.CHUBS.LISTER` et
  filtrage des manuels.
- **Stockage navigateur cloisonné** : cookie `rjs_chub_ui`, `ChubContextService` et cloisonnement `sessionStorage`, `localStorage`
  et `IndexedDB` par CHUB.

Essais : `api/test/multi-chub.test.mjs`, `api/test/2iam-multi-chub.test.mjs`.
