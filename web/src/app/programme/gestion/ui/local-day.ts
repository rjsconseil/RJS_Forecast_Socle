/** Jour local (AAAA-MM-JJ) d'un instant : une clôture faite peu après minuit garde sa date. */
export function localDay(instant: string): string {
  const d = new Date(instant);
  if (/^\d{4}-\d{2}-\d{2}$/.test(instant) || !Number.isFinite(d.getTime())) return instant.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
