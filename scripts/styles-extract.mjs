// Feuille d'un composant tirée des feuilles de son hôte : seules les règles qui peuvent s'appliquer à son gabarit.
//
// Un composant sorti d'une page (fenêtre d'une tâche, encadré de personnalisation du calendrier) gardait les feuilles
// entières de la page pour ne pas changer le rendu. Avec l'encapsulation d'Angular, chaque partie d'un sélecteur ne
// vise que les éléments du gabarit du composant : une règle qui nomme une classe absente de ce gabarit ne s'y applique
// jamais. Ce script compile les feuilles de l'hôte et ne garde que les règles dont toutes les classes exigées figurent
// dans le gabarit (les classes sous :not, :is, :where, :has et :host() sont tenues pour facultatives ; ::ng-deep, :host
// seul et @keyframes sont toujours gardés). Le rendu ne change donc pas, et les feuilles de l'hôte restent la seule source.
//
// `ancetres` (les morceaux du calendrier) : le composant tiré n'est pas seul sur la page, une règle peut aussi nommer
// ses ancêtres restés dans l'hôte. Le début du sélecteur passe alors dans :host-context(…), à force égale (une classe
// y est répétée par élément : Angular n'y ajoute pas l'attribut du composant). `ancetres` donne la première classe des
// éléments qui entourent le composant, du plus loin au plus proche (le dernier compte pour `parent > enfant`).
//
//   node scripts/styles-extract.mjs          réécrit les feuilles tirées (EXTRACTS ci-dessous)
//   node scripts/styles-extract.mjs --check  sortie 1 si une feuille tirée n'est plus à jour (CI)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(join(repo, 'web/package.json'));
const sass = req('sass');
const postcss = req('postcss');
const web = (p) => join(repo, 'web/src/app', p);

const CALENDRIER = ['calendar-skin', 'calendar-skin-views', 'calendar-skin-compact', 'calendar-skin-design', 'calendar-skin-effects'].map((f) => `calendar/${f}.scss`);
const COMPOSANT = 'calendar/calendar.component.html';
/** Classes posées par le code (effet choisi, sortie en fondu), absentes des gabarits. */
const POSEES = ['cal-fx-still', 'cal-fx-leaving'];
const morceau = (nom, ...ancetres) => ({ template: `calendar/${nom}.html`, out: `calendar/${nom}.host.scss`, sheets: CALENDRIER, posees: POSEES, ancetres });

export const EXTRACTS = [
  {
    template: 'bpm/projects/project-task-panel.html',
    out: 'bpm/projects/project-task-panel.host.scss',
    sheets: ['bpm/projects/projects.page.scss', 'bpm/projects/project.page.scss'],
  },
  {
    template: 'calendar/calendar-personalization.html',
    out: 'calendar/calendar-personalization.host.scss',
    sheets: CALENDRIER,
  },
  { template: COMPOSANT, out: 'calendar/calendar.component.host.scss', sheets: CALENDRIER, posees: POSEES },
  morceau('calendar-settings', 'calendar'),
  morceau('calendar-toolbar', 'calendar-layout', 'calendar-right-rail'),
  morceau('calendar-agenda', 'calendar-layout', 'calendar-right-rail'),
  morceau('calendar-year-grid', 'calendar-layout', 'calendar-month-wrap', 'calendar-frame'),
  morceau('calendar-month-grid', 'calendar-layout', 'calendar-month-wrap', 'calendar-frame'),
  morceau('calendar-day-peek', 'calendar-layout', 'calendar-month-wrap', 'calendar-frame', 'calendar-year-grid', 'calendar-year-month',
    'calendar-grid-scroll', 'calendar-grid-content', 'calendar-grid', 'calendar-day', 'calendar-year-peek', 'calendar-day-peek'),
];

/** Tous les mots du gabarit : classes statiques, [class.x], chaînes de classes. Large par prudence. */
const words = (html) => new Set(html.match(/[A-Za-z_][\w-]*/g));

