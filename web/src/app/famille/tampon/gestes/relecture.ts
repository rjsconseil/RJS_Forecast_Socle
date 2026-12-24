// Relire avant de valider : ce qu'on vient d'écrire, en mots et au format du site.
import { cents, enCentimes, parseAmount } from '../../../core/format';
import { texteDuSite } from '../../../core/textes';
import type { LigneDeResume } from '../famille-formulaire';

export type Changement = readonly [cle: string, avant: string, apres: string];
/** Ce qui change dans une correction : « 118,00 € → 120,00 € ». On redit la saisie, on ne calcule rien. */
export function changements(champs: readonly Changement[]): LigneDeResume[] {
  const lignes = champs.filter(([, avant, apres]) => avant !== apres).map(([cle, avant, apres]): LigneDeResume => ({ libelle: texteDuSite(cle), valeur: `${avant} → ${apres}`, ton: 'attente' }));
  return lignes.length ? lignes : [{ libelle: texteDuSite('libelle.famille.resume.rien-ne-change'), valeur: '' }];
}
/** Un montant tel qu'il est écrit, au format du site ; « … » tant qu'il ne se lit pas. */
export const montantSaisi = (saisi: unknown): string => { const lu = parseAmount(String(saisi ?? '')); return typeof lu === 'number' ? cents(enCentimes(lu)) : '…'; };
