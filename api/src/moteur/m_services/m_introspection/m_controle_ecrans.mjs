// Contrôle des calculs à l'écran : chaque chiffre que le site affiche (montant, %, heures) est-il lu tel quel,
// tiré du registre des calculs, ou calculé par l'écran lui-même ?
//
// Lecture seule des sources du site (web/src/app, hors tests). Pour chaque affichage passé à un format de chiffre
// (cents, signedCents, pct, euros, hours, plannedTotal, figureValue), ou suivi d'un « % » / « € » écrit à la main,
// le contrôle range la valeur affichée :
//   - « registre » : une évaluation du registre des calculs (figureValue, `evaluation.value`), ou un calcul du
//     registre que le site évalue lui-même (`calcul('<clé>', …)` de core/calculs-du-site.ts) ;
//   - « brut » : un champ fourni par le serveur, affiché sans calcul (chemin simple, signal, ou fonction de l'écran
//     qui ne fait aucune opération sur un montant) ;
//   - « calcul » : une opération faite par l'écran (+ - * / sur un montant, Math., reduce), dans le gabarit ou dans
//     la fonction / le computed qui fournit la valeur.
// Le rapport est tiré des sources à la demande (Réglages › Calculs de base) ; `npm run controle:calculs` l'affiche
// et, avec --verifier, échoue si les calculs à l'écran dépassent le plafond (scripts/controle-calculs-plafond.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dictionnaireDesChamps } from '../../m_reglages/m_champs.mjs';
import { manifestSection, webAppDir } from '../m_manifeste.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..');
export const APP_DIR = path.join(root, 'web/src/app');

/** Formats de chiffre du site (web/src/app/core/format.ts). */
export const NUMBER_PIPES = ['cents', 'signedCents', 'pct', 'euros', 'hours', 'plannedTotal', 'figureValue'];
const PIPE_RE = new RegExp(String.raw`(?<!\|)\|\s*(${NUMBER_PIPES.join('|')})\b`, 'g');

/** Mots qui désignent une grandeur chiffrée : une opération sur l'un d'eux est un calcul. */
const AMOUNT_WORD = /cents|amount|montant|solde|balance|total|pct|percent|ratio|hours|heures|share|budget|price|cost|value|sum/i;

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

/** Remplace le contenu des chaînes par des espaces (les positions restent justes). */
export function blankStrings(text) {
  return text.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, (s) => s[0] + ' '.repeat(s.length - 2) + s[0]);
}

/** Expressions des gabarits : interpolations {{ … }} et liaisons [x]="…", avec leur position. */
export function templateExpressions(template) {
  const out = [];
  for (const m of template.matchAll(/\{\{([\s\S]*?)\}\}/g)) out.push({ text: m[1], index: m.index });
  for (const m of template.matchAll(/\[[\w.\-]+\]="([^"]*)"/g)) out.push({ text: m[1], index: m.index });
  return out;
}

/** La valeur passée à chaque format de chiffre d'une expression (le pipe a la priorité la plus basse). */
export function pipedOperands(expression) {
  const blank = blankStrings(expression);
  const out = [];
  for (const m of blank.matchAll(PIPE_RE)) {
    let depth = 0;
    let start = 0;
    for (let i = m.index - 1; i >= 0; i -= 1) {
      const c = blank[i];
      if (c === ')' || c === ']') depth += 1;
      else if (c === '(' || c === '[') {
        if (depth === 0) { start = i + 1; break; }
        depth -= 1;
      } else if (depth === 0 && c === '|' && blank[i - 1] !== '|' && blank[i + 1] !== '|') { start = i + 1; break; }
    }
    out.push({ pipe: m[1], operand: expression.slice(start, m.index).trim() });
  }
  return out;
}

