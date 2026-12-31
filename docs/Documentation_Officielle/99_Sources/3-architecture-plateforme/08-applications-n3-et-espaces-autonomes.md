---
titre: Applications N3 et espaces autonomes
chapeau: Panorama fonctionnel et architectural des trois applications souveraines N3 inscrites par fiche JSON et des cinq espaces autonomes AA_* bâtis sur le noyau.
pieces: `M_app_signatures`, `M_app_groups`
---
## Inscription déclarative par fiche unique

Toute application N3 de la plateforme s'inscrit par un seul fichier JSON dans `shared/applications/<id>.json`. Ce fichier déclare son identifiant, son préfixe SQL, son module serveur, son interface Angular, ses scénarios de contrat et ses services N2 consommés. Aucune liste globale codée en dur n'a besoin d'être modifiée : `npm run chub:contrats` génère automatiquement les tables de routage et de contrats (`interfaces.gen.ts`, `natures.gen.ts`, `chub-contrats.gen.ts`).

:::detail Clés Pivots `PF-*` (section)
`interfaces.gen.ts` (`PF-IFS-0018`) ; `natures.gen.ts` (`PF-IFS-0019`) ; `chub-contrats.gen.ts` (`PF-CHC-0021`) — Onglet(s) : `01c_IFACE_Socle_Front`, `02c_CHUB_Catalogue_Client`.
:::

## Les trois applications N3 livrées

| Application N3 | Fiche | Routes / Demandes | Périmètre fonctionnel principal |
|---|---|---|---|
| **Mon projet de vie (`MPV`)** | `mon-projet-de-vie.json` | `91` routes (`75` écran + `16` BO) | Budget quotidien, plafonds, mouvements, import bancaire intelligent CSV/OFX (déduplication, catégorisation automatique, aperçu), projets financés par enveloppes, patrimoine (liquidités + actifs), clôture de cycle, bilans gelés et projection multi-cycles. |
| **Budget Famille (`famille`)** | `famille.json` | `72` demandes (`FB_*`, `24` `PROC_FB_*`) | Foyer multi-utilisateurs (parents pilotes et membres contributeurs/enfants), clés de répartition (parts égales, pourcentages, prorata), conseil de famille, projets collaboratifs (lots, sujets, options, votes avec quorum), récapitulatif et suivi d'épargne. |
| **Financement (`financer`)** | `financer.json` | `12` demandes dédiées | Cockpit opérationnel complet du Moteur de Financement `F_` : inspection `F1`–`F10`, profils par application N3, détail multi-sources, simulation d'abandon, arbitrage des demandes, facturation des dépassements, déclenchement des retours, libération, reprise et clôture d'enveloppe. |

:::detail Clés Pivots `PF-*` (section)
`mon-projet-de-vie.json` (`PF-CHC-0014`) ; `famille` (`PF-J1A-1462`) ; `famille.json` (`PF-CHC-0011`) ; `financer` (`PF-J1A-2240`) ; `financer.json` (`PF-CHC-0012`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `03b_J1_Apps_N3_Demo`.
:::

## Les cinq espaces autonomes (`AA_*`)

En complément des applications N3 du socle, cinq espaces autonomes hors socle (`web/src/app/sections/`) reposent sur le grand noyau et ses tables préfixées `AA_<SECTION>_*` (dont `18` tables `AA_MP_*` pour *Gestion de projet*) :

- `/quotidien` (Espace Mon quotidien) ;
- `/gestion-projet` et `/gestion-projet/registre` (Espace Gestion de projet) ;
- `/budget` (Espace Mon budget) ;
- `/patrimoine` (Espace Patrimoine) ;
- `/cycles` (Espace Cycles).

Ces espaces disposent de leurs propres paramètres (`aa.<appli>` dans `REG_parameters`), restent indépendants les uns des autres et sont débranchables depuis l'administration sans altérer le socle.

:::detail Clés Pivots `PF-*` (section)
`REG_parameters` (`PF-J1M-0614`) — Onglet(s) : `03e_J1_Moteur1_public`.
:::

## Les cinq arbitrages métier intégrés (`A`–`E`)

Les cinq évolutions structurelles validées sont actives et paramétrables par profil d'application sans casser les comportements historiques par défaut :

- **Actifs patrimoniaux (`A`)** : séparation liquidités vs actifs dans le patrimoine, investissements financés depuis le budget, le patrimoine ou en mixte, et taux d'appréciation/dépréciation paramétrables par type d'actif ;
- **Réservation prévisionnelle (`B`)** : prise en compte configurable des enveloppes dès la réservation sur prévu ;
- **Étalement multi-cycles (`C`)** : ventilation d'une enveloppe ou d'une charge sur plusieurs cycles ;
- **Consolidation multi-budgets (`D`)** : agrégation propre des budgets d'un même foyer ;
- **Fréquences & catégorisation (`E`)** : règles de récurrence et postes paramétrables.

:::retenir
Une nouvelle application N3 complète s'ajoute désormais par une seule commande (`npm run app:creer`) et s'enregistre par une seule fiche JSON, en héritant automatiquement de CHUB, de la signature N3↔N2, de RJSF TM et de la carte des réglages.
:::

:::detail
Fiches et usine : `shared/applications/*.json`, `m_moteur/shared/m_registrations.mjs`, `scripts/creer-application.mjs`, `docs/socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`m_moteur/shared/m_registrations.mjs` (`PF-J1S-0687`) ; `scripts/creer-application.mjs` (`PF-GOU-0167`) — Onglet(s) : `03d_J1_m_shell`, `05_Gouvernance_CI_Liv`.
:::
