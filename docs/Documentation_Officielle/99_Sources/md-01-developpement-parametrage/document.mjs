// RJSF-MD-01 · Développement et paramétrage, Guide pratique.
import { ficheV3 } from '../outils/corpus.mjs';
import { atelierEclate } from '../schemas/guide.mjs';

const repere = (...avant) => () => atelierEclate({ clair: true, avant: avant.length ? avant : null });

export default ficheV3('md-01-developpement-parametrage', {
  sousTitre: 'Mode d’emploi opérationnel pour développer sur RJS Forecast (applications N3, CHUB, SQL, Angular) et paramétrer la plateforme sans toucher au code.',
  schemas: ['guide.mjs'],
  voir: ['MR-01', 'MR-04', 'MA-01', 'ST-01'],
  objet: 'Ce guide pratique accompagne deux profils complémentaires : le développeur (humain ou assistant IA) qui ajoute une application N3, une procédure SQL, une demande CHUB ou un écran Angular conforme ; et le paramétreur/administrateur qui adapte les modules N2, les textes RJSF TM, les seuils, les interfaces actives et les groupes N3 sans redéployer.',
  perimetre: [
    ['Outils', 'Node 22.22 ou plus, PostgreSQL 17, Angular 22'],
    ['Commandes', 'Toutes celles de `package.json` ; liste complète dans RJSF-RP-01'],
  ],
  historique: [
    ['1.1', '26 décembre 2026', 'Ajout des nouvelles portes et commandes v1.1 : explorateur `/admin/chub-api`, SDK `@rjs/forecast-chub-sdk`, empaquetage `@rjs/moteur-*`, SBOM CycloneDX 1.5 (`sbom:generer`), garde-fou PDF (`docs:officielle:verifier`), workflow `release.yml`, banc `bench:volumetrie` (10k/50k) et `e2e:visuel` (24 écrans + multi-thèmes)'],
    ['1.0', '26 décembre 2026', 'Première version officielle complète : installation dev, règles d’or, usine CLI `app:creer`, ajout CHUB/SQL/Angular, paramétrage N2/RJSF TM/interfaces/groupes, matrice des 30 portes CI et rituel de livraison Mac'],
  ],
  couverture: () => atelierEclate(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    { rang: 'I', titre: 'Démarrer et respecter les invariants', texte: `Installer un poste de développement propre sur PostgreSQL 17, isoler la base d'essai du site réel et maîtriser les règles d'or qui évitent tout rejet en CI.`, dessin: repere('dev'), chapitres: ['01-installer-environnement-dev', '02-regles-d-or-et-interdits'] },
    { rang: 'II', titre: 'Développer sur la plateforme', texte: `Créer une application N3 de bout en bout avec l'usine app:creer, ajouter une procédure SQL et sa demande CHUB, et bâtir un écran Angular 22 conforme à la Frontière #1.`, dessin: repere('dev', 'contrats'), chapitres: ['03-creer-une-application-n3', '04-ajouter-une-demande-chub-et-une-procedure-sql', '05-developper-un-ecran-angular-conforme'] },
    { rang: 'III', titre: 'Paramétrer Forecast sans coder', texte: `Exploiter toute la puissance de modularité de la plateforme depuis l'interface d'administration : réglages N2 par application, textes RJSF TM, seuils SQL, sélection d'interface et groupes N3.`, dessin: repere('param'), chapitres: ['06-parametrer-modules-n2-et-profils-n3', '07-gerer-textes-rjsf-tm-et-seuils', '08-piloter-interfaces-et-groupes-n3'] },
    { rang: 'IV', titre: 'Qualité, CI et livraison', texte: `Comprendre chaque porte CI bloquante, diagnostiquer un refus en quelques secondes, livrer en squash sur main et vérifier le déploiement en production.`, dessin: repere('ci'), chapitres: ['09-comprendre-et-passer-les-portes-ci', '10-livrer-et-exploiter-au-quotidien'] },
    { rang: 'V', titre: 'Fabriquer', texte: 'La Forge : ce qu’elle fabrique aujourd’hui et la façon de l’utiliser sans risque.', dessin: repere('dev', 'param'), chapitres: ['11-fabriquer-avec-la-forge'] },
    { titre: 'Annexes', annexes: true, texte: `Aide-mémoire des commandes npm, checklist avant ouverture de pull request, table des figures et index des pièces.`, chapitres: ['A-aide-memoire-commandes', 'B-checklist-pr', 'C-figures', 'D-index'] },
  ],
});