/** Une opération sur une grandeur chiffrée (hors chaînes, flèches, incréments et comparaisons). */
export function hasAmountArithmetic(code) {
  const c = blankStrings(code).replace(/`[^`]*`/g, '``').replace(/\/\/[^\n]*/g, '');
  if (/\.reduce\s*\(|\bMath\.(round|floor|ceil|abs|max|min)\s*\(/.test(c)) return true;
  const op = /([\w$.)\]?!]+)\s*([-+*/%])(?![-+=>/*])\s*([\w$(.]+)/g;
  for (const m of c.matchAll(op)) {
    const before = c[m.index - 1];
    if (before === '=' || (m[2] === '-' && /^\d/.test(m[3]) && /[=(,:?]\s*$/.test(c.slice(0, m.index)))) continue;
    if (AMOUNT_WORD.test(m[1]) || AMOUNT_WORD.test(m[3])) return true;
  }
  return false;
}

/** Texte entre la parenthèse / l'accolade ouvrante à `open` et sa fermante. */
function balanced(text, open) {
  const pairs = { '(': ')', '{': '}' };
  const close = pairs[text[open]];
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === text[open]) depth += 1;
    else if (text[i] === close && --depth === 0) return text.slice(open, i + 1);
  }
  return text.slice(open);
}

/** Définition d'un membre de la classe (computed, signal, input, méthode, accesseur) dans le code du composant. */
export function memberDefinition(code, name) {
  const blank = blankStrings(code);
  const field = new RegExp(String.raw`(?:^|[\s;])(?:protected |private |public |readonly |static )*${name}\s*(?::[^=;\n]+)?=\s*`, 'm').exec(blank);
  if (field) {
    const at = field.index + field[0].length;
    const rest = blank.slice(at);
    const kind = /^(computed|signal|input|input\.required|model|linkedSignal|toSignal|viewChild|inject)\b/.exec(rest)?.[1] ?? 'champ';
    const paren = rest.search(/[({]/);
    const body = kind === 'champ' ? code.slice(at, at + (rest.indexOf(';') >= 0 ? rest.indexOf(';') : 200)) : code.slice(at, at + paren) + balanced(code.slice(at), paren);
    return { kind, body };
  }
  const method = new RegExp(String.raw`(?:^|\n)\s*(?:protected |private |public |static |get )*${name}\s*\([^)]*\)\s*(?::[^{;]+)?\{`, 'm').exec(blank);
  if (method) {
    const brace = method.index + method[0].length - 1;
    return { kind: 'méthode', body: balanced(code, brace) };
  }
  return null;
}

const SIMPLE_PATH = /^[\w$]+(?:\(\))?(?:(?:\?\.|\.|!\.)[\w$]+(?:\(\))?|!|\[[^\]]+\])*!?$/;

/** Range une valeur affichée : registre, brut ou calcul, avec le champ lu et la raison. */
export function classifyOperand(operand, pipe, code) {
  let o = operand.trim();
  while (/^\(.*\)$/.test(o) && balanced(o, 0) === o) o = o.slice(1, -1).trim();
  o = o.replace(/\s*\?\?\s*(?:null|0|undefined)$/, '').replace(/!$/, '').trim();
  if (pipe === 'figureValue' || /\bevaluation\??\.value\b|\bfigure\??\.value\b/.test(o)) return { kind: 'registre', field: null, reason: 'Évaluation du registre' };
  const blank = blankStrings(o);
  const operators = blank.replace(/=>|\?\?|\?\.|!\.|\(\s*-\d+\s*\)/g, '').replace(/(^|[(,:?])\s*-(?=[\w$(])/g, '$1');
  if (hasAmountArithmetic(o) || /[-+*/]/.test(operators)) {
    return { kind: 'calcul', field: null, reason: 'Opération dans le gabarit' };
  }
  const conditional = blank.includes('?') && /\?[^.?]/.test(blank.replace(/\?\.|\?\?/g, ''));
  if (conditional) return { kind: 'brut', field: lastSegment(o), reason: 'Valeur choisie par une condition' };
  if (SIMPLE_PATH.test(o)) {
    const rootCall = /^([\w$]+)\(\)$/.exec(o);
    if (rootCall) return fromMember(rootCall[1], code);
    const delegatedCall = /^(?:ctrl|relais)\.([\w$]+)\(\)$/.exec(o);
    if (delegatedCall) return fromMember(delegatedCall[1], code);
    return { kind: 'brut', field: lastSegment(o), reason: 'Champ lu tel quel' };
  }
  const call = /^(?:(?:ctrl|relais)\.)?([\w$]+)\(/.exec(o);
  if (call) return fromMember(call[1], code);
  return { kind: 'brut', field: lastSegment(o), reason: 'Valeur lue telle quelle' };
}

function fromMember(name, code) {
  const def = memberDefinition(code, name);
  if (!def) return { kind: 'brut', field: name, reason: 'Fonction partagée du site' };
  if (['signal', 'input', 'input.required', 'model', 'toSignal'].includes(def.kind)) return { kind: 'brut', field: name, reason: 'Valeur reçue telle quelle' };
  // Un calcul du registre évalué par le site (core/calculs-du-site.ts) : même formule que le grand noyau, réglable.
  if (/\bcalcul\(\s*'[\w.]+'/.test(def.body) && !hasAmountArithmetic(def.body.replace(/\bcalcul\(\s*'[\w.]+'/g, 'calcul('))) return { kind: 'registre', field: name, reason: 'Calcul du registre évalué par le site' };
  if (hasAmountArithmetic(def.body)) return { kind: 'calcul', field: name, reason: def.kind === 'computed' ? `Calculé dans le computed ${name}` : `Calculé dans ${name}()` };
  return { kind: 'brut', field: name, reason: `Lu par ${name}()` };
}

function lastSegment(o) {
  const parts = o.replace(/\(\)/g, '').split(/\?\.|!\.|\./).map((s) => s.replace(/[!\]\[]/g, '').trim()).filter(Boolean);
  const last = parts[parts.length - 1] ?? o;
  return /^[\w$]+$/.test(last) ? last : null;
}

/** Les composants d'un fichier : nom de la classe, gabarit (en ligne ou templateUrl) et code. */
export function componentsOf(file, text) {
  const out = [];
  for (const m of text.matchAll(/@Component\(\{([\s\S]*?)\}\)\s*export class (\w+)/g)) {
    const meta = m[1];
    let template = '';
    let templateFile = null;
    const inline = /template:\s*`/.exec(meta);
    if (inline) {
      const start = m.index + '@Component({'.length + inline.index + inline[0].length;
      template = text.slice(start, text.indexOf('`', start));
    }
    const url = /templateUrl:\s*'([^']+)'/.exec(meta);
    if (url) {
      templateFile = path.join(path.dirname(file), url[1]);
      template = fs.existsSync(templateFile) ? fs.readFileSync(templateFile, 'utf8') : '';
    }
    const imports = /imports:\s*\[([\s\S]*?)\]/.exec(meta)?.[1].match(/\b[A-Z]\w+/g) ?? [];
    out.push({ name: m[2], template, templateFile, imports });
  }
  return out;
}

