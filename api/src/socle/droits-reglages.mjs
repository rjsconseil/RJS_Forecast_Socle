// Droits sur les réglages du site, par famille (section Réglages, table REG_settings_rights).
// Chaque famille de réglages (calculs, formats et listes, paramètres, vocabulaire, historique) se voit ou se règle
// séparément. Trois niveaux : « aucun » (la page n'est pas proposée), « voir » (lecture seule), « régler » (lecture et
// écriture). Un administrateur règle tout ; le poste de travail sans compte (mode local) aussi. Les droits d'un autre
// compte sont donnés par un administrateur, famille par famille. Les routes du socle qui ne relèvent d'aucune famille
// (modules, journal des écritures, erreurs, droits eux-mêmes) restent réservées à l'administration.
import { fail } from './errors.mjs';

export const FAMILLES_REGLAGES = [
  { key: 'calculs', label: 'Calculs de base', page: 'calculs' },
  { key: 'formats', label: 'Formats et listes', page: 'formats' },
  { key: 'parametres', label: 'Paramètres du site', page: 'parametres' },
  { key: 'vocabulaire', label: 'Vocabulaire', page: 'vocabulaire' },
  { key: 'historique', label: 'Historique', page: 'historique' },
];
export const NIVEAUX_REGLAGES = ['aucun', 'voir', 'regler'];
const RANG = { aucun: 0, voir: 1, regler: 2 };
const FAMILLES = new Set(FAMILLES_REGLAGES.map((f) => f.key));

/** Paramètres des listes standard, réglés sur la page Formats et listes. */
const LISTES_STANDARD = new Set(['budget.centresStandards', 'bpm.chargesIndispensables']);

/** Famille d'un paramètre, d'après sa clé. */
export function familleDuParametre(key) {
  const k = String(key ?? '');
  if (k.startsWith('metric.') || k.startsWith('metric-label.') || k.startsWith('calcul.') || k.startsWith('calcul-source.')) return 'calculs';
  if (k.startsWith('format.') || k.startsWith('liste.') || LISTES_STANDARD.has(k)) return 'formats';
  if (k.startsWith('vocabulaire.')) return 'vocabulaire';
  return 'parametres';
}

/** Toutes les familles au même niveau. */
export const tousLesDroits = (niveau) => Object.fromEntries(FAMILLES_REGLAGES.map((f) => [f.key, niveau]));

/**
 * Ce qu'une route d'administration demande : `{ famille, niveau }`, `{ famille: '*', niveau: 'voir' }` (au moins une
 * famille visible : la réponse est filtrée par le module) ou `null` (réservée à l'administration).
 */
export function familleDeLaRoute(method, path) {
  const lecture = method === 'GET';
  const niveau = lecture ? 'voir' : 'regler';
  let m;
  if (path === '/api/admin/parameters' && lecture) return { famille: '*', niveau: 'voir' };
  if ((m = /^\/api\/admin\/parameters\/([^/]+)(\/reset)?$/.exec(path))) return { famille: familleDuParametre(decodeURIComponent(m[1])), niveau };
  if (path.startsWith('/api/admin/reglages/droits')) return null;
  if (path.startsWith('/api/admin/reglages/')) return { famille: 'historique', niveau };
  if (['/api/admin/calculs-de-base', '/api/admin/controle-ecrans', '/api/admin/metric-labels', '/api/admin/metrics'].includes(path) && lecture) return { famille: 'calculs', niveau: 'voir' };
  // Aperçu d'une formule : rien n'est enregistré, la lecture suffit.
  if (/^\/api\/admin\/metrics\/[^/]+(\/preview)?$/.test(path) && (lecture || path.endsWith('/preview'))) return { famille: 'calculs', niveau: 'voir' };
  if (path === '/api/admin/formats' && lecture) return { famille: 'formats', niveau: 'voir' };
  return null;
}

/** Vrai si `droits` donne au moins `niveau` sur `famille` (`'*'` : sur au moins une famille). */
export function permet(droits, famille, niveau) {
  if (famille === '*') return Object.values(droits ?? {}).some((n) => RANG[n] >= RANG[niveau]);
  return RANG[droits?.[famille] ?? 'aucun'] >= RANG[niveau];
}

/**
 * Droits effectifs d'un compte : `role` 'admin' ou `sansCompte` (poste de travail) : « régler » partout ; sinon les
 * droits donnés dans REG_settings_rights (aucun par défaut).
 */
export function droitsEffectifs(state, { userId, role, sansCompte = false }) {
  if (sansCompte || role === 'admin') return tousLesDroits('regler');
  const ligne = userId ? state.settingsRights?.[userId] : null;
  return { ...tousLesDroits('aucun'), ...(ligne?.familles ?? {}) };
}

/** Valide des droits saisis : chaque famille connue, chaque niveau admis. */
export function validerDroits(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('VALIDATION', 'Les droits sont attendus, famille par famille.', { field: 'familles' });
  const out = tousLesDroits('aucun');
  for (const [f, n] of Object.entries(input)) {
    if (!FAMILLES.has(f)) fail('VALIDATION', `Famille de réglages inconnue : ${f}.`, { field: 'familles', famille: f });
    if (!NIVEAUX_REGLAGES.includes(n)) fail('VALIDATION', `Niveau inconnu : ${n} (attendu : ${NIVEAUX_REGLAGES.join(', ')}).`, { field: 'familles', famille: f });
    out[f] = n;
  }
  return out;
}
