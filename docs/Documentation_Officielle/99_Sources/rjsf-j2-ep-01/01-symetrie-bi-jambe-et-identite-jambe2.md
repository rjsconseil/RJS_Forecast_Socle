---
titre: Symétrie parfaite Jambe 1 vs Jambe 2
courant: Symétrie Bi-Jambe
chapeau: La Plateforme Forecast d’Exploitation (Jambe 2) n’est pas un outil externe greffé à côté de Forecast : elle est le miroir architectural exact de la Jambe 1, enrichi de trois actifs propres — la Suite d’Outils d’Exploitation, Forge Forecast et la Technologie 2IAM.
image: deux jambes symétriques sur le même socle technique M_ et m_shell, adossées aux deux Pivots Autonomes hors-jambe 2IAM (:3430) et Financement (:3440, rattaché Jambe 1)
pieces: `M_store`, `m_shell`, `F_`, `CHUB #2`, `EP_*`, `2M_*`, `PRG_*`
---
## Le principe fondateur de l’architecture Bi-Jambe

La conception de RJS Forecast repose sur un invariant simple et puissant : **tout ce qui fait la robustesse de la Jambe 1 (Plateforme Forecast métier) est reproduit à l’identique sur la Jambe 2 (Plateforme Forecast d’Exploitation)**. Les outils d’exploitation mangent la propre cuisine industrielle de la plateforme : mêmes moteurs, même enveloppe, mêmes règles `P1..P6`, mêmes triggers d’états et même exigence `0` calcul métier en JavaScript.

{{figure: symetrieBiJambe | Symétrie du socle entre Jambe 1 et Jambe 2 au sein de la topologie Bi-CHUB 4/4 :: Même Moteur M_ et même enveloppe m_shell ; Financement (:3440, Option 3A) est détaché de la Jambe 2 (MODULES_EXCLUS_JAMBE2_FINANCEMENT) tandis que le Pivot Autonome 2IAM (:3430, schéma "2IAM") sert les deux jambes hors-jambe.}}

## Tableau de symétrie stricte Jambe 1 ↔ Jambe 2

| Couche | Jambe 1 (Plateforme Forecast) | Jambe 2 (Forecast d’Exploitation) | Symétrie vérifiée |
| :--- | :--- | :--- | :--- |
| **Habitacle UI** | Cadre 0 + Cadre 1 MPV (`suite-cadre`) + `RJSF TM` | Exactement les mêmes Cadre 0 / Cadre 1 + `RJSF TM` | **100 % identique** |
| **Goulet CHUB** | Instance `CHUB #1` (`serveur-jambe1.mjs`, port `3410`) | Instance dédiée **`CHUB #2`** (`serveur-jambe2.mjs`, port `3420`, SSO zéro-secret) | **Même moteur CHUB**, isolation totale de panne (`topologie-bi-chub.test.mjs`) |
| **Enveloppe JS** | `m_shell` (OM, validation, idempotence, SSE, lectures) | Même `m_shell` + point d’extension isolé `api/src/modules/exploitation/index.mjs` | **100 % identique**, zéro fork noyau |
| **Socle N0–N2** | `11` modules (`users`, `administration`, `object-management`, `core`, `cycle`, `calendar`, `navigation`, `financement`, `budget`, `patrimoine`, `applications`) | **Socle N0–N2 filtré (`8` modules)** via `filtrerModulesJambe2()` (exclut `MODULES_EXCLUS_JAMBE2_FINANCEMENT` : `financement`, `budget`, `patrimoine`) dans `"Program"` | **Même socle N0–N2** hors domaine financier détaché |
| **Moteur du site** | Moteur `M_` `#1` sur schéma `"public"` (`128` tables) | Moteur `M_` `#2` sur schémas **`"Program"` (`98` tables) + `"Operations"` (`37` tables)** | **Même code SQL `m_noyau` & `M6→M9`** |
| **Moteurs Autonomes hors-jambe** | Accès au **Pivot Autonome Financement `:3440`** (Option 3A, schéma `"Financement"`, `31` tables `F_*`) + **Pivot Autonome `2IAM` `:3430`** (`forecast-bpm`, `115` séq.) | **Détachée de Financement** (`jambe2Detachee: true`, `prefixeJambe2: null`, `0` dépendance externe) · Reliée au **Pivot Autonome `2IAM` `:3430`** (`forecast-forge`, `94` séq.) | **Topologie Bi-CHUB 4/4** (`5` schémas PG 17 hermétiques) |

## La seule différence : les trois richesses propres à la Jambe 2

Une fois la symétrie du socle posée, la **seule différence architecturale** entre la Jambe 1 et la Jambe 2 tient à ce que la Jambe 2 embarque **au-dessus du socle identique** trois briques industrielles dédiées au cycle de vie de toute la plateforme :

1. **La Suite d’Outils d’Exploitation** :
   - l’Outil Maître **Programme & Ticketing** (`RJSF-J2-EP-00`, préfixe `PRG_*` dans `"Program"` + `EP_TCK_*` dans `"Operations"`) ;
   - les **9 fiches individuelles spécialisées** (`RJSF-J2-EP-02` `EP_EXP`, `EP-03` `EP_INS`, `EP-04` `EP_DST`, `EP-05` `EP_MCO`, `EP-06` `EP_INC`, `EP-07` `EP_SUP`, `EP-08` `EP_PRF`, `EP-09` `EP_OUT`/`EP_NTF` et `EP-10` `EP_FRG` Forge), toutes normalisées en **`EP_<TRIGRAMME>_*`**, appuyées par le **Pool N2 #1** (`85` demandes `CHUB.OPS.*`).
2. **Forge Forecast (`N3FRG` + bassin `dev-fab-*`, `RJSF-J2-EP-10`)** : l’atelier industriel qui introspecte, génère, normalise et valide la conformité de 100 % des applications N3, lignes N2, contrats CHUB et registres d’identifiants (`24` demandes `CHUB.DEV.*`).
3. **L’intégration avec le Pivot Autonome `2IAM` (`2M_` v2.0.0, port `:3430`, `RJSF-J2-2M-01` à `2M-04`)** : moteur autonome hors-jambe disposant de son propre schéma PostgreSQL 17 **`"2IAM"`** (`31` tables `2M_*`, `14` vues, `27` fonctions, `12` procédures, `0` anomalie `2M_VIEW_integrite`), relié à la Jambe 2 par `ops-2iam` (`13` demandes `CHUB.2IAM.*` dont `8` routées directement vers `:3430` via `pont-moteur-2iam.mjs`).

:::retenir
**Conséquence opérationnelle majeure** : en mode nominal `bi-jambe` actif (`4/4` upstreams `:3410/:3420/:3430/:3440`), la Jambe 2 peut fonctionner **100 % en autonomie** même lorsque `CHUB #1` est arrêté pour maintenance ou incident (prouvé en test sur PG 17 : `CHUB #2` répond `200 OK`), tandis que le garde-fou optionnel SHA-256 `controle:gel-jambe1` vérifie l’intégrité des **`1 381` fichiers** scellés de la Jambe 1 (`0` anomalie).
:::
