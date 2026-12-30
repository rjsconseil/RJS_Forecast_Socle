// Schémas vectoriels SVG 100 % hors-ligne pour le Référentiel des Outils RJS Forecast
// (3 familles : 1_Maintenance, 2_MCO, 3_Supervision + Catalogue général + Prompt Multi-Threads V2).

const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function box(x, y, w, h, titre, lignes = [], { fill = '#ffffff', stroke = '#94a3b8', titleColor = '#0f172a', textColor = '#334155', rx = 8, bold = true, headerFill = null } = {}) {
  const out = [];
  out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>`);
  if (headerFill) {
    out.push(`<path d="M${x + rx},${y} h${w - 2 * rx} a${rx},${rx} 0 0 1 ${rx},${rx} v${20 - rx} h-${w} v-${20 - rx} a${rx},${rx} 0 0 1 ${rx},-${rx} z" fill="${headerFill}"/>`);
    out.push(`<text x="${x + w / 2}" y="${y + 13.5}" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.2" font-weight="700" fill="#ffffff">${e(titre)}</text>`);
    lignes.forEach((l, i) => {
      out.push(`<text x="${x + w / 2}" y="${y + 33 + i * 12}" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.3" fill="${textColor}">${e(l)}</text>`);
    });
  } else {
    const startY = lignes.length ? y + (h - (12 + lignes.length * 11.5)) / 2 + 10 : y + h / 2 + 3.5;
    out.push(`<text x="${x + w / 2}" y="${startY}" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.3" font-weight="${bold ? 700 : 500}" fill="${titleColor}">${e(titre)}</text>`);
    lignes.forEach((l, i) => {
      out.push(`<text x="${x + w / 2}" y="${startY + 12.5 + i * 11.5}" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.1" fill="${textColor}">${e(l)}</text>`);
    });
  }
  return out.join('');
}

function zone(x, y, w, h, titre, { fill = '#f8fafc', stroke = '#cbd5e1', titleColor = '#334155', dash = '4 3' } = {}) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.1"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
    + `<text x="${x + 10}" y="${y + 15}" font-family="Inter,sans-serif" font-size="8.6" font-weight="700" fill="${titleColor}">${e(titre)}</text>`;
}

function arrow(x1, y1, x2, y2, { color = '#475569', label = null, dashed = false } = {}) {
  const id = `arr-${color.replace(/[^a-z0-9]/gi, '')}`;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.35"${dashed ? ' stroke-dasharray="4 3"' : ''} marker-end="url(#${id})"/>`;
  if (label) {
    const lw = Math.max(30, label.length * 5.0 + 10);
    s += `<rect x="${midX - lw / 2}" y="${midY - 8}" width="${lw}" height="14" rx="3" fill="#ffffff" stroke="${color}" stroke-width="0.6"/>`
      + `<text x="${midX}" y="${midY + 2}" text-anchor="middle" font-family="Inter,sans-serif" font-size="7.4" font-weight="600" fill="${color}">${e(label)}</text>`;
  }
  return s;
}

function defs(colors = ['#475569', '#0f766e', '#1e40af', '#b45309', '#4338ca', '#dc2626', '#0369a1', '#6d28d9']) {
  return `<defs>${colors.map((c) => {
    const id = `arr-${c.replace(/[^a-z0-9]/gi, '')}`;
    return `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1.5 L9,5 L0,8.5 z" fill="${c}"/></marker>`;
  }).join('')}</defs>`;
}

function svg(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs()}${body}</svg>`;
}

