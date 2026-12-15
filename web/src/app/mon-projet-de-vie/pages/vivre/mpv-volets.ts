/** Le registre, les plafonds et le catalogue partagent la période et les filtres.
 * Seuls les paramètres d'un détail ou d'un formulaire se ferment au changement de volet.
 * « from » et « to » restent réservés à la plage de dates du registre. */
export const VOLETS = [
  { id: 'registre', label: 'libelle.astra.controle-ecrans.registre' },
  { id: 'plafonds', label: 'libelle.budget.plafonds.plafonds' },
  { id: 'postes', label: 'libelle.mpv.vivre.mouvements.postes' },
] as const;
export type Volet = typeof VOLETS[number]['id'];

export function vueMouvements(volet: Volet, poste: string | null = null) {
  return {
    volet: poste ? 'poste' : volet === 'registre' ? null : volet,
    poste, origine: poste ? volet : null,
    operation: null, occurrence: null, ligne: null, entry: null, entryDirection: null,
  };
}
