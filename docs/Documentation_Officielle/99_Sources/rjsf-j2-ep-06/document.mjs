// RJSF-J2-EP-06 · Fiche Outil d'Exploitation EP_INC — Incidents, 12 Runbooks I-01..I-12 & Game Day (v0.1, Jambe 2).
import { coverEpInc } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-06',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-06_Outil-EP-INC_Incidents-12-Runbooks-et-GameDay_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Fiches Outils',
  reference: 'RJSF-J2-EP-06',
  genre: 'Fiche Outil d’Exploitation — Trigramme EP_INC (Famille 2 · MCO)',
  titre: 'EP_INC : Incidents & Runbooks',
  tailleTitre: 34,
  sousTitre: '12 runbooks I-01..I-12, cycle M_transitions, mode Game Day (isDrill), MTTR SQL, post-mortem Markdown et capitalisation KB / Programme.',
  courant: 'Fiche Outil EP_INC · Incidents, 12 Runbooks & Game Day (RJSF-J2-EP-06 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#b91c1c', fonce: '#450a0a', fond: '#fef2f2', trait: '#fca5a5' },
  schemas: ['../rjsf-j2-ep-06/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-06 (Code catalogue : `OUT-MCO-02` · Trigramme : `EP_INC`)'],
    ['Famille', 'Famille 2 — Maintien en Condition Opérationnelle (`mco`)'],
    ['Route UI', '`/exploitation/incidents` (application N3 `exp` · Suite Exploitation)'],
    ['Trigramme SQL / JS', '`EP_INC_*` / `ep_inc_*` · Lecture nommée `epIncStatistiques` (`FUNC_EP_INC_statistiques`)'],
    ['Tables `"Operations"`', '`EP_INC_runbooks` (`eir`), `EP_INC_tickets` (`eit`) + vue unifiée `FUNC_EP_TCK_incidents_unifies`'],
    ['Préfixe CHUB', '`CHUB.EXP.INCIDENTS.*` (8 demandes sur CHUB #2, port 3420)'],
    ['Version', '0.1 — base de travail intermédiaire Jambe 2'],
    ['Date', '29 décembre 2026'],
  ],
  objet: 'Cette fiche documente l’outil opérationnel **`EP_INC`** (`OUT-MCO-02`) de la Suite Exploitation sur Jambe 2. Il industrialise la gestion de crise et l’entraînement PRA autour d’un catalogue figé de **12 runbooks `I-01..I-12`**, d’un cycle de vie verrouillé en base PostgreSQL 17, du calcul SQL pur du MTTR et de la couverture runbooks, de l’export post-mortem Markdown et de la capitalisation 1-clic vers la Base de Connaissance et les preuves Programme.',
  public: 'Aux exploitants MCO, responsables d’astreinte, architectes Jambe 2, développeurs N2/N3 et agents IA qui diagnostiquent des pannes, mènent des exercices Game Day ou capitalisent les retours d’expérience.',
  perimetre: [
    ['Catalogue 12 Runbooks', 'Table `EP_INC_runbooks` (`eir`), 12 fiches `I-01..I-12` (`P1|P2|P3`), commandes de diagnostic et 4 étapes de remédiation structurées'],
    ['Incidents & Game Day', 'Table `EP_INC_tickets` (`eit`), drapeau `isDrill`, transitions verrouillées `M_transitions` (`SQLSTATE 23514`), suivi `completedSteps`'],
    ['Statistiques & Vue Unifiée', 'Procédure SQL `FUNC_EP_INC_statistiques` (`epIncStatistiques`) + pont bidirectionnel `FUNC_EP_TCK_incidents_unifies` avec `EP_TCK_tickets`'],
    ['Post-mortem & Passerelles', 'Export Markdown `rjs-forecast-postmortem/1.0`, capitalisation 1-clic `PRG_kb_articles` (`ops-savoir`) et preuve terrain `PRG_evidences` (`ops-gouvernance`)'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création de la fiche d’outil d’exploitation `RJSF-J2-EP-06` (Jambe 2 · v0.1), alignée sur `api/src/modules/exp/incidents/index.mjs`, `demandes-mco-v2.mjs` et `exp-moteur2.sql`'],
  ],
  lies: [
    ['RJSF-J2-EP-00', 'Vue d’ensemble de la Suite d’Outils d’Exploitation Jambe 2 (`EP_<TRIG>_*`, v0.1)'],
    ['RJSF-J2-EP-01 / EP-02', 'Outils Programme (`PRG_*`) & Ticketing (`EP_TCK_*`) — destinations de capitalisation KB, preuves et synchronisation `TCK ↔ INC`'],
    ['RJSF-J2-EP-07', 'Outil `EP_SUP` — source d’escalade idempotente Alerte → Incident (`linkedTicketId`)'],
    ['RJSF-J2-EP-09', 'Outil `EP_OUT` & `EP_NTF` — Pivot 360° (`familyMetrics` MCO) et recherche fédérée `Cmd+K`'],
    ['RJSF-J2-EP-10', 'Outil `EP_FRG` — Forge Forecast pour l’extraction V3 en ligne N2 `mco-incidents-runbooks`'],
  ],
  couverture: () => coverEpInc(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'EP_INC et les 12 runbooks',
      texte: 'Comment l’outil EP_INC structure la réponse à incident autour de 12 runbooks éprouvés, verrouille chaque transition d’état dans PostgreSQL 17 et calcule MTTR et couverture sans aucun calcul JavaScript.',
      chapitres: ['01-vocation-et-catalogue-12-runbooks', '02-cycle-de-vie-gameday-et-mttr-sql'],
    },
    {
      rang: 'II',
      titre: 'Post-mortem, KB et V3',
      texte: 'Comment chaque incident réel ou exercice Game Day se transforme en connaissance durable, en preuve de promotion et en indicateur consolidé dans le Pivot 360°, jusqu’à la trajectoire V3.',
      chapitres: ['03-postmortem-capitalisation-kb-et-programme', '04-contrats-chub-exploitation-et-trajectoire-v3'],
    },
  ],
};