/** Retire le contenu des pseudo-classes fonctionnelles (classes facultatives pour la correspondance). */
function stripFunctional(selector) {
  let out = '';
  for (let i = 0; i < selector.length; i++) {
    const m = /^:(not|is|where|has|nth-child|nth-last-child)\(/.exec(selector.slice(i));
    if (!m) { out += selector[i]; continue; }
    let depth = 0, j = i + m[0].length - 1;
    for (; j < selector.length; j++) { if (selector[j] === '(') depth++; else if (selector[j] === ')' && --depth === 0) break; }
    out += ':' + m[1] + '()';
    i = j;
  }
  return out;
}

export const canMatch = (selector, known) => {
  if (/::ng-deep/.test(selector)) return true;
  // :host vise l'hôte du composant (sans classe ni boîte ici) : seules comptent les classes qui suivent.
  const rest = stripFunctional(selector.replace(/:host(-context)?(\([^)]*\))?/g, ''));
  if (!rest.trim()) return true;
  const required = rest.match(/\.(-?[_a-zA-Z][\w-]*)/g) ?? [];
  return required.every((c) => known.has(c.slice(1)));
};

/** Coupe `texte` aux séparateurs situés hors de toute parenthèse et de tout crochet. */
function couper(texte, separateur) {
  const morceaux = [''];
  const entre = [];
  let depth = 0;
  for (let i = 0; i < texte.length; i++) {
    const m = depth === 0 && separateur.exec(texte.slice(i));
    if (m) { entre.push(m[0].trim() || ' '); morceaux.push(''); i += m[0].length - 1; continue; }
    if ('(['.includes(texte[i])) depth++; else if (')]'.includes(texte[i])) depth--;
    morceaux[morceaux.length - 1] += texte[i];
  }
  return { morceaux, entre };
}
const elements = (selecteur) => couper(selecteur.trim(), /^\s*[>+~]\s*|^\s+/);
const classesDe = (element) => (stripFunctional(element).match(/\.(-?[_a-zA-Z][\w-]*)/g) ?? []).map((c) => c.slice(1));
/** Rang du premier élément du sélecteur que le composant peut porter, tous les suivants compris. */
function debutDansLeComposant(morceaux, known) {
  let debut = morceaux.length;
  while (debut > 0 && classesDe(morceaux[debut - 1]).every((c) => known.has(c))) debut--;
  return debut;
}
const dansLesAncetres = (morceaux, ancetres) => morceaux.every((m) => ancetres.includes(classesDe(m)[0]));
const assembler = (morceaux, entre) => morceaux.map((m, i) => (i ? (entre[i - 1] === ' ' ? ' ' : ` ${entre[i - 1]} `) : '') + m).join('');

/**
 * Le même sélecteur vu d'un composant entouré des `ancetres`, ou `null` s'il ne peut rien y viser.
 * `:host .calendar .grille > .jour` devient `:host-context(.calendar.calendar) .grille > .jour` pour la grille.
 */
export function vuDuMorceau(selecteur, known, ancetres) {
  if (/::ng-deep/.test(selecteur)) return null;
  const { morceaux, entre } = elements(selecteur);
  if (morceaux.shift() !== ':host' || !morceaux.length) return null;
  const hote = entre.shift();
  const debut = debutDansLeComposant(morceaux, known);
  if (debut === morceaux.length) return null;
  if (debut === 0) return selecteur;
  // Le premier élément est la racine du calendrier : ses classes viennent en partie du code (design, effet).
  if (!dansLesAncetres(morceaux.slice(1, debut), ancetres)) return null;
  const liaison = entre[debut - 1];
  if (/[+~]/.test(liaison)) return null;
  if (liaison === '>' && classesDe(morceaux[debut - 1])[0] !== ancetres.at(-1)) return null;
  if (hote === '>') throw new Error(`Sélecteur à revoir : ${selecteur}`);
  const vus = morceaux.slice(debut).map((m) => alternatives(m, known, ancetres));
  if (vus.includes(null)) return null;
  const suite = assembler(vus, entre.slice(debut));
  const contexte = assembler(morceaux.slice(0, debut).map((m) => m.replace(/\.[\w-]+/, '$&$&')), entre);
  return `:host-context(${contexte})${liaison === '>' ? ' > ' : ' '}${suite}`;
}

