# `OUT-SUP-02` — Outil Disponibilité, 5 Sondes Synthétiques & Budget d'Erreur SLO (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `3_Supervision` — Supervision, Disponibilité & Performances |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #350`, `#351`, `#352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/disponibilite` (Phases MPV `01/02`, Barre 30 j `rjs-suite-uptime-bar`, SLO Parc multi-instances, Politique Error Budget) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `3_Supervision` `patrimoine`, `.astra-closing-banner` SLO/Sécurité, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Tables dans `"Operations"` |
| **Préfixes SQL / OM** | `EXP_S_probes` (`esp`), `EXP_S_slo_targets` (`est`) |
| **Procédure SQL** | `FUNC_EXP_S_slo` / `PROC_EXP_S_slo` (`expSlo`, `p_ordre = 4`) |
| **Domaine CHUB** | `CHUB.EXP.SUPERVISION.{SONDES.EXECUTER, SONDES.LISTER, SLO.LIRE, SLO.MODIFIER, SLO.PARC [V2]}` (**5 demandes**) |
| **Agent CLI (`OBS-04`)** | `scripts/exploitation/rjs-probe-uptime.mjs` (`npm run probe:uptime`) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2S-0001..PF-J2S-1087` · `PF-J2M-0001..PF-J2M-1977` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-SUP-02` mesure en continu la **disponibilité réelle vue d'un utilisateur**, contrôle les invariants de sécurité/étanchéité de la plateforme et calcule **en PostgreSQL** la consommation du **Budget d'Erreur (Error Budget)** sur quatre fenêtres glissantes :

1. **Les 5 sondes synthétiques bout-en-bout (`OBS-04` — `rjs-probe-uptime.mjs`)** :
   - **`healthz`** : vérification rapide de vivacité HTTP (`GET /healthz` → HTTP `200`, statut `ok`).
   - **`api_health`** : vérification de santé complète API + PostgreSQL (`GET /api/health` → HTTP `200`, latence SQL et état des deux moteurs).
   - **`chub_session_etat`** : validation du fonctionnement nominal du goulet unique (`POST /api/chub/demande` avec `CHUB.SESSION.ETAT` → HTTP `200`, réponse structurée).
   - **`etancheite_hors_chub_404`** : sonde de sécurité active confirmant qu'une route legacy hors CHUB renvoie bien **HTTP `404`** (aucune brèche d'accès direct).
   - **`csp_nonce_headers`** : vérification des en-têtes défensifs HTTP (`Content-Security-Policy` avec nonce, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).
   - Exécutable aussi bien en CLI (`npm run probe:uptime`, compatible cron / systemd timer / CI) qu'en **1 clic depuis l'interface Web** (`CHUB.EXP.SUPERVISION.SONDES.EXECUTER`).
2. **Calcul SQL multi-fenêtres des SLO et du Budget d'Erreur (`PROC_EXP_S_slo`)** :
   - Calcule la disponibilité réelle (%) et le nombre d'exécutions sur **24 h (`1j`)**, **7 jours (`7j`)**, **30 jours (`30j`)** et **90 jours (`90j`)**.
   - Calcule la conformité latence **p95 sur 30 jours** face aux cibles lecture (`100 ms`) et écriture (`250 ms`).
   - Calcule le **Budget d'Erreur mensuel** en minutes : pour la cible par défaut de **`99,90 %` (`9990` points de base)**, l'enveloppe mensuelle autorisée est de **`43,2 minutes`**, avec calcul exact des minutes consommées, minutes restantes et pourcentage d'enveloppe brûlé.
   - Délivre le verdict tricolore **`etatSlo`** (`ok`, `attention`, `depasse`) calculé 100 % côté SQL (zéro calcul JS/Angular).
3. **Cibles SLO paramétrables par instance** (`EXP_S_slo_targets`) :
   - Disponibilité cible en centièmes de pourcent (`targetAvailabilityBp`, défaut `9990` = `99,90 %`), seuils latence p95 lecture (`100 ms`) et écriture (`250 ms`), âge maximal autorisé de la dernière nuit vérifiée (`26 h`).
4. **Restitution graphique native SVG** :
   - **2 jauges vectorielles** (`rjs-suite-gauge`) affichant la disponibilité 30 jours et le budget d'erreur restant, accompagnées de la matrice des 4 fenêtres (`24h / 7j / 30j / 90j`) et du journal horodaté des sondes.

