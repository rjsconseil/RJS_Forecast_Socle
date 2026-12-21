// MOTEUR M10a — Dérivation hiérarchique générique (état parent ← enfants, complétude, agrégation d'unités en centièmes).
// 100 % pur moteur : aucun état, libellé ou calcul produit codé en dur.

const m_versCentiemes = (v) => Math.round(v * 100);
const m_depuisCentiemes = (c) => c / 100;

/**
 * Dérive l'état d'un parent depuis la liste des états de ses enfants selon une table déclarative de règles :
 *   - `enCours`   : code(s) enfant indiquant une exécution active → état `actif`
 *   - `bloque`    : code(s) enfant indiquant un blocage → état `bloque`
 *   - `aFaire`    : code(s) enfant indiquant une tâche non démarrée → état `planifie`
 *   - `estTermine`: prédicat d'enfant terminé (si tous terminés → état `termine`)
 *   - `raffinementsPartiels` : carte `{ [etatBase]: etatSiAuMoinsUnTermine }` quand `n > 1` et au moins un enfant terminé.
 *
 * @param {string[]} etats
 * @param {{
 *   enCours: string,
 *   bloque: string,
 *   aFaire: string,
 *   estTermine: (s: string) => boolean,
 *   etatsParent?: { actif: string, termine: string, planifie: string, bloque: string },
 *   raffinementsPartiels?: Record<string, string>,
 * }} regles
 */
export function m_deriverEtatParent(etats, {
  enCours,
  bloque,
  aFaire,
  estTermine,
  etatsParent = { actif: 'active', termine: 'done', planifie: 'planned', bloque: 'paused' },
  raffinementsPartiels = {},
}) {
  const n = etats.length;
  let etat;
  if (etats.includes(enCours)) etat = etatsParent.actif;
  else if (n > 0 && etats.every(estTermine)) etat = etatsParent.termine;
  else if (n > 0 && etats.every((s) => s === aFaire)) etat = etatsParent.planifie;
  else if (etats.includes(bloque)) etat = etatsParent.bloque;
  else etat = etatsParent.planifie;

  if (n > 1 && etats.some(estTermine) && Object.hasOwn(raffinementsPartiels, etat)) {
    etat = raffinementsPartiels[etat];
  }
  return etat;
}

/** Pourcentage de complétude d'une liste d'enfants (`0` si vide). */
export function m_pourcentageCompletude(etats, estTermine, calculerPct = (done, total) => Math.round((done * 100) / total)) {
  if (!etats.length) return 0;
  const done = etats.filter(estTermine).length;
  return calculerPct(done, etats.length);
}

/**
 * Agrège des quantités prévues/passées sur des éléments enfants en centièmes entiers exacts.
 * @param {any[]} elements
 * @param {{
 *   champPrevu?: string,
 *   champPasse?: string,
 *   totauxPrecalculs?: { plannedHundredths?: number, estimatedTaskCount?: number, taskCount?: number } | null,
 *   sommerPasses?: (items: any[]) => number,
 *   calculerRapport?: (args: { passees: number, prevues: number, toutesEstimees: number }) => number | null,
 * }} [options]
 */
export function m_agregerUnites(elements, {
  champPrevu = 'plannedHours',
  champPasse = 'spentHours',
  totauxPrecalculs = null,
  sommerPasses = (items) => items.reduce((acc, it) => acc + (it[champPasse] != null ? m_versCentiemes(it[champPasse]) : 0), 0),
  calculerRapport = ({ passees, prevues, toutesEstimees }) => (toutesEstimees && prevues > 0 ? Math.round((passees * 100) / prevues) : null),
} = {}) {
  let prevuCentiemes = totauxPrecalculs?.plannedHundredths ?? 0;
  let estimes = totauxPrecalculs?.estimatedTaskCount ?? 0;
  if (!totauxPrecalculs) {
    for (const el of elements) {
      if (el[champPrevu] !== null && el[champPrevu] !== undefined) {
        prevuCentiemes += m_versCentiemes(el[champPrevu]);
        estimes += 1;
      }
    }
  }
  const passeCentiemes = sommerPasses(elements);
  const total = totauxPrecalculs?.taskCount ?? elements.length;
  return {
    total,
    estimes,
    nonEstimes: total - estimes,
    prevuConnu: m_depuisCentiemes(prevuCentiemes),
    prevuPartiel: total - estimes > 0,
    passeTotal: m_depuisCentiemes(passeCentiemes),
    rapportPourcent: calculerRapport({
      passees: passeCentiemes,
      prevues: prevuCentiemes,
      toutesEstimees: total > 0 && estimes === total ? 1 : 0,
    }),
  };
}