/**
 * `:is(.hôte .jour, .repère)` : une branche qui commence dans l'hôte est ajoutée sans cette partie. La liste d'origine
 * reste : elle ne vise rien de plus, et :is garde ainsi la force de sa branche la plus précise. `null` : aucune branche
 * ne peut viser le composant.
 */
function alternatives(element, known, ancetres) {
  let vise = true;
  const vu = element.replace(/:is\(((?:[^()]|\([^()]*\))*)\)/g, (tout, liste) => {
    const branches = couper(liste, /^\s*,\s*/).morceaux;
    const ajoutees = branches.flatMap((branche) => {
      const { morceaux, entre } = elements(branche);
      const debut = debutDansLeComposant(morceaux, known);
      return debut > 0 && debut < morceaux.length && dansLesAncetres(morceaux.slice(0, debut), ancetres) ? [assembler(morceaux.slice(debut), entre.slice(debut))] : [];
    });
    if (!ajoutees.length && !branches.some((b) => debutDansLeComposant(elements(b).morceaux, known) === 0)) vise = false;
    return ajoutees.length ? `:is(${[liste, ...ajoutees].join(', ')})` : tout;
  });
  return vise ? vu : null;
}

function prune(container, known, ancetres) {
  container.each((node) => {
    if (node.type === 'rule') {
      if (node.parent?.type === 'atrule' && /keyframes$/.test(node.parent.name)) return;
      const kept = ancetres
        ? node.selectors.map((s) => vuDuMorceau(s, known, ancetres)).filter(Boolean)
        : node.selectors.filter((s) => canMatch(s, known));
      if (!kept.length) node.remove(); else node.selectors = kept;
    } else if (node.type === 'atrule' && node.nodes && !/keyframes$|font-face/.test(node.name)) {
      prune(node, known, ancetres);
      if (!node.nodes.length) node.remove();
    }
  });
}

export function extract({ template, out, sheets, posees = [], ancetres }) {
  const known = new Set([...words(readFileSync(web(template), 'utf8')), ...posees]);
  const parts = sheets.map((sheet) => {
    const root = postcss.parse(sass.compile(web(sheet), { style: 'expanded' }).css);
    prune(root, known, ancetres);
    if (ancetres) {
      root.walkComments((c) => c.remove());
      root.walkAtRules('charset', (c) => c.remove());
    }
    root.walkAtRules(/keyframes$/, (k) => { if (ancetres && !root.toString().replace(k.toString(), '').includes(k.params)) k.remove(); });
    return `/* ---- ${sheet.split('/').pop()} ---- */\n${root.toString().trim()}\n`;
  });
  return `// Généré par scripts/styles-extract.mjs à partir des feuilles de l'hôte : ne pas modifier à la main.\n` +
    `// Règles de ${sheets.map((s) => s.split('/').pop()).join(', ')} qui peuvent s'appliquer à ${template.split('/').pop()}.\n` +
    parts.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const e of EXTRACTS) {
    const text = extract(e);
    const path = web(e.out);
    let current = '';
    try { current = readFileSync(path, 'utf8'); } catch { /* absente */ }
    if (current === text) continue;
    if (check) { console.error(`✗ ${relative(repo, path)} n'est plus à jour : node scripts/styles-extract.mjs`); stale++; }
    else { writeFileSync(path, text); console.log(`✓ ${relative(repo, path)} (${Buffer.byteLength(text)} octets)`); }
  }
  if (check) { if (stale) process.exit(1); console.log('✓ Feuilles tirées des hôtes à jour.'); }
}
