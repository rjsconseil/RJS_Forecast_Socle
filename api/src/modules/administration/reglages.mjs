// Section technique Réglages : journal des réglages et points de restauration (tables REG_).
// - Le journal se lit dans l'historique complet que chaque paramètre garde de ses valeurs : qui a changé quoi, quand,
//   avant → après, avec la note. Ordre stable : le plus récent d'abord, puis la révision, puis la clé.
// - Export / import : les réglages du site dans un fichier JSON ; un fichier importé devient un point de restauration,
//   qu'on restaure ensuite (tout ou rien) après avoir vu ce qu'il change.
// - Un point de restauration photographie la valeur de chaque paramètre (collection `settingsSnapshots`, table
//   REG_settings_snapshots). Restaurer remet en une seule écriture les paramètres qui ont changé depuis, après avoir
//   pris lui-même un point « avant restauration » : une restauration se défait donc comme elle s'est faite.
// - Un point peut aussi garder les préférences du profil qui le prend (paramètres de portée « profil » : formats,
//   style, page d'accueil). Seul ce profil les retrouve en restaurant ; pour un autre, elles sont laissées de côté.
import { randomUUID } from 'node:crypto';
import { objectById, tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { isDeepStrictEqual } from 'node:util';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { familleDuParametre, permet } from '../../../../m_moteur/api/m_settings/m_rights.mjs';
import { lireCleDApplication } from '../../../../m_moteur/api/m_settings/m_app_services.mjs';

export const SNAPSHOT_PREFIX = 'rst';
const LABEL_MAX = 120;
const MAX_AUTO_SNAPSHOTS = 30;
const isLargeTextParam = (key) => key === 'vocabulaire.textes' || key.startsWith('vocabulaire.textes.');

/** Libellé d'un user au moment où il agit (gardé dans l'entrée : un user renommé ne réécrit pas l'histoire). */
export const authorOf = (stateOf, ctx) => (ctx?.userId ? { id: ctx.userId, label: objectById(stateOf(ctx).users, ctx.userId)?.label ?? null } : null);

/**
 * Journal des réglages : toutes les valeurs successives de tous les paramètres, la plus récente d'abord. Il se lit
 * dans sa table (REG_settings_journal, une ligne par changement, gardée même pour un paramètre retiré du code), puis
 * dans l'historique des paramètres pour les changements antérieurs à la table (même clé et même révision : une fois).
 * `familles` (facultatif) : ne garder que les paramètres de ces familles (droits du lecteur). Un comportement réglé pour
 * une application porte son nom, donné par `nomDeLApplication`.
 */
export function settingsJournal(parameters, state, { limit = 200, offset = 0, familles = null, nomDeLApplication = (id) => id } = {}) {
  const rows = new Map();
  const row = (key, h) => {
    const cible = lireCleDApplication(key);
    const d = parameters.defs.get(cible?.paramKey ?? key);
    return {
      key, label: d ? (cible ? `${nomDeLApplication(cible.appId)} · ${d.label}` : d.label) : key, group: d?.group ?? 'Paramètre retiré', module: d?.module ?? null, type: d?.type ?? null, famille: familleDuParametre(key),
      revision: h.revision, at: h.at, value: h.value, previous: h.previous ?? null, note: h.note ?? null,
      by: h.by ?? null, restoredFrom: h.restoredFrom ?? null, isDefault: h.isDefault ?? h.note === 'Retour au défaut du code',
    };
  };
  for (const j of tous(state.settingsJournal)) rows.set(`${j.key}#${j.revision}`, row(j.key, j));
  for (const p of parameters.effectiveList(state)) {
    for (const h of p.history) if (!rows.has(`${p.key}#${h.revision}`)) rows.set(`${p.key}#${h.revision}`, row(p.key, h));
  }
  const list = [...rows.values()].filter((r) => !familles || familles.includes(r.famille));
  list.sort((a, b) => String(b.at).localeCompare(String(a.at)) || b.revision - a.revision || a.key.localeCompare(b.key));
  return { entries: list.slice(offset, offset + limit), offset, total: list.length, parameters: new Set(list.map((r) => r.key)).size };
}

/** Photographie des paramètres : valeur, origine et révision de chacun (les gros dictionnaires restés par défaut ne sont pas recopiés). */
function valuesOf(parameters, state) {
  return Object.fromEntries(parameters.effectiveList(state).map((p) => {
    const isDefault = p.origin !== 'administration';
    return [p.key, { value: isDefault && isLargeTextParam(p.key) ? null : p.value, isDefault, revision: p.revision }];
  }));
}

/** Les préférences propres d'un profil : la valeur de chaque paramètre de portée « profil » (null : celle du site). */
function preferencesOf(parameters, state, userId) {
  return Object.fromEntries(parameters.parProfil().map((key) => {
    const p = parameters.effectivePourProfil(state, key, userId);
    return [key, p.profil?.propre ? p.value : null];
  }));
}

/**
 * Ce que changerait une restauration pour les préférences du profil `userId` : rien si le point n'en garde pas, et
 * `autreProfil` si elles sont celles d'un autre profil (laissées de côté).
 */
export function preferencesDiff(parameters, state, snapshot, userId) {
  const saved = snapshot.preferences;
  if (!saved) return { gardees: false, autreProfil: false, changes: [] };
  if (!userId || saved.userId !== userId) return { gardees: true, autreProfil: true, changes: [] };
  const now = preferencesOf(parameters, state, userId);
  const changes = [];
  for (const [key, to] of Object.entries(saved.values ?? {})) {
    if (!parameters.defs.has(key) || isDeepStrictEqual(now[key] ?? null, to ?? null)) continue;
    const p = parameters.effectivePourProfil(state, key, userId);
    changes.push({ key, label: p.label, group: p.group, from: now[key] ?? null, to: to ?? null, revision: p.profil?.revision ?? 0 });
  }
  return { gardees: true, autreProfil: false, changes };
}

/** Ce que changerait une restauration : paramètres dont la valeur diffère, et ceux du point qui n'existent plus. */
export function snapshotDiff(parameters, state, snapshot) {
  const changes = [];
  const ignored = [];
  for (const [key, saved] of Object.entries(snapshot.values ?? {})) {
    if (!parameters.defs.has(key)) { ignored.push(key); continue; }
    const now = parameters.effective(state, key);
    const nowDefault = now.origin !== 'administration';
    const savedValue = saved.isDefault && saved.value === null && isLargeTextParam(key) ? now.defaultValue : saved.value;
    if (isDeepStrictEqual(now.value, savedValue) && nowDefault === saved.isDefault) continue;
    changes.push({ key, label: now.label, group: now.group, from: now.value, to: savedValue, toDefault: saved.isDefault, revision: now.revision });
  }
  return { changes, ignored };
}

function snapshotRow(parameters, state, s, userId, { droits = null } = {}) {
  const { changes, ignored } = snapshotDiff(parameters, state, s);
  const visibleChanges = droits
    ? changes.filter((c) => droits[familleDuParametre(c.key)] && droits[familleDuParametre(c.key)] !== 'aucun')
    : changes;
  const prefs = preferencesDiff(parameters, state, s, userId);
  return {
    id: s.id, label: s.label, note: s.note ?? null, at: s.at, by: s.by ?? null, automatic: !!s.automatic, imported: !!s.imported,
    parameters: Object.keys(s.values ?? {}).length, administered: Object.values(s.values ?? {}).filter((v) => !v.isDefault).length,
    changes: visibleChanges, ignored,
    preferences: prefs.gardees ? { profil: s.preferences.label ?? null, autreProfil: prefs.autreProfil, propres: Object.values(s.preferences.values ?? {}).filter((v) => v !== null).length, changes: prefs.changes } : null,
  };
}

/** `userId` : le profil qui lit (ce que la restauration changerait de ses préférences). */
export function snapshotList(parameters, state, userId = null, options = {}) {
  return [...tous(state.settingsSnapshots)]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .map((s) => snapshotRow(parameters, state, s, userId, options));
}

function labelOf(input) {
  const label = typeof input?.label === 'string' ? input.label.trim() : '';
  if (!label) fail('VALIDATION', 'Donne un nom au point de restauration.', { field: 'label' });
  if (label.length > LABEL_MAX) fail('VALIDATION', `Nom trop long (${LABEL_MAX} caractères au plus).`, { field: 'label' });
  return label;
}

/** Identifiants des points automatiques les plus anciens à élaguer (lus sur l'état gelé, sans parcourir tx.draft). */
export function staleAutoSnapshotIds(state, keep = MAX_AUTO_SNAPSHOTS - 1) {
  return tous(state.settingsSnapshots)
    .filter((s) => s.automatic)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(keep)
    .map((s) => s.id);
}

/** Ajoute un point dans la transaction. Les points automatiques au-delà du plafond sont élagués via `pruneIds`. */
function addSnapshot(systeme, parameters, tx, { label, note = null, by = null, automatic = false, values = null, imported = false, preferencesDe = null, pruneIds = [] }) {
  const id = `${SNAPSHOT_PREFIX}_${randomUUID()}`;
  const preferences = preferencesDe ? { userId: preferencesDe.id, label: preferencesDe.label ?? null, values: preferencesOf(parameters, tx.draft, preferencesDe.id) } : null;
  const snapshot = { id, label, note, at: tx.now, by, automatic, ...(imported ? { imported: true } : {}), values: values ?? valuesOf(parameters, tx.draft), ...(preferences ? { preferences } : {}) };
  systeme.put(tx, 'settingsSnapshot', snapshot);
  if (automatic) {
    for (const staleId of pruneIds) if (staleId !== id) systeme.remove(tx, 'settingsSnapshot', staleId);
  }
  return snapshot;
}

/** `input.avecPreferences` : garder aussi les préférences du profil qui prend le point. */
export function createSnapshot(systeme, parameters, tx, input, by) {
  const note = typeof input?.note === 'string' && input.note.trim() ? input.note.trim() : null;
  if (input?.avecPreferences && !by?.id) fail('FORBIDDEN_BY_RULE', 'Choisissez d’abord votre profil : les préférences sont propres à chaque profil.');
  return addSnapshot(systeme, parameters, tx, { label: labelOf(input), note, by, preferencesDe: input?.avecPreferences ? by : null });
}

/**
 * Restaure un point : prend d'abord un point « avant restauration », puis réécrit chaque paramètre qui a changé
 * (valeur d'origine du code quand le point l'avait d'origine). Tout ou rien : une valeur refusée par les règles
 * d'aujourd'hui arrête la restauration sans rien écrire.
 */
export function restoreSnapshot(systeme, parameters, tx, id, by, { droits = null, pruneIds = [] } = {}) {
  const snapshot = systeme.get(tx.draft, 'settingsSnapshot', id);
  if (!snapshot) fail('NOT_FOUND', 'Point de restauration inconnu.', { id });
  const { changes, ignored } = snapshotDiff(parameters, tx.draft, snapshot);
  if (droits) {
    for (const c of changes) {
      const famille = familleDuParametre(c.key);
      if (!permet(droits, famille, 'regler')) {
        fail('FORBIDDEN', `Tu ne peux pas restaurer un réglage de la famille « ${famille} ».`, { key: c.key, famille });
      }
    }
  }
  const prefs = preferencesDiff(parameters, tx.draft, snapshot, by?.id ?? null);
  if (!changes.length && !prefs.changes.length) {
    tx.unchanged = true;
    return { restored: [], preferences: [], preferencesAutreProfil: prefs.autreProfil, ignored, before: null };
  }
  const before = addSnapshot(systeme, parameters, tx, { label: `Avant restauration de « ${snapshot.label} »`, by, automatic: true, preferencesDe: prefs.changes.length ? by : null, pruneIds });
  const note = `Restauration de « ${snapshot.label} »`;
  // Deux réglages peuvent se contrôler l'un l'autre (séparateur décimal et séparateur des milliers) : une valeur refusée
  // tant que l'autre n'est pas revenue est reprise au tour suivant. Un tour sans progrès rend le refus et n'écrit rien.
  let attente = changes;
  while (attente.length) {
    const refus = [];
    let premier = null;
    for (const c of attente) {
      const current = parameters.effective(tx.draft, c.key);
      const value = c.toDefault ? current.defaultValue : c.to;
      try {
        parameters.write(tx, c.key, value, { expectedRevision: current.revision, note, isDefault: c.toDefault, by, restoredFrom: snapshot.id });
      } catch (err) {
        if (err?.code !== 'VALIDATION') throw err;
        premier ??= err;
        refus.push(c);
      }
    }
    if (refus.length === attente.length) throw premier;
    attente = refus;
  }
  // Les préférences du profil, dans la même écriture : chacune entre dans son journal (Mon compte).
  for (const c of prefs.changes) parameters.writeProfil(tx, by.id, c.key, c.to, { expectedRevision: c.revision, note });
  return { restored: changes.map((c) => c.key), preferences: prefs.changes.map((c) => c.key), preferencesAutreProfil: prefs.autreProfil, ignored, before: before.id };
}

export const EXPORT_FORMAT = 'rjs-forecast-reglages';
export const EXPORT_VERSION = 1;

/** Les réglages du site dans un fichier : la valeur de chaque paramètre autorisé en lecture et s'il garde son origine. */
export function exportSettings(parameters, state, at, { droits = null } = {}) {
  const list = parameters.effectiveList(state).filter((p) => !droits || permet(droits, familleDuParametre(p.key), 'voir'));
  const values = Object.fromEntries(list.map((p) => [p.key, { value: p.value, isDefault: p.origin !== 'administration' }]));
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt: at, parameters: Object.keys(values).length, values };
}

