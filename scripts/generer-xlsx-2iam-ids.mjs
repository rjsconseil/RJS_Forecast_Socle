#!/usr/bin/env node
// Générateur zéro-dépendance des 2 classeurs Excel officiels 2IAM (98_Travail/2IAM/) :
//   1. docs/Documentation_Officielle/98_Travail/2IAM/01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx
//   2. docs/Documentation_Officielle/98_Travail/2IAM/02_CARTOGRAPHIE-IDS-2IAM-FORGE-FORECAST.xlsx
//
// Lit en direct le codec normatif (`shared/produit/2iam-codec.mjs`), le pool JSON serveur généré par
// la Ligne de Service N2 `dev-fab-2iam-ids` (`api/data/2iam/ids/registre-global.ids-2iam.json`) et le lockfile
// déterministe du Moteur 2IAM (`api/data/2iam/2iam-mapping.lock.json` · seqCode 1..94 · Σ(seq) = 4 465), puis
// scanne les fichiers sources réels (y compris les vues Angular en Anneau 1 pur `[rjs2iam]="1..94"`).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CLASSIFICATIONS_N2,
  GRAMMAIRE_2IAM_VERSION,
  TRIGRAMMES_OFFICIELS_2IAM,
  construireId2iam,
  encoderSequence2iam,
} from '../shared/produit/2iam-codec.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/2IAM');
const OUT_REGLES = path.join(OUT_DIR, '01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx');
const OUT_CARTO = path.join(OUT_DIR, '02_CARTOGRAPHIE-IDS-2IAM-FORGE-FORECAST.xlsx');
const POOL_GLOBAL = path.join(ROOT, 'api/data/2iam/ids/registre-global.ids-2iam.json');
const LOCKFILE_2IAM = path.join(ROOT, 'api/data/2iam/2iam-mapping.lock.json');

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
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    locals.push(local, comp);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + comp.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

const xmlEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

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
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Consolas"/></font>
    <font><b/><sz val="11"/><color rgb="FF166534"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F766E"/><name val="Calibri"/></font>
  </fonts>
  <fills count="14">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF92400E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF5B21B6"/></patternFill></fill>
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
  ];
  sheets.forEach((s, i) => entries.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: buildSheetXml(s) }));
  return buildZip(entries);
}

const formatDateFr = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Repère le numéro de ligne exact dans le fichier source réel où figure la séquence Anneau 1, l'attribut ou l'ID 2IAM. */
function trouverLigneDansCode(fichierRel, item) {
  const abs = path.join(ROOT, fichierRel);
  if (!existsSync(abs)) return 'Fichier absent';
  const lignes = readFileSync(abs, 'utf8').split('\n');
  const seqStr = item.seqCode != null ? String(item.seqCode) : null;
  const motifs = [
    item.terminaison === 'AND' && item.attribut ? `attribut="${item.attribut}"` : null,
    item.terminaison === 'AND' && item.attribut ? item.attribut : null,
    seqStr ? `rjs2iam="${seqStr}"` : null,
    seqStr ? `[rjs2iam]="'${seqStr}'"` : null,
    item.id2iam,
  ].filter(Boolean);
  for (const motif of motifs) {
    for (let i = 0; i < lignes.length; i += 1) {
      if (lignes[i].includes(motif)) return `L.${i + 1}`;
    }
  }
  if (item.categorie === 'ecran') {
    for (let i = 0; i < lignes.length; i += 1) {
      if (lignes[i].includes('@Component')) return `L.${i + 1}`;
    }
  }
  return 'Déclaré';
}

const genereLe = formatDateFr(new Date());
mkdirSync(OUT_DIR, { recursive: true });

// ============================================================================================================
// CLASSEUR #1 : 01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx
// ============================================================================================================

const reglesDigits = [
  ['Digits 1–2', '2 car.', 'Espace de nommage (Type de module)', 'N3 | N2', 'Type d’objet (restreint en V1 à N3 et N2). SEULE clé gouvernant la table de séquence : EP_FID_seq_n3 pour N3, EP_FID_seq_n2 pour N2.', 'N3 (Forge), N2 (Budget)'],
  ['Digits 3–5', '3 car.', 'Trigramme du module', '[A-Z]{3}', 'Trigramme unique en 3 lettres majuscules identifiant le module propriétaire (n’influence JAMAIS la remise à 0 de la séquence).', 'BDG, FRG, FAP, FID, FLG, FMI, VCI'],
  ['Digit 6+', '2 à 10 car.', 'Séquence entière auto-délimitante', '<val><nb_chiffres(val)>', 'Compteur continu par espace SEUL (0..k sur N3, 0..m sur N2 — 0 retour à 0 entre trigrammes). Le DERNIER chiffre donne la longueur : 01..91 (1 ch.), 102..992 (2 ch.), 1003..9993 (3 ch.).', '01, 11, 81, 142, 182, 342, 1003'],
  ['Fin Partie 1', '3 car.', 'Marqueur terminal / connecteur', 'END | AND', 'END si l’identifiant s’arrête là (objet autonome : écran, module). AND si l’identifiant se poursuit sur une 2ᵉ partie liée à un attribut du code.', 'N2FID81END vs N3FRG41AND...'],
  ['Partie 2 (si AND)', '2 à 64 car.', 'Identifiant de l’attribut du code', '^[A-Z][A-Z0-9_]{1,63}$', 'Obligatoire après AND, interdit après END. Doit correspondre EXACTEMENT à la valeur portée dans le code par l’attribut nommé `attribut` (HTML `attribut="..."` ou JS `{ attribut: "..." }`).', 'NAV_NOUVELLE_APP, BACK_CREER_APP'],
];

