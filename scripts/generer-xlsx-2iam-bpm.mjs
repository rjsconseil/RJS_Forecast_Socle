#!/usr/bin/env node
// Générateur zéro-dépendance du classeur Excel officiel 2IAM pour BPM (« Mon projet de vie » · Jambe 1) :
//   docs/Documentation_Officielle/98_Travail/2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx
// En-têtes BLEU (#1E3A8A) = données canoniques issues du code/.md/catalogue ;
// En-têtes VERT ÉMERAUDE (#0F766E) = colonnes d'enrichissement (Clé Pivot PF-J1A-*, CHUB, paramètres JSON, liens).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_XLSX = path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx');
const CATALOGUE = JSON.parse(readFileSync(path.join(ROOT, 'api/data/2iam/bpm.catalogue-2iam.json'), 'utf8'));
const POOL = JSON.parse(readFileSync(path.join(ROOT, 'api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json'), 'utf8'));
const MANUEL = JSON.parse(readFileSync(path.join(ROOT, 'api/data/2iam/mon-projet-de-vie.manuel-2iam.json'), 'utf8'));
const { default: DEMANDES_BPM } = await import('../api/src/modules/mon-projet-de-vie/demandes.mjs');
const MD_J1_DEMO = readFileSync(path.join(ROOT, 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md'), 'utf8');
const PIVOT_META = new Map();
const PIVOT_PAR_OBJET = new Map();
for (const line of MD_J1_DEMO.split('\n')) {
  const m = line.match(/^\|\s*`(PF-J1A-\d{4})`\s*\|\s*`([^`]+)`\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*`([^`]+)`\s*\|\s*(.*)\s*\|$/);
  if (!m) continue;
  const [, pivot, nom, nature, portee, fichier, role] = m;
  PIVOT_META.set(pivot, { pivot, nom, nature: nature.trim(), portee: portee.trim(), fichier, role: role.trim() });
  PIVOT_PAR_OBJET.set(nom, pivot);
}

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
  let n = idx + 1; let s = '';
  while (n > 0) { const rem = (n - 1) % 26; s = String.fromCharCode(65 + rem) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="7">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Consolas"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF166534"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="10">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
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
  <cellXfs count="11">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" horizontal="left" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="left" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="left"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>
  </cellXfs>
</styleSheet>`;

function buildSheetXml({ rows, widths, freezeRow = 3, autoFilter = null, merges = [] }) {
  const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const rowsXml = rows.map((row, rIdx) => {
    const rNum = rIdx + 1;
    const ht = row.height ? ` ht="${row.height}" customHeight="1"` : '';
    const cellsXml = row.cells.map((cell, cIdx) => {
      if (cell == null) return '';
      const ref = `${colLetter(cIdx)}${rNum}`;
      const obj = typeof cell === 'object' && !Array.isArray(cell) ? cell : { v: cell, s: 5 };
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
  const viewsXml = freezeRow > 0 ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  const afXml = autoFilter ? `<autoFilter ref="${autoFilter}"/>` : '';
  const mergeXml = merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${viewsXml}
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${afXml}
  ${mergeXml}
</worksheet>`;
}

const elParSeq = new Map(CATALOGUE.elements.map((e) => [e.seqCode, e]));
const headerRow = (cols, blueCount) => ({
  height: 28,
  cells: cols.map((c, idx) => ({ v: c, s: idx < blueCount ? 3 : 4 })),
});

// ── Onglet 1 : Synthèse BPM ──
const syntheseRows = [
  { height: 28, cells: [{ v: 'CARTOGRAPHIE 2IAM — MON PROJET DE VIE (BPM · JAMBE 1 · PROJET forecast-bpm)', s: 1 }, null, null, null] },
  { height: 24, cells: [{ v: 'Bleu = données canoniques code/.md/2IAM · Vert = enrichissement Clés Pivots PF-J1A-*, contrats CHUB et liens documentaires 3D.', s: 2 }, null, null, null] },
  headerRow(['Indicateur', 'Valeur', 'Source / Formule', 'Statut / Lien'], 2),
  { cells: [{ v: 'Projet 2IAM (SSOT "2IAM")', s: 5 }, { v: 'forecast-bpm', s: 7 }, { v: 'api/data/2iam/bpm.catalogue-2iam.json', s: 5 }, { v: 'Actif en base live rjs_forecast', s: 8 }] },
  { cells: [{ v: 'Trigramme officiel & Jambe', s: 6 }, { v: 'BPM · Jambe 1 (Mon projet de vie)', s: 6 }, { v: 'shared/produit/2iam-codec.mjs', s: 6 }, { v: 'Anneau 1 pur (0 ID long en source)', s: 8 }] },
  { cells: [{ v: 'Total séquences actives (1..115)', s: 5 }, { f: 'COUNTA(\'04_Cartographie_115_IDs\'!A4:A118)', v: POOL.items.length, s: 10 }, { v: 'Comptage dynamique onglet 04', s: 5 }, { v: '18 écrans + 68 front + 29 back', s: 8 }] },
  { cells: [{ v: 'Checksum Σ(seqCode)', s: 6 }, { f: 'SUM(\'04_Cartographie_115_IDs\'!B4:B118)', v: POOL.sommeSeq, s: 10 }, { v: '115 × 116 / 2 = 6 670', s: 6 }, { v: 'Parité stricte SQL ≡ JS ≡ Lockfile', s: 8 }] },
  { cells: [{ v: 'Écrans BPM cartographiés', s: 5 }, { f: 'COUNTA(\'02_Ecrans_18_Sitemap\'!A4:A21)', v: CATALOGUE.ecrans.length, s: 10 }, { v: '100 % des routes MPV_PAGES/FICHES/ECRANS', s: 5 }, { v: 'Graphe fortement connexe', s: 8 }] },
  { cells: [{ v: 'Contrats CHUB documentés avec paramètres exacts', s: 6 }, { f: 'COUNTA(\'05_Contrats_CHUB_Params\'!A4:A46)', v: 43, s: 10 }, { v: 'scripts/donnees-contrats-chub-bpm.mjs (sur 91 demandes BPM)', s: 6 }, { v: 'Exposé via CHUB.2IAM.ECRANS.LIRE (:3430)', s: 8 }] },
  { cells: [{ v: 'Parcours guidés BPM (Humain & IA)', s: 5 }, { f: 'COUNTA(\'06_Parcours_Guides\'!A4:A40)', v: MANUEL.parcours.reduce((a, p) => a + p.etapes.length, 0), s: 10 }, { v: '8 parcours dans mon-projet-de-vie.manuel-2iam.json', s: 5 }, { v: 'Validé validerManuel2iam = OK', s: 8 }] },
  { cells: [{ v: 'Manuel Officiel PDF BPM', s: 6 }, { v: 'RJSF-BPM-01 v1.0', s: 7 }, { v: 'docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf', s: 6 }, { v: 'Ancré PF-J1A-* + id2IAM / seq', s: 8 }] },
  { cells: [{ v: 'Inventaire Clés Pivots BPM (.md)', s: 5 }, { v: '02a_Application_N3_BPM_Mon_Projet_de_Vie.md', s: 7 }, { v: 'docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md', s: 5 }, { v: '1 394 objets BPM · PF-J1A-* identiques au Pilotage', s: 8 }] },
];

// ── Onglet 2 : 18 Écrans & Sitemap ──
const ecransRows = [
  { height: 28, cells: [{ v: 'PLAN DU SITE BPM — 18 ÉCRANS (6 ÉTAPES · 100 % DES ROUTES MON PROJET DE VIE)', s: 1 }, ...Array(8).fill(null)] },
  { height: 22, cells: [{ v: 'Bleu = identité écran & route · Vert = Clé Pivot PF-J1A-*, fichier source, contrôles rattachés et rôle métier.', s: 2 }, ...Array(8).fill(null)] },
  headerRow(['Clé Pivot', 'Seq', 'ID 2IAM Écran', 'Code Écran', 'Étape', 'Route Angular', 'Parent Sitemap', 'Fichier Source', 'Rôle Fonctionnel'], 6),
  ...CATALOGUE.ecrans.map((e, i) => ({
    cells: [
      { v: e.clePivot, s: 7 },
      { v: e.seqCode, s: 10 },
      { v: e.id2iam, s: 7 },
      { v: e.codeEcran, s: i % 2 ? 6 : 5 },
      { v: `Étape ${e.etape}`, s: i % 2 ? 6 : 5 },
      { v: e.route, s: i % 2 ? 6 : 5 },
      { v: e.parent ?? '(Racine)', s: i % 2 ? 6 : 5 },
      { v: e.fichier, s: i % 2 ? 6 : 5 },
      { v: e.resume, s: i % 2 ? 6 : 5 },
    ],
  })),
];

// ── Onglet 3 : Cartographie complète des 115 IDs ──
const cartoRows = [
  { height: 28, cells: [{ v: 'CARTOGRAPHIE EXHAUSTIVE 2IAM BPM — 115 SÉQUENCES (1..115 · Σ = 6 670)', s: 1 }, ...Array(11).fill(null)] },
  { height: 22, cells: [{ v: 'Col A = Clé Pivot PF-J1A-* exacte (réconciliation 1:1 avec 00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx) · Col B = Seq Anneau 1 · Col C = ID 2IAM complet.', s: 2 }, ...Array(11).fill(null)] },
  headerRow(['Clé Pivot (PF-J1A-*)', 'Seq', 'ID 2IAM Complet', 'Espace', 'Couche', 'Type Élément', 'Attribut Code', 'Écran', 'Libellé', 'Demande CHUB', 'Modèle entree JSON', 'Fichier Source : Ligne'], 7),
  ...POOL.items.map((it, i) => {
    const det = elParSeq.get(it.seqCode);
    const st = i % 2 ? 6 : 5;
    return {
      cells: [
        { v: it.clePivot, s: 7 },
        { v: it.seqCode, s: 10 },
        { v: it.id2iam, s: 7 },
        { v: it.espaceNommage, s: st },
        { v: it.couche, s: st },
        { v: it.typeElement, s: st },
        { v: it.attribut ?? '—', s: st },
        { v: it.ecran, s: st },
        { v: it.libelle, s: st },
        { v: it.chubDemande ?? '—', s: st },
        { v: det?.requeteModele ? JSON.stringify(det.requeteModele) : '—', s: st },
        { v: `${it.fichierSource}:${it.ligneCode}`, s: st },
      ],
    };
  }),
  {
    height: 22,
    cells: [
      { v: 'TOTAL / CHECKSUM', s: 9 },
      { f: `SUM(B4:B${3 + POOL.items.length})`, v: POOL.sommeSeq, s: 9 },
      { f: `COUNTA(C4:C${3 + POOL.items.length})`, v: POOL.items.length, s: 9 },
      ...Array(9).fill({ v: '', s: 9 }),
    ],
  },
];

// ── Onglet 4 : Contrats CHUB & Paramètres exacts ──
const contratsUniques = new Map();
for (const el of CATALOGUE.elements) {
  if (!el.chubDemande || contratsUniques.has(el.chubDemande)) continue;
  contratsUniques.set(el.chubDemande, el);
}
const { CONTRATS_CHUB_BPM } = await import('./donnees-contrats-chub-bpm.mjs');
const contratsRows = [
  { height: 28, cells: [{ v: 'CONTRATS CHUB BPM — PARAMÈTRES EXACTS D’ENTRÉE (IA-FIRST · ZERO GUESSING)', s: 1 }, ...Array(7).fill(null)] },
  { height: 22, cells: [{ v: 'Pour simuler n’importe quel clic BPM via CHUB.2IAM.PROTOCOLE.EXECUTER : utiliser le seqCode + payload conforme à schemaEntree.', s: 2 }, ...Array(7).fill(null)] },
  headerRow(['Demande CHUB', 'Méthode', 'Route API BPM', 'Seq(s) 2IAM liés', 'Modèle exact `entree` (JSON)', 'Schéma `schemaEntree` (JSON)', 'Règles métier', 'Erreurs possibles'], 3),
  ...Object.entries(CONTRATS_CHUB_BPM).map(([demande, c], i) => {
    const seqs = CATALOGUE.elements.filter((e) => e.chubDemande === demande).map((e) => `#${e.seqCode} (${e.attribut})`).join(', ') || '—';
    const st = i % 2 ? 6 : 5;
    return {
      cells: [
        { v: demande, s: 7 },
        { v: c.methodeHttp, s: st },
        { v: c.route, s: st },
        { v: seqs, s: st },
        { v: JSON.stringify(c.requeteModele), s: st },
        { v: JSON.stringify(c.schemaEntree), s: st },
        { v: c.reglesMetier.join(' · '), s: st },
        { v: c.erreursPossibles.join(', '), s: st },
      ],
    };
  }),
];

// ── Onglet 5 : 8 Parcours Guidés ──
const parcoursRows = [
  { height: 28, cells: [{ v: '8 PARCOURS GUIDÉS BPM — SCÉNARIOS HUMAINS & IA (mon-projet-de-vie.manuel-2iam.json)', s: 1 }, ...Array(6).fill(null)] },
  { height: 22, cells: [{ v: 'Chaque étape est directement exécutable à la volée via CHUB.2IAM.PROTOCOLE.EXECUTER (`etapes[]`).', s: 2 }, ...Array(6).fill(null)] },
  headerRow(['Parcours ID', 'Titre Parcours', 'Ordre', 'Seq', 'ID 2IAM', 'Clé Pivot', 'Action / Explication'], 5),
  ...MANUEL.parcours.flatMap((p, pIdx) => p.etapes.map((st, sIdx) => ({
    cells: [
      { v: p.id, s: (pIdx + sIdx) % 2 ? 6 : 5 },
      { v: p.titre, s: (pIdx + sIdx) % 2 ? 6 : 5 },
      { v: st.ordre, s: 10 },
      { v: st.seqCode, s: 10 },
      { v: st.uiId, s: 7 },
      { v: st.clePivot, s: 7 },
      { v: st.explication, s: (pIdx + sIdx) % 2 ? 6 : 5 },
    ],
  }))),
];

// ── Onglet 3b : Vue structurée Clé Pivot → ID 2IAM (en propre) + Séq → Toutes commandes CHUB (tri min-seq croissant + regroupement par Clé Pivot) ──
const COMMANDES_PAR_ECRAN = {
  'mpv-quotidien': ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE', 'CHUB.PILOTAGE.METEO.LIRE', 'CHUB.PILOTAGE.CHIFFRE.LIRE', 'CHUB.ENTREE.CREER', 'CHUB.MOUVEMENTS.LIGNE.DETAIL', 'CHUB.OPERATION.REGLER', 'CHUB.RECURRENCE.REGLER_ECHEANCE', 'CHUB.PLAFONDS.APERCU.SIMULER'],
  'mpv-previsions': ['CHUB.PILOTAGE.METEO.LIRE', 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', 'CHUB.PILOTAGE.DIRECTIVES.LIRE'],
  'mpv-budget': ['CHUB.BUDGET.TYPE.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE', 'CHUB.ENTREE.CREER', 'CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.POSTES.CATALOGUE.LIRE', 'CHUB.RECURRENCE.MODIFIER', 'CHUB.RECURRENCE.REGLER_ECHEANCE', 'CHUB.RECURRENCE.ANNULER'],
  'mpv-patrimoine': ['CHUB.PATRIMOINE.DETAIL.LIRE', 'CHUB.PATRIMOINE.ACTIFS.LISTER', 'CHUB.PATRIMOINE.ACTIFS.LIRE', 'CHUB.PATRIMOINE.ACTIFS.CREER', 'CHUB.PATRIMOINE.ACTIFS.MODIFIER', 'CHUB.PATRIMOINE.ACTIFS.REEVALUER', 'CHUB.PATRIMOINE.ACTIFS.CEDER', 'CHUB.CLOTURES.LISTER', 'CHUB.PILOTAGE.GESTION_VIE.LIRE'],
  'mpv-objectifs-dates': ['CHUB.OBJECTIFS.LISTER', 'CHUB.OBJECTIFS.CREER', 'CHUB.OBJECTIFS.MODIFIER', 'CHUB.OBJECTIFS.SUPPRIMER', 'CHUB.PROJECTION.CALCULER', 'CHUB.DEMARRAGE.PROFIL.LIRE', 'CHUB.PILOTAGE.SYNTHESE.LIRE'],
  'mpv-objectif': ['CHUB.VISION.MODIFIER', 'CHUB.PATRIMOINE.MODIFIER', 'CHUB.PROJECTION.CALCULER', 'CHUB.OBJECTIFS.CREER', 'CHUB.DEMARRAGE.PROFIL.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE'],
  'mpv-cloture': ['CHUB.CLOTURE.PARCOURS.LIRE', 'CHUB.CLOTURE.DECIDER', 'CHUB.CLOTURE.FINALISER', 'CHUB.BILANS.DETAIL.LIRE', 'CHUB.OPERATION.REGLER', 'CHUB.RECURRENCE.REGLER_ECHEANCE', 'CHUB.PLAFONDS.LIRE', 'CHUB.PROJETS.DETAIL.LIRE', 'CHUB.PROJET.DEPASSEMENT.DECIDER'],
  'mpv-projets': ['CHUB.PROJETS.VUE_ENSEMBLE.LIRE', 'CHUB.PROJETS.CREER', 'CHUB.PROJETS.ADOPTER_NOYAU', 'CHUB.PROJET.ENVELOPPE.ALLOUER', 'CHUB.PROJET.REGLES_COUT.MODIFIER', 'CHUB.TACHES.CREER', 'CHUB.TACHE.PART.DEFINIR', 'CHUB.TACHE.PART.LIBERER', 'CHUB.TACHE.BUDGET.DECIDER', 'CHUB.PROJET.DEPASSEMENT.DEMANDER', 'CHUB.PROJET.DEPASSEMENT.DECIDER', 'CHUB.PROJET.DEPASSEMENTS.FACTURER'],
  'mpv-bilans': ['CHUB.BILANS.LISTER', 'CHUB.BILANS.DETAIL.LIRE', 'CHUB.PILOTAGE.GESTION_VIE.LIRE'],
  'mpv-mouvements': ['CHUB.MOUVEMENTS.REGISTRE.LIRE', 'CHUB.MOUVEMENTS.LIGNE.DETAIL', 'CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', 'CHUB.MOUVEMENTS.IMPORT.EXECUTER', 'CHUB.ENTREE.CREER', 'CHUB.OPERATION.MODIFIER', 'CHUB.OPERATION.REGLER', 'CHUB.OPERATION.ANNULER', 'CHUB.OPERATION.ANNULER_REGLEMENT', 'CHUB.RECURRENCE.MODIFIER', 'CHUB.RECURRENCE.ANNULER', 'CHUB.RECURRENCE.ECARTER_ECHEANCE', 'CHUB.RECURRENCE.RETABLIR_ECHEANCE', 'CHUB.PLAFONDS.LIRE', 'CHUB.POSTES.CATALOGUE.LIRE'],
  'mpv-plafonds': ['CHUB.PLAFONDS.LIRE', 'CHUB.PLAFONDS.APERCU.SIMULER', 'CHUB.PLAFONDS.DEFINIR', 'CHUB.POSTES.SYNTHESE.LIRE', 'CHUB.POSTES.DETAIL.LIRE'],
  'mpv-postes': ['CHUB.POSTES.CATALOGUE.LIRE', 'CHUB.POSTES.CREER', 'CHUB.POSTES.SYNTHESE.LIRE', 'CHUB.PILOTAGE.SYNTHESE.LIRE'],
  'mpv-poste': ['CHUB.POSTES.DETAIL.LIRE', 'CHUB.PLAFONDS.APERCU.SIMULER', 'CHUB.PLAFONDS.DEFINIR'],
  'mpv-calendrier': ['CHUB.CALENDRIER.LIRE', 'CHUB.CALENDRIER.LISTER', 'CHUB.CALENDRIER.APERCU.SIMULER', 'CHUB.CALENDRIER.FORMATS.MODIFIER', 'CHUB.CALENDRIER.PREFERENCES.MODIFIER'],
  'mpv-taches': ['CHUB.TACHES.VUE_ENSEMBLE.LIRE', 'CHUB.TACHES.CREER', 'CHUB.PROJETS.CREER', 'CHUB.PROJET.REGLES_COUT.MODIFIER'],
  'mpv-cycle-reglages': ['CHUB.CYCLE.CONFIGURER', 'CHUB.CLOTURE.PARCOURS.LIRE', 'CHUB.CLOTURES.LISTER', 'CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE'],
  'mpv-reglements': ['CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE'],
  'mpv-projet': ['CHUB.PROJETS.DETAIL.LIRE', 'CHUB.PROJET.ENVELOPPE.ALLOUER', 'CHUB.PROJET.REGLES_COUT.MODIFIER', 'CHUB.PROJET.ABANDONNER', 'CHUB.PROJET.REPRENDRE', 'CHUB.PROJET.DEPASSEMENT.DEMANDER', 'CHUB.PROJET.DEPASSEMENT.DECIDER', 'CHUB.PROJET.DEPASSEMENTS.FACTURER', 'CHUB.TACHES.CREER', 'CHUB.TACHE.PART.DEFINIR', 'CHUB.TACHE.PART.LIBERER', 'CHUB.TACHE.RETOUR.CONFIGURER', 'CHUB.TACHE.BUDGET.DEMANDER', 'CHUB.TACHE.BUDGET.DECIDER', 'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', 'CHUB.MOUVEMENTS.HISTORIQUE.LIRE'],
};
const groupesPivot = new Map();
for (const it of POOL.items) {
  const arr = groupesPivot.get(it.clePivot) ?? [];
  arr.push(it);
  groupesPivot.set(it.clePivot, arr);
}
const groupesTries = [...groupesPivot.entries()]
  .map(([clePivot, items]) => {
    items.sort((a, b) => a.seqCode - b.seqCode);
    return { clePivot, minSeq: items[0].seqCode, objet: PIVOT_META.get(clePivot)?.nom ?? items[0].ecran, items };
  })
  .sort((a, b) => a.minSeq - b.minSeq || a.clePivot.localeCompare(b.clePivot));
const chubDirects = new Set(POOL.items.map((x) => x.chubDemande).filter(Boolean));
const chubComp = DEMANDES_BPM.filter((d) => !chubDirects.has(d.demande)).sort((a, b) =>
  (PIVOT_PAR_OBJET.get(a.demande) ?? '').localeCompare(PIVOT_PAR_OBJET.get(b.demande) ?? '') || a.demande.localeCompare(b.demande));

const structureRows = [
  { height: 28, cells: [{ v: 'RÉCAPITULATIF STRUCTURÉ BPM — CLÉS PIVOTS (PF-J1A-*) → IDS 2IAM (EN PROPRE) + SÉQUENCE → TOUTES COMMANDES CHUB (91/91)', s: 1 }, ...Array(6).fill(null)] },
  { height: 24, cells: [{ v: 'Trié par séquence minimale croissante (#1 → #115) avec regroupement strict par Clé Pivot (PF-J1A-*), suivi des 48 commandes BPM complémentaires pour une couverture 91/91.', s: 2 }, ...Array(6).fill(null)] },
  headerRow(['Clé Pivot (PF-J1A-*)', 'Objet / Composant Pivot', 'ID 2IAM (en propre)', 'Séq.', 'Type / Écran', 'Libellé', 'Toutes les commandes CHUB associées'], 4),
  ...groupesTries.flatMap((g, gIdx) => g.items.map((it) => {
    const cmds = it.chubDemande ? [it.chubDemande] : (it.typeElement === 'ecran' ? (COMMANDES_PAR_ECRAN[it.ecran] ?? []) : []);
    const det = elParSeq.get(it.seqCode);
    const cmdTxt = cmds.length ? cmds.join(', ') : (det?.routeUi ? `Navigation UI → ${det.routeUi}` : 'UI locale (Classe A)');
    const st = gIdx % 2 ? 6 : 5;
    return {
      cells: [
        { v: g.clePivot, s: 7 },
        { v: g.objet, s: st },
        { v: it.id2iam, s: 7 },
        { v: it.seqCode, s: 10 },
        { v: `${it.typeElement} (${it.ecran})`, s: st },
        { v: it.libelle, s: st },
        { v: cmdTxt, s: st },
      ],
    };
  })),
  ...chubComp.map((c, idx) => {
    const st = idx % 2 ? 6 : 5;
    return {
      cells: [
        { v: PIVOT_PAR_OBJET.get(c.demande) ?? '—', s: 7 },
        { v: `demandes.mjs (${c.domaine})`, s: st },
        { v: '— (hors 115 IDs directs)', s: st },
        { v: '—', s: st },
        { v: `CHUB ${c.exposition ?? 'ecran'}`, s: st },
        { v: `${c.methode} /api/mon-projet-de-vie${c.route}`, s: st },
        { v: c.demande, s: 7 },
      ],
    };
  }),
];

const sheets = [
  { name: '01_Synthese_BPM', xml: buildSheetXml({ rows: syntheseRows, widths: [38, 34, 56, 42], freezeRow: 3, merges: ['A1:D1', 'A2:D2'] }) },
  { name: '02_Ecrans_18_Sitemap', xml: buildSheetXml({ rows: ecransRows, widths: [16, 8, 22, 22, 11, 40, 20, 52, 58], freezeRow: 3, autoFilter: `A3:I${3 + CATALOGUE.ecrans.length}`, merges: ['A1:I1', 'A2:I2'] }) },
  { name: '03_Structure_Pivot_2IAM_CHUB', xml: buildSheetXml({ rows: structureRows, widths: [16, 30, 42, 8, 26, 38, 72], freezeRow: 3, autoFilter: `A3:G${structureRows.length}`, merges: ['A1:G1', 'A2:G2'] }) },
  { name: '04_Cartographie_115_IDs', xml: buildSheetXml({ rows: cartoRows, widths: [16, 8, 40, 8, 9, 20, 32, 20, 36, 36, 44, 52], freezeRow: 3, autoFilter: `A3:L${3 + POOL.items.length}`, merges: ['A1:L1', 'A2:L2'] }) },
  { name: '05_Contrats_CHUB_Params', xml: buildSheetXml({ rows: contratsRows, widths: [38, 10, 42, 34, 48, 52, 52, 28], freezeRow: 3, autoFilter: `A3:H${3 + Object.keys(CONTRATS_CHUB_BPM).length}`, merges: ['A1:H1', 'A2:H2'] }) },
  { name: '06_Parcours_Guides', xml: buildSheetXml({ rows: parcoursRows, widths: [32, 42, 8, 8, 40, 16, 58], freezeRow: 3, autoFilter: `A3:G${3 + parcoursRows.length - 3}`, merges: ['A1:G1', 'A2:G2'] }) },
];

const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`;
const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`;

mkdirSync(path.dirname(OUT_XLSX), { recursive: true });
const zip = buildZip([
  { name: '[Content_Types].xml', data: contentTypes },
  { name: '_rels/.rels', data: rootRels },
  { name: 'xl/workbook.xml', data: wbXml },
  { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
  { name: 'xl/styles.xml', data: STYLES_XML },
  ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.xml })),
]);
writeFileSync(OUT_XLSX, zip);
console.log(`✓ Classeur généré : ${path.relative(ROOT, OUT_XLSX)} (${zip.length} octets, ${sheets.length} onglets, ${POOL.items.length} IDs, Σ=${POOL.sommeSeq})`);
