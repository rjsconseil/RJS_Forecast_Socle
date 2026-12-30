// RJSF-MD-01 · Développement et paramétrage, Guide pratique (v1.1 officielle).
import { atelierEclate } from '../schemas/guide.mjs';

const repere = (...avant) => () => atelierEclate({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: '4-guide-developpeur-parametreur',
  dossier: '02_Architecture/1_Socle_et_Moteurs',
  fichier: 'RJSF-MD-01_Developpement-et-parametrage_Guide-pratique',
  serie: 'RJS Forecast · Documentation officielle',
  reference: 'RJSF-MD-01',
  genre: 'Guide pratique',
  titre: 'Développement et paramétrage',
  tailleTitre: 41,
  sousTitre: 'Mode d’emploi opérationnel pour développer sur RJS Forecast (applications N3, CHUB, SQL, Angular) et paramétrer la plateforme sans toucher au code.',
  courant: 'Développement et paramétrage · Guide pratique',
  version: '1.1',
  etat: 'version officielle',
  date: '26 décembre 2026',
  couleurs: { a: '#b45309', fonce: '#451a03', fond: '#fef6e7', trait: '#f3cfa0' },
  schemas: ['guide.mjs'],
  identite: [
    ['Référence', 'RJSF-MD-01'],
    ['Titre', 'Développement et paramétrage, Guide pratique'],
    ['Version', '1.1, version officielle'],
    ['Date', '26 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), à partir du code, des scripts et des contrôles CI'],
    ['Validation', 'Validé par Roosevelt JEAN-SIMON — version 1.1 officielle'],
  ],
  objet: 'Ce guide pratique accompagne deux profils complémentaires : le développeur (humain ou assistant IA) qui ajoute une application N3, une procédure SQL, une demande CHUB ou un écran Angular conforme ; et le paramétreur/administrateur qui adapte les modules N2, les textes RJSF TM, les seuils, les interfaces actives et les groupes N3 sans redéployer.',
  public: 'Aux développeurs full-stack, ingénieurs PostgreSQL/Angular, paramétreurs fonctionnels et assistants IA intervenant sur le dépôt RJS_Forecast_Socle.',
  perimetre: [
    ['Plateforme', 'RJS Forecast 1.3.0 (`main`, 26 décembre 2026 — v1.1 officielle)'],
    ['Outillage CLI', 'Usine `app:creer`, contrats `chub:contrats`, `chub:schemas`, `chub:sdk`, `moteurs:empaqueter`, `sbom:generer`, `docs:officielle:verifier`, `bench:volumetrie`, `e2e:visuel`, `e2e:a11y`, `livrer:deployer`'],
    ['Base & Runtime', 'Node 22+, PostgreSQL 17, Angular 22 (`OnPush` + Signals + Zoneless)'],
    ['Références', 'S’appuie sur `RJSF-DA-01` (architecture v1.1), `RJSF-MR-01` (Moteur `M_` v1.1) et `RJSF-MR-02` (Moteur `F_` v1.1)'],
  ],
  historique: [
    ['1.1', '26 décembre 2026', 'Ajout des nouvelles portes et commandes v1.1 : explorateur `/admin/chub-api`, SDK `@rjs/forecast-chub-sdk`, empaquetage `@rjs/moteur-*`, SBOM CycloneDX 1.5 (`sbom:generer`), garde-fou PDF (`docs:officielle:verifier`), workflow `release.yml`, banc `bench:volumetrie` (10k/50k) et `e2e:visuel` (24 écrans + multi-thèmes)'],
    ['1.0', '26 décembre 2026', 'Première version officielle complète : installation dev, règles d’or, usine CLI `app:creer`, ajout CHUB/SQL/Angular, paramétrage N2/RJSF TM/interfaces/groupes, matrice des 30 portes CI et rituel de livraison Mac'],
  ],
  lies: [
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture (v1.1)'],
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence (v1.1)'],
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence (v1.1)'],
    ['docs/socle/Tome7', 'Fabrique fonctionnelle et patrons de développement'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF0-0001..PF-IF0-0135, PF-IFS-0001..PF-IFS-1410, PF-CHC-0001..PF-CHC-0099, PF-J1N-0001..PF-J1N-0796, …)'],
  ],
  couverture: () => atelierEclate(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Démarrer et respecter les invariants', texte: `Installer un poste de développement propre sur PostgreSQL 17, isoler la base d'essai du site réel et maîtriser les règles d'or qui évitent tout rejet en CI.`, dessin: repere('dev'), chapitres: ['01-installer-environnement-dev', '02-regles-d-or-et-interdits'] },
    { rang: 'II', titre: 'Développer sur la plateforme', texte: `Créer une application N3 de bout en bout avec l'usine app:creer, ajouter une procédure SQL et sa demande CHUB, et bâtir un écran Angular 22 conforme à la Frontière #1.`, dessin: repere('dev', 'contrats'), chapitres: ['03-creer-une-application-n3', '04-ajouter-une-demande-chub-et-une-procedure-sql', '05-developper-un-ecran-angular-conforme'] },
    { rang: 'III', titre: 'Paramétrer Forecast sans coder', texte: `Exploiter toute la puissance de modularité de la plateforme depuis l'interface d'administration : réglages N2 par application, textes RJSF TM, seuils SQL, sélection d'interface et groupes N3.`, dessin: repere('param'), chapitres: ['06-parametrer-modules-n2-et-profils-n3', '07-gerer-textes-rjsf-tm-et-seuils', '08-piloter-interfaces-et-groupes-n3'] },
    { rang: 'IV', titre: 'Qualité, CI et livraison', texte: `Comprendre chaque porte CI bloquante, diagnostiquer un refus en quelques secondes, livrer en squash sur main et vérifier le déploiement en production.`, dessin: repere('ci'), chapitres: ['09-comprendre-et-passer-les-portes-ci', '10-livrer-et-exploiter-au-quotidien'] },
    { titre: 'Annexes', annexes: true, texte: `Aide-mémoire des commandes npm, checklist avant ouverture de pull request, table des figures et index des pièces.`, chapitres: ['A-aide-memoire-commandes', 'B-checklist-pr', 'C-figures', 'D-index'] },
  ],
};
