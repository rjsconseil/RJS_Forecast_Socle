---
titre: Philosophie et invariants de la plateforme
chapeau: Six principes architecturaux non négociables empêchent la dérive vers l'usine à gaz et garantissent que la voie la plus simple pour développer est aussi la plus propre.
pieces: `M_`, `F_`, `CHUB`, `RJSF TM`
---
## Une architecture par strates hermétiques

RJS Forecast est construit comme un assemblage de six strates superposées (`S1` à `S6`). Chaque strate ne connaît que sa voisine immédiate et n'expose qu'une surface minimale, contrôlée mécaniquement par l'intégration continue. Une évolution produit s'ajoute en parallèle sur les strates concernées plutôt qu'en accumulant des cas particuliers dans le cœur.

{{figure: architecture-six-couches | Vue d'ensemble des six strates S1 à S6 de la plateforme RJS Forecast. :: Les calculs résident en S1 (PostgreSQL 17), les échanges convergent par S4 (CHUB) et l'habitacle S5–S6 reste strictement découplé du back-office.}}

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) — Onglet(s) : `01a_IFACE_Cadre0`.
:::

## Les six invariants absolus

1. **Zéro calcul métier hors PostgreSQL.** Aucun écran Angular (`126` écrans, `514` chiffres contrôlés) ni aucun service JavaScript ne calcule un solde, un plafond, un dépassement ou une projection. Toute formule vit dans une procédure SQL (`M_procedures` ou `"Financement"`).
2. **Séparation hermétique des deux moteurs (`M_` ≠ `F_`).** Le Moteur du site (`M_`) et le Moteur de Financement (`F_`) ne partagent aucune ligne de code, afin que chacun puisse être extrait et installé seul dans une autre solution.
3. **Goulet d'étranglement unique `CHUB`.** 100 % des requêtes du navigateur transitent par trois transports (`/api/chub/demande`, `/api/chub/flux`, `/api/chub/telecharger`). Les routes HTTP historiques directes répondent `404` (`horsChub: true`).
4. **Frontière #1 côté interface.** Aucun composant de présentation Angular (`@Component`) n'effectue de transport réseau : toute lecture ou écriture passe par sa Zone Tampon (`*.relais.ts` ou contrôleur de cadre).
5. **Zéro texte, couleur, format ou seuil en dur.** Tous les libellés vivent dans `RJSF TM`, toutes les couleurs dans les jetons CSS, tous les seuils et formats dans `M_reglages` / `REG_parameters`.
6. **Contrat strictement additif.** Une route, une demande CHUB ou un champ existant ne peut ni disparaître ni changer de sens sans rompre les interfaces actives (`npm run contrat`).

:::detail Clés Pivots `PF-*` (section)
`M_procedures` (`PF-J1M-0604`) ; `M_reglages` (`PF-J1M-0605`) ; `REG_parameters` (`PF-J1M-0614`) — Onglet(s) : `03e_J1_Moteur1_public`.
:::

## La preuve par le code plutôt que par la discipline

Aucune de ces six règles ne repose sur la seule mémoire des développeurs : **30 portes statiques**, **1 782 tests automatisés** (`835` API PostgreSQL + `947` Angular), **18 parcours E2E Chromium** et une **certification boîte noire clean-room** bloquent toute fusion qui enfreindrait un invariant.

:::retenir
Sur RJS Forecast, l'architecture est exécutable : toute déviation de couche, de préfixe, de calcul ou de texte est rejetée avant même d'atteindre la branche `main`.
:::

:::detail
Invariants et chiffres consolidés : `docs/socle/CHIFFRES-DE-LA-BIBLE.md`, `docs/socle/Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md`, `scripts/controle-*.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-GOU-0001..PF-GOU-0343` (05_Gouvernance_CI_Liv) — Onglet(s) : `01c_IFACE_Socle_Front`, `05_Gouvernance_CI_Liv`.
:::
