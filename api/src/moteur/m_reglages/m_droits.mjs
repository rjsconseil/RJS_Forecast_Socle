// Droits sur les réglages du site, par famille (section Réglages, table REG_settings_rights).
// Chaque famille de réglages (calculs, formats et listes, paramètres, vocabulaire, historique) se voit ou se règle
// séparément. Trois niveaux : « aucun » (la page n'est pas proposée), « voir » (lecture seule), « régler » (lecture et
// écriture). Un administrateur règle tout ; le poste de travail sans compte (mode local) aussi. Les droits d'un autre
// compte sont donnés par un administrateur, famille par famille. Les routes du socle qui ne relèvent d'aucune famille
// (modules, journal des écritures, erreurs, droits eux-mêmes) restent réservées à l'administration.
// Chaque application autonome a sa propre famille (`aa.<appli>`) : ses paramètres, listes et calculs (clés
// `aa.<appli>.*`) se voient ou se règlent à part. Sans droit donné, elle suit la famille « Paramètres du site ».
import { fail } from '../m_erreurs.mjs';
import { readApplicationData } from '../m_services/m_applications.mjs';

export const FAMILLES_REGLAGES = [
  { key: 'calculs', label: 'Calculs de base', page: 'calculs' },
  { key: 'formats', label: 'Formats et listes', page: 'formats' },
  { key: 'parametres', label: 'Paramètres du site', page: 'parametres' },
  { key: 'vocabulaire', label: 'Vocabulaire', page: 'vocabulaire' },
  { key: 'historique', label: 'Historique', page: 'historique' },
];
export const NIVEAUX_REGLAGES = ['aucun', 'voir', 'regler'];
const RANG = { aucun: 0, voir: 1, regler: 2 };

/** Préfixe d'une famille d'application autonome. */
export const FAMILLE_APPLICATION_PREFIX = 'aa.';

/** Une famille par application autonome déclarée (donnees.json), réglée sur la page Paramètres du site. */
export const FAMILLES_APPLICATIONS = readApplicationData()
  .map((d) => ({ key: `${FAMILLE_APPLICATION_PREFIX}${d.application}`, label: `Application ${d.libelle ?? d.application}`, page: 'parametres', application: d.application, suit: 'parametres' }))
  .sort((a, b) => a.key.localeCompare(b.key));

/** Toutes les familles : celles des pages de Réglages, puis une par application autonome. */
export const TOUTES_LES_FAMILLES = [...FAMILLES_REGLAGES, ...FAMILLES_APPLICATIONS];
const FAMILLES = new Set(TOUTES_LES_FAMILLES.map((f) => f.key));
const APPLICATIONS = new Set(FAMILLES_APPLICATIONS.map((f) => f.application));

/** Affectations de paramètres déclarées par les modules (clé → famille de réglages). */
const FAMILLES_PAR_PARAMETRE = new Map();

/** Associe une clé de paramètre à une famille de réglages (ex. `'formats'`). */
export function m_declarerParametreFamille(key, famille) {
  FAMILLES_PAR_PARAMETRE.set(key, famille);
}

/** Famille d'un paramètre, d'après sa clé. */
export function familleDuParametre(key) {
  const k = String(key ?? '');
  if (FAMILLES_PAR_PARAMETRE.has(k)) return FAMILLES_PAR_PARAMETRE.get(k);
  // Réglages d'une application autonome : `aa.<appli>.*`, et ses calculs, noms et listes (`calcul.aa.<appli>.*`…).
  const app = /^(?:[a-z-]+\.)?aa\.([a-z][a-z0-9-]*)\./.exec(k)?.[1];
  if (app && APPLICATIONS.has(app)) return `${FAMILLE_APPLICATION_PREFIX}${app}`;
  if (k.startsWith('metric.') || k.startsWith('metric-label.') || k.startsWith('calcul.') || k.startsWith('calcul-source.') || k.startsWith('saisie-')) return 'calculs';
  if (k.startsWith('format.') || k.startsWith('liste.')) return 'formats';
  if (k.startsWith('vocabulaire.') || k.startsWith('rjsf.')) return 'vocabulaire';
  return 'parametres';
}

/** Toutes les familles au même niveau. */
export const tousLesDroits = (niveau) => Object.fromEntries(TOUTES_LES_FAMILLES.map((f) => [f.key, niveau]));

/**
 * Ce qu'une route d'administration demande : `{ famille, niveau }`, `{ famille: '*', niveau: 'voir' }` (au moins une
 * famille visible : la réponse est filtrée par le module) ou `null` (réservée à l'administration).
 */
export function familleDeLaRoute(method, path) {
  const lecture = method === 'GET';
  const niveau = lecture ? 'voir' : 'regler';
  let m;
  if (path === '/api/admin/parameters' && lecture) return { famille: '*', niveau: 'voir' };
  if ((m = /^\/api\/admin\/parameters\/([^/]+)(\/reset)?$/.exec(path))) {
    let key;
    try { key = decodeURIComponent(m[1]); } catch { fail('VALIDATION', 'Clé de paramètre invalide.'); }
    return { famille: familleDuParametre(key), niveau };
  }
  if (path.startsWith('/api/admin/reglages/droits')) return null;
  // Carte des réglages : lue par la Vue d'ensemble, ouverte dès qu'une famille se voit.
  if (path === '/api/admin/reglages/carte' && lecture) return { famille: '*', niveau: 'voir' };
  if (path === '/api/admin/reglages/saisies' && lecture) return { famille: 'calculs', niveau: 'voir' };
  if (path === '/api/admin/reglages/sources' && lecture) return { famille: 'vocabulaire', niveau: 'voir' };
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
  const donnes = ligne?.familles ?? {};
  const droits = { ...tousLesDroits('aucun'), ...donnes };
  // Une application sans droit donné suit la famille « Paramètres du site » (droits donnés avant les familles d'applications).
  for (const f of FAMILLES_APPLICATIONS) if (!(f.key in donnes)) droits[f.key] = droits[f.suit];
  for (const k of Object.keys(droits)) if (!FAMILLES.has(k)) delete droits[k];
  return droits;
}

/** Valide des droits saisis : chaque famille connue, chaque niveau admis. */
export function validerDroits(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('VALIDATION', 'Les droits sont attendus, famille par famille.', { field: 'familles' });
  const out = tousLesDroits('aucun');
  // Une famille d'application non précisée suit « Paramètres du site », comme dans droitsEffectifs.
  for (const f of FAMILLES_APPLICATIONS) if (!(f.key in input)) out[f.key] = NIVEAUX_REGLAGES.includes(input[f.suit]) ? input[f.suit] : 'aucun';
  for (const [f, n] of Object.entries(input)) {
    if (!FAMILLES.has(f)) fail('VALIDATION', `Famille de réglages inconnue : ${f}.`, { field: 'familles', famille: f });
    if (!NIVEAUX_REGLAGES.includes(n)) fail('VALIDATION', `Niveau inconnu : ${n} (attendu : ${NIVEAUX_REGLAGES.join(', ')}).`, { field: 'familles', famille: f });
    out[f] = n;
  }
  return out;
}
