// MOTEUR 2IAM (2M4) — Traduction d'une formule AST en expression SQL PostgreSQL (Partie I · Général).
// Mêmes règles exactes que `_2m_evaluate` (propagation NULL, division par zéro -> NULL, arrondi moitié vers le haut).

const _2m_number = (x) => `(${x})::numeric`;
const _2m_unknownIfAny = (args, expr) => `(CASE WHEN ${args.map((a) => `(${a}) IS NULL`).join(' OR ')} THEN NULL ELSE ${expr} END)`;

const _2M_SQL_FUNCTIONS = Object.freeze({
  min: (a) => _2m_unknownIfAny(a, `LEAST(${a.join(', ')})`),
  max: (a) => _2m_unknownIfAny(a, `GREATEST(${a.join(', ')})`),
  abs: ([x]) => `abs(${x})`,
  round: ([x, n = '0']) => `(floor(${_2m_number(x)} * power(10::numeric, ${n}) + 0.5) / power(10::numeric, ${n}))`,
  roundUp: ([x]) => `ceil(${_2m_number(x)})`,
  roundDown: ([x]) => `floor(${_2m_number(x)})`,
  power: ([x, n]) => `power(${_2m_number(x)}, ${n})`,
  percent: ([part, total]) => `(${_2m_number(part)} / NULLIF(${_2m_number(total)}, 0) * 100)`,
  unknown: () => 'NULL::numeric',
  if: ([c, a, b]) => `(CASE WHEN (${c}) IS NULL THEN NULL WHEN (${c}) <> 0 THEN ${_2m_number(a)} ELSE ${_2m_number(b)} END)`,
  ifUnknown: ([x, d]) => `COALESCE(${_2m_number(x)}, ${_2m_number(d)})`,
});

const _2M_SQL_COMPARISONS = Object.freeze({ '>': '>', '<': '<', '>=': '>=', '<=': '<=', '==': '=', '!=': '<>' });

/** Traduit un arbre de formule en expression SQL ; chaque entrée devient `{nom}`. */
export function _2m_formulaToSql(tree) {
  switch (tree.type) {
    case 'number': return `${tree.value}::numeric`;
    case 'input': return `{${tree.name}}`;
    case 'minus': return `(-${_2m_number(_2m_formulaToSql(tree.value))})`;
    case 'operation': {
      const [a, b] = [_2m_number(_2m_formulaToSql(tree.left)), _2m_number(_2m_formulaToSql(tree.right))];
      if (tree.operator === '/') return `(${a} / NULLIF(${b}, 0))`;
      const cmp = _2M_SQL_COMPARISONS[tree.operator];
      return cmp ? `((${a} ${cmp} ${b})::integer)::numeric` : `(${a} ${tree.operator} ${b})`;
    }
    default: return _2M_SQL_FUNCTIONS[tree.name](tree.args.map(_2m_formulaToSql));
  }
}