/**
 * Titres des pages tirés des déclarations d'écrans : une ligne qui charge la classe (`m.Classe`, ou une constante qui
 * la charge) et porte un titre (`title:`, `titre:`, `label:`, ou le titre d'un `subpage(…)`), sinon le dernier titre
 * des lignes qui précèdent dans le même bloc.
 */
export function routeTitles(files) {
  const titles = new Map();
  const TITLE = /(?:title|titre|label):\s*'([^']+)'|subpage\('[^']*',\s*[^,]+,\s*'[^']*',\s*'([^']+)'/g;
  const clean = (t) => t.replace(/\s*(?:·|—|-)\s*(?:RJS Forecast|Noyau)$/, '');
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    const lines = text.split('\n');
    const aliases = new Map([...text.matchAll(/const (\w+) = \(\) => import\([^)]*\)\.then\(\(?m\)? => m\.(\w+)\)/g)].map((m) => [m[1], m[2]]));
    lines.forEach((line, i) => {
      const loaded = [...line.matchAll(/\(?m\)?\s*=>\s*m\.(\w+)\b/g)].map((m) => m[1]);
      for (const [alias, cls] of aliases) if (new RegExp(String.raw`[:,]\s*${alias}\b`).test(line)) loaded.push(cls);
      for (const cls of loaded) {
        if (titles.has(cls)) continue;
        let found = [...line.matchAll(TITLE)].map((m) => m[1] ?? m[2])[0];
        for (let j = i - 1; !found && j >= Math.max(0, i - 12); j -= 1) {
          if (/^\s*[\]}]\s*[,;]?\s*$/.test(lines[j]) || /\(?m\)?\s*=>\s*m\./.test(lines[j])) break;
          found = [...lines[j].matchAll(TITLE)].map((m) => m[1] ?? m[2]).at(-1);
        }
        if (found) titles.set(cls, clean(found));
      }
    });
  }
  return titles;
}