export function couvertureSvg({ code, piliers = [], accent = '#38bdf8' }) {
  const W = 620;
  const H = 256;
  const cards = piliers.slice(0, 4);
  const cw = 136;
  const gap = 16;
  const startX = (W - (cards.length * cw + (cards.length - 1) * gap)) / 2;
  const parts = [];
  for (let x = 20; x < W; x += 40) parts.push(`<line x1="${x}" y1="10" x2="${x}" y2="${H - 10}" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>`);
  for (let y = 20; y < H; y += 40) parts.push(`<line x1="10" y1="${y}" x2="${W - 10}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>`);
  parts.push(`<rect x="24" y="38" width="${W - 48}" height="52" rx="10" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>`);
  parts.push(`<text x="44" y="60" font-family="IBM Plex Mono,monospace" font-size="11" font-weight="600" fill="${accent}">${e(code)}</text>`);
  parts.push(`<text x="44" y="78" font-family="Inter,sans-serif" font-size="11" font-weight="500" fill="rgba(255,255,255,0.92)">RJS Forecast v1.3.0 · V2 MPV · PG 17 (4 schémas) · 437 demandes CHUB · 9 Outils v2.0</text>`);
  cards.forEach((p, i) => {
    const x = startX + i * (cw + gap);
    const y = 118;
    parts.push(`<line x1="${x + cw / 2}" y1="90" x2="${x + cw / 2}" y2="${y}" stroke="rgba(255,255,255,0.42)" stroke-width="1.3"/>`);
    parts.push(`<circle cx="${x + cw / 2}" cy="90" r="3" fill="${accent}"/>`);
    parts.push(`<rect x="${x}" y="${y}" width="${cw}" height="106" rx="10" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.3)" stroke-width="1.2"/>`);
    parts.push(`<text x="${x + 12}" y="${y + 23}" font-family="IBM Plex Mono,monospace" font-size="9.2" font-weight="700" fill="${accent}">${e(p.tag)}</text>`);
    parts.push(`<text x="${x + 12}" y="${y + 42}" font-family="Inter,sans-serif" font-size="10.4" font-weight="700" fill="#ffffff">${e(p.titre)}</text>`);
    (p.details || []).slice(0, 3).forEach((d, k) => {
      parts.push(`<text x="${x + 12}" y="${y + 62 + k * 14}" font-family="Inter,sans-serif" font-size="8.4" fill="rgba(255,255,255,0.84)">${e(d)}</text>`);
    });
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

export const SCHEMAS_OUTILS = {
  '00_CATALOGUE-GENERAL-OUTILS-FORECAST': [
    {
      titre: 'Taxonomie des 3 familles d’outils et raccordement au Pilotage Programme (/programme)',
      detail: 'Chaque famille regroupe 3 outils spécialisés disposant chacun de sa fiche PDF + source .md dans docs/Documentation_Outils/ et d’une entrée directe dans le Portail des Outils.',
      svg: () => svg(640, 270, [
        box(120, 8, 400, 44, 'Pilotage Programme & Portail des Outils (/programme · Schéma Program)', ['Gouverne les 3 familles · Lit manifeste-outils.json + manifeste-exploitation.json'], { headerFill: '#6d28d9', stroke: '#6d28d9' }),

        zone(8, 76, 200, 128, '1_Maintenance/', { fill: '#ecfdf5', stroke: '#0f766e', titleColor: '#065f46' }),
        box(18, 98, 180, 30, 'OUT-MNT-01 · Install & Config', ['EXP_C/I + setup + Ansible/Helm'], { fill: '#ffffff', stroke: '#0f766e', titleColor: '#065f46' }),
        box(18, 134, 180, 30, 'OUT-MNT-02 · Catalogue N3', ['EXP_D + .rjs-app.tgz + 2 temps'], { fill: '#ffffff', stroke: '#0f766e', titleColor: '#065f46' }),
        box(18, 170, 180, 28, 'OUT-MNT-03 · Base & Moteurs', ['base:* + /admin + /reglages'], { fill: '#ffffff', stroke: '#0f766e', titleColor: '#065f46' }),

        zone(220, 76, 200, 128, '2_MCO/', { fill: '#fffbeb', stroke: '#b45309', titleColor: '#92400e' }),
        box(230, 98, 180, 30, 'OUT-MCO-01 · Nuits & 3-2-1', ['EXP_M + nuit.mjs + secrets'], { fill: '#ffffff', stroke: '#b45309', titleColor: '#92400e' }),
        box(230, 134, 180, 30, 'OUT-MCO-02 · Incidents & I-01..12', ['EXP_INC + Game Day + PostM'], { fill: '#ffffff', stroke: '#b45309', titleColor: '#92400e' }),
        box(230, 170, 180, 28, 'OUT-MCO-03 · Ordonn. & KB', ['EXP_mco/tickets + PRG_kb'], { fill: '#ffffff', stroke: '#b45309', titleColor: '#92400e' }),

        zone(432, 76, 200, 128, '3_Supervision/', { fill: '#eff8ff', stroke: '#0369a1', titleColor: '#0c4a6e' }),
        box(442, 98, 180, 30, 'OUT-SUP-01 · Métriques & OBS', ['EXP_S + Prom/Grafana/Loki'], { fill: '#ffffff', stroke: '#0369a1', titleColor: '#0c4a6e' }),
        box(442, 134, 180, 30, 'OUT-SUP-02 · Dispo & SLO', ['5 sondes + Error Budget SQL'], { fill: '#ffffff', stroke: '#0369a1', titleColor: '#0c4a6e' }),
        box(442, 170, 180, 28, 'OUT-SUP-03 · Perf & T1–T4', ['EXP_P + PG17 + reqId'], { fill: '#ffffff', stroke: '#0369a1', titleColor: '#0c4a6e' }),

        box(20, 224, 600, 38, 'Goulet unique CHUB (437 demandes) → Moteur #1 (public + Financement) & Moteur #2 (Program + Operations)', ['28 tables Operations · 12 tables Program · 15 procédures SQL Moteur #2 · Cadre 1 MPV · 0 calcul JS · 0 fuite main-*.js'], { fill: '#f8fafc', stroke: '#475569', titleColor: '#0f172a' }),

        arrow(220, 52, 108, 76, { color: '#0f766e' }),
        arrow(320, 52, 320, 76, { color: '#b45309' }),
        arrow(420, 52, 532, 76, { color: '#0369a1' }),
        arrow(108, 204, 180, 224, { color: '#0f766e' }),
        arrow(320, 204, 320, 224, { color: '#b45309' }),
        arrow(532, 204, 460, 224, { color: '#0369a1' }),
      ].join('')),
    },
  ],

  '00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS': [
    {
      titre: 'Ordonnancement Multi-Threads V2 sans concurrence (4 Vagues · jusqu’à 3 threads simultanés)',
      detail: 'Découpage par périmètres de fichiers strictement disjoints : T0 pose le socle UI/contrats, T1 livre Pilotage Programme V2, puis T2A/T2B/T2C tournent en parallèle total par famille d’outils avant l’intégration T3A/T3B.',
      svg: () => svg(640, 238, [
        box(12, 14, 128, 210, 'VAGUE 0 · T0', ['Cadre 1 MPV', 'data-interface-frame', 'SuiteRail5Modules', 'Lecture manifeste', 'outils + contrats', '1 PR · main'], { headerFill: '#1e293b', stroke: '#1e293b' }),
        box(156, 14, 134, 210, 'VAGUE 1 · T1', ['Pilotage Programme', 'Gestion Projet V2', 'Kanban + Gantt +', 'Fiche Projet +', 'Portail 3 Familles', '1 PR · main'], { headerFill: '#6d28d9', stroke: '#6d28d9' }),

        box(314, 14, 162, 62, 'VAGUE 2 · Thread T2A', ['Maintenance V2 (EXP-C/I/D)', 'MNT-01 · MNT-02 · MNT-03'], { headerFill: '#0f766e', stroke: '#0f766e' }),
        box(314, 88, 162, 62, 'VAGUE 2 · Thread T2B', ['MCO V2 (EXP-M/INC/PRG)', 'MCO-01 · MCO-02 · MCO-03'], { headerFill: '#b45309', stroke: '#b45309' }),
        box(314, 162, 162, 62, 'VAGUE 2 · Thread T2C', ['Supervision V2 (EXP-S/P)', 'SUP-01 · SUP-02 · SUP-03'], { headerFill: '#0369a1', stroke: '#0369a1' }),

        box(500, 28, 128, 84, 'VAGUE 3 · T3A', ['Intégration finale', 'E2E multi-outils', 'Déploiement Mac'], { headerFill: '#4338ca', stroke: '#4338ca' }),
        box(500, 128, 128, 84, 'VAGUE 3 · T3B', ['Docs Outils v2.0', 'Alignement corpus', 'Exploitation PDF'], { headerFill: '#0f766e', stroke: '#0f766e' }),

        arrow(140, 118, 156, 118, { color: '#1e293b' }),
        arrow(290, 60, 314, 45, { color: '#0f766e' }),
        arrow(290, 119, 314, 119, { color: '#b45309' }),
        arrow(290, 178, 314, 193, { color: '#0369a1' }),
        arrow(476, 45, 500, 64, { color: '#4338ca' }),
        arrow(476, 119, 500, 74, { color: '#4338ca' }),
        arrow(476, 193, 500, 168, { color: '#0f766e' }),
      ].join('')),
    },
    {
      titre: 'Architecture d’interface cible V2 : alignement intégral sur le cadre Mon projet de vie (data-interface-frame)',
      detail: 'Cadre 1 unifié autour de <rjs-forecast-styles />, bandeau parcours .astra-part-band, barre .astra-titlebar (+ Nouveau), corps .astra-screen (01 État / 02 Agir) et boîte à outils .astra-rail à droite (5 modules fixes).',
      svg: () => svg(640, 260, [
        box(12, 8, 616, 32, '.astra-part-band — Identité (Programme / Exploitation)  +  Frise d’étapes teintées (.astra-part-steps)', [], { fill: '#e9eefc', stroke: '#2f5bd0', titleColor: '#1d3c92' }),
        box(12, 46, 616, 42, '.astra-titlebar — H1 + Phrase d’aide · Sélecteur (Programme/Instance) · + Nouveau <kbd>+</kbd> · Outils', ['.astra-tabs : ‹ · Onglets de la rubrique active · | · Raccourcis autres rubriques · › · Note d’état'], { fill: '#f8fafc', stroke: '#2f5bd0', titleColor: '#0f172a' }),

        zone(12, 98, 412, 152, '.astra-screen (Contenu métier principal — Grammaire Cockpit 01 / 02)', { fill: '#ffffff', stroke: '#64748b', titleColor: '#1e293b' }),
        box(24, 120, 388, 52, 'Phase 01 · État des lieux (data-cockpit-phase="state")', ['Bandeau chiffré tabulaire · Santé SQL · Matrice / Frise / Sparklines SVG'], { fill: '#f8fafc', stroke: '#94a3b8', titleColor: '#0f172a' }),
        box(24, 180, 388, 58, 'Phase 02 · Agir (data-cockpit-phase="act")', ['Kanban / Tableau / Fiche Projet · Portail 3 Familles (Maintenance/MCO/Supervision)', 'Actions directes 1-clic & Tiroirs latéraux'], { fill: '#f1f5f9', stroke: '#2f5bd0', titleColor: '#1d3c92' }),

        zone(436, 98, 192, 152, '.astra-rail (5 modules fixes)', { fill: '#fdf4dc', stroke: '#8f5e00', titleColor: '#664100' }),
        box(446, 118, 172, 22, '1. Priorité (Alerte / P1 / 8/8)', [], { fill: '#ffffff', stroke: '#b45309', titleColor: '#92400e', bold: false }),
        box(446, 144, 172, 22, '2. Autres actions contextuelles', [], { fill: '#ffffff', stroke: '#2f5bd0', titleColor: '#1d3c92', bold: false }),
        box(446, 170, 172, 22, '3. Affiner (Recherche & Filtres)', [], { fill: '#ffffff', stroke: '#64748b', titleColor: '#334155', bold: false }),
        box(446, 196, 172, 22, '4. Créer (Actions teintées)', [], { fill: '#ffffff', stroke: '#0d7a5f', titleColor: '#065f46', bold: false }),
        box(446, 222, 172, 22, '5. Aller vers (Ponts chiffrés)', [], { fill: '#ffffff', stroke: '#6a46c4', titleColor: '#482d8c', bold: false }),
      ].join('')),
    },
  ],
};
