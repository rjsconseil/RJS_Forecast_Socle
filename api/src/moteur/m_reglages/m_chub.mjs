// Registre générique d'interface active CHUB (Enveloppe JS Moteur N-1 — 100 % agnostique produit).
// Enregistre les paramètres site `chub.interfaceActive` (id entier positif >= 1), `chub.verrouillerInterfacesInactives`
// et `chub.exposerVuesMiddleware`, et résout l'interface active depuis la table SQL `M_interfaces` (avec repli garanti
// sur l'interface standard si toutes les lignes ont `actif = false`).
import { fail } from '../m_erreurs.mjs';

export const CHUB_INTERFACE_PARAM = 'chub.interfaceActive';
export const CHUB_LOCK_INACTIVE_PARAM = 'chub.verrouillerInterfacesInactives';
export const CHUB_EXPOSE_MIDDLEWARE_PARAM = 'chub.exposerVuesMiddleware';

const normRow = (row) => ({
  id: Number(row.id),
  code: String(row.code),
  label: String(row.libelle ?? row.label ?? row.code),
  libelle: String(row.libelle ?? row.label ?? row.code),
  role: row.role === 'standard' ? 'standard' : 'specifique',
  basePath: String(row.basePath),
  description: String(row.description ?? ''),
  actif: Boolean(row.actif),
  parametres: row.parametres && typeof row.parametres === 'object' && !Array.isArray(row.parametres) ? row.parametres : {},
});

/** Résout une valeur d'identifiant (entier >= 1 ou code historique) vers un id entier connu, sinon null. */
export function resoudreInterfaceId(value, interfaces) {
  if (Number.isInteger(value) && value >= 1) {
    return interfaces.some((i) => i.id === value) ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (/^[1-9]\d*$/.test(trimmed)) {
      const n = Number.parseInt(trimmed, 10);
      return interfaces.some((i) => i.id === n) ? n : null;
    }
    const byCode = interfaces.find((i) => i.code === trimmed);
    if (byCode) return byCode.id;
  }
  return null;
}

export function registerChubInterface(parameters, { interfaces = [], defautId = 1 } = {}) {
  if (!interfaces.length) return;
  const rows = interfaces.map(normRow).sort((a, b) => a.id - b.id);
  const standard = rows.find((r) => r.id === defautId) ?? rows.find((r) => r.role === 'standard') ?? rows[0];
  const choices = rows.map((r) => r.id);
  const choiceLabels = Object.fromEntries(rows.map((r) => [String(r.id), `${r.id} · ${r.label}`]));

  parameters.register({
    key: CHUB_INTERFACE_PARAM,
    module: 'administration',
    group: 'CHUB',
    scope: 'global',
    type: 'integer',
    min: 1,
    default: standard.id,
    choices,
    choiceLabels,
    readStored: (v) => resoudreInterfaceId(v, rows) ?? standard.id,
    label: 'Interface active (ID entier · table M_interfaces)',
    description: 'Identifiant numérique de l’interface chargée par la page neutre /forecast (synchronisé avec M_interfaces.actif). Sans sélection, le back-office charge l’interface standard (id = 1).',
    validate: (v) => {
      if (!Number.isInteger(v) || !choices.includes(v)) {
        fail('VALIDATION', `Identifiant d’interface inconnu : choix admis (${rows.map((r) => `${r.id} = ${r.label}`).join(', ')}).`, { field: 'value' });
      }
    },
  });

  parameters.register({
    key: CHUB_LOCK_INACTIVE_PARAM,
    module: 'administration',
    group: 'CHUB',
    scope: 'global',
    type: 'boolean',
    default: false,
    label: 'Verrouiller les interfaces inactives',
    description: 'Lorsqu’activé, tout accès direct à une interface autre que l’interface active est automatiquement redirigé vers la porte d’entrée neutre /forecast.',
  });

  parameters.register({
    key: CHUB_EXPOSE_MIDDLEWARE_PARAM,
    module: 'administration',
    group: 'CHUB',
    scope: 'global',
    type: 'boolean',
    default: true,
    label: 'Exposer les vues de test des middlewares',
    description: 'Affiche ou débranche sur l’accueil et par routage les interfaces de recette des middlewares (Budget, Patrimoine, Cycle).',
  });
}

/**
 * Résout l'état CHUB depuis les lignes réelles de la table SQL `M_interfaces` (ou repli catalogue `sansBase`)
 * et les paramètres d'administration.
 * Priorité :
 *   1. Ligne `M_interfaces.actif = true` (source de vérité directe en base — prise en compte immédiate sans redémarrage) ;
 *   2. Paramètre `chub.interfaceActive` (si non par défaut) ;
 *   3. Interface standard (`role = 'standard'`, id = 1).
 * @param {any} parameters
 * @param {any} state
 * @param {{ interfaces?: readonly any[], defautId?: number, rowsBase?: readonly any[] | null, paramBase?: any }} [options]
 */
export function chubInterfaceOf(parameters, state, { interfaces = [], defautId = 1, rowsBase = null, paramBase = undefined } = {}) {
  const rows = (Array.isArray(rowsBase) && rowsBase.length ? rowsBase : interfaces).map(normRow).sort((a, b) => a.id - b.id);
  const standard = rows.find((r) => r.id === defautId) ?? rows.find((r) => r.role === 'standard') ?? rows[0] ?? null;
  const eff = parameters.defs.has(CHUB_INTERFACE_PARAM) ? parameters.effective(state, CHUB_INTERFACE_PARAM) : null;
  const verrouiller = parameters.defs.has(CHUB_LOCK_INACTIVE_PARAM) ? Boolean(parameters.value(state, CHUB_LOCK_INACTIVE_PARAM)) : false;
  const exposerMiddleware = parameters.defs.has(CHUB_EXPOSE_MIDDLEWARE_PARAM) ? Boolean(parameters.value(state, CHUB_EXPOSE_MIDDLEWARE_PARAM)) : true;

  const activeRow = rows.find((r) => r.actif) ?? null;
  const paramRaw = paramBase !== undefined ? paramBase : (eff?.origin === 'administration' ? eff.value : null);
  const paramId = resoudreInterfaceId(paramRaw, rows);
  const selected = activeRow ?? (paramId ? rows.find((r) => r.id === paramId) : null) ?? standard;
  const origin = activeRow
    ? (eff?.origin === 'administration' && resoudreInterfaceId(eff.value, rows) === activeRow.id ? 'administration' : 'base')
    : (paramId ? (paramBase !== undefined ? 'base' : eff?.origin ?? 'administration') : 'défaut du code');

  return {
    activeId: selected?.id ?? null,
    active: selected?.code ?? null,
    defaultId: standard?.id ?? null,
    default: standard?.code ?? null,
    origin,
    verrouillerInterfacesInactives: verrouiller,
    exposerVuesMiddleware: exposerMiddleware,
    interfaces: rows,
  };
}

/** Écriture dérivée (`sgbd.ecrituresDerivees`) : synchronise atomiquement `M_interfaces.actif` dans la transaction SQL. */
export function requetesSyncChubInterface(change) {
  const requetes = [];
  for (const [collection, id, objet] of change.upserts ?? []) {
    if (collection !== 'parameters' || id !== CHUB_INTERFACE_PARAM) continue;
    const val = !objet?.isDefault && Number.isInteger(objet?.value) ? objet.value : null;
    requetes.push({ text: 'CALL "M_PROC_activer_interface"($1::integer)', values: [val] });
  }
  return requetes;
}
