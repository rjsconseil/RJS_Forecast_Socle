---
titre: Double socle N2, lien fort vers F_ et preuve PG 17
chapeau: Comment la Jambe 2 monte 8 modules N0–N2 filtrés (filtrerModulesJambe2) + 14 N2 + 3 N3 (= 25 modules), est totalement détachée du Moteur de Financement F_ (Option 3A :3440, zéro j2::) et consomme le Pivot Autonome 2IAM (:3430).
image: la salle des machines complète tournant à plein régime sur banc autonome, reliée à son bloc financier F_ par un accouplement déjà préparé pour un second arbre
pieces: `F_EXT_0_links`, `F_EXT_0_movements`, `F_EXT_4_envelopes`, `F_envelopes`, `F_VIEW_integrity`, `M_app_signatures`, `M_app_module_params`, `M_app_groups`, `PRG_programs`, `EP_OUT_tools`
---
## Pleine autonomie du double socle `N2` sur le Moteur `#2`

C’est la greffe intégrale des `11` modules `N0`–`N2` historiques (achevée en v0.6 de {{DE-01 § 2}}) qui rend la coupure de la Jambe 1 possible **sans amputer aucune capacité de la Jambe 2**. Pendant toute la phase autonome, les applications de maintenance disposent localement de deux piliers `N2` complets :

- **Pilier A · Les 7 middlewares `N2` historiques actifs sur `"Program"`** (`financement`, `budget`, `patrimoine`, `cycle`, `calendar`, `navigation`, `applications`, complétés par `core` en `N1` et `users` / `administration` / `object-management` en `N0`) : `91` tables déclarées dans `M_tables`, `5` tables de détails normalisés, `5` organes SQL `M6`–`M9` et **`27` lectures SQL nommées** directement utilisables (suivi budgétaire de projets, actifs d’infrastructure et dépréciation, cadences/clôtures, calendrier transverse, enveloppes financières).
- **Pilier B · Les `14` middlewares N2 livrés (`MIDDLEWARES_EXPLOITATION_N2`)** : `6` Pool #1 (`ops-savoir`, `ops-etats-outils`, `ops-2iam` pont `:3430`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) + `8` Bassin Forge (`dev-introspection`, `dev-generateur`, `dev-val-coherence-ids`, `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`), opérant sur `"Program"` (`98` tables, `154` routines) et `"Operations"` (`37` tables `EP_*`).

