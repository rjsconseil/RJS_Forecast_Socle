---
titre: Livraison nue DSI et trajectoire vers la V1 officielle
chapeau: Ce qu’emporte une DSI lors de l’installation atomique de la « Plateforme nue » RJS Forecast, le bilan lucide du jalon v0.6 après la greffe N0–N2 et le branchement symétrique F_, et la feuille de route en huit lots jusqu’à la V1.0 officielle.
image: la ligne d’assemblage d’une Plateforme nue prête pour une DSI : châssis Jambe 1 vierge, bloc F_ symétrique et atelier complet Jambe 2 certifiés ensemble
pieces: `M_VIEW_garanties`, `M_VIEW_orphelins`, `F_VIEW_integrity`, `M_store`, `m_installerAutonome`, `m_rechargerDepuis`, `PRG_promotion_checks`
---
## La « Livraison nue » pour une Direction des Systèmes d’Information (DSI)

L’aboutissement produit de cette architecture est la **« Plateforme nue »** : un livrable unique, souverain et prêt à s’insérer au cœur du système d’information d’une DSI sans imposer aucune application métier prédéfinie tout en livrant 100 % de l’outillage d’exploitation dès le premier jour.

| Composant de la livraison nue DSI | Ce qui est livré d’usine | Garde-fou bloquant à l’installation |
|---|---|---|
| **Jambe 1 · Châssis métier nu (`public`)** | Moteur `M_ #1` (`3.0.0`), SSO unique (`scrypt` + 2FA TOTP + HMAC), `11` modules `N0`–`N2` standards et usine `npm run app:creer` — **`0` application N3 métier embarquée**, emplacement prêt pour les apps de la DSI. | `M_VIEW_garanties` = `0`, `M_VIEW_orphelins` = `0`, empreinte `M_store` vérifiée au démarrage. |
| **Pivot Autonome Financement (`"Financement"` `:3440`)** | Schéma autonome `F_` Option 3A (`31` tables, `8` vues, `45` routines = `32` f. + `13` p., `0` dép. SQL externe) rattaché à Jambe 1 et **détaché de Jambe 2** (`jambe2Detachee: true`, zéro `j2::`). | `F_VIEW_integrity = 0` · Bi-CHUB `4/4` sain (`/healthz`). |
| **Jambe 2 · Suite de maintenance (`"Program"` + `"Operations"`)** | Moteur `M_ #2` (`3.0.0`), **copie greffée des `11` modules `N0`–`N2` historiques** (`42` lectures SQL nommées), futurs `6` middlewares `ops-*` N2 et **4 familles de maintenance N3** (`10` produits prêts dès J1). | `verifierMoteurExploitation` = `0` anomalie (`garantiesNonValidees: 0`, `liensCasses: 0`, `financementBranche: true`). |
| **Installation & mise à jour atomiques** | `npm run base:installer` monte les `4` schémas PG 17 d’un seul tenant ; `npm run base:mettre-a-jour` reconstruit et recopie `100 %` des données et détails via `m_rechargerDepuis` avec empreinte table par table. | Arrêt immédiat sans perte si le moindre écart apparaît ({{MR-01 § 22.4}}). |
| **Démarrage serveur & Bootstrap J1** | `api/src/server.mjs` monte `M_ #1`, `F_` et `M_ #2` sur l’unique bus `CHUB` et l’unique flux SSE. Le bootstrap idempotent peuple programme, `12` runbooks `I-01..I-12`, `29` métriques, `5` baselines et l’instance locale. | Idempotence `SY_creation_requests`, `14` portes CI bloquantes (`npm run check` + PG 17 + E2E). |

:::detail Clés Pivots `PF-*` (section)
`api/src/server.mjs` (`PF-CHS-0028`) — Onglet(s) : `02b_CHUB_Serveur_Auth`.
:::

## Évaluation lucide au jalon v0.6 (27 décembre 2026)

