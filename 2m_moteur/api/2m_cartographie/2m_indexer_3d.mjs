// MOTEUR 2IAM (2M7) — Indexeur 3D agnostique d'une arborescence de fichiers Markdown (.md).
// Extrait automatiquement les sections/paragraphes ancrés sur des clés pivots (`[A-Z0-9]{2,6}-[A-Z0-9]{2,6}-[0-9]{3,}`),
// les identifiants 2IAM auto-délimités cités et les tableaux d'inventaire de clés pivots.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join, relative, sep } from 'node:path';
import { _2m_isValidId2iam } from '../../shared/2m_codec.mjs';

const _2M_PIVOT_RE = /\b([A-Z0-9]{2,6}-[A-Z0-9]{2,6}-[0-9]{3,})\b/g;
const _2M_ID_CANDIDATE_RE = /\b([A-Z0-9]{5}[0-9]{2,10}(?:END|AND[A-Za-z0-9_]+))\b/g;
const _2M_HEADING_RE = /^(#{1,6})\s+(.+?)\s*$/;
const _2M_SKIP_DIRS = new Set(['node_modules', '.git', 'dist']);

function _2m_slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'section';
}

function _2m_extractIds(text) {
  const found = new Set();
  for (const m of String(text).matchAll(_2M_ID_CANDIDATE_RE)) {
    if (_2m_isValidId2iam(m[1])) found.add(m[1]);
  }
  return [...found].sort();
}

function _2m_extractPivots(text) {
  const found = new Set();
  for (const m of String(text).matchAll(_2M_PIVOT_RE)) found.add(m[1]);
  return [...found].sort();
}

function _2m_collectMdFiles(rootDir) {
  const out = {};
  const walk = (dir) => {
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      if (_2M_SKIP_DIRS.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (extname(entry.name).toLowerCase() === '.md') {
        const rel = relative(rootDir, full).split(sep).join('/');
        out[rel] = readFileSync(full, 'utf8');
      }
    }
  };
  walk(rootDir);
  return out;
}

/**
 * Parse un fichier Markdown en sections hiérarchiques ancrées (clés pivots + IDs 2IAM)
 * et extrait les lignes d'inventaire pivot présentes dans les tableaux Markdown.
 */
function _2m_parseMarkdownDocument(relPath, content) {
  const lines = String(content ?? '').split(/\r?\n/);
  const docName = basename(relPath, '.md');
  const sections = [];
  const pivotsTrouves = new Map();

  let current = {
    titre: docName,
    niveau: 1,
    ordre: 0,
    lignes: [],
  };

  const flush = () => {
    const body = current.lignes.join('\n').trim();
    const clesPivots = _2m_extractPivots(`${current.titre}\n${body}`);
    const ids2iam = _2m_extractIds(`${current.titre}\n${body}`);
    if (body || clesPivots.length || ids2iam.length) {
      sections.push({
        idSection: `${relPath}#${current.ordre}-${_2m_slugify(current.titre)}`,
        docSource: relPath,
        cheminMd: relPath,
        titre: current.titre,
        niveau: current.niveau,
        ordre: current.ordre,
        resumeIa: body.split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith('|'))?.slice(0, 220) ?? current.titre,
        contenuParagraphe: body,
        clesPivots,
        ids2iam,
      });
    }
  };

  let ordre = 0;
  for (const line of lines) {
    const h = _2M_HEADING_RE.exec(line);
    if (h) {
      flush();
      ordre += 1;
      current = {
        titre: h[2].trim(),
        niveau: h[1].length,
        ordre,
        lignes: [],
      };
      continue;
    }
    current.lignes.push(line);

    // Détection de ligne de tableau Markdown portant une clé pivot en 1re colonne : `| PF-UI-0001 | nature | nom | fichier |`
    if (line.trim().startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map((c) => c.trim().replace(/^`|`$/g, ''));
      if (cells.length >= 2 && /^[A-Z0-9]{2,6}-[A-Z0-9]{2,6}-[0-9]{3,}$/.test(cells[0])) {
        const clePivot = cells[0];
        if (!pivotsTrouves.has(clePivot)) {
          const parts = clePivot.split('-');
          pivotsTrouves.set(clePivot, {
            clePivot,
            codeElement: parts[1] ?? 'GEN',
            ongletXlsx: docName.length >= 2 ? docName : 'Inventaire_3D',
            nature: cells[1] && cells[1].length >= 2 ? cells[1] : 'objet',
            nomObjet: cells[2] && cells[2].length >= 1 ? cells[2] : clePivot,
            fichierSource: cells[3] && cells[3].length >= 2 ? cells[3] : relPath,
            docArchiRef: `${relPath}#${current.ordre}`,
          });
        }
      }
    }
  }
  flush();

  // Toute clé pivot citée dans un paragraphe mais absente d'un tableau est aussi recensée proprement.
  for (const sec of sections) {
    for (const clePivot of sec.clesPivots) {
      if (!pivotsTrouves.has(clePivot)) {
        const parts = clePivot.split('-');
        pivotsTrouves.set(clePivot, {
          clePivot,
          codeElement: parts[1] ?? 'GEN',
          ongletXlsx: docName.length >= 2 ? docName : 'Inventaire_3D',
          nature: 'section_doc',
          nomObjet: sec.titre,
          fichierSource: relPath,
          docArchiRef: sec.idSection,
        });
      }
    }
  }

  return { sections, pivots: [...pivotsTrouves.values()] };
}

/**
 * Indexe toute une arborescence `.md` (sur disque via `racineDir` ou en mémoire via `fichiersMd`)
 * et retourne la liste normalisée des sections ancrées et des clés pivots découvertes.
 * @param {{ racineDir?: string | null, fichiersMd?: Record<string, string> | null }} spec
 */
export function _2m_indexMarkdown3d({ racineDir = null, fichiersMd = null } = {}) {
  const map = fichiersMd
    ? Object.fromEntries(Object.entries(fichiersMd).map(([k, v]) => [String(k), String(v)]))
    : racineDir
      ? _2m_collectMdFiles(racineDir)
      : {};

  const sections = [];
  const pivotsByKey = new Map();

  for (const rel of Object.keys(map).sort()) {
    const parsed = _2m_parseMarkdownDocument(rel, map[rel]);
    sections.push(...parsed.sections);
    for (const p of parsed.pivots) {
      if (!pivotsByKey.has(p.clePivot)) pivotsByKey.set(p.clePivot, p);
    }
  }

  const pivots = [...pivotsByKey.values()].sort((a, b) => (a.clePivot < b.clePivot ? -1 : a.clePivot > b.clePivot ? 1 : 0));
  return Object.freeze({
    nbFichiers: Object.keys(map).length,
    sections: Object.freeze(sections),
    pivots: Object.freeze(pivots),
  });
}
