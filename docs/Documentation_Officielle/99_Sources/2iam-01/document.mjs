// 2IAM-01 · Interface IA Machine (2IAM) — Spécification Générale Autonome et Agnostique (v0.2 · 98_Travail).
// 100 % indépendante de tout langage, framework, bus, passerelle ou produit hôte.
import { cover2iamGen } from './schemas.mjs';

export default {
  cle: '2iam-01',
  dossier: '98_Travail/2IAM',
  fichier: '2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2',
  serie: 'RJS Méthodes & Technologies · Actif Transverse Autonome (98_Travail)',
  reference: '2IAM-01',
  genre: 'Spécification technologique générale — Protocole Pur & Deux Versants',
  titre: 'Technologie 2IAM',
  tailleTitre: 46,
  sousTitre: 'Interface IA Machine (préfixe moteur 2M_) — Spécification générale agnostique v0.2 : 4 Anneaux étanches, Deux Versants indissociables (Auto-instruction 3D & Exécution amont O(1)), Parcours à la volée, Preuve 100 % ISO et Gouvernance 3 crans.',
  courant: 'Technologie 2IAM · Spécification Générale (2IAM-01 v0.2)',
  version: '0.2',
  etat: 'spécification générale v0.2 · alignée moteur 2M_ v2.0.0 (98_Travail · promotion → 01_Methodes_et_Technologies/2_2IAM)',
  date: '30 décembre 2026',
  couleurs: { a: '#0369a1', fonce: '#0c1b2a', fond: '#f0f9ff', trait: '#7dd3fc' },
  schemas: ['../2iam-01/schemas.mjs'],
  identite: [
    ['Référence', '2IAM-01'],
    ['Titre', '2IAM — Interface IA Machine (Spécification Générale Autonome)'],
    ['Étymologie officielle', '**`2IAM`** = **Interface IA Machine** (les deux « I » d’Interface et d’IA fusionnés en `2I`, en préservant `IA` au centre ; préfixe moteur **`2M_`**)'],
    ['Nature', 'Protocole pur **100 % agnostique** — zéro couplage framework, passerelle ou produit hôte (moteur `2M_` v2.0.0 : `31` tables, `0` RBAC, `0` Bassine, `0` Catalogue de Modes stocké)'],
    ['Destination cible', '`98_Travail/2IAM/` (v0.2) → promotion future vers `01_Methodes_et_Technologies/2_2IAM/` (v1.0)'],
    ['Version', '0.2'],
    ['Date', '30 décembre 2026'],
    ['Auteur', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document formalise la technologie **`2IAM` (Interface IA Machine, préfixe moteur `2M_`)** comme actif technologique autonome, pur et universel, applicable à toute application logicielle sans couplage produit. Alignée sur le moteur `2M_` **`v2.0.0`**, la spécification repose sur **4 Anneaux étanches** et **Deux Versants indissociables** : **(1) Versant 1 — Auto-instruction autonome** (Modélisation 3D, Plan du Site BFS, Écrans Annotés JSON/MD/SVG et Maïeutique utilisateur) et **(2) Versant 2 — Actionnement amont de la passerelle hôte en `O(1)`** (surface indexée `2M_EXT_4_surface_execution`, Parcours guidés à la volée `$etapes.*` avec branches conditionnelles, Preuve `100 % ISO` sur 4 classes, verrous `protocole.iso_strict` et `reconciliation.auto_allouer`, symétrie stricte de la case inactive refusée en `422` et gouvernance **3 crans**).',
  public: 'Aux architectes logiciels, éditeurs de plateformes, équipes IA/produit, responsables sécurité et partenaires souhaitant doter une application d’une interface machine gouvernée, auditable et certifiée 100 % ISO, sans sacrifier ni l’interface humaine ni la souveraineté métier.',
  perimetre: [
    ['4 Anneaux & Rôles', 'Étymologie `2IAM`/`2M_`, séparation en **4 Anneaux étanches** (Code `1..N`, Moteur `2M_`, Hôte RBAC 3 crans, `SKILL` externe), **5 responsabilités** et continuité `GIAM V6 · C.4`'],
    ['Versant 1 (3D)', 'Auto-instruction autonome via **Modélisation 3D** (`.md` ⊃ Clé/Objet ⊃ ID/Élément), **Plan du Site BFS**, **Écrans Annotés** (`JSON`/`MD`/`SVG`) et **Maïeutique** utilisateur'],
    ['Versant 2 (`O(1)`)', 'Actionnement amont passerelle en `O(1)` (`2M_EXT_4_surface_execution`, `1,79 ms` méd.), **Parcours à la volée** (`$etapes.*`, branches), **Preuve `100 % ISO`** (4 classes), verrous natifs et pureté `v2.0.0`'],
    ['Sécurité & Maturité', 'Gouvernance **3 crans** (`lecture_seule`, `simulation_proposition`, `execution_validee`), double garde anti-boucle `422`, symétrie case inactive, illustration multi-métiers et critères `v1.0`'],
  ],
  historique: [
    ['0.2', '30 décembre 2026', 'Alignement 0 % d’écart sur le moteur protocole pur `2M_` **v2.0.0** : 4 Anneaux étanches, Deux Versants indissociables, exécution `O(1)` (`2M_EXT_4_surface_execution`), parcours guidés à la volée (`$etapes.*` et branches conditionnelles), preuve `100 % ISO` 4 classes (`2M_EXT_5_couverture_iso`), verrous `protocole.iso_strict` et `reconciliation.auto_allouer`, gouvernance **3 crans** et retrait définitif hors protocole de la Bassine, de l’Épuisement et du Catalogue de Modes stockés'],
    ['0.1', '28 décembre 2026', 'Formalisation initiale de la spécification générale autonome `2IAM-01` dans le corpus documentaire RJS'],
  ],
  lies: [
    ['2IAM-FC-01', '**Spécialisation produit distincte** — `2IAM Forecast` : implémentation concrète de `2IAM-01` sur une plateforme hôte (`98_Travail/2IAM/`, v0.2)'],
    ['GIAM V6 · C.4', 'Cadre méthodologique de continuité d’intermédiaire Humain–Machine'],
  ],
  couverture: () => cover2iamGen(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Principes, Anneaux et Deux Versants',
      texte: 'Étymologie officielle 2IAM / 2M_, Constitution en 4 Anneaux étanches, Deux Versants indissociables, Modélisation 3D, continuité d’intermédiaire, protocole en 5 temps et symétrie de la case inactive.',
      chapitres: ['01-definition-responsabilites-et-continuite', '02-protocole-identifiants-et-deroulement'],
    },
    {
      rang: 'II',
      titre: 'Exécution O(1), ISO et Gouvernance',
      texte: 'Surface d’exécution O(1), parcours guidés à la volée, preuve 100 % ISO sur 4 classes, verrous production natifs, pureté v2.0.0 hors Bassine et Modes, gouvernance 3 crans et critères de promotion v1.0.',
      chapitres: ['03-execution-o1-parcours-volee-et-preuve-iso', '04-securite-cas-usage-et-criteres-v1'],
    },
  ],
};
