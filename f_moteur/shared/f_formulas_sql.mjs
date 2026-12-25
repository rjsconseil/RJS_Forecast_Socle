// MOTEUR DE FINANCEMENT — Traduction d'une formule en expression PostgreSQL (organe F4 Calculs).
// Mêmes règles que f_evaluate : une valeur inconnue (NULL) se propage, min / max sont inconnus dès qu'un argument l'est
// (LEAST / GREATEST ignorent NULL : on le teste), une moitié s'arrondit vers le haut (-2,5 → -2). Tout est en numeric.
// Les entrées restent des repères `{nom}` : le compilateur SQL du moteur les remplace par des colonnes.

const f_number = (x) => `(${x})::numeric`;
const f_unknownIfAny = (args, expression) => `(CASE WHEN ${args.map((a) => `(${a}) IS NULL`).join(' OR ')} THEN NULL ELSE ${expression} END)`;

const F_SQL_FUNCTIONS = Object.freeze({
  min: (a) => f_unknownIfAny(a, `LEAST(${a.join(', ')})`),
  max: (a) => f_unknownIfAny(a, `GREATEST(${a.join(', ')})`),
  abs: ([x]) => `abs(${x})`,
  round: ([x, n = '0']) => `(floor(${f_number(x)} * power(10::numeric, ${n}) + 0.5) / power(10::numeric, ${n}))`,
  roundUp: ([x]) => `ceil(${f_number(x)})`,
  roundDown: ([x]) => `floor(${f_number(x)})`,
  power: ([x, n]) => `power(${f_number(x)}, ${n})`,
  percent: ([part, total]) => `(${f_number(part)} / NULLIF(${f_number(total)}, 0) * 100)`,
  unknown: () => 'NULL::numeric',
  if: ([c, a, b]) => `(CASE WHEN (${c}) IS NULL THEN NULL WHEN (${c}) <> 0 THEN ${f_number(a)} ELSE ${f_number(b)} END)`,
  ifUnknown: ([x, d]) => `COALESCE(${f_number(x)}, ${f_number(d)})`,
});

const F_SQL_COMPARISONS = Object.freeze({ '>': '>', '<': '<', '>=': '>=', '<=': '<=', '==': '=', '!=': '<>' });

/** Expression SQL d'un arbre de formule ; chaque entrée devient `{nom}`. */
export function f_formulaToSql(tree) {
  switch (tree.type) {
    case 'number': return `${tree.value}::numeric`;
    case 'input': return `{${tree.name}}`;
    case 'minus': return `(-${f_number(f_formulaToSql(tree.value))})`;
    case 'operation': {
      const [a, b] = [f_number(f_formulaToSql(tree.left)), f_number(f_formulaToSql(tree.right))];
      if (tree.operator === '/') return `(${a} / NULLIF(${b}, 0))`;
      const comparison = F_SQL_COMPARISONS[tree.operator];
      return comparison ? `((${a} ${comparison} ${b})::integer)::numeric` : `(${a} ${tree.operator} ${b})`;
    }
    default: return F_SQL_FUNCTIONS[tree.name](tree.args.map(f_formulaToSql));
  }
}
