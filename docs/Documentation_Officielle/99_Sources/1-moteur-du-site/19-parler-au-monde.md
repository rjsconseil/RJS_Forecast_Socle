---
titre: Parler au monde : le serveur et CHUB
chapeau: Tout ce qui vient d'un écran entre par une seule porte et suit un seul chemin. Le Moteur tient cette porte ; le site dit ce qu'on a le droit d'y demander.
image: la prise de diagnostic, un seul connecteur et une seule langue pour tous les outils
pieces: `m_http.mjs`, `m_chub_bus.mjs`, `m_auth.mjs`, `m_flows.mjs`, `m_errors.mjs`
---
## Trois adresses, et c'est tout

Un site ordinaire a une adresse par action : une pour lire les budgets, une pour créer une dépense, une pour clôturer un cycle. Il y en aurait ici près de trois cents. Chacune serait une entrée à protéger, à documenter et à surveiller.

RJS Forecast n'en ouvre que trois.

| Adresse | À quoi elle sert |
|---|---|
| `POST /api/chub/demande` | Tout demander : lire, prévisualiser, écrire, se connecter |
| `GET /api/chub/flux` | Rester à l'écoute des changements |
| `POST /api/chub/telecharger` | Recevoir un fichier |

Une demande faite ailleurs reçoit une réponse claire : cette adresse est fermée, passez par CHUB. Deux adresses techniques échappent à la règle, `/api/health` et `/metrics`. Elles servent à surveiller le serveur et ne disent rien des données.

{{figure: porte-chub | Le chemin d'une demande, de l'écran au module. :: Chaque contrôle est fait une seule fois, au même endroit, pour toutes les demandes.}}

:::detail Clés Pivots `PF-*` (section)
`PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `02b_CHUB_Serveur_Auth`.
:::

## Toujours la même forme

Une demande a trois parties. Son **nom**, qui dit ce que l'on veut. Son **entrée**, qui contient ce que la personne a saisi. Son **contexte**, qui contient ce que l'écran ajoute sans que la personne le voie : la révision qu'il avait lue, ou la clé de reçu quand il s'agit d'une création.

```js
{ demande:  'CHUB.OPERATION.MODIFIER',
  entree:   { id: 'op_…', label: 'Courses', amountCents: 4600 },
  contexte: { expectedRevision: 2 } }
