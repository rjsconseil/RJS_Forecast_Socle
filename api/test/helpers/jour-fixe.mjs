/** Fixe le jour lu par le socle (`SOCLE_TODAY`) pour un test qui écrit à des dates données, puis remet le réglage d'avant. */
export function fixerJour(t, jour) {
  const avant = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = jour;
  t.after(() => {
    if (avant === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avant;
  });
}