---

> **Clés Pivots `PF-*` (section)** : `rjs-probe-uptime.mjs` (`PF-J2S-1034`) ; `CHUB.EXP.SUPERVISION.SONDES.EXECUTER` (`PF-J2A-0622`) ; `PROC_EXP_S_slo` (`PF-J2A-0907`) ; `EXP_S_slo_targets` (`PF-J2M-0706`) — Onglet(s) : `04d_J2_m_shell`, `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 2. Modèle de données et procédure SQL (`exp-p2-supervision.sql`)

| Table SQL | Schéma | Préfixe OM | Rôle |
|---|---|---|---|
| `"Operations"."EXP_S_probes"` | `"Operations"` | `esp` | Exécutions horodatées des 5 sondes par instance (`probeName`, `ok`, `httpStatus`, `latencyMs`, `detail`, `checkedAt`) |
| `"Operations"."EXP_S_slo_targets"` | `"Operations"` | `est` | Objectifs SLO par instance (`targetAvailabilityBp`, `targetP95ReadMs`, `targetP95WriteMs`, `maxNightAgeHours`) |

**Procédure SQL** : `PROC_EXP_S_slo` (`p_ordre = 4`) agrège `EXP_S_probes` sur 4 fenêtres (`1 day`, `7 days`, `30 days`, `90 days`), croise avec `EXP_S_slo_targets` et `EXP_M_nights` (âge de la dernière nuit), et retourne `dispo1jPct`, `dispo7jPct`, `dispo30jPct`, `dispo90jPct`, `p95Ms30j`, `budgetTotalMin`, `budgetConsommeMin`, `budgetRestantMin`, `budgetConsommePct` et `etatSlo`.

---

> **Clés Pivots `PF-*` (section)** : `PROC_EXP_S_slo` (`PF-J2A-0907`) ; `EXP_S_probes` (`PF-J2M-0705`) ; `EXP_S_slo_targets` (`PF-J2M-0706`) ; `EXP_M_nights` (`PF-J2M-0693`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Contrat CHUB (`5` demandes)

| Demande CHUB | Nature | Effet |
|---|---|---|
| `CHUB.EXP.SUPERVISION.SONDES.EXECUTER` | Action | Lance les 5 sondes synthétiques sur l'instance ciblée et persiste les 5 lignes `EXP_S_probes` |
| `CHUB.EXP.SUPERVISION.SONDES.LISTER` | Lecture | Renvoie l'historique filtrable des sondes exécutées (par sonde, résultat, fenêtre) |
| `CHUB.EXP.SUPERVISION.SLO.LIRE` | Lecture | Exécute `PROC_EXP_S_slo` et renvoie les indicateurs 1j/7j/30j/90j + cibles actives |
| `CHUB.EXP.SUPERVISION.SLO.MODIFIER` | Écriture | Met à jour les cibles SLO de l'instance dans `EXP_S_slo_targets` |
| `CHUB.EXP.SUPERVISION.SLO.PARC` *(V2)* | Lecture | Agrège les SLO SQL multi-instances du parc + politique Error Budget + chronologie 30 jours civils (`jours30`) |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.SUPERVISION.SONDES.EXECUTER` (`PF-J2A-0622`) ; `EXP_S_probes` (`PF-J2M-0705`) ; `CHUB.EXP.SUPERVISION.SONDES.LISTER` (`PF-J2A-0623`) ; `CHUB.EXP.SUPERVISION.SLO.LIRE` (`PF-J2A-0618`) ; `PROC_EXP_S_slo` (`PF-J2A-0907`) ; `CHUB.EXP.SUPERVISION.SLO.MODIFIER` (`PF-J2A-0619`) ; `EXP_S_slo_targets` (`PF-J2M-0706`) ; `CHUB.EXP.SUPERVISION.SLO.PARC` (`PF-J2A-0620`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 4. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`PR #355` pour `rjs-suite-uptime-bar` + `socle/v2-outils-mpv`, Thread `T2C`, `api/src/modules/exp/demandes-supervision-v2.mjs`) élève `/exploitation/disponibilite` au niveau d'un véritable tableau de bord SRE multi-instances :

