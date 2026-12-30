---
titre: Chaîne d'intégration continue et niveau de maturité
chapeau: Les 12 jobs bloquants sur PostgreSQL 17 qui protègent main, la certification boîte noire clean-room, la chaîne release.yml et le bilan de maturité de la plateforme (9,9 / 10).
pieces: `M_`, `F_`
---
## Protection de `main` et 12 jobs CI sur PostgreSQL 17

La branche `main` est protégée (`enforce_admins: true`, aucun *force-push*) et impose la réussite complète du workflow `.github/workflows/ci.yml` sur **PostgreSQL 17** (avec voie rapide sécurisée + synchronisation PDF pour les PR purement documentaires) :

| Famille CI | Jobs exécutés | Ce qui est prouvé |
|---|---|---|
| **Gouvernance PR** | `mode` | Séparation stricte PR *socle* vs PR *application* (`scripts/mode-pr.mjs`) et détection `docs_only`. |
| **Contrôles API & base** | `api-controls` | Sécurité (`livrer:certifier --securite`), base vierge PG 17, `api:check`, `contrat`, `bible:chiffres`, `chub:schemas`, `chub:sdk`, `moteurs:empaqueter`, `sbom:generer`, `docs:officielle:verifier`, `16` scripts `controle-*` (`0` exception), `styles:audit`, `chub:bench`, `charge`, `seeds:check`. |
| **Tests API (3 lots)** | `api-tests` (1/3 à 3/3) + `api` | `180` suites PostgreSQL 17 (incluant `f-moteur-autonome-ci`, `f-equivalence-croisee`, `release-et-docs`) avec fusion LCOV et seuil de couverture. |
| **Site Angular** | `web` | `lint`, `954` tests unitaires (planchers `85 / 81 / 75,5 / 73 %`), `build` production, `socle:manifest` et `build:budgets` (`0` fuite lazy, 178 chunks). |
| **E2E Chromium (2 lots)** | `e2e-tests` (1/2 et 2/2) + `e2e` | `e2e:auth`, `navigation`, `ecrans` (**24 écrans × 2 formats + 2 thèmes**), `a11y` (13×2 + contraste AA + PWA), `textes`, `gestes`, `mpv`, `chub`, `famille`, `projets`. |
| **Certification boîte noire** | `clean-room` | Export archive Git vierge, base neuve, migration témoin, build, boot `required` et attestation SHA-256. |

:::detail Clés Pivots `PF-*` (section)
`scripts/mode-pr.mjs` (`PF-GOU-0307`) ; `navigation` (`PF-J1N-0292`) ; `textes` (`PF-J1N-0135`) ; `famille` (`PF-J1A-1462`) ; `projets` (`PF-J1A-0298`) — Onglet(s) : `05_Gouvernance_CI_Liv`, `03c_J1_Socle_N0_N2`, `03b_J1_Apps_N3_Demo`.
:::

## Synthèse de maturité de la plateforme (`9,9 / 10`)

À la livraison de la v1.1 officielle (26 décembre 2026), l'ensemble des dimensions atteint un standard industriel vérifié automatiquement en continu :

| Strate / Dimension | Note | Synthèse factuelle |
|---|---:|---|
| Cœur SQL `M_` & Enveloppe `m_shell` (`S1`–`S2`) | **10 / 10** | PG 17, 16 triggers actifs, `lotsApres` (`9,03 ms` @ 10,8k / `17,94 ms` @ 50,4k ops), `@rjs/moteur-site`. |
| Moteur de Financement `F_` (`"Financement"`) | **10 / 10** | Bascule réelle Forecast, 14/14 équivalence CI, cockpit `/financement` 12 demandes, `@rjs/moteur-financement`. |
| Goulet `CHUB` (`S4`) & Contrats | **10 / 10** | 320 demandes bijection 100 %, JSON Schema runtime actif, `429`, `/admin/chub-api`, `@rjs/forecast-chub-sdk`. |
| Hygiène, Tests & CI | **10 / 10** | `0` exception (`514/514` calculs, `0/0` vocabulaire, `0` orphelin), couverture web `>= 85 %`, 12/12 CI + clean-room. |
| Habitacle (`S5`–`S6`), Release & Documentation | **9,9 / 10** | i18n EN paresseux, file hors-ligne IDB, `e2e:visuel` 24×2 + thèmes, `release.yml`, SBOM 1.5, 4 PDF v1.1 verrouillés en CI. |

:::retenir
Une amélioration de plateforme ne se considère livrée que lorsqu'elle passe localement et en CI sur PostgreSQL 17, maintient 0 exception sur ses garde-fous, synchronise ses contrats, son SBOM et ses 4 PDF officiels, puis passe les sondes de production après déploiement.
:::

:::detail
Workflows et certification : `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `scripts/generer-sbom.mjs`, `scripts/verifier-docs-officielles.mjs`, `scripts/livraison/certifier-installation.mjs`.
:::

:::detail Clés Pivots `PF-*` (section)
`scripts/generer-sbom.mjs` (`PF-GOU-0247`) ; `scripts/verifier-docs-officielles.mjs` (`PF-GOU-0226`) ; `certifier-installation.mjs` (`PF-GOU-0099`) — Onglet(s) : `05_Gouvernance_CI_Liv`.
:::
