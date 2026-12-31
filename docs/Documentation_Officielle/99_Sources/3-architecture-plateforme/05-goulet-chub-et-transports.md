---
titre: Le goulet unique CHUB et ses trois transports
chapeau: Comment Central HUB (CHUB) étrangle toutes les communications entre l'habitacle et le back-office, ferme les routes directes et garantit une bijection totale avec le serveur.
pieces: `m_chub_bus`, `m_chub_client`, `m_http`
---
## Raison d'être du goulet CHUB

Le **Central HUB (`CHUB`, protocole `1.0.0`)** est la seule frontière de communication entre les interfaces utilisateur et les modules back-office (`N0` à `N3`). Son rôle est triple :

1. **Découpler l'habitacle du back-office** : les écrans parlent en intentions nommées (`CHUB.<DOMAINE>.<OBJET>.<ACTION>`) et ignorent les URL internes des modules.
2. **Garantir l'homogénéité des contrôles transverses** : authentification, 2FA TOTP, protection CSRF/origine, RBAC, validation structurelle JSON Schema 2020-12 sur 100 % des mutations, limitation de débit `429 RATE_LIMITED` (`Retry-After` + métrique `rjs_chub_rate_limited_total`), idempotence (`requestKey`), verrous optimistes (`expectedRevision`), corrélation `x-request-id` jusque dans PostgreSQL (`application_name`) et compteurs Prometheus (`rjs_chub_*`) passent par un point unique.
3. **Fermer toute voie de contournement** : en exploitation, toutes les anciennes routes `/api/*` directes sont fermées en `404` (`horsChub: true`), y compris pour un administrateur connecté.

{{figure: goulet-chub | Le goulet CHUB et ses trois transports exclusifs. :: 320 demandes déclarées dans le catalogue exécutable couvrent 100 % des routes des 14 modules et des cibles HTTP spéciales.}}

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `01a_IFACE_Cadre0`, `02b_CHUB_Serveur_Auth`.
:::

## Les trois transports exclusifs

| Transport | Méthode et adresse | Usage |
|---|---|---|
| **Commande / Lecture JSON** | `POST /api/chub/demande` | Toutes les lectures et écritures (`{ demande, entree, contexte }`). |
| **Flux temps réel (SSE)** | `GET /api/chub/flux` | Diffusion temps réel des mutations via PostgreSQL `LISTEN/NOTIFY` vers tous les onglets ouverts. |
| **Téléchargement binaire** | `POST /api/chub/telecharger` | Exports CSV, ZIP et fichiers binaires avec en-têtes de sécurité et session vérifiée. |

