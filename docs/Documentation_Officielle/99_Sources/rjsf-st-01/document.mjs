// RJSF-ST-01 · Standardisation du Nommage des Objets & Granularité Saine des Variables (racine Documentation_Officielle).
import { coverSt01 } from './schemas.mjs';

export default {
  cle: 'rjsf-st-01',
  dossier: '',
  fichier: 'RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables',
  serie: 'RJS Forecast · Stratégie V2 → V3 · Thème 1',
  reference: 'RJSF-ST-01',
  genre: 'Norme de Nommage — Espace Forecast, Objets & Variables',
  titre: 'Nommage Objets & Variables',
  tailleTitre: 38,
  sousTitre: 'Hiérarchie Forecast → Objets (.md) → Préfixe contexte 1–2 lettres → Variables structurantes, constantes à hauteur, locales simples et génération par mots-clés.',
  courant: 'Stratégie V2 → V3 · Nommage Objets & Variables (RJSF-ST-01)',
  version: '2.0',
  etat: 'document de travail quotidien (racine Documentation_Officielle)',
  date: '30 décembre 2026',
  couleurs: { a: '#312e81', fonce: '#1e1b4b', fond: '#eef2ff', trait: '#a5b4fc' },
  schemas: ['../rjsf-st-01/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-ST-01'],
    ['Titre', 'Standardisation du Nommage des Objets et Granularité Saine des Variables'],
    ['Position', 'Thème 1 de la stratégie V2 → V3 (`RJSF-ST-00`), placé à la racine de `docs/Documentation_Officielle/`'],
    ['Source d’analyse', 'Les **18 fichiers `.md`** et les colonnes vertes de `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`12 659` clés pivots)'],
    ['Version', '2.0 (cadre de référence à arbitrer au palier `2.1`)'],
    ['Date', '30 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document pose la **norme de nommage technologique** de RJS Forecast qui prépare la V3. Il organise l’espace de nommage sur quatre niveaux emboîtés : le sommet global **`Forecast`**, la **standardisation du nom des objets** (l’étage immédiatement inférieur, déduit de la revue des 18 `.md`), le **préfixe de contexte d’objet en 1 ou 2 lettres** propagé aux variables et autres éléments à nommer, et la **granularité saine** qui protège la lisibilité du code en distinguant variables structurantes, constantes à marqueur de hauteur et variables locales mécaniques.',
  public: 'À Roosevelt JEAN-SIMON pour la validation des règles lors de sa revue du classeur Excel, aux développeurs et agents IA codant sur la plateforme, et à Forge Forecast qui implémentera mécaniquement cette grammaire.',
  perimetre: [
    ['Sommet `Forecast` & Objets', 'Normalisation complète des noms d’objets par strate (Moteurs, `m_shell`, CHUB, N0–N3, Interface, Gouvernance)'],
    ['Contexte 1–2 lettres', 'Règle de préfixage court permettant de localiser immédiatement une variable dans son contexte d’objet et dans le code'],
    ['Granularité saine', 'Tri strict entre variables structurantes (`cycle`, `F_` Financement, pivots), constantes (MAJUSCULES + hauteur) et locales (`i`)'],
    ['Code lourd vs généré & Mots-clés', 'Séparation noyau technologique / code réplicable Forge, génération déductive par mots-clés et 5 arbitrages Excel'],
  ],
  historique: [
    ['2.0', '30 décembre 2026', 'Création (29 déc.) puis alignement V2.0 live (30 déc.) : `"2IAM"."2M_*"` (0 table `2M_*` dans `"Operations"`), Financement autonome hors-jambe Option 3A (`:3440`, détaché J2), `CHUB.DEV.CHUB.PARAMETRES.LIRE`, `ep_*`, marqueur `MOD_` exclusif hors moteur et `2m_moteur/` v2.0.0 live (`:3430`)'],
  ],
  lies: [
    ['RJSF-ST-00', 'Stratégie V2 vers V3 — Vue d’Ensemble (document chapeau, racine)'],
    ['RJSF-ST-02', 'Bascule Incrémentale Maîtrisée — Paliers `2.1` à `2.7` vers la V3 (racine)'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping `PF-* ↔ 2IAM` (racine)'],
    ['RJSF-MD-01', 'Guide Pratique Développement & Paramétrage (`02_Architecture/1_Socle_et_Moteurs/`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (colonne Diagnostic Nommage & Langue · 12 659 clés)'],
  ],
  couverture: () => coverSt01(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'De l’espace Forecast à la standardisation des objets',
      texte: 'Comment l’espace de nommage part du sommet Forecast, normalise d’abord tous les objets recensés dans les 18 fichiers .md, puis descend par 1 ou 2 lettres vers les variables.',
      chapitres: ['01-hierarchie-forecast-et-standardisation-objets', '02-contexte-objet-1-2-lettres-et-granularite-variables'],
    },
    {
      rang: 'II',
      titre: 'Code lourd vs généré, mots-clés et arbitrages Excel',
      texte: 'Séparer le noyau technologique du code réplicable par la Forge, générer tout nom à partir de mots-clés déclarés et trancher les 5 chantiers ouverts dans le classeur.',
      chapitres: ['03-code-lourd-vs-genere-et-mots-cles', '04-chantiers-arbitrage-excel-et-garde-fous'],
    },
  ],
};
