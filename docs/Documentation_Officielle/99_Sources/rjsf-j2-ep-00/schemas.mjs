// Schémas vectoriels de RJSF-J2-EP-00 (Outil Gestion Programme PRG_* & Ticketing Unifié EP_TCK_* · Jambe 2 v0.1).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverJ2Ep00() {
  const iso = new Iso(540, 295, { ox: 192, oy: 212, echelle: 0.78 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#64748b'];
  const tPool = ['#818cf8', '#4f46e5', '#3730a3', '#c7d2fe'];
  const tPivot = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tTck = ['#fda4af', '#e11d48', '#9f1239', '#ffe4e6'];
  const tPrg = ['#c7d2fe', '#6366f1', '#4338ca', '#ffffff'];

  // Dalle Moteur #2 ("Program" + "Operations")
  iso.volume(-140, -68, 0, 285, 136, 18, tSocle);
  iso.texte('gauche', 2, 68, 9, 'Moteur #2 · "Program" + "Operations"', { taille: 8.2, couleur: '#e2e8f0' });

  // Pool N2 #1 (5 middlewares transverses & métier)
  iso.volume(-132, -58, 26, 165, 112, 26, tPool);
  iso.texte('gauche', -49, 54, 39, 'Pool N2 #1 (85 OPS)', { taille: 8.4 });

  // Zone d'échange Pivot 360° (EP_OUT_tool_states)
  iso.volume(44, -58, 26, 92, 112, 26, tPivot);
  iso.texte('gauche', 90, 54, 39, 'Pivot 360°', { taille: 8.4 });

  // Module Ticketing Unifié & Bus IA (EP_TCK_*)
  iso.volume(48, -50, 62, 84, 96, 30, tTck);
  iso.texte('gauche', 90, 46, 77, 'EP_TCK · IA', { taille: 8.4 });

  // Application N3 Programme (PRG-00 · 15 tables PRG_*)
  iso.volume(-126, -50, 62, 158, 96, 34, tPrg);
  iso.texte('gauche', -47, 46, 79, 'PRG-00 · 15 PRG_*', { taille: 8.8 });

  // Légendes droites calibrées dans le viewBox 540x295
  iso.legende([32, -50, 88], 344, 54, 'Programme (PRG_*)', '63 CHUB.PRG.* · 8 vues MPV', { couleur: '#fff', taille: 9.0 });
  iso.legende([132, -46, 82], 344, 112, 'Ticketing Unifié', 'EP_TCK_* · RJSF-OPS-EVENT · 2IAM', { couleur: '#fecdd3', taille: 9.0 });
  iso.legende([136, 0, 40], 344, 172, 'Pivot EP_OUT_tool_states', '4 *-sync · 48 familyMetrics', { couleur: '#99f6e4', taille: 9.0 });
  iso.legende([33, 22, 36], 344, 230, 'Pool N2 #1 (5 MW)', 'savoir · etats · gouv · tickets · mco', { couleur: '#c7d2fe', taille: 9.0 });

  return iso.html();
}

export default () => ({
  /** Figure 1 : Architecture N3 Programme + Pool N2 #1 + Moteur #2 + Accès symétrique F_. */
  architectureProgrammePoolN2() {
    const s = new Scene(620, 346);
    s.zone(8, 8, 604, 74, 'Strate Présentation & Émetteurs (Au-dessus de CHUB #2)', { ton: 'v' });
    s.boite('ui', 20, 30, 346, 44, 'Habitacle Cadre 1 MPV — /programme (8 vues)', 'Cockpit · Projets/Gantt · Livrables C1–C8 · Tickets · KB · MCO · Portail', { ton: 'b', taille: 'petit' });
    s.boite('ia', 382, 30, 218, 44, 'Agents IA, 2IAM & Outils N3', '`2M_EXT_E_opsEvent` · `CHUB.OPS.EMETTRE`', { ton: 'p', taille: 'petit' });

    s.boite('chub', 20, 102, 580, 32, 'Goulet CHUB #2 (Port 3420 · SSO zéro-secret) — 63 `CHUB.PRG.*` + 85 `CHUB.OPS.*`', '', { ton: 'm', plein: true, taille: 'petit' });

    s.zone(8, 152, 604, 186, 'Jambe 2 · Moteur #2 ("Program" + "Operations") & Pool N2 #1', { ton: 'f', place: 'bas' });
    s.boite('n3', 20, 166, 156, 48, 'Application N3 `programme`', 'PRG-00 · Orchestrateur mince', { ton: 'v', taille: 'petit' });
    s.boite('trans', 194, 166, 198, 48, '2 Transverses Pool N2 #1', '`ops-savoir` (31) · `ops-etats-outils` (16)', { ton: 'f', taille: 'petit' });
    s.boite('met', 410, 166, 190, 48, '3 Métiers Pool N2 #1', '`ops-gouvernance` · `ops-tickets` · `ops-mco`', { ton: 'm', taille: 'petit' });

    s.boite('pgPrg', 20, 246, 184, 62, '"Program" (15 `PRG_*`)', '11 `FUNC_PRG_*` · `M_transitions` · Triggers SQLSTATE 23514', { ton: 'b', taille: 'petit' });
    s.boite('pgOps', 222, 246, 196, 62, '"Operations" (`EP_*`)', '`EP_TCK_*` · `EP_OUT_*` · `EP_MCO_*` · `EP_NTF_*` · `EP_SUP_checks`', { ton: 'b', taille: 'petit' });
    s.boite('pgFin', 436, 246, 164, 62, '"Financement" (`F_`)', 'Moteur unique partagé · Isolation `j2::` (symétrique J1)', { ton: 'g', taille: 'petit' });

    s.fleche('ui', 'chub', { par: 'b h0.30', ton: 'v' });
    s.fleche('ia', 'chub', { par: 'b h0.82', ton: 'p' });
    s.fleche('chub', 'n3', { par: 'b0.15 h', ton: 'm' });
    s.fleche('chub', 'trans', { par: 'b0.48 h', ton: 'f' });
    s.fleche('chub', 'met', { par: 'b0.82 h', ton: 'm' });
    s.fleche('n3', 'trans', { par: 'd g', ton: 'v' });
    s.fleche('trans', 'met', { par: 'd g', ton: 'f', double: true });
    s.fleche('n3', 'pgPrg', { par: 'b h0.45', ton: 'v' });
    s.fleche('trans', 'pgOps', { par: 'b h0.45', ton: 'f' });
    s.fleche('met', 'pgFin', { par: 'b0.72 h', ton: 'g', tirets: true });
    s.fleche('met', 'pgOps', { par: 'b0.22 h0.82', via: 230, ton: 'm' });
    return s;
  },

  /** Figure 2 : Boucle complète Auto-Ticketing IA / 2IAM & Capitalisation KB. */
  boucleAutoTicketingIa() {
    const s = new Scene(620, 348);
    s.zone(8, 8, 604, 72, '1 · Sources d’Événements Normalisés (Humains, Outils d’Exploitation & IA / 2IAM)', { ton: 'p' });
    s.boite('srcOut', 20, 30, 180, 42, 'Outils N3 (Familles 1–3)', 'MNT · MCO · SUP · Cron / CI', { ton: 'b', taille: 'petit' });
    s.boite('srcIa', 218, 30, 186, 42, 'Agents IA & Moteur 2IAM', 'Piston `2M_EXT_E_opsEvent`', { ton: 'v', taille: 'petit' });
    s.boite('srcHum', 422, 30, 178, 42, 'Humains (Cadre 1 MPV)', 'Bugs & évolutions `PRG-00`', { ton: 'b', taille: 'petit' });

    s.boite('bus', 20, 102, 580, 34, 'Bus Universel RJSF-OPS-EVENT v1.0 — `CHUB.OPS.EMETTRE` (7 natures · dédup `[dedup:*]`)', '', { ton: 'r', plein: true, taille: 'petit' });

    s.zone(8, 154, 604, 186, '2 · Traitement N2 (ops-tickets) & Boucle de Capitalisation Fermée', { ton: 'm', place: 'bas' });
    s.boite('tck', 20, 168, 186, 64, '`EP_TCK_tickets` & `events`', 'Cycle 5 états · SLA P1–P4 · `EP_res_TCK_sla` (MTTA/MTTR)', { ton: 'r', taille: 'petit' });
    s.boite('inc', 224, 168, 180, 64, 'Unification `EP_INC_*`', '`FUNC_EP_TCK_incidents_unifies` · Sync INC↔TCK', { ton: 'o', taille: 'petit' });
    s.boite('ntf', 422, 168, 178, 64, 'Alerting & Routage N2', '`EP_NTF_*` (P1) · `statut_sante` · `preuve_terrain` · KB', { ton: 'p', taille: 'petit' });

    s.boite('kb', 20, 258, 276, 50, 'Base de Connaissance (`PRG_kb_articles`)', 'Capitalisation 1-clic · Révisions LCS · Suggestion `ts_rank`', { ton: 'g', taille: 'petit' });
    s.boite('evo', 324, 258, 276, 50, 'Auto-Évolution Programme (`PRG_gaps`)', '`evolution_outil_prg` · Bugs & évolutions sur `PRG-00`', { ton: 'v', taille: 'petit' });

    s.fleche('srcOut', 'bus', { par: 'b h0.18', ton: 'p' });
    s.fleche('srcIa', 'bus', { par: 'b h0.50', ton: 'v' });
    s.fleche('srcHum', 'bus', { par: 'b h0.82', ton: 'p' });
    s.fleche('bus', 'tck', { par: 'b0.18 h', ton: 'r' });
    s.fleche('bus', 'inc', { par: 'b0.50 h', ton: 'o' });
    s.fleche('bus', 'ntf', { par: 'b0.82 h', ton: 'p' });
    s.fleche('tck', 'inc', { par: 'd g', ton: 'o', double: true });
    s.fleche('tck', 'kb', { par: 'b h0.38', ton: 'g' });
    s.fleche('tck', 'evo', { par: 'b0.82 h0.25', via: 245, ton: 'v' });
    s.fleche('ntf', 'evo', { par: 'b h0.78', ton: 'v', tirets: true });
    return s;
  },

  /** Figure 3 : Zone d'échange Pivot 360° bidirectionnelle (EP_OUT_tool_states). */
  zoneEchangePivot360() {
    const s = new Scene(620, 326);
    s.zone(8, 8, 604, 72, 'Entonnoirs Uniques par Famille (1 seul N2 transverse `*-sync` autorisé en écriture)', { ton: 'f' });
    s.boite('f1', 20, 30, 134, 42, '`mnt-sync`', 'Fam. 1 · 10 métriques', { ton: 'b', taille: 'petit' });
    s.boite('f2', 168, 30, 134, 42, '`mco-sync`', 'Fam. 2 · 13 métriques', { ton: 'b', taille: 'petit' });
    s.boite('f3', 316, 30, 134, 42, '`sup-sync`', 'Fam. 3 · 12 métriques', { ton: 'b', taille: 'petit' });
    s.boite('f4', 464, 30, 136, 42, '`metier-sync` (+dev)', 'Fam. 4 · 5 (+8 PRG)', { ton: 'b', taille: 'petit' });

    s.zone(8, 102, 604, 114, '', { ton: 'm' });
    s.boite('states', 20, 112, 206, 76, '`EP_OUT_tool_states`', '66 colonnes · 48 `familyMetrics` · `simule/reel/mixte` · `FUNC_EP_OUT_pivot_360`', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('caps', 246, 112, 172, 76, '`EP_OUT_tool_capabilities`', '17 colonnes · Capacités N2 · Avancement granulaire', { ton: 'b', taille: 'petit' });
    s.boite('hist', 438, 112, 162, 76, '`EP_OUT_tool_state_history`', '15 colonnes · Journal transitions & directives', { ton: 'b', taille: 'petit' });
    s.texte(76, 195, 240, 'Zone Pivot 360° · ops-etats-outils', { taille: 'petit', ton: 'm', gras: true });
    s.texte(352, 195, 205, 'Contrat RJSF-TOOL-EXCHANGE-1.0', { taille: 'petit', ton: 'm', align: 'droite' });

    s.zone(8, 236, 604, 82, 'Consommateurs 360°, Réactions Automatiques & Directives Descendantes', { ton: 'v', place: 'bas' });
    s.boite('dir', 20, 248, 184, 44, 'Directives Descendantes', '`PILOTER` · `freezeActive` · fenêtres', { ton: 'v', taille: 'petit' });
    s.boite('reac', 222, 248, 182, 44, 'Réactions `onToolStateChange`', 'Ticket P1 auto · Lacune bloquante', { ton: 'r', taille: 'petit' });
    s.boite('port', 422, 248, 178, 44, 'Portail & Santé Live', '`EP_OUT_tools` · `EP_res_OUT_sante_live`', { ton: 'g', taille: 'petit' });

    s.fleche('f1', 'states', { par: 'b h0.30', ton: 'f' });
    s.fleche('f2', 'states', { par: 'b h0.78', via: 90, ton: 'f' });
    s.fleche('f3', 'caps', { par: 'b h0.65', ton: 'f' });
    s.fleche('f4', 'hist', { par: 'b h0.55', ton: 'f' });
    s.fleche('states', 'caps', { par: 'd g', ton: 'm', double: true });
    s.fleche('caps', 'hist', { par: 'd g', ton: 'm' });
    s.fleche('states', 'dir', { par: 'b0.18 h0.20', ton: 'v', double: true });
    s.fleche('caps', 'reac', { par: 'b0.50 h0.60', ton: 'r' });
    s.fleche('hist', 'port', { par: 'b0.85 h0.86', ton: 'g' });
    return s;
  },
});
