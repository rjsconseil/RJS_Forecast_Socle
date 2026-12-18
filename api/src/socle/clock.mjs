// Horloge du socle : date du jour locale (AAAA-MM-JJ). `SOCLE_TODAY` fixe la date en recette et en test.
/** Année d'une date AAAA-MM-JJ (nombre). */
export const anneeDe = (ymd) => Number(ymd.slice(0, 4));
/** Centimes → euros (null reste null). */
export const euros = (cents) => (cents === null || cents === undefined ? null : cents / 100);
export const today = () => process.env.SOCLE_TODAY ?? new Date().toLocaleDateString('sv-SE');
