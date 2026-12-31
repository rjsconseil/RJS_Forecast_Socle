---
titre: Architecture de la Plateforme nue Forecast
chapeau: Vue d’ensemble de la plateforme livrée nue à une DSI : ses six strates hermétiques, ses deux jambes étanches reliées symétriquement à l’unique Moteur de Financement F_, ses invariants vérifiés en CI et son relevé chiffré réel sur PostgreSQL 17.
image: un châssis bi-jambe livré nu côté métier et entièrement outillé côté exploitation, posé sur un socle PostgreSQL 17 à quatre schémas
pieces: `M_`, `F_`, `m_shell`, `M_tables`, `M_procedures`, `M_transitions`, `REG_parameters`
---
## Ce qu’est la « Plateforme nue » pour une DSI

RJS Forecast (version `1.3.0`, dépôt `main` au 27 décembre 2026) est conçu comme une **plateforme applicative souveraine** destinée à s’insérer au cœur du système d’information d’une **Direction des Systèmes d’Information (DSI)** ({{DA-01 § 1}}).

Dans sa forme de **« livraison nue »**, la plateforme ne cherche pas à imposer des applications métier génériques : elle livre à la DSI un socle industriel complet, prêt à la fois à **héberger les futures applications N3 métier de la DSI** et à **maintenir l’ensemble en condition opérationnelle** dès le premier jour :

- **Jambe 1 — Châssis applicatif nu (`public`, Moteur `M_ #1`).** Fournit le Moteur du site `M_ #1` (`3.0.0`), l’authentification SSO unique (`scrypt` + 2FA TOTP + cookies HMAC) et les **11 modules `N0`–`N2` standards** (`users`, `administration`, `object-management`, `core`, `cycle`, `calendar`, `navigation`, `financement`, `budget`, `patrimoine`, `applications`), **sans aucune application N3 métier embarquée**. La DSI y crée directement ses applications souveraines via l’usine `npm run app:creer` ({{MD-01 § 3}}).
- **Moteur de Financement unique `F_` (`"Financement"`).** Un seul moteur financier autonome (`@rjs/moteur-financement`, `1.0.0`), **jamais dupliqué**, connecté **de façon strictement symétrique et identique** à la Jambe 1 (pour les applications métier de la DSI) et à la Jambe 2 (pour les applications de maintenance et de pilotage budgétaire des projets d’exploitation).
- **Jambe 2 — Suite d’Exploitation et de Maintenance (`"Program"` + `"Operations"`, Moteur `M_ #2`).** Fournit un second Moteur du site `M_ #2` identique, **doté par greffe des mêmes 11 modules `N0`–`N2` historiques**, complétés par **6 middlewares `ops-*` N2** et les **4 familles d’applications N3 de maintenance** (10 produits livrés d’usine).

> **Note succincte sur les applications historiques de la Jambe 1.** Trois applications métier historiques (`mon-projet-de-vie`, `famille`, `financer`) existent dans le dépôt source de référence où elles ont servi à éprouver industriellement la Jambe 1 et le moteur `F_`. Elles restent intactes dans le dépôt historique mais **ne font pas partie de la livraison nue** destinée aux DSI et sortent du périmètre d’architecture décrit dans ce dossier.

