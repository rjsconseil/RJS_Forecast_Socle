# Relevés — relais Financement `N2`, prise hôte et application Financement `N3` (25 décembre 2026)

Mode socle. Comparaison avec `0e0b0b3d` (moteur de Financement `F_` seul, PR #314), sur des bases d'essai jetables et sur une copie rechargée de la base live du Mac (`rjs_forecast`).

## 1. Remplacement du module `N2` Financement par le relais

| Indicateur | Avant (`0e0b0b3d`) | Après (relais `N2`) |
| --- | ---: | ---: |
| Code dans `api/src/modules/financement/` | `1 691` lignes (12 fichiers) | **`438` lignes** (7 fichiers, `−74 %`) |
| Fichiers retirés (portés par `f_moteur/`) | `builders.mjs`, `commands.mjs`, `decisions.mjs`, `returns.mjs`, `views.mjs` | **0 règle métier ni contrôle `FN-01` dupliqué** |
| Prise générique hôte (`api/src/moteur/m_objets/m_hote.mjs`) | absente | **`64` lignes** (neutre, réutilisable pour tout futur moteur externe) |

## 2. Reprise de la base live du Mac (`rjs_forecast` rechargée sur base d'essai jetable)

Les objets d'enveloppes restent dans les tables de Forecast (`M_envelopes*`, `FN_envelope_rules`) et sont lus/écrits par le moteur `F_` à travers `m_hoteDuSocle` (`F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings`, `F_EXT_C_schema`) : **aucune migration destructrice ni perte de donnée**.

| Table | Base live (`0e0b0b3d`) | Copie rechargée | Écart |
| --- | ---: | ---: | :-: |
| `M_envelopes` | 17 | 17 | 0 |
| `M_envelope_sources` | 3 | 3 | 0 |
| `M_envelope_overruns` | 1 | 1 | 0 |
| `M_envelope_requests` | 4 | 4 | 0 |
| `M_envelope_returns` | 0 | 0 | 0 |
| `FN_envelope_rules` | 17 | 17 | 0 |
| `FB_projets` | 1 | 1 | 0 |
| `MB_budgets` | 24 | 24 | 0 |
| `MQ_operations` | 99 | 99 | 0 |

- Garanties et intégrité après rechargement : `M_VIEW_garanties` KO = **`0`**, `M_VIEW_orphelins` = **`0`**, contrôle `FN-01` (désormais exécuté par `f_moteur` via `envelopes.probe`) = **`passed` (`0 anomalie`)**.
- Nouvelles inscriptions au rechargement : `M_app_signatures` passe de 2 à **3** (`bpm`, `famille`, `financer`), `M_app_module_params` de 14 à **20** (+6 leviers `financement.*` pour `financer`), `M_interfaces` de 3 à **4** (`4 = financement`, sans toucher à l'interface active `3 = famille`).

## 3. Comparaison SQL et `EXPLAIN ANALYZE` (live vs copie rechargée, tous les profils)

| Fonction SQL | Lignes comparées | Écarts | Échantillon `EXPLAIN (ANALYZE, BUFFERS)` |
| --- | ---: | :-: | --- |
| `FUNC_FN_enveloppes` | 17 | **0** | `7cc607bd` · `0,58 ms` · `29` blocs partagés |
| `FUNC_FN_ventilations` | 26 | **0** | `623aeb32` · `0,78 ms` · `50` blocs partagés |
| `FUNC_FN_sources` | 19 | **0** | `2e3d859f` · `0,12 ms` · `15` blocs partagés |
| `FUNC_FN_abandon` | 0 | **0** | — |
| `FUNC_FN_reglements` | 0 | **0** | — |

Pour la comparaison sur grands volumes (`20 000` mouvements, `42 043` lignes, `0` écart) entre le moteur `F_` autonome (`Financement."F_EXT_4_envelopes"` / `"F_EXT_5_*"`) et `FUNC_FN_*`, voir [`socle-moteur-financement-2026-12-25.md`](./socle-moteur-financement-2026-12-25.md).

## 4. Banc de mesure `npm run chub:bench -- --verifier` (4 interfaces)

| Intention CHUB | Interface | p50 (chaud) | p95 (chaud) | Brut | Compressé |
| --- | --- | ---: | ---: | ---: | ---: |
| `CHUB.REGLAGES.BOOTSTRAP.LIRE` | `bpm-astra` | 9,81 ms | 11,62 ms | 505 600 o | 131,5 Ko |
| `CHUB.REGLAGES.BOOTSTRAP.LIRE` | `mon-projet-de-vie` | 8,71 ms | 9,52 ms | 444 474 o | 116,2 Ko |
| `CHUB.REGLAGES.BOOTSTRAP.LIRE` | `famille` | 7,81 ms | 8,78 ms | 373 977 o | 97,1 Ko |
| `CHUB.REGLAGES.BOOTSTRAP.LIRE` | `financement` | **5,99 ms** | **7,06 ms** | **257 989 o** | **67,1 Ko** |

- Écritures : `23,18 ms` à 20 mouvements, `52,91 ms` à 300 mouvements, croissance **`2,28×`** (limite `2,5×`).
- `planRelecture` : **`326 / 328`** commits sélectifs, **`13 994` lots SQL épargnés**.

## 5. Suites de tests et contrôles exécutés

- API PostgreSQL : **155 suites** (`api/test/*.test.mjs`, incluant `financer-application.test.mjs`, `f-moteur-*.test.mjs`, `financement-*.test.mjs`, `famille-*.test.mjs`, `admin-modules-config.test.mjs`, `applications-inscription.test.mjs`, `textes-par-interface.test.mjs`, `anonymous-reads.test.mjs`, `application-isolation.test.mjs`, `contenus-des-interfaces.test.mjs`, `principles.test.mjs`).
- Site Angular : **160 fichiers / 941 tests passés**, couverture `lines 84,77 %` / `statements 80,87 %` / `functions 75,82 %` / `branches 73,25 %` (tous planchers franchis), `lint` 0 erreur, `build` + `socle:manifest` verts (`5` applications, `163` écrans).
- Contrôles statiques : `api:check` (`286` fichiers, `0/0`), `contrat`, `bible:chiffres -- --verifier`, `controle:moteur` (`M_` 0 anomalie + `F_` `1 710` fichiers 0 anomalie), `controle:chub` (`4` interfaces, `292` demandes, 0 anomalie), `controle:calculs` (`853` chiffres, `0` calculé à l'écran), `controle:textes`, `controle:noms`, `controle:pilotage` (`951/951`), `styles:audit` (`0` classe morte).

## 6. Écarts avec le prompt, signalés et justifiés

1. **Nom de la fiche d'application (`shared/applications/financer.json` au lieu de `financement.json`)** : dans le registre unique des modules (`SOCLE_MODULES`), l'identifiant `financement` appartient déjà au module relais `N2` (`api/src/modules/financement/index.mjs`). L'application `N3` porte donc l'identifiant technique `financer` (fiche `shared/applications/financer.json`, signature `sig:app:financer`, routes `/api/financer/*`), tout en portant le **libellé « Financement »**, le **code d'interface `financement`**, le dossier front `web/src/app/financement/` et l'adresse publique **`/financement`**.
2. **Stockage SQL dans Forecast via la prise `m_hoteDuSocle` (sans renommage `M_envelopes*` → `F_envelopes*`)** : Forecast conserve ses tables `M_envelopes*` et ses procédures `PROC_FN_*` dans le schéma `public` (qui sont jointes par 10 scripts SQL de Budget, Bilans, Projet de vie et Budget Famille) et branche `f_moteur` via ses prises d'hôte officielles (`F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings`, `F_EXT_C_schema`). Les données existantes ne changent pas de table : aucune migration destructrice n'est nécessaire, tandis que le mode autonome (`Financement."F_*"`) reste installé et prouvé en boîte noire pour toute solution externe.
3. **Saisies `allocationDate`, `triggeredAt`, `sources` dans `M_reglages`** : le scanner `m_champs_saisis.mjs` parcourt `api/src/modules/`. Ces trois validations ayant migré de `api/src/modules/financement/` dans `f_moteur/`, leurs 6 entrées automatiques `saisie-label.*` / `saisie-description.*` quittent `M_reglages` (qui passe de `742` à `739`, avec `+3` entrées pour `financer.montrerPistons` et les textes/mots de l'interface `financement`). Elles restent décrites dans `api/src/produit/saisies.mjs`.
4. **Groupe `M_app_groups`** : conformément au prompt (§ 5.3), aucun groupe inter-`N3` n'est créé tant qu'aucune délégation `N3 ↔ N3` n'est requise.
