// Traduction d'une formule de Réglages (langage de formula.mjs) en expression SQL PostgreSQL, pour que les procédures
// de calcul en base appliquent la même formule que le moteur JavaScript, avec les mêmes règles :
//   - une valeur inconnue (NULL) se propage, sauf via siInconnu(x, défaut) ;
//   - une division par zéro donne une valeur inconnue ;
//   - une comparaison vaut 1 ou 0 ; si(c, a, b) choisit a quand c est connu et différent de 0 ;
//   - min / max sont inconnus dès qu'un argument l'est (LEAST / GREATEST ignorent NULL : on le teste) ;
//   - arrondi arrondit au plus proche, une moitié vers le haut (comme Math.round : -2,5 → -2).
// Les références restent des repères `{nom}` : l'appelant les remplace par ses colonnes ou ses paramètres
// (outils."FUNC_calcul", ou une requête qui applique la formule d'un agrégat à chaque ligne).
// Tous les calculs se font en numeric.

const num = (x) => `(${x})::numeric`;
const inconnuSiUn = (args, expr) => `(CASE WHEN ${args.map((a) => `(${a}) IS NULL`).join(' OR ')} THEN NULL ELSE ${expr} END)`;

const FONCTIONS = {
  min: (a) => inconnuSiUn(a, `LEAST(${a.join(', ')})`),
  max: (a) => inconnuSiUn(a, `GREATEST(${a.join(', ')})`),
  abs: ([x]) => `abs(${x})`,
  arrondi: ([x, n = '0']) => `(floor(${num(x)} * power(10::numeric, ${n}) + 0.5) / power(10::numeric, ${n}))`,
  arrondiSup: ([x]) => `ceil(${num(x)})`,
  arrondiInf: ([x]) => `floor(${num(x)})`,
  inconnu: () => 'NULL::numeric',
  // Une puissance impossible (0 à un exposant négatif, nombre négatif à un exposant non entier) est inconnue, pas une panne.
  puissance: ([x, n]) => `(CASE WHEN (${num(x)} = 0 AND ${num(n)} < 0) OR (${num(x)} < 0 AND ${num(n)} <> trunc(${num(n)})) THEN NULL ELSE power(${num(x)}, ${num(n)}) END)`,
  pourcentage: ([p, t]) => `(${num(p)} / NULLIF(${num(t)}, 0) * 100)`,
  si: ([c, a, b]) => `(CASE WHEN (${c}) IS NULL THEN NULL WHEN (${c}) <> 0 THEN ${num(a)} ELSE ${num(b)} END)`,
  siInconnu: ([v, d]) => `COALESCE(${num(v)}, ${num(d)})`,
};

const COMPARAISONS = { '>': '>', '<': '<', '>=': '>=', '<=': '<=', '==': '=', '!=': '<>' };

/** Expression SQL d'un arbre de formule (parseFormula). Les références deviennent `{nom}`. */
export function versSql(ast) {
  switch (ast.type) {
    case 'num':
      return `${ast.value}::numeric`;
    case 'ref':
      if (!/^[A-Za-zÀ-ÿ_][\wÀ-ÿ.]*$/.test(ast.name)) throw new Error(`Référence invalide : ${ast.name}`);
      return `{${ast.name}}`;
    case 'neg':
      return `(-${num(versSql(ast.arg))})`;
    case 'bin': {
      const a = num(versSql(ast.left));
      const b = num(versSql(ast.right));
      if (ast.op === '/') return `(${a} / NULLIF(${b}, 0))`;
      if (COMPARAISONS[ast.op]) return `((${a} ${COMPARAISONS[ast.op]} ${b})::integer)::numeric`;
      return `(${a} ${ast.op} ${b})`;
    }
    case 'call': {
      const f = FONCTIONS[ast.name];
      if (!f) throw new Error(`Fonction sans traduction SQL : ${ast.name}`);
      return f(ast.args.map(versSql));
    }
  }
  throw new Error(`Élément de formule inconnu : ${ast.type}`);
}

/** Remplace les repères `{nom}` d'une expression traduite par `colonne(nom)`. */
export function avecReferences(sql, colonne) {
  return sql.replace(/\{([^}]+)\}/g, (_, nom) => colonne(nom));
}