/** Interpolation sans format suivie d'un symbole d'unité écrit dans le gabarit. */
const UNFORMATTED = /\{\{([^}|]+)\}\}\s*(?:&nbsp;|\u00a0|\u202f)?\s*[%€]/g;

/** Résout un symbole importé (héritage `extends` ou composition `inject(LocalController|Relais)`) vers son code source. */
function resolveInheritedCode(file, text, depth = 0) {
  if (depth > 3) return '';
  const targets = new Set();
  const ext = /export\s+(?:abstract\s+)?class\s+\w+\s+extends\s+(\w+)/.exec(text);
  if (ext) targets.add(ext[1]);
  for (const inj of text.matchAll(/\binject\(\s*([A-Z]\w*(?:Controller|Relais))\s*\)/g)) targets.add(inj[1]);
  if (!targets.size) return '';
  const findSpec = (src, sym) => {
    for (const im of src.matchAll(/(?:import|export)\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
      const names = im[1].split(',').map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop());
      if (names.includes(sym)) return im[2];
    }
    return null;
  };
  const chunks = [];
  for (const base of targets) {
    let curFile = file;
    let curSrc = text;
    for (let hop = 0; hop < 3; hop += 1) {
      const spec = findSpec(curSrc, base);
      if (!spec || !spec.startsWith('.')) break;
      const raw = path.resolve(path.dirname(curFile), spec);
      const nextFile = [raw + '.ts', path.join(raw, 'index.ts'), raw].find((c) => c.endsWith('.ts') && fs.existsSync(c));
      if (!nextFile) break;
      const nextSrc = fs.readFileSync(nextFile, 'utf8');
      if (new RegExp(`export\\s+(?:abstract\\s+)?class\\s+${base}\\b`).test(nextSrc)) {
        chunks.push(nextSrc);
        const nested = resolveInheritedCode(nextFile, nextSrc, depth + 1);
        if (nested) chunks.push(nested);
        break;
      }
      curFile = nextFile;
      curSrc = nextSrc;
    }
  }
  return chunks.join('\n');
}

