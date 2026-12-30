// GIAM-FC-01 · GIAM Forecast — 1ère méthode d'architecture SI pour DSI issue de GIAM V6 (v0.1 · 98_Travail).
import { coverGiamFc } from './schemas.mjs';

export default {
  cle: 'giam-fc-01',
  dossier: '98_Travail/GIAM_Forecast',
  fichier: 'GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1',
  serie: 'RJS Méthodes & Technologies · Atelier 98_Travail (Promotion → 01_Methodes_et_Technologies)',
  reference: 'GIAM-FC-01',
  genre: 'Méthode d’architecture SI pour DSI — Premier héritage GIAM V6',
  titre: 'GIAM Forecast',
  tailleTitre: 46,
  sousTitre: 'Première méthode d’architecture issue de GIAM V6 appliquée aux Systèmes d’Information de DSI : Table des 12 Lois, nettoyage et nommage canonique de tous les concepts, discipline Living Mirror, double évaluation (Conformité CI vs Autorité du Réel) et incarnation dans RJS Forecast V2.0.',
  courant: 'GIAM Forecast · Méthode SI DSI (GIAM-FC-01 v0.1)',
  version: '0.1',
  etat: 'version de travail (98_Travail · maturation avant promotion v1.0)',
  date: '30 décembre 2026',
  couleurs: { a: '#1e3a8a', fonce: '#0f172a', fond: '#eef2ff', trait: '#93c5fd' },
  schemas: ['../giam-fc-01/schemas.mjs'],
  identite: [
    ['Référence', 'GIAM-FC-01'],
    ['Titre', 'GIAM Forecast — Méthode d’Architecture des Systèmes d’Information de DSI'],
    ['Filiation', 'Manuel de Premier Héritage (**Niveau 3**) issu du manuel de base **GIAM V6** (23 déc. 2026) ; première incarnation concrète (**Niveau 4**) : **RJS Forecast V2.0**'],
    ['Destination cible', '`98_Travail/GIAM_Forecast/` (en v0.1) → promotion future vers `01_Methodes_et_Technologies/1_GIAM_Forecast/` (en v1.0)'],
    ['Version', '0.1 (document de travail complet soumis à épreuve terrain)'],
    ['Date', '30 décembre 2026'],
    ['Auteur', 'Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document fonde **`GIAM Forecast`**, la première méthode d’architecture complète issue de **GIAM V6** dédiée aux **Systèmes d’Information (SI) de DSI**. Il fait entrer dans un cadre unique, nommé et transmissible l’ensemble des concepts auparavant dispersés dans la construction de RJS Forecast, en les ordonnant selon les **12 principes de GIAM V6**, le **Juste Niveau de Précision**, les **3 Faces**, la **Loi de Distance**, les **4 contrôles du *Living Mirror*** et la distinction cardinale entre **Conformité CI** et **Autorité du Réel**.',
  public: 'Aux Directions des Systèmes d’Information (DSI), architectes d’entreprise et logiciels, consultants (`Consultant 360`), équipes développant sur RJS Forecast et chercheurs évaluant l’application empirique de GIAM V6.',
  perimetre: [
    ['Cadre GIAM V6 (`Frame`)', 'Positionnement bidirectionnel entre GIAM V6 (Niveaux 1–2), `GIAM Forecast` (Niveau 3) et RJS Forecast V2.0 (Niveau 4), structuré selon le gabarit `E.2`–`E.3`'],
    ['Table des 12 Lois', 'Unification complète de tous les invariants de plateforme SI en 4 axes × 3 lois alignées sur GIAM V6'],
    ['Nommage canonique', 'Table de traduction et de nettoyage conceptuel éliminant tout jargon dispersé (`P1`–`P6`, `Frontière #1`, `Porte #2`, `Poupées Russes`, `Bi-CHUB`, `Cellules`, `Forge`, `2IAM`)'],
    ['Double Évaluation', 'Séparation stricte entre Conformité mécanique (portes CI + Living Mirror `D.5`) et Validation par le Réel (`G.1`–`G.5`), et critères de promotion v0.1 → v1.0'],
  ],
  historique: [
    ['0.1', '30 décembre 2026', 'Création initiale (28 déc.) puis alignement V2.0 live (30 déc.) : `3` moteurs (`M_`, `F_` `:3440`, `2M_` `:3430`) sur Pivot `rjs-moteur-autonome-v1`, Financement détaché J2 (Option 3A), `EP_OUT_tool_states`, retrait Bassine/Modes `2IAM` v2.0.0 et porte active `controle:moteur2iam`'],
  ],
  lies: [
    ['GIAM V6', 'Manuel de base général (*Complete GIAM Documentation — v6*, 35 p., 23 déc. 2026 — racine Niveaux 1–2)'],
    ['RJSF-DA-00', 'Document Chapeau de l’incarnation concrète RJS Forecast V2.0 (`02_Architecture/`, v1.1)'],
    ['2IAM-01 / 2IAM-FC-01', 'Technologie autonome `2IAM` & spécialisation `2IAM Forecast` (`98_Travail/2IAM/`, v0.2)'],
    ['RJSF-DEV-01', 'Usine de construction `Forge Forecast` appliquant les moules vivants `GIAM Forecast` (`98_Travail/Forge_Forecast/`, v0.1)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IFS-0001..PF-IFS-1410, PF-CHC-0001..PF-CHC-0099, PF-J1S-0001..PF-J1S-0803, PF-J2N-0001..PF-J2N-1006, …)'],
  ],
  couverture: () => coverGiamFc(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Cadre GIAM V6 et Table des 12 Lois',
      texte: 'Comment GIAM V6 engendre la méthode SI DSI GIAM Forecast par mouvement bidirectionnel, et comment tous les invariants de la plateforme se rassemblent en douze lois cohérentes.',
      chapitres: ['01-cadre-giam-v6-et-mouvement-bidirectionnel', '02-table-des-12-lois-giam-forecast'],
    },
    {
      rang: 'II',
      titre: 'Nommage canonique, discipline et évaluation',
      texte: 'Dictionnaire de nettoyage conceptuel de tous les termes Forecast, protocole Living Mirror en 4 contrôles, continuité des intermédiaires et double évaluation (Conformité CI vs Autorité du Réel).',
      chapitres: ['03-table-nettoyage-et-nommage-canonique', '04-living-mirror-double-evaluation-et-promotion'],
    },
  ],
};
