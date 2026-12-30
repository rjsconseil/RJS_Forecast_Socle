---
titre: Sondes synthétiques, calcul SQL SLO et Vue Parc
chapeau: Comment les 5 sondes contractuelles alimentent FUNC_EP_SUP_slo sur 4 fenêtres glissantes, pilotent le budget d’erreur mensuel et construisent la Vue SLO Parc.
pieces: EP_SUP_probes, EP_SUP_slo_targets, FUNC_EP_SUP_slo
---

## Les 5 sondes synthétiques contractuelles

Le moteur de sondes `executerSondesSynthetiques` (`scripts/exploitation/rjs-probe-uptime.mjs`, réutilisable en CLI via `npm run probe:uptime` et en API via `CHUB.EXP.SUPERVISION.SONDES.EXECUTER`) valide cinq invariants critiques de toute instance Forecast :

| Sonde (`probeType`) | Requête exécutée | Critère de succès strict |
| --- | --- | --- |
| **`healthz`** | `GET /healthz` | HTTP `200` JSON avec `status === 'ok'` ou `healthy >= 1` |
| **`api_health`** | `GET /api/health` | HTTP `200` JSON avec `status === 'ok'` (PostgreSQL joignable) |
| **`chub_session_etat`** | `POST /api/chub/demande` (`CHUB.SESSION.ETAT.LIRE`) | HTTP `200` JSON avec `protocole === '1.0.0'` |
| **`etancheite_hors_chub_404`** | `GET /api/mon-projet-de-vie/summary` | HTTP `404` strict prouvant l’étanchéité du goulet CHUB |
| **`csp_nonce_headers`** | `2 × GET /` consécutifs | 2× HTTP `200`, 2 nonces CSP strictement distincts, sans `unsafe-inline`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` |

Deux modes d’exécution coexistent : le **mode réel** (appels HTTP avec timeout `4 000 ms`, `redirect: 'manual'`) et le **mode contrôlé/simulé** (`mode: 'simule'` ou tableau `resultats` injecté), pratique pour les tests automatisés et la validation hors boucle réseau. Chaque passage crée cinq lignes horodatées dans `EP_SUP_probes` (`esp`).

{{figure: boucleSloAlertesEscalade | Chaîne 5 sondes synthétiques, moteur SQL SLO et Vue Parc :: Des 5 sondes contractuelles au calcul SQL 1j/7j/30j/90j, au budget d’erreur mensuel et à la frise multi-instances.}}

## Objectifs SLO et calculs SQL multi-fenêtres (`FUNC_EP_SUP_slo`)

Chaque instance dispose d’une cible unique dans `EP_SUP_slo_targets` (`est`), initialisée par défaut à **`availabilityPctX100 = 9990`** (soit **99,90 %**), **`readP95Ms = 100 ms`**, **`writeP95Ms = 250 ms`** et **`maxNightAgeH = 26 h`** (modifiable via `CHUB.EXP.SUPERVISION.SLO.MODIFIER`, bornes `9000..10000` et `1..60000 ms`).

La procédure SQL **`FUNC_EP_SUP_slo(profil, jour)`** (lecture nommée **`epSupSlo`** / `EP_res_SUP_slo`, fichier `exp-p2-moteur2.sql`) calcule sans aucune logique JS :

1. **Disponibilité sur 4 fenêtres glissantes** : `1 j`, `7 j`, `30 j` et `90 j` (`sondes*Total`, `sondes*Ok`, `disponibilite*Pct` arrondie au centième ; `100,00 %` par défaut en absence de sonde).
2. **Budget d’erreur mensuel (30 jours = 43 200 minutes)** :
   - `budgetTotalMin = round(43200.0 * ((10000 - avail_x100) / 10000.0), 2)` → **`43,20 min`** à `99,90 %`.
   - `budgetConsommeMin = round(43200.0 * ((s30_tot - s30_ok) / s30_tot), 2)`.
   - `budgetRestantMin = round(GREATEST(0.0, budgetTotalMin - budgetConsommeMin), 2)`.
   - `budgetConsommePct = LEAST(100, round((budgetConsommeMin / budgetTotalMin) * 100.0))`.
3. **Conformité latence p95 (30 jours)** : part des snapshots `EP_SUP_snapshots` respectant `p95Ms <= writeP95Ms` (`tauxConformiteLatencePct`) et `derniereLatenceP95Ms`.
4. **Verdict `etatSlo`** :
   - `critical` si `disponibilite30jPct < objectifDispoPct`, ou `budgetConsommeMin >= budgetTotalMin`, ou `tauxConformiteLatencePct < 80 %` ;
   - `warning` si plus de `50 %` du budget est consommé, ou `disponibilite1jPct < objectifDispoPct`, ou `tauxConformiteLatencePct < 95 %` ;
   - `ok` dans tous les autres cas.

## Vue SLO Parc et frise 30 jours civils (V2)

La demande V2 **`CHUB.EXP.SUPERVISION.SLO.PARC`** (`GET /api/exp/supervision/slo/parc`) consolide deux informations immédiatement exploitables en comité d’exploitation :

- **Tableau multi-instances (`items`)** : lit directement la map SQL `epSupSlo` pour chaque instance du parc et applique la politique de budget d’erreur dérivée de `budgetConsommePct` :
  - `< 75 %` → **`normal`** (mises en production libres) ;
  - `75 % à 99 %` → **`vigilance`** (revue renforcée des déploiements) ;
  - `>= 100 %` → **`gel_recommande`** (gel des évolutions non correctives jusqu’à reconstitution du budget).
- **Frise 30 jours civils (`jours30`)** : classe chaque journée civile de l’instance sélectionnée sans calcul numérique JS via `.every()` / `.some()` en quatre statuts visuels : `ok` (100 % nominal), `degraded` (échec partiel), `down` (100 % en échec) ou `empty` (aucune sonde exécutée ce jour-là).
