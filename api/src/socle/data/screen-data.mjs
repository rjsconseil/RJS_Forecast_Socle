// Aucune donnée calculée dans les objets persistés. Une vue immuable change à chaque révision.
import { today } from '../clock.mjs';
const snapshots = new WeakMap();
export const screenData = state => snapshots.get(state)?.data;

function batches(path) {
  if (path === true) return null;
  const [, , module, page] = path.split('/');
  if (module === 'projects' || module === 'tasks') return ['projects', 'tasks'];
  if (module === 'patrimoine') return ['wealth', 'running'];
  if (module !== 'bpm') return [];
  switch (page) {
    case 'budget-type': case 'recurrences': return ['monthly'];
    case 'register': case 'lines': case 'centers': case 'incomes': case 'due':
    case 'project-flows': case 'spending-caps': case 'caps-review': return ['operations', 'postings'];
    case 'projects': case 'life-projects': case 'tasks': return ['projects', 'tasks', 'overruns', 'operations', 'postings'];
    case 'bilans': return ['allocations', 'running', 'operations', 'postings'];
    case 'impact': return ['payments'];
    case 'projection': case 'history': case 'financial-outlook':
    case 'summary': case 'closing': case 'closures': case 'dashboard': case 'figures':
      return ['monthly', 'running', 'operations', 'postings'];
    case 'life-management': return ['monthly', 'operations', 'cycles', 'running', 'overruns', 'projects', 'postings'];
    default: return [];
  }
}

export async function prepareScreens(engine, state, userId, revision, path) {
  if (!engine.readScreens || revision == null) return;
  const requested = batches(path);
  if (requested?.length === 0) return;
  const day = today();
  let entry = snapshots.get(state);
  if (entry?.day !== day) {
    entry = { day, data: { day }, pending: new Map() };
    snapshots.set(state, entry);
  }
  // Plusieurs écrans peuvent charger simultanément le même lot.
  const names = requested ?? engine.screenNames;
  const missing = names.filter(name => !entry.data[name] && !entry.pending.has(name));
  if (missing.length) {
    const ready = engine.readScreens(userId, revision, day, missing)
      .then(data => { if (data) Object.assign(entry.data, data); })
      .finally(() => { for (const key of missing) entry.pending.delete(key); });
    for (const name of missing) entry.pending.set(name, ready);
  }
  await Promise.all(new Set(names.map(name => entry.pending.get(name)).filter(Boolean)));
}