/**
 * Importe un fichier de réglages comme point de restauration (rien n'est appliqué tout de suite). Chaque valeur est
 * vérifiée par les règles d'aujourd'hui de son paramètre et par les droits par famille du demandeur : une seule valeur
 * refusée ou non autorisée et rien n'est importé.
 */
export function importSettings(systeme, parameters, tx, input, by, { droits = null } = {}) {
  const file = input?.fichier;
  if (!file || typeof file !== 'object' || file.format !== EXPORT_FORMAT) fail('VALIDATION', 'Ce fichier n’est pas un export des réglages du site.', { field: 'fichier' });
  if (file.version !== EXPORT_VERSION) fail('VALIDATION', `Version de fichier non prise en charge (${file.version}).`, { field: 'fichier' });
  if (!file.values || typeof file.values !== 'object' || Array.isArray(file.values)) fail('VALIDATION', 'Le fichier ne contient aucun réglage.', { field: 'fichier' });
  const values = {};
  const ignored = [];
  // Les valeurs se contrôlent entre elles telles que le fichier les donne, pas contre celles d'aujourd'hui.
  const apres = Object.create(tx.draft, { parameters: { value: { ...tx.draft.parameters } } });
  for (const [key, saved] of Object.entries(file.values)) {
    if (parameters.defs.has(key)) apres.parameters[key] = { key, value: saved?.value, isDefault: saved?.isDefault === true, revision: 0 };
  }
  for (const [key, saved] of Object.entries(file.values)) {
    if (!parameters.defs.has(key)) { ignored.push(key); continue; }
    if (droits) {
      const famille = familleDuParametre(key);
      if (!permet(droits, famille, 'regler')) {
        fail('FORBIDDEN', `Tu ne peux pas importer un réglage de la famille « ${famille} ».`, { key, famille });
      }
    }
    const isDefault = saved?.isDefault === true;
    const current = parameters.effective(tx.draft, key);
    const value = isDefault ? current.defaultValue : saved?.value;
    try {
      parameters.validate(apres, key, value);
    } catch (err) {
      fail('VALIDATION', `Valeur refusée pour « ${current.label} » : ${err.message}`, { key });
    }
    values[key] = { value, isDefault, revision: 0 };
  }
  if (!Object.keys(values).length) fail('VALIDATION', 'Aucun réglage de ce fichier n’est connu du site.', { field: 'fichier' });
  const label = input?.label ? labelOf(input) : `Import du ${String(file.exportedAt ?? '').slice(0, 10) || 'fichier'}`;
  const snapshot = addSnapshot(systeme, parameters, tx, { label, note: `Importé d’un fichier exporté le ${file.exportedAt ?? '?'}.`, by, values, imported: true });
  return { snapshot: { id: snapshot.id }, parameters: Object.keys(values).length, ignored };
}
