// MOTEUR 2IAM (2M7) — Parseur et réécrivain d'attributs de code hôte (100 % agnostique, zéro mot hôte).
// Reconnaît sans ambiguïté les séquences `1..N` et les identifiants 2IAM complets dans :
//   1) Attributs HTML standards `data-2iam="42"` / `data-2iam='42'` ;
//   2) Attributs liés entre crochets paramétrables `[<nom>]="42"` / `[<nom>]="'42'"` (profil hôte configurable) ;
//   3) Annotations JS/TS/SQL `@2iam(42)` / `@2iam("42")` / `@2iam('42')` ;
//   4) Propriétés d'objet optionnelles `id2iam: '42'` (activables sur demande).
// Chaque occurrence conserve exactement `prefix`, `value`, `suffix` et ses offsets `[start, end]` pour garantir
// un aller-retour bit-à-bit exact (`dehydrater(hydrater(contenu)) === contenu`).
import { _2m_isValidId2iam } from '../../shared/2m_codec.mjs';

const _2M_SAFE_ATTR_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
const _2M_VALUE_PATTERN = '(?:[0-9]{1,10}|[A-Z0-9]{5}[0-9]{2,10}(?:END|AND[A-Za-z0-9_]+))';

function _2m_escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function _2m_lineColumnAt(content, offset) {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < offset; i += 1) {
    if (content.charCodeAt(i) === 10) {
      line += 1;
      lastNewline = i;
    }
  }
  return { line, column: offset - lastNewline };
}

function _2m_classifyValue(rawValue) {
  if (/^\d+$/.test(rawValue)) {
    const num = Number(rawValue);
    if (num === 0) return { kind: 'sentinel_interdite', seqCode: 0, id2iam: null };
    if (Number.isSafeInteger(num) && num >= 1 && !rawValue.startsWith('0')) {
      return { kind: 'sequence', seqCode: num, id2iam: null };
    }
    return { kind: 'invalide', seqCode: null, id2iam: null };
  }
  if (_2m_isValidId2iam(rawValue)) {
    return { kind: 'id_2iam', seqCode: null, id2iam: rawValue };
  }
  return { kind: 'invalide', seqCode: null, id2iam: null };
}

/**
 * Construit la liste des détecteurs actifs à partir des options de profil syntaxique.
 * @param {{ dataAttributes?: string[], bindAttributes?: string[], includeAnnotations?: boolean, includeObjectProps?: boolean }} [options]
 */
function _2m_buildRules({
  dataAttributes = ['data-2iam'],
  bindAttributes = ['attr2iam'],
  includeAnnotations = true,
  includeObjectProps = false,
} = {}) {
  const rules = [];

  for (const attr of dataAttributes) {
    if (!_2M_SAFE_ATTR_NAME.test(attr)) throw new Error(`Nom d’attribut HTML invalide : « ${attr} ».`);
    const esc = _2m_escapeRegex(attr);
    rules.push({
      syntax: 'html-data',
      attribute: attr,
      regex: new RegExp(`((?<![A-Za-z0-9_-])${esc}\\s*=\\s*(["']))(${_2M_VALUE_PATTERN})(\\2)`, 'g'),
      extract: (m) => ({ prefix: m[1], value: m[3], suffix: m[4] }),
    });
  }

  for (const attr of bindAttributes) {
    if (!_2M_SAFE_ATTR_NAME.test(attr)) throw new Error(`Nom d’attribut entre crochets invalide : « ${attr} ».`);
    const esc = _2m_escapeRegex(attr);
    // Supporte `[attr]="1"`, `[attr]="'1'"`, `[attr]='1'` et `[attr]='"1"'` en préservant exactement les guillemets.
    rules.push({
      syntax: 'bracket-attr',
      attribute: attr,
      regex: new RegExp(`(\\[${esc}\\]\\s*=\\s*(["'])(\\s*(?:'|")?))(${_2M_VALUE_PATTERN})((?:(?:'|")?\\s*)\\2)`, 'g'),
      extract: (m) => ({ prefix: m[1], value: m[4], suffix: m[5] }),
    });
  }

  if (includeAnnotations) {
    rules.push({
      syntax: 'annotation',
      attribute: '@2iam',
      regex: new RegExp(`(@2iam\\(\\s*(["'])?)(${_2M_VALUE_PATTERN})(\\2\\s*\\))`, 'g'),
      extract: (m) => ({ prefix: m[1], value: m[3], suffix: m[4] }),
    });
  }

  if (includeObjectProps) {
    rules.push({
      syntax: 'object-prop',
      attribute: 'id2iam',
      regex: new RegExp(`((?<![A-Za-z0-9_$])id2iam\\s*:\\s*(["']))(${_2M_VALUE_PATTERN})(\\2)`, 'g'),
      extract: (m) => ({ prefix: m[1], value: m[3], suffix: m[4] }),
    });
  }

  return rules;
}

/**
 * Analyse un contenu source et retourne toutes les occurrences 2IAM triées par offset croissant (sans chevauchement).
 * @param {string} content
 * @param {{ dataAttributes?: string[], bindAttributes?: string[], includeAnnotations?: boolean, includeObjectProps?: boolean }} [options]
 */
export function _2m_parseAttributes(content, options = {}) {
  const text = String(content ?? '');
  const rules = _2m_buildRules(options);
  const rawMatches = [];

  for (const rule of rules) {
    for (const match of text.matchAll(rule.regex)) {
      const start = match.index;
      const end = start + match[0].length;
      const { prefix, value, suffix } = rule.extract(match);
      const classified = _2m_classifyValue(value);
      const { line, column } = _2m_lineColumnAt(text, start);
      rawMatches.push(Object.freeze({
        syntax: rule.syntax,
        attribute: rule.attribute,
        start,
        end,
        line,
        column,
        raw: match[0],
        prefix,
        value,
        suffix,
        ...classified,
      }));
    }
  }

  // Tri strict par offset croissant et élimination de tout recouvrement éventuel.
  rawMatches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const tokens = [];
  let cursor = 0;
  for (const tok of rawMatches) {
    if (tok.start < cursor) continue;
    tokens.push(tok);
    cursor = tok.end;
  }
  return Object.freeze(tokens);
}

/**
 * Réécrit un contenu source en remplaçant la valeur de chaque occurrence retenue, en préservant
 * bit-à-bit tout le reste du fichier (guillemets, indentation, fins de ligne, commentaires).
 * @param {string} content
 * @param {readonly ReturnType<typeof _2m_parseAttributes>[number][]} tokens
 * @param {(token: any) => string | number | null | undefined} replacer
 * @returns {{ content: string, replacements: number }}
 */
export function _2m_rewriteAttributes(content, tokens, replacer) {
  if (!tokens.length) return { content, replacements: 0 };
  const chunks = [];
  let cursor = 0;
  let replacements = 0;

  for (const tok of tokens) {
    chunks.push(content.slice(cursor, tok.start));
    const nextValue = replacer(tok);
    if (nextValue === null || nextValue === undefined || String(nextValue) === tok.value) {
      chunks.push(tok.raw);
    } else {
      chunks.push(`${tok.prefix}${String(nextValue)}${tok.suffix}`);
      replacements += 1;
    }
    cursor = tok.end;
  }
  chunks.push(content.slice(cursor));
  return { content: chunks.join(''), replacements };
}