1. **Grammaire Cockpit MPV `01 / 02` & Bandeau `.astra-closing-banner`** :
   - Rubrique `3_Supervision` (`data-part="patrimoine"`), alerte `.astra-closing-banner` dès qu'une sonde de sécurité (`etancheite_hors_chub_404`, `csp_nonce_headers`) échoue ou que le budget d'erreur consommé dépasse `75 %`, filtres de sonde dans `.astra-rail` (`Affiner`).
2. **Barre de disponibilité 30 jours SVG `<rjs-suite-uptime-bar>`** :
   - Nouveau composant partagé de Cadre 1 (`web/src/app/suite-cadre/suite-uptime-bar.component.ts`) rendant les 30 segments journaliers (`ok`, `degraded`, `down`, `empty`) alimentés par `jours30` de `CHUB.EXP.SUPERVISION.SLO.PARC` sans calcul métier côté JS.
3. **Tableau comparatif multi-instances SLO (`CHUB.EXP.SUPERVISION.SLO.PARC`)** :
   - Affiche en Phase `01` l'ensemble des instances du parc (disponibilité 30 j SQL, objectif %, budget consommé %, budget restant en minutes, feu tricolore `etatSlo` issu de `PROC_EXP_S_slo`).
4. **Pastille « Politique Error Budget » & Pont vers `/programme/projets`** :
   - Traduit automatiquement le budget restant en règle de gouvernance livraison : **`Normal` (`> 25 %` restant)**, **`Vigilance` (`0–25 %`)** ou **`Gel livraisons recommandé` (`< 0 %`, `budgetConsommePct >= 100`)**, avec lien direct vers `/programme/projets` dans la carte et dans le module `Aller vers` du rail droit.

---

> **Clés Pivots `PF-*` (section)** : `demandes-supervision-v2.mjs` (`PF-J2A-0549`) ; `suite-uptime-bar.component.ts` (`PF-IF1-0017`) ; `CHUB.EXP.SUPERVISION.SLO.PARC` (`PF-J2A-0620`) ; `PROC_EXP_S_slo` (`PF-J2A-0907`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `01b_IFACE_Cadre1_MPV_2IAM`.

## 5. Preuves vérifiées en v2.0

- **Composants & scripts** : `web/src/app/exp/vues/exp-disponibilite.page.ts`, `web/src/app/suite-cadre/suite-gauge.component.ts`, `web/src/app/suite-cadre/suite-uptime-bar.component.ts`, `scripts/exploitation/rjs-probe-uptime.mjs`.
- **Tests** : `api/test/exp-p2-supervision.test.mjs`, `api/test/obs-observabilite.test.mjs`, tests V2 Supervision (`SLO.PARC` + `jours30` + politique Error Budget), Vitest `exp.spec.ts` + `suite-cadre.spec.ts`, E2E Chromium `--exp`.

> **Clés Pivots `PF-*` (section)** : `exp-disponibilite.page.ts` (`PF-J2A-0729`) ; `suite-gauge.component.ts` (`PF-IF1-0010`) ; `suite-uptime-bar.component.ts` (`PF-IF1-0017`) ; `scripts/exploitation/rjs-probe-uptime.mjs` (`PF-J2S-1034`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `01b_IFACE_Cadre1_MPV_2IAM`, `04d_J2_m_shell`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J2S-1034` | `rjs-probe-uptime.mjs` | `04d_J2_m_shell` |
| `PF-J2A-0622` | `CHUB.EXP.SUPERVISION.SONDES.EXECUTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0907` | `PROC_EXP_S_slo` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0706` | `EXP_S_slo_targets` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0705` | `EXP_S_probes` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0693` | `EXP_M_nights` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0623` | `CHUB.EXP.SUPERVISION.SONDES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0618` | `CHUB.EXP.SUPERVISION.SLO.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0619` | `CHUB.EXP.SUPERVISION.SLO.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0620` | `CHUB.EXP.SUPERVISION.SLO.PARC` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0549` | `demandes-supervision-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-IF1-0017` | `suite-uptime-bar.component.ts` | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0729` | `exp-disponibilite.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-IF1-0010` | `suite-gauge.component.ts` | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2S-1034` | `scripts/exploitation/rjs-probe-upti…` | `04d_J2_m_shell` |
