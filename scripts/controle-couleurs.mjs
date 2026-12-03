// Contrôle des couleurs : une couleur de sens (signal, niveau de jauge, section, calendrier) se règle dans Réglages ›
// Paramètres du site › Couleurs, et le site la lit par ses jetons de style (variables CSS). Une couleur écrite en dur
// (#rrggbb, rgb(), hsl()) hors d'une définition de jeton échappe au réglage.
//   npm run controle:couleurs                 liste les couleurs écrites en dur hors des jetons
//   npm run controle:couleurs -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:couleurs -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
//   npm run controle:couleurs -- --palette    réécrit web/src/app/core/palette.ts d'après la palette du site
//                                             (web/src/styles/fondations/_palette.scss) ; --verifier échoue s'ils divergent
// Ne sont pas comptées : une ligne qui définit un jeton (`--nom: …`), les fichiers de jetons (palettes d'origine) et
// les commentaires.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-couleurs-plafond.json');
/** Fichiers de jetons : les palettes d'origine du site, du thème et des styles du calendrier. */
export const FICHIERS_DE_JETONS = [
  /\/_tokens\.scss$/, /\/_app-tokens\.scss$/, /\/_semantics\.scss$/, /\/_palette\.scss$/, /\/_contrat\.scss$/,
  /^web\/src\/app\/navigation\/navigation-couleurs\.ts$/, /^web\/src\/app\/core\/palette\.ts$/,
  /^web\/src\/app\/core\/seuils\.ts$/, /^web\/src\/app\/calendar\/presentation\/calendar-design\.ts$/,
];
const MOTIF = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b|\b(?:rgba?|hsla?)\(/g;
const JETON = /^\s*--[\w-]+\s*:/;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Les couleurs écrites en dur hors des définitions de jetons, dans les sources du site. */
export function releveCouleurs() {
  const files = walk(path.join(root, 'web/src')).filter((f) => /\.(ts|scss|css|html)$/.test(f) && !f.endsWith('.spec.ts'));
  const out = [];
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (FICHIERS_DE_JETONS.some((re) => re.test(rel))) continue;
    let commentaire = false;
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const t = line.trim();
      if (commentaire) { if (t.includes('*/')) commentaire = false; return; }
      if (t.startsWith('/*') && !t.includes('*/')) { commentaire = true; return; }
      if (/^(\/\/|\*|\/\*|<!--)/.test(t) || JETON.test(line)) return;
      // Une ancre ou un identifiant (`#main`, `#e2e`) n'est pas une couleur : seuls les motifs hexadécimaux comptent.
      for (const m of line.matchAll(MOTIF)) {
        if (m[0].startsWith('#') && !/[0-9]/.test(m[0]) && !/^#(?:[a-fA-F]{3}|[a-fA-F]{6})$/.test(m[0])) continue;
        if (m[0].startsWith('#') && /[\w-]/.test(line[m.index - 1] ?? '')) continue;
        out.push({ fichier: rel, ligne: i + 1, couleur: m[0].replace('(', ''), code: t.slice(0, 160) });
      }
    });
  }
  return out;
}

export const PALETTE_SCSS = path.join(root, 'web/src/styles/fondations/_palette.scss');
export const PALETTE_TS = path.join(root, 'web/src/app/core/palette.ts');
const h2 = (n) => Math.round(n).toString(16).padStart(2, '0');

/** Les couleurs de la palette du site, dans l'ordre du fichier : nom, valeur, famille, « #rrggbb » et opacité (« aa » ou rien). */
export function lirePalette(scss = fs.existsSync(PALETTE_SCSS) ? fs.readFileSync(PALETTE_SCSS, 'utf8') : '') {
  const out = [];
  let famille = '';
  for (const line of scss.split('\n')) {
    const f = /^\s*\/\*\s*(.+?)\s*\*\/\s*$/.exec(line);
    if (f) { famille = f[1]; continue; }
    const m = /^\s*--(palette-[a-z0-9-]+)\s*:\s*([^;]+);/.exec(line);
    if (!m) continue;
    const v = m[2].trim();
    let hex, alpha = '';
    if (v.startsWith('#')) { hex = v.slice(0, 7).toLowerCase(); alpha = v.length === 9 ? v.slice(7).toLowerCase() : ''; }
    else {
      const [r, g, b, a] = /^rgb\((.*)\)$/.exec(v)[1].split(/[\s/]+/).filter(Boolean).map(Number);
      hex = '#' + [r, g, b].map(h2).join('');
      alpha = a === undefined || a >= 1 ? '' : h2(a * 255);
    }
    out.push({ nom: m[1], valeur: v, famille, hex, alpha });
  }
  return out;
}

/** Le fichier web/src/app/core/palette.ts tiré de la palette du site. */
export function paletteTs(palette = lirePalette()) {
  return `// Généré par \`npm run controle:couleurs -- --palette\` d'après web/src/styles/fondations/_palette.scss : ne pas modifier.
/** Une couleur de la palette du site : son jeton (sans « -- »), sa famille, « #rrggbb » et son opacité (« aa » ou rien). */
export interface CouleurDePalette { nom: string; famille: string; hex: string; alpha: string }

/** La palette du site, réglable couleur par couleur (Réglages › Paramètres du site › Palette du site). */
export const PALETTE_DU_SITE: readonly CouleurDePalette[] = [
${palette.map((p) => `  { nom: '${p.nom}', famille: '${p.famille}', hex: '${p.hex}', alpha: '${p.alpha}' },`).join('\n')}
];
`;
}

export const plafond = () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).couleursEnDur;

export function verifier(releve = releveCouleurs()) {
  const max = plafond();
  const out = releve.length > max
    ? [`${releve.length} couleurs écrites en dur hors des jetons, plus que le plafond (${max}). Utilise un jeton (var(--…)) ; une couleur de sens se règle dans Réglages › Paramètres du site › Couleurs.`]
    : [];
  if (!fs.existsSync(PALETTE_TS) || fs.readFileSync(PALETTE_TS, 'utf8') !== paletteTs()) {
    out.push('web/src/app/core/palette.ts ne suit pas la palette du site : lance npm run controle:couleurs -- --palette.');
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveCouleurs();
  const max = fs.existsSync(PLAFOND_PATH) ? plafond() : Infinity;
  console.log(`Contrôle des couleurs : ${releve.length} couleur(s) écrite(s) en dur hors des jetons (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) {
    const parFichier = {};
    for (const r of releve) parFichier[r.fichier] = (parFichier[r.fichier] ?? 0) + 1;
    for (const [f, n] of Object.entries(parFichier).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${f}`);
  }
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ couleursEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  if (process.argv.includes('--palette')) {
    fs.writeFileSync(PALETTE_TS, paletteTs());
    console.log(`Palette du site : ${lirePalette().length} couleurs écrites dans web/src/app/core/palette.ts.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
