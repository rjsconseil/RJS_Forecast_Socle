#!/usr/bin/env node
// Générateur zéro-dépendance du classeur Excel officiel de cartographie de la Documentation Officielle :
//   docs/Documentation_Officielle/00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx
//
// Scanne en direct tout `docs/Documentation_Officielle/` (hors `sources/`), lit les dates réelles de dernière
// modification, tailles, nombres de pages PDF, empreintes SHA-256 et métadonnées de version, et produit un
// classeur OpenXML (.xlsx) stylé à 5 onglets aligné sur la livraison RJS Forecast V2.0 (Bi-Jambe & Bi-CHUB).
//
// Usage :
//   node scripts/generer-cartographie-docs-officielles-xlsx.mjs
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOC_OFF_ROOT = path.join(ROOT, 'docs/Documentation_Officielle');
const OUT_XLSX = path.join(DOC_OFF_ROOT, '00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx');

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

// ────────────────────────── Scan live des documents officiels ──────────────────────────

function formatDateFr(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function compterPagesPdf(chemin) {
  const buf = readFileSync(chemin);
  const str = buf.toString('latin1');
  const m = str.match(/\/Type\s*\/Page\b(?!s)/g);
  return m ? m.length : 0;
}

function sha12(chemin) {
  return createHash('sha256').update(readFileSync(chemin)).digest('hex').slice(0, 12);
}

/** Catalogue de métadonnées normatives enrichissant le scan live du disque. */
const METADONNEES = {
  // Pilier 01 / 98_Travail — Méthodes & Technologies
  'RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf': {
    ref: 'RJSF-BPM-01',
    titre: 'Mon projet de vie (BPM · Jambe 1) — Manuel Complet Utilisateur, Guide IA-First 3D & Protocole 2IAM',
    versionDoc: '1.0',
    jambe: 'Jambe 1 · Application N3 BPM',
    niveau: 'Niveau 3 · Manuel App N3 & 2IAM',
    statut: 'Travail v1.0 (98_Travail · BPM)',
    trajectoire: 'Manuel de référence Utilisateur & IA-First 3D (greffe Anneau 1 pur complète)',
    description: 'Guide complet des 6 étapes et 18 écrans de BPM, 7 invariants comptables Cycle/Patrimoine, 8 parcours Humain ↔ IA, 115 séquences 2IAM (Σ=6 670), 43 contrats CHUB exacts et réconciliation 3D PF-J1A-* ↔ id2IAM / numSeq.',
  },
  'GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf': {
    ref: 'GIAM-FC-01',
    titre: 'GIAM Forecast — Méthode d’Architecture SI pour DSI (Incarnation GIAM V6)',
    versionDoc: '0.1',
    jambe: 'Transverse (Méthode)',
    niveau: 'Niveau 0 · Méthode GIAM',
    statut: 'Travail v0.1 (98_Travail)',
    trajectoire: 'Promotion → 01_Methodes_et_Technologies/1_GIAM_Forecast/',
    description: 'Première incarnation concrète de GIAM V6 (23 déc. 2026) pour SI de DSI : 12 lois, lexique canonique, miroir vivant D.5, double évaluation (CI vs Réalité).',
  },
  '2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf': {
    ref: '2IAM-01',
    titre: '2IAM — Interface IA Machine · Spécification Générale Indépendante (Protocole Pur v2.0)',
    versionDoc: '0.2',
    jambe: 'Technologie autonome',
    niveau: 'Niveau 0 · Technologie',
    statut: 'Travail v0.2 (98_Travail)',
    trajectoire: 'Promotion → 01_Methodes_et_Technologies/2_2IAM/',
    description: 'Spécification agnostique v0.2 (Protocole Pur) : 4 Anneaux étanches, Deux Versants (Cartographie 3D & Protocole Amont O(1)), parcours guidés à la volée, preuve 100 % ISO, 3 crans et retrait définitif Bassine/Modes.',
  },
  '2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf': {
    ref: '2IAM-FC-01',
    titre: '2IAM Forecast — Spécialisation Plateforme (SSOT "2IAM") & Pilotes Forge & BPM',
    versionDoc: '0.2',
    jambe: 'Plateforme Globale (Hors-Jambe :3430 · Pilotes Forge & BPM)',
    niveau: 'Niveau 1 · Spécif. 2IAM',
    statut: 'Travail v0.2 (98_Travail)',
    trajectoire: 'Promotion → 01_Methodes_et_Technologies/2_2IAM/',
    description: 'Implémentation Forecast v0.2 alignée Lots 1–4 : Anneau 1 pur (209 séquences : 115 BPM + 94 Forge), EN AMONT de CHUB, Pivot Autonome :3430 (SSOT "2IAM" 31 tables), 13 CHUB.2IAM.* (8 vers :3430), 2 relais 2m_shell, 3 crans, anti-boucle 422 et Bi-CHUB live 4/4.',
  },
  '2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf': {
    ref: '2IAM-FC-02',
    titre: 'Registre & Documentation des 94 IDs 2IAM du Code (Forge V1 · seqCode 1..94)',
    versionDoc: '0.2',
    jambe: 'Plateforme Globale (Hors-Jambe :3430 · Pilote Forge)',
    niveau: 'Niveau 2 · Registre IDs',
    statut: 'Travail v0.2 (98_Travail)',
    trajectoire: 'Promotion → 01_Methodes_et_Technologies/2_2IAM/',
    description: 'Grammaire N3/N2, tables EP_FID_seq_n3/n2 + SSOT "2IAM"."2M_seq_mapping" (seqCode 1..94, Σ(seq) = 4 465), 5 Lignes (FAP, FCH, FID, FLG, FMI) + 4 Transverses, Anneau 1 pur et inventaire certifié des 94 IDs.',
  },
  'RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf': {
    ref: 'RJSF-DEV-01',
    titre: 'Forge Forecast (N3) — Bassin N2 (V1 4+5 → Cible 6+12), Pivot 2IAM (:3430) & Console CHUB',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Forge',
    niveau: 'Niveau 3 · Spécif. Forge N3',
    statut: 'Travail v0.1 (98_Travail)',
    trajectoire: 'Promotion → 03_Operationnel/2_Outils_Exploitation/4_Forge_Forecast/',
    description: 'Unique N3 Forge Forecast (V1 livrée : 4 transverses + 5 lignes N2 + Console /forge/chub ; cible V2/V3 : 6 transverses + 12 Fabriques), protocole Dry-Run→Atomique→Vérifié et intégration Pivot Autonome 2IAM :3430.',
  },
  'RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf': {
    ref: 'RJSF-DEV-02',
    titre: 'Forge Forecast — Spécification & Cartographie de l’Interface V1 et Parcours 2IAM',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Forge UI',
    niveau: 'Niveau 3 · Spécif. UI V1',
    statut: 'Travail v0.1 (98_Travail)',
    trajectoire: 'Promotion → 03_Operationnel/2_Outils_Exploitation/4_Forge_Forecast/',
    description: 'Formalisation complète de l’interface V1 de /forge sur Cadre 1 style MPV : 6 écrans, boîte à outils 5 modules, Visualiseur d’IDs découpé, Console Paramètres CHUB Amont/Aval, 56 éléments UI↔2IAM et 8 parcours.',
  },
  // Racine — Stratégie V2 → V3 (documents de travail quotidiens V2)
  'RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf': {
    ref: 'RJSF-ST-00',
    titre: 'Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau Quotidien)',
    versionDoc: '2.0',
    jambe: 'Globale (V2 → V3)',
    niveau: 'Niveau 0 · Stratégie Chapeau',
    statut: 'Travail Quotidien V2 (Racine)',
    trajectoire: 'Pilotage quotidien V2.1 → V2.7 jusqu’au passage V3',
    description: 'Synthèse complète de la stratégie V2 → V3 : Forge Forecast validée par bootstrap 100 % structure outils en V1 basique, maturité V3 + moteur 2IAM, et articulation ST-01/02/03.',
  },
  'RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf': {
    ref: 'RJSF-ST-01',
    titre: 'Standardisation du Nommage — Forecast, Objets, Contexte 1–2 lettres & Variables',
    versionDoc: '2.0',
    jambe: 'Globale (Norme V3)',
    niveau: 'Niveau 1 · Norme Nommage',
    statut: 'Travail Quotidien V2 (Racine)',
    trajectoire: 'Ratification au palier 2.1 → Générateur Forge (2.2)',
    description: 'Espace Forecast → standardisation des Objets (.md) → préfixe contexte 1–2 lettres pour les Variables structurantes, constantes à marqueur de hauteur, locales (i) et génération par mots-clés.',
  },
  'RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf': {
    ref: 'RJSF-ST-02',
    titre: 'Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3',
    versionDoc: '2.1',
    jambe: 'Globale (V2.1 → V3)',
    niveau: 'Niveau 1 · Plan de Bascule',
    statut: 'Travail Quotidien V2 (Racine)',
    trajectoire: 'Exécution séquentielle 2.1.1 → 2.7.3 (réserve 2.8–2.9)',
    description: 'Plan incrémental en 7 paliers × 3 sous-étapes (.1/.2/.3) : normes & registre PF-*, SSOT "2IAM" (31 tables, 2m_moteur/ v2.0.0), Forge V1, bootstrap outils et porte d’ouverture V3.',
  },
  'RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf': {
    ref: 'RJSF-ST-03',
    titre: 'GIAM dans le Code, Pré-structuration 2IAM (V2→V3), SSOT "2IAM" (31 tables) & Codage par Exception',
    versionDoc: '2.3',
    jambe: 'Globale (GIAM · 2IAM · Forge)',
    niveau: 'Niveau 1 · Boucle 360° IA',
    statut: 'Travail Quotidien V2 (Racine)',
    trajectoire: 'SSOT PG 17 "2IAM" live (2m_moteur/ v2.0.0) → Greffe BPM Lot 7B / V3',
    description: 'Concepts GIAM dans le code, Anneau 1 pur 2IAM (1..94, Σ=4 465), Forge point de contrôle ultime, SSOT PG 17 "2IAM" (31 tables, 19 types, 28 contrats, 10 pistons SQL, projection O(1)) et codage par exception.',
  },
  // Pilier 02 — Architecture : Chapeau (Niveau 0)
  'RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf': {
    ref: 'RJSF-DA-00',
    titre: 'Plateforme Forecast Globale — Vision & Architecture d’Ensemble (Document Chapeau)',
    versionDoc: '1.1',
    jambe: 'Globale (J1 + J2 + Pivots :3430 & :3440)',
    niveau: 'Niveau 0 · Chapeau',
    statut: 'Officiel V2.0',
    trajectoire: 'Stable V2.0 (évolution rare)',
    description: 'Atlas visuel (11 planches + 3D) mis à jour V2.0 : Bi-CHUB 4/4 (:3410/:3420/:3430/:3440), 5 schémas PG 17, Financement Option 3A détaché de J2, Pivot 2IAM :3430, architecture cellulaire 1k/10k/100k, GIAM Forecast et Forge Forecast.',
  },
  // Pilier 02 — Architecture : Socle & Moteurs (Scellés)
  'RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf': {
    ref: 'RJSF-MR-01',
    titre: 'Moteur du site M_ (3.0.0) & m_shell — Manuel de référence',
    versionDoc: '1.1',
    jambe: 'Socle M_ (J1 & J2)',
    niveau: 'Niveau 2 · Manuel Moteur',
    statut: 'Officiel V2.0 (scellé)',
    trajectoire: 'Stable V2.0',
    description: 'Manuel de référence intégral du moteur du site M_ extractible en boîte noire, principes P1–P6, m_shell, transitions SQL, installation et qualification autonome.',
  },
  'RJSF-MR-02_Moteur-de-Financement_Manuel-de-reference.pdf': {
    ref: 'RJSF-MR-02',
    titre: 'Moteur de Financement (1.0.0) — Manuel de référence',
    versionDoc: '1.1',
    jambe: 'Pivot Autonome Financement (:3440 · J1)',
    niveau: 'Niveau 2 · Manuel Moteur',
    statut: 'Officiel V2.0 (scellé)',
    trajectoire: 'Stable V2.0',
    description: 'Manuel de référence complet (scellé v1.1) du Moteur de Financement (schéma "Financement", 31 tables, 10 organes, 12 pistons, 14 indicateurs) ; déployé en V2.0 comme Pivot Autonome :3440 (Option 3A, rattaché Jambe 1, détaché de Jambe 2).',
  },
  'RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf': {
    ref: 'RJSF-MD-01',
    titre: 'Développement et paramétrage — Guide pratique & Usine app:creer',
    versionDoc: '1.1',
    jambe: 'Socle Dev (J1 & J2)',
    niveau: 'Niveau 2 · Guide Pratique',
    statut: 'Officiel V2.0 (scellé)',
    trajectoire: 'Stable V2.0',
    description: 'Mode d’emploi complet pour concevoir, générer (app:creer), paramétrer et certifier une application N3 sur la plateforme Forecast.',
  },
  // Pilier 02 — Architecture : Plateforme Forecast (Jambe 1 · Scellée)
  'RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf': {
    ref: 'RJSF-DA-01',
    titre: 'Plateforme Forecast — Dossier d’architecture (Bible Jambe 1)',
    versionDoc: '1.1',
    jambe: 'Jambe 1 · Forecast',
    niveau: 'Niveau 1 · Bible J1',
    statut: 'Officiel V2.0 (scellé)',
    trajectoire: 'Stable V2.0 (bi-jambe actif · gel J1 optionnel 1 381 fich.)',
    description: 'Bible d’architecture de la Plateforme Forecast livrée nue (+ 3 applications de démonstration), 6 strates S1–S6, goulet CHUB, signatures et groupes M_app_groups.',
  },
  // Pilier 02 — Architecture : Plateforme Forecast d'Exploitation (Jambe 2)
  'RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf': {
    ref: 'RJSF-DA-02',
    titre: 'Plateforme Forecast d’Exploitation — Dossier d’architecture (Bible Jambe 2)',
    versionDoc: '1.1',
    jambe: 'Jambe 2 · Exploitation',
    niveau: 'Niveau 1 · Bible J2',
    statut: 'Officiel V2.0',
    trajectoire: 'Stable V2.0 (ajustements mineurs V2.x)',
    description: 'Bible souveraine de la Jambe 2 v1.1 : Pilotage Programme (OUT-PRG-01), 1 outil = 1 N3, Forge Forecast + Pivot 2IAM :3430, Bi-CHUB 4/4 prouvé, Financement détaché Option 3A, lois des 6 sens et porte 9 critères.',
  },
  'RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf': {
    ref: 'RJSF-DE-01',
    titre: 'Plateforme nue DSI & Genèse Jambe 2 (Dossier historique mis à jour Option 3A)',
    versionDoc: '0.7',
    jambe: 'Jambe 2 · Exploitation',
    niveau: 'Niveau 2 · Architecture Dét.',
    statut: 'Officiel V2.0',
    trajectoire: 'Référence historique V2.0 (Option 3A)',
    description: 'Dossier de genèse Jambe 2 actualisé V2.0 : positionnement Plateforme nue DSI, socle filtré 8 modules N0–N2 (sans financement/budget/patrimoine), détachement Financement Option 3A (:3440) et Pivot 2IAM :3430.',
  },
  'RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf': {
    ref: 'RJSF-DE-02',
    titre: 'Jambe 2 Autonome & Raccrochage déclaratif JSON (4 modes)',
    versionDoc: '0.1',
    jambe: 'Jambe 2 ↔ Jambe 1',
    niveau: 'Niveau 2 · Topologie JSON',
    statut: 'Officiel V2.0',
    trajectoire: 'Stable V2.0',
    description: 'Fonctionnement autonome de la Jambe 2 et pilotage déclaratif par plateforme-topologie.json (modes jambe2-seule, bascule, bi-jambe nominal, fédéré).',
  },
  'RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf': {
    ref: 'RJSF-DE-03',
    titre: 'Spécification des Échanges Pilotage Programme ↔ Familles N2 & Groupes N3',
    versionDoc: '1.1',
    jambe: 'Jambe 2 · Exploitation',
    niveau: 'Niveau 2 · Spécif. Échanges',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2',
    description: 'Contrat canonique RJSF-TOOL-EXCHANGE-1.0, table pivot EP_OUT_tool_states, 48 champs familyMetrics, 16 demandes CHUB, bascule simulé→réel et gabarit *-sync.',
  },
  // Pilier 03 — Opérationnel : Feuille de route & Manuels d'Exploitation
  '00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf': {
    ref: 'PRG-FDR-00',
    titre: 'Feuille de route du Programme Exploitation & Outillage V2.x',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Pilotage Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Programme directeur de montée en maturité du corpus opérationnel et de déploiement progressif des outils d’exploitation V2.0 → V2.x.',
  },
  'RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf': {
    ref: 'RJSF-ME-00',
    titre: 'Portail d’Exploitation RJS Forecast — Guide d’entrée opérationnel',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Manuel Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Point d’entrée quotidien des équipes d’exploitation pour naviguer entre installation, MCO, incidents, supervision et performances.',
  },
  'RJSF-ME-01_Methodes-installation-Forecast.pdf': {
    ref: 'RJSF-ME-01',
    titre: 'Méthodes d’installation de la Plateforme Forecast (M1 à M6)',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Manuel Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Procédures pas à pas d’installation locale, serveur, conteneurisée, multi-schémas PG 17 et vérifications de réception.',
  },
  'RJSF-ME-02_Manuel-exploitation-et-MCO.pdf': {
    ref: 'RJSF-ME-02',
    titre: 'Manuel d’exploitation quotidienne, MCO 3-2-1 et 12 Runbooks (I-01..I-12)',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Manuel Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Exploitation quotidienne, travaux de nuit, sauvegardes 3-2-1, restaurations PRA, rotation de secrets, 12 runbooks d’incidents et Game Day.',
  },
  'RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf': {
    ref: 'RJSF-ME-03',
    titre: 'Gestion des performances PostgreSQL 17 et dimensionnement capacitaire T1–T4',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Manuel Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Baselines de charge, diagnostic MVCC/bloat/cache hit PostgreSQL 17, corrélation traceparent et dimensionnement T1 à T4.',
  },
  'RJSF-PE-01_Installation-automatisee-et-Projets.pdf': {
    ref: 'RJSF-PE-01',
    titre: 'Méthodes d’installation automatisée (forecast-instance.yaml) & Projets associés',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Projet Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Industrialisation déclarative d’installation, diff YAML, chaîne de déploiement reproductible et projets d’outillage d’installation.',
  },
  'RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf': {
    ref: 'RJSF-PE-02',
    titre: 'Monitoring, 29 Métriques, SLO et Projets d’Observabilité (OBS-01..05)',
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3 · Projet Opé.',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.x',
    description: 'Catalogue des 29 métriques, 12 règles d’alerte, 5 sondes synthétiques, Error Budget SLO 99,9 % et pile Prometheus/Grafana/Loki.',
  },
  // Pilier 03 — Opérationnel : Catalogue & 10 Outils d'Exploitation (Familles 0 à 3)
  '00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf': {
    ref: 'OUT-CAT-00',
    titre: 'Catalogue général des outils d’exploitation RJS Forecast (Familles 0 à 3)',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Exploitation',
    niveau: 'Niveau 3 · Catalogue Outils',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Vue d’ensemble des outils d’exploitation (Pilotage Programme, Maintenance, MCO, Supervision), de leur articulation et de leur feuille de route.',
  },
  'OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf': {
    ref: 'OUT-PRG-01',
    titre: 'Outil Pilotage Programme — Gouvernance, Pool #1, Pivot 360° & Portail Outils',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Famille 0 Pilotage',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 maître OUT-PRG-01 (PRG-00) : 7 vues, Pool #1 N2, table pivot EP_OUT_tool_states, 33 demandes CHUB et portail des familles.',
  },
  'OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf': {
    ref: 'OUT-MNT-01',
    titre: 'Outil Maintenance — Installation, Parc multi-instances, YAML & Déploiement',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MNT-01 (grp_maintenance · mnt-deploiement · mnt-sync).',
  },
  'OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf': {
    ref: 'OUT-MNT-02',
    titre: 'Outil Maintenance — Catalogue & Distribution de paquets Applications N3 (.rjs-app.tgz)',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MNT-02 (grp_maintenance · mnt-distribution-n3 · anti-collisions SQL · purge 2BP01).',
  },
  'OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf': {
    ref: 'OUT-MNT-03',
    titre: 'Outil Maintenance — Administration Base PG 17, 5 Schémas, Moteurs Site, Financement & 2IAM & SBOM',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MNT-03 (grp_maintenance · mnt-admin-socle · 5 schémas PG 17, contrôle intégrité & gel Jambe 1 optionnel).',
  },
  'OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf': {
    ref: 'OUT-MCO-01',
    titre: 'Outil MCO — Travaux de nuit, Sauvegardes 3-2-1, Restaurations PRA, Rituels & Secrets',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · MCO',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MCO-01 (grp_mco · mco-sauvegardes-rituels · mco-sync · RPO/RTO).',
  },
  'OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf': {
    ref: 'OUT-MCO-02',
    titre: 'Outil MCO — Triage Incidents, 12 Runbooks I-01..I-12, Game Day & Post-Mortems',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · MCO',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MCO-02 (grp_mco · mco-incidents-runbooks · MTTA/MTTR · capitalisation KB).',
  },
  'OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf': {
    ref: 'OUT-MCO-03',
    titre: 'Outil MCO — Ordonnanceur Cron PG 17, Tickets unifiés & Base de Connaissance',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · MCO',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-MCO-03 (grp_mco · ops-mco · pg_try_advisory_lock · whitelist serveur).',
  },
  'OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf': {
    ref: 'OUT-SUP-01',
    titre: 'Outil Supervision — Temps réel, 29 Métriques, 12 Alertes SQL & Pile OBS-01..05',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Supervision',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-SUP-01 (grp_supervision · sup-metriques-prometheus · sup-sync).',
  },
  'OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf': {
    ref: 'OUT-SUP-02',
    titre: 'Outil Supervision — Disponibilité, 5 Sondes Synthétiques & Error Budget SLO',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Supervision',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-SUP-02 (grp_supervision · sup-sondes-slo · SLA/SLO 99,9 %).',
  },
  'OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf': {
    ref: 'OUT-SUP-03',
    titre: 'Outil Supervision — Performances, 5 Baselines PG 17 & Dimensionnement T1–T4',
    versionDoc: '2.0',
    jambe: 'Jambe 2 · Supervision',
    niveau: 'Niveau 3 · Fiche Outil N3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.1 / V2.2 / V2.x',
    description: 'Spécification complète de l’application N3 OUT-SUP-03 (grp_supervision · sup-perf-capacite · santé MVCC PG 17).',
  },
  // Base intermédiaire Jambe 2 — 04_Forecast_Exploitation_v0.1/ (15 PDF : 4 2IAM v0.3 + 11 Suite Exploitation v0.1)
  'RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf': {
    ref: 'RJSF-J2-2M-01',
    titre: 'Moteur 2IAM (2M_ v2.0.0) — Architecture, 10 Organes (2M1–2M10) & 18 Pistons 2M_EXT_*',
    versionDoc: '0.3',
    jambe: 'Pivot Autonome Hors-Jambe (:3430 · 2IAM)',
    niveau: 'Niveau 1 · Archi Moteur 2M_',
    statut: 'Base v0.3 (Pivot :3430 · Live)',
    trajectoire: 'Livré @2iam/moteur v2.0.0 (Pivot :3430 · SSOT "2IAM") → V3',
    description: 'Architecture livrée du 3e moteur boîte noire (v2.0.0, port :3430) : 2 couches, 2 parties étanches, 10 organes 1 pilier pur, SSOT "2IAM" (31 tables), 18 pistons SQL (8 prises 0 + 10 étages 1..6) et 8 familles JS.',
  },
  'RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf': {
    ref: 'RJSF-J2-2M-02',
    titre: '2IAM — Modèle de Données SSOT "2IAM" (31 Tables), 19 Types, 28 Contrats & Boucle 360°',
    versionDoc: '0.3',
    jambe: 'Pivot Autonome Hors-Jambe (:3430 · 2IAM)',
    niveau: 'Niveau 2 · Données 2M_',
    statut: 'Base v0.3 (Pivot :3430 · Live)',
    trajectoire: 'SSOT "2IAM" live PG 17 (0 doublon Operations) → V3',
    description: 'Schéma unique "2IAM" (19 Partie I + 12 Partie II, 0 doublon Operations, retrait Bassine/Modes), indirection 0..N tombstone (209 séq. = 115 BPM + 94 Forge), 19 types (19↔19), 28 contrats actifs, Codage par Exception et 10 pistons SQL.',
  },
  'RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf': {
    ref: 'RJSF-J2-2M-03',
    titre: '2IAM — Protocole Deux Versants, Exécution O(1), Parcours à la Volée & Preuve 100 % ISO',
    versionDoc: '0.3',
    jambe: 'Pivot Autonome Hors-Jambe (:3430 · 2IAM)',
    niveau: 'Niveau 2 · Protocole 2IAM',
    statut: 'Base v0.3 (Pivot :3430 · Live)',
    trajectoire: 'Protocole Pur v2.0.0 livré → Promotion v1.0',
    description: 'Deux Versants (2M8 Cartographie 3D & 2M9 Protocole Amont O(1) à 1,79 ms méd. / 2,93 ms P95), parcours guidés à la volée, preuve 100 % ISO + 2M_EXT_5_couverture_iso + protocole.iso_strict, retrait définitif Bassine/Modes, 3 crans et anti-boucle 422.',
  },
  'RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf': {
    ref: 'RJSF-J2-2M-04',
    titre: '2IAM Forecast — Anneau 1 Pur Angular, 13 CHUB.2IAM.*, 2 Relais 2m_shell, Bi-CHUB 4/4 & BPM',
    versionDoc: '0.3',
    jambe: 'Pivot Autonome Hors-Jambe (:3430 · 2IAM)',
    niveau: 'Niveau 2 · Intégration 2IAM',
    statut: 'Base v0.3 (Pivot :3430 · Live)',
    trajectoire: 'Pilotes Forge (94) & BPM (115) livrés (Bi-CHUB 4/4) → V3',
    description: 'Intégration Lots 1–4 : Anneau 1 pur Angular (209 séq. = 115 BPM + 94 Forge), 13 demandes CHUB.2IAM.* (sur 563, 8 vers :3430), 4 modules N2, 2 relais 2m_shell, AsyncLocalStorage + anti-boucle 422 et Bi-CHUB live 4/4.',
  },
  'RJSF-J2-EP-00_Outil-Gestion-Programme-et-Ticketing_v0.1.pdf': {
    ref: 'RJSF-J2-EP-00',
    titre: 'Outil Gestion du Programme (PRG_*) & Ticketing Unifié Jambe 2 (EP_TCK_*)',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Famille 0 PRG',
    niveau: 'Niveau 2 · Maître Programme',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Pilotage Programme & Ticketing Jambe 2 V2.x',
    description: 'Spécification de l’outil maître Programme (PRG_*, exclu de EP_) et de sa vocation Ticketing unifié Jambe 2 (EP_TCK_*, auto-ticketing RJSF-OPS-EVENT, Pool #1 & Pivot 360°).',
  },
  'RJSF-J2-EP-01_Suite-Outils-Exploitation_Architecture-Ensemble_v0.1.pdf': {
    ref: 'RJSF-J2-EP-01',
    titre: 'Suite des Outils d’Exploitation Jambe 2 — Architecture d’Ensemble (EP_<TRIG>_*)',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Suite Exploitation',
    niveau: 'Niveau 2 · Vue d’Ensemble',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Base unifiée V2.1 → Maturité V3',
    description: 'Document unique couvrant toute la suite d’exploitation Jambe 2 : Bi-CHUB 4/4, 12 trigrammes EP_<TRIG>_* / ep_<trig>_*, 37 tables Operations (+ 31 tables "2IAM" sur :3430), 4 familles + Forge + 2IAM.',
  },
  'RJSF-J2-EP-02_Outil-EP-EXP_Socle-Parc-Instances-et-Manifestes_v0.1.pdf': {
    ref: 'RJSF-J2-EP-02',
    titre: 'Fiche Outil EP_EXP — Socle d’Exploitation, Parc Multi-Instances & Manifestes',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_EXP (ep_exp_*) : inventaire du parc, manifestes YAML, suivi des instances et administration du socle PG 17.',
  },
  'RJSF-J2-EP-03_Outil-EP-INS_Installation-Deploiement-et-Reception_v0.1.pdf': {
    ref: 'RJSF-J2-EP-03',
    titre: 'Fiche Outil EP_INS — Installation, Déploiement Automatisé & Réception',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_INS (ep_ins_*) : méthodes d’installation, exécution de déploiements, diff YAML et contrôles de réception.',
  },
  'RJSF-J2-EP-04_Outil-EP-DST_Catalogue-et-Distribution-N3_v0.1.pdf': {
    ref: 'RJSF-J2-EP-04',
    titre: 'Fiche Outil EP_DST — Catalogue & Distribution de Paquets Applications N3',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Maintenance',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_DST (ep_dst_*) : registre de paquets .rjs-app.tgz, installation anti-collision SQL, rollback et purge propre.',
  },
  'RJSF-J2-EP-05_Outil-EP-MCO_Nuits-Sauvegardes-Rituels-et-Ordonnanceur_v0.1.pdf': {
    ref: 'RJSF-J2-EP-05',
    titre: 'Fiche Outil EP_MCO — Travaux de Nuit, Sauvegardes 3-2-1, Rituels & Ordonnanceur',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · MCO',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_MCO (ep_mco_*) : sauvegardes 3-2-1, restaurations PRA, rituels quotidiens, rotation de secrets et ordonnanceur PG 17.',
  },
  'RJSF-J2-EP-06_Outil-EP-INC_Incidents-12-Runbooks-et-GameDay_v0.1.pdf': {
    ref: 'RJSF-J2-EP-06',
    titre: 'Fiche Outil EP_INC — Incidents, 12 Runbooks (I-01..I-12), Game Day & Post-Mortems',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · MCO',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_INC (ep_inc_*) : triage incidents, 12 runbooks exécutables, Game Days, post-mortems et passerelle ticketing EP_TCK_*.',
  },
  'RJSF-J2-EP-07_Outil-EP-SUP_Supervision-Metriques-Alertes-Sondes-SLO_v0.1.pdf': {
    ref: 'RJSF-J2-EP-07',
    titre: 'Fiche Outil EP_SUP — Supervision, 29 Métriques, 12 Alertes, 5 Sondes & SLO',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Supervision',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_SUP (ep_sup_*) : observabilité temps réel, règles d’alerte SQL, sondes synthétiques, SLO 99,9 % et Error Budget.',
  },
  'RJSF-J2-EP-08_Outil-EP-PRF_Performances-Baselines-PG17-et-Capacite_v0.1.pdf': {
    ref: 'RJSF-J2-EP-08',
    titre: 'Fiche Outil EP_PRF — Performances, Baselines PostgreSQL 17 & Capacité T1–T4',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Supervision',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée de l’outil EP_PRF (ep_prf_*) : baselines p50/p95/p99, santé MVCC/bloat/cache hit PG 17 et dimensionnement capacitaire T1 à T4.',
  },
  'RJSF-J2-EP-09_Outil-EP-OUT-NTF_Portail-Pivot-360-et-Notifications_v0.1.pdf': {
    ref: 'RJSF-J2-EP-09',
    titre: 'Fiche Outil EP_OUT / EP_NTF — Portail Pivot 360°, Sync Familles & Notifications',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Transverse',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Évolutif V2.1..V2.x → V3',
    description: 'Explication détaillée du couple EP_OUT / EP_NTF : table pivot EP_OUT_tool_states, 4 modules *-sync, contrat RJSF-TOOL-EXCHANGE-1.0 et hub notifications.',
  },
  'RJSF-J2-EP-10_Outil-EP-FRG_Forge-Forecast-Atelier-Construction_v0.1.pdf': {
    ref: 'RJSF-J2-EP-10',
    titre: 'Fiche Outil EP_FRG (Forge Forecast) — Atelier N2/N3, Console CHUB & Fabrique 2IAM',
    versionDoc: '0.1',
    jambe: 'Jambe 2 · Forge',
    niveau: 'Niveau 3 · Fiche Outil J2',
    statut: 'Base v0.1 (Jambe 2)',
    trajectoire: 'Bootstrap 100 % structure outils V2.x → V3',
    description: 'Explication détaillée de Forge Forecast : création N3 + lignes 1:1 N2, Console Paramètres & Multi-Instances CHUB, EP_FID_* / EP_IAM_* et intégration native 2IAM.',
  },
};

function classerChemin(rel) {
  if (rel.startsWith('01_Methodes_et_Technologies/1_GIAM_Forecast/')) {
    return { categorie: 'Méthodes & Technologies', sousCategorie: 'GIAM Forecast (Officiel)', ordre: 1 };
  }
  if (rel.startsWith('01_Methodes_et_Technologies/2_2IAM/')) {
    return { categorie: 'Méthodes & Technologies', sousCategorie: '2IAM & 2IAM Forecast (Officiel)', ordre: 2 };
  }
  if (rel.startsWith('02_Architecture/1_Socle_et_Moteurs/')) {
    return { categorie: 'Architecture', sousCategorie: 'Socle & Moteurs (Scellé · M_ / Financement / Dev)', ordre: 4 };
  }
  if (rel.startsWith('02_Architecture/2_Plateforme_Forecast/')) {
    return { categorie: 'Architecture', sousCategorie: 'Plateforme Forecast (Jambe 1 · Scellée)', ordre: 5 };
  }
  if (rel.startsWith('02_Architecture/3_Plateforme_Forecast_Exploitation/')) {
    return { categorie: 'Architecture', sousCategorie: 'Plateforme Forecast d’Exploitation (Jambe 2)', ordre: 6 };
  }
  if (rel.startsWith('02_Architecture/')) {
    return { categorie: 'Architecture', sousCategorie: 'Document Chapeau (Plateforme Globale)', ordre: 3 };
  }
  if (rel.startsWith('03_Operationnel/1_Manuels_Exploitation/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Manuels d’Exploitation & Projets', ordre: 8 };
  }
  if (rel.startsWith('03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Outils · Famille 0 Pilotage Programme', ordre: 10 };
  }
  if (rel.startsWith('03_Operationnel/2_Outils_Exploitation/1_Maintenance/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Outils · Famille 1 Maintenance', ordre: 11 };
  }
  if (rel.startsWith('03_Operationnel/2_Outils_Exploitation/2_MCO/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Outils · Famille 2 MCO', ordre: 12 };
  }
  if (rel.startsWith('03_Operationnel/2_Outils_Exploitation/3_Supervision/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Outils · Famille 3 Supervision', ordre: 13 };
  }
  if (rel.startsWith('03_Operationnel/2_Outils_Exploitation/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Outils · Catalogue Général', ordre: 9 };
  }
  if (rel.startsWith('03_Operationnel/')) {
    return { categorie: 'Opérationnel', sousCategorie: 'Pilotage & Feuille de route', ordre: 7 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: '2IAM · Architecture Moteur 2M_', ordre: 13.1 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: '2IAM · Spécifications complémentaires', ordre: 13.2 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/0_Programme_et_Ticketing/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: 'Suite Outils · Programme & Ticketing', ordre: 13.3 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/1_Vue_Ensemble_Suite/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: 'Suite Outils · Vue d’Ensemble (EP_*)', ordre: 13.4 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: 'Suite Outils · Fiches Individuelles (EP-02..10)', ordre: 13.5 };
  }
  if (rel.startsWith('04_Forecast_Exploitation_v0.1/')) {
    return { categorie: 'Exploitation J2 (v0.1)', sousCategorie: 'Base intermédiaire Jambe 2', ordre: 13.6 };
  }
  if (rel.startsWith('98_Travail/GIAM_Forecast/')) {
    return { categorie: 'Travail (v0.1)', sousCategorie: 'GIAM Forecast (Candidat Pilier 01)', ordre: 14 };
  }
  if (rel.startsWith('98_Travail/2IAM/')) {
    return { categorie: 'Travail (v0.1)', sousCategorie: '2IAM & 2IAM Forecast (Candidat Pilier 01)', ordre: 15 };
  }
  if (rel.startsWith('98_Travail/Forge_Forecast/')) {
    return { categorie: 'Travail (v0.1)', sousCategorie: 'Forge Forecast & Console CHUB (Candidat Pilier 03)', ordre: 16 };
  }
  if (rel.startsWith('98_Travail/BPM_Mon_Projet_de_Vie/')) {
    return { categorie: 'Travail (v0.1)', sousCategorie: 'Mon projet de vie · BPM & Protocole 2IAM (Jambe 1)', ordre: 16.5 };
  }
  return { categorie: 'Travail (v0.1)', sousCategorie: 'Documentation active en préparation', ordre: 17 };
}

function scannerPdfs(dir, acc = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'fr'))) {
    if (ent.name === '.DS_Store' || ent.name === '99_Sources' || ent.name === 'sources') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) scannerPdfs(full, acc);
    else if (ent.name.endsWith('.pdf')) acc.push(full);
  }
  return acc;
}

