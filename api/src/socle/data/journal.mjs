// PARAM_journal.seq est commun aux partitions. Le conserver hors du contenu évite d'ajouter un champ
// aux objets, aux exports et à l'API. Une entrée évincée du cache libère aussi son numéro.
const sequences = new WeakMap();

export function journalEntry(entry, seq) {
  if (entry && typeof entry === 'object') sequences.set(entry, BigInt(seq));
  return entry;
}

export function compareJournalEntries(a, b) {
  const byDate = String(a?.at ?? '').localeCompare(String(b?.at ?? ''));
  if (byDate) return byDate;
  const left = sequences.get(a) ?? 0n;
  const right = sequences.get(b) ?? 0n;
  return left === right ? 0 : left < right ? -1 : 1;
}
