// Schémas vectoriels de OUT-PRG-01 (Famille 0 · Pilotage Programme) — conformes Scene / Iso.
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverOutPrg() {
  const iso = new Iso(540, 310, { ox: 205, oy: 222, echelle: 0.88 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#64748b'];
  const tPool = ['#818cf8', '#4f46e5', '#3730a3', '#c7d2fe'];
  const tPivot = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tN3 = ['#e0e7ff', '#6366f1', '#4338ca', '#ffffff'];
  const tFam = ['#fcd34d', '#d97706', '#92400e', '#fef3c7'];

  // Dalle Moteur #2
  iso.volume(-150, -70, 0, 300, 140, 18, tSocle);
  iso.texte('gauche', 0, 70, 9, 'Moteur #2 · "Program" + "Operations"', { taille: 9.0, couleur: '#e2e8f0' });

  // Pool N2 #1 (5 middlewares)
  iso.volume(-140, -60, 26, 175, 115, 26, tPool);
  iso.texte('gauche', -52, 55, 39, 'Pool N2 #1 (5 MW)', { taille: 9.2 });

  // Pivot 360° EXP_tool_states
  iso.volume(48, -60, 26, 92, 115, 26, tPivot);
  iso.texte('gauche', 94, 55, 39, 'Pivot 360°', { taille: 9.2 });

  // Familles 1..3 connectées
  iso.volume(56, -50, 62, 82, 95, 24, tFam);
  iso.texte('gauche', 97, 45, 74, 'Fam. 1 · 2 · 3', { taille: 9.2 });

  // Outil Maître OUT-PRG-01 (N3)
  iso.volume(-132, -52, 62, 168, 100, 32, tN3);
  iso.texte('gauche', -48, 48, 78, 'OUT-PRG-01 · N3', { taille: 10.0 });

  iso.legende([36, -52, 84], 362, 74, 'PRG-00 · Pilotage', '63 CHUB.PRG.* · 8 vues MPV', { couleur: '#fff', taille: 9.5 });
  iso.legende([138, -50, 76], 362, 132, 'Portail des Familles', 'MNT · MCO · SUP + Forge', { couleur: '#fde68a', taille: 9.5 });
  iso.legende([140, 0, 40], 362, 190, 'Pivot EXP_tool_states', '4 *-sync · 48 familyMetrics', { couleur: '#99f6e4', taille: 9.5 });
  iso.legende([35, 20, 34], 362, 248, 'Pool N2 #1 (85 OPS)', 'Savoir · États · Gouv · MCO', { couleur: '#c7d2fe', taille: 9.5 });

  return iso.html();
}

export default () => ({
  architecturePrg() {
    const s = new Scene(620, 295);
    s.zone(10, 10, 600, 76, 'Interface Humaine & IA (Au-dessus de CHUB #2)', { ton: 'v' });
    s.boite('ui', 24, 32, 340, 44, 'Habitacle Cadre 1 MPV — 8 Vues Pilotage', 'Board · Projets · Kanban/Gantt · Livrables · Tickets · KB · MCO · Portail', { ton: 'b', taille: 'petit' });
    s.boite('ia', 382, 32, 214, 44, 'Agents IA & CLI Exploitation', 'CHUB.OPS.EMETTRE · Tickets · Preuves', { ton: 'p', taille: 'petit' });

    s.boite('chub', 24, 104, 572, 30, 'Goulet CHUB #2 (Port 3420 · SSO zéro-secret) — 63 CHUB.PRG.* + 85 CHUB.OPS.*', '', { ton: 'm', plein: true, taille: 'petit' });

    s.zone(10, 152, 600, 133, 'Bassin N2 & Données (Moteur #2 : "Program" + "Operations")', { ton: 'f' });
    s.boite('n3', 24, 174, 178, 44, 'Application N3 programme', 'PRG-00 · Orchestrateur maître', { ton: 'v', taille: 'petit' });
    s.boite('pool', 222, 174, 198, 44, 'Pool N2 #1 (5 Middlewares)', 'savoir · etats · gouv · tickets · mco', { ton: 'm', taille: 'petit' });
    s.boite('pivot', 440, 174, 156, 44, 'Table Pivot 360°', 'EXP_tool_states + 4 *-sync', { ton: 'f', taille: 'petit' });

    s.boite('pg', 24, 234, 572, 40, 'PostgreSQL 17 — "Program" (PRG_*, M_*) + "Operations" (EXP_*) + "Financement" (j2::)', 'Triggers SQLSTATE 23514 · 0 calcul métier en JS · Verrou pg_try_advisory_lock', { ton: 'n', taille: 'petit' });

    s.fleche('ui', 'chub', { par: 'b h0.32', ton: 'v' });
    s.fleche('ia', 'chub', { par: 'b h0.82', ton: 'p' });
    s.fleche('chub', 'n3', { par: 'b0.18 h', ton: 'm' });
    s.fleche('chub', 'pool', { par: 'b0.52 h', ton: 'm' });
    s.fleche('n3', 'pool', { par: 'd g', ton: 'v' });
    s.fleche('pool', 'pivot', { par: 'd g', ton: 'f', double: true });
    s.fleche('pool', 'pg', { par: 'b h0.52', ton: 'f' });
    s.fleche('pivot', 'pg', { par: 'b h0.85', ton: 'f' });
    return s;
  },
});
