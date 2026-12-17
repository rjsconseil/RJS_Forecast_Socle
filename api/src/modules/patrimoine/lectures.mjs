// Lectures nommées de Patrimoine (voir socle/data/lectures.mjs) : lots SQL `wealth` et `running`
// (socle/data/engines/sql/03-lectures.sql), avec leur calcul sur brouillon identique.
import { objets, somme } from '../../socle/data/lectures-regles.mjs';
import { memo } from '../../socle/indexes.mjs';

const PAGES = ['/api/patrimoine', '/api/bpm/bilans', '/api/bpm/projection', '/api/bpm/history', '/api/bpm/financial-outlook',
  '/api/bpm/summary', '/api/bpm/closing', '/api/bpm/closures', '/api/bpm/dashboard', '/api/bpm/figures', '/api/bpm/life-management'];

const capitalisationsDe = (state, p) => objets(state.capitalizations).filter((k) => k.patrimoineId === p.id && k.userId != null && k.userId === p.userId);

/** Cumul de chaque capitalisation dans son patrimoine, par date puis ordre d'écriture puis identifiant. */
function cumuls(state) {
  return memo(state.capitalizations, 'lecture:running', () => calculerCumuls(state));
}

function calculerCumuls(state) {
  const rang = new Map(Object.keys(state.capitalizations ?? {}).map((id, i) => [id, i]));
  const groupes = new Map();
  for (const k of objets(state.capitalizations)) {
    const cle = `${k.userId}\0${k.patrimoineId}`;
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(k);
  }
  const resultat = new Map();
  for (const liste of groupes.values()) {
    liste.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : rang.get(a.id) - rang.get(b.id) || (a.id < b.id ? -1 : 1)));
    let total = null;
    for (const k of liste) {
      if (k.amountCents != null) total = (total ?? 0) + k.amountCents;
      resultat.set(k.id, total);
    }
  }
  return resultat;
}

export const patrimoineLectures = [
  {
    // Un patrimoine : la somme de ses capitalisations.
    nom: 'wealth',
    cle: 'id',
    pages: ['/api/patrimoine'],
    cles: (state) => objets(state.patrimoines).map((p) => p.id),
    ligne(state, id) {
      const p = state.patrimoines?.[id];
      if (!p) return undefined;
      return { id: p.id, capitalizedCents: somme(capitalisationsDe(state, p).map((k) => k.amountCents)) ?? 0 };
    },
  },
  {
    // Une capitalisation : le cumul de son patrimoine jusqu'à elle.
    nom: 'running',
    cle: 'id',
    pages: PAGES,
    cles: (state) => objets(state.capitalizations).map((k) => k.id),
    ligne(state, id) {
      if (!state.capitalizations?.[id]) return undefined;
      return { id, cumulativeCents: cumuls(state).get(id) ?? null };
    },
  },
];
