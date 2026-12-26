// MOTEUR DE FINANCEMENT — Lecture des fichiers de pistons : une fonction SQL ordinaire, où une formule réglable s'écrit
//   @formula(clé | nom => expression, …)              le résultat arrondi de la formule
//   @formula_raw(clé | …)                             sans arrondi
//   @sum(clé | …)                                     la somme sur les lignes, zéro sans ligne
//   @sum_raw(clé | …)                                 la somme, inconnue sans ligne
//   @sum_where(clé ; condition | …)                   la somme des seules lignes qui remplissent la condition
// Chaque appel devient un repère @{n} : la base y écrit la formule en vigueur quand elle compile le piston (f_core.sql).

const F_CALL = /@(formula_raw|formula|sum_where|sum_raw|sum)\(/g;
const F_PISTON = /^\s*(?:--[^\n]*\n\s*)*CREATE\s+FUNCTION\s+"(\w+)"\(([\s\S]*?)\)\s*RETURNS\s+(TABLE\s*\([\s\S]*?\)|SETOF\s+["\w.]+)\s*AS\s+\$\$([\s\S]*)\$\$;\s*$/;

/** Position du premier signe cherché, hors parenthèses et hors textes ; la longueur du texte s'il n'y est pas. */
function f_find(text, at, sign) {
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

function f_split(text, sign) {
  const parts = [];
  for (let at = 0; at <= text.length;) {
    const end = f_find(text, at, sign);
    parts.push(text.slice(at, end).trim());
    at = end + 1;
  }
  return parts;
}

/** Remplace les appels de formules d'un texte par des repères ; `calls` reçoit leur description, dans l'ordre des repères. */
function f_extractCalls(text, calls) {
  let out = '';
  let at = 0;
  for (const m of text.matchAll(F_CALL)) {
    if (m.index < at) continue; // déjà lu, dans l'appel qui le contient
    const start = m.index + m[0].length;
    const end = f_find(text, start, ')');
    if (end === text.length) throw new Error(`@${m[1]} : parenthèse jamais fermée.`);
    const inside = text.slice(start, end);
    const bar = f_find(inside, 0, '|');
    const [key, condition] = f_split(inside.slice(0, bar), ';');
    if ((m[1] === 'sum_where') !== Boolean(condition)) throw new Error(`@${m[1]}(${key}) : ${condition ? 'pas de condition ici' : 'condition attendue après « ; »'}.`);
    const call = { use: m[1], key, condition: null, inputs: {} };
    out += `${text.slice(at, m.index)}@{${calls.push(call) - 1}}`;
    for (const part of bar < inside.length ? f_split(inside.slice(bar + 1), ',') : []) {
      const [, name, expression] = /^(\w+)\s*=>\s*([\s\S]+)$/.exec(part) ?? [];
      if (!name || Object.hasOwn(call.inputs, name)) throw new Error(`@${m[1]}(${key}) : « nom => expression » attendu, une seule fois par nom (reçu : ${part}).`);
      call.inputs[name] = f_extractCalls(expression, calls);
    }
    if (condition) call.condition = f_extractCalls(condition, calls);
    at = end + 1;
  }
  return out + text.slice(at);
}

/**
 * Un piston prêt à déclarer : `{ name, args, returns, template, calls }`.
 * `formulas` : formules connues, avec leurs valeurs (`inputs`) ; un appel doit donner chacune, et aucune autre.
 */
export function f_parsePiston(sql, formulas) {
  const m = F_PISTON.exec(sql);
  if (!m) throw new Error('Piston illisible : « CREATE FUNCTION "F_EXT_k_nom"(…) RETURNS TABLE (…) AS $$ requête $$; » attendu.');
  const [, name, args, returns, body] = m;
  const calls = [];
  // Une apostrophe de commentaire n'ouvre pas de texte : les commentaires partent avant la lecture des appels.
  const template = f_extractCalls(body.replace(/--[^\n]*/g, ''), calls).trim();
  for (const call of calls) {
    const known = formulas[call.key];
    if (!known) throw new Error(`${name} : formule inconnue « ${call.key} ».`);
    const [given, expected] = [Object.keys(call.inputs), known.inputs].map((names) => [...names].sort().join(', '));
    if (given !== expected) throw new Error(`${name} : la formule ${call.key} attend « ${expected} », reçu « ${given} ».`);
  }
  return { name, args: args.trim(), returns: returns.trim(), template, calls };
}
