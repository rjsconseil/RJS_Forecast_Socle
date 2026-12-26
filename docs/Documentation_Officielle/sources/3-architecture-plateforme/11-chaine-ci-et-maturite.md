---
titre: Chaîne d'intégration continue et niveau de maturité
chapeau: Les 11 jobs bloquants sur PostgreSQL 17 qui protègent main, la certification boîte noire clean-room et le bilan de maturité de la plateforme (9,6 / 10).
pieces: `M_`, `F_`
---
## Protection de `main` et 11 jobs CI sur PostgreSQL 17

La branche `main` est protégée (`enforce_admins: true`, aucun *force-push*) et impose la réussite complète du workflow `.github/workflows/ci.yml` sur **PostgreSQL 17** :

| Famille CI | Jobs exécutés | Ce qui est prouvé |
|---|---|---|
| **Gouvernance PR** | `mode` | Séparation stricte PR *socle* vs PR *application* (`scripts/mode-pr.mjs`). |
| **Contrôles API & base** | `api-controls` | Sécurité (`livrer:certifier --securite`), installation base vierge PG 17, `api:check`, `contrat`, `bible:chiffres`, `16` scripts `controle-*`, `styles:audit`, `chub:bench`, `charge`, `seeds:check`. |
| **Tests API (3 lots)** | `api-tests` (1/3 à 3/3) + `api` | `187` fichiers (`835` tests PostgreSQL 17, incluant `f-moteur-autonome-ci` et `f-equivalence-croisee`) avec fusion LCOV et seuil de couverture. |
| **Site Angular** | `web` | `lint`, `947` tests unitaires (`84,74 %` lignes), `build` production, `socle:manifest` et `build:budgets` (`0` fuite lazy). |
| **E2E Chromium (2 lots)** | `e2e-tests` (1/2 et 2/2) + `e2e` | `e2e:auth` (`required`), `navigation`, `ecrans` (20 écrans × 2 formats), `a11y` (13 écrans × 2 formats + contraste AA + PWA), `textes`, `gestes`, `mpv`, `chub`, `famille`, `projets` (7 mois). |
| **Certification boîte noire** | `clean-room` | Export d'une archive Git vierge, installation base neuve, migration témoin, build, démarrage `SOCLE_AUTH=required` et attestation SHA-256. |

## Synthèse de maturité de la plateforme (`9,6 / 10`)

À la livraison des Lots 1 à 3 (26 décembre 2026), l'ensemble des strates atteint un niveau de production industrielle :

| Strate / Dimension | Note | Synthèse factuelle |
|---|---:|---|
| Cœur SQL `M_` & Enveloppe `m_shell` (`S1`–`S2`) | **9,8 / 10** | PG 17 unifié, 16 triggers actifs, purge `M_journal`, banc autonome prouvé. |
| Moteur de Financement `F_` (`"Financement"`) | **9,8 / 10** | Bascule réelle Forecast, 14/14 équivalence CI, `F_setting_history`, 0 mutualisation. |
| Goulet `CHUB` (`S4`) & Tests / CI | **9,8 / 10** | 310 demandes bijection 100 %, OpenAPI 3.1, 1 782 tests + E2E `a11y` + clean-room. |
| Architecture `N0`–`N3` (`S3`) & Documentation | **9,6 / 10** | 3 apps N3 + 5 AA, signatures/groupes, 12 tomes verrouillés + 4 PDF officiels v1.0. |
| Coquille (`S5`), Sécurité/Ops & UX (`S6`) | **9,4–9,5 / 10** | `0` orphelin carte, PWA sûre, mobile 2 gestes, WCAG AA, budgets stricts. |

:::retenir
Une amélioration de plateforme ne se considère livrée que lorsqu'elle passe localement et en CI sur PostgreSQL 17, qu'elle met à jour ses contrats et sa documentation officielle, puis qu'elle est vérifiée en production après déploiement.
:::

:::detail
Workflow et certification : `.github/workflows/ci.yml`, `scripts/livraison/certifier.mjs`, `scripts/livraison/certifier-installation.mjs`.
:::
