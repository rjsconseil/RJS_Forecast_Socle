// Horloge du socle : date du jour locale (AAAA-MM-JJ). `SOCLE_TODAY` fixe la date en recette et en test.
/** Année d'une date AAAA-MM-JJ (nombre). */
export const anneeDe = (ymd) => Number(ymd.slice(0, 4));
/** Centimes → euros (null reste null). */
export const euros = (cents) => (cents === null || cents === undefined ? null : cents / 100);
/** Jours restants jusqu'à `fin` incluse, à partir de `jour` (0 si la date est passée). */
export const joursRestants = (fin, jour) => Math.max(0, Math.round((Date.parse(fin) - Date.parse(jour)) / 86400000) + 1);
export const today = () => process.env.SOCLE_TODAY ?? new Date().toLocaleDateString('sv-SE');