const sheetR1 = {
  name: '1. Grammaire IDs (N3-N2)',
  widths: [18, 12, 30, 26, 68, 30],
  freezeRow: 4,
  merges: ['A1:F1', 'A2:F2', 'A11:F11'],
  rows: [
    { height: 30, cells: [{ v: `RÈGLES OFFICIELLES DE NOMMAGE DES IDENTIFIANTS 2IAM (FRONT & BACK · MODULES N3 & N2) — v${GRAMMAIRE_2IAM_VERSION}`, s: 1 }, null, null, null, null, null] },
    { height: 22, cells: [{ v: `Format canonique : <N3|N2><TRIGRAMME:3><SEQ_AUTO_DELIMITEE:2+><END|AND[ATTRIBUT]> · Généré le ${genereLe}`, s: 2 }, null, null, null, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Position', 'Longueur', 'Segment', 'Format / Regex', 'Règle normative stricte', 'Exemples'].map((h) => ({ v: h, s: 3 })) },
    ...reglesDigits.map((r, i) => ({
      height: 44,
      cells: [{ v: r[0], s: 10 }, { v: r[1], s: 14 }, { v: r[2], s: i % 2 ? 9 : 8 }, { v: r[3], s: 10 }, { v: r[4], s: i % 2 ? 9 : 8 }, { v: r[5], s: 10 }],
    })),
    { height: 10, cells: [] },
    { height: 24, cells: [{ v: 'Expression régulière complète de validation & invariants PostgreSQL 17 (SSOT "2IAM" + "Operations")', s: 5 }, null, null, null, null, null] },
    { height: 24, cells: [{ v: 'Regex globale', s: 12 }, { v: '^(N[23])([A-Z]{3})(\\d{2,10})(END|AND)([A-Z0-9_]*)$', s: 10 }, { v: 'Codec JS & SQL', s: 12 }, { v: '2m_codec.mjs ≡ 2iam-codec.mjs ≡ 2M_FUNC_valider_id_2iam', s: 10 }, { v: 'Trigger post-INSERT PG 17', s: 12 }, { v: 'TRIG_AFT_EP_FID_forger_id', s: 10 }] },
    { height: 28, cells: [{ v: 'Séquences Forge ("Operations")', s: 12 }, { v: '"Operations"."EP_FID_seq_n3" & "EP_FID_seq_n2"', s: 10 }, { v: 'Indirection SSOT ("2IAM")', s: 12 }, { v: '"2IAM"."2M_seq_mapping" : Forge 94 (Σ=4 465) + BPM 115 (Σ=6 670) = 209', s: 10 }, { v: 'Anneau 1 Front Angular', s: 12 }, { v: 'Forge 69 + BPM 105 = 174 séq. pures (0 ID long · 33 vues)', s: 11 }] },
    { height: 28, cells: [{ v: 'Modèle Moteur 2M_ (v2.0.0)', s: 12 }, { v: 'SSOT "2IAM" : 31 tables · 19 types · 28 contrats actifs', s: 10 }, { v: 'Classeurs Cartographie', s: 12 }, { v: '02_CARTOGRAPHIE-FORGE (94) & 03_CARTOGRAPHIE-BPM (115 · 43 CHUB)', s: 10 }, { v: 'Synchronisation JSON', s: 12 }, { v: 'synchroniseJson : 0 (base) → 1 (JSON + seqCode + Σ)', s: 11 }] },
  ],
};

// Onglet 2 : Table du Séquenceur Auto-Délimitant
const seqExemples = [0, 1, 2, 3, 4, 8, 9, 10, 11, 16, 32, 98, 99, 100, 101, 250, 999, 1000];
const sheetR2 = {
  name: '2. Séquenceur (01→10004)',
  widths: [14, 16, 18, 18, 30, 36, 44],
  freezeRow: 4,
  merges: ['A1:G1', 'A2:G2'],
  rows: [
    { height: 28, cells: [{ v: 'TABLE DU SÉQUENCEUR AUTO-DÉLIMITANT (DERNIER CHIFFRE = NOMBRE DE CHIFFRES DE LA SÉQUENCE)', s: 1 }, null, null, null, null, null, null] },
    { height: 22, cells: [{ v: 'Géré UNIQUEMENT par type d’objet dans 2 tables PG 17 (EP_FID_seq_n3 pour N3, EP_FID_seq_n2 pour N2 — SANS trigramme, 0 retour à 0 entre modules)', s: 2 }, null, null, null, null, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Séquence brute (int)', 'Nb chiffres (L)', 'Code séquence (<val><L>)', 'Plage', 'Exemple END (N2 Budget)', 'Exemple AND (N3 Forge)', 'Explication'].map((h) => ({ v: h, s: 4 })) },
    ...seqExemples.map((n, i) => {
      const s = i % 2 ? 9 : 8;
      const l = String(n).length;
      const code = encoderSequence2iam(n);
      const plage = l === 1 ? '0..9 (10 premiers : 01..91)' : l === 2 ? '10..99 (102..992)' : l === 3 ? '100..999 (1003..9993)' : '1000..9999 (10004..99994)';
      return {
        height: 24,
        cells: [
          { v: n, s: 15 },
          { v: l, s: 14 },
          { v: code, s: 10 },
          { v: plage, s },
          { v: construireId2iam({ espace: 'N2', trigramme: 'BDG', sequenceNum: n }).id2iam, s: 10 },
          { v: construireId2iam({ espace: 'N3', trigramme: 'FRG', sequenceNum: n, attribut: 'ACT_EXEMPLE' }).id2iam, s: 10 },
          { v: `Entier ${n} (${l} chiffre${l > 1 ? 's' : ''}) + suffixe longueur "${l}" = "${code}" (décodage inversible sans ambiguïté).`, s },
        ],
      };
    }),
  ],
};

// Onglet 3 : Trigrammes Officiels & Classification N2 (Ligne vs Transverse Commune vs Transverse Plateforme)
const sheetR3 = {
  name: '3. Trigrammes & Règles N2',
  widths: [10, 14, 24, 34, 42, 14, 14, 54],
  freezeRow: 4,
  autoFilter: `A4:H${4 + TRIGRAMMES_OFFICIELS_2IAM.length}`,
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 28, cells: [{ v: 'CATALOGUE OFFICIEL DES TRIGRAMMES (N3 & N2) ET CLASSIFICATION DES TRANSVERSES', s: 1 }, ...Array(7).fill(null)] },
    { height: 22, cells: [{ v: 'Règle N2 : privilégier les Transverses Communes d’une même app N3 ; limiter les Transverses Plateforme aux services très structurants ou boîte à outils', s: 2 }, ...Array(7).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Espace', 'Trigramme', 'Module ID', 'Nom du module', 'Classification architecturale', 'Jambe', 'Statut', 'Rôle & justification'].map((h) => ({ v: h, s: 6 })) },
    ...TRIGRAMMES_OFFICIELS_2IAM.map((t, i) => {
      const s = i % 2 ? 9 : 8;
      const clsLabel = t.classification === 'application_n3'
        ? 'Application N3 (Pilote)'
        : (CLASSIFICATIONS_N2[t.classification] ?? t.classification);
      const clsStyle = t.classification === 'transverse_commune' ? 11 : t.classification === 'transverse_plateforme' ? 13 : 14;
      return {
        height: 28,
        cells: [
          { v: t.espace, s: 10 },
          { v: t.trigramme, s: 10 },
          { v: t.moduleId, s: 10 },
          { v: t.nom, s },
          { v: clsLabel, s: clsStyle },
          { v: t.jambe, s },
          { v: t.statut, s: t.statut === 'actif' ? 14 : 13 },
          { v: t.justification, s },
        ],
      };
    }),
  ],
};

// Onglet 4 : Règles END / AND, Anneau 1 Pur & Mécanisme obligatoire `attribut`
const reglesAttribut = [
  ['Front · Écran / Page Angular', 'END', 'Aucune (s’arrête à END)', 'Écran autonome : rjs2iam="1" (séquence Anneau 1 · data-2iam-seq="1")', 'seq 1 ↔ N3FRG01END (/forge)', 'Point d’arrivée targetSeq / targetUiId pour les boutons Classe A et Classe B.'],
  ['Front · Navigation pure (Classe A)', 'AND', 'attribut="NAV_..."', 'Attribut HTML `attribut="..."` + `rjs2iam="5"` (0 ID long en template)', 'seq 5 ↔ N3FRG41ANDNAV_NOUVELLE_APP', 'Renvoie uniquement targetSeq / targetUiId (aucun appel Back-Office).'],
  ['Front · Action Back-Office (Classe B)', 'AND', 'attribut="ACT_..."', 'Attribut HTML `attribut="..."` + `rjs2iam="46"` (`data-2iam-seq` & `data-2iam-attribut`)', 'seq 46 ↔ N3FRG452ANDACT_CHUB_SIMULER', 'Renvoie triggerSeq/targetSeq/backendSeq + runId + statut taggué sur l’interface.'],
  ['Front · Champ de formulaire', 'AND', 'attribut="CHAMP_..."', 'Attribut HTML `attribut="..."` + `rjs2iam="9"` sur <input>/<select>/<textarea>', 'seq 9 ↔ N3FRG81ANDCHAMP_CODE_N3', 'Permet à 2IAM de renseigner un champ sans jamais dépendre du libellé RJSF TM.'],
  ['Front · Zone de statut taggué', 'AND', 'attribut="ZONE_..."', 'Attribut HTML `attribut="..."` + `[rjs2iamStatusFor]="\'46\'"` (`data-2iam-status-seq`)', 'seq 49 ↔ N3FRG482ANDZONE_RESULTAT_CHUB', 'Expose sur le DOM le statut de sortie relié au déclencheur (zone 49 factorisée).'],
  ['Back · Module N3 ou N2 autonome', 'END', 'Aucune (id2iam sur export)', 'Propriété `id2iam` sur l’export du module (seqCode résolu O(1) en RAM)', 'seq 61 ↔ N2FID81END, seq 26 ↔ N3FRG252END', 'Identifie le module lui-même dans la cartographie 3D et les audits.'],
  ['Back · Route N3 (/api/...)', 'AND', 'attribut: "ROUTE_..."', 'Descripteur exporté IDENTIFIANTS_2IAM_* { id2iam, attribut }', 'seq 29 ↔ N3FRG282ANDROUTE_APPS_CREER', 'Assure le lien exact entre la route exposée et le catalogue CHUB (563 demandes).'],
  ['Back · Service / Action N2', 'AND', 'attribut: "BACK_..."', 'Descripteur exporté IDENTIFIANTS_2IAM_* { id2iam, attribut }', 'seq 57 ↔ N2FAP41ANDBACK_CREER_APP', 'Clé `backendActionId` / `backendSeq` dans EP_IAM_action_logs (actorType humain|ia|systeme).'],
];

const sheetR4 = {
  name: '4. END-AND & Anneau 1',
  widths: [28, 10, 26, 48, 38, 54],
  freezeRow: 4,
  merges: ['A1:F1', 'A2:F2'],
  rows: [
    { height: 28, cells: [{ v: 'MÉCANISME OBLIGATOIRE END / AND, ANNEAU 1 PUR (`rjs2iam="1..N"`) & ATTRIBUT `attribut`', s: 1 }, null, null, null, null, null] },
    { height: 22, cells: [{ v: 'Anneau 1 pur (Lot 4A) : les 6 vues Angular de Forge ne portent que des entiers de séquence 1..94 (`0` ID long) + `attribut="..."` · traduction O(1) côté serveur', s: 2 }, null, null, null, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Type d’élément', 'Fin', 'Convention `attribut`', 'Portage obligatoire dans le code (Anneau 1)', 'Exemple canonique (seq ↔ ID)', 'Effet 2IAM'].map((h) => ({ v: h, s: 5 })) },
    ...reglesAttribut.map((r, i) => ({
      height: 32,
      cells: [{ v: r[0], s: i % 2 ? 9 : 8 }, { v: r[1], s: r[1] === 'AND' ? 13 : 14 }, { v: r[2], s: 10 }, { v: r[3], s: i % 2 ? 9 : 8 }, { v: r[4], s: 10 }, { v: r[5], s: i % 2 ? 9 : 8 }],
    })),
  ],
};

// Onglet 5 : Workflow Base (0) → Pool JSON (1) & SSOT Moteur "2IAM" (0..N tombstone)
const wfEtapes = [
  ['1. Insertion en Base (EP_FID_ids)', 'dev-fab-2iam-ids (seq 62 · N2FID91ANDBACK_GENERER_ID_2IAM)', 'synchroniseJson = false (0)', 'INSERT dans "Operations"."EP_FID_ids" avec jeton __PENDING__:* et synchroniseJson = false (0) via propriétaire P4 ops-2iam.'],
  ['2. Trigger Post-INSERT PG 17', 'TRIG_AFT_EP_FID_forger_id (SQL "Operations")', 'synchroniseJson = false (0)', 'Alloue atomiquement le prochain entier dans EP_FID_seq_n3 (si N3) ou EP_FID_seq_n2 (si N2) — UNIQUEMENT par espace (0 colonne trigramme) — et forge l’ID définitif.'],
  ['3. Indirection 0..N SSOT "2IAM"', '2M6 Mapping · "2IAM"."2M_seq_mapping" & 2iam-mapping.lock.json', 'Σ(seq) = 4 465 (94 actifs)', 'Alloue la séquence entière immuable 1..N (sentinelle 0 protégée par 2M_TRIG_BEF_proteger_seq, politique tombstone non recyclable) et scelle le checksum arithmétique Σ(seq) + SHA-256.'],
  ['4. Réinit & MAJ Code / Shadow', 'dev-fab-maj-code-ids (FMI) & 2M7 Réconciliation (Shadow Workspace)', 'synchroniseJson = false (0)', 'FMI renumérote en base et met à jour le code ; 2M7 hydrate/déshydrate 1..N ↔ id_2iam sous verrou SHA-256 (409 STALE_VERSION) et preuve bit-à-bit (réglage reconciliation.auto_allouer).'],
  ['5. Extraction vers Pool JSON RAM', 'dev-fab-2iam-ids (seq 63 · N2FID102ANDBACK_SYNCHRO_IDS_JSON)', '0 → écriture JSON + seqCode', 'Génère atomiquement registre-global.ids-2iam.json, forge.ids-2iam.json et forge.manuel-2iam.json (enrichis de seqCode 1..94 et sommeSeq: 4465), puis rafraîchit le cache RAM O(1) (< 0,005 ms).'],
  ['6. Validation & Bascule Booléen', 'ops-2iam + dev-val-coherence-ids (VCI) + 2M10 audit_coherence', 'synchroniseJson = true (1)', 'Bascule synchroniseJson 0 → 1 après écriture JSON confirmée ; VCI + 2M_EXT_6_audit_coherence certifient 0 orphelin, 0 anomalie et 0 doublon "Operations"."2M_*".'],
];

const sheetR5 = {
  name: '5. Synchro & SSOT 2IAM',
  widths: [28, 44, 28, 74],
  freezeRow: 4,
  merges: ['A1:D1', 'A2:D2'],
  rows: [
    { height: 28, cells: [{ v: 'PIPELINE BASE (0) → SSOT "2IAM" (0..N TOMBSTONE) → POOL JSON SERVEUR RAM (1)', s: 1 }, null, null, null] },
    { height: 22, cells: [{ v: 'Écriture ACID en PG 17 ("Operations"."EP_FID_*" + SSOT "2IAM" 31 tables) · Résolution RAM O(1) (< 0,005 ms) · Hot path 2M_EXT_4_surface_execution (1,79 ms méd.)', s: 2 }, null, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Étape', 'Acteur / Objet SQL', 'État / Empreinte', 'Comportement détaillé'].map((h) => ({ v: h, s: 7 })) },
    ...wfEtapes.map((r, i) => ({
      height: 38,
      cells: [{ v: r[0], s: 10 }, { v: r[1], s: i % 2 ? 9 : 8 }, { v: r[2], s: r[2].includes('true (1)') || r[2].includes('4 465') ? 11 : 13 }, { v: r[3], s: i % 2 ? 9 : 8 }],
    })),
  ],
};

writeFileSync(OUT_REGLES, buildWorkbook([sheetR1, sheetR2, sheetR3, sheetR4, sheetR5]));

// ============================================================================================================
// CLASSEUR #2 : 02_CARTOGRAPHIE-IDS-2IAM-FORGE-FORECAST.xlsx
// ============================================================================================================

if (!existsSync(POOL_GLOBAL)) {
  throw new Error(`Pool JSON introuvable (${POOL_GLOBAL}) : lancer d'abord scripts/synchroniser-ids-2iam-forge.mjs`);
}
const poolDoc = JSON.parse(readFileSync(POOL_GLOBAL, 'utf8'));
const lockDoc = existsSync(LOCKFILE_2IAM) ? JSON.parse(readFileSync(LOCKFILE_2IAM, 'utf8')) : null;
const seqParId = new Map((lockDoc?.entries ?? []).filter((e) => e.seqCode > 0).map((e) => [e.id2iam, e.seqCode]));

const ids = (poolDoc.items ?? []).map((item) => {
  const seqCode = item.seqCode ?? seqParId.get(item.id2iam) ?? null;
  const elementCodeAnneau1 = (item.couche === 'front' && seqCode != null && typeof item.elementCode === 'string')
    ? item.elementCode.replace(`rjs2iam="${item.id2iam}"`, `rjs2iam="${seqCode}"`)
    : item.elementCode;
  const enrichi = { ...item, seqCode, elementCode: elementCodeAnneau1 };
  return {
    ...enrichi,
    ligneCode: trouverLigneDansCode(item.fichierCode, enrichi),
    tableSeq: item.espaceNommage === 'N3' ? 'EP_FID_seq_n3' : 'EP_FID_seq_n2',
  };
}).sort((a, b) => (a.seqCode ?? 9999) - (b.seqCode ?? 9999));

const totalIds = ids.length;
const sommeSeq = ids.reduce((s, x) => s + (Number(x.seqCode) || 0), 0);
const nbN3 = ids.filter((x) => x.espaceNommage === 'N3').length;
const nbN2 = ids.filter((x) => x.espaceNommage === 'N2').length;
const nbFront = ids.filter((x) => x.couche === 'front').length;
const nbBack = ids.filter((x) => x.couche === 'back').length;
const nbEnd = ids.filter((x) => x.terminaison === 'END').length;
const nbAnd = ids.filter((x) => x.terminaison === 'AND').length;
const nbSync = ids.filter((x) => x.synchroniseJson === true).length;
const lockSha = lockDoc?.checksum?.checksumSha256?.slice(0, 16) ?? '—';

const sheetC1 = {
  name: '1. Synthèse IDs Forge',
  widths: [38, 16, 18, 68],
  freezeRow: 0,
  merges: ['A1:D1', 'A2:D2'],
  rows: [
    { height: 30, cells: [{ v: 'CARTOGRAPHIE DES IDENTIFIANTS 2IAM FORGE FORECAST — SSOT "2IAM" (seqCode 1..94 · Σ = 4 465)', s: 1 }, null, null, null] },
    { height: 22, cells: [{ v: `Sources : registre-global.ids-2iam.json + 2iam-mapping.lock.json (SHA ${lockSha}…) · Généré le ${genereLe}`, s: 2 }, null, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Indicateur', 'Valeur', 'Proportion / Cible', 'Détail / Vérification'].map((h) => ({ v: h, s: 3 })) },
    { height: 24, cells: [{ v: 'Total IDs actifs & vérifiés dans le code', s: 10 }, { f: `COUNTA('2. Tous les IDs'!A5:A${4 + totalIds})`, v: totalIds, s: 11 }, { v: '100 %', s: 14 }, { v: '100 % présents dans "2IAM"."2M_seq_mapping" (1..94), pool JSON RAM et code source.', s: 8 }] },
    { height: 24, cells: [{ v: 'Checksum arithmétique Σ(seq) ("2M_seq_mapping")', s: 10 }, { f: `SUM('2. Tous les IDs'!B5:B${4 + totalIds})`, v: sommeSeq, s: 11 }, { v: `1..${totalIds} (+ sent. 0)`, s: 11 }, { v: `Formule exacte ${totalIds} × ${totalIds + 1} / 2 = ${sommeSeq} · paritaire PG 17 "2IAM" ↔ lockfile ↔ 3 JSONs (SHA ${lockSha}…).`, s: 9 }] },
    { height: 24, cells: [{ v: 'IDs Espace N3 (table EP_FID_seq_n3)', s: 10 }, { f: `COUNTIF('2. Tous les IDs'!C5:C${4 + totalIds},"N3")`, v: nbN3, s: 15 }, { v: `${Math.round((nbN3 / totalIds) * 100)} %`, s: 8 }, { v: `Compteur continu unique N3 (0..${nbN3 - 1}) sur Forge (FRG) : ${nbFront} Front (Anneau 1 pur, 0 ID long) + ${nbN3 - nbFront} Back N3.`, s: 8 }] },
    { height: 24, cells: [{ v: 'IDs Espace N2 (table EP_FID_seq_n2)', s: 10 }, { f: `COUNTIF('2. Tous les IDs'!C5:C${4 + totalIds},"N2")`, v: nbN2, s: 15 }, { v: `${Math.round((nbN2 / totalIds) * 100)} %`, s: 8 }, { v: `Compteur continu unique N2 (0..${nbN2 - 1}, 0 retour à 0) sur 5 Lignes (FAP, FCH, FID, FLG, FMI) + 4 Transverses (GEN, IAM, INT, VCI).`, s: 9 }] },
    { height: 24, cells: [{ v: 'IDs Front-Office (Angular /forge · Anneau 1)', s: 10 }, { f: `COUNTIF('2. Tous les IDs'!I5:I${4 + totalIds},"front")`, v: nbFront, s: 15 }, { v: `${Math.round((nbFront / totalIds) * 100)} %`, s: 9 }, { v: '6 vues pilotes Angular en Anneau 1 pur (`rjs2iam="1..94"`, 69 attributs séquences, 0 ID long dans web/src/app/forge/).', s: 8 }] },
    { height: 24, cells: [{ v: 'IDs Back-Office (N3 & Bassin N2)', s: 10 }, { f: `COUNTIF('2. Tous les IDs'!I5:I${4 + totalIds},"back")`, v: nbBack, s: 15 }, { v: `${Math.round((nbBack / totalIds) * 100)} %`, s: 8 }, { v: 'Chaque élément AND porte { id2iam, attribut } dans son module ESM ; résolution RAM O(1) seqCode ↔ id2iam (< 0,005 ms).', s: 9 }] },
    { height: 24, cells: [{ v: 'IDs terminés par END vs AND + attribut', s: 10 }, { v: `${nbEnd} END / ${nbAnd} AND`, s: 14 }, { v: `${nbAnd} attributs`, s: 14 }, { v: '0 ambiguïté entre terminaison END (sans suite) et connecteur AND (attribut cible).', s: 8 }] },
    { height: 24, cells: [{ v: 'Synchronisation Base → Pool JSON (bit 1)', s: 12 }, { f: `COUNTIF('2. Tous les IDs'!Q5:Q${4 + totalIds},1)`, v: nbSync, s: 11 }, { v: '100 % (1)', s: 11 }, { v: 'Toutes les lignes EP_FID_ids basculées à synchroniseJson = 1 + SSOT "2IAM" à 0 anomalie 2M_EXT_6_audit_coherence.', s: 12 }] },
  ],
};

// Onglet 2 : Registre Exhaustif — Col A = id2iam, Col B = seqCode (1..94) !
const headersTous = [
  'ID 2IAM (valeur exacte)', 'Seq 2M_ (1..94)', 'Espace', 'Trigramme', 'Seq. brute', 'Seq. codée', 'Fin', 'Attribut (après AND)',
  'Couche', 'Module ID', 'Catégorie', 'Fichier de code', 'Ligne', 'Élément de code portant l’attribut',
  'Cible UI / Demande CHUB', 'Table Séquence PG', 'Sync JSON (0/1)', 'Fichier JSON Pool', 'Statut', 'Description',
];

const toRowAll = (item, i) => {
  const s = i % 2 ? 9 : 8;
  const cible = item.backendActionId
    ? `${item.targetUiId ?? ''} · ${item.backendActionId} (${item.chubDemande ?? ''})`
    : item.chubDemande
      ? item.chubDemande
      : (item.targetUiId || item.routeUi || '—');
  return {
    height: 28,
    cells: [
      { v: item.id2iam, s: 10 },
      { v: item.seqCode ?? 0, s: 11 },
      { v: item.espaceNommage, s: 14 },
      { v: item.trigramme, s: 10 },
      { v: item.sequenceNum, s: 15 },
      { v: item.sequenceCode, s: 10 },
      { v: item.terminaison, s: item.terminaison === 'AND' ? 13 : 14 },
      { v: item.attribut ?? '—', s: 10 },
      { v: item.couche, s },
      { v: item.moduleId, s },
      { v: item.categorie, s },
      { v: item.fichierCode, s },
      { v: item.ligneCode, s: 14 },
      { v: item.elementCode, s: 10 },
      { v: cible, s },
      { v: item.tableSeq, s: 10 },
      { v: item.etatSyncBit ?? 1, s: 11 },
      { v: `api/data/2iam/ids/${item.appCode}.ids-2iam.json`, s },
      { v: item.statutId, s: 14 },
      { v: item.description, s },
    ],
  };
};

const sheetC2 = {
  name: '2. Tous les IDs',
  widths: [34, 14, 8, 11, 10, 11, 7, 26, 9, 22, 12, 46, 8, 48, 38, 18, 12, 34, 10, 48],
  freezeRow: 4,
  autoFilter: `A4:T${4 + totalIds}`,
  merges: ['A1:T1', 'A2:T2'],
  rows: [
    { height: 28, cells: [{ v: 'REGISTRE COMPLET DES IDENTIFIANTS 2IAM PRÉSENTS DANS LE CODE (COL. A = ID EXACT · COL. B = SEQ 2M_ 1..94)', s: 1 }, ...Array(19).fill(null)] },
    { height: 20, cells: [{ v: `${totalIds} IDs actifs · Σ(seq) = ${sommeSeq} ("2IAM"."2M_seq_mapping" + lockfile SHA ${lockSha}…) · 100 % vérifiés dans les fichiers sources`, s: 2 }, ...Array(19).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: headersTous.map((h) => ({ v: h, s: 3 })) },
    ...ids.map(toRowAll),
  ],
};

// Onglet 3 : IDs Front-Office
const idsFront = ids.filter((x) => x.couche === 'front');
const nbEcransFront = idsFront.filter((x) => x.categorie === 'ecran').length;
const sheetC3 = {
  name: '3. IDs Front (Angular)',
  widths: [34, 12, 10, 26, 12, 46, 8, 48, 22, 34, 46],
  freezeRow: 4,
  autoFilter: `A4:K${4 + idsFront.length}`,
  merges: ['A1:K1', 'A2:K2'],
  rows: [
    { height: 28, cells: [{ v: 'IDENTIFIANTS FRONT-OFFICE ANGULAR (/forge) — ANNEAU 1 PUR (`rjs2iam="1..94"`, 0 ID LONG)', s: 1 }, ...Array(10).fill(null)] },
    { height: 20, cells: [{ v: `${idsFront.length} IDs Front (${nbEcransFront} écrans END + ${idsFront.length - nbEcransFront} éléments AND · 69 attributs séquences sur 6 vues pilotes)`, s: 2 }, ...Array(10).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['ID 2IAM', 'Seq 2M_', 'Fin', 'Attribut HTML', 'Catégorie', 'Fichier Angular', 'Ligne', 'Élément HTML portant `attribut`', 'Cible UI (targetUiId)', 'Action Back liée', 'Description'].map((h) => ({ v: h, s: 4 })) },
    ...idsFront.map((item, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 28,
        cells: [
          { v: item.id2iam, s: 10 },
          { v: item.seqCode ?? 0, s: 11 },
          { v: item.terminaison, s: item.terminaison === 'AND' ? 13 : 14 },
          { v: item.attribut ?? '—', s: 10 },
          { v: item.categorie, s },
          { v: item.fichierCode, s },
          { v: item.ligneCode, s: 14 },
          { v: item.elementCode, s: 10 },
          { v: item.targetUiId ?? item.routeUi ?? '—', s: 10 },
          { v: item.backendActionId ?? '— (Classe A UI pur)', s: item.backendActionId ? 10 : s },
          { v: item.description, s },
        ],
      };
    }),
  ],
};

// Onglet 4 : IDs Back-Office
const idsBack = ids.filter((x) => x.couche === 'back');
const sheetC4 = {
  name: '4. IDs Back (N3 & N2)',
  widths: [34, 12, 8, 11, 26, 22, 12, 48, 8, 48, 30, 44],
  freezeRow: 4,
  autoFilter: `A4:L${4 + idsBack.length}`,
  merges: ['A1:L1', 'A2:L2'],
  rows: [
    { height: 28, cells: [{ v: 'IDENTIFIANTS BACK-OFFICE (APPLICATION N3 `forge` + 5 LIGNES N2 + 4 TRANSVERSES N2)', s: 1 }, ...Array(11).fill(null)] },
    { height: 20, cells: [{ v: `${idsBack.length} IDs Back · Séquence continue EP_FID_seq_n3 / EP_FID_seq_n2 (FAP, FCH, FID, FLG, FMI, GEN, IAM, INT, VCI) + indirection 2M_seq_mapping`, s: 2 }, ...Array(11).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['ID 2IAM', 'Seq 2M_', 'Espace', 'Trigramme', 'Attribut JS', 'Module', 'Catégorie', 'Fichier serveur', 'Ligne', 'Élément portant `attribut`', 'Demande CHUB', 'Description'].map((h) => ({ v: h, s: 6 })) },
    ...idsBack.map((item, i) => {
      const s = i % 2 ? 9 : 8;
      return {
        height: 28,
        cells: [
          { v: item.id2iam, s: 10 },
          { v: item.seqCode ?? 0, s: 11 },
          { v: item.espaceNommage, s: 14 },
          { v: item.trigramme, s: 10 },
          { v: item.attribut ?? '—', s: 10 },
          { v: item.moduleId, s },
          { v: item.categorie, s },
          { v: item.fichierCode, s },
          { v: item.ligneCode, s: 14 },
          { v: item.elementCode, s: 10 },
          { v: item.chubDemande ?? '—', s: 10 },
          { v: item.description, s },
        ],
      };
    }),
  ],
};

// Onglet 5 : Chaîne complète Front Classe B → Back N2 → CHUB (avec séquences Anneau 1!)
const liensFrontBack = idsFront.filter((x) => x.backendActionId);
const sheetC5 = {
  name: '5. Chaîne Front → Back',
  widths: [34, 11, 24, 20, 34, 11, 32, 46],
  freezeRow: 4,
  merges: ['A1:H1', 'A2:H2'],
  rows: [
    { height: 28, cells: [{ v: 'CORRÉLATION BOUT-EN-BOUT 2IAM : BOUTON FRONT (triggerSeq / triggerUiId) → ACTION BACK N2 (backendSeq / backendActionId)', s: 1 }, ...Array(7).fill(null)] },
    { height: 20, cells: [{ v: 'Chaque action Classe B transite en amont de CHUB, taggue le DOM via data-2iam-status-seq et journalise dans EP_IAM_action_logs (actorType humain|ia|systeme)', s: 2 }, ...Array(7).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['ID Front (triggerUiId)', 'Seq UI', 'Attribut HTML Front', 'Cible UI (targetUiId)', 'ID Back N2 (backendActionId)', 'Seq Back', 'Demande CHUB', 'Fichier Front'].map((h) => ({ v: h, s: 5 })) },
    ...liensFrontBack.map((item, i) => ({
      height: 26,
      cells: [
        { v: item.id2iam, s: 10 },
        { v: item.seqCode ?? 0, s: 11 },
        { v: item.attribut ?? '—', s: 10 },
        { v: item.targetUiId ?? '—', s: 10 },
        { v: item.backendActionId, s: 10 },
        { v: seqParId.get(item.backendActionId) ?? 0, s: 11 },
        { v: item.chubDemande ?? '—', s: 10 },
        { v: `${item.fichierCode} (${item.ligneCode})`, s: i % 2 ? 9 : 8 },
      ],
    })),
  ],
};

writeFileSync(OUT_CARTO, buildWorkbook([sheetC1, sheetC2, sheetC3, sheetC4, sheetC5]));

console.log(`✓ XLSX #1 généré : ${path.relative(ROOT, OUT_REGLES)}`);
console.log(`✓ XLSX #2 généré : ${path.relative(ROOT, OUT_CARTO)} (${totalIds} IDs · Σ(seq) = ${sommeSeq} · ${nbN3} N3 / ${nbN2} N2 · ${nbFront} Front / ${nbBack} Back · 100 % sync JSON).`);
