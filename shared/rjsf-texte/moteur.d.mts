// Types du moteur RJSF Texte Management (moteur.mjs), pour le site qui l'importe tel quel.
export type Genre = 'm' | 'f';
export interface TermeDuDictionnaire { mot: string; pluriel?: string; genre?: Genre }
export interface ReglagesDuMoteur { accordZero: 'singulier' | 'pluriel' }
export type Valeurs = Readonly<Record<string, string | number>>;
export type Termes = Readonly<Record<string, TermeDuDictionnaire>>;

export const FORMES_DE_TERME: readonly string[];
export const REGLAGES_DU_MOTEUR_ORIGINE: Readonly<ReglagesDuMoteur>;
export function plurielDe(terme: TermeDuDictionnaire): string;
export function nombreDe(v: unknown): number;
export function auSingulier(n: number, reglages?: ReglagesDuMoteur): boolean;
export function ecrireTerme(terme: TermeDuDictionnaire, forme?: string, valeurs?: Valeurs, reglages?: ReglagesDuMoteur): string;
export type FormatDeValeur = 'montant' | 'montant-carte' | 'euros' | 'pourcentage' | 'nombre' | 'date' | 'heure';
export const FORMATS_DE_VALEUR: readonly FormatDeValeur[];
/** Les réglages des autres pages, passés au moteur par le site ou le serveur. */
export interface OutilsDuMoteur {
  formater?: (format: FormatDeValeur, valeur: string | number) => string | undefined;
  nom?: (cle: string) => string | undefined;
  liste?: (cle: string, valeur: string) => string | undefined;
}
export function composer(texte: string, valeurs?: Readonly<Record<string, string | number | null | undefined>>, termes?: Termes, reglages?: ReglagesDuMoteur, outils?: OutilsDuMoteur): string;
export function trousDe(texte: string): {
  valeurs: Set<string>; termes: Set<string>; accords: number; formesInconnues: string[];
  formats: Map<string, FormatDeValeur>; formatsInconnus: string[]; noms: Set<string>; listes: Map<string, string>;
};
export function cleDeMot(mot: string): string;
export const PREFIXE_TERME_STANDARD: string;
export const CLE_GENERIQUE: RegExp;
export function cleGenerique(mot: string): string;
export function cleEnVigueur(cle: string, renommees?: Readonly<Record<string, string>>): string;
export function migrerTrous(texte: string, renommees?: Readonly<Record<string, string>>): string;
