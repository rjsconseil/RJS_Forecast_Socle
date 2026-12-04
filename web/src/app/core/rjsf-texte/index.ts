// RJSF Texte Management (RJS Forecast Texte Management) — la porte d'entrée unique de la gestion du texte côté site.
// Méta-fonctionnalité TRANSVERSE du grand noyau, rangée dans la section Réglages (page Réglages › RJSF Texte Management).
// Le moteur des phrases à trous est celui du serveur (api/src/socle/rjsf-texte/moteur.mjs), importé tel quel : le site et
// le serveur écrivent exactement la même phrase. Notice pour qui code : docs/socle/rjsf-texte-management.md.
//
//   {{ 'cle' | texte }}                       une phrase du catalogue
//   {{ 'cle' | texte: { nombre: n } }}        la même, ses trous remplis (valeurs, accords, termes accordés)
//   terme('poste', 'le')                      un terme du dictionnaire du socle sous une forme
//   accord(n, 'plafond', 'plafonds')          le singulier ou le pluriel selon le nombre
import { auSingulier, ecrireTerme, nombreDe } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';
import { dictionnaireEnVigueur, reglagesEnVigueur } from './textes';

export * from './textes';
export { composer, trousDe, ecrireTerme, plurielDe, cleDeMot, FORMES_DE_TERME, REGLAGES_DU_MOTEUR_ORIGINE } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';
export type { ReglagesDuMoteur, TermeDuDictionnaire, Termes, Valeurs } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';

/** Un terme du dictionnaire du socle sous une forme (« le », « un », « pluriel », « #nombre »…). Clé inconnue : la clé. */
export function terme(cle: string, forme = 'singulier', valeurs: Record<string, string | number> = {}): string {
  const t = dictionnaireEnVigueur()[cle];
  return t ? ecrireTerme(t, forme, valeurs, reglagesEnVigueur()) : cle;
}

/** Le singulier ou le pluriel selon le nombre (règle du zéro réglée dans RJSF Texte Management). */
export const accord = (nombre: number | string, singulier: string, pluriel: string): string =>
  auSingulier(nombreDe(nombre), reglagesEnVigueur()) ? singulier : pluriel;
