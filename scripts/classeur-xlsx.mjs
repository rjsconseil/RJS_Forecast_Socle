// Écrire un classeur Excel sans dépendance : feuilles, titres, en-tête figé et filtrable, largeurs, liens.
// Sert aux deux classeurs de la documentation officielle (scripts/generer-repertoire-documentation.mjs).
import { crc32, deflateRawSync } from 'node:zlib';

const NON_IMPRIMABLES = new RegExp('[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f]', 'g');
const echapper = (v) => String(v).replace(NON_IMPRIMABLES, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const lettre = (n) => { let s = ''; for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

const ENTETE_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const OOXML = 'http://schemas.openxmlformats.org';
const RELATIONS = `${OOXML}/officeDocument/2006/relationships`;
const CONTENU = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
/** Date fixe (31/12/2026, format ZIP) : le même contenu rend toujours le même fichier. */
const DATE_ZIP = ((2026 - 1980) << 9) | (12 << 5) | 31;

function zip(entrees) {
  const locaux = [];
  const centraux = [];
  let position = 0;
  for (const [nom, texte] of entrees) {
    const n = Buffer.from(nom);
    const brut = Buffer.from(texte);
    const serre = deflateRawSync(brut, { level: 9 });
    const commun = Buffer.alloc(26);
    commun.writeUInt16LE(20, 0);
    commun.writeUInt16LE(0x0800, 2);
    commun.writeUInt16LE(8, 4);
    commun.writeUInt16LE(DATE_ZIP, 8);
    commun.writeUInt32LE(crc32(brut), 10);
    commun.writeUInt32LE(serre.length, 14);
    commun.writeUInt32LE(brut.length, 18);
    commun.writeUInt16LE(n.length, 22);
    locaux.push(Buffer.from([0x50, 0x4b, 3, 4]), commun, n, serre);
    const fin = Buffer.alloc(14);
    fin.writeUInt32LE(position, 10);
    centraux.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), commun, fin, n);
    position += 4 + commun.length + n.length + serre.length;
  }
  const central = Buffer.concat(centraux);
  const bout = Buffer.alloc(22);
  bout.writeUInt32LE(0x06054b50, 0);
  bout.writeUInt16LE(entrees.length, 8);
  bout.writeUInt16LE(entrees.length, 10);
  bout.writeUInt32LE(central.length, 12);
  bout.writeUInt32LE(position, 16);
  return Buffer.concat([...locaux, central, bout]);
}

