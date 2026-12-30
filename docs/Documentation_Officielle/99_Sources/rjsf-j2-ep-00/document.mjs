// RJSF-J2-EP-00 · Outil de Gestion du Programme & Ticketing Unifié de la Jambe 2 (v0.1).
import { coverJ2Ep00 } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-00',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/0_Programme_et_Ticketing',
  fichier: 'RJSF-J2-EP-00_Outil-Gestion-Programme-et-Ticketing_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Suite d’Outils',
  reference: 'RJSF-J2-EP-00',
  genre: 'Spécification de l’Outil Maître — Famille 0 (Programme & Ticketing)',
  titre: 'Programme & Ticketing',
  tailleTitre: 36,
  sousTitre: 'Outil maître PRG-00 (`PRG_*`, exclu de `EP_`) et futur centre de ticketing unifié de la Jambe 2 (`EP_TCK_*`) : 15 tables, Pool N2 #1, boucle Auto-Ticketing IA/2IAM et zone d’échange Pivot 360°.',
  courant: 'Outil Gestion Programme & Ticketing · RJSF-J2-EP-00 v0.1',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2 · 04_Forecast_Exploitation_v0.1)',
  date: '29 décembre 2026',
  couleurs: { a: '#4338ca', fonce: '#1e1b4b', fond: '#eef2ff', trait: '#c7d2fe' },
  schemas: ['../rjsf-j2-ep-00/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-00 (Outil N3 `programme` · code catalogue `PRG-00`)'],
    ['Position', 'Famille 0 (`0_Programme_et_Ticketing/`) de la Suite d’Outils d’Exploitation — base intermédiaire **v0.1** Jambe 2'],
    ['Préfixes SQL / JS', '**`PRG_*`** dans `"Program"` (volontairement exclu du préfixe `EP_`) + **`EP_TCK_*`**, **`EP_OUT_*`**, **`EP_MCO_*`**, **`EP_NTF_*`** dans `"Operations"`'],
    ['Route & Habitacle', '`/programme` (Cadre 1 MPV `suite-cadre`, navigation gauche, rail d’outils droit, 8 vues opérationnelles)'],
    ['Goulet & Contrats', '`CHUB #2` (port `3420`, SSO zéro-secret) · `63` demandes `CHUB.PRG.*` + `85` demandes Pool N2 #1 `CHUB.OPS.*` (`148` demandes)'],
    ['Moteurs rattachés', 'Moteur du site `#2` (`"Program"` + `"Operations"`) + accès symétrique `j2::` à l’unique Moteur de Financement `F_`'],
    ['Version & Date', 'Version `0.1` · 29 décembre 2026 · Responsable : Roosevelt JEAN-SIMON'],
  ],
  objet: 'Ce document maître spécifie l’**Outil de Gestion du Programme (`PRG_*` — volontairement exclu de l’espace `EP_`)** ainsi que sa vocation d’**Outil de Ticketing unifié de la Jambe 2 (`EP_TCK_tickets`, `EP_TCK_events`)**. Il consolide son architecture N3 mince adossée au Pool N2 #1, l’intégralité de ses **15 tables `PRG_*`** et de ses tables `"Operations"`, sa **boucle Auto-Ticketing IA / `2IAM` (`RJSF-OPS-EVENT v1.0` et piston `2M_EXT_E_opsEvent`)**, sa **zone d’échange Pivot 360° (`EP_OUT_tool_states`, 48 `familyMetrics`)** et son ancrage dans la symétrie Bi-Jambe.',
  public: 'À Roosevelt JEAN-SIMON, aux chefs de programme, architectes plateforme, exploitants MCO/SRE, développeurs N2/N3 et agents IA (`2IAM`) qui pilotent les programmes, les livrables, les tickets et la cohérence opérationnelle de la Jambe 2.',
  perimetre: [
    ['Architecture N3 & Pool N2 #1', 'Façade N3 `programme` (`63 CHUB.PRG.*`) adossée aux 5 middlewares du Pool N2 #1 (`ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco` — `85 CHUB.OPS.*`)'],
    ['Modèle `PRG_*` & Gouvernance', '15 tables `"Program"."PRG_*"`, 11 procédures SQL `FUNC_PRG_*`, Gantt/charge, risques brut/résiduel 5×5, Porte de Promotion bloquante 8/8 (`C1..C8`), ADR `remplacee`, KB versionnée et RBAC 5 rôles'],
    ['Ticketing & Auto-Ticketing IA', 'Tables `EP_TCK_tickets` / `EP_TCK_events`, protocole `RJSF-OPS-EVENT v1.0` (`CHUB.OPS.EMETTRE`), piston `2M_EXT_E_opsEvent`, SLA `P1–P4` (`EP_res_TCK_sla`), unification `EP_TCK_tickets ↔ EP_INC_tickets` et capitalisation KB 1-clic'],
    ['Pivot 360°, Portail & Symétrie', 'Zone d’échange `EP_OUT_tool_states` / `EP_OUT_tool_capabilities` / `EP_OUT_tool_state_history`, 48 `familyMetrics`, directives descendantes, ordonnanceur MCO liste blanche (`execFile`) et Clés Pivots `PF-*`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création du document maître v0.1 `RJSF-J2-EP-00` dans `04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/0_Programme_et_Ticketing/`, intégrant le standard `EP_<TRIG>_*`, la vocation Ticketing unifié et la boucle Auto-Ticketing IA / `2IAM` (`2M_EXT_E_opsEvent`)'],
  ],
  lies: [
    ['RJSF-J2-EP-01', 'Suite d’Outils d’Exploitation — Architecture d’Ensemble, Standard `EP_<TRIG>_*` et Matrice des Flux (v0.1)'],
    ['RJSF-J2-EP-02..10', 'Les 9 fiches individuelles des outils spécialisés (Famille 1 Maintenance, Famille 2 MCO, Famille 3 Supervision)'],
    ['RJSF-J2-2M-01..04', 'Dossier complet de la Technologie `2IAM` et du Moteur autonome `2M_` (dont le piston `2M_EXT_E_opsEvent`)'],
    ['RJSF-ST-00..03', 'Dossier stratégique V2 → V3 (nommage, 7 paliers, GIAM/2IAM et table de mapping `PF-* ↔ 2IAM`)'],
    ['Clés Pivots `PF-*`', '00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx (`PF-IF1-*`, `PF-J2A-*`, `PF-J2N-*`, `PF-J2M-*`, `PF-J2S-*`)'],
  ],
  couverture: () => coverJ2Ep00(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Architecture Souveraine, Pool N2 #1 et Modèle de Données',
      texte: 'Comment l’outil maître de la Famille 0 combine pilotage de programme et ticketing unifié sur CHUB #2, sans duplication métier, en s’appuyant sur 15 tables `PRG_*` et le Pool N2 #1.',
      chapitres: ['01-vocation-architecture-et-pool-n2', '02-modele-15-tables-prg-et-operations'],
    },
    {
      rang: 'II',
      titre: 'Gouvernance Programme, Porte 8/8, Savoir et Sécurité RBAC',
      texte: 'La mécanique complète du cycle de vie des programmes, projets Gantt/Kanban, risques 5×5 brut et résiduel, porte de promotion bloquante C1..C8, arbitrages ADR, Base de Connaissance vivante et RBAC à 5 rôles.',
      chapitres: ['03-gouvernance-porte-promotion-kb-rbac'],
    },
    {
      rang: 'III',
      titre: 'Ticketing Unifié, Boucle IA/2IAM, Pivot 360° et Symétrie',
      texte: 'La boucle fermée d’auto-ticketing alimentée par les outils et par 2IAM, la zone d’échange Pivot 360° consolidant les 48 familyMetrics, le portail de commandement et la symétrie parfaite avec la Jambe 1.',
      chapitres: ['04-ticketing-unifie-et-boucle-auto-ticketing-ia', '05-zone-echange-pivot-360-et-portail', '06-symetrie-bi-jambe-securite-et-pivots-pf'],
    },
  ],
};
