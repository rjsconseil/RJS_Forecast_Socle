// RJSF-J2-EP-05 · Fiche d’explication Outil EP-MCO — Nuits, Sauvegardes, Rituels & Ordonnanceur (Jambe 2 · v0.1).
import { coverEp05 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-05',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-05_Outil-EP-MCO_Nuits-Sauvegardes-Rituels-et-Ordonnanceur_v0.1',
  serie: 'RJS Forecast · Jambe 2 · Fiches Outils d’Exploitation',
  reference: 'RJSF-J2-EP-05',
  genre: 'Fiche d’explication d’outil — Trigramme EP_MCO_* / ep_mco_*',
  titre: 'Outil EP-MCO · 3-2-1 & Cron',
  tailleTitre: 33,
  sousTitre: 'Synchro nuit.json, conformité règle 3-2-1 et RPO SQL, rituels, rotations zéro-secret (14 j), ordonnanceur PG 17 (pg_try_advisory_lock) et escalade ticket.',
  courant: 'Suite Exploitation · Outil EP-MCO (RJSF-J2-EP-05 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#b45309', fonce: '#78350f', fond: '#fffbeb', trait: '#fde68a' },
  schemas: ['../rjsf-j2-ep-05/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-05 (Sous-module `mco/` de `exp` + middleware Pool N2 `#1` `ops-mco` — Jambe 2)'],
    ['Trigramme SQL / JS', '`EP_MCO_*` (`"Operations"`) · `ep_mco_*` (`mco/index.mjs`, `demandes-mco-v2.mjs`) + `ops-mco`'],
    ['Calculs & Verrou SQL', '`epMcoEtat` (`EP_res_MCO_etat`, `FUNC_EP_MCO_etat`) · `FUNC_EP_MCO_cle_verrou` (`pg_try_advisory_lock`)'],
    ['6 Tables `"Operations"`', '`EP_MCO_nights` (`emn`), `backups` (`emb`), `rituals` (`emr`), `secret_rotations` (`ems`), `tasks` (`mco`), `runs` (`run`)'],
    ['Contrats CHUB', '9 demandes `CHUB.EXP.MCO.*` + 8 demandes ordonnanceur `CHUB.OPS.MCO.*` (+ 2 supervision live)'],
    ['Interfaces MPV', '`/exploitation/mco` (`exp-mco.page.ts` · `OUT-MCO-01`) et `/programme/exploitation` (`OUT-MCO-03`)'],
    ['Version & Date', '0.1 · 29 décembre 2026 (`base de travail intermédiaire v0.1`, Jambe 2)'],
  ],
  objet: 'Cette fiche décrit l’outil **EP-MCO**, colonne vertébrale du Maintien en Condition Opérationnelle sur la Jambe 2 (`OUT-MCO-01` et `OUT-MCO-03`). Il combine le suivi applicatif des nuits (`api/data/nuit.json`), des sauvegardes 3-2-1, du RPO effectif, des rituels périodiques et des rotations de secrets zéro-stockage (double-secret 14 j), avec l’ordonnanceur MCO autonome du Pool N2 `#1` (`ops-mco`) protégé par verrou consultatif PostgreSQL 17 (`FUNC_EP_MCO_cle_verrou`), exécution sur liste blanche fermée de 7 commandes et escalade automatique vers `EP_TCK_tickets` en cas d’échec (`autoOpenTicketOnFail`).',
  public: 'Aux exploitants MCO, responsables continuité PRA/PCA, administrateurs sécurité gérant les rotations de secrets, développeurs Pool N2 `#1` et agents IA supervisant la santé nocturne.',
  perimetre: [
    ['Nuits & Règle 3-2-1', 'Synchro `api/data/nuit.json`, conformité SQL `local` + externe chiffré + `verifiedRestore`, RPO effectif et taux de réussite 30 j'],
    ['Rituels & Zéro-Secret', '6 rituels `RIT-01..06`, rotations `EP_MCO_secret_rotations` sans jamais stocker de valeur secrète et clôture double-secret 14 j'],
    ['Ordonnanceur PG 17', 'Verrou distribué `pg_try_advisory_lock` (`FUNC_EP_MCO_cle_verrou`), liste blanche fermée (`7` commandes `execFile`) et cycle Cron'],
    ['Escalade, Pivot & `2IAM`', 'Ouverture automatique ticket `EP_TCK_tickets` (`autoOpenTicketOnFail`), remontée `EP_OUT_tool_states` (`mco-sync`), `2IAM` et clés `PF-*`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Rédaction initiale de la fiche outil `RJSF-J2-EP-05` basée sur `exp/mco/`, `demandes-mco-v2.mjs`, `ops-mco/`, `exp-moteur2.sql` et `ops-n2-moteur2.sql`.'],
  ],
  lies: [
    ['RJSF-J2-EP-02', 'Outil `EP-EXP` — Socle, Parc d’Instances & Manifestes `forecast-instance.yaml` (v0.1)'],
    ['RJSF-J2-EP-03', 'Outil `EP-INS` — Installation, Déploiement, Topologie 4 schémas & Contrôles de réception (v0.1)'],
    ['RJSF-J2-EP-04', 'Outil `EP-DST` — Catalogue, Compatibilité SQL & Distribution d’Applications N3 (v0.1)'],
    ['OUT-MCO-01 / OUT-MCO-03', 'Spécifications opérationnelles MCO Nuits/3-2-1/Rituels et Ordonnanceur MCO, Tickets & KB'],
    ['RJSF-ST-03', 'GIAM dans le Code, Pré-structuration `2IAM` (`2M_*`) & Table de Mapping `PF-* ↔ 2IAM`'],
  ],
  couverture: () => coverEp05(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Architecture Duale N3/N2 et Modèle des 6 Tables EP_MCO_*',
      texte: 'La complémentarité entre le sous-module N3 exp/mco et le middleware Pool N2 #1 ops-mco, le modèle des 6 tables Operations et la discipline zéro-stockage de secrets.',
      chapitres: ['01-mission-et-ancrage-jambe2', '02-modele-donnees-et-objets-js'],
    },
    {
      rang: 'II',
      titre: 'Calculs SQL, Ordonnanceur Verrouillé PG 17, MPV et Pivot',
      texte: 'Les contrats `CHUB.EXP.MCO.*` et `CHUB.OPS.MCO.*`, la fonction `FUNC_EP_MCO_etat`, le verrou `pg_try_advisory_lock`, la liste blanche `execFile`, l’escalade ticket `EP_TCK_tickets` et le mapping pivot / `2IAM` / `PF-*`.',
      chapitres: ['03-contrats-chub-calculs-sql-et-mpv', '04-flux-pivot-2iam-et-cles-pivots'],
    },
  ],
};
