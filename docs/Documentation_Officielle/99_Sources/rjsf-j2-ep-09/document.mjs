// RJSF-J2-EP-09 · Fiche Outil d'Exploitation EP_OUT & EP_NTF — Portail Pivot 360° & Notifications (v0.1, Jambe 2).
import { coverEpOutNtf } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-09',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-09_Outil-EP-OUT-NTF_Portail-Pivot-360-et-Notifications_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Fiches Outils',
  reference: 'RJSF-J2-EP-09',
  genre: 'Fiche Outil d’Exploitation — Trigrammes EP_OUT & EP_NTF (Transverses Pool N2 #1)',
  titre: 'EP_OUT & NTF : Pivot & Notifs',
  tailleTitre: 32,
  sousTitre: 'Contrat RJSF-TOOL-EXCHANGE v1.0, pivot 360°, règle 1 *-sync par famille, 48 familyMetrics, bascule simulé → réel, portail et alerting.',
  courant: 'Fiche Outil EP_OUT & EP_NTF · Pivot 360° & Notifications (RJSF-J2-EP-09 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#1d4ed8', fonce: '#1e3a8a', fond: '#eff6ff', trait: '#93c5fd' },
  schemas: ['../rjsf-j2-ep-09/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-09 (Trigrammes : `EP_OUT` & `EP_NTF` · Middlewares N2 : `ops-etats-outils` & `ops-savoir`)'],
    ['Famille', 'Transverses du Pool N2 `#1` — pivots communs aux 5 familles d’outils (`0` à `4`)'],
    ['Routes UI', '`/programme/portail`, barre globale `Cmd+K` et panneaux d’alerting externe'],
    ['Trigrammes SQL / JS', '`EP_OUT_*` / `ep_out_*` · `EP_NTF_*` / `ep_ntf_*`'],
    ['Lectures & Fonctions SQL', '`epOutSanteLive`, `epOutPivot`, `epOutAvancementFamilles`, `FUNC_EP_OUT_matrice_croisee_n2`, `FUNC_EP_SAV_recherche_globale`'],
    ['Tables `"Operations"`', '`EP_OUT_tools` (`tol`), `EP_OUT_tool_states` (`tst`), `EP_OUT_tool_capabilities` (`tcp`), `EP_OUT_tool_state_history` (`tse`), `EP_NTF_channels` (`ntc`), `EP_NTF_logs` (`ntl`)'],
    ['Préfixes CHUB', '`CHUB.OPS.ETATS_OUTILS.*` (16), `CHUB.OPS.OUTILS.*` (5), `CHUB.OPS.NOTIFICATIONS.*` (5), `CHUB.OPS.RECHERCHE.LIRE`'],
    ['Version', '0.1 — base de travail intermédiaire Jambe 2 · 29 décembre 2026'],
  ],
  objet: 'Cette fiche documente le couple d’outils transverses **`EP_OUT`** (Portail des Outils & Zone d’Échange Pivot 360°) et **`EP_NTF`** (Alerting & Notifications Externes) du Pool N2 `#1`. Ensemble, ils gouvernent le contrat canonique **`RJSF-TOOL-EXCHANGE v1.0`**, les **48 `familyMetrics`**, la règle stricte d’un unique transverse `*-sync` par famille, la bascule sans écrasement `simule → reel`, la météo live du Portail (`PortalCardContract`), la recherche fédérée `Cmd+K` et l’expédition sécurisée anti-SSRF vers cinq types de canaux.',
  public: 'Aux responsables Programme, architectes Jambe 2, développeurs des futurs modules N2 fournisseurs, exploitants MCO/SRE et agents IA qui synchronisent ou supervisent l’écosystème des outils Forecast.',
  perimetre: [
    ['Pivot 360° & Contrat', 'Tables `EP_OUT_tool_states` (`tst`), `EP_OUT_tool_capabilities` (`tcp`) et `EP_OUT_tool_state_history` (`tse`), contrat `RJSF-TOOL-EXCHANGE-1.0` (48 métriques)'],
    ['Cycle de vie & Bascule', '8 phases verrouillées `M_transitions`, mode conception (3 scénarios), bascule `simule → reel`, détection d’écart et matrice croisée N2'],
    ['Portail & Cmd+K', 'Table `EP_OUT_tools` (`tol`), météo `FUNC_EP_OUT_sante_live`, synchro SHA-256 disque et recherche `FUNC_EP_SAV_recherche_globale` sur 7 tables'],
    ['Notifications Externes', 'Tables `EP_NTF_channels` (`ntc`) et `EP_NTF_logs` (`ntl`), 5 canaux (`webhook`, `ntfy`, `slack`, `discord`, `email_spool`), anti-SSRF et signature HMAC'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création de la fiche d’outil d’exploitation `RJSF-J2-EP-09` (Jambe 2 · v0.1), alignée sur `ops-etats-outils/index.mjs`, `ops-savoir/index.mjs`, `contrat-echange-outils.mjs`, `notifications-dispatch.mjs` et `ops-n2-moteur2.sql`'],
  ],
  lies: [
    ['RJSF-J2-EP-00', 'Vue d’ensemble de la Suite d’Outils d’Exploitation Jambe 2 (`EP_<TRIG>_*`, v0.1)'],
    ['RJSF-DE-03', 'Spécification des échanges Pilotage ↔ Middlewares N2 & 48 `familyMetrics` (v1.1)'],
    ['RJSF-J2-EP-06..08', 'Outils MCO (`EP_INC`) et Supervision (`EP_SUP`, `EP_PRF`) alimentant le Pivot 360°'],
    ['RJSF-J2-EP-10', 'Outil `EP_FRG` — Forge Forecast contrôlant la règle du transverse unique `*-sync` et le budget perf `ops-etats-outils`'],
  ],
  couverture: () => coverEpOutNtf(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Pivot 360° et contrat v1.0',
      texte: 'Comment EP_OUT fédère les 5 familles autour du contrat RJSF-TOOL-EXCHANGE v1.0, des 48 familyMetrics, de la règle 1 unique *-sync par famille et de la bascule progressive simulé → réel.',
      chapitres: ['01-contrat-pivot-360-et-regle-sync-unique', '02-cycle-de-vie-bascule-reel-et-consolidation-sql'],
    },
    {
      rang: 'II',
      titre: 'Portail, Cmd+K et EP_NTF',
      texte: 'Comment EP_OUT et EP_NTF exposent la météo temps réel des outils, fédèrent la recherche globale sur les 2 schémas du Moteur #2 et diffusent les alertes critiques vers des canaux externes durcis.',
      chapitres: ['03-portail-meteo-live-recherche-et-notifications', '04-contrats-chub-rbac-et-trajectoire-v3'],
    },
  ],
};
