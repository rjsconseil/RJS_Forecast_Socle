// MOTEUR DE FINANCEMENT — Langage de formule (organe F4 Calculs) : analyse et évaluation pures, sans eval().
// Une valeur inconnue (null) se propage : elle n'est jamais remplacée par zéro, sauf par `ifUnknown(x, 0)`.
// Une comparaison vaut 1 ou 0 ; une division par zéro donne une valeur inconnue.

export const F_FORMULA_MAX_LENGTH = 4096;
export const F_FORMULA_MAX_DEPTH = 64;

const F_FUNCTIONS = Object.freeze({
  min: { arity: [1, 20], apply: (...a) => Math.min(...a) },
  max: { arity: [1, 20], apply: (...a) => Math.max(...a) },
  abs: { arity: [1, 1], apply: (x) => Math.abs(x) },
  round: { arity: [1, 2], apply: (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n },
  roundUp: { arity: [1, 1], apply: (x) => Math.ceil(x) },
  roundDown: { arity: [1, 1], apply: (x) => Math.floor(x) },
  power: { arity: [2, 2], apply: (x, n) => x ** n },
  percent: { arity: [2, 2], apply: (part, total) => (total === 0 ? null : (part / total) * 100) },
  unknown: { arity: [0, 0], apply: () => null },
  // Les deux seules fonctions qui n'évaluent pas tous leurs arguments (voir f_evaluate).
  if: { arity: [3, 3] },
  ifUnknown: { arity: [2, 2] },
});

export const F_FORMULA_FUNCTIONS = Object.freeze(Object.keys(F_FUNCTIONS));

const F_COMPARISONS = new Set(['>', '<', '>=', '<=', '==', '!=']);
const F_TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*)|(>=|<=|==|!=|[-+*/(),<>]))/y;

/** Formule refusée : une cause (`reason`) et ses valeurs ; le texte vient du dictionnaire du moteur. */
export class F_FormulaError extends Error {
  constructor(reason, details = {}) {
    super(`${reason} ${JSON.stringify(details)}`);
    this.name = 'F_FormulaError';
    this.reason = reason;
    this.details = details;
  }
}

function f_tokenize(source) {
  const tokens = [];
  for (let at = 0; at < source.length;) {
    F_TOKEN.lastIndex = at;
    const m = F_TOKEN.exec(source);
    if (!m) {
      if (!source.slice(at).trim()) break;
      throw new F_FormulaError('formula.character', { position: at + 1, found: source.slice(at).trim()[0] });
    }
    at = F_TOKEN.lastIndex;
    if (m[1]) tokens.push({ type: 'number', value: Number(m[1]) });
    else if (m[2]) tokens.push({ type: 'name', value: m[2] });
    else tokens.push({ type: 'sign', value: m[3] });
  }
  return tokens;
}

/** Arbre d'une formule : { type: 'number' | 'input' | 'minus' | 'operation' | 'call' }. */
export function f_parseFormula(source) {
  if (typeof source !== 'string' || !source.trim()) throw new F_FormulaError('formula.empty');
  if (source.length > F_FORMULA_MAX_LENGTH) throw new F_FormulaError('formula.length', { max: F_FORMULA_MAX_LENGTH });
  const tokens = f_tokenize(source);
  let at = 0;
  let depth = 0;
  const next = () => tokens[at]?.value;
  const nextIsSign = (...signs) => tokens[at]?.type === 'sign' && signs.includes(tokens[at].value);
  const expect = (sign) => {
    if (!nextIsSign(sign)) throw new F_FormulaError('formula.expected', { expected: sign, found: next() ?? '' });
    at += 1;
  };
  const deeper = (parse) => {
    depth += 1;
    if (depth > F_FORMULA_MAX_DEPTH) throw new F_FormulaError('formula.depth', { max: F_FORMULA_MAX_DEPTH });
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
    if (!token) throw new F_FormulaError('formula.incomplete');
    if (nextIsSign('-')) return deeper(() => { at += 1; return { type: 'minus', value: operand() }; });
    if (nextIsSign('(')) {
      at += 1;
      const inside = expression();
      expect(')');
      return inside;
    }
    at += 1;
    if (token.type === 'number') return { type: 'number', value: token.value };
    if (token.type === 'sign') throw new F_FormulaError('formula.unexpected', { found: token.value });
    return nextIsSign('(') ? call(token.value) : { type: 'input', name: token.value };
  };
  const call = (name) => {
    if (!Object.hasOwn(F_FUNCTIONS, name)) throw new F_FormulaError('formula.function', { name, functions: F_FORMULA_FUNCTIONS.join(', ') });
    expect('(');
    const args = [];
    if (!nextIsSign(')')) {
      args.push(expression());
      while (nextIsSign(',')) { at += 1; args.push(expression()); }
    }
    expect(')');
    const [min, max] = F_FUNCTIONS[name].arity;
    if (args.length < min || args.length > max) throw new F_FormulaError('formula.arguments', { name });
    return { type: 'call', name, args };
  };
  const products = chain(operand, '*', '/');
  const sums = chain(products, '+', '-');
  const comparisons = chain(sums, ...F_COMPARISONS);
  const expression = () => deeper(comparisons);

  const tree = expression();
  if (at < tokens.length) throw new F_FormulaError('formula.unexpected', { found: next() });
  return tree;
}

/** Noms des entrées lues par une formule. */
export function f_inputsOf(tree, names = new Set()) {
  if (tree.type === 'input') names.add(tree.name);
  if (tree.type === 'minus') f_inputsOf(tree.value, names);
  if (tree.type === 'operation') { f_inputsOf(tree.left, names); f_inputsOf(tree.right, names); }
  if (tree.type === 'call') tree.args.forEach((arg) => f_inputsOf(arg, names));
  return names;
}

const F_OPERATIONS = {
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
};

/** Valeur d'une formule (nombre ou null) ; `valueOf(name)` rend la valeur d'une entrée. */
export function f_evaluate(tree, valueOf) {
  const value = (node) => f_evaluate(node, valueOf);
  switch (tree.type) {
    case 'number': return tree.value;
    case 'input': return valueOf(tree.name) ?? null;
    case 'minus': {
      const v = value(tree.value);
      return v === null ? null : -v;
    }
    case 'operation': {
      const [a, b] = [value(tree.left), value(tree.right)];
      return a === null || b === null ? null : F_OPERATIONS[tree.operator](a, b);
    }
    default: {
      if (tree.name === 'if') {
        const condition = value(tree.args[0]);
        return condition === null ? null : value(condition ? tree.args[1] : tree.args[2]);
      }
      if (tree.name === 'ifUnknown') return value(tree.args[0]) ?? value(tree.args[1]);
      const args = tree.args.map(value);
      if (args.includes(null)) return null;
      const result = F_FUNCTIONS[tree.name].apply(...args);
      return Number.isFinite(result) ? result : null;
    }
  }
}
