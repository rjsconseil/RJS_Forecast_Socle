# Point de reprise du corpus officiel

Mis à jour le 26 décembre 2026 (Phase 2 — Corpus **v1.1 officielle**, synchronisé en CI par `manifeste-corpus.json`).

## Documents officiels livrés et suivis sur `main` (v1.1)
- **RJSF-MR-01 — Moteur du site, Manuel de référence** : version **1.1 officielle** (115 pages, 50 figures, 134 pièces, 0 défaut).
- **RJSF-MR-02 — Moteur de Financement, Manuel de référence** : version **1.1 officielle** (118 pages, 47 figures, 121 pièces, 0 défaut).
- **RJSF-DA-01 — Plateforme Forecast, Dossier d'architecture** : version **1.1 officielle** (38 pages, 7 figures, 21 pièces, 0 défaut).
- **RJSF-MD-01 — Développement et paramétrage, Guide pratique** : version **1.1 officielle** (36 pages, 5 figures, 17 pièces, 0 défaut).

## Suite optionnelle du corpus (selon les besoins)
- RJSF-MC-01 (Manuel dédié du contrat CHUB), RJSF-ME-01 (Manuel d'exploitation complet), RJSF-RA-01 (Rapport d'audit formel), RJSF-RE-01 (Registre des écarts), classeurs RJSF-RP-01/02.

## Pour reconstruire et vérifier les quatre manuels
Depuis la racine du dépôt :
- `npm run docs:officielle:construire` (reconstruit les 4 PDF avec `0 défaut(s)` exigé et met à jour `manifeste-corpus.json`)
- `npm run docs:officielle:verifier` (porte CI rapide `< 100 ms` : vérifie les empreintes SHA-256 `sources/` ↔ `plan.json` ↔ PDF)