const police = (attributs, taille, couleur) => `<font>${attributs}<sz val="${taille}"/><color rgb="FF${couleur}"/><name val="Arial"/></font>`;
const style = (attributs, alignement) => `<xf ${attributs} applyFont="1" applyAlignment="1"><alignment ${alignement}/></xf>`;
// 0 texte, 1 titre, 2 sous-titre, 3 en-tête, 4 cellule, 5 cellule en gras, 6 lien, 7 nombre
const STYLES = `${ENTETE_XML}<styleSheet xmlns="${OOXML}/spreadsheetml/2006/main"><fonts count="6">${[
  police('', 10, '1F2937'), police('<b/>', 16, '1E1B4B'), police('', 10, '64748B'), police('<b/>', 10, 'FFFFFF'), police('<b/>', 10, '1F2937'), police('<u/>', 10, '4338CA'),
].join('')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF312E81"/></patternFill></fill></fills><borders count="2"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8">${[
  '<xf/>',
  style('fontId="1"', 'vertical="center"'),
  style('fontId="2"', 'vertical="top"'),
  style('fontId="3" fillId="2" applyFill="1"', 'vertical="center" wrapText="1"'),
  style('borderId="1" applyBorder="1"', 'vertical="top" wrapText="1"'),
  style('fontId="4" borderId="1" applyBorder="1"', 'vertical="top" wrapText="1"'),
  style('fontId="5" borderId="1" applyBorder="1"', 'vertical="top" wrapText="1"'),
  style('numFmtId="3" borderId="1" applyNumberFormat="1" applyBorder="1"', 'vertical="top" horizontal="right"'),
].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const relations = (liste) => `${ENTETE_XML}<Relationships xmlns="${OOXML}/package/2006/relationships">${liste.map(([type, cible, externe], i) => `<Relationship Id="rId${i + 1}" Type="${RELATIONS}/${type}" Target="${echapper(cible)}"${externe ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;

function feuilleXml(f) {
  const liens = [];
  const cellule = (v, colonne, rang, s) => {
    const ref = `${lettre(colonne)}${rang}`;
    if (v == null || v === '') return `<c r="${ref}" s="${s}"/>`;
    if (typeof v === 'number') return `<c r="${ref}" s="${s === 4 ? 7 : s}"><v>${v}</v></c>`;
    const estLien = typeof v === 'object';
    if (estLien) liens.push([ref, v.lien]);
    return `<c r="${ref}" s="${estLien ? 6 : s}" t="inlineStr"><is><t xml:space="preserve">${echapper(String(estLien ? v.t : v).slice(0, 32000))}</t></is></c>`;
  };
  const bas = `${lettre(f.colonnes.length - 1)}${4 + Math.max(1, f.lignes.length)}`;
  const rangs = [
    `<row r="1" ht="26" customHeight="1">${cellule(f.titre, 0, 1, 1)}</row>`,
    `<row r="2" ht="16" customHeight="1">${cellule(f.note ?? '', 0, 2, 2)}</row>`,
    `<row r="4" ht="22" customHeight="1">${f.colonnes.map(([t], c) => cellule(t, c, 4, 3)).join('')}</row>`,
    ...f.lignes.map((ligne, n) => `<row r="${n + 5}">${f.colonnes.map((_, c) => cellule(ligne[c], c, n + 5, c === 0 ? 5 : 4)).join('')}</row>`),
  ].join('');
  const externes = [];
  const balises = liens.map(([ref, lien]) => {
    if (lien.startsWith('#')) return `<hyperlink ref="${ref}" location="${echapper(lien.slice(1))}"/>`;
    externes.push(['hyperlink', encodeURI(lien), true]);
    return `<hyperlink ref="${ref}" r:id="rId${externes.length}"/>`;
  }).join('');
  const xml = `${ENTETE_XML}<worksheet xmlns="${OOXML}/spreadsheetml/2006/main" xmlns:r="${RELATIONS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${f.colonnes.map(([, largeur], c) => `<col min="${c + 1}" max="${c + 1}" width="${largeur}" customWidth="1"/>`).join('')}</cols><sheetData>${rangs}</sheetData><autoFilter ref="A4:${bas}"/>${balises ? `<hyperlinks>${balises}</hyperlinks>` : ''}<pageSetup orientation="landscape" paperSize="9" fitToHeight="0"/></worksheet>`;
  return { xml, externes };
}

/**
 * @typedef {{ t: string, lien: string }} Lien un lien commençant par `#` mène à une autre feuille
 * @typedef {{ nom: string, titre: string, note?: string, colonnes: [string, number][], lignes: (string | number | Lien | null | undefined)[][] }} Feuille
 *   La première colonne est en gras ; chaque colonne donne son titre et sa largeur.
 * @param {Feuille[]} feuilles
 * @returns {Buffer}
 */
export function classeurXlsx(feuilles) {
  const partie = (nom, type) => `<Override PartName="/xl/${nom}.xml" ContentType="${CONTENU}.${type}+xml"/>`;
  const nomCite = (f) => `'${echapper(f.nom)}'`;
  const entrees = [
    ['[Content_Types].xml', `${ENTETE_XML}<Types xmlns="${OOXML}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${partie('workbook', 'sheet.main')}${partie('styles', 'styles')}${feuilles.map((_, i) => partie(`worksheets/sheet${i + 1}`, 'worksheet')).join('')}</Types>`],
    ['_rels/.rels', relations([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${ENTETE_XML}<workbook xmlns="${OOXML}/spreadsheetml/2006/main" xmlns:r="${RELATIONS}"><sheets>${feuilles.map((f, i) => `<sheet name="${echapper(f.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${feuilles.map((f, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${nomCite(f)}!$4:$4</definedName>`).join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', relations([...feuilles.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])],
    ['xl/styles.xml', STYLES],
  ];
  feuilles.forEach((f, i) => {
    const { xml, externes } = feuilleXml(f);
    entrees.push([`xl/worksheets/sheet${i + 1}.xml`, xml]);
    if (externes.length) entrees.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, relations(externes)]);
  });
  return zip(entrees);
}