:::detail Clés Pivots `PF-*` (section)
`financement` (`PF-J2N-0692`) ; `budget` (`PF-J2N-0688`) ; `patrimoine` (`PF-J2N-0694`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; `navigation` (`PF-J2N-0693`) ; `core` (`PF-J2N-0690`) ; `users` (`PF-J2N-0695`) ; *+6 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Détachement complet du Moteur de Financement `F_` (Option 3A `:3440` · Suppression de `j2::`)

En V2.0 (30 décembre 2026), la Jambe 2 est **totalement détachée** du Moteur de Financement `F_` (`npm run base:detacher-financement-jambe2`, `detacherHoteSecondaireFinancement()`, `filtrerModulesJambe2()`) :

{{figure: jambe2-lien-fort-financement | Détachement complet entre la Jambe 2 autonome et le Pivot Autonome Financement F_ (:3440, Option 3A). :: Le schéma "Financement" (31 tables, 0 dépendance externe) est rattaché exclusivement à la Jambe 1 (jambe2Detachee: true, prefixeJambe2: null) ; la Jambe 2 filtre les 3 modules financiers via MODULES_EXCLUS_JAMBE2_FINANCEMENT et opère en autonomie totale.}}

Trois propriétés clés sécurisent ce branchement pendant la période autonome :

1. **Suppression définitive de `brancherHoteSecondaireFinancement()` et de `j2::`.** `plateforme-topologie.json` fixe `financement: { rattachement: "jambe1", partage: false, symetrique: false, jambe2Detachee: true, cibleAutonome: true, prefixeJambe2: null }` ; `MODULES_EXCLUS_JAMBE2_FINANCEMENT` exclut `financement`, `budget` et `patrimoine` de CHUB #2 (`8` N0–N2 retenus).
2. **Autonomisation hors-jambe Option 3A (`:3440`) & Pivot `2IAM` (`:3430`).** Le schéma `"Financement"` (`31` tables, `8` vues, `45` routines, `F_VIEW_integrity = 0`, `externalViewDeps = 0`) tourne sur son propre serveur `scripts/serveur-financement.mjs` (`:3440`), tandis que `2IAM` tourne sur `scripts/serveur-2iam.mjs` (`:3430`, schéma `"2IAM"`, `31` tables `2M_*`).
3. **Zéro modification dans `f_moteur/`.** Le Moteur de Financement reste une boîte noire autonome à 100 % (`npm run controle:moteur -- --verifier` : `0` anomalie sur `1 624` fichiers).

:::detail Clés Pivots `PF-*` (section)
`financement.mjs` (`PF-J2S-0626`) ; `10-financement-fn.sql` (`PF-J2M-0777`) — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les quatre familles de maintenance vivantes sur la Jambe 2

Toute l’énergie de construction pendant cette période porte exclusivement sur les **quatre familles d’applications N3** de la Jambe 2 (détaillées dans {{DE-01 § 5}}), réunies dans le groupe `grp_suite_exploitation` et reliées par l’enveloppe universelle `RJSF-OPS-EVENT v1.0` ({{DE-01 § 4}}) :

| Famille N3 | Produits N3 cibles (`10` outils) | Mission sur la Jambe 2 autonome |
|---|---|---|
| **`0 · Pilotage_Programme`** | `Pilotage_Programme_Core` (`PRG-00`) | Application principale `/programme` : gouverne la construction de la Jambe 2 elle-même (vagues, projets, Gantt, budget sur `F_`, risques 5×5, livrables L0–L4, Porte 8/8, Portail Outils, auto-suivi & boucle IA). |
| **`1 · Maintenance`** | `Maintenance_Ope`, `Maintenance_Distrib`, `Maintenance_Admin` | Inventaire d’instances, topologie PG 17, manifestes YAML, catalogue paquets N3 (`2BP01`), administration `/admin` et réglages `M_app_module_params`. |
| **`2 · MCO`** | `MCO_Continuite`, `MCO_Incidents`, `MCO_Ordonnanceur` | Nuits, sauvegardes 3-2-1, rituels, rotation de secrets, triage & 12 runbooks `I-01..I-12`, tickets unifiés SLA/MTTR, Game Days et démon cron autonome. |
| **`3 · Supervision_Et_Monitoring`** | `…_TempsReel`, `…_Disponibilite`, `…_Performances` | 29 métriques, 12 alertes SQL, 5 sondes `OBS-04`, SLO / Error Budget, 5 baselines PG 17, santé MVCC et simulateur capacitaire T1–T4. |

:::detail Clés Pivots `PF-*` (section)
`M_app_module_params` (`PF-J2M-0633`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Preuve expérimentale réelle sans Jambe 1 (PG 17 + HTTP)

L’autonomie intégrale de la Jambe 2 n’est pas théorique : elle est **vérifiée mécaniquement** par le test bout-en-bout `api/test/jambe2-autonome-sans-jambe1.test.mjs` exécuté sur PostgreSQL 17 :

| Étape prouvée par le test automatisé | Résultat mesuré (`0` Jambe 1) |
|---|---|
| 1. Vérification `pg_namespace` avant & après installation | **Exactement `3` schémas créés** (`Program_*`, `Operations_*`, `Financement_*`) ; **`0` schéma Jambe 1** dans la base. |
| 2. Contrôle d’intégrité SQL (`verifierMoteurExploitation` + `F_VIEW_integrity`) | `91` tables `M_tables`, `42` lectures nommées, `financementBranche: true`, **`0` anomalie** côté `M_ #2` et **`0` anomalie** côté `F_`. |
| 3. Démarrage HTTP réel (`SOCLE_MODULES_JAMBE2_AUTONOME`, `authMode: 'required'`, `moteurUnique: 'exploitation'`) | `GET /api/health` → `200 { status: "ok", mode: "exploitation-autonome" }` ; `CHUB.INTERFACE.RESOUDRE` → `active: "programme"`. |
| 4. Authentification & RBAC 100 % locaux dans `"Program"` | `CHUB.SESSION.INSCRIRE` → `201` (cookie HMAC HttpOnly, rôle `member`), `CHUB.ADMIN.MODULES.LISTER` → `403`, puis `200` après promotion `admin` locale (`13` modules Jambe 2, `0` app Jambe 1). |
| 5. Étanchéité stricte vis-à-vis de la Jambe 1 | Appel `CHUB.COMPOSITION.PREPARATION.LIRE` (Jambe 1) → **`404 NOT_FOUND`** confirmé. |
| 6. Exécution N3 Exploitation + Pivots `:3430`/`:3440` via Bi-CHUB | `CHUB.PRG.*` (`63`), `CHUB.EXP.*` (`58`), `CHUB.DEV.*` (`24`), `CHUB.2IAM.*` (`8/13` vers `:3430`) et `CHUB.MOTEUR_FINANCEMENT.*` (`6` vers `:3440`, Jambe 2 détachée). |

:::retenir
La Jambe 2 est prouvée **100 % autonome sur sa pile dédiée** (`M_ #2` `135` t./`154` rout., `25` modules dont `8` N0–N2 filtrés, `14` N2 et `3` N3, zéro dépendance à `F_` ni `public`), et opère en nominal en mode `bi-jambe` 4/4 upstreams, sans nécessiter une seule table ni une seule ligne chargée de la Jambe 1.
:::

:::detail
Test PG 17 + HTTP autonome : `api/test/jambe2-autonome-sans-jambe1.test.mjs` (`1/1` vert en `4,5 s`). Commandes quotidiennes en Annexe A (`npm run base:installer:jambe2`, `npm run base:verifier:jambe2`, `npm run api:jambe2`).
:::

:::detail Clés Pivots `PF-*` (section)
`verifierMoteurExploitation` (`PF-J2M-0252`) ; `M_tables` (`PF-J2M-0666`) ; `SOCLE_MODULES_JAMBE2_AUTONOME` (`PF-J2S-0012`) ; `CHUB.COMPOSITION.PREPARATION.LIRE` (`PF-J1A-0092`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `03b_J1_Apps_N3_Demo`.
:::