{{figure: deux-jambes-plateforme | Architecture de la « Plateforme nue » RJS Forecast sur deux jambes étanches. :: Jambe 1 livre le châssis nu M_ #1 + N0–N2 prêt pour les N3 de la DSI ; Jambe 2 livre le Moteur M_ #2 + N0–N2 greffés + 6 ops-* N2 + 4 familles de maintenance ; l’unique Moteur de Financement F_ ("Financement") est raccordé symétriquement aux deux jambes.}}

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `core` (`PF-J2N-0690`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; `financement` (`PF-J2N-0692`) ; `budget` (`PF-J2N-0688`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Six strates hermétiques, zéro application bi-jambe

L’architecture globale empile six strates strictement étanches (`S1` à `S6`), partagées par les deux jambes sans jamais mélanger leurs moteurs :

- **`S1` · Cœur PostgreSQL 17 (5 schémas isolés · `325` tables).** Porte `public` (`M_ #1`, `128` t.), `"Program"` (`M_ #2`, `98` t.), `"Operations"` (`37` t. `EP_*`), `"Financement"` (Pivot Autonome `F_` `:3440`, `31` t., détaché de J2) et `"2IAM"` (Pivot Autonome `2M_` `:3430`, `31` t., `0` dép. SQL externe), avec garanties `CHECK`, clés étrangères composites `DEFERRABLE`, triggers d’états `M_TRIG_transition_*` et 100 % des calculs métier en SQL.
- **`S2` · Enveloppes JavaScript Moteur.** `m_shell` entoure indépendamment `M_ #1` et `M_ #2` (pools et caches LRU séparés) ; `f_` entoure l’unique `F_`. Zéro calcul métier n’y réside.
- **`S3` · Modules serveur `N0` à `N3` par jambe.** Chaque jambe porte son propre empilement complet `N0`–`N2` au-dessus de son moteur `M_`, garantissant une **étanchéité stricte par jambe** : une application `N3` tourne exclusivement sur le moteur de sa jambe, jamais à cheval sur les deux.
- **`S4` · Goulet unique `CHUB`.** Trois transports exclusifs (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`) qui authentifient la session sur le SSO unique et routent chaque demande validée (JSON Schema 2020-12) vers le moteur déclaré par sa fiche d’application.
- **`S5` · Coquille neutre `/forecast` & Zone Tampon.** La coquille lit `M_interfaces` pour charger soit une application métier N3 de la DSI (Jambe 1), soit la suite de maintenance (Jambe 2), tandis que la Frontière #1 confine tout transport réseau dans les relais `*.relais.ts`.
- **`S6` · Interfaces actives Angular 22 / PWA.** Composants de présentation pure (`100 % OnPush`, `0 NgZone`, `0 texte en dur` grâce à `RJSF TM`), livrés d’usine pour les 4 familles de maintenance et ouverts en paquets paresseux pour les futures apps N3 de la DSI.

:::detail Clés Pivots `PF-*` (section)
`M_interfaces` (`PF-J2M-0651`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Les six invariants non négociables de la plateforme

Toute application développée sur la Plateforme nue — qu’elle soit livrée dans la Jambe 2 d’exploitation ou bâtie par la DSI sur la Jambe 1 — hérite automatiquement de six invariants vérifiés mécaniquement en CI ({{DA-01 § 1.2}}) :

1. **Zéro calcul métier hors PostgreSQL.** Un écran Angular ou un service JavaScript ne calcule jamais une disponibilité, une marge, une enveloppe ou un chemin critique : il appelle une procédure ou lecture SQL déclarée (`M_procedures` / `M_readings` / `F_EXT_*`).
2. **Séparation hermétique des deux familles de moteurs.** Le Moteur du site (`M_`, 3 dossiers) et le Moteur de Financement (`F_`, dossier `f_moteur/`) ne mutualisent aucune ligne de code (`npm run controle:moteur -- --verifier`, 0 anomalie sur 1 217 fichiers `M_` et 1 624 fichiers `F_`).
3. **Goulet d’étranglement unique `CHUB`.** Aucune route directe `/api/*` n’est exposée (`404`, `horsChub: true`). Le catalogue garantit une bijection de 100 % entre les routes serveur et les demandes `CHUB`.
4. **Frontière #1 côté interface.** Aucun `@Component` Angular n’importe `HttpClient` ni `ChubClient` : il consomme uniquement les signaux de son relais en Zone Tampon.
5. **Zéro texte, couleur, format ou seuil en dur.** Tout libellé passe par `RJSF TM`, toute couleur par `_tokens.scss`, tout seuil par `M_settings` / `REG_parameters`.
6. **Étanchéité par jambe & contrat additif.** Aucune application n’opère à cheval sur les deux moteurs `M_`, et aucune demande CHUB publiée ne disparaît (`npm run contrat`).

:::detail Clés Pivots `PF-*` (section)
`M_procedures` (`PF-J2M-0660`) ; `M_readings` (`PF-J2M-0654`) ; `ChubClient` (`PF-CHC-0068`) ; `M_settings` (`PF-J2M-0661`) ; `REG_parameters` (`PF-J2M-0670`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `02c_CHUB_Catalogue_Client`.
:::

## Ce que fournit déjà le Moteur du site (`RJSF-MR-01`) aux deux jambes

Parce que la Jambe 1 et la Jambe 2 embarquent exactement le même **Moteur du site `M_` version `3.0.0`** (`@rjs/moteur-site`, noté **9,9 / 10** en boîte noire hors dépôt sur PostgreSQL 17, {{MR-01 § 26}}), chaque jambe hérite nativement des cinq promesses du moteur :

| Capacité du Moteur `M_` | Bénéfice immédiat sur Jambe 1 (DSI) et Jambe 2 (Maintenance) | Référence |
|---|---|---|
| **Auto-description multi-schéma (`M_tables`, `M_relations`)** | Déclarer un objet métier ou `PRG_*`/`EP_*` crée sa table qualifiée `"<schema>"."<table>"`, ses gardes `CHECK`, ses clés étrangères composites et sa validation serveur. | {{MR-01 § 5}} |
| **Cartographie & réglages à chaud (`M_settings`, `REG_*`)** | Tout seuil ou levier de modularité se règle en base sans redéploiement, avec journal d’audit et points de restauration. | {{MR-01 § 6}} |
| **Cache 2-RTT & compteurs `M_versions` O(1)** | Les cockpits relisent uniquement les lots modifiés (`M_PROC_open_batches`), tenant `< 18 ms` à 50 400 opérations (`lotsApres`). | {{MR-01 § 8}}, {{MR-01 § 16}} |
| **Object Management & transitions verrouillées** | Chaque objet bénéficie de la révision optimiste (`STALE_VERSION`), des reçus d’idempotence (`SY_creation_requests`), de `M_journal` et des triggers `M_TRIG_transition_*` (`23514`). | {{MR-01 § 9}}, {{MR-01 § 17}} |
| **Modularité par signatures & groupes** | Chaque service N2 (historique greffé ou `ops-*`) s’adapte à l’application N3 appelante via `M_app_signatures` et `M_app_module_params`, sans aucun nom d’app en dur. | {{MR-01 § 18}}, {{DA-01 § 4}} |

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J2M-0666`) ; `M_relations` (`PF-J2M-0662`) ; `M_settings` (`PF-J2M-0661`) ; `M_versions` (`PF-J2M-0669`) ; `M_PROC_open_batches` (`PF-J2M-0457`) ; `SY_creation_requests` (`PF-J2M-0675`) ; `M_journal` (`PF-J2M-0652`) ; `M_app_signatures` (`PF-J2M-0634`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Relevé chiffré vérifié sur PostgreSQL 17 (27 décembre 2026)

Après l’achèvement de la greffe des 11 modules `N0`–`N2` historiques sur le Moteur `#2` et du branchement symétrique sur l’unique Moteur de Financement `F_`, le relevé réel mesuré en base PostgreSQL 17 (`verifierMoteurExploitation` + `F_VIEW_integrity`) établit l’état exact de la plateforme :

| Dimension | Jambe 1 · Châssis nu (`public`) | Moteur unique `F_` (`"Financement"`) | Jambe 2 · Exploitation (`"Program"` + `"Operations"`) |
|---|---|---|---|
| Moteur & version | `M_ #1` (`3.0.0`) | `F_` (`1.0.0`, **non dupliqué**) | `M_ #2` (`3.0.0`, identique) |
| Tables physiques PostgreSQL 17 | `128` tables (`76` FK vérifiées) | `30` tables (`F_*` + `F_EXT_*`) | **`148` tables** (`120` `"Program"` + `28` `"Operations"` · `91` dans `M_tables`) |
| Fonctions & procédures SQL | `362` routines (`84 M_procedures`) | `43` routines (`10` organes, `11` pistons) | **`278` routines** (`42` lectures nommées : `27` N1/N2 greffées + `15` Ops) |
| Modules `N0`–`N2` embarqués | `11` modules `N0`–`N2` standards | Pivot Autonome `:3440` (rattaché Jambe 1, détaché J2) | **`8` modules `N0`–`N2` filtrés** (`filtrerModulesJambe2`, zéro `j2::`) + **`14` N2 livrés** (`6 ops-*` + `8 dev-*`) |
| Applications N3 en **livraison nue** | **`0` imposée** (emplacement vierge DSI) | — *(service financier sous-jacent)* | **`4` familles de maintenance** (`10` produits N3 cibles · `16` écrans Pré-V1) |
| Intégrité vérifiée en CI | `0` anomalie (`bible:chiffres` 0 écart) | `0` anomalie (`F_VIEW_integrity`) | `0` anomalie (`verifierMoteurExploitation`) |

:::retenir
La Plateforme nue RJS Forecast associe un châssis Jambe 1 vierge pour les applications de la DSI, un unique Moteur de Financement `F_` branché symétriquement sur les deux jambes, et une Jambe 2 de maintenance déjà dotée de tous les modules `N0`–`N2` historiques — le tout vérifié à `0` anomalie sur 4 schémas PostgreSQL 17.
:::

:::detail
Socle officiel de référence : `RJSF-MR-01` (v1.1), `RJSF-MR-02` (v1.1) et `RJSF-DA-01` (v1.1). Preuve PG 17 bout-en-bout de la topologie 4 schémas : `api/test/jambe2-n2-historiques.test.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`verifierMoteurExploitation` (`PF-J2M-0252`) ; `M_tables` (`PF-J2M-0666`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::
