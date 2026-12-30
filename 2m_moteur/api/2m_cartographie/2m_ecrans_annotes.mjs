// MOTEUR 2IAM (2M8) — Descripteur normé d'Écran Annoté (`ecran / id_Sequence_2IAM / id_2IAM`)
// et générateurs déterministes Markdown & SVG pour la documentation IA et humaine.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const _2M_ECRAN_ANNOTE_SCHEMA = '2iam-ecran-annote-v1';

const _2m_sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

function _2m_escapeXml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function _2m_escapeMdCell(text) {
  return String(text ?? '').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
}

/**
 * Normalise une ligne d'écran annoté (issue de la lecture 2-RTT `ecransAnnotes` ou d'un objet brut)
 * en un descripteur structuré déterministe, groupé par zones logiques et accompagné de son empreinte SHA-256.
 */
export function _2m_buildScreenDescriptor(raw) {
  const controles = [...(raw.controles ?? [])]
    .map((c) => ({
      id2iam: c.id2iam ?? c.id_2iam,
      seqCode: c.seqCode === null || c.seqCode === undefined ? null : Number(c.seqCode),
      coupleLisible: c.coupleLisible ?? (c.seqCode != null ? `${c.id2iam} / ${c.seqCode}` : c.id2iam),
      statutSeq: c.statutSeq ?? 'non_alloue',
      typeControle: c.typeControle ?? c.type_controle,
      libelle: c.libelle,
      zone: c.zone ?? 'principal',
      ligne: Number(c.ligne ?? 1),
      colonne: Number(c.colonne ?? 1),
      ordre: Number(c.ordre ?? 0),
      estVisible: c.estVisible !== false,
      estActif: c.estActif !== false,
      estObligatoire: Boolean(c.estObligatoire),
      incidenceBack: Boolean(c.incidenceBack),
      prerequisEcrans: [...(c.prerequisEcrans ?? [])].sort(),
      etatInitial: c.etatInitial ?? {},
      ecranArrivee: c.ecranArrivee ?? null,
      idStatutRetour: c.idStatutRetour ?? null,
      idContrat: c.idContrat ?? null,
      estConformeContrat: c.estConformeContrat ?? null,
      contratAmont: c.contratAmont ?? null,
    }))
    .sort((a, b) => (a.zone < b.zone ? -1 : a.zone > b.zone ? 1 : a.ligne - b.ligne || a.colonne - b.colonne || a.ordre - b.ordre || (a.id2iam < b.id2iam ? -1 : 1)));

  const zonesMap = new Map();
  for (const ctrl of controles) {
    let bucket = zonesMap.get(ctrl.zone);
    if (!bucket) {
      bucket = [];
      zonesMap.set(ctrl.zone, bucket);
    }
    bucket.push(ctrl);
  }
  const zones = [...zonesMap.entries()].map(([nom, items]) => ({ nom, controles: items }));

  const descriptor = {
    schema: _2M_ECRAN_ANNOTE_SCHEMA,
    idProjet: raw.id_projet ?? raw.idProjet,
    codeEcran: raw.code_ecran ?? raw.codeEcran,
    routeEcran: raw.route_ecran ?? raw.routeEcran,
    libelle: raw.libelle,
    description: raw.description ?? '',
    id2iamEcran: raw.id_2iam_ecran ?? raw.id2iamEcran ?? null,
    seqCodeEcran: raw.seq_code_ecran ?? raw.seqCodeEcran ?? null,
    coupleEcran: raw.couple_ecran ?? raw.coupleEcran ?? null,
    estAccessibleDirect: Boolean(raw.est_accessible_direct ?? raw.estAccessibleDirect ?? true),
    prerequisEcrans: [...(raw.prerequis_ecrans ?? raw.prerequisEcrans ?? [])].sort(),
    stats: {
      nbControles: controles.length,
      nbActifs: controles.filter((c) => c.estActif).length,
      nbInactifs: controles.filter((c) => !c.estActif).length,
      nbContratsAmont: controles.filter((c) => c.contratAmont !== null).length,
      nbIsoVerifies: controles.filter((c) => c.contratAmont?.isoVerifie).length,
    },
    zones,
    controles,
  };

  const json = `${JSON.stringify(descriptor, null, 2)}\n`;
  return Object.freeze({ descriptor, json, sha256: _2m_sha256(json) });
}

/**
 * Génère la représentation Markdown déterministe d'un écran annoté (exploitable en documentation et par une IA).
 */