const fichiersPdf = scannerPdfs(DOC_OFF_ROOT);
const docs = fichiersPdf.map((full) => {
  const rel = path.relative(DOC_OFF_ROOT, full).replaceAll('\\', '/');
  const nom = path.basename(full);
  const st = statSync(full);
  const cls = classerChemin(rel);
  const meta = METADONNEES[nom] ?? {
    ref: nom.split('_')[0],
    titre: nom.replace(/\.pdf$/i, ''),
    versionDoc: '1.0',
    jambe: 'Globale (J1 + J2)',
    niveau: 'Niveau 3',
    statut: 'Officiel V2.0',
    trajectoire: 'Évolutif V2.x',
    description: 'Document recensé dans docs/Documentation_Officielle.',
  };
  return {
    ...cls,
    ...meta,
    nom,
    rel,
    versionPlateforme: rel.startsWith('98_Travail/') ? 'V2.1-prep' : 'V2.0',
    derniereModif: formatDateFr(st.mtime),
    pages: compterPagesPdf(full),
    tailleKo: Math.round(st.size / 1024),
    sha: sha12(full),
  };
}).sort((a, b) => a.ordre - b.ordre || a.ref.localeCompare(b.ref, 'fr') || a.rel.localeCompare(b.rel, 'fr'));

