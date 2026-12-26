# Point de reprise du corpus officiel

Mis à jour le 26 décembre 2026 (Phase 2 — Corpus v1.0 officielle).

## Documents officiels livrés et suivis sur `main` (v1.0)
- **RJSF-MR-01 — Moteur du site, Manuel de référence** : version **1.0 officielle** (114 pages, 50 figures, 134 pièces, 0 défaut).
- **RJSF-MR-02 — Moteur de Financement, Manuel de référence** : version **1.0 officielle** (118 pages, 47 figures, 121 pièces, 0 défaut).
- **RJSF-DA-01 — Plateforme Forecast, Dossier d'architecture** : version **1.0 officielle** (37 pages, 7 figures, 20 pièces, 0 défaut).
- **RJSF-MD-01 — Développement et paramétrage, Guide pratique** : version **1.0 officielle** (36 pages, 5 figures, 17 pièces, 0 défaut).

## Suite optionnelle du corpus (selon les besoins)
- RJSF-MC-01 (Manuel dédié du contrat CHUB), RJSF-ME-01 (Manuel d'exploitation complet), RJSF-RA-01 (Rapport d'audit formel), RJSF-RE-01 (Registre des écarts), classeurs RJSF-RP-01/02.

## Pour reconstruire les quatre manuels
Depuis ce dossier :
- `node outils/construire.mjs 1-moteur-du-site`
- `node outils/construire.mjs 2-moteur-de-financement`
- `node outils/construire.mjs 3-architecture-plateforme`
- `node outils/construire.mjs 4-guide-developpeur-parametreur`

La construction vérifie automatiquement la géométrie des schémas, les renvois croisés entre documents (`{{MR-01 § ...}}`, `{{DA-01 § ...}}`) et les débordements de tableaux (`0 défaut(s)` exigé).
