// Paramètres effectifs du socle, administrés par le module Administration.
// Chaque module déclare ses paramètres (défaut, type, portée) ; une valeur administrée garde
// révision et historique. Portée `profil` : la valeur du site, que chaque profil peut remplacer pour lui seul
// (table REG_profile_parameters, rangée dans la partition du profil). Les invariants (unicité du triplet, références) ne sont jamais des paramètres.
import { isDeepStrictEqual } from 'node:util';
import { fail } from '../m_errors.mjs';
import { parseFormula } from '../m_validation.mjs';
import { familleDuParametre } from './m_rights.mjs';
import { currentRuntime } from '../m_context.mjs';

/** Portées d'un paramètre : commun au site, ou réglable par chaque profil pour lui-même. */
export const PORTEES = ['global', 'profil'];

/** Identifiant de la valeur propre d'un profil. */
export const idDeProfil = (userId, key) => `${userId}~${key}`;

export class Parameters {
  #socle;

  constructor(socle) {
    this.#socle = socle;
    this.defs = new Map();
  }

  register(def) {
    if (this.defs.has(def.key)) throw new Error(`Paramètre déjà déclaré : ${def.key}`);
    if (def.modulableParApplication && (def.scope ?? 'global') !== 'global') throw new Error(`Paramètre ${def.key} : seul un réglage commun au site se décline par application.`);
    if (def.scope && !PORTEES.includes(def.scope)) throw new Error(`Paramètre ${def.key} : portée inconnue (${def.scope}).`);
    this.defs.set(def.key, { scope: 'global', group: 'Général', ...def });
  }

  definition(key) {
    const def = this.defs.get(key);
    if (!def) fail('NOT_FOUND', 'Paramètre inconnu.', { key });
    return def;
  }