Conformément à la discipline de la Documentation Officielle ({{MR-01 § 25}}), ce jalon v0.6 mesure sans complaisance les acquis prouvés sur PostgreSQL 17 et le travail restant vers la V1.0 officielle :

| Axe architectural | Niveau v0.6 | Acquis prouvés aujourd’hui sur PostgreSQL 17 | Ce qui sépare encore de la vraie V1.0 |
|---|---|---|---|
| **Socle Jambe 1 & Moteur unique `F_`** | **9,9 / 10** | `M_ #1` `3.0.0`, `F_` `1.0.0` (non dupliqué), `76` FK vérifiées, `0` anomalie, 4 PDF officiels v1.1 intacts. | Industrialiser le profil d’empaquetage « livraison nue » (exclusion automatique des apps historiques en build DSI). |
| **Moteur `#2` + Bi-CHUB 4/4 + Pivots `:3430`/`:3440` (V2.0)** | **Livré V2.0** | **Accompli au 30/12/2026** : `8` N0–N2 filtrés (`filtrerModulesJambe2`), `14` N2 (`6 ops-*` + `8 dev-*`), `3` N3 (`programme`, `exp`, `forge`), `135` tables / `154` routines J2, Financement détaché (`:3440`) et Pivot Autonome `2IAM` (`:3430`). *(Ce dossier DE-01 jalon v0.6 est consolidé par la Bible `RJSF-DA-02` V2.0.)* | Valider en CI le mode `SOCLE_PG_URL_EXP` sur seconde instance PG 17 physique dédiée. |
| **Factorisation `6` N2 `ops-*` & `RJSF-OPS-EVENT`** | **6,5 / 10** *(Pré-V1)* | Pilier A (`7` N2 historiques) live ; sous-domaines `ops-*` découpés dans `programme/` et `exp/` ; premiers ponts 1-clic actifs. | Extraire les `6` middlewares `ops-*` N2 formels (`LOT-DE-01`), inscrire les `10` N3 signés + `grp_suite_exploitation`, livrer `CHUB.OPS.EMETTRE` et unifier Tickets ↔ Incidents. |
| **Couverture `Pilotage_Programme_Core`** | **7,0 / 10** *(Pré-V1)* | `41 / 84` fonctions secondaires actives (`49 %`), 8 écrans style Forecast, Portail 3 familles maintenance + SHA-256 live. | Gantt SVG, suivi charge/budget (branché sur les N2 `budget`/`financement` greffés), démon cron autonome, `Cmd+K`, visionneuse PDF, KB `tsvector`, RBAC 4 rôles et export comité. |
| **Épreuve terrain des 9 outils de maintenance** | **6,0 / 10** *(Pré-V1)* | 8 vues `/exploitation/*` fonctionnelles en local + CI, 11 spécifications PDF `v2.0` synchronisées. | Épreuve réelle hors Mac : parc distant Linux/VPS, sauvegarde 3-2-1 hors-site chiffrée, pile Prometheus/Grafana live et 12 exercices Game Day réels. |

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J2M-0666`) ; `m_rechargerDepuis` (`PF-J2M-0303`) ; `budget` (`PF-J2N-0688`) ; `financement` (`PF-J2N-0692`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Feuille de route en huit lots vers `RJSF-DE-01` v1.0 officielle

Le socle **Moteur `#2` + Greffe `N0`–`N2` + `F_` symétrique** étant désormais **achevé et prouvé en v0.6**, les huit lots suivants construisent exclusivement le niveau applicatif de la Jambe 2 jusqu’à la certification V1.0 officielle de la Plateforme nue :

{{figure: trajectoire-pre-v1-vers-v1 | Trajectoire en quatre jalons depuis le socle v0.6 (Greffe N0–N2 & F_ symétrique livrés) vers la Plateforme nue V1.0 officielle. :: Chaque lot est gouverné en boucle fermée par Pilotage_Programme_Core et alimente les preuves terrain de la Porte 8/8.}}

