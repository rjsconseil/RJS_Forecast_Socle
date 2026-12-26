---
titre: Le goulet unique CHUB et ses trois transports
chapeau: Comment Central HUB (CHUB) étrangle toutes les communications entre l'habitacle et le back-office, ferme les routes directes et garantit une bijection totale avec le serveur.
pieces: `m_chub_bus`, `m_chub_client`, `m_http`
---
## Raison d'être du goulet CHUB

Le **Central HUB (`CHUB`, protocole `1.0.0`)** est la seule frontière de communication entre les interfaces utilisateur et les modules back-office (`N0` à `N3`). Son rôle est triple :

1. **Découpler l'habitacle du back-office** : les écrans parlent en intentions nommées (`CHUB.<DOMAINE>.<OBJET>.<ACTION>`) et ignorent les URL internes des modules.
2. **Garantir l'homogénéité des contrôles transverses** : authentification, protection CSRF/origine, RBAC, idempotence (`requestKey`), verrous optimistes (`expectedRevision`), compteurs Prometheus (`rjs_chub_*`) et enveloppe d'erreur normalisée passent par un point unique.
3. **Fermer toute voie de contournement** : en exploitation, toutes les anciennes routes `/api/*` directes sont fermées en `404` (`horsChub: true`), y compris pour un administrateur connecté.

{{figure: goulet-chub | Le goulet CHUB et ses trois transports exclusifs. :: 310 demandes déclarées dans le catalogue exécutable couvrent 100 % des routes des 14 modules et des cibles HTTP spéciales.}}

## Les trois transports exclusifs

| Transport | Méthode et adresse | Usage |
|---|---|---|
| **Commande / Lecture JSON** | `POST /api/chub/demande` | Toutes les lectures et écritures (`{ demande, entree, contexte }`). |
| **Flux temps réel (SSE)** | `GET /api/chub/flux` | Diffusion temps réel des mutations via PostgreSQL `LISTEN/NOTIFY` vers tous les onglets ouverts. |
| **Téléchargement binaire** | `POST /api/chub/telecharger` | Exports CSV, ZIP et fichiers binaires avec en-têtes de sécurité et session vérifiée. |

## Bijection intégrale : 310 demandes contrôlées

Le catalogue exécutable (`api/src/produit/chub-catalogue.mjs`) recense **310 demandes** réparties sur :

- **297 routes déclarées** par les 14 modules `N0`–`N3` (dont `91` pour `mon-projet-de-vie`, `72` pour `famille`, `5` pour `financer`, et les services socle/noyau/middlewares/AA) ;
- **11 cibles HTTP particulières** (session, connexion, inscription, flux, santé, statut) ;
- **2 demandes à clé fixe** sur une route déjà reliée.

La porte CI `npm run controle:chub -- --verifier` prouve à chaque commit une bijection de **100 %** : aucune route serveur n'échappe à CHUB et aucune demande CHUB ne pointe dans le vide. Sur le front, un scan AST vérifie **0 appel hors CHUB** sur les **679 fichiers** Angular.

## Cycle de vie complet d'une écriture

{{figure: cycle-vie-requete | Trajet bout-en-bout d'une mutation utilisateur de l'interface jusqu'à la mise à jour temps réel des autres onglets. :: Chaque étape reste traçable et atomique.}}

:::retenir
CHUB n'est pas un simple proxy HTTP : c'est un contrat exécutable, mesuré (p50 entre 0,5 ms et 7,8 ms) et verrouillé par sept portes CI bloquantes.
:::

:::detail
Catalogue et bus : `api/src/produit/chub-catalogue.mjs`, `api/src/moteur/m_services/m_chub_bus.mjs`, `api/src/moteur/m_services/m_chub_client.mjs`, `e2e/chub-integral.e2e.mjs`, `scripts/controle-chub.mjs`.
:::