```

La séparation est stricte. Le contexte n'accepte que huit clés connues, et une même information ne peut pas se trouver des deux côtés. On ne peut donc pas glisser une donnée technique au milieu d'une saisie, ni l'inverse.

La réponse est rangée de la même façon. D'un côté, ce que la personne doit voir. De l'autre, ce dont l'écran a besoin pour se conduire : les identifiants, les droits, les cibles, l'état du direct. L'écran affiche le premier et se sert du second.

## Qui entre

Avant même de lire la demande, le serveur vérifie d'où elle vient. L'adresse du site doit être connue. Une écriture venue d'une autre page que celles du site est refusée. Son contenu doit être du JSON et ne pas dépasser un mégaoctet.

Vient ensuite l'identité. Une personne se connecte avec son adresse et son mot de passe. Le mot de passe n'est jamais enregistré, seulement une empreinte qui ne permet pas de le retrouver. Le navigateur reçoit en échange un jeton signé, valable quatorze jours, qu'aucune page ne peut lire. Après huit essais ratés en un quart d'heure, les suivants sont refusés.

Il existe un second mode, appelé local, pour un poste de travail seul : le profil se choisit sans mot de passe, et le serveur n'accepte que les demandes de ce même ordinateur.

## En direct

Une page ouverte garde une ligne avec le serveur. À l'ouverture, elle reçoit `ready` avec la révision en cours. Puis, à chaque écriture confirmée sur le même profil, elle reçoit `change`. Elle sait alors qu'il y a du nouveau et relit ce qu'elle affiche.

Un signe de vie passe toutes les vingt-cinq secondes. Si la ligne est coupée, la page se reconnecte, compare la révision reçue à la sienne et rattrape ce qu'elle a manqué.

## Quand la réponse est non

Une erreur a toujours la même forme : un code, une phrase pour la personne et des précisions pour l'écran. Il existe quarante-et-un codes (dont `RATE_LIMITED` en HTTP `429` avec en-tête `Retry-After` et `SCHEMA_VALIDATION` lorsque le JSON Schema 2020-12 compilé rejette un champ mal typé). En voici six, qui couvrent l'essentiel de ce qu'on rencontre.

| Code | Ce qu'il veut dire | Que faire |
|---|---|---|
| `VALIDATION` | Une valeur n'a pas la bonne forme | Corriger le champ indiqué |
| `FORBIDDEN_BY_RULE` | Une règle s'oppose à cette action | Lire la phrase : elle dit laquelle |
| `STALE_VERSION` | L'objet a changé depuis qu'on l'a lu | Relire, puis recommencer |
| `PERIOD_CLOSED` | La période est clôturée | Dater dans une période ouverte |
| `AUTH_REQUIRED` | La connexion a expiré | Se reconnecter |
| `BASE_NON_INSTALLEE` | La base n'est pas à la version du serveur | Lancer la commande indiquée |

## CHUB, moitié Moteur, moitié site

CHUB est coupé en deux, et la coupure suit exactement la frontière du Moteur.

**Le Moteur fournit le bus.** Il sait lire une demande, la contrôler, l'envoyer au bon module et ranger la réponse. Il ne connaît aucune demande en particulier. Une application étrangère qui reprendrait le Moteur aurait son propre CHUB sans rien réécrire.

**Le site fournit le catalogue.** C'est la liste des 563 demandes que l'on a le droit de faire, avec pour chacune son nom, le module qui y répond, ce qu'elle exige (vérifié automatiquement contre JSON Schema 2020-12 sur 100 % des mutations) et ce qu'elle rend. Ce catalogue est dans `api/src/produit/`, hors du Moteur.

CHUB a une importance qui dépasse le Moteur : c'est lui qui permet à plusieurs interfaces de coexister sur les mêmes données. Le dossier d'architecture explique pourquoi, et le manuel RJSF-MR-03, à paraître, donnera son interface complète.

:::image
Toutes les voitures récentes ont la même prise de diagnostic, au même endroit. N'importe quel garage y branche son appareil et pose ses questions dans une langue commune. Personne n'a besoin de démonter le tableau de bord pour savoir ce que le moteur a à dire.
:::

:::retenir
Une porte, une forme de demande, un chemin. Le Moteur tient la porte, le site écrit la liste de ce qu'on peut demander.
:::

:::detail
**Dans le code :** `m_services/m_http.mjs` pour le serveur et la limitation de débit `429`, `m_chub_bus.mjs` et `m_chub_schemas.mjs` pour le bus et la validation structurelle, `m_auth.mjs` pour les sessions et la 2FA TOTP, `m_moteur/shared/m_flows.mjs` pour le rangement des réponses, `m_errors.mjs` pour les 41 codes. **Le catalogue :** 563 demandes exposées dans `/admin/chub-api` et `@rjs/forecast-chub-sdk`.
:::

:::detail Clés Pivots `PF-*` (section)
`m_services/m_http.mjs` (`PF-CHS-0024`) ; `m_chub_bus.mjs` (`PF-CHS-0001`) ; `m_chub_schemas.mjs` (`PF-CHS-0003`) ; `m_auth.mjs` (`PF-CHS-0035`) ; `m_moteur/shared/m_flows.mjs` (`PF-J1S-0682` · `PF-J2S-0780`) ; `m_errors.mjs` (`PF-J1S-0035` · `PF-J2S-0133`) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `03d_J1_m_shell`, `04d_J2_m_shell`.
:::
