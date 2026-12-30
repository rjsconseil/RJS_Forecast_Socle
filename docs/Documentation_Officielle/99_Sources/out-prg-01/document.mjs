// OUT-PRG-01 · Spécification de l'outil maître de la Famille 0 : Pilotage Programme, Gouvernance & Portail des Outils (v2.0).
import { coverOutPrg } from './schemas.mjs';

export default {
  cle: 'out-prg-01',
  dossier: '03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme',
  fichier: 'OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0',
  serie: 'RJS Forecast · Référentiel des Outils · Famille 0',
  reference: 'OUT-PRG-01',
  genre: 'Spécification d’outil opérationnel — Famille 0 (Pilotage Programme)',
  titre: 'Pilotage Programme',
  tailleTitre: 44,
  sousTitre: 'Outil maître de la Jambe 2 (PRG-00) : gouvernance des programmes, projets, tâches Kanban/Gantt, livrables, porte de promotion, tickets & KB, zone d’échange pivot 360° et portail unifié des 4 familles d’outils.',
  courant: 'Outil Maître Pilotage Programme · OUT-PRG-01 v2.0',
  version: '2.0',
  etat: 'spécification opérationnelle V2.0 (Jambe 2)',
  date: '28 décembre 2026',
  couleurs: { a: '#4338ca', fonce: '#1e1b4b', fond: '#eef2ff', trait: '#c7d2fe' },
  schemas: ['schemas.mjs'],
  identite: [
    ['Référence', 'OUT-PRG-01 (Code application N3 : `programme` · `PRG-00`)'],
    ['Famille', 'Famille 0 — `0_Pilotage_Programme` (Orchestrateur maître des familles 1, 2, 3 et 4)'],
    ['Route UI', '`/programme` (habitacle `Cadre 1` MPV, volet gauche, rail d’outils droit, 8 vues principales)'],
    ['Moteur & Schémas', 'Moteur `#2` (`CHUB #2`, schémas `"Program"` + `"Operations"`, accès symétrique `j2::` à `"Financement"`)'],
    ['Préfixe CHUB', '`CHUB.PRG.*` (`63` demandes N3) + `CHUB.OPS.*` (`85` demandes Pool N2 #1)'],
    ['Version', '2.0 (livrée avec Plateforme RJS Forecast V2.0)'],
    ['Date', '28 décembre 2026'],
  ],
  objet: 'Cette spécification formalise l’outil maître **OUT-PRG-01 (`Pilotage Programme & Portail des Outils`)**, premier produit de la **Famille 0** sur la Jambe 2. Il complète les 9 fiches spécialisées des Familles 1 (`Maintenance`), 2 (`MCO`) et 3 (`Supervision`) afin d’offrir une couverture exhaustive des 4 familles opérationnelles.',
  public: 'Aux chefs de programme, architectes, administrateurs d’exploitation, développeurs N2/N3 et agents IA qui pilotent le cycle de vie des livrables, des outils et des incidents de la plateforme RJS Forecast.',
  perimetre: [
    ['Gouvernance & Projet', 'Programmes (`actif → cloture → archive`), projets, jalons, tâches (Kanban + Gantt SQL), charge, risques, lacunes, décisions ADR (`remplacee`) et export comité'],
    ['Porte de Promotion', '8 critères bloquants `C1..C8`, synchronisation SHA-256 disque (`corpus-sync`), pièces justificatives et passage `98_Travail` → corpus officiel'],
    ['Zone d’échange 360°', 'Table pivot `EXP_tool_states` + capacités `EXP_tool_capabilities` alimentées par les 4 `*-sync` (1 unique par famille), 48 `familyMetrics`, directives et simulateur'],
    ['Tickets, KB & Portail', 'Gestion bout-en-bout des bugs/incidents (`RJSF-OPS-EVENT`), capitalisation Base de Connaissance (révisions/diff/restauration), RBAC fin et portail de lancement des outils'],
  ],
  historique: [
    ['2.0', '28 décembre 2026', 'Création de la fiche officielle `OUT-PRG-01` v2.0 dans `03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/`, alignée sur le Pool N2 #1 complet, `RJSF-DA-02` et la livraison Bi-CHUB V2.0'],
  ],
  lies: [
    ['RJSF-DA-02', 'Bible d’architecture de la Jambe 2 — Plateforme Forecast d’Exploitation (v1.1)'],
    ['RJSF-DE-03', 'Spécification des échanges Pilotage ↔ Middlewares N2 & 48 `familyMetrics` (v1.1)'],
    ['RJSF-OT-00', 'Catalogue Général des Outils Forecast (`00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf`)'],
    ['OUT-MNT/MCO/SUP', 'Les 9 fiches spécialisées des Familles 1 (`Maintenance`), 2 (`MCO`) et 3 (`Supervision`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-IF1-0001..PF-IF1-0051, PF-J2A-0001..PF-J2A-0907, PF-J2N-0001..PF-J2N-1006, PF-J2M-0001..PF-J2M-1977)'],
  ],
  couverture: () => coverOutPrg(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Vocation, périmètre et architecture',
      texte: 'Pourquoi l’outil maître de la Famille 0 est le poste de commandement unique de la Jambe 2, comment il s’appuie sur le Pool N2 #1 et comment il reste strictement séparé de la Jambe 1.',
      chapitres: ['01-vocation-et-architecture', '02-fonctionnalites-et-contrats', '03-portail-pivot-et-exploitation'],
    },
  ],
};
