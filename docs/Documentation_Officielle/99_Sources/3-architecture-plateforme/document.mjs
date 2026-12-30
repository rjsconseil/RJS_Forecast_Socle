// RJSF-DA-01 · Plateforme Forecast, Dossier d'architecture (v1.1 officielle).
import { plateformeEclatee } from '../schemas/plateforme.mjs';

const repere = (...avant) => () => plateformeEclatee({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: '3-architecture-plateforme',
  dossier: '02_Architecture/2_Plateforme_Forecast',
  fichier: 'RJSF-DA-01_Plateforme-Forecast_Dossier-architecture',
  serie: 'RJS Forecast · Documentation officielle',
  reference: 'RJSF-DA-01',
  genre: 'Dossier d’architecture',
  titre: 'Plateforme Forecast',
  tailleTitre: 46,
  sousTitre: 'Architecture bi-moteur en six strates, stratification N0 à N3, modularité par signatures et goulet unique CHUB.',
  courant: 'Plateforme Forecast · Dossier d’architecture',
  version: '1.1',
  etat: 'version officielle',
  date: '26 décembre 2026',
  couleurs: { a: '#4338ca', fonce: '#1e1b4b', fond: '#eef2ff', trait: '#c7d2fe' },
  schemas: ['plateforme.mjs'],
  identite: [
    ['Référence', 'RJSF-DA-01'],
    ['Titre', 'Plateforme Forecast, Dossier d’architecture'],
    ['Version', '1.1, version officielle'],
    ['Date', '26 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code, de la base et des 12 tomes de la Bible'],
    ['Validation', 'Validé par Roosevelt JEAN-SIMON — version 1.1 officielle'],
  ],
  objet: 'Ce dossier décrit l’architecture d’ensemble de la plateforme RJS Forecast au-dessus des deux moteurs (`RJSF-MR-01` et `RJSF-MR-02`) : l’assemblage des six strates, les règles de dépendances N0 à N3, la modularité par signatures et groupes, le goulet unique CHUB (320 demandes validées), l’habitacle Angular/PWA/hors-ligne et la chaîne de sécurité, d’exploitation, de release et de CI.',
  public: 'Aux architectes, développeurs, paramétreurs et assistants IA qui conçoivent de nouvelles applications N3, auditent la plateforme ou font évoluer ses contrats.',
  perimetre: [
    ['Site', 'RJS Forecast 1.3.0 (`main`, 26 décembre 2026 — maturité industrielle 9,9 / 10)'],
    ['Moteurs', 'Moteur du site `M_` 3.0.0 (`@rjs/moteur-site`, `RJSF-MR-01` v1.1) et Moteur de Financement `F_` 1.0.0 (`@rjs/moteur-financement`, `RJSF-MR-02` v1.1)'],
    ['Protocole', 'CHUB 1.0.0 : 320 demandes, 3 transports, validation JSON Schema 100 % active, rate-limit `429`, OpenAPI 3.1.0 & `@rjs/forecast-chub-sdk`'],
    ['Applications N3', 'Mon projet de vie (91 routes), Budget Famille (72 routes), Financement (12 routes) + 5 espaces autonomes `AA_*`'],
  ],
  historique: [
    ['1.1', '26 décembre 2026', 'Mise à jour complète v1.1 : 320 demandes CHUB (validation JSON Schema 100 % active, rate-limit `429`, `/admin/chub-api`, SDK `@rjs/forecast-chub-sdk`), écriture haute volumétrie `< 18 ms` jusqu’à `50 400` opérations, cockpit `/financement` complet (12 demandes), packs EN paresseux, file hors-ligne IndexedDB CHUB, `e2e:visuel` 24 écrans + multi-thèmes, 0 exception (`514/514` calculs, `0/0` vocabulaire, couverture `>= 85 %`), chaîne `release.yml` + SBOM CycloneDX 1.5 + `docs:officielle:verifier`'],
    ['1.0', '26 décembre 2026', 'Première version officielle complète couvrant les 6 strates S1–S6, les deux moteurs hermétiques M_ et F_, la modularité N3↔N2 et N3↔N3, CHUB 310 demandes, l’habitacle Angular 22 / PWA / a11y et la CI PostgreSQL 17'],
  ],
  lies: [
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence (v1.1)'],
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence (v1.1)'],
    ['RJSF-MD-01', 'Développement et paramétrage, Guide pratique (v1.1)'],
    ['docs/socle/Tome10', 'Synthèse exhaustive de la Bible (Tomes 0 à 11)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF0-0001..PF-IF0-0135, PF-IFS-0001..PF-IFS-1410, PF-CHS-0001..PF-CHS-0070, PF-CHC-0001..PF-CHC-0099, …)'],
  ],
  couverture: () => plateformeEclatee(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Vision et fondations bi-moteur', texte: `Avant d'entrer dans chaque couche, cette partie pose les invariants absolus de RJS Forecast, la séparation hermétique des deux moteurs et la hiérarchie stricte des niveaux N0 à N3.`, dessin: repere('s1', 's3'), chapitres: ['01-philosophie-et-invariants', '02-architecture-bi-moteur', '03-stratification-n0-n3'] },
    { rang: 'II', titre: 'Modularité et goulet CHUB', texte: `Comment plusieurs applications souveraines partagent les mêmes services N2 sans fuite de nom, comment elles coopèrent par groupes N3, et comment 100 % des échanges franchissent le goulet CHUB.`, dessin: repere('s3', 's4'), chapitres: ['04-modularite-signatures-et-groupes', '05-goulet-chub-et-transports', '06-contrats-et-schemas-openapi'] },
    { rang: 'III', titre: 'Habitacle Angular, PWA et applications', texte: `La coquille neutre /forecast, la Frontière #1, les trois applications N3, les cinq espaces autonomes, l'expérience mobile/PWA et les garanties automatisées d'accessibilité.`, dessin: repere('s5', 's6'), chapitres: ['07-coquille-neutre-et-frontiere-1', '08-applications-n3-et-espaces-autonomes', '09-ux-mobile-pwa-et-accessibilite'] },
    { rang: 'IV', titre: 'Sécurité, exploitation et maturité', texte: `Comment la plateforme protège ses données, certifie ses livraisons en boîte noire, tourne sur PostgreSQL 17 et maintient ses garde-fous en intégration continue.`, dessin: repere(), chapitres: ['10-securite-integrite-et-exploitation', '11-chaine-ci-et-maturite'] },
    { titre: 'Annexes', annexes: true, texte: `Le lexique d'architecture, la cartographie des 14 modules serveur, la table des figures et l'index des pièces.`, chapitres: ['A-lexique', 'B-cartographie-modules', 'C-figures', 'D-index'] },
  ],
};
