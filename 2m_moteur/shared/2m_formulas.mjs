// MOTEUR 2IAM (2M4) — Langage de formules réglables (Partie I · Général) : analyse et évaluation pures sans eval().
// Propagation stricte des valeurs inconnues (null), division par zéro -> null, comparaisons -> 1 ou 0.

export const _2M_FORMULA_MAX_LENGTH = 4096;
export const _2M_FORMULA_MAX_DEPTH = 64;

const _2M_FORMULA_FNS = Object.freeze({
  min: { arity: [1, 20], apply: (...a) => Math.min(...a) },
  max: { arity: [1, 20], apply: (...a) => Math.max(...a) },
  abs: { arity: [1, 1], apply: (x) => Math.abs(x) },
  round: { arity: [1, 2], apply: (x, n = 0) => Math.floor(x * 10 ** n + 0.5) / 10 ** n },
  roundUp: { arity: [1, 1], apply: (x) => Math.ceil(x) },
  roundDown: { arity: [1, 1], apply: (x) => Math.floor(x) },
  power: { arity: [2, 2], apply: (x, n) => x ** n },
  percent: { arity: [2, 2], apply: (part, total) => (total === 0 ? null : (part / total) * 100) },
  unknown: { arity: [0, 0], apply: () => null },
  if: { arity: [3, 3] },
  ifUnknown: { arity: [2, 2] },
});

export const _2M_FORMULA_FUNCTIONS = Object.freeze(Object.keys(_2M_FORMULA_FNS));

const _2M_COMPARISONS = new Set(['>', '<', '>=', '<=', '==', '!=']);
const _2M_TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*)|(>=|<=|==|!=|[-+*/(),<>]))/y;

export class _2M_FormulaError extends Error {
  constructor(reason, details = {}) {
    super(`${reason} ${JSON.stringify(details)}`);
    this.name = '_2M_FormulaError';
    this.reason = reason;
    this.details = details;
  }
}

function _2m_tokenize(source) {
  const tokens = [];
  for (let at = 0; at < source.length;) {
    _2M_TOKEN.lastIndex = at;
    const m = _2M_TOKEN.exec(source);
    if (!m) {
      if (!source.slice(at).trim()) break;
      throw new _2M_FormulaError('formula.character', { position: at + 1, found: source.slice(at).trim()[0] });
    }
    at = _2M_TOKEN.lastIndex;
    if (m[1]) tokens.push({ type: 'number', value: Number(m[1]) });
    else if (m[2]) tokens.push({ type: 'name', value: m[2] });
    else tokens.push({ type: 'sign', value: m[3] });
  }
  return tokens;
}

/** Analyse une formule en AST sûr. */
export function _2m_parseFormula(source) {
  if (typeof source !== 'string' || !source.trim()) throw new _2M_FormulaError('formula.empty');
  if (source.length > _2M_FORMULA_MAX_LENGTH) throw new _2M_FormulaError('formula.length', { max: _2M_FORMULA_MAX_LENGTH });
  const tokens = _2m_tokenize(source);
  let at = 0;
  let depth = 0;
  const next = () => tokens[at]?.value;
  const nextIsSign = (...signs) => tokens[at]?.type === 'sign' && signs.includes(tokens[at].value);
  const expect = (sign) => {
    if (!nextIsSign(sign)) throw new _2M_FormulaError('formula.expected', { expected: sign, found: next() ?? '' });
    at += 1;
  };
  const deeper = (parse) => {
    depth += 1;
    if (depth > _2M_FORMULA_MAX_DEPTH) throw new _2M_FormulaError('formula.depth', { max: _2M_FORMULA_MAX_DEPTH });
    try { return parse(); } finally { depth -= 1; }
  };
  const chain = (operand, ...signs) => () => {
    let node = operand();
    while (nextIsSign(...signs)) {
      const operator = tokens[at].value;
      at += 1;
      node = { type: 'operation', operator, left: node, right: operand() };
    }
    return node;
  };

  const operand = () => {
    const token = tokens[at];
    if (!token) throw new _2M_FormulaError('formula.incomplete');
    if (nextIsSign('-')) return deeper(() => { at += 1; return { type: 'minus', value: operand() }; });
    if (nextIsSign('(')) {
      at += 1;
      const inside = expression();
      expect(')');
      return inside;
    }
    at += 1;
    if (token.type === 'number') return { type: 'number', value: token.value };
    if (token.type === 'sign') throw new _2M_FormulaError('formula.unexpected', { found: token.value });
    return nextIsSign('(') ? call(token.value) : { type: 'input', name: token.value };
  };

  const call = (name) => {
    if (!Object.hasOwn(_2M_FORMULA_FNS, name)) {
      throw new _2M_FormulaError('formula.function', { name, functions: _2M_FORMULA_FUNCTIONS.join(', ') });
    }
    expect('(');
    const args = [];
    if (!nextIsSign(')')) {
      args.push(expression());
      while (nextIsSign(',')) { at += 1; args.push(expression()); }
    }
    expect(')');
    const [min, max] = _2M_FORMULA_FNS[name].arity;
    if (args.length < min || args.length > max) throw new _2M_FormulaError('formula.arguments', { name });
    return { type: 'call', name, args };
  };

  const products = chain(operand, '*', '/');
  const sums = chain(products, '+', '-');
  const comparisons = chain(sums, ..._2M_COMPARISONS);
  const expression = () => deeper(comparisons);

  const tree = expression();
  if (at < tokens.length) throw new _2M_FormulaError('formula.unexpected', { found: next() });
  return tree;
}

/** Retourne les noms des variables d'entrée lues par la formule. */
export function _2m_inputsOf(tree, names = new Set()) {
  if (tree.type === 'input') names.add(tree.name);
  if (tree.type === 'minus') _2m_inputsOf(tree.value, names);
  if (tree.type === 'operation') { _2m_inputsOf(tree.left, names); _2m_inputsOf(tree.right, names); }
  if (tree.type === 'call') tree.args.forEach((arg) => _2m_inputsOf(arg, names));
  return names;
}

const _2M_OPERATIONS = Object.freeze({
  '+': (a, b) => a + b,
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => (b === 0 ? null : a / b),
  '>': (a, b) => Number(a > b),
  '<': (a, b) => Number(a < b),
  '>=': (a, b) => Number(a >= b),
  '<=': (a, b) => Number(a <= b),
  '==': (a, b) => Number(a === b),
  '!=': (a, b) => Number(a !== b),
});

/** Évalue un AST de formule de façon pure. */
export function _2m_evaluate(tree, valueOf) {
  const val = (node) => _2m_evaluate(node, valueOf);
  switch (tree.type) {
    case 'number': return tree.value;
    case 'input': return valueOf(tree.name) ?? null;
    case 'minus': {
      const v = val(tree.value);
      return v === null ? null : -v;
    }
    case 'operation': {
      const [a, b] = [val(tree.left), val(tree.right)];
      return a === null || b === null ? null : _2M_OPERATIONS[tree.operator](a, b);
    }
    default: {
      if (tree.name === 'if') {
        const cond = val(tree.args[0]);
        return cond === null ? null : val(cond ? tree.args[1] : tree.args[2]);
      }
      if (tree.name === 'ifUnknown') return val(tree.args[0]) ?? val(tree.args[1]);
      const args = tree.args.map(val);
      if (args.includes(null)) return null;
      const result = _2M_FORMULA_FNS[tree.name].apply(...args);
      return Number.isFinite(result) ? result : null;
    }
  }
}
