// MOTEUR DE FINANCEMENT F6 — Temps : le jour servi, et la période de l'hôte qui le contient (F_EXT_T_period).
// Un hôte qui a des périodes (cycles, mois, exercices) donne (view, userId, day, context) → { key, start, end } ; sans lui, rien n'attend une fin de période.
export function f_mount({ objects }, { assembly, context }) {
  const period = assembly.plugs.F_EXT_T_period;
  return {
    today: objects.today,
    periodOf: (view, userId, day) => period?.(view, userId, day, context) ?? null,
  };
}
