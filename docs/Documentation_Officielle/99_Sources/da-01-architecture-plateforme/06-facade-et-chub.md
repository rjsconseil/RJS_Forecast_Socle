---
titre: La façade et CHUB
chapeau: Toutes les demandes entrent par la façade, qui choisit le bon CHUB. À l'intérieur, CHUB est le passage unique entre les écrans et les modules.
pieces: `m_chub_bus`, `m_chub_client`, `m_http`
---
## Deux passages, deux rôles

La **façade** aiguille sans rien garder : quel CHUB, puis quel service de ce CHUB. Le **bus CHUB** contrôle : il connaît chaque demande, vérifie qui la fait, valide son contenu et l'exécute.

{{figure: goulet-chub | Du navigateur au module. :: 564 demandes nommées, trois adresses, un seul endroit où les contrôles s'appliquent.}}

Un écran ne connaît donc aucune adresse interne. Il exprime une intention, `CHUB.<DOMAINE>.<OBJET>.<ACTION>`, et CHUB la relie au module qui sait y répondre.

## Trois adresses

| Usage | Adresse |
|---|---|
| Lire ou écrire | `POST /api/chub/demande` |
| Recevoir les changements en direct | `GET /api/chub/flux` |
| Télécharger un fichier | `POST /api/chub/telecharger` |

Les sondes `/api/health` et `/metrics` restent ouvertes à la supervision. Toute autre route directe répond `404`, même pour un administrateur connecté.

## Ce que CHUB garantit

- **Rien n'échappe au catalogue.** Le contrôle `npm run controle:chub` prouve que chaque route a sa demande et chaque demande sa route.
- **Rien d'invalide n'entre.** Les écritures sont comparées à leur schéma avant d'atteindre un module.
- **Rien n'est fait deux fois.** Une demande répétée avec la même clé rend la première réponse.
- **Rien n'est écrasé par surprise.** Une écriture faite sur une version dépassée est refusée.
- **Tout se suit.** Un numéro de demande traverse la façade, le serveur et la base.

## La vie d'une écriture

{{figure: vie-d-une-demande | Du geste à l'écran à jour. :: L'annonce part de PostgreSQL : tous les onglets et toutes les répliques la reçoivent.}}

Seuls les résultats touchés par l'écriture sont relus. Sur un historique de dix ans et 50 400 opérations, créer une dépense prend 18 ms en médiane ({{MR-01 § 16}}).

:::retenir
La façade choisit, CHUB contrôle, le module exécute, la base calcule. Le détail de CHUB est dans `RJSF-MR-04`, celui de la façade à plusieurs CHUB dans `RJSF-DA-02`.
:::
