// MOTEUR 2IAM (2M4) — Parseur de macros `@formula` dans les pistons SQL fonctionnels (Partie I · Général).
//   @formula(clé | nom => expression, …)       résultat arrondi
//   @formula_raw(clé | …)                      sans arrondi
//   @sum(clé | …)                              somme (0 si vide)
//   @sum_raw(clé | …)                          somme (NULL si vide)
//   @sum_where(clé ; condition | …)            somme filtrée
// Chaque appel devient un repère @{n} compilé par `2M_PROC_compiler_traitements`.

const _2M_CALL = /@(formula_raw|formula|sum_where|sum_raw|sum)\(/g;
const _2M_FN_PISTON = /^\s*(?:--[^\n]*\n\s*)*CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+"(2M_EXT_\d_[a-z][a-z0-9_]*)"\(([\s\S]*?)\)\s*RETURNS\s+(TABLE\s*\([\s\S]*?\)|SETOF\s+["\w.]+)\s*AS\s+\$\$([\s\S]*)\$\$;\s*$/;

function _2m_find(text, at, sign) {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      i = text.indexOf(c, i + 1);
      if (i < 0) break;
    } else if (depth === 0 && c === sign && !(sign === '|' && text[i + 1] === '|')) return i;
    else if (c === '|' && text[i + 1] === '|') i += 1;
    else if (c === '(') depth += 1;
    else if (c === ')') depth -= 1;
  }
  return text.length;
}

function _2m_split(text, sign) {
  const parts = [];
  for (let at = 0; at <= text.length;) {
    const end = _2m_find(text, at, sign);
    parts.push(text.slice(at, end).trim());
    at = end + 1;
  }
  return parts;
}

function _2m_extractCalls(text, calls) {
  let out = '';
  let at = 0;
  for (const m of text.matchAll(_2M_CALL)) {
    if (m.index < at) continue;
    const start = m.index + m[0].length;
    const end = _2m_find(text, start, ')');
    if (end === text.length) throw new Error(`@${m[1]} : parenthèse jamais fermée.`);
    const inside = text.slice(start, end);
    const bar = _2m_find(inside, 0, '|');
    const [key, condition] = _2m_split(inside.slice(0, bar), ';');
    if ((m[1] === 'sum_where') !== Boolean(condition)) {
      throw new Error(`@${m[1]}(${key}) : ${condition ? 'pas de condition ici' : 'condition attendue après « ; »'}.`);
    }
    const call = { use: m[1], key, condition: null, inputs: {} };
    out += `${text.slice(at, m.index)}@{${calls.push(call) - 1}}`;
    for (const part of bar < inside.length ? _2m_split(inside.slice(bar + 1), ',') : []) {
      const [, name, expression] = /^(\w+)\s*=>\s*([\s\S]+)$/.exec(part) ?? [];
      if (!name || Object.hasOwn(call.inputs, name)) {
        throw new Error(`@${m[1]}(${key}) : « nom => expression » attendu, une seule fois par nom (reçu : ${part}).`);
      }
      call.inputs[name] = _2m_extractCalls(expression, calls);
    }
    if (condition) call.condition = _2m_extractCalls(condition, calls);
    at = end + 1;
  }
  return out + text.slice(at);
}

/** Vrai si `sql` est un piston fonctionnel compilable via `2M_PROC_declarer_traitement`. */
export const _2m_isCompiledPiston = (sql) => _2M_FN_PISTON.test(String(sql));

/** Extrait `{ name, args, returns, template, calls }` d'un piston fonctionnel `@formula`. */
export function _2m_parsePiston(sql, formulas = {}) {
  const m = _2M_FN_PISTON.exec(sql);
  if (!m) throw new Error('Piston fonctionnel illisible : signature FUNCTION "2M_EXT_1_nom"(…) RETURNS TABLE (…) AS $$ requête $$; attendue.');
  const [, name, args, returns, body] = m;
  const calls = [];
  const template = _2m_extractCalls(body.replace(/--[^\n]*/g, ''), calls).trim();
  for (const call of calls) {
    const known = formulas[call.key];
    if (!known) throw new Error(`${name} : formule inconnue « ${call.key} ».`);
    const [given, expected] = [Object.keys(call.inputs), known.inputs].map((names) => [...names].sort().join(', '));
    if (given !== expected) throw new Error(`${name} : la formule ${call.key} attend « ${expected} », reçu « ${given} ».`);
  }
  return { name, args: args.trim(), returns: returns.trim(), template, calls };
}