  /** Valeur d'origine lue dans les catalogues PostgreSQL (`M_lists`, `M_formulas`, `M_settings`), sinon code. */
  #defaultOf(key, def) {
    const catalogues = currentRuntime()?.catalogues;
    if (!catalogues) return def.default;
    if (key.startsWith('liste.')) {
      const liste = catalogues.listesParCle?.get(key.slice('liste.'.length));
      if (liste) return liste.valeurs;
    }
    if (key.startsWith('calcul.') || key.startsWith('metric.')) {
      const cleFormule = key.slice(key.indexOf('.') + 1);
      const f = catalogues.formulesOrigine?.get(cleFormule);
      if (f) return f.formule;
    }
    const reg = catalogues.reglages?.get(key);
    if (reg) return reg.origine === null && def.default === undefined ? undefined : reg.origine;
    return def.default;
  }

  effective(state, key) {
    const def = this.definition(key);
    const defaultValue = this.#defaultOf(key, def);
    const stored = state.parameters[key];
    return {
      key,
      label: def.label,
      description: def.description ?? null,
      module: def.module,
      group: def.group,
      type: def.type,
      scope: def.scope,
      unit: def.unit ?? null,
      min: def.min ?? null,
      max: def.max ?? null,
      ...(def.choices ? { choices: def.choices } : {}),
      ...(def.choiceLabels ? { choiceLabels: def.choiceLabels } : {}),
      ...(def.modulableParApplication ? { modulableParApplication: true } : {}),
      value: stored && !stored.isDefault ? (def.readStored?.(stored.value) ?? stored.value) : defaultValue,
      defaultValue,
      origin: stored && !stored.isDefault ? 'administration' : 'défaut du code',
      revision: stored?.revision ?? 0,
      updatedAt: stored?.updatedAt ?? null,
      history: stored?.history ?? [],
    };
  }

  value(state, key) {
    return this.effective(state, key).value;
  }

  /** Les paramètres que chaque profil peut régler pour lui-même (portée `profil`). */
  parProfil() {
    return [...this.defs.values()].filter((d) => d.scope === 'profil').map((d) => d.key);
  }

  /**
   * La valeur d'un paramètre pour un profil : la sienne s'il l'a réglée (portée `profil`), sinon celle du site.
   * `valeurDuSite` garde la valeur commune, pour la montrer à côté. Une préférence rendue au site garde sa ligne
   * (et son historique) avec `value: null` : elle suit alors la valeur du site.
   */
  effectivePourProfil(state, key, userId) {
    const site = this.effective(state, key);
    const row = site.scope === 'profil' && userId ? state.profileParameters?.[idDeProfil(userId, key)] : null;
    if (!row) return { ...site, valeurDuSite: site.value, profil: null };
    const profil = { revision: row.revision, updatedAt: row.updatedAt, propre: row.value !== null && row.value !== undefined, history: row.history ?? [] };
    if (!profil.propre) return { ...site, valeurDuSite: site.value, profil };
    return { ...site, value: row.value, origin: 'profil', valeurDuSite: site.value, profil };
  }

  /**
   * Écrit la valeur propre d'un profil (paramètre de portée `profil`) ; `null` : revenir à la valeur du site.
   * Chaque changement entre dans l'historique de la ligne (journal des préférences du profil, dans sa partition) :
   * date, avant → après, note. La ligne n'est jamais supprimée, pour garder ce journal.
   */
  writeProfil(tx, userId, key, value, { expectedRevision, note = null }) {
    const def = this.definition(key);
    if (def.scope !== 'profil') fail('FORBIDDEN_BY_RULE', 'Ce paramètre est commun à tout le site : il ne se règle pas par profil.', { key });
    const id = idDeProfil(userId, key);
    const current = tx.draft.profileParameters?.[id] ?? null;
    if ((current?.revision ?? 0) !== expectedRevision) fail('STALE_VERSION', 'Cette préférence a été modifiée entre-temps.', { key, expectedRevision, currentRevision: current?.revision ?? 0 });
    const previous = current?.value ?? null;
    if (value === null && previous === null) {
      tx.unchanged = true;
      return this.effectivePourProfil(tx.draft, key, userId);
    }
    const effectiveValue = value === null ? this.value(tx.draft, key) : value;
    this.validate(tx.draft, key, effectiveValue, { userId });
    if (value !== null && isDeepStrictEqual(value, previous)) {
      tx.unchanged = true;
      return this.effectivePourProfil(tx.draft, key, userId);
    }
    const revision = (current?.revision ?? 0) + 1;
    const entry = { revision, value, previous, at: tx.now, note };
    // `userId` : la ligne vit dans la partition du profil, chargée avec ses propres données.
    tx.draft.profileParameters[id] = { id, userId, key, value, revision, updatedAt: tx.now, history: [...(current?.history ?? []), entry] };
    tx.updated.push({ kind: 'profileParameter', id });
    return this.effectivePourProfil(tx.draft, key, userId);
  }

  /** Journal des préférences d'un profil : chaque changement de chacune, le plus récent d'abord. */
  journalDuProfil(state, userId) {
    const entries = [];
    for (const key of this.parProfil()) {
      const p = this.effectivePourProfil(state, key, userId);
      for (const h of p.profil?.history ?? []) entries.push({ key, label: p.label, group: p.group, ...h });
    }
    entries.sort((a, b) => String(b.at).localeCompare(String(a.at)) || b.revision - a.revision || a.key.localeCompare(b.key));
    return entries;
  }

  /** Valeur propre d'une préférence telle qu'elle était juste après `at` (null : la valeur du site). */
  valeurDuProfilA(state, userId, key, at) {
    const p = this.effectivePourProfil(state, key, userId);
    let v = null;
    for (const h of p.profil?.history ?? []) if (String(h.at) <= String(at)) v = h.value;
    return v;
  }

  /**
   * Remet toutes les préférences d'un profil dans l'état où elles étaient juste après `at` (un moment du journal).
   * Chaque préférence qui change reçoit une entrée « Retour à l'état du … » : la restauration se défait donc comme
   * elle s'est faite, depuis le même journal.
   */
  restaurerProfil(tx, userId, at) {
    if (typeof at !== 'string' || !at) fail('VALIDATION', 'Le moment à restaurer (at) est requis.', { field: 'at' });
    let attente = [];
    for (const key of this.parProfil()) {
      const cible = this.valeurDuProfilA(tx.draft, userId, key, at);
      const now = this.effectivePourProfil(tx.draft, key, userId);
      const actuelle = now.profil?.propre ? now.value : null;
      if (!isDeepStrictEqual(cible, actuelle)) attente.push({ key, cible });
    }
    // Convergence multi-passes : deux préférences interdépendantes (ex. séparateur décimal ↔ milliers)
    // peuvent s'inverser sans collision lorsqu'un premier tour libère l'autre valeur.
    const restored = [];
    while (attente.length) {
      const refus = [];
      for (const item of attente) {
        const { key, cible } = item;
        const effectiveTarget = cible === null ? this.value(tx.draft, key) : cible;
        if (!this.#valide(tx.draft, key, effectiveTarget, { userId })) {
          refus.push(item);
          continue;
        }
        const now = this.effectivePourProfil(tx.draft, key, userId);
        this.writeProfil(tx, userId, key, cible, { expectedRevision: now.profil?.revision ?? 0, note: `Retour à l’état du ${at}` });
        restored.push(key);
      }
      if (refus.length === attente.length) break;
      attente = refus;
    }
    if (!restored.length) tx.unchanged = true;
    else tx.unchanged = false;
    return restored;
  }

  #valide(state, key, value, options) {
    try { this.validate(state, key, value, options); return true; } catch { return false; }
  }

  effectiveList(state) {
    return [...this.defs.keys()].map((k) => this.effective(state, k));
  }

  /** Valide une valeur selon le type déclaré et, le cas échéant, la règle propre au module. */
  validate(state, key, value, { userId = null } = {}) {
    const def = this.definition(key);
    switch (def.type) {
      case 'formula':
        if (typeof value !== 'string') fail('VALIDATION', 'Une formule est attendue.', { key });
        parseFormula(value);
        break;
      case 'number':
        if (typeof value !== 'number' || !Number.isFinite(value)) fail('VALIDATION', 'Un nombre est attendu.', { key });
        break;
      case 'integer':
        if (!Number.isInteger(value)) fail('VALIDATION', 'Un entier est attendu.', { key });
        break;
      case 'text':
        if (typeof value !== 'string' || !value.trim()) fail('VALIDATION', 'Un texte non vide est attendu.', { key });
        break;
      case 'list':
        if (!Array.isArray(value)) fail('VALIDATION', 'Une liste est attendue.', { key });
        break;
      case 'object':
        if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('VALIDATION', 'Un objet { … } est attendu.', { key });
        break;
      case 'boolean':
        if (typeof value !== 'boolean') fail('VALIDATION', 'Vrai ou faux est attendu.', { key });
        break;
    }
    if (def.choices && !def.validate && !def.choices.includes(value)) fail('VALIDATION', `Valeur attendue parmi : ${def.choices.join(', ')}.`, { key });
    if (def.min !== undefined && value < def.min) fail('VALIDATION', `Valeur minimale : ${def.min}.`, { key });
    if (def.max !== undefined && value > def.max) fail('VALIDATION', `Valeur maximale : ${def.max}.`, { key });
    def.validate?.(value, state, this.#socle, { userId });
  }

  /**
   * Pour les dictionnaires volumineux (`vocabulaire.textes*`, ~450 Ko), l'historique et le journal ne gardent que le
   * différentiel des clés réellement modifiées, évitant d'enfler SYSTEM_PARTITION de ~1,8 Mo à chaque édition (REV-09).
   */
  #compactHistoryDiff(key, previous, value) {
    const textes = key === 'vocabulaire.textes' || key.startsWith('vocabulaire.textes.');
    // Les textes sont une liste d'entrées { cle, texte } : on garde les seules entrées ajoutées, retirées ou réécrites.
    if (textes && Array.isArray(previous) && Array.isArray(value)) {
      const avant = new Map(previous.map((x) => [x?.cle, x]));
      const apres = new Map(value.map((x) => [x?.cle, x]));
      return {
        value: value.filter((x) => !isDeepStrictEqual(avant.get(x?.cle), x)),
        previous: previous.filter((x) => !isDeepStrictEqual(apres.get(x?.cle), x)),
        diff: true,
      };
    }
    if (
      textes
      && previous && value && typeof previous === 'object' && typeof value === 'object'
      && !Array.isArray(previous) && !Array.isArray(value)
    ) {
      const prevDiff = {};
      const nextDiff = {};
      const keys = new Set([...Object.keys(previous), ...Object.keys(value)]);
      for (const k of keys) {
        if (previous[k] !== value[k]) {
          if (k in previous) prevDiff[k] = previous[k];
          if (k in value) nextDiff[k] = value[k];
        }
      }
      return { value: nextDiff, previous: prevDiff, diff: true };
    }
    return { value, previous, diff: false };
  }

  /** Écrit une valeur administrée (dans une transaction Object Management). */
  write(tx, key, value, { expectedRevision, note, isDefault = false, by = null, restoredFrom = null }) {
    const current = this.effective(tx.draft, key);
    if (current.revision !== expectedRevision) {
      fail('STALE_VERSION', 'Ce paramètre a été modifié entre-temps.', { key, expectedRevision, currentRevision: current.revision, current });
    }
    this.validate(tx.draft, key, value);
    const revision = current.revision + 1;
    const compact = this.#compactHistoryDiff(key, current.value, value);
    const entry = {
      revision,
      value: compact.value,
      at: tx.now,
      note: note ?? null,
      previous: compact.previous,
      ...(compact.diff ? { diff: true } : {}),
      ...(by ? { by } : {}),
      ...(restoredFrom ? { restoredFrom } : {}),
    };
    tx.draft.parameters[key] = {
      key,
      value,
      isDefault,
      revision,
      updatedAt: tx.now,
      // Historique complet : le journal des réglages (section Réglages) remonte jusqu'au premier changement.
      history: [...current.history, entry],
    };
    tx.updated.push({ kind: 'parameter', id: key });
    // Journal des réglages (table REG_settings_journal) : une ligne par changement, gardée même si le paramètre
    // disparaît du code. Ses lignes n'ont pas de `userId` : elles restent dans la partition commune du site.
    if (tx.draft.settingsJournal) {
      const id = `${key}#${revision}`;
      // Pas dans `tx.updated` : le journal des écritures garde le paramètre changé, pas sa ligne de journal.
      tx.draft.settingsJournal[id] = { id, key, famille: familleDuParametre(key), ...entry, isDefault };
    }
    return this.effective(tx.draft, key);
  }

  /** Revient au défaut du code, en conservant l'historique et une révision croissante. */
  reset(tx, key, { expectedRevision, by = null, forceWrite = false, note = null }) {
    const current = this.effective(tx.draft, key);
    if (current.revision !== expectedRevision) fail('STALE_VERSION', 'Ce paramètre a été modifié entre-temps.', { key, current });
    if (current.origin !== 'administration' && !forceWrite) {
      tx.unchanged = true;
      return current;
    }
    return this.write(tx, key, current.defaultValue, { expectedRevision, note: note ?? 'Retour au défaut du code', isDefault: true, by });
  }
}