| Lot | Jalon | Contenu architectural & fonctionnel clé | Critère de sortie mesurable |
|---|---|---|---|
| **`LOT-DE-01`** | **V1-Alpha** | **Extraction des 6 middlewares `ops-*` N2** (`ops-parc`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-telemetry`), signatures, profils `M_app_module_params` et groupe `grp_suite_exploitation`. | `controle:moteur`, isolation P6 et `contrat` `100 %` verts. |
| **`LOT-DE-02`** | **V1-Alpha** | **Protocole `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`) + Unification Tickets ↔ Incidents + SLA/MTTR + Escalade Risque → Ticket + bouton universel d’émission (`Cadre 1`).** | Outil, humain et IA ouvrent/dédupliquent via JSON Schema 2020-12. |
| **`LOT-DE-03`** | **V1-Alpha** | **Démon Cron MCO serveur autonome (`pg_try_advisory_lock`) + Alerting externe** (Email / Webhook / Alertmanager) + fenêtres de maintenance planifiées. | Exécution autonome 24h/24 sans clic, 0 concurrence, auto-ticket sur échec. |
| **`LOT-DE-04`** | **V1-Beta** | **Gestion de projet avancée (`FP-02`)** : Gantt SVG interactif (`Cadre 1`), suivi charge & budget raccordé aux N2 `budget`/`financement` (`F_` unique) de la Jambe 2, détection SQL de cycles. | Chemin critique, dates et charges/enveloppes validés sur PG 17 + E2E. |
| **`LOT-DE-05`** | **V1-Beta** | **Transversal & Portail live (`FP-09`)** : palette `Cmd+K`, santé live sur chaque carte du Portail (`PortalCardContract`) et RBAC fin 4 rôles (`admin`, `chef_programme`, `exploitant`, `observateur`). | Matrice RBAC 4 rôles testée CHUB ; latence `Cmd+K` `< 50 ms` p95. |
| **`LOT-DE-06`** | **V1-Beta** | **Savoir & Preuves (`FP-03`, `FP-08`)** : visionneuse PDF intégrée, pièces jointes SHA-256 sur preuves/tickets, recherche plein texte SQL `tsvector` + versioning/diff KB et suggestion KB. | Index GIN français opérationnel et pièces jointes vérifiées SHA-256. |
| **`LOT-DE-07`** | **V1-RC** | **Gouvernance formelle & Profil « Livraison nue DSI » (`FP-01`, `FP-04`, `FP-05`)** : export Comité PDF/XLSX, risque brut/résiduel, comparateur ADR et script d’empaquetage **Plateforme nue DSI**. | Installation vierge d’une Plateforme nue DSI prouvée sur PG 17 (`0` app historique). |
| **`LOT-DE-08`** | **V1-Terrain** | **Épreuve terrain hors Mac & Promotion officielle (Porte 8/8)** : staging Linux/VPS, sauvegarde 3-2-1 hors-site + PRA, pile Prometheus/Grafana/Loki, 12 Game Days et bascule `RJSF-DE-01` v1.0 officielle. | `8/8` critères `PRG_promotion_checks` validés ; Annexe C vide. |

:::retenir
À l’issue de `LOT-DE-08`, la **Plateforme nue RJS Forecast** offre aux DSI un standard prêt à l’emploi : une Jambe 1 vierge et outillée pour bâtir leur système d’information métier (`RJSF-DA-01`), un unique Moteur de Financement `F_` symétrique (`RJSF-MR-02`), et une Jambe 2 d’exploitation complète (`RJSF-DE-01`) qui gouverne, maintient et supervise l’ensemble.
:::

:::detail
Feuille de route détaillée par lot : `docs/Documentation_Exploitation/01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx` et `docs/Documentation_Exploitation/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf`. Preuve du jalon v0.6 : `api/test/jambe2-n2-historiques.test.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-savoir` (`PF-J2N-0163`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `M_app_module_params` (`PF-J2M-0633`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `budget` (`PF-J2N-0688`) ; `financement` (`PF-J2N-0692`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::
