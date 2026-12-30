# `OUT-MNT-03` — Outil d’Administration Base PostgreSQL 17, Moteurs et Socle (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `1_Maintenance` — Maintenance & Déploiement |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interfaces Web** | `/admin` (Administration multi-moteurs), `/reglages` (Réglages MPV, RJSF TM, Droits, État du site) et **bloc Topologie 4 Schémas** dans `/exploitation` |
| **Moteurs & Schémas PG 17** | Moteur #1 (`public` + `"Financement"`) & Moteur #2 (`"Program"` + `"Operations"`) |
| **Domaine CHUB** | `CHUB.ADMIN.*` · `CHUB.REGLAGES.*` · `CHUB.TEXTES.*` · **`CHUB.EXP.CORE.TOPOLOGIE.LIRE`** (V2) |
| **Outillage CLI** | `base-de-donnees/scripts/base.mjs` (8 commandes `base:*`), `scripts/empaqueter-moteurs.mjs`, `scripts/generer-sbom.mjs`, `scripts/verifier-docs-officielles.mjs` |
| **Manuels liés** | `RJSF-MR-01` (Moteur `M_`) · `RJSF-MR-02` (Moteur `F_`) · `RJSF-DA-01` (Architecture) · `RJSF-MD-01` (Développement) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-MR-01` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J1M-0001..PF-J1M-1625` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2M-0001..PF-J2M-1977` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MNT-03` rassemble tous les outils de **maintenance bas niveau de la base PostgreSQL 17, des deux moteurs isolés (`M_` et `F_`), des paramètres des modules N0–N3 et de la conformité du socle**.

Contrairement aux outils d'exploitation de la suite `/exploitation`, cet outil agit au niveau transverse de toute la plateforme sur les **4 schémas PostgreSQL** simultanément (`public`, `"Financement"`, `"Program"`, `"Operations"`) :
- **Cycle de vie PostgreSQL 17** : installation propre, sauvegarde binaire `pg_dump` horodatée + empreinte SHA-256 + copie externe optionnelle (`SOCLE_SAUVEGARDE_EXTERNE`), mise à jour atomique via base tampon + échange sans perte, préchauffage des caches de procédures SQL (`M_empreintes`), purge des anciens `M_lancements`, épreuve de restauration complète sur base jetable (`base:eprouver`) et vérification d'intégrité complète des 4 schémas (`base:verifier`).
- **Empaquetage autonome des moteurs** : génération et vérification des 3 paquets autonomes `@rjs/moteur-site`, `@rjs/moteur-financement` et `@rjs/forecast-chub-sdk` sans aucune dépendance croisée entre `M_` et `F_`.
- **Gouvernance & Sécurité logicielle** : génération et audit du SBOM CycloneDX 1.5 (`sbom:generer -- --verifier`) et vérification de l'intégrité du corpus sanctuaire `docs/Documentation_Officielle/` (`docs:officielle:verifier`).
- **Administration Web (`/admin` et `/reglages`)** : consultation et modification à chaud des paramètres de modularité de chaque module N0–N3 (y compris multi-moteurs `programme` et `exp`), gestion des signatures d'applications N3 (`M_app_signatures`, `M_app_module_params`), journal des écritures et gestion complète des textes RJSF TM / droits / formats.

---