/** Le rapport complet : par écran (composant), par champ brut, et les totaux. */
export function scan(appDir, { fresh = false } = {}) {
  if (appDir === undefined) {
    const fromManifest = manifestSection('controleEcrans', { fresh });
    if (fromManifest) return fromManifest;
  }
  const dir = appDir ?? webAppDir();
  if (!fs.existsSync(dir)) return null;
  const files = walk(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
  const titles = routeTitles(files);
  const ecrans = [];
  const champs = new Map();
  const components = files.flatMap((file) => {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('@Component')) return [];
    const inherited = resolveInheritedCode(file, text);
    const fullText = inherited ? `${text}\n${inherited}` : text;
    return componentsOf(file, text).map((comp) => ({ ...comp, file, text: fullText }));
  });
  const parents = new Map();
  for (const c of components) for (const child of c.imports) parents.set(child, [...(parents.get(child) ?? []), c.name]);
  /** Titre de la page, ou de la page qui contient le bloc (deux niveaux). */
  const titleOf = (name, depth = 0) => {
    if (titles.has(name)) return titles.get(name);
    if (depth >= 3) return null;
    for (const parent of parents.get(name) ?? []) {
      const t = titleOf(parent, depth + 1);
      if (t) return depth === 0 ? `Bloc de « ${t.replace(/^Bloc de « (.*) »$/, '$1')} »` : t;
    }
    return null;
  };
  for (const comp of components) {
    const { file, text } = comp;
    {
      const rows = [];
      for (const expr of templateExpressions(comp.template)) {
        for (const { pipe, operand } of pipedOperands(expr.text)) {
          if (!operand) continue;
          const c = classifyOperand(operand, pipe, text);
          rows.push({ ...c, pipe, expression: operand.replace(/\s+/g, ' ') });
        }
      }
      // Chiffres affichés sans format du site, suivis d'un « % » ou d'un « € » écrit à la main.
      for (const m of comp.template.matchAll(UNFORMATTED)) {
        const c = classifyOperand(m[1], null, text);
        rows.push({ ...c, pipe: null, expression: m[1].trim().replace(/\s+/g, ' ') });
      }
      if (!rows.length) continue;
      const rel = path.relative(path.join(dir, '..', '..', '..'), comp.templateFile ?? file).split(path.sep).join('/');
      const count = (k) => rows.filter((r) => r.kind === k).length;
      const ecran = {
        composant: comp.name,
        titre: titleOf(comp.name),
        fichier: rel,
        affichages: rows.length,
        registre: count('registre'),
        bruts: count('brut'),
        calculs: count('calcul'),
        sansFormat: rows.filter((r) => r.pipe === null).length,
        conformite: Math.round(((rows.length - count('calcul')) / rows.length) * 1000) / 10,
        detailCalculs: rows.filter((r) => r.kind === 'calcul').map(({ expression, reason, pipe }) => ({ expression, raison: reason, format: pipe })),
        detailSansFormat: rows.filter((r) => r.pipe === null).map((r) => r.expression),
      };
      ecrans.push(ecran);
      for (const r of rows.filter((x) => x.kind === 'brut' && x.field)) {
        const entry = champs.get(r.field) ?? { champ: r.field, occurrences: 0, ecrans: new Set() };
        entry.occurrences += 1;
        entry.ecrans.add(comp.name);
        champs.set(r.field, entry);
      }
    }
  }
  ecrans.sort((a, b) => a.conformite - b.conformite || b.calculs - a.calculs || a.composant.localeCompare(b.composant));
  const affichages = ecrans.reduce((n, e) => n + e.affichages, 0);
  const calculs = ecrans.reduce((n, e) => n + e.calculs, 0);
  const registre = ecrans.reduce((n, e) => n + e.registre, 0);
  const listeChamps = [...champs.values()]
    .map((c) => ({ champ: c.champ, occurrences: c.occurrences, ecrans: [...c.ecrans].sort() }))
    .sort((a, b) => b.occurrences - a.occurrences || a.champ.localeCompare(b.champ));
  const dictionnaire = dictionnaireDesChamps(listeChamps, { webDir: dir });
  // Chiffres dont la source est nommée : une évaluation du registre, ou un champ du dictionnaire dont la source est connue.
  const nommes = registre + dictionnaire.champs.filter((c) => c.nom && c.nature !== 'inconnue').reduce((n, c) => n + c.occurrences, 0);
  return {
    formats: NUMBER_PIPES,
    totaux: {
      ecrans: ecrans.length,
      ecransConformes: ecrans.filter((e) => e.calculs === 0).length,
      affichages,
      registre,
      bruts: ecrans.reduce((n, e) => n + e.bruts, 0),
      calculs,
      sansFormat: ecrans.reduce((n, e) => n + e.sansFormat, 0),
      conformite: affichages ? Math.round(((affichages - calculs) / affichages) * 1000) / 10 : 100,
      champs: champs.size,
      nommes,
      couverture: affichages ? Math.round((nommes / affichages) * 1000) / 10 : 100,
      champsSansNom: dictionnaire.totaux.sansNom,
      champsSansSource: dictionnaire.totaux.sansSource,
      parNature: dictionnaire.totaux.parNature,
    },
    ecrans,
    champs: dictionnaire.champs,
  };
}
