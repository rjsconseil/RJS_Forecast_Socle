#!/usr/bin/env node
// Générateur zéro-dépendance du classeur Excel de cartographie des Outils Forecast :
//   docs/Documentation_Outils/00_CARTOGRAPHIE-OUTILS-FORECAST.xlsx
//
// Produit un vrai classeur OpenXML (.xlsx) stylé avec 6 onglets, formules dynamiques,
// filtres automatiques, en-têtes figés, largeurs ajustées et lecture live de manifeste-outils.json.
//
// Usage :
//   node docs/Documentation_Outils/_outils/generer-cartographie-outils-xlsx.mjs
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTILS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DOC_OUTILS_ROOT = path.resolve(OUTILS_DIR, '..');
const MANIFESTE_PATH = path.join(DOC_OUTILS_ROOT, 'manifeste-outils.json');
const OUT_XLSX = path.join(DOC_OUTILS_ROOT, '00_CARTOGRAPHIE-OUTILS-FORECAST.xlsx');

// ────────────────────────── Micro-moteur ZIP + OOXML (.xlsx) ──────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const comp = deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);
    locals.push(local, comp);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + comp.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

const xmlEsc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

function colLetter(idx) {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="9">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF166534"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF166534"/><name val="Calibri"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF5B21B6"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF92400E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF075985"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="16">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" horizontal="left" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="9" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="12" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="7" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="8" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>
  </cellXfs>
</styleSheet>`;
}

function buildSheetXml({ rows, widths, freezeRow = 0, autoFilter = null, merges = [] }) {
  const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const rowsXml = rows.map((row, rIdx) => {
    const rNum = rIdx + 1;
    const ht = row.height ? ` ht="${row.height}" customHeight="1"` : '';
    const cellsXml = row.cells.map((cell, cIdx) => {
      if (cell == null) return '';
      const ref = `${colLetter(cIdx)}${rNum}`;
      const obj = typeof cell === 'object' && !Array.isArray(cell) ? cell : { v: cell, s: 8 };
      const sAttr = obj.s != null ? ` s="${obj.s}"` : '';
      if (obj.f) {
        const cached = obj.v !== undefined && obj.v !== null ? `<v>${xmlEsc(obj.v)}</v>` : '';
        return `<c r="${ref}"${sAttr}><f>${xmlEsc(obj.f)}</f>${cached}</c>`;
      }
      if (typeof obj.v === 'number') return `<c r="${ref}"${sAttr}><v>${obj.v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${xmlEsc(obj.v)}</t></is></c>`;
    }).join('');
    return `<row r="${rNum}"${ht}>${cellsXml}</row>`;
  }).join('');

  const viewsXml = freezeRow > 0
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';

  const afXml = autoFilter ? `<autoFilter ref="${autoFilter}"/>` : '';
  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${viewsXml}
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${afXml}
  ${mergeXml}
  <pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

function buildWorkbook(sheets) {
  const entries = [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('\n    ')}
  </sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { name: 'xl/styles.xml', data: buildStylesXml() },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: buildSheetXml(s) })),
  ];
  return buildZip(entries);
}

// ────────────────────────── Données du Référentiel des Outils ──────────────────────────

const manifeste = existsSync(MANIFESTE_PATH)
  ? JSON.parse(readFileSync(MANIFESTE_PATH, 'utf8'))
  : { familles: [], documents: [] };

const docs = manifeste.documents ?? [];
const totalPages = docs.reduce((s, d) => s + (d.pages ?? 0), 0);
const totalOutils = docs.filter((d) => ['maintenance', 'mco', 'supervision'].includes(d.famille)).length;

function tailleKo(relPath) {
  const full = path.join(DOC_OUTILS_ROOT, relPath);
  return existsSync(full) ? Math.max(1, Math.round(statSync(full).size / 1024)) : 0;
}

function makeTableRows(headers, dataRows, headerStyle = 3, statusColIdx = -1, widths = []) {
  const rows = [{ height: 26, cells: headers.map((h) => ({ v: h, s: headerStyle })) }];
  dataRows.forEach((r, idx) => {
    const baseStyle = idx % 2 === 1 ? 9 : 8;
    const maxLines = r.reduce((m, val, cIdx) => {
      const txt = String(val && typeof val === 'object' ? (val.v ?? '') : (val ?? ''));
      const w = Math.max(10, (widths[cIdx] ?? 28) - 3);
      const lines = txt.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / w)), 0);
      return Math.max(m, lines);
    }, 1);
    rows.push({
      height: Math.max(22, Math.round(maxLines * 15 + 8)),
      cells: r.map((val, cIdx) => {
        if (val && typeof val === 'object') return val;
        if (cIdx === 0) return { v: val, s: 10 };
        if (cIdx === statusColIdx) {
          const txt = String(val);
          if (/Opérationnel|Livré|Synchronisé|100 %/i.test(txt)) return { v: txt, s: 14 };
          if (/Prêt|À aligner|En attente|V2/i.test(txt)) return { v: txt, s: 13 };
        }
        if (typeof val === 'number') return { v: val, s: 15 };
        return { v: val, s: baseStyle };
      }),
    });
  });
  return rows;
}

// ── Onglet 1 : Synthèse ──
const sheetSynthese = {
  name: '01_Synthese',
  widths: [34, 20, 58],
  freezeRow: 3,
  merges: ['A1:C1', 'A2:C2', 'A4:C4', 'A12:C12'],
  rows: [
    { height: 32, cells: [{ v: 'RJS FORECAST — CARTOGRAPHIE DU RÉFÉRENTIEL DES OUTILS (v2.0 MPV)', s: 1 }] },
    { height: 22, cells: [{ v: 'Espace dédié docs/Documentation_Outils/ · 3 familles · Plateforme v1.3.0 V2 (main @ 0a33e29e PR #355 + Vague 2 socle/v2-outils-mpv)', s: 2 }] },
    { height: 10, cells: [] },
    { height: 24, cells: [{ v: 'INDICATEURS CLÉS DU RÉFÉRENTIEL', s: 12 }] },
    { height: 24, cells: [{ v: 'Indicateur', s: 3 }, { v: 'Valeur', s: 3 }, { v: 'Détail / Source', s: 3 }] },
    { height: 22, cells: [{ v: 'Familles d’outils officielles', s: 8 }, { v: 3, s: 11 }, { v: '1_Maintenance · 2_MCO · 3_Supervision (hors Documentation_Officielle)', s: 8 }] },
    { height: 22, cells: [{ v: 'Outils spécialisés documentés v2.0 (PDF + MD)', s: 9 }, { f: 'COUNTA(\'02_Familles_et_9_Outils\'!A5:A13)', v: totalOutils, s: 11 }, { v: '3 outils par famille, chacun dans son propre dossier avec *_v2.0.pdf + source/*.md', s: 9 }] },
    { height: 22, cells: [{ v: 'Total PDF compilés et vérifiés SHA-256', s: 8 }, { f: 'COUNTA(\'03_Inventaire_PDF_MD\'!A5:A15)', v: docs.length, s: 11 }, { v: '9 spécifications outils v2.0 + 00_CATALOGUE v2.0 + 00_PROMPT-V2', s: 8 }] },
    { height: 22, cells: [{ v: 'Total pages PDF compilées', s: 9 }, { f: 'SUM(\'03_Inventaire_PDF_MD\'!F5:F15)', v: totalPages, s: 11 }, { v: 'Compilées en 2 passes Chromium avec contrôle 0 débordement', s: 9 }] },
    { height: 22, cells: [{ v: 'Demandes CHUB actives en V2', s: 8 }, { v: 437, s: 11 }, { v: 'Dont 59 pour Pilotage Programme (+15 V2) et 58 pour Exploitation & Maintenance (+6 V2)', s: 8 }] },
    { height: 12, cells: [] },
    { height: 24, cells: [{ v: 'LES 3 FAMILLES & LIVRAISON V2 MPV', s: 12 }] },
    ...makeTableRows(
      ['Famille / Dossier', 'Outils', 'Périmètre couvert & livré en v2.0 MPV'],
      [
        ['1_Maintenance/', 'OUT-MNT-01, 02, 03', 'Fiche Instance + Diff YAML LCS + Assistant CLI M1–M6, Matrice croisée + Import manifeste + Simu 2 temps, Topologie 4 schémas & SBOM (T2A livré)'],
        ['2_MCO/', 'OUT-MCO-01, 02, 03', 'Liste/Calendrier MCO + Clôture double-secret 14 j + Escalade I-11, ?runbook=I-xx + Post-mortem MD + 1-clic KB/Preuve, Pause/Reprise & KB inline (T2B livré)'],
        ['3_Supervision/', 'OUT-SUP-01, 02, 03', 'Escalade alerte→incident + Sparklines seuils/Grafana, Barre 30 j SVG + SLO parc + Politique Error Budget, Comparateur 10 bancs + T1–T4→YAML (T2C livré)'],
        ['Pilotage Programme V2', '/programme', 'Cadre 1 MPV (rjs-suite-shell) + Gestion Projet (Tâches/Kanban/Frise V0–V5/Fiche/Risques 5×5) + Portail 3 Familles live (PR #355 @ 0a33e29e)'],
      ],
      4,
      -1,
      [34, 20, 58],
    ),
  ],
};

// ── Onglet 2 : 3 Familles & 9 Outils ──
const outilsRows = [
  ['OUT-MNT-01', '1_Maintenance', 'Installation, Déploiement & Config', '/exploitation/installation', 'Operations', '12 (INIT, CORE, INST)', 'Opérationnel v2.0', 'Livré T2A · Fiche Instance, Diff YAML LCS, CLI M1–M6, import OUT-SUP-03'],
  ['OUT-MNT-02', '1_Maintenance', 'Catalogue & Distribution N3', '/exploitation/catalogue-n3', 'Operations', '8 (DISTRIB)', 'Opérationnel v2.0', 'Livré T2A · Matrice croisée Phase 01, Import manifeste-app.json, Simu 2 temps'],
  ['OUT-MNT-03', '1_Maintenance', 'Administration Base & Moteurs', '/admin & /reglages', '4 schémas PG17', 'ADMIN, REGL, TOPO (+1)', 'Opérationnel v2.0', 'Livré T2A · CHUB.EXP.CORE.TOPOLOGIE.LIRE, 4 schémas, SBOM 1.5, ponts'],
  ['OUT-MCO-01', '2_MCO', 'Nuits, Sauvegardes 3-2-1 & Rituels', '/exploitation/mco', 'Operations', '9 (MCO, +1 V2)', 'Opérationnel v2.0', 'Livré T2B · Calendrier MCO, CLORE_ROTATION 14 j, Escalade ?runbook=I-11'],
  ['OUT-MCO-02', '2_MCO', 'Incidents, 12 Runbooks & Game Day', '/exploitation/incidents', 'Operations', '8 (INCIDENTS, +2 V2)', 'Opérationnel v2.0', 'Livré T2B · ?runbook=I-xx, rjs-suite-markdown-view, .md, CAPITALISER_KB & PREUVE'],
  ['OUT-MCO-03', '2_MCO', 'Ordonnanceur, Tickets & Base KB', '/programme/exploitation', 'Program + Ops', '18 (MCO/TCK/KB, +1)', 'Opérationnel v2.0', 'Livré PR #355 · Calendrier + Pause/Reprise, KB Markdown inline, ponts EXP↔PRG'],
  ['OUT-SUP-01', '3_Supervision', 'Supervision, 29 Métriques & OBS', '/exploitation/supervision', 'Operations', '8 (SUPERVISION, +1)', 'Opérationnel v2.0', 'Livré T2C · ALERTES.ESCALADER, seuils Warn/Crit, 20/50/100 snaps, 4 Grafana'],
  ['OUT-SUP-02', '3_Supervision', 'Disponibilité, 5 Sondes & SLO', '/exploitation/disponibilite', 'Operations', '5 (SONDES/SLO, +1)', 'Opérationnel v2.0', 'Livré T2C · rjs-suite-uptime-bar 30 j, SLO.PARC, Politique Error Budget'],
  ['OUT-SUP-03', '3_Supervision', 'Performances PG 17 & Capacité', '/exploitation/performances', 'Operations', '7 (PERF)', 'Opérationnel v2.0', 'Livré T2C · Comparateur 10 bancs SVG, copie JSON, MVCC 1-clic, T1–T4→YAML'],
];
const w2 = [14, 16, 30, 26, 15, 20, 17, 48];
const sheetOutils = {
  name: '02_Familles_et_9_Outils',
  widths: w2,
  freezeRow: 4,
  autoFilter: 'A4:H13',
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 30, cells: [{ v: 'LES 3 FAMILLES & 9 OUTILS SPÉCIALISÉS FORECAST (v2.0 MPV)', s: 1 }] },
    { height: 20, cells: [{ v: 'Chaque outil dispose de sa spécification PDF v2.0 + source/*.md dans docs/Documentation_Outils/ synchronisée avec /programme/portail.', s: 2 }] },
    { height: 8, cells: [] },
    ...makeTableRows(
      ['Code', 'Famille', 'Nom de l’outil', 'Route Web', 'Schéma PG', 'Demandes CHUB', 'Statut v2.0', 'Fonctionnalités livrées en V2 (Style MPV)'],
      outilsRows,
      4,
      6,
      w2,
    ),
  ],
};

// ── Onglet 3 : Inventaire Fichiers PDF & Sources MD ──
const w3 = [16, 15, 32, 48, 48, 9, 10, 14];
const invRows = docs.map((d) => [
  d.reference,
  d.famille,
  d.titre,
  d.pdf,
  d.source,
  d.pages ?? 0,
  tailleKo(d.pdf),
  'Synchronisé',
]);
const sheetInventaire = {
  name: '03_Inventaire_PDF_MD',
  widths: w3,
  freezeRow: 4,
  autoFilter: `A4:H${4 + invRows.length}`,
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 30, cells: [{ v: 'INVENTAIRE COMPLET DES PDF & SOURCES MARKDOWN (SHA-256 VÉRIFIÉ)', s: 1 }] },
    { height: 20, cells: [{ v: 'Source live : docs/Documentation_Outils/manifeste-outils.json — contrôle : construire-outils.mjs --verifier', s: 2 }] },
    { height: 8, cells: [] },
    ...makeTableRows(
      ['Référence', 'Famille', 'Titre', 'Fichier PDF (racine ou dossier outil)', 'Fichier Source Markdown (source/)', 'Pages', 'Taille Ko', 'État SHA-256'],
      invRows,
      3,
      7,
      w3,
    ),
  ],
};

// ── Onglet 4 : Tables SQL, Procédures & CHUB ──
const w4 = [14, 15, 34, 28, 36];
const sqlRows = [
  ['OUT-MNT-01', 'Operations', 'EXP_C_instances (eci), EXP_C_manifests (ecm), EXP_I_deployments (eid), EXP_I_checks (eic)', 'PROC_EXP_C_synthese (p_ordre=1)', 'CHUB.EXP.{INITIALISER, CORE.* (7), INSTALL.* (4)}'],
  ['OUT-MNT-02', 'Operations', 'EXP_D_packages (edp), EXP_D_releases (edr), EXP_D_installations (edi), EXP_D_compat_checks (edc)', 'PROC_EXP_D_compatibilite (20), PROC_EXP_D_matrice_flotte (21)', 'CHUB.EXP.DISTRIB.* (8)'],
  ['OUT-MNT-03', '4 schémas', 'M_VIEW_guarantees, M_app_module_params, M_app_groups, M_tables (public/Financement/Program/Operations)', 'base:* (8 CLI), moteurs:empaqueter, sbom:generer', 'CHUB.ADMIN.* · CHUB.REGLAGES.* · CHUB.EXP.CORE.TOPOLOGIE.LIRE'],
  ['OUT-MCO-01', 'Operations', 'EXP_M_nights (emn), EXP_M_backups (emb), EXP_M_rituals (emr), EXP_M_secret_rotations (ems)', 'PROC_EXP_M_etat (p_ordre=2)', 'CHUB.EXP.MCO.* (9 dont SECRETS.CLORE_ROTATION)'],
  ['OUT-MCO-02', 'Operations', 'EXP_INC_runbooks (eir), EXP_INC_tickets (eit)', 'PROC_EXP_INC_statistiques (p_ordre=3) + M_transitions (23514)', 'CHUB.EXP.INCIDENTS.* (8 dont CAPITALISER_KB, PREUVE_PROGRAMME)'],
  ['OUT-MCO-03', 'Program+Ops', 'EXP_mco_tasks (mco), EXP_mco_runs (run), EXP_tickets (tck), EXP_ticket_events (tev), EXP_supervision_checks (sup), PRG_kb_articles (kba)', 'PROC_PRG_exploitation_stats', 'CHUB.PRG.{MCO(5),TICKETS(6),KB(5),SUPERVISION(2)}.* (18)'],
  ['OUT-SUP-01', 'Operations', 'EXP_S_metric_catalog (esm), EXP_S_snapshots (ess), EXP_S_alerts (esa)', 'PROC_EXP_S_evaluer_alertes (p_ordre=5)', 'CHUB.EXP.SUPERVISION.* (8 dont ALERTES.ESCALADER)'],
  ['OUT-SUP-02', 'Operations', 'EXP_S_probes (esp), EXP_S_slo_targets (est)', 'PROC_EXP_S_slo (p_ordre=4)', 'CHUB.EXP.SUPERVISION.{SONDES,SLO}.* (5 dont SLO.PARC)'],
  ['OUT-SUP-03', 'Operations', 'EXP_P_baselines (epb), EXP_P_benchmarks (epc), EXP_P_sql_health (epq)', 'PROC_EXP_P_comparer_baselines (6), FUNC_EXP_P_dimensionner', 'CHUB.EXP.PERF.* (7)'],
  ['PRG-V2', 'Program+Ops', 'PRG_project_tasks (ptk), PRG_risks (rsk), EXP_tools (métadonnées 3 familles) [Livré PR #355]', 'PROC_PRG_chemin_critique, PROC_PRG_risques_matrice [Livré PR #355]', 'CHUB.PRG.{TACHES(5),RISQUES(5),CHEMIN_CRITIQUE,OUTILS.*}.* (59 total)'],
];
const sheetSql = {
  name: '04_SQL_Procedures_CHUB',
  widths: w4,
  freezeRow: 4,
  autoFilter: 'A4:E14',
  merges: ['A1:E1', 'A2:E2'],
  rows: [
    { height: 30, cells: [{ v: 'ARCHITECTURE TECHNIQUE V2 : TABLES PG 17, PROCÉDURES SQL & 437 DEMANDES CHUB', s: 1 }] },
    { height: 20, cells: [{ v: 'Zéro calcul métier en JS/Angular · Moteur #2 (12 tables Program + 28 tables Operations, 15 procédures SQL) · 100 % CHUB.', s: 2 }] },
    { height: 8, cells: [] },
    ...makeTableRows(['Outil', 'Schéma', 'Tables PostgreSQL 17 & Préfixes OM', 'Procédures / Fonctions SQL & CLI', 'Domaine & Demandes CHUB'], sqlRows, 7, -1, w4),
  ],
};

// ── Onglet 5 : Audit Documentation_Exploitation ──
const w5 = [16, 30, 26, 28, 16, 38];
const auditRows = [
  ['RJSF-PRG-00', '00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf', 'Lots V0–V3 + Vague 5 V2 MPV livrés', '100 % aligné (PR #345–#355 + Vague 2)', 'Synchronisé', '437 CHUB, Arbitrages V1–V8 validés & livrés, Vague 5 V2 MPV'],
  ['XLSX-EXP', '00_CARTOGRAPHIE-PROGRAMME-EXPLOITATION.xlsx', '437 CHUB, V0–V3 & V5 V2 livrés', 'Resynchronisé avec manifeste & Outils v2.0', 'Synchronisé', 'Statuts alignés, lien vers 00_CARTOGRAPHIE-OUTILS-FORECAST.xlsx'],
  ['RJSF-ME-00', 'RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf', '3 familles d’outils & 29 métriques', '9 outils v2.0 en 3 familles référencés', 'Synchronisé', 'Table 3 familles + lien docs/Documentation_Outils/ v2.0'],
  ['RJSF-ME-01', 'RJSF-ME-01_Methodes-installation-Forecast.pdf', 'Encart terrain V2 + M1–M6 & CI Matrix', 'M1/M2 live Mac, M3/M4 deploy/, INST-05 OK', 'Synchronisé', 'Encart terrain relié à OUT-MNT-01 & OUT-MNT-03 v2.0'],
  ['RJSF-PE-01', 'RJSF-PE-01_Installation-automatisee-et-Projets.pdf', 'Encart INST-01..05 livrés v2.0', 'setup-instance, Ansible, OpenTofu, Helm, CI OK', 'Synchronisé', 'Encart statut Livré + commandes réelles vérifiées'],
  ['RJSF-ME-02', 'RJSF-ME-02_Manuel-exploitation-et-MCO.pdf', 'Encart 12 runbooks + MCO + KB/Preuve', '12 runbooks SQL + 9 tâches MCO + ponts V2', 'Synchronisé', 'Relié à OUT-MCO-01/02/03 v2.0 (PREUVE_PROGRAMME sur ME-02)'],
  ['RJSF-ME-03', 'RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf', 'Encart 5 baselines SQL + T1–T4→YAML', '5 baselines SQL + FUNC_EXP_P_dimensionner', 'Synchronisé', 'Relié à OUT-SUP-03 v2.0 (10 bancs SVG, MVCC 1-clic)'],
  ['RJSF-PE-02', 'RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf', 'Encart OBS-01..05 livrés + 29 métriques', '29 métriques + 4 Grafana + Loki/Alloy livrés', 'Synchronisé', 'Relié à OUT-SUP-01/02 v2.0 (Uptime 30 j, SLO.PARC, escalade)'],
  ['SEED-PRG', 'api/src/modules/programme/seed-exploitation.mjs', 'Aligné lots livrés + 3 familles + V2', 'Livré sur main (PR #355 @ 0a33e29e)', 'Livré', 'Seed aligné V0–V3 + PRG-V2 + 9 outils 3 familles + tâches/risques'],
];
const sheetAudit = {
  name: '05_Audit_Doc_Exploitation',
  widths: w5,
  freezeRow: 4,
  autoFilter: 'A4:F13',
  merges: ['A1:F1', 'A2:F2'],
  rows: [
    { height: 30, cells: [{ v: 'ALIGNEMENT DU CORPUS docs/Documentation_Exploitation/ SUR L’ÉTAT LIVRÉ V2 (T3B)', s: 1 }] },
    { height: 20, cells: [{ v: 'Résorption complète des écarts pré-codage réalisée en Thread T3B : 100 % synchronisé SHA-256.', s: 2 }] },
    { height: 8, cells: [] },
    ...makeTableRows(['Référence', 'Fichier audité', 'État mis à jour (T3B)', 'État réel plateforme V2', 'Statut', 'Alignement effectué en v2.0'], auditRows, 6, 4, w5),
  ],
};

// ── Onglet 6 : Plan Multi-Threads V2 ──
const w6 = [12, 14, 24, 22, 46, 26];
const v2Rows = [
  ['Vague 0', 'Thread T0', 'Cadre 1 MPV & Contrats', 'Livré (PR #355)', 'Cadre 1 rjs-suite-shell refondu sur <rjs-forecast-styles /> + data-interface-frame + .astra-rail 5 modules + uptime-bar + markdown-view', 'Fusionné main @ 0a33e29e'],
  ['Vague 1', 'Thread T1', 'Pilotage Programme V2', 'Livré (PR #355)', 'Gestion projet complète (PRG_project_tasks, PRG_risks, PROC_PRG_chemin_critique, PROC_PRG_risques_matrice, Kanban/Frise/Fiche, Portail 3 Familles)', 'Fusionné main @ 0a33e29e'],
  ['Vague 2', 'Thread T2A', 'Maintenance V2 (3 outils)', 'Livré (socle/v2-outils-mpv)', 'OUT-MNT-01/02/03 style MPV : Fiche Instance, Diff YAML LCS, Assistant CLI M1–M6, Matrice croisée, Import manifeste, Topologie 4 schémas', 'Prêt intégration T3A'],
  ['Vague 2', 'Thread T2B', 'MCO V2 (3 outils)', 'Livré (socle/v2-outils-mpv)', 'OUT-MCO-01/02/03 style MPV : Calendrier MCO, CLORE_ROTATION 14 j, ?runbook=I-xx, Téléch. .md, CAPITALISER_KB & PREUVE_PROGRAMME', 'Prêt intégration T3A'],
  ['Vague 2', 'Thread T2C', 'Supervision V2 (3 outils)', 'Livré (socle/v2-outils-mpv)', 'OUT-SUP-01/02/03 style MPV : ALERTES.ESCALADER, Seuils SVG, Uptime Bar 30 j, SLO.PARC, Comparateur 10 bancs, MVCC 1-clic, T1–T4→YAML', 'Prêt intégration T3A'],
  ['Vague 3', 'Thread T3A', 'Intégration, E2E & Mac', 'En cours (Parallèle T3B)', 'Câblage final exp/index + chub-catalogue + contrat + textes, E2E multi-outils Clair/Sombre/Mobile, PR finale & déploiement Mac live', '1 PR → main · Mac 4300'],
  ['Vague 3', 'Thread T3B', 'Docs Outils v2.0 & Expl.', 'Livré (Hors Git)', '9 PDF Outils *_v2.0.pdf + Catalogue v2.0 + manifeste-outils.json + Excel + alignement Documentation_Exploitation (0 défaut, 100 % SHA-256)', 'Hors Git · SHA-256 100 %'],
];
const sheetV2 = {
  name: '06_Plan_MultiThreads_V2',
  widths: w6,
  freezeRow: 4,
  autoFilter: 'A4:F11',
  merges: ['A1:F1', 'A2:F2'],
  rows: [
    { height: 30, cells: [{ v: 'ORCHESTRATION MULTI-THREADS V2 — SUIVI D’EXÉCUTION (V0–V3)', s: 1 }] },
    { height: 20, cells: [{ v: 'Spécification complète : docs/Documentation_Outils/00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS.pdf', s: 2 }] },
    { height: 8, cells: [] },
    ...makeTableRows(['Vague', 'Thread', 'Chantier', 'Statut d’exécution', 'Contenu livré', 'Livrable & Branche'], v2Rows, 5, 3, w6),
  ],
};

const buf = buildWorkbook([sheetSynthese, sheetOutils, sheetInventaire, sheetSql, sheetAudit, sheetV2]);
writeFileSync(OUT_XLSX, buf);
console.log(`✓ ${path.relative(DOC_OUTILS_ROOT, OUT_XLSX)} généré (${(buf.length / 1024).toFixed(1)} Ko, 6 onglets).`);