const totalDocs = docs.length;
const totalPages = docs.reduce((s, d) => s + d.pages, 0);
const totalKo = docs.reduce((s, d) => s + d.tailleKo, 0);
const genereLe = formatDateFr(new Date());

// ────────────────────────── Construction des 6 onglets ──────────────────────────

// Onglet 1 : Synthèse V2.0
const categoriesRecap = [
  ['Méthodes & Technologies', 'Pilier 01 (01_Methodes_et_Technologies/) — Prêt à recevoir GIAM-FC-01, 2IAM-01 et 2IAM-FC-01 dès passage v1.0'],
  ['Architecture', 'Pilier 02 (02_Architecture/) — Chapeau DA-00 v1.1 + Socle & Moteurs scellés (3) + Jambe 1 scellée (1) + Jambe 2 (4) · ZÉRO doublon'],
  ['Opérationnel', 'Pilier 03 (03_Operationnel/) — Feuille de route + 6 Manuels + Catalogue + OUT-PRG-01 v2.0 + 9 Fiches Outils (Familles 0 à 3)'],
  ['Exploitation J2 (v0.1)', 'Base intermédiaire v0.1 (04_Forecast_Exploitation_v0.1/) — Moteur 2IAM 2M_ & Spécifs (4 PDF + étude .md) + Programme/Ticketing & Suite EP_* (11 PDF)'],
  ['Travail (v0.1)', 'Dossier actif (98_Travail/) + Stratégie V2→V3 — GIAM-FC-01, 2IAM, Forge et RJSF-ST-00..03'],
];

