// RJSF-J2-EP-04 · Fiche d’explication Outil EP-DST — Catalogue & Distribution N3 (Jambe 2 · v0.1).
import { coverEp04 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-04',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-04_Outil-EP-DST_Catalogue-et-Distribution-N3_v0.1',
  serie: 'RJS Forecast · Jambe 2 · Fiches Outils d’Exploitation',
  reference: 'RJSF-J2-EP-04',
  genre: 'Fiche d’explication d’outil — Trigramme EP_DST_* / ep_dst_*',
  titre: 'Outil EP-DST · Distribution N3',
  tailleTitre: 33,
  sousTitre: 'Standard de paquet .rjs-app.tgz, détection 100 % SQL des collisions et prérequis N2, matrice flotte Instances × N3 et désinstallation 2 temps anti-CASCADE (2BP01).',
  courant: 'Suite Exploitation · Outil EP-DST (RJSF-J2-EP-04 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#4338ca', fonce: '#312e81', fond: '#eef2ff', trait: '#c7d2fe' },
  schemas: ['../rjsf-j2-ep-04/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-04 (Sous-module `distrib/` / EXP-P3 Lot D de l’application N3 `exp` — Jambe 2)'],
    ['Trigramme SQL / JS', '`EP_DST_*` (`"Operations"`) · `ep_dst_*` (`distrib/index.mjs`, `schemas-p3.mjs`, `seed-exp-p3.mjs`)'],
    ['Lectures SQL nommées', '`epDstCompatibilite` (`EP_res_DST_compatibilite`) · `epDstMatriceFlotte` (`EP_res_DST_matrice_flotte`)'],
    ['Tables principales', '`EP_DST_packages` (`edp`) · `EP_DST_releases` (`edr`) · `EP_DST_installations` (`edi`) · `EP_DST_compat_checks` (`edc`)'],
    ['Contrats CHUB', '8 demandes `CHUB.EXP.DISTRIB.*` sur `/api/exp/distrib/*` (`api/src/modules/exp/demandes-p3.mjs`)'],
    ['Interface MPV', '`/exploitation/catalogue-n3` (`web/src/app/exp/vues/exp-catalogue-n3.page.ts` · `OUT-MNT-02`)'],
    ['Version & Date', '0.1 · 29 décembre 2026 (`base de travail intermédiaire v0.1`, Jambe 2)'],
  ],
  objet: 'Cette fiche décrit l’outil **EP-DST** (`EXP-P3` / Lot D), registre souverain de distribution des applications N3 de RJS Forecast. Il standardise le format de paquet `.rjs-app.tgz` (`rjs-forecast-app-package/1.0`, SHA-256), vérifie à 100 % en PostgreSQL 17 les collisions (`sqlPrefix`, `chubPrefix`, `basePath`) ainsi que les prérequis socle, moteurs et `servicesN2` (dont le Pool N2 `#1` et le Bassin Forge), calcule la matrice flotte Instances × N3 et génère des plans symétriques d’installation et de désinstallation en 2 temps sans `CASCADE` (`SQLSTATE 2BP01`).',
  public: 'Aux exploitants de flotte, architectes applicatifs N3, mainteneurs Forge Forecast, administrateurs PostgreSQL 17 et agents IA pilotant le déploiement ou le retrait contrôlé d’applications N3.',
  perimetre: [
    ['Catalogue & Paquets N3', 'Standard `rjs-forecast-app-package/1.0` (SHA-256, `requires`, `database`, `chubPrefix`, `basePath`) et 5 applications socle initiales (`1.3.0`)'],
    ['Compatibilité 100 % SQL', 'Fonction `FUNC_EP_DST_compatibilite` : 3 classes de collisions actives + 6 prérequis de versions et 20 services N2 reconnus'],
    ['Matrice Flotte SQL', 'Fonction `FUNC_EP_DST_matrice_flotte` (`epDstMatriceFlotte`) croisant instances × paquets avec détection automatique `maj_dispo`'],
    ['Cycle 2 temps & Garde `2BP01`', 'Protection absolue de `mon-projet-de-vie`, désinstallation Temps 1 code seul / Temps 2 `DROP TABLE RESTRICT` (anti-CASCADE), pivot `mnt-sync` et `2IAM`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Rédaction initiale de la fiche outil `RJSF-J2-EP-04` alignée sur `exp/distrib/index.mjs`, `exp-p3-moteur2.sql` et `scripts/installer-application.mjs`.'],
  ],
  lies: [
    ['RJSF-J2-EP-02', 'Outil `EP-EXP` — Socle, Parc d’Instances & Manifestes `forecast-instance.yaml` (v0.1)'],
    ['RJSF-J2-EP-03', 'Outil `EP-INS` — Installation, Déploiement, Topologie 4 schémas & Contrôles de réception (v0.1)'],
    ['RJSF-J2-EP-05', 'Outil `EP-MCO` — Nuits, Sauvegardes 3-2-1, Rituels, Secrets & Ordonnanceur PG 17 (v0.1)'],
    ['OUT-MNT-02', 'Spécification opérationnelle Catalogue & Distribution Applications N3 (Famille 1)'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration `2IAM` (`2M_*`) & Table de Mapping `PF-* ↔ 2IAM`'],
  ],
  couverture: () => coverEp04(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Standard de Paquet N3 et Modèle EP-DST',
      texte: 'La mission de distribution souveraine sur la Jambe 2, le format de manifeste `rjs-forecast-app-package/1.0`, les quatre tables `EP_DST_*` et les objets JavaScript `ep_dst_*`.',
      chapitres: ['01-mission-et-ancrage-jambe2', '02-modele-donnees-et-objets-js'],
    },
    {
      rang: 'II',
      titre: 'Moteur SQL de Compatibilité, Matrice Flotte et Cycle 2 Temps',
      texte: 'Les 8 demandes `CHUB.EXP.DISTRIB.*`, les procédures SQL `FUNC_EP_DST_compatibilite` et `FUNC_EP_DST_matrice_flotte`, la désinstallation anti-CASCADE (`2BP01`), le cockpit MPV et le mapping pivot / `2IAM` / `PF-*`.',
      chapitres: ['03-contrats-chub-calculs-sql-et-mpv', '04-flux-pivot-2iam-et-cles-pivots'],
    },
  ],
};
