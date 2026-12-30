// RJSF-J2-EP-02 · Fiche d’explication Outil EP-EXP — Socle, Parc d’Instances & Manifestes YAML (Jambe 2 · v0.1).
import { coverEp02 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-02',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-02_Outil-EP-EXP_Socle-Parc-Instances-et-Manifestes_v0.1',
  serie: 'RJS Forecast · Jambe 2 · Fiches Outils d’Exploitation',
  reference: 'RJSF-J2-EP-02',
  genre: 'Fiche d’explication d’outil — Trigramme EP_EXP_* / ep_exp_*',
  titre: 'Outil EP-EXP · Parc & Manifestes',
  tailleTitre: 32,
  sousTitre: 'Socle d’inventaire multi-environnements (M1 à M6), manifestes déclaratifs forecast-instance.yaml, score de santé 100 % SQL et recherche globale Cmd+K.',
  courant: 'Suite Exploitation · Outil EP-EXP (RJSF-J2-EP-02 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#0f766e', fonce: '#134e4a', fond: '#f0fdfa', trait: '#99f6e4' },
  schemas: ['../rjsf-j2-ep-02/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-02 (Sous-module `core/` de l’application N3 `exp` — Jambe 2)'],
    ['Trigramme SQL / JS', '`EP_EXP_*` (`"Operations"`) · `ep_exp_*` (`api/src/modules/exp/core/index.mjs`)'],
    ['Lecture SQL nommée', '`epExpSynthese` (`EP_res_EXP_synthese` · `FUNC_EP_EXP_synthese` · `PROC_EP_EXP_synthese`)'],
    ['Tables principales', '`EP_EXP_instances` (`ep_exp_instance`, préfixe `eci`) · `EP_EXP_manifests` (`ep_exp_manifest`, `ecm`)'],
    ['Contrats CHUB', '`CHUB.EXP.INITIALISER` + 7 demandes `CHUB.EXP.CORE.*` sur `/api/exp/core/*`'],
    ['Interfaces MPV', '`/exploitation` (`exp-inventaire.page.ts`) et `/exploitation/installation` (onglet Manifestes YAML)'],
    ['Version & Date', '0.1 · 29 décembre 2026 (`base de travail intermédiaire v0.1`, Jambe 2)'],
  ],
  objet: 'Cette fiche décrit de bout en bout l’outil **EP-EXP**, socle d’identité et de santé de la Suite Exploitation (`exp`) sur la Jambe 2. Il recense toutes les instances RJS Forecast (`local`, `staging`, `prod`) déployées selon les modes `M1` à `M6`, verrouille leur cycle de vie en PostgreSQL (`M_transitions`), versionne et valide les manifestes déclaratifs `forecast-instance.yaml` sans jamais accepter de secret en clair, et agrège un score de santé 100 % SQL croisant nuits, sauvegardes 3-2-1, rituels, incidents, déploiements et contrôles.',
  public: 'Aux exploitants, administrateurs d’instances, architectes Jambe 2, développeurs N2/N3 et agents IA qui opèrent le parc Forecast ou branchent un nouvel outil sur la table parente `EP_EXP_instances`.',
  perimetre: [
    ['Inventaire & Cycle de vie', 'Instances `local|staging|prod`, modes `M1..M6`, triggers SQL `M_transitions` (`actif|maintenance|hors_ligne|archive`) et initialisation 1-clic'],
    ['Manifestes YAML', 'Versionnage dans `EP_EXP_manifests`, validation structurelle pure (`validerManifesteYaml`), refus absolu des secrets et diff LCS ligne à ligne'],
    ['Score de santé SQL', 'Procédure `PROC_EP_EXP_synthese` (`epExpSynthese`) agrégeant 8 tables `"Operations"` sans aucun calcul métier JavaScript'],
    ['Intégration Jambe 2', 'Extension `Cmd+K` (`opsRechercheFournisseurs`), pivot `EP_OUT_tool_states` (`mnt-sync`), pré-structuration `2IAM` et clés `PF-*`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Rédaction initiale de la fiche outil `RJSF-J2-EP-02` alignée sur le code source réel (`exp/core/`, `exp-moteur2.sql`, `web/src/app/exp/`).'],
  ],
  lies: [
    ['RJSF-J2-EP-03', 'Outil `EP-INS` — Installation, Déploiement, Topologie 4 schémas & Contrôles de réception (v0.1)'],
    ['RJSF-J2-EP-04', 'Outil `EP-DST` — Catalogue, Compatibilité SQL & Distribution d’Applications N3 (v0.1)'],
    ['RJSF-J2-EP-05', 'Outil `EP-MCO` — Nuits, Sauvegardes 3-2-1, Rituels, Secrets & Ordonnanceur PG 17 (v0.1)'],
    ['RJSF-DA-02 / RJSF-DE-03', 'Bible d’architecture Jambe 2 et contrat canonique `RJSF-TOOL-EXCHANGE-1.0` (`EP_OUT_tool_states`)'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration `2IAM` (`2M_*`) & Table de Mapping `PF-* ↔ 2IAM`'],
  ],
  couverture: () => coverEp02(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Ancrage Jambe 2 et Modèle EP-EXP',
      texte: 'Le rôle de racine topologique de l’outil EP-EXP dans la Suite Exploitation, ses deux tables PostgreSQL 17, ses transitions verrouillées et ses services JavaScript sans logique de calcul.',
      chapitres: ['01-mission-et-ancrage-jambe2', '02-modele-donnees-et-objets-js'],
    },
    {
      rang: 'II',
      titre: 'Contrats, Calcul SQL, Interface et Échanges',
      texte: 'Les 8 demandes CHUB, la formule déterministe du score de santé dans FUNC_EP_EXP_synthese, les écrans Cadre 1 MPV, la recherche Cmd+K, le pivot EP_OUT_tool_states et le mapping 2IAM / PF-*.',
      chapitres: ['03-contrats-chub-calculs-sql-et-mpv', '04-flux-pivot-2iam-et-cles-pivots'],
    },
  ],
};
