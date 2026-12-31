// Applications N3 admissibles sur une pile métier CHUB (source unique dérivée des fiches `FICHES` du moteur principal).
// Sans dépendance lourde vers les modules API, utilisable aussi bien par `topologie:verifier`, `chub-stacks.mjs` que `chub-modules.mjs`.
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';

/** Identifiants d'applications N3 (niveau 3) autorisés sur une pile CHUB métier. */
export const CHUB_APPLICATIONS = Object.freeze(
  FICHES.filter((f) => f.moteur === 'principal').map((f) => f.id),
);

/** Valide une liste déclarée d'applications N3 et renvoie les erreurs éventuelles. */
export function validateChubApplications(applications, label = 'chub') {
  if (applications === null || applications === undefined) return [];
  if (!Array.isArray(applications)) return [`${label}.applications doit être une liste d’identifiants d’applications.`];
  const errors = [];
  const unknown = [];
  for (const raw of applications) {
    if (typeof raw !== 'string' || !raw.trim()) {
      errors.push(`${label}.applications doit être une liste d’identifiants d’applications.`);
      continue;
    }
    const id = raw.trim();
    if (!CHUB_APPLICATIONS.includes(id)) unknown.push(id);
  }
  if (unknown.length) {
    errors.push(`${label}.applications contient une application inconnue : ${[...new Set(unknown)].join(', ')} (possibles : ${CHUB_APPLICATIONS.join(', ')}).`);
  }
  return errors;
}

/**
 * Résout le lot effectif d'applications N3 d'une pile métier :
 *   - `delivery === 'nue'` → `[]` (services de base N0–N2 uniquement) ;
 *   - `applications == null` (omis) → tous les lots admissibles (`CHUB_APPLICATIONS`) ;
 *   - `applications: []` → `[]` (préserve les services de base N0–N2 uniquement) ;
 *   - `applications: [...]` → sous-ensemble validé et dédupliqué.
 */
export function resolveChubApplications({ delivery = 'demo', applications = null } = {}) {
  if (delivery === 'nue') return [];
  if (applications === null || applications === undefined) return [...CHUB_APPLICATIONS];
  if (!Array.isArray(applications)) {
    throw new Error(`Liste d’applications invalide : attendu un tableau (possibles : ${CHUB_APPLICATIONS.join(', ')}).`);
  }
  const normalized = [];
  const unknown = [];
  for (const raw of applications) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (!id || !CHUB_APPLICATIONS.includes(id)) unknown.push(String(raw));
    else if (!normalized.includes(id)) normalized.push(id);
  }
  if (unknown.length) {
    throw new Error(`Application inconnue dans le lot du CHUB : ${[...new Set(unknown)].join(', ')} (possibles : ${CHUB_APPLICATIONS.join(', ')}).`);
  }
  return normalized;
}
