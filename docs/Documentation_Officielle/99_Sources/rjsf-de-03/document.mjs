// RJSF-DE-03 · Spécification des Échanges Pilotage Programme ↔ Familles d'Outils & Hiérarchie des Middlewares N2 (v1.0).
// Document maître normatif d'entrée pour gouverner le bassin N2 de la Jambe 2 (Plateforme Forecast d'exploitation) :
//   - Partitionnement bipolaire : Pool N2 #1 de l'Orchestrateur Pilotage Programme vs Familles d'outils fournisseurs ;
//   - Règle stricte de l'unique module N2 transverse obligatoire par famille (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`)
//     portant 100 % des écritures vers la table de communication pivot `EP_OUT_tool_states` ;
//   - Contrat canonique `RJSF-TOOL-EXCHANGE-1.0` (7 blocs + 48 champs spécialisés `familyMetrics` sur les 5 familles),
//     mode simulation et protocole de bascule `simule → reel`.
import { bassinN2PivotCover } from './schemas-de03.mjs';

const repere = (...avant) => () => bassinN2PivotCover({ clair: true, avant: avant.length ? avant : null });

export default {
  cle: 'rjsf-de-03',
  dossier: '02_Architecture/3_Plateforme_Forecast_Exploitation',
  fichier: 'RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification',
  serie: 'RJS Forecast · Documentation d’exploitation',
  reference: 'RJSF-DE-03',
  genre: 'Spécification normative — Échanges Pilotage & Bassin N2 Jambe 2',
  titre: 'Échanges & Bassin N2',
  tailleTitre: 44,
  sousTitre: 'Spécification des échanges bidirectionnels entre l’outil maître de Pilotage du Programme et les familles d’outils d’exploitation, via un unique module N2 transverse obligatoire par famille et la table de communication pivot EP_OUT_tool_states.',
  courant: 'Échanges & Bassin N2 · RJSF-DE-03',
  version: '1.2',
  etat: 'spécification normative de référence (1 outil = 1 N3 · groupes M_app_groups · porte d’entrée N2)',
  date: '30 décembre 2026',
  couleurs: { a: '#3730a3', fonce: '#0f2942', fond: '#eef2ff', trait: '#c7d2fe' },
  schemas: ['schemas-de03.mjs'],
  identite: [
    ['Référence', 'RJSF-DE-03'],
    ['Titre', 'Spécification des Échanges Pilotage Programme ↔ Familles d’Outils & Hiérarchie des Middlewares N2 (Jambe 2)'],
    ['Version', '1.1, spécification normative d’entrée (1 outil = 1 N3 + 5 groupes `M_app_groups` + 1 N2 transverse `*-sync` par famille)'],
    ['Date', '28 décembre 2026'],
    ['Responsable', 'Roosevelt JEAN-SIMON'],
    ['Rédaction', 'Équipe RJS Forecast (avec assistance IA), alignée sur le code livré et vérifié PG 17 (`ops-etats-outils`, `Pool N2 #1 v1.1.0`, `RJSF-TOOL-EXCHANGE-1.0`, 47/47 tests PASS)'],
    ['Destination', 'Atelier `docs/Documentation_Exploitation/` — spécification pivot destinée à entrer dans `docs/Documentation_Officielle/` à maturité V1'],
  ],
  objet: 'Cette spécification formalise l’ensemble des échanges bidirectionnels entre l’application **N3 maîtresse de Pilotage du Programme** (`Pilotage_Programme_Core`, constituée par les `5` middlewares du **Pool N2 #1**) et les **cinq familles d’outils fournisseurs** de la Plateforme Forecast d’exploitation (Jambe 2). Pour maîtriser durablement la complexité d’un bassin N2 amené à dépasser la vingtaine de modules, elle instaure une **hiérarchie stricte** : chaque famille d’outils d’exploitation dispose d’**un seul et unique module N2 `transverse` obligatoire** (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) qui agrège les sorties de tous les modules N2 `metier` de sa famille, porte les écritures normalisées dans la **table de communication pivot `EP_OUT_tool_states`** (gérée en propriété exclusive P2 par `ops-etats-outils`) et redescend les directives du Programme vers sa famille.',
  public: 'À la direction technique (Roosevelt JEAN-SIMON), aux architectes socle, aux développeurs et aux assistants IA chargés de concevoir, spécifier et coder les modules N2 transverses et métier de chaque famille d’outils d’exploitation sur la Jambe 2.',
  perimetre: [
    ['Versant Orchestrateur (Maître)', 'Le **Pool N2 #1** (`5` middlewares : `ops-etats-outils` + `ops-savoir` transverses ; `ops-gouvernance`, `ops-tickets`, `ops-mco` métier), socle exclusif de l’application N3 `Pilotage_Programme_Core` (`85` demandes `CHUB.OPS.*`)'],
    ['Zone d’échange pivot', '**3 tables** dans `"Operations"` : `EP_OUT_tool_states` (`7` blocs fonctionnels), `EP_OUT_tool_capabilities` (capacités N2 fines) et `EP_OUT_tool_state_history` (journal d’échanges), cycle de vie verrouillé `M_transitions` (`SQLSTATE 23514`) + `3` fonctions SQL 360°'],
    ['Versant Familles (Fournisseurs)', '**5 familles** (`pilotage_programme`, `maintenance`, `mco`, `supervision`, `metier`), régies par la règle d’**un unique module N2 `transverse` obligatoire par famille** fédérant ses modules N2 `metier` (`14` fournisseurs attendus)'],
    ['Contrat d’échange canonique', '`RJSF-TOOL-EXCHANGE-1.0` (`shared/produit/contrat-echange-outils.mjs`) : tronc commun universel + **`48` champs typés `familyMetrics`** validés + mode simulation (`simule`) et bascule automatique non destructive vers le mode réel (`reel`)'],
  ],
  historique: [
    ['1.0', '28 décembre 2026', 'Spécification normative initiale alignée sur l’implémentation live du Pivot 360° `ops-etats-outils`, du contrat `RJSF-TOOL-EXCHANGE-1.0` (`48` champs `familyMetrics`), des `16` demandes `CHUB.OPS.ETATS_OUTILS.*` et de la règle d’unicité du module N2 transverse par famille'],
    ['1.1', '28 décembre 2026', 'Intégration de la granularité **1 outil d’exploitation = 1 application N3 dédiée**, regroupée fonctionnellement par famille via les **5 groupes `M_app_groups`** (`grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`) et les appels signés inter-N3 (`m_services_apps.mjs`), plus critère de certification `N3-G1` et alignement sur `RJSF-DA-00` et `RJSF-DA-02`'],
  ],
  lies: [
    ['RJSF-DA-00', 'Plateforme Forecast Globale — Document Chapeau démonstratif (Jambe 1 + Jambe 2, v1.0)'],
    ['RJSF-DA-02', 'Plateforme Forecast d’Exploitation — Bible d’architecture Jambe 2 (v1.0)'],
    ['RJSF-DA-01', 'Plateforme Forecast, Dossier d’architecture — Bible Jambe 1 nue & démos (v1.1 officielle)'],
    ['RJSF-DE-01', 'Plateforme Forecast, Dossier d’architecture — Plateforme nue bi-jambe (v0.7)'],
    ['RJSF-DE-02', 'Jambe 2 Autonome — Architecture temporaire sans Jambe 1 & Raccrochage JSON (v0.1)'],
    ['RJSF-MR-01', 'Moteur du site, Manuel de référence — `M_` 3.0.0, principes P1–P6 et `m_shell` (v1.1 officielle)'],
    ['RJSF-MR-02', 'Moteur de Financement, Manuel de référence — `F_` 1.0.0 partagé (v1.1 officielle)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (PF-J2A-0001..PF-J2A-0908, PF-J2N-0001..PF-J2N-1055, PF-J2S-0001..PF-J2S-1093, PF-J2M-0001..PF-J2M-1978)'],
  ],
  couverture: () => bassinN2PivotCover(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Gouvernance du bassin N2',
      texte: `Pourquoi le bassin N2 de la Jambe 2 doit être strictement scindé entre les 5 modules N2 du Pilotage Programme et les familles d’outils fournisseurs, chacune dotée d’un unique module N2 transverse obligatoire de synchronisation.`,
      dessin: repere('pilotage', 'pivot', 'syncs'),
      chapitres: ['01-modele-maitre-fournisseurs-et-bassin-n2', '02-pool-n2-pilotage-orchestrateur'],
    },
    {
      rang: 'II',
      titre: 'Table pivot et contrat d’échange',
      texte: `Anatomie complète de la zone d’échange centrale EP_OUT_tool_states (et de ses tables satellites), cinématique des flux bidirectionnels montants et descendants, RBAC, mode simulation et bascule transparente vers le réel.`,
      dessin: repere('pivot', 'pilotage'),
      chapitres: ['03-table-communication-et-modele-pivot', '04-flux-bidirectionnels-simulation-et-bascule'],
    },
    {
      rang: 'III',
      titre: 'Transverses uniques et cinq familles',
      texte: `Gabarit normatif du module N2 transverse unique par famille et spécification exhaustive des 5 familles d’outils, de leurs 14 modules N2 fournisseurs attendus et des 48 champs spécialisés familyMetrics.`,
      dessin: repere('syncs', 'metiers', 'pivot'),
      chapitres: ['05-regles-universelles-n2-transverse-famille', '06-contrats-familles-0-1-2', '07-contrats-familles-3-4'],
    },
    {
      rang: 'IV',
      titre: 'Construction et certification N2',
      texte: `Feuille de route ordonnée de réalisation des synchroniseurs de famille et des modules N2 métier, protocole de branchement en six étapes et porte de certification avant passage en données réelles.`,
      dessin: repere('pilotage', 'pivot', 'syncs', 'metiers'),
      chapitres: ['08-cadre-creation-verification-futurs-n2'],
    },
    {
      titre: 'Annexes',
      annexes: true,
      texte: `Dictionnaire normatif complet des 48 champs familyMetrics, référence des 16 demandes CHUB du pivot, table des figures et index des pièces.`,
      chapitres: ['A-catalogue-48-champs-family-metrics', 'B-catalogue-16-demandes-chub-pivot', 'C-figures', 'D-index'],
    },
  ],
};
