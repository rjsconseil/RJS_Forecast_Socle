---
titre: Moteurs extractibles en boîte noire et passage à l’échelle
courant: Moteurs extractibles et sharding
chapeau: Comment la duplication sans fourche du Moteur du site M_ et l’extraction en Pivots Autonomes hors-jambe des moteurs Financement F_ (:3440) et 2IAM (:3430) ouvrent nativement le chemin vers le sharding physique massif.
image: l’écosystème des trois moteurs extractibles — M_ dupliqué proprement par suite d’applications face aux deux pivots autonomes hors-jambe F_ (:3440) et 2IAM (:3430)
detail: Architecture interne des moteurs dans {{MR-01 § 1}}, {{MR-02 § 1}}, {{DA-01 § 2}} et {{DA-02 § 2}}
---
## Un patron tri-moteur prêt pour les très grandes charges

{{figure: moteurs-extractibles-et-sharding | Patron d’architecture multi-moteurs de RJS Forecast : duplication en boîte noire de M_ (#1, #2… #N) et extraction en Pivots Autonomes hors-jambe de F_ (:3440) et 2IAM (:3430). :: Chaque moteur dispose de son schéma PG 17 hermétique (5 schémas au total) et de son pool dédié, déplaçables sur un serveur physique sans toucher à CHUB ni à Angular.}}

- **Trois moteurs 100 % hermétiques (`M_` ≠ `F_` ≠ `2M_`)** : zéro partage de code, extractibles indépendamment sur base vierge, chacun protégé par sa règle de nommage (`M_`/`m_`, `F_`/`f_`, `2M_`/`2m_`) et `0` dépendance SQL externe sur `"Financement"` et `"2IAM"`.
- **Preuve déjà réalisée en V2.0 (Multi-CHUB & consolidation `3,25 M` profils)** : la plateforme fait tourner simultanément le CHUB principal (`:3410`, `129` tables dont `M_materialization_exclusions`, `#fastPool`, requêtes préparées), **0 à N CHUB parallèles supplémentaires** (`chubs[]`, vue commune `shared/exploitation/chub-stacks.mjs`, `scripts/serveur-chub.mjs`, chacun avec sa propre pile `N3 → N2 → M_ → Financement_<schema>` et ses réplicas sticky), la Jambe 2 indépendante (`:3420`, via annuaire signé `identity-directory.mjs`), le Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`, `32` tables `2M_*` dont `2M_journal_stats` sharded O(1), **14/14** `CHUB.2IAM.*`, `209` séquences BPM+Forge) et le Pivot Autonome `Financement` (`:3440` + 1 optionnel par CHUB `moteur-financement-<id>`, Option 3A, schéma `"Financement"`, `31` tables `F_*`, `8` vues, `45` routines).
- **Détachement complet Financement Jambe 2 & Duplication par CHUB** : chaque CHUB dispose de sa propre copie hermétique de `F_` (`"Financement"` pour `public`, `"Financement_<schema>"` pour chaque CHUB supplémentaire, `6` demandes `CHUB.MOTEUR_FINANCEMENT.*`, `F_VIEW_integrity = 0`) ; la Jambe 2 en est totalement détachée (`jambe2Detachee: true`, zéro préfixe `j2::`).

:::detail Clés Pivots `PF-*` (section)
`PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) — Onglet(s) : `01c_IFACE_Socle_Front`.
:::

## Architecture Multi-CHUB livrée (`chubs[]`) et passage à l’échelle cellulaire

La topologie **Multi-CHUB** (`docs/socle/MULTI-CHUB.md`, prouvée par `npm run controle:multi-chub` et `api/test/multi-chub.test.mjs`) concrétise directement le sharding fonctionnel et cellulaire au-dessus du partitionnement par `userId` (`P5`) et du goulet CHUB :

- **Vue commune des piles (`shared/exploitation/chub-stacks.mjs`)** : `topologie:verifier -- --json`, `GET /api/topologie`, `GET /healthz`, la façade (`createMultiChubRouter`) et le plan des processus (`scripts/chub-processes.mjs`) partagent la même vue **`chubStacks`** (`configuredReplicas`, `replicas` actives, `cookieName`, `financing.moteurId`) avec validation stricte des collisions de ports et schémas `M_`/`F_` ;
- **Piles complètes, sessions isolées et cloisonnement navigateur** : chaque pile possède son lot filtré d’applications `N3` (`scripts/chub-applications.mjs` / `chub-modules.mjs`), son schéma `chub_<id>` (ou sa base `pgUrlEnv`), sa copie `Financement_chub_<id>` (`npm run base:installer:chub`), ses réplicas sticky FNV-1a isolés par cookie (`rjs_session_<id>`), son secret HMAC dédié (HKDF-SHA256 ou `sessionSecretEnv`) et son stockage navigateur isolé (`rjs_chub_ui` / IndexedDB) ;
- **Symétrie, rayon d’explosion borné et Jambe 2 indépendante** : chaque demande conserve `x-rjs-chub` face à la cible `x-rjs-chub-id` / `x-rjs-moteur-id` (SSE enrichi `{ jambe, chub, chubId }`, refus strict `404`/`503` sans fallback). Sous `npm start`, **tout processus `J1` (y compris `principal`) ou `F_` redémarre isolément après `5 s`** sans interrompre `J2` ni les piles voisines ; `J2` et `2IAM` partagent la même URL de retour `SOCLE_BI_CHUB_URL`, et `J2` résout les comptes via l’annuaire signé `identity-directory.mjs` (en-têtes d’origine `200`/`404`, TLS, refus des collisions `userId` sur mémoire `16 384` comptes).

:::detail Clés Pivots `PF-*` (section)
`serveur-jambe1.mjs` (`PF-J1I-0001`) · `scripts/serveur-chub.mjs` · `scripts/chub-processes.mjs` · `shared/exploitation/chub-stacks.mjs` · `shared/exploitation/chubs.mjs` · `shared/exploitation/identity-directory.mjs` — Onglet(s) : `03a_J1_CHUB_Instance`, `02a_CHUB_Facade_Topo`.
:::

## Gel d’étalement V2.0, `GIAM Forecast`, `Forge Forecast` et `2IAM`

Avec la livraison **V2.0 Bi-CHUB**, les fondations bi-jambe atteignent leur maturité cible et l’étalement fonctionnel du socle est volontairement **gelé**. L’effort d’ingénierie se déplace désormais sur trois leviers qui démultiplient la maîtrise sans alourdir la plateforme :

- **`GIAM Forecast` (`GIAM-FC-01`, basé sur GIAM V6)** : première méthode d’architecture dédiée aux SI de DSI issue de GIAM, unifiant l’ensemble des principes de la plateforme dans la **Table des 12 Lois** (du *Juste Niveau de Précision* à la *Double Évaluation : Conformité CI vs Autorité du Réel*) ;
- **`Forge Forecast` (`RJSF-DEV-01`, sur Jambe 2)** : application N3 souveraine d’aide au développement adossée au bassin livré de **`14` middlewares N2** (`6 ops-*` Pool #1 + `8 dev-*` Forge : `3` transverses + `5` lignes de fabrication ; trajectoire cible étendue vers des fabriques additionnelles) ;
- **`2IAM` & `2IAM Forecast` (`2IAM-01` / `2IAM-FC-01` / `RJSF-J2-2M-01..04`)** : Protocole Pur v2.0.0 d’Interface IA Machine déployé en **Pivot Autonome hors-jambe (`:3430`, Option B)** sur son schéma SSOT `"2IAM"` (`31` tables `2M_*`, `2M_VIEW_integrite = 0`, **retrait définitif de la mécanique historique de recyclage / `2M_modes_stockes`**), pilotant en live **2 projets hôtes** (`forecast-bpm` `115` séq. sur Jambe 1 et `forecast-forge` `94` séq. sur Jambe 2 = `209` séquences).

:::retenir
La Jambe 2 et la façade Multi-CHUB valident un patron universel : **N piles CHUB complètes en parallèle (`chubStacks`, chacune avec son `M_` et son `F_`), une Jambe 2 totalement indépendante de tout CHUB via annuaire signé, deux Pivots Autonomes hors-jambe (`F_` `:3440` / par CHUB et `2IAM` `:3430` sur 14/14 demandes), un seul contrat CHUB (`564` demandes + `6` `F_`), vérifiés par `controle:multi-chub`, encadrés par `GIAM Forecast` et industrialisés par `Forge Forecast`**.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::
