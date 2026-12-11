// RJSF Texte Management (RJS Forecast Texte Management) — la porte d'entrée unique de la gestion du texte côté site.
// Méta-fonctionnalité TRANSVERSE du grand noyau, rangée dans la section Réglages (page Réglages › RJSF Texte Management).
// Le moteur des phrases à trous est celui du serveur (api/src/socle/rjsf-texte/moteur.mjs), importé tel quel : le site et
// le serveur écrivent exactement la même phrase. Notice pour qui code : docs/socle/rjsf-texte-management.md.
//
//   {{ 'cle' | texte }}                       une phrase du catalogue
//   {{ 'cle' | texte: { nombre: n } }}        la même, ses trous remplis (valeurs, accords, termes accordés)
//   terme('TS_Poste', 'le')                   un terme standard du dictionnaire du socle sous une forme
//   accord(n, 'plafond', 'plafonds')          le singulier ou le pluriel selon le nombre
import { auSingulier, cleEnVigueur, ecrireTerme, nombreDe } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';
import { CLES_RENOMMEES, dictionnaireDeLInterface, reglagesEnVigueur } from './textes';

export * from './textes';
export { composer, trousDe, FORMATS_DE_VALEUR, ecrireTerme, plurielDe, cleDeMot, cleGenerique, cleEnVigueur, migrerTrous, CLE_GENERIQUE, PREFIXE_TERME_STANDARD, FORMES_DE_TERME, REGLAGES_DU_MOTEUR_ORIGINE } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';
export type { FormatDeValeur, OutilsDuMoteur, ReglagesDuMoteur, TermeDuDictionnaire, Termes, Valeurs } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';

/** Un terme standard du dictionnaire du socle, par sa clé générique (TS_…), sous une forme (« le », « un », « pluriel », « #nombre »…). Clé inconnue : la clé. */
export function terme(cle: string, forme = 'singulier', valeurs: Record<string, string | number> = {}): string {
  const t = dictionnaireDeLInterface()[cleEnVigueur(cle, CLES_RENOMMEES)];
  return t ? ecrireTerme(t, forme, valeurs, reglagesEnVigueur()) : cle;
}

/** Le singulier ou le pluriel selon le nombre (règle du zéro réglée dans RJSF Texte Management). */
export const accord = (nombre: number | string, singulier: string, pluriel: string): string =>
  auSingulier(nombreDe(nombre), reglagesEnVigueur()) ? singulier : pluriel;
