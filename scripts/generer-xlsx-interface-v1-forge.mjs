#!/usr/bin/env node
// Générateur zéro-dépendance :
//   1. Produit le classeur Excel de formalisation & cartographie de l'Interface V1 de Forge Forecast :
//        docs/Documentation_Officielle/98_Travail/Forge_Forecast/01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx
//   2. Génère le chapitre 4 synchronisé de `RJSF-DEV-02` (`04-matrice-exhaustive-ui-2iam-et-parcours.md`)
//      depuis la même source de vérité (`catalogue-ui-v1.mjs`) pour garantir 0 écart XLSX ↔ PDF.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ECRANS_FORGE_V1,
  ELEMENTS_UI_FORGE_V1,
  LOTS_REALISATION_V1,
  PARAMETRES_CHUB_INVENTAIRE,
  PARCOURS_FORGE_V1,
} from '../docs/Documentation_Officielle/99_Sources/rjsf-dev-02/catalogue-ui-v1.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/Forge_Forecast');
const OUT_XLSX = path.join(OUT_DIR, '01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx');
const OUT_MD = path.join(ROOT, 'docs/Documentation_Officielle/99_Sources/rjsf-dev-02/04-matrice-exhaustive-ui-2iam-et-parcours.md');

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
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF4C1D95"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF14532D"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF166534"/><name val="Calibri"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E1038"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F3FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF6D28D9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF92400E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF075985"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>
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
  ];
  sheets.forEach((s, i) => entries.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: buildSheetXml(s) }));
  return buildZip(entries);
}

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const genereLe = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

const totalElem = ELEMENTS_UI_FORGE_V1.length;
const nbExistants = ELEMENTS_UI_FORGE_V1.filter((e) => e.etat === 'Existant').length;
const nbNouveaux = ELEMENTS_UI_FORGE_V1.filter((e) => e.etat !== 'Existant').length;
const nbChubParams = PARAMETRES_CHUB_INVENTAIRE.length;

// ────────────────────────── Onglet 1 : Synthèse & 6 Écrans V1 ──────────────────────────
const sheet1 = {
  name: '1. 6 Écrans V1 Forge',
  widths: [6, 16, 26, 26, 24, 34, 52, 48],
  freezeRow: 4,
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 30, cells: [{ v: 'FORGE FORECAST (/forge) — CARTOGRAPHIE DES 6 ÉCRANS DE L’INTERFACE V1 (CADRE 1 STYLE MPV)', s: 1 }, ...Array(7).fill(null)] },
    { height: 22, cells: [{ v: `Source unique RJSF-DEV-02 · ${ECRANS_FORGE_V1.length} écrans · ${totalElem} éléments UI/2IAM (${nbExistants} existants + ${nbNouveaux} nouveaux V1) · ${nbChubParams} paramètres CHUB · Généré le ${genereLe}`, s: 2 }, ...Array(7).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['#', 'ID Écran 2IAM', 'Route Angular', 'Titre', 'Statut V1', 'Lignes de Service N2', 'Mission & contenu zone principale', 'Boîte à outils droite MPV (.astra-rail)'].map((h) => ({ v: h, s: 3 })) },
    ...ECRANS_FORGE_V1.map((e, i) => {
      const s = i % 2 ? 9 : 8;
      const stStyle = e.statutActuel.startsWith('Nouveau') ? 13 : 14;
      return {
        height: 46,
        cells: [
          { v: e.ordre, s: 15 },
          { v: e.uiId, s: 10 },
          { v: e.route, s: 10 },
          { v: e.titre, s: 12 },
          { v: e.statutActuel, s: stStyle },
          { v: e.lignesN2.join(' · '), s },
          { v: e.mission, s },
          { v: e.railDroitMpv, s },
        ],
      };
    }),
  ],
};

