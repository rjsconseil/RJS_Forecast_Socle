// Section technique Réglages : journal des réglages et points de restauration (tables REG_).
// - Le journal se lit dans l'historique que chaque paramètre garde de ses valeurs (50 dernières par paramètre) :
//   qui a changé quoi, quand, avant → après, avec la note.
// - Un point de restauration photographie la valeur de chaque paramètre (collection `settingsSnapshots`, table
//   REG_settings_snapshots). Restaurer remet en une seule écriture les paramètres qui ont changé depuis, après avoir
//   pris lui-même un point « avant restauration » : une restauration se défait donc comme elle s'est faite.
import { randomUUID } from 'node:crypto';
import { fail } from '../../socle/errors.mjs';

export const SNAPSHOT_PREFIX = 'rst';
const LABEL_MAX = 120;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Libellé d'un user au moment où il agit (gardé dans l'entrée : un user renommé ne réécrit pas l'histoire). */
export const authorOf = (stateOf, ctx) => (ctx?.userId ? { id: ctx.userId, label: stateOf(ctx).users?.[ctx.userId]?.label ?? null } : null);

/** Journal des réglages : toutes les valeurs successives de tous les paramètres, la plus récente d'abord. */
export function settingsJournal(parameters, state, { limit = 200 } = {}) {
  const rows = [];
  for (const p of parameters.effectiveList(state)) {
    for (const h of p.history) {
      rows.push({
        key: p.key, label: p.label, group: p.group, module: p.module, type: p.type,
        revision: h.revision, at: h.at, value: h.value, previous: h.previous ?? null, note: h.note ?? null,
        by: h.by ?? null, restoredFrom: h.restoredFrom ?? null, isDefault: h.note === 'Retour au défaut du code',
      });
    }
  }
  rows.sort((a, b) => String(b.at).localeCompare(String(a.at)) || a.key.localeCompare(b.key));
  return { entries: rows.slice(0, limit), total: rows.length, parameters: new Set(rows.map((r) => r.key)).size };
}

/** Photographie des paramètres : valeur, origine et révision de chacun. */
function valuesOf(parameters, state) {
  return Object.fromEntries(parameters.effectiveList(state).map((p) => [p.key, { value: p.value, isDefault: p.origin !== 'administration', revision: p.revision }]));
}

/** Ce que changerait une restauration : paramètres dont la valeur diffère, et ceux du point qui n'existent plus. */
export function snapshotDiff(parameters, state, snapshot) {
  const changes = [];
  const ignored = [];
  for (const [key, saved] of Object.entries(snapshot.values ?? {})) {
    if (!parameters.defs.has(key)) { ignored.push(key); continue; }
    const now = parameters.effective(state, key);
    const nowDefault = now.origin !== 'administration';
    if (same(now.value, saved.value) && nowDefault === saved.isDefault) continue;
    changes.push({ key, label: now.label, group: now.group, from: now.value, to: saved.value, toDefault: saved.isDefault, revision: now.revision });
  }
  return { changes, ignored };
}

function snapshotRow(parameters, state, s) {
  const { changes, ignored } = snapshotDiff(parameters, state, s);
  return {
    id: s.id, label: s.label, note: s.note ?? null, at: s.at, by: s.by ?? null, automatic: !!s.automatic,
    parameters: Object.keys(s.values ?? {}).length, administered: Object.values(s.values ?? {}).filter((v) => !v.isDefault).length,
    changes, ignored,
  };
}

export function snapshotList(parameters, state) {
  return Object.values(state.settingsSnapshots ?? {})
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .map((s) => snapshotRow(parameters, state, s));
}

function labelOf(input) {
  const label = typeof input?.label === 'string' ? input.label.trim() : '';
  if (!label) fail('VALIDATION', 'Donne un nom au point de restauration.', { field: 'label' });
  if (label.length > LABEL_MAX) fail('VALIDATION', `Nom trop long (${LABEL_MAX} caractères au plus).`, { field: 'label' });
  return label;
}

/** Ajoute un point dans la transaction. Les points restent jusqu'à ce qu'on les supprime (petits : une valeur par paramètre). */
function addSnapshot(parameters, tx, { label, note = null, by = null, automatic = false }) {
  const id = `${SNAPSHOT_PREFIX}_${randomUUID()}`;
  const snapshot = { id, label, note, at: tx.now, by, automatic, values: valuesOf(parameters, tx.draft) };
  tx.draft.settingsSnapshots[id] = snapshot;
  tx.updated.push({ kind: 'settingsSnapshot', id });
  return snapshot;
}

export function createSnapshot(parameters, tx, input, by) {
  const note = typeof input?.note === 'string' && input.note.trim() ? input.note.trim() : null;
  return addSnapshot(parameters, tx, { label: labelOf(input), note, by });
}

export function deleteSnapshot(tx, id) {
  if (!tx.draft.settingsSnapshots[id]) fail('NOT_FOUND', 'Point de restauration inconnu.', { id });
  delete tx.draft.settingsSnapshots[id];
  tx.updated.push({ kind: 'settingsSnapshot', id });
}

/**
 * Restaure un point : prend d'abord un point « avant restauration », puis réécrit chaque paramètre qui a changé
 * (valeur d'origine du code quand le point l'avait d'origine). Tout ou rien : une valeur refusée par les règles
 * d'aujourd'hui arrête la restauration sans rien écrire.
 */
export function restoreSnapshot(parameters, tx, id, by) {
  const snapshot = tx.draft.settingsSnapshots[id];
  if (!snapshot) fail('NOT_FOUND', 'Point de restauration inconnu.', { id });
  const { changes, ignored } = snapshotDiff(parameters, tx.draft, snapshot);
  if (!changes.length) {
    tx.unchanged = true;
    return { restored: [], ignored, before: null };
  }
  const before = addSnapshot(parameters, tx, { label: `Avant restauration de « ${snapshot.label} »`, by, automatic: true });
  const note = `Restauration de « ${snapshot.label} »`;
  for (const c of changes) {
    const current = parameters.effective(tx.draft, c.key);
    const value = c.toDefault ? current.defaultValue : c.to;
    parameters.write(tx, c.key, value, { expectedRevision: current.revision, note, isDefault: c.toDefault, by, restoredFrom: snapshot.id });
  }
  return { restored: changes.map((c) => c.key), ignored, before: before.id };
}
