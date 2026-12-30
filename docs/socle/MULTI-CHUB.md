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
| `financing.servicePort` | aucun | service autonome de son moteur de Financement. Sans lui, ses calculs marchent, mais les demandes `CHUB.MOTEUR_FINANCEMENT.*` n'y sont pas servies |
| `keepRoles` | `false` | `true` : un administrateur de ce CHUB l'est aussi sur la jambe 2 |
| `active` | `true` | `false` : déclaré, pas démarré |

## Qui répond à une demande

La façade choisit d'abord le CHUB : adresse `/api/c/<id>/…`, sinon en-tête `x-rjs-chub`, sinon la porte ouverte dans ce navigateur
(`rjs_chub`), sinon le principal. Les règles d'avant s'appliquent ensuite : jambe 2, moteur autonome ou CHUB choisi. Un nom
inconnu est refusé (404) ; une porte périmée est ignorée.

Chaque CHUB a sa session (`rjs_session_<id>`) : on peut être connecté à plusieurs à la fois, et la session de l'un n'ouvre rien
chez l'autre.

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

## Limites connues

- Les CHUB d'une plateforme partagent le secret qui signe les sessions. Ils doivent donc appartenir au même exploitant.
- Le pilotage 2IAM décrit les écrans du CHUB principal.
- Les brouillons gardés par le navigateur sont rangés par adresse de site, pas par CHUB.

Essais : `api/test/multi-chub.test.mjs`.