const sheetSynthese = {
  name: 'Synthèse V2.0',
  widths: [30, 16, 16, 18, 72],
  freezeRow: 0,
  merges: ['A1:E1', 'A2:E2', 'A11:E11'],
  rows: [
    { height: 30, cells: [{ v: 'RJS FORECAST V2.0 — CARTOGRAPHIE OFFICIELLE (0 DOUBLON DANS Documentation_Officielle/)', s: 1 }, null, null, null, null] },
    { height: 22, cells: [{ v: `Triptyque 01 / 02 / 03 + 04 + 98_Travail + 99_Sources · Générée automatiquement le ${genereLe} depuis docs/Documentation_Officielle/`, s: 2 }, null, null, null, null] },
    { height: 10, cells: [] },
    { height: 22, cells: [{ v: 'Paramètre de livraison V2.0', s: 3 }, { v: 'Valeur', s: 3 }, { v: 'Portée', s: 3 }, { v: 'Évolution V2.x', s: 3 }, { v: 'Règle de gouvernance officielle', s: 3 }] },
    { height: 22, cells: [{ v: 'Version Plateforme livrée', s: 10 }, { v: 'V2.0 (4/4)', s: 11 }, { v: 'Bi-CHUB 4/4 · 5 PG 17', s: 8 }, { v: 'V2.1 / V2.2 / V2.x', s: 13 }, { v: 'Bi-CHUB 4/4 actif (:3410 J1, :3420 J2, :3430 Pivot 2IAM, :3440 Pivot Financement Option 3A détaché J2) · 5 schémas PG 17 (325 tables) · gel J1 optionnel (1 381 fich.).', s: 8 }] },
    { height: 22, cells: [{ v: 'Architecture (02_Architecture/)', s: 10 }, { v: '9 PDF uniques', s: 14 }, { v: 'Niveaux 0, 1 & 2', s: 8 }, { v: 'Très stable', s: 14 }, { v: 'Chapeau DA-00 v1.1 + Socle & Moteurs scellés (3) + Jambe 1 scellée (DA-01) + Jambe 2 (DA-02 v1.1, DE-01..03 · 5/5 miroirs Documentation_Exploitation/ synchronisés SHA-256).', s: 8 }] },
    { height: 22, cells: [{ v: 'Opérationnel (03_Operationnel/)', s: 10 }, { v: '18 PDF uniques', s: 14 }, { v: 'Niveau 3', s: 8 }, { v: 'Évolutif V2.1..V2.x', s: 13 }, { v: 'Sans accent dans le nom de dossier ; inclut désormais OUT-PRG-01 v2.0 (Famille 0 · Pilotage Programme).', s: 8 }] },
    { height: 22, cells: [{ v: 'Travail actif (98_Travail/ + ST)', s: 10 }, { v: '7 + 4 = 11 PDF', s: 13 }, { v: 'GIAM · 2IAM · Forge · BPM', s: 8 }, { v: 'Promotion v1.0', s: 13 }, { v: '7 PDF dans 98_Travail/ (GIAM-FC-01, 2IAM-01/FC-01/FC-02, RJSF-DEV-01/02, RJSF-BPM-01 v1.0) + 4 Stratégie V2→V3 racine (RJSF-ST-00..03) = 11 PDF.', s: 8 }] },
    { height: 22, cells: [{ v: 'Total corpus recensé (hors 99_Sources)', s: 12 }, { f: `COUNTA('Catalogue Officiel'!B5:B${4 + totalDocs})`, v: totalDocs, s: 11 }, { f: `SUM('Catalogue Officiel'!K5:K${4 + totalDocs})`, v: totalPages, s: 11 }, { f: `ROUND(SUM('Catalogue Officiel'!L5:L${4 + totalDocs})/1024,1)`, v: Number((totalKo / 1024).toFixed(1)), s: 11 }, { v: `${totalDocs} PDF uniques dans Documentation_Officielle/ (0 doublon interne · 5/5 miroirs Exploitation alignés) · ${totalPages} pages · ${(totalKo / 1024).toFixed(1)} Mo`, s: 12 }] },
    { height: 10, cells: [] },
    { height: 22, cells: [{ v: 'Répartition dynamique par pilier de docs/Documentation_Officielle/', s: 5 }, null, null, null, null] },
    { height: 22, cells: [{ v: 'Pilier / Catégorie', s: 4 }, { v: 'Nb PDF', s: 4 }, { v: 'Total Pages', s: 4 }, { v: 'Taille (Mo)', s: 4 }, { v: 'Contenu & règle de promotion', s: 4 }] },
    ...categoriesRecap.map(([cat, desc], idx) => {
      const subset = docs.filter((d) => d.categorie === cat);
      const nb = subset.length;
      const pgs = subset.reduce((s, d) => s + d.pages, 0);
      const mb = Number((subset.reduce((s, d) => s + d.tailleKo, 0) / 1024).toFixed(2));
      const rStyle = idx % 2 === 0 ? 8 : 9;
      return {
        height: 24,
        cells: [
          { v: cat, s: 10 },
          { f: `COUNTIF('Catalogue Officiel'!C5:C${4 + totalDocs},"${cat}")`, v: nb, s: 15 },
          { f: `SUMIF('Catalogue Officiel'!C5:C${4 + totalDocs},"${cat}",'Catalogue Officiel'!K5:K${4 + totalDocs})`, v: pgs, s: 15 },
          { f: `ROUND(SUMIF('Catalogue Officiel'!C5:C${4 + totalDocs},"${cat}",'Catalogue Officiel'!L5:L${4 + totalDocs})/1024,2)`, v: mb, s: 15 },
          { v: desc, s: rStyle },
        ],
      };
    }),
    {
      height: 24,
      cells: [
        { v: 'TOTAL GÉNÉRAL', s: 12 },
        { f: 'SUM(B13:B17)', v: totalDocs, s: 11 },
        { f: 'SUM(C13:C17)', v: totalPages, s: 11 },
        { f: 'ROUND(SUM(D13:D17),2)', v: Number((totalKo / 1024).toFixed(2)), s: 11 },
        { v: '100 % des documents uniques répertoriés avec version, date réelle et empreinte SHA-256.', s: 12 },
      ],
    },
  ],
};