export function _2m_renderAnnotatedScreenMd(input) {
  const d = input?.descriptor ?? input;
  const lines = [
    `# Écran Annoté 2IAM — ${d.libelle} (\`${d.codeEcran}\`)`,
    '',
    `- **Projet** : \`${d.idProjet}\``,
    `- **Route** : \`${d.routeEcran}\``,
    `- **Identifiant écran** : \`${d.coupleEcran ?? d.id2iamEcran ?? 'non_alloue'}\``,
    `- **Accès direct** : ${d.estAccessibleDirect ? 'oui' : 'non (parcours séquentiel requis)'}`,
    `- **Prérequis d’écrans** : ${d.prerequisEcrans.length ? d.prerequisEcrans.map((p) => `\`${p}\``).join(', ') : 'aucun'}`,
    `- **Contrôles** : ${d.stats.nbControles} (${d.stats.nbActifs} actifs, ${d.stats.nbInactifs} inactifs/lecture seule, ${d.stats.nbContratsAmont} contrats amont)`,
    '',
  ];

  if (d.description) {
    lines.push(d.description, '');
  }

  lines.push('## Cartographie spatiale & Contrats d’interaction amont', '');
  lines.push('| Seq | id2IAM / numSeq | Zone (L,C) | Type | Libellé | État | Contrat Amont (Passerelle) |');
  lines.push('| :-: | :--- | :--- | :--- | :--- | :--- | :--- |');

  for (const c of d.controles) {
    const etat = !c.estVisible
      ? 'MASQUÉ'
      : c.estActif
        ? (c.estObligatoire ? 'ACTIF · obligatoire' : 'ACTIF')
        : 'INACTIF (lecture seule)';
    const amont = c.contratAmont
      ? `\`${c.contratAmont.methode} ${c.contratAmont.cibleAmont}\` (${c.contratAmont.statutSortie}${c.contratAmont.isoVerifie ? ' · ISO' : ''})`
      : (c.ecranArrivee ? `NAV → \`${c.ecranArrivee}\`` : '—');
    lines.push(
      `| ${c.seqCode ?? '—'} | \`${_2m_escapeMdCell(c.coupleLisible)}\` | \`${_2m_escapeMdCell(c.zone)}\` (${c.ligne},${c.colonne}) | \`${c.typeControle}\` | ${_2m_escapeMdCell(c.libelle)} | ${etat} | ${amont} |`,
    );
  }

  const avecContrats = d.controles.filter((c) => c.contratAmont);
  if (avecContrats.length) {
    lines.push('', '## Détail des contrats d’appel amont', '');
    for (const c of avecContrats) {
      const ca = c.contratAmont;
      lines.push(
        `### \`${c.coupleLisible}\` — ${c.libelle} (\`${ca.methode} ${ca.cibleAmont}\`)`,
        `- **Classe** : ${ca.classeInteraction} · **Statut attendu** : \`${ca.statutSortie}\` · **ISO vérifié** : ${ca.isoVerifie ? 'oui' : 'non'}`,
        `- **Requête modèle** : \`${JSON.stringify(ca.requeteModele)}\``,
        `- **Réponse modèle** : \`${JSON.stringify(ca.reponseModele)}\``,
        '',
      );
    }
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

const _2M_TYPE_COLORS = Object.freeze({
  bouton: { fill: '#dbeafe', stroke: '#1d4ed8', text: '#1e3a8a' },
  input: { fill: '#ffffff', stroke: '#475569', text: '#0f172a' },
  liste: { fill: '#f8fafc', stroke: '#475569', text: '#0f172a' },
  checkbox: { fill: '#f0fdf4', stroke: '#15803d', text: '#14532d' },
  lien: { fill: '#eff6ff', stroke: '#2563eb', text: '#1d4ed8' },
  onglet: { fill: '#f3e8ff', stroke: '#7e22ce', text: '#581c87' },
  formulaire: { fill: '#fefce8', stroke: '#ca8a04', text: '#713f12' },
  table_grille: { fill: '#f1f5f9', stroke: '#334155', text: '#0f172a' },
  zone_affichage: { fill: '#f8fafc', stroke: '#94a3b8', text: '#334155' },
  statut_retour: { fill: '#ecfeff', stroke: '#0891b2', text: '#164e63' },
});

/**
 * Génère un wireframe SVG déterministe autonome (sans police ni ressource externe)
 * représentant spatialement l'écran, ses zones, chaque contrôle avec sa pastille `[numSeq]`, son `id_2iam`
 * et son état actif/inactif (lecture seule).
 */
export function _2m_renderAnnotatedScreenSvg(input) {
  const d = input?.descriptor ?? input;
  const width = 960;
  const margin = 20;
  const headerH = 68;
  const cellW = 292;
  const cellH = 68;
  const gapX = 12;
  const gapY = 10;
  const zonePad = 12;
  const zoneHeadH = 26;

  const zoneBlocks = [];
  let yCursor = headerH + 16;

  for (const zone of d.zones) {
    const byLine = new Map();
    for (const c of zone.controles) {
      let arr = byLine.get(c.ligne);
      if (!arr) {
        arr = [];
        byLine.set(c.ligne, arr);
      }
      arr.push(c);
    }
    const lineKeys = [...byLine.keys()].sort((a, b) => a - b);
    const zoneH = zoneHeadH + zonePad + lineKeys.length * (cellH + gapY) + zonePad;
    zoneBlocks.push({ nom: zone.nom, y: yCursor, h: zoneH, byLine, lineKeys });
    yCursor += zoneH + 14;
  }

  const totalH = Math.max(200, yCursor + 12);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalH}" viewBox="0 0 ${width} ${totalH}" role="img" aria-label="Écran annoté ${_2m_escapeXml(d.codeEcran)}">`,
    `  <rect x="0" y="0" width="${width}" height="${totalH}" fill="#f8fafc" />`,
    `  <rect x="${margin}" y="12" width="${width - margin * 2}" height="${headerH - 12}" rx="8" fill="#0f172a" />`,
    `  <text x="${margin + 16}" y="35" fill="#ffffff" font-family="monospace" font-size="14" font-weight="bold">${_2m_escapeXml(d.libelle)} [${_2m_escapeXml(d.codeEcran)}]</text>`,
    `  <text x="${margin + 16}" y="54" fill="#cbd5e1" font-family="monospace" font-size="11">Route: ${_2m_escapeXml(d.routeEcran)}  |  Écran: ${_2m_escapeXml(d.coupleEcran ?? d.id2iamEcran ?? 'non_alloue')}${d.prerequisEcrans.length ? `  |  Prérequis: ${_2m_escapeXml(d.prerequisEcrans.join(', '))}` : ''}</text>`,
  ];

  for (const zb of zoneBlocks) {
    svg.push(
      `  <rect x="${margin}" y="${zb.y}" width="${width - margin * 2}" height="${zb.h}" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />`,
      `  <text x="${margin + 12}" y="${zb.y + 18}" fill="#475569" font-family="monospace" font-size="11" font-weight="bold">ZONE: ${_2m_escapeXml(zb.nom.toUpperCase())}</text>`,
    );

    zb.lineKeys.forEach((lineNo, rowIdx) => {
      const rowItems = zb.byLine.get(lineNo);
      const y = zb.y + zoneHeadH + zonePad + rowIdx * (cellH + gapY);
      rowItems.forEach((c, colIdx) => {
        const x = margin + zonePad + (colIdx % 3) * (cellW + gapX);
        const palette = c.estActif
          ? (_2M_TYPE_COLORS[c.typeControle] ?? _2M_TYPE_COLORS.zone_affichage)
          : { fill: '#f1f5f9', stroke: '#94a3b8', text: '#64748b' };
        const dash = c.estActif ? '' : ' stroke-dasharray="4 3"';
        const seqBadge = c.seqCode != null ? `#${c.seqCode}` : '#?';
        const amontTxt = c.contratAmont
          ? `${c.contratAmont.methode} ${c.contratAmont.cibleAmont}`
          : (c.ecranArrivee ? `NAV -> ${c.ecranArrivee}` : c.typeControle);

        svg.push(
          `  <g data-2iam-svg-seq="${c.seqCode ?? ''}" data-2iam-svg-id="${_2m_escapeXml(c.id2iam)}">`,
          `    <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="5" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="1.2"${dash} />`,
          `    <rect x="${x + 6}" y="${y + 6}" width="38" height="18" rx="4" fill="${c.estActif ? '#1e293b' : '#94a3b8'}" />`,
          `    <text x="${x + 25}" y="${y + 19}" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="10" font-weight="bold">${_2m_escapeXml(seqBadge)}</text>`,
          `    <text x="${x + 50}" y="${y + 19}" fill="${palette.text}" font-family="monospace" font-size="11" font-weight="bold">${_2m_escapeXml(c.libelle.slice(0, 26))}${c.estActif ? '' : ' [INACTIF]'}</text>`,
          `    <text x="${x + 8}" y="${y + 39}" fill="#334155" font-family="monospace" font-size="10">${_2m_escapeXml(c.id2iam.slice(0, 38))}</text>`,
          `    <text x="${x + 8}" y="${y + 56}" fill="#64748b" font-family="monospace" font-size="9">${_2m_escapeXml(c.typeControle)} | ${_2m_escapeXml(amontTxt.slice(0, 34))}</text>`,
          '  </g>',
        );
      });
    });
  }

  svg.push('</svg>\n');
  return svg.join('\n');
}

/** Écrit un rendu fichier (Markdown ou SVG) sur disque en créant les dossiers parents si nécessaire. */
export function _2m_writeScreenArtifact(cheminFichier, contenu) {
  mkdirSync(dirname(cheminFichier), { recursive: true });
  writeFileSync(cheminFichier, contenu, 'utf8');
}