:::detail Clés Pivots `PF-*` (section)
`PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) — Onglet(s) : `02b_CHUB_Serveur_Auth`.
:::

## Bijection intégrale : 320 demandes contrôlées

Le catalogue exécutable (`api/src/produit/chub-catalogue.mjs`) recense **320 demandes** réparties sur :

- **304 routes déclarées** par les 14 modules `N0`–`N3` (dont `91` pour `mon-projet-de-vie`, `72` pour `famille`, `12` pour `financer`, et les services socle/noyau/middlewares/AA) ;
- **14 cibles HTTP particulières** (session, connexion, 2FA TOTP, inscription, flux, santé, statut) ;
- **2 demandes à clé fixe** sur une route déjà reliée.

La porte CI `npm run controle:chub -- --verifier` prouve à chaque commit une bijection de **100 %** : aucune route serveur n'échappe à CHUB et aucune demande CHUB ne pointe dans le vide. Sur le front, un scan AST vérifie **0 appel hors CHUB** sur les **681 fichiers** Angular.

:::detail Clés Pivots `PF-*` (section)
`api/src/produit/chub-catalogue.mjs` (`PF-CHC-0001`) ; `mon-projet-de-vie` (`PF-J1A-0305`) ; `famille` (`PF-J1A-1462`) ; `financer` (`PF-J1A-2240`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `03b_J1_Apps_N3_Demo`.
:::

## Performance soutenue à haute volumétrie

Grâce à la relecture ciblée post-écriture (`planRelecture(..., cible)` + `lotsApres` sur le moteur `M_`, {{MR-01 § 16}}), la latence des écritures reste constante même sur dix ans d'historique :

- **10 800 opérations / 10 ans** : `CHUB.ENTREE.CREER` mesurée à **9,03 ms p50** (`10,24 ms p95`), lectures entre `3,03` et `8,17 ms` ;
- **50 400 opérations / 10 ans** (`npm run bench:volumetrie -- --echelle 50k`) : `CHUB.ENTREE.CREER` à **17,94 ms p50** (`20,81 ms p95`), parcours d'index PostgreSQL 17 à `0,031 ms`.

:::detail Clés Pivots `PF-*` (section)
`CHUB.ENTREE.CREER` (`PF-J1A-0101`) — Onglet(s) : `03b_J1_Apps_N3_Demo`.
:::

## Façade Multi-CHUB, piles parallèles et réplicas sticky

Au-dessus du bus CHUB unitaire de chaque instance, la façade de la plateforme (`scripts/dispatcheur-bi-chub.mjs` en développement sur `:3400`, intégrée à `scripts/site-server.mjs` en production sur `:4300`) peut désormais piloter **autant de CHUB parallèles que déclarés** dans le bloc `chubs[]` de `api/data/plateforme-topologie.json` (PR `#360`, guide `docs/socle/MULTI-CHUB.md`) :

- **Résolution du CHUB avant routage** : adresse `/api/c/<id>/…` (refus `404` si inconnu), sinon en-tête `x-rjs-chub`, sinon cookie porte `rjs_chub` (posé par `GET /api/c/<id>/enter?to=/…`), sinon CHUB principal (`jambe1`).
- **Isolation totale des sessions** : chaque CHUB supplémentaire utilise son propre cookie `rjs_session_<id>` (le principal conserve `rjs_session`) ; un même navigateur peut rester connecté à plusieurs CHUB à la fois sans fuite de session.
- **Montée en charge horizontale par réplicas sticky** : un même CHUB peut tourner sur plusieurs instances (`replicas`) partageant sa base, avec affinité de session calculée par hachage FNV-1a sur le cookie du CHUB.
- **Indépendance de la Jambe 2** : la Jambe 2 d'exploitation (`:3420`) ne lit la table SQL d'aucun CHUB ; elle résout les comptes via l'annuaire signé HMAC-SHA256 `shared/exploitation/identity-directory.mjs` (`GET /internal/identity/v1/<userId>`) et continue de servir ses comptes déjà projetés même si un ou tous les CHUB sont arrêtés.

## Cycle de vie complet d'une écriture

{{figure: cycle-vie-requete | Trajet bout-en-bout d'une mutation utilisateur de l'interface jusqu'à la mise à jour temps réel des autres onglets. :: Chaque étape reste traçable et atomique.}}

:::retenir
CHUB n'est pas un simple proxy HTTP : c'est un contrat exécutable, mesuré (p50 entre 0,5 ms et 7,8 ms) et verrouillé par sept portes CI bloquantes.
:::

:::detail
Catalogue et bus : `api/src/produit/chub-catalogue.mjs`, `api/src/moteur/m_services/m_chub_bus.mjs`, `api/src/moteur/m_services/m_chub_client.mjs`, `e2e/chub-integral.e2e.mjs`, `scripts/controle-chub.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`api/src/produit/chub-catalogue.mjs` (`PF-CHC-0001`) ; `api/src/moteur/m_services/m_chub_bus.mjs` (`PF-CHS-0001`) ; `m_chub_client.mjs` (`PF-CHC-0074`) ; `scripts/controle-chub.mjs` (`PF-GOU-0025`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `02b_CHUB_Serveur_Auth`, `05_Gouvernance_CI_Liv`.
:::