> **Clés Pivots `PF-*` (section)** : `M_empreintes` (`PF-J1M-0587` · `PF-J2M-0643`) ; `M_lancements` (`PF-J1M-0597` · `PF-J2M-0653`) ; `programme` (`PF-CHC-0015`) ; `exp` (`PF-CHC-0010`) ; `M_app_signatures` (`PF-J1M-0577` · `PF-J2M-0634`) ; `M_app_module_params` (`PF-J1M-0576` · `PF-J2M-0633`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `02c_CHUB_Catalogue_Client`.

## 2. Commandes CLI PostgreSQL 17 et Socle

| Commande `npm run` | Script source | Portée | Garanties & garde-fous |
|---|---|---|---|
| `base:installer` | `base-de-donnees/scripts/base.mjs` | 4 schémas (`public`, `Financement`, `Program`, `Operations`) | Installe tables, triggers `M_versions` & `M_transitions`, procédures SQL et données de référence |
| `base:sauvegarder` | `base-de-donnees/scripts/base.mjs` | Base complète `rjs_forecast` | Produit `.dump` + SHA-256 ; alerte si `SOCLE_SAUVEGARDE_EXTERNE` absente |
| `base:mettre-a-jour` | `base-de-donnees/scripts/base.mjs` | 4 schémas | Sauvegarde préalable obligatoire, reconstruction propre sur base cible, rechargement intégral `m_rechargerDepuis` |
| `base:verifier` | `base-de-donnees/scripts/base.mjs` | 4 schémas | Contrôle `M_VIEW_garanties`, `M_VIEW_orphelins`, bloc Financement `F_` et bloc Moteur #2 (`Program` + `Operations`) : exige `0` anomalie |
| `base:preparer` | `base-de-donnees/scripts/base.mjs` | Profils actifs | Préchauffe tous les lots de procédures SQL (`M_empreintes`) pour garantir les temps de réponse < 10 ms |
| `base:nettoyer` | `base-de-donnees/scripts/base.mjs` | `M_lancements` | Purge maîtrisée de l'historique technique ancien sans toucher aux données métier |
| `base:eprouver` | `base-de-donnees/scripts/base.mjs` | Sauvegarde → base jetable | Restaure le dernier dump sur une base temporaire et rejoue `base:verifier` pour prouver RPO/RTO |
| `base:copier` | `base-de-donnees/scripts/base.mjs` | Clonage base | Duplication propre d'une base pour tests ou qualification |
| `moteurs:empaqueter` | `scripts/empaqueter-moteurs.mjs` | `M_`, `F_`, SDK CHUB | Vérifie 0 fuite d'import externe et 0 mutualisation `M_` ↔ `F_` |
| `sbom:generer` | `scripts/generer-sbom.mjs` | `package-lock.json` | Génère/vérifie le SBOM CycloneDX 1.5 |
| `docs:officielle:verifier` | `scripts/verifier-docs-officielles.mjs` | `docs/Documentation_Officielle/` | Contrôle SHA-256 sources `.md` ↔ PDF `RJSF-MR-01`, `MR-02`, `DA-01`, `MD-01` |

---

> **Clés Pivots `PF-*` (section)** : `base-de-donnees/scripts/base.mjs` (`PF-J1M-0508` · `PF-J2M-0565`) ; `M_versions` (`PF-J1M-0613` · `PF-J2M-0669`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `m_rechargerDepuis` (`PF-J1M-0292` · `PF-J2M-0303`) ; `M_VIEW_garanties` (`PF-J1M-0459` · `PF-J2M-0470`) ; `M_VIEW_orphelins` (`PF-J1M-0460` · `PF-J2M-0471`) ; `M_empreintes` (`PF-J1M-0587` · `PF-J2M-0643`) ; `M_lancements` (`PF-J1M-0597` · `PF-J2M-0653`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Interfaces Web d’administration (`/admin` et `/reglages`)

### 3.1 Administration des modules (`/admin` et `/admin/:moduleId`)
- Liste tous les modules N0 à N3 des **deux moteurs** (`principal` et `exploitation`), y compris `programme` et `exp`.
- Chaque module est cliquable et ouvre sa fiche dédiée présentant ses paramètres déclarés (`M_app_module_params`), ses dépendances et sa signature.
- Permet également de choisir l'interface par défaut chargée par le lien « RJS Forecast » depuis `/modules` (« Interfaces Forecast »).
- Exposé 100 % via `CHUB.ADMIN.*` (`CHUB.ADMIN.MODULES.LISTER`, `CHUB.ADMIN.MODULE.LIRE`, `CHUB.ADMIN.MODULE.PARAMETRES.MODIFIER`, `CHUB.ADMIN.INTERFACES.*`).

### 3.2 Réglages du site (`/reglages/*`)
- Déjà construit sur le **cadre authentique Forecast (`astra-reglages` avec `data-interface-frame` + `<rjs-forecast-styles />` + `.astra-part-band` + `.astra-titlebar` + `.astra-rail`)** !
- Regroupe 20 pages paresseuses : Ensemble, Calculs (champs/saisis/écrans), Formats, Paramètres, Champs obligatoires, Vocabulaire, Historique, État du site, Droits et la suite complète RJSF Texte Management (`textes`, `contenus`, `rjsf-sources`, `rjsf-zones`, `rjsf-termes`, `rjsf-interfaces`, `rjsf-generation`, `rjsf-debug`).

---

> **Clés Pivots `PF-*` (section)** : `principal` (`PF-GOU-0118`) ; `programme` (`PF-CHC-0015`) ; `exp` (`PF-CHC-0010`) ; `M_app_module_params` (`PF-J1M-0576` · `PF-J2M-0633`) ; `textes` (`PF-J1N-0135` · `PF-J2N-0998`) — Onglet(s) : `05_Gouvernance_CI_Liv`, `02c_CHUB_Catalogue_Client`, `03e_J1_Moteur1_public`.

## 4. Garde-fous CI et séparation hermétique des moteurs

- **`npm run controle:moteur -- --verifier`** : vérifie qu'il n'existe **aucune** violation de préfixe ni mutualisation entre `M_` (27 identifiants `M_EXT_`) et `F_`.
- **`npm run controle:chub -- --verifier`** : certifie que 100 % des **437 demandes CHUB** (`59` `CHUB.PRG.*`, `58` `CHUB.EXP.*`) passent par le goulet unique CHUB et que `0` appel hors CHUB n'existe sur le frontend.
- **`npm run controle:procedures -- --verifier`** : vérifie l'intégralité des procédures N0–N3 (dont les **15 procédures/fonctions Moteur #2**), `0` lecture sans procédure et `0` DDL dans le code applicatif.

---

> **Clés Pivots `PF-*` (section)** : `PF-CHC-0001..PF-CHC-0099` (02c_CHUB_Catalogue_Client) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops) ; `PF-GOU-0001..PF-GOU-0343` (05_Gouvernance_CI_Liv) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `04e_J2_Moteur2_Prg_Ops`, `05_Gouvernance_CI_Liv`.

## 5. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2A`, `api/src/modules/exp/demandes-maintenance-v2.mjs`) comble l'angle mort d'observabilité de la topologie base/moteurs sans modifier le socle `/admin` existant :

1. **Nouvelle demande CHUB lecture seule `CHUB.EXP.CORE.TOPOLOGIE.LIRE` (`GET /api/exp/core/topologie`)** :
   - Zéro commande shell, zéro secret, zéro calcul métier JS.
   - Retourne en direct la version PostgreSQL 17, la version Node.js, la santé opérationnelle des **2 moteurs autonomes** (`moteurPrincipalOk`, `moteurExploitationOk`), la présence et le chemin détecté du **SBOM CycloneDX 1.5** (`.livraison/sbom-cyclonedx-1.5.json`, `docs/sbom-rjs-forecast.cdx.json` ou `api/generated/sbom.cdx.json`) et la carte complète des **4 schémas PG 17** (`public`, `"Financement"`, `"Program"`, `"Operations"`, avec rôle, moteur propriétaire, nombre de tables et statut `ok | warning | missing`).
2. **Bloc « Topologie 4 Schémas & Moteurs » intégré au cockpit `/exploitation`** :
   - Affiché directement dans l'habillage Cadre 1 MPV de `exp-inventaire.page.ts`, offrant une lecture immédiate de la santé des 4 schémas, des 2 moteurs et du SBOM à côté du parc d'instances.
3. **Passerelles directes `/admin`, `/reglages` et `/programme/portail`** :
   - Liens contextuels exposés par la réponse `liensAdmin` (`ADMIN`, `REGLAGES`, `PORTAIL`) et dans le module `Aller vers` du rail `.astra-rail`.
   - Dans `/programme/portail` (`CHUB.PRG.OUTILS.CATALOGUE_FAMILLES`), `OUT-MNT-03` figure en famille **`1_Maintenance`** avec synchronisation SHA-256 live sur sa spécification `v2.0` et lancement direct vers `/admin`.

> **Clés Pivots `PF-*` (section)** : `demandes-maintenance-v2.mjs` (`PF-J2A-0546`) ; `CHUB.EXP.CORE.TOPOLOGIE.LIRE` (`PF-J2A-0573`) ; `GET /api/exp/core/topologie` (`PF-J2A-0671`) ; `exp-inventaire.page.ts` (`PF-J2A-0732`) ; `CHUB.PRG.OUTILS.CATALOGUE_FAMILLES` (`PF-J2A-0195`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J1M-0001..PF-J1M-1625` | **Jambe 1 · Moteur 1 (M_ #1 · Schéma PostgreSQL…** | `03e_J1_Moteur1_public` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J1A-0001..PF-J1A-2309` | **Jambe 1 · Applications N3 de Démonstration (G…** | `03b_J1_Apps_N3_Demo` |
| `PF-J1M-0587` | `M_empreintes` | `03e_J1_Moteur1_public` |
| `PF-J2M-0643` | `M_empreintes` | `03e_J1_Moteur1_public` |
| `PF-J1M-0597` | `M_lancements` | `03e_J1_Moteur1_public` |
| `PF-J2M-0653` | `M_lancements` | `03e_J1_Moteur1_public` |
| `PF-CHC-0015` | `programme` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0010` | `exp` | `02c_CHUB_Catalogue_Client` |
| `PF-J1M-0577` | `M_app_signatures` | `03e_J1_Moteur1_public` |
| `PF-J2M-0634` | `M_app_signatures` | `03e_J1_Moteur1_public` |
| `PF-J1M-0576` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J2M-0633` | `M_app_module_params` | `03e_J1_Moteur1_public` |
| `PF-J1M-0508` | `base-de-donnees/scripts/base.mjs` | `03e_J1_Moteur1_public` |
| `PF-J2M-0565` | `base-de-donnees/scripts/base.mjs` | `03e_J1_Moteur1_public` |
| `PF-J1M-0613` | `M_versions` | `03e_J1_Moteur1_public` |
| `PF-J2M-0669` | `M_versions` | `03e_J1_Moteur1_public` |
| `PF-J1M-0612` | `M_transitions` | `03e_J1_Moteur1_public` |
| `PF-J2M-0668` | `M_transitions` | `03e_J1_Moteur1_public` |
| `PF-J1M-0292` | `m_rechargerDepuis` | `03e_J1_Moteur1_public` |
| `PF-J2M-0303` | `m_rechargerDepuis` | `03e_J1_Moteur1_public` |
| `PF-J1M-0459` | `M_VIEW_garanties` | `03e_J1_Moteur1_public` |
| `PF-J2M-0470` | `M_VIEW_garanties` | `03e_J1_Moteur1_public` |
| `PF-J1M-0460` | `M_VIEW_orphelins` | `03e_J1_Moteur1_public` |
| `PF-J2M-0471` | `M_VIEW_orphelins` | `03e_J1_Moteur1_public` |
| `PF-GOU-0173` | `scripts/empaqueter-moteurs.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0247` | `scripts/generer-sbom.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0226` | `scripts/verifier-docs-officielles.m…` | `05_Gouvernance_CI_Liv` |
| *+8 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
