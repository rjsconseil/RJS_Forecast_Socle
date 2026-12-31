// Petites écritures communes des lectures de BPM (montants, dates, pluriels) : une seule définition pour tout le
// module, au lieu d'une copie par fichier. Le format reste celui affiché sur le site (« 3 nov. 2026 », « 12,50 € »).
import { centsTexte, date } from '../../../../m_moteur/api/m_settings/m_number_format.mjs';

/** « 2026-11-03 » → « 3 nov. 2026 » (selon le format des dates réglé) ; chaîne vide sans date. */
export const frDate = (ymd) => date(ymd);
/** Euros (nombre) → centimes entiers ; null reste null. */
export const cents = (v) => (v === null || v === undefined ? null : Math.round(v * 100));
/** Somme d'une valeur lue sur chaque élément (une valeur absente compte zéro). */
/** Centimes → euros (affichage). */
export const euros = (c) => (c === null || c === undefined ? null : c / 100);
/** Stock en euros après un versement en centimes (null si le stock est inconnu). */
export const stockApres = (stock, versementCents) => (stock === null || stock === undefined ? null : Math.round(stock * 100 + versementCents) / 100);
export const sum = (xs, f) => xs.reduce((s, x) => s + (f(x) ?? 0), 0);
/** « 1 point », « 2 points ». */
export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
/** Centimes → « 1 234,50 € » (formats réglés, espaces simples). */
export const fmt = (c) => centsTexte(c);
