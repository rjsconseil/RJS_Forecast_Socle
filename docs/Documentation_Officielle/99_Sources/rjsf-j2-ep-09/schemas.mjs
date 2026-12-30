// Schémas vectoriels de RJSF-J2-EP-09 (Outil EP_OUT & EP_NTF : Portail Pivot 360° & Notifications).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEpOutNtf() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tPivot = ['#3b82f6', '#1d4ed8', '#1e3a8a', '#dbeafe'];
  const tNtf = ['#f59e0b', '#d97706', '#92400e', '#fef3c7'];
  const tPortal = ['#2dd4bf', '#0d9488', '#115e59', '#ccfbf1'];

  iso.volume(-110, -54, 28, 220, 108, 20, tSocle);
  iso.texte('gauche', 0, 54, 38, 'Operations · 6 tables OUT + NTF', { taille: 8.4, couleur: '#e2e8f0' });

  iso.volume(-102, -46, 58, 118, 92, 26, tPivot);
  iso.texte('gauche', -43, 46, 71, 'Pivot 360° (tst/tcp)', { taille: 8.4 });

  iso.volume(24, -46, 58, 78, 92, 26, tNtf);
  iso.texte('gauche', 63, 46, 71, 'EP_NTF_*', { taille: 8.6 });

  iso.volume(-80, -38, 96, 160, 76, 24, tPortal);
  iso.texte('gauche', 0, 38, 108, 'Portail Live & Cmd+K SQL', { taille: 8.4 });

  iso.legende([80, -38, 108], 358, 62, 'Portail & Cmd+K', 'PortalCardContract · 7 tables', { couleur: '#99f6e4', taille: 9.4 });
  iso.legende([102, -16, 71], 358, 122, 'Alerting EP_NTF_*', '5 canaux · Anti-SSRF · HMAC', { couleur: '#fde68a', taille: 9.4 });
  iso.legende([16, -46, 71], 358, 182, 'Pivot 360° (48 métriques)', '1 *-sync/famille · simulé→réel', { couleur: '#bfdbfe', taille: 9.4 });
  iso.legende([110, 0, 38], 358, 242, 'Pool N2 #1 · SQL Pur', 'epOutPivot · matrice_croisee', { couleur: '#cbd5e1', taille: 9.4 });

  return iso.html();
}

export default () => ({
  zoneEchangePivot360() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 76, 'Volet Descendant (Programme → Outils) & Volet Montant (1 unique *-sync par famille → Pivot)', { ton: 'm' });
    s.boite('prg', 20, 34, 224, 38, 'Pilotage Programme (N3 / N2)', 'Objectifs · Jalons · programDirectives', { ton: 'v', taille: 'petit' });
    s.boite('sync', 268, 34, 330, 38, 'Transverse unique *-sync par famille (5 familles)', 'mnt-sync · mco-sync · sup-sync · metier-sync', { ton: 'f', taille: 'petit' });

    s.boite('piv', 20, 102, 578, 42, 'Zone d’Échange Pivot 360° — ops-etats-outils (RJSF-TOOL-EXCHANGE-1.0)', 'EP_OUT_tool_states (tst) · EP_OUT_tool_capabilities (tcp) · EP_OUT_tool_state_history (tse) · 48 familyMetrics', { ton: 'm', plein: true, taille: 'petit' });

    s.zone(8, 160, 604, 127, 'Moteurs SQL 100 % PostgreSQL 17 & Bascule simulé → réel', { ton: 'n', place: 'bas' });
    s.boite('sim', 20, 172, 174, 82, 'Mode Conception', '3 scénarios simulés\ndataOrigin: simule\nBascule auto → reel\n(anti-écrasement)', { ton: 'p', taille: 'petit' });
    s.boite('sql', 214, 172, 194, 82, '3 Fonctions SQL Pivot', 'FUNC_EP_OUT_pivot_360\nFUNC_EP_OUT_avancement\nFUNC_EP_OUT_matrice_n2', { ton: 'm', taille: 'petit' });
    s.boite('n2', 428, 172, 170, 82, 'Matrice 4 Domaines N2', 'ops-gouvernance\nops-tickets · ops-mco\nops-savoir (Portail)', { ton: 'f', taille: 'petit' });

    s.fleche('prg', 'piv', { par: 'b h0.22', ton: 'v', double: true });
    s.fleche('sync', 'piv', { par: 'b h0.75', ton: 'f', double: true });
    s.fleche('sim', 'piv', { par: 'h b0.18', ton: 'p' });
    s.fleche('piv', 'sql', { par: 'b0.51 h', ton: 'm' });
    s.fleche('sql', 'n2', { par: 'd g', ton: 'f', double: true });
    return s;
  },

  portailRechercheNotifications() {
    const s = new Scene(620, 280);
    s.zone(8, 8, 604, 122, 'Portail Unifié (EP_OUT_tools) & Recherche Fédérée Cmd+K (ops-savoir)', { ton: 'f' });
    s.boite('tol', 20, 36, 180, 78, 'EP_OUT_tools (tol)', 'Catalogue 5 familles\nSynchro SHA-256 disque\nPortalCardContract', { ton: 'f', taille: 'petit' });
    s.boite('live', 222, 36, 178, 78, 'FUNC_EP_OUT_sante_live', 'Météo ok|warn|crit\n+ hook P6\nopsSanteFournisseurs', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('cmdk', 422, 36, 176, 78, 'Recherche Cmd+K SQL', 'FUNC_EP_SAV_recherche\n7 tables Program+Ops\n+ opsRechercheFourn.', { ton: 'v', taille: 'petit' });

    s.zone(8, 146, 604, 126, 'Alerting Externe Durci — EP_NTF_channels (ntc) & EP_NTF_logs (ntl)', { ton: 'o', place: 'bas' });
    s.boite('evt', 20, 160, 166, 78, 'Événements N2 / Pivot', 'Passage crit/bloque\nÉchec MCO · Test canal\nFiltre minSeverity P1..P4', { ton: 'r', taille: 'petit' });
    s.boite('disp', 210, 160, 196, 78, 'notifications-dispatch', 'Anti-SSRF (169.254 bloqué)\nHMAC X-RJS-Signature-256\nsecretRef env · dryRun', { ton: 'o', plein: true, taille: 'petit' });
    s.boite('can', 430, 160, 168, 78, '5 Canaux & Logs ntl', 'webhook · ntfy · slack\ndiscord · email_spool\nJournal sent|spooled|fail', { ton: 'p', taille: 'petit' });

    s.fleche('tol', 'live', { par: 'd g', ton: 'f' });
    s.fleche('live', 'evt', { par: 'b0.15 h', via: 136, ton: 'r', tirets: true });
    s.fleche('evt', 'disp', { par: 'd g', ton: 'r' });
    s.fleche('disp', 'can', { par: 'd g', ton: 'o' });
    return s;
  },
});