// Onglet 2 : Catalogue Officiel Complet
const catHeaders = [
  'N°', 'Référence', 'Pilier / Catégorie', 'Sous-catégorie', 'Jambe / Portée', 'Niveau Pyramide',
  'Titre du document', 'Version Doc', 'Statut / Cible', 'Dernière modification',
  'Pages', 'Taille (Ko)', 'Trajectoire V2.x', 'Chemin relatif (Documentation_Officielle)', 'SHA-256 (12)', 'Description & rôle',
];
const sheetCatalogue = {
  name: 'Catalogue Officiel',
  widths: [5, 14, 24, 38, 24, 24, 48, 12, 16, 18, 9, 11, 34, 60, 15, 62],
  freezeRow: 4,
  autoFilter: `A4:P${4 + totalDocs}`,
  merges: ['A1:P1', 'A2:P2'],
  rows: [
    { height: 28, cells: [{ v: 'CATALOGUE EXHAUSTIF DE LA DOCUMENTATION OFFICIELLE & TRAVAIL — RJS FORECAST V2.0', s: 1 }, ...Array(15).fill(null)] },
    { height: 20, cells: [{ v: `Inventaire live généré le ${genereLe} · ${totalDocs} documents PDF uniques dans Documentation_Officielle/ (0 doublon interne) · Filtres automatiques actifs sur la ligne 4`, s: 2 }, ...Array(15).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: catHeaders.map((h) => ({ v: h, s: 3 })) },
    ...docs.map((d, i) => {
      const s = i % 2 === 0 ? 8 : 9;
      const trajStyle = d.trajectoire.startsWith('Stable') || d.trajectoire.startsWith('Référence') ? 14 : 13;
      const statStyle = d.rel.startsWith('98_Travail/') ? 13 : 11;
      return {
        height: 28,
        cells: [
          { v: i + 1, s: 15 },
          { v: d.ref, s: 10 },
          { v: d.categorie, s },
          { v: d.sousCategorie, s },
          { v: d.jambe, s },
          { v: d.niveau, s },
          { v: d.titre, s },
          { v: `v${d.versionDoc}`, s: 14 },
          { v: d.statut, s: statStyle },
          { v: d.derniereModif, s },
          { v: d.pages, s: 15 },
          { v: d.tailleKo, s: 15 },
          { v: d.trajectoire, s: trajStyle },
          { v: d.rel, s },
          { v: d.sha, s },
          { v: d.description, s },
        ],
      };
    }),
  ],
};

// Onglet 3 : Architecture (J1 + J2)
const archDocs = docs.filter((d) => d.categorie === 'Architecture');
const sheetArch = {
  name: 'Architecture (02)',
  widths: [14, 38, 24, 22, 48, 12, 18, 9, 58, 56],
  freezeRow: 4,
  autoFilter: `A4:J${4 + archDocs.length}`,
  merges: ['A1:J1', 'A2:J2'],
  rows: [
    { height: 28, cells: [{ v: 'PILIER 02 · ARCHITECTURE — CHAPEAU (DA-00), SOCLE & MOTEURS, JAMBE 1 ET JAMBE 2', s: 1 }, ...Array(9).fill(null)] },
    { height: 20, cells: [{ v: 'Vue structurée de docs/Documentation_Officielle/02_Architecture/ · 9 PDF canoniques sans aucun doublon', s: 2 }, ...Array(9).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Référence', 'Sous-dossier Architecture', 'Jambe / Portée', 'Niveau Pyramide', 'Titre', 'Version', 'Dernière modification', 'Pages', 'Chemin relatif', 'Rôle architectural'].map((h) => ({ v: h, s: 4 })) },
    ...archDocs.map((d, i) => {
      const s = i % 2 === 0 ? 8 : 9;
      return {
        height: 28,
        cells: [
          { v: d.ref, s: 10 },
          { v: d.sousCategorie, s },
          { v: d.jambe, s },
          { v: d.niveau, s },
          { v: d.titre, s },
          { v: `v${d.versionDoc}`, s: 14 },
          { v: d.derniereModif, s },
          { v: d.pages, s: 15 },
          { v: d.rel, s },
          { v: d.description, s },
        ],
      };
    }),
  ],
};

// Onglet 4 : Opérationnel (Exploitation)
const opeDocs = docs.filter((d) => d.categorie === 'Opérationnel');
const sheetOpe = {
  name: 'Opérationnel (03)',
  widths: [14, 34, 24, 48, 12, 18, 9, 24, 60, 56],
  freezeRow: 4,
  autoFilter: `A4:J${4 + opeDocs.length}`,
  merges: ['A1:J1', 'A2:J2'],
  rows: [
    { height: 28, cells: [{ v: 'PILIER 03 · OPÉRATIONNEL — MANUELS D’EXPLOITATION & 10 OUTILS (FAMILLES 0 À 3)', s: 1 }, ...Array(9).fill(null)] },
    { height: 20, cells: [{ v: 'Vue structurée de docs/Documentation_Officielle/03_Operationnel/ · Inclut OUT-PRG-01 v2.0 (Famille 0 · Pilotage Programme)', s: 2 }, ...Array(9).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Référence', 'Domaine / Famille', 'Portée', 'Titre', 'Version', 'Dernière modification', 'Pages', 'Trajectoire V2.x', 'Chemin relatif', 'Usage opérationnel'].map((h) => ({ v: h, s: 5 })) },
    ...opeDocs.map((d, i) => {
      const s = i % 2 === 0 ? 8 : 9;
      return {
        height: 28,
        cells: [
          { v: d.ref, s: 10 },
          { v: d.sousCategorie, s },
          { v: d.jambe, s },
          { v: d.titre, s },
          { v: `v${d.versionDoc}`, s: 14 },
          { v: d.derniereModif, s },
          { v: d.pages, s: 15 },
          { v: d.trajectoire, s: 13 },
          { v: d.rel, s },
          { v: d.description, s },
        ],
      };
    }),
  ],
};

// Onglet 5 : Exploitation J2 v0.1 (04_Forecast_Exploitation_v0.1)
const j2v01Docs = docs.filter((d) => d.categorie === 'Exploitation J2 (v0.1)');
const sheetJ2v01 = {
  name: 'Exploitation J2 v0.1 (04)',
  widths: [16, 36, 24, 48, 12, 18, 9, 34, 62, 58],
  freezeRow: 4,
  autoFilter: `A4:J${4 + Math.max(j2v01Docs.length, 1)}`,
  merges: ['A1:J1', 'A2:J2'],
  rows: [
    { height: 28, cells: [{ v: 'BASE INTERMÉDIAIRE v0.1 · FORECAST D’EXPLOITATION JAMBE 2 (MOTEUR 2IAM 2M_ & SUITE EP_*)', s: 1 }, ...Array(9).fill(null)] },
    { height: 20, cells: [{ v: 'docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/ — 15 PDF (4 Technologie 2IAM v0.3 alignés v2.0.0 + 11 Suite Exploitation v0.1) + SKILL & Études .md', s: 2 }, ...Array(9).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Référence', 'Volet v0.1 Jambe 2', 'Portée', 'Titre', 'Version', 'Dernière modification', 'Pages', 'Trajectoire V2 → V3', 'Chemin relatif', 'Périmètre couvert'].map((h) => ({ v: h, s: 7 })) },
    ...j2v01Docs.map((d, i) => {
      const s = i % 2 === 0 ? 8 : 9;
      return {
        height: 30,
        cells: [
          { v: d.ref, s: 10 },
          { v: d.sousCategorie, s },
          { v: d.jambe, s },
          { v: d.titre, s },
          { v: `v${d.versionDoc}`, s: 13 },
          { v: d.derniereModif, s },
          { v: d.pages, s: 15 },
          { v: d.trajectoire, s: 14 },
          { v: d.rel, s },
          { v: d.description, s },
        ],
      };
    }),
  ],
};

// Onglet 6 : Méthodes & Travail (98_Travail → 01 / 03)
const travDocs = docs.filter((d) => d.categorie === 'Travail (v0.1)' || d.categorie === 'Méthodes & Technologies');
const sheetTrav = {
  name: 'Méthodes & Travail (98)',
  widths: [14, 34, 22, 48, 12, 18, 9, 44, 58, 56],
  freezeRow: 4,
  autoFilter: `A4:J${4 + Math.max(travDocs.length, 1)}`,
  merges: ['A1:J1', 'A2:J2'],
  rows: [
    { height: 28, cells: [{ v: 'MÉTHODES, TECHNOLOGIES & FORGE FORECAST — DOCUMENTATION ACTIVE (98_Travail → PROMOTION v1.0)', s: 1 }, ...Array(9).fill(null)] },
    { height: 20, cells: [{ v: 'GIAM Forecast (GIAM V6), 2IAM, 2IAM Forecast et Forge Forecast RJSF-DEV-01 (+ Console Paramètres CHUB) en maturation avant promotion', s: 2 }, ...Array(9).fill(null)] },
    { height: 8, cells: [] },
    { height: 24, cells: ['Référence', 'Domaine', 'Portée', 'Titre', 'Version', 'Dernière modification', 'Pages', 'Destination v1.0 après validation', 'Chemin relatif actuel', 'Périmètre couvert'].map((h) => ({ v: h, s: 6 })) },
    ...travDocs.map((d, i) => {
      const s = i % 2 === 0 ? 8 : 9;
      return {
        height: 30,
        cells: [
          { v: d.ref, s: 10 },
          { v: d.sousCategorie, s },
          { v: d.jambe, s },
          { v: d.titre, s },
          { v: `v${d.versionDoc}`, s: 13 },
          { v: d.derniereModif, s },
          { v: d.pages, s: 15 },
          { v: d.trajectoire, s: 14 },
          { v: d.rel, s },
          { v: d.description, s },
        ],
      };
    }),
  ],
};

// Onglet 6 : Arborescence & Gouvernance
const arbo = [
  ['00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx', 'Racine', 'Classeur maître de cartographie (ce fichier), régénérable par npm run docs:officielle:cartographie.'],
  ['01_Methodes_et_Technologies/1_GIAM_Forecast/', 'Pilier 01 · Méthode', 'Destination officielle v1.0 de GIAM Forecast (incarnation SI DSI de GIAM V6), promue depuis 98_Travail/GIAM_Forecast/.'],
  ['01_Methodes_et_Technologies/2_2IAM/', 'Pilier 01 · Technologie', 'Destination officielle v1.0 de 2IAM et 2IAM Forecast (INDEX_2IAM_v0.3.md de routage présent ; promotion PDF v1.0 à l’ouverture V3, zéro doublon).'],
  ['02_Architecture/', 'Pilier 02 · Chapeau', 'Document Chapeau démonstratif RJSF-DA-00 v1.1 présentant toute la plateforme (Jambe 1 + Jambe 2 + Financement + Cellules).'],
  ['02_Architecture/1_Socle_et_Moteurs/', 'Pilier 02 · Scellé', 'Manuels canoniques uniques (0 doublon) protégés par SHA-256 : RJSF-MR-01, RJSF-MR-02, RJSF-MD-01 v1.1.'],
  ['02_Architecture/2_Plateforme_Forecast/', 'Pilier 02 · Jambe 1', 'Bible canonique unique scellée de la Jambe 1 (Plateforme Forecast livrée nue + démos) : RJSF-DA-01 v1.1.'],
  ['02_Architecture/3_Plateforme_Forecast_Exploitation/', 'Pilier 02 · Jambe 2', 'Bible DA-02 v1.1 + DE-01 v0.7 (greffe N2) + DE-02 v0.1 (topologie JSON) + DE-03 v1.1 (échanges N2/N3).'],
  ['03_Operationnel/', 'Pilier 03 · Exploitation', 'Dossier sans accent : Feuille de route + 1_Manuels_Exploitation/ (6 PDF) + 2_Outils_Exploitation/ (Catalogue + Familles 0 à 3 : 10 PDF).'],
  ['04_Forecast_Exploitation_v0.1/', 'Base intermédiaire v0.1', 'Documentation spécifique Jambe 2 (entre 98_Travail et Officiel) : 1_Technologie_2IAM/ (Moteur 2M_ + 3 spécifs + étude faisabilité .md) & 2_Suite_Outils_Exploitation/ (PRG/Ticketing + Vue Ensemble + 9 Fiches EP_*).'],
  ['98_Travail/', 'Documentation active', '5 sous-dossiers actifs (7 PDF + 12 synthèses .md + classeur PF-*) : GIAM_Forecast/ (GIAM-FC-01), 2IAM/ (2IAM-01, 2IAM-FC-01/02), Forge_Forecast/ (RJSF-DEV-01/02), BPM_Mon_Projet_de_Vie/ (RJSF-BPM-01 v1.0) et Plateforme_Forecast/.'],
  ['99_Sources/', 'Sources reproductibles', 'Sources éditoriales complètes, outils PDF/SVG/ISO et manifeste-corpus.json (les 4 manuels fondateurs restent scellés par SHA-256).'],
];

const sheetGouv = {
  name: 'Arborescence & Règles',
  widths: [50, 26, 80],
  freezeRow: 4,
  merges: ['A1:C1', 'A2:C2'],
  rows: [
    { height: 28, cells: [{ v: 'ARBORESCENCE OFFICIELLE TRIPTYQUE (01 / 02 / 03 / 98 / 99) & COMMANDES CI', s: 1 }, null, null] },
    { height: 20, cells: [{ v: 'Organisation normalisée sans doublon de docs/Documentation_Officielle/ et commandes de vérification continue', s: 2 }, null, null] },
    { height: 8, cells: [] },
    { height: 24, cells: [{ v: 'Dossier / Fichier', s: 6 }, { v: 'Rôle', s: 6 }, { v: 'Contenu et règle de gouvernance', s: 6 }] },
    ...arbo.map(([p, r, d], i) => ({
      height: 28,
      cells: [{ v: p, s: 10 }, { v: r, s: i % 2 === 0 ? 8 : 9 }, { v: d, s: i % 2 === 0 ? 8 : 9 }],
    })),
    { height: 12, cells: [] },
    { height: 24, cells: [{ v: 'Commande de maintenance', s: 7 }, { v: 'Effet', s: 7 }, { v: 'Quand l’exécuter', s: 7 }] },
    { height: 24, cells: [{ v: 'node scripts/construire-doc-officielle.mjs <slug>', s: 10 }, { v: 'Compile un ou plusieurs PDF officiels', s: 8 }, { v: 'À chaque édition dans 99_Sources/ (ex. rjsf-da-00, out-prg-01, giam-fc-01, 2iam-01, 2iam-fc-01, rjsf-dev-01).', s: 8 }] },
    { height: 24, cells: [{ v: 'npm run docs:officielle:cartographie', s: 10 }, { v: 'Régénère ce fichier Excel XLSX', s: 9 }, { v: 'À chaque ajout, mise à jour ou promotion v0.1 → v1.0 dans docs/Documentation_Officielle/.', s: 9 }] },
    { height: 24, cells: [{ v: 'npm run docs:officielle:verifier', s: 10 }, { v: 'Vérifie les 4 manuels fondateurs', s: 8 }, { v: 'En CI continue : garantit l’intégrité de 02_Architecture/{1_Socle,2_Plateforme} ↔ 99_Sources/.', s: 8 }] },
    { height: 24, cells: [{ v: 'npm run controle:gel-jambe1', s: 10 }, { v: 'Garde-fou SHA-256 Jambe 1 (optionnel)', s: 9 }, { v: 'Garde-fou optionnel/rescellable (--sceller) vérifiant 1 381 fichiers Jambe 1 intacts (mode nominal bi-jambe actif).', s: 9 }] },
    { height: 24, cells: [{ v: 'npm run topologie:verifier', s: 10 }, { v: 'Vérifie la topologie Bi-CHUB 4/4', s: 8 }, { v: 'Contrôle les 4 upstreams (:3410/:3420/:3430/:3440), les 5 schémas PG 17 et le détachement Option 3A de Financement J2.', s: 8 }] },
    { height: 24, cells: [{ v: 'npm run controle:moteur2iam', s: 10 }, { v: 'Vérifie l’étanchéité Moteur 2IAM', s: 9 }, { v: 'Contrôle l’herméticité du schéma "2IAM" et du préfixe 2M_ (commandes associées : api:2iam, api:financement, base:detacher-financement-jambe2).', s: 9 }] },
  ],
};

const xlsxBuf = buildWorkbook([sheetSynthese, sheetCatalogue, sheetArch, sheetOpe, sheetJ2v01, sheetTrav, sheetGouv]);
writeFileSync(OUT_XLSX, xlsxBuf);
console.log(`✓ Cartographie officielle V2.0 générée : ${path.relative(ROOT, OUT_XLSX)} (${totalDocs} PDF, ${totalPages} pages, ${(totalKo / 1024).toFixed(2)} Mo, ${(xlsxBuf.length / 1024).toFixed(1)} Ko).`);
