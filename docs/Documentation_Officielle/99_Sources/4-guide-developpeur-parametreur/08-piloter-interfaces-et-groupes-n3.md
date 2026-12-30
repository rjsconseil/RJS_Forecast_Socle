---
titre: Piloter les interfaces actives et les groupes N3
chapeau: Basculer l'interface servie par /forecast en un clic ou par un simple entier SQL, verrouiller les interfaces inactives et autoriser les appels entre applications N3.
pieces: `M_interfaces`, `M_app_groups`, `REG_parameters`
---
## Sélectionner l'interface active de `/forecast`

La page `/admin/interfaces` (accessible par le lien « Interfaces Forecast » de `/admin`) permet de choisir quelle application s'ouvre lorsqu'un utilisateur clique sur « RJS Forecast » ou accède à `/forecast` :

1. **Depuis l'interface d'administration (`/admin/interfaces`)** : cliquer sur « Activer » sur la carte souhaitée (`1` Mon projet de vie, `2` Budget Famille, `3` Financement). Le bouton « Revenir au standard » rétablit instantanément la valeur livrée (`id = 1`).
2. **Directement en base PostgreSQL** : la table statique `M_interfaces` porte un identifiant entier positif (`1..N`) et un booléen `actif` soumis à une contrainte d'unicité garantissant une seule ligne active à la fois. Mettre à jour `M_interfaces` (ou `chub.interfaceActive`) suffit à basculer la porte d'entrée neutre.

:::detail Clés Pivots `PF-*` (section)
`M_interfaces` (`PF-J1M-0595`) — Onglet(s) : `03e_J1_Moteur1_public`.
:::

## Verrouiller les interfaces inactives et vues middleware

Deux réglages complémentaires sur `/admin/interfaces` durcissent l'accès en production :

- **`chub.verrouillerInterfacesInactives`** : bloque l'accès direct par URL aux interfaces non sélectionnées comme actives (`chubInterfaceGuard`).
- **`chub.exposerVuesMiddleware`** : active ou débranche les écrans de diagnostic techniques des middlewares N2 (`/socle/budget`, `/socle/cycle`, `/socle/patrimoine`).

:::detail Clés Pivots `PF-*` (section)
`chubInterfaceGuard` (`PF-CHC-0030`) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::

## Gouverner la coopération N3 ↔ N3 par `M_app_groups`

Lorsque deux applications N3 doivent se déléguer des capacités (par exemple *Mon projet de vie* ou *Budget Famille* invoquant des fonctions exposées par *Financement*, ou une application scindée en deux modules spécialisés), l'autorisation se déclare dans `M_app_groups` :

- aucune application N3 n'a à modifier son code ni à verrouiller ses propres fonctions ;
- le socle vérifie à l'exécution que l'appelant et l'appelé partagent un groupe actif ;
- tout appel N3 ↔ N3 hors groupe déclaré est refusé par le registre avant exécution (`api/test/admin-modules.test.mjs`).

:::retenir
Basculer l'interface du site ou ouvrir une coopération entre deux applications N3 ne demande aucun redéploiement : la décision vit dans `M_interfaces` et `M_app_groups`.
:::

:::detail
Implémentation : `web/src/app/admin/admin-interfaces.page.ts`, `web/src/app/chub/chub-route.guard.ts`, `api/src/produit/chub-interfaces.mjs`, `api/src/moteur/m_services/m_signatures.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J1M-0575`) ; `M_interfaces` (`PF-J1M-0595`) ; `web/src/app/admin/admin-interfaces.page.ts` (`PF-IFS-0638`) ; `web/src/app/chub/chub-route.guard.ts` (`PF-CHC-0025`) ; `api/src/produit/chub-interfaces.mjs` (`PF-CHC-0006`) — Onglet(s) : `03e_J1_Moteur1_public`, `01c_IFACE_Socle_Front`, `02c_CHUB_Catalogue_Client`.
:::