// ────────────────────────── Onglet 2 : Carte Exhaustive UI ↔ 2IAM ──────────────────────────
const sheet2 = {
  name: '2. Carte UI ↔ 2IAM',
  widths: [34, 28, 28, 13, 14, 15, 32, 34, 32, 54],
  freezeRow: 4,
  autoFilter: `A4:J${4 + totalElem}`,
  merges: ['A1:J1', 'A2:J2'],
  rows: [
    { height: 28, cells: [{ v: 'CARTE EXHAUSTIVE DES CONTRÔLES & ZONES UI DE FORGE FORECAST V1 (1ʳᵉ COLONNE = ID 2IAM)', s: 1 }, ...Array(9).fill(null)] },
    { height: 22, cells: [{ v: `Continuité stricte sur EP_FID_seq_n3 : ${nbExistants} IDs Front existants conservés (N3FRG01..342) + ${nbNouveaux} nouveaux IDs V1 dès N3FRG392END`, s: 2 }, ...Array(9).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['ID 2IAM (valeur exacte)', 'Attribut HTML (`attribut`)', 'Écran / Cadre', 'État', 'Classe 2IAM', 'Cible UI', 'Demande CHUB', 'ID Back N2', 'Clé RJSF TM', 'Rôle fonctionnel'].map((h) => ({ v: h, s: 4 })) },
    ...ELEMENTS_UI_FORGE_V1.map((el, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 28,
        cells: [
          { v: el.id2iam, s: 10 },
          { v: el.attribut, s: 10 },
          { v: el.ecran, s },
          { v: el.etat, s: el.etat === 'Existant' ? 14 : 13 },
          { v: el.classe, s: el.classe === 'back_action' ? 13 : 14 },
          { v: el.targetUiId, s: 10 },
          { v: el.chub, s: el.chub === '—' ? s : 10 },
          { v: el.backId, s: el.backId === '—' ? s : 10 },
          { v: el.cleTexte, s },
          { v: el.role, s },
        ],
      };
    }),
  ],
};

// ────────────────────────── Onglet 3 : Console Paramètres CHUB (Amont / Aval / Nom / Valeur) ──────────────────────────
const sheet3 = {
  name: '3. Console Paramètres CHUB',
  widths: [34, 38, 36, 32, 26, 12, 16, 32],
  freezeRow: 4,
  autoFilter: `A4:H${4 + nbChubParams}`,
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 28, cells: [{ v: 'CONSOLE PARAMÈTRES CHUB (/forge/chub · N3FRG392END) — TABLE CANONIQUE AMONT / AVAL / NOM / VALEUR', s: 1 }, ...Array(7).fill(null)] },
    { height: 22, cells: [{ v: `${nbChubParams} paramètres techniques CHUB, Multi-Instances et paramètres routés vers les étages du dessous (secrets masqués ***)`, s: 2 }, ...Array(7).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Amont (émetteur / source)', 'Aval (où CHUB route)', 'Nom du paramètre', 'Valeur active / défaut', 'Catégorie', 'Origine', 'Édition UI', 'Valeurs admises'].map((h) => ({ v: h, s: 5 })) },
    ...PARAMETRES_CHUB_INVENTAIRE.map((p, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 28,
        cells: [
          { v: p.amont, s },
          { v: p.aval, s },
          { v: p.nom, s: 10 },
          { v: p.valeurDefaut, s: p.valeurDefaut.includes('***') ? 13 : 10 },
          { v: p.categorie, s: 12 },
          { v: p.origine, s: 14 },
          { v: p.modifiableUi, s: p.modifiableUi.startsWith('Oui') ? 11 : s },
          { v: p.valeursPossibles, s },
        ],
      };
    }),
  ],
};

