// Source de vérité en base. Mise à jour : node base-de-donnees/scripts/dependances-lectures.mjs --maj
// Le test param-procedures vérifie la copie hors ligne avec les catalogues de la version installée.
import lectures from './dependances-lectures.json' with { type: 'json' };

export const DEPENDANCES_LECTURES = Object.freeze(lectures);
const parTable = new Map();
for (const [lecture, dependances] of Object.entries(DEPENDANCES_LECTURES)) {
  Object.freeze(dependances);
  Object.freeze(dependances.tablesLues);
  Object.freeze(dependances.formulesLues);
  Object.freeze(dependances.reglagesLus);
  for (const table of dependances.tablesLues) {
    if (!parTable.has(table)) parTable.set(table, []);
    parTable.get(table).push(lecture);
  }
}

/** Union des lectures concernées par les tables métier modifiées, sans doublons et dans un ordre stable. */
export function lecturesAffectees(tables) {
  const resultat = new Set();
  for (const table of typeof tables === 'string' ? [tables] : tables) {
    for (const nom of parTable.get(table) ?? []) resultat.add(nom);
  }
  return [...resultat].sort();
}
