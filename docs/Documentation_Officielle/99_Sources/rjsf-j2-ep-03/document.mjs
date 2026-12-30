// RJSF-J2-EP-03 · Fiche d’explication Outil EP-INS — Installation, Déploiement & Réception (Jambe 2 · v0.1).
import { coverEp03 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-03',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-03_Outil-EP-INS_Installation-Deploiement-et-Reception_v0.1',
  serie: 'RJS Forecast · Jambe 2 · Fiches Outils d’Exploitation',
  reference: 'RJSF-J2-EP-03',
  genre: 'Fiche d’explication d’outil — Trigramme EP_INS_* / ep_ins_*',
  titre: 'Outil EP-INS · Install & Réception',
  tailleTitre: 31,
  sousTitre: 'Journal des déploiements, contrôles de réception en lecture seule sûre (attestation SHA-256), topologie live 4 schémas + SBOM, passerelle CLI et remontée mnt-sync.',
  courant: 'Suite Exploitation · Outil EP-INS (RJSF-J2-EP-03 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#1d4ed8', fonce: '#1e3a8a', fond: '#eff6ff', trait: '#bfdbfe' },
  schemas: ['../rjsf-j2-ep-03/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-03 (Sous-module `install/` + extension V2 Maintenance de `exp` — Jambe 2)'],
    ['Trigramme SQL / JS', '`EP_INS_*` (`"Operations"`) · `ep_ins_*` (`install/index.mjs`, `demandes-maintenance-v2.mjs`)'],
    ['Fonctions JS clés', '`ep_ins_creerServiceInstall` · `ep_ins_creerServiceMaintenanceV2` · `ep_ins_routesMaintenanceV2` · `EP_INS_DEMANDES_V2`'],
    ['Tables principales', '`EP_INS_deployments` (`ep_ins_deployment`, préfixe `eid`) · `EP_INS_checks` (`ep_ins_check`, `eic`)'],
    ['Contrats CHUB', '4 demandes `CHUB.EXP.INSTALL.*` + `CHUB.EXP.CORE.TOPOLOGIE.LIRE` sur `/api/exp/*`'],
    ['Interfaces MPV', '`/exploitation/installation` (`exp-installation.page.ts`) et bandeau topologie de `/exploitation`'],
    ['Version & Date', '0.1 · 29 décembre 2026 (`base de travail intermédiaire v0.1`, Jambe 2)'],
  ],
  objet: 'Cette fiche décrit l’outil **EP-INS**, dédié à la traçabilité des déploiements, à la réception technique lecture seule sûre (avec empreinte `attestationSha256`), à l’inspection live de la topologie des quatre schémas PostgreSQL 17 et du SBOM CycloneDX 1.5, ainsi qu’à la passerelle vers la chaîne CLI `instance:setup` et `install:matrix`. Il alimente le score de santé `FUNC_EP_EXP_synthese` et la zone d’échange pivot `EP_OUT_tool_states` via `mnt-sync`.',
  public: 'Aux exploitants, ingénieurs mise en production, administrateurs PostgreSQL 17, architectes Jambe 2 et agents IA qui orchestrent les livraisons et certifient la conformité des instances Forecast.',
  perimetre: [
    ['Journal des déploiements', 'Traçabilité `github|local`, `dryRun`, `dbMigrated`, cycle `planifie|en_cours|reussi|echec|annule|rollback` dans `EP_INS_deployments`'],
    ['Réception sûre SHA-256', 'Contrôles `deploy_check`, `base_verifier`, `certifier_installation`, `controle_local` (5 vérifications lecture seule + empreinte SHA-256)'],
    ['Topologie 4 schémas + SBOM', 'Lecture live `CHUB.EXP.CORE.TOPOLOGIE.LIRE` (`public`, `Financement`, `Program`, `Operations`, moteurs, SBOM CycloneDX 1.5)'],
    ['Passerelle CLI & `mnt-sync`', 'Assistant `M1..M6` (`instance:setup`, `install:matrix`), remontée `EP_OUT_tool_states`, pré-structuration `2IAM` et clés `PF-*`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Rédaction initiale de la fiche outil `RJSF-J2-EP-03` basée sur `exp/install/index.mjs`, `demandes-maintenance-v2.mjs` et les scripts CLI `setup-instance.mjs` / `install-matrix.mjs`.'],
  ],
  lies: [
    ['RJSF-J2-EP-02', 'Outil `EP-EXP` — Socle, Parc d’Instances & Manifestes `forecast-instance.yaml` (v0.1)'],
    ['RJSF-J2-EP-04', 'Outil `EP-DST` — Catalogue, Compatibilité SQL & Distribution d’Applications N3 (v0.1)'],
    ['RJSF-J2-EP-05', 'Outil `EP-MCO` — Nuits, Sauvegardes 3-2-1, Rituels, Secrets & Ordonnanceur PG 17 (v0.1)'],
    ['OUT-MNT-01 / OUT-MNT-03', 'Spécifications opérationnelles Maintenance Déploiement et Administration Base & Moteurs'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration `2IAM` (`2M_*`) & Table de Mapping `PF-* ↔ 2IAM`'],
  ],
  couverture: () => coverEp03(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Mission, Ancrage et Modèle EP-INS',
      texte: 'Le rôle de l’outil EP-INS dans la chaîne de livraison sans exécution shell arbitraire, ses deux tables PostgreSQL 17 et ses services ep_ins_* (socle P1 + extension V2 Maintenance).',
      chapitres: ['01-mission-et-ancrage-jambe2', '02-modele-donnees-et-objets-js'],
    },
    {
      rang: 'II',
      titre: 'Contrats CHUB, Topologie Live, CLI et Pivot',
      texte: 'Les 5 contrats CHUB, le protocole de contrôle local lecture seule signé SHA-256, la topologie 4 schémas + SBOM, la passerelle CLI instance:setup / install:matrix et le lien mnt-sync / 2IAM / PF-*.',
      chapitres: ['03-contrats-chub-calculs-sql-et-mpv', '04-flux-pivot-2iam-et-cles-pivots'],
    },
  ],
};