// ────────────────────────── Onglet 4 : Parcours Humain & IA (2IAM) ──────────────────────────
const sheet4 = {
  name: '4. 8 Parcours Humain & IA',
  widths: [8, 38, 20, 26, 76, 48],
  freezeRow: 4,
  merges: ['A1:F1', 'A2:F2'],
  rows: [
    { height: 28, cells: [{ v: 'LES 8 PARCOURS DE RÉFÉRENCE (HUMAIN + AGENT IA VIA 2IAM) SUR FORGE FORECAST V1', s: 1 }, ...Array(5).fill(null)] },
    { height: 22, cells: [{ v: 'Chaque étape correspond à un identifiant unique N3FRG... présent dans le Manuel Utilisateur Vivant JSON RAM', s: 2 }, ...Array(5).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Code', 'Parcours', 'Acteurs', 'Écrans traversés', 'Chaîne des étapes (IDs 2IAM exacts)', 'Résultat certifié attendu'].map((h) => ({ v: h, s: 6 })) },
    ...PARCOURS_FORGE_V1.map((p, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 68,
        cells: [
          { v: p.id, s: 11 },
          { v: p.titre, s: 12 },
          { v: p.acteur, s: 14 },
          { v: p.ecrans, s: 10 },
          { v: p.etapes.map((e, idx) => `${idx + 1}. ${e}`).join('\n'), s: 10 },
          { v: p.resultatAttendu, s },
        ],
      };
    }),
  ],
};

// ────────────────────────── Onglet 5 : Lots de Codage V1 & Arbitrages ──────────────────────────
const sheet5 = {
  name: '5. Lots V1 & Arbitrages',
  widths: [36, 62, 42, 36, 12],
  freezeRow: 4,
  merges: ['A1:E1', 'A2:E2'],
  rows: [
    { height: 28, cells: [{ v: 'PLAN DE CODAGE INCRÉMENTAL DE L’INTERFACE V1 FORGE FORECAST (4 LOTS INDÉPENDANTS)', s: 1 }, ...Array(4).fill(null)] },
    { height: 22, cells: [{ v: 'Les 3 premiers lots s’appuient à 100 % sur le Back CHUB déjà certifié ; le Lot UI-4 ajoute la Ligne #5 dev-fab-chub (FCH)', s: 2 }, ...Array(4).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Lot', 'Périmètre fonctionnel & UI', 'Fichiers cibles', 'Prérequis Back', 'Effort'].map((h) => ({ v: h, s: 7 })) },
    ...LOTS_REALISATION_V1.map((l, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 52,
        cells: [
          { v: l.lot, s: 10 },
          { v: l.perimetre, s },
          { v: l.fichiersCibles, s: 10 },
          { v: l.prerequisBack, s: l.prerequisBack.startsWith('Aucun') ? 11 : 13 },
          { v: l.effort, s: 14 },
        ],
      };
    }),
  ],
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_XLSX, buildWorkbook([sheet1, sheet2, sheet3, sheet4, sheet5]));

// ────────────────────────── Génération du chapitre 4 synchronisé de RJSF-DEV-02 ──────────────────────────
const md = [];
md.push('---');
md.push('titre: Matrice exhaustive UI ↔ 2IAM et les 8 parcours de référence');
md.push(`chapeau: Inventaire complet des ${totalElem} écrans, contrôles et zones de Forge Forecast V1 (${nbExistants} existants + ${nbNouveaux} à créer dès N3FRG392END) et leurs 8 parcours Humain + IA.`);
md.push('---');
md.push('');
md.push('## Carte exhaustive des écrans, contrôles et zones (`N3FRG` continu)');
md.push('');
md.push(`Cette matrice est générée depuis la même source de vérité que le classeur \`01_CARTOGRAPHIE-INTERFACE-V1-FORGE-FORECAST.xlsx\`. Les **${nbExistants} IDs Front existants** restent strictement inchangés ; les **${nbNouveaux} nouveaux IDs V1** poursuivent la séquence \`EP_FID_seq_n3\` sans aucun trou ni retour à 0 à partir de **\`N3FRG392END\`**.`);
md.push('');
const breakLong = (s) => String(s).replace(/([._/]|AND)/g, '$1\u200b');
const courtEcran = (s) => String(s).replace(/\s*\([^)]*\)/g, '');
md.push('| ID 2IAM (valeur exacte) | Écran & Statut | Classe & CHUB | Rôle dans l’interface |');
md.push('| :--- | :--- | :--- | :--- |');
for (const el of ELEMENTS_UI_FORGE_V1) {
  const chubTxt = el.chub !== '—' ? `${el.classe} · \`${breakLong(el.chub)}\`` : el.classe;
  md.push(`| \`${breakLong(el.id2iam)}\` | ${courtEcran(el.ecran)} (*${el.etat}*) | ${chubTxt} | ${el.role} |`);
}
md.push('');
md.push('## Les 8 parcours de référence (Humain + Agent IA via `2IAM`)');
md.push('');
md.push('| Code | Parcours & Acteurs | Chaîne d’identifiants `2IAM` | Résultat certifié |');
md.push('| :--- | :--- | :--- | :--- |');
for (const p of PARCOURS_FORGE_V1) {
  const chaine = p.etapes.map((e, idx) => `${idx + 1}) ${breakLong(e)}`).join(' · ');
  md.push(`| **${p.id}** | **${p.titre}** (*${p.acteur}*) | ${chaine} | ${p.resultatAttendu} |`);
}
md.push('');

writeFileSync(OUT_MD, md.join('\n') + '\n', 'utf8');
console.log(`✓ XLSX Interface V1 généré : ${path.relative(ROOT, OUT_XLSX)} (${ECRANS_FORGE_V1.length} écrans, ${totalElem} éléments UI/2IAM, ${nbChubParams} params CHUB).`);
console.log(`✓ Chapitre 4 RJSF-DEV-02 généré : ${path.relative(ROOT, OUT_MD)}.`);
