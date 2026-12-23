// Calendrier : ce que la personne choisit de voir. Sources affichées, éléments terminés, regroupement, format,
// densité et indicateurs. Chaque choix passe par la permission de la configuration (`controlAllowed`), se voit tout
// de suite, puis part à l'enregistrement par les sorties du composant.
import { computed, signal } from '@angular/core';
import { CalendarDisplayPreferences, displayDefaults, resolveDisplayPreferences } from './calendar-display-preferences';
import { CalendarFormatEditor } from './calendar-format-editor';
import { FORMAT_FIELDS, availableFormats } from './calendar-formats';
import {
  CalendarData,
  CalendarDisplayChoice,
  CalendarFormat,
  CalendarFormatField,
  CalendarIndicatorKey,
} from './calendar.models';
import { extractEventGroups, filterCalendarEvents, groupLibraryByOrigin } from './calendar-view.helpers';

/** Ce que les choix lisent du composant et lui rendent. */
export interface ChoicesHost {
  data(): CalendarData | null;
  initialGroup: string;
  /** Le regroupement choisi est gardé dans l'adresse. */
  syncGroup(group: string): void;
  /** L'affichage change : les aperçus ouverts se referment. */
  releasePeeks(): void;
  saveSources(ids: string[] | null): void;
  savePreferences(choice: CalendarDisplayChoice | null): void;
  saveFormats(formats: CalendarFormat[]): void;
}

export class CalendarChoices {
  readonly hidden = signal<ReadonlySet<string>>(new Set());
  readonly includeDone = signal(true);
  readonly group = signal('all');
  readonly preferences = signal<CalendarDisplayPreferences | null>(null);

  readonly elements = computed(() => this.host.data()?.elements ?? []);
  readonly visibleSourceCount = computed(() => this.elements().filter((el) => !this.hidden().has(el.id)).length);
  readonly indicators = computed(() => (this.host.data()?.indicators ?? []).filter((indicator) => this.indicatorShown(indicator.key)));
  /** Sources proposées au branchement, rangées par provenance. */
  readonly library = computed(() => groupLibraryByOrigin(this.host.data()?.library ?? []));
  /** Regroupements présents (projets, Budgets…), pour le filtre. */
  readonly groups = computed(() => extractEventGroups(this.host.data()?.events ?? []));
  /** Repères affichés : éléments visibles, terminés selon le choix, regroupement choisi. */
  readonly events = computed(() =>
    filterCalendarEvents(this.host.data()?.events ?? [], this.hidden(), this.includeDone(), this.group()));

  /** Formats créés par la personne et brouillon en cours : voir calendar-format-editor.ts. */
  readonly formatEditor: CalendarFormatEditor = new CalendarFormatEditor({
    formats: () => this.formats(),
    current: () => this.format(),
    allowed: () => this.controlAllowed('fields'),
    chosen: () => this.preferences()?.format,
    choose: (id) => this.chooseFormat(id),
    resetChoice: () => this.save({ format: this.host.data()?.display.format ?? 'standard' }),
    changed: (next) => this.host.saveFormats(next),
  });
  /** Formats proposés : livrés, de la configuration, puis ceux de la personne ; tous s'appellent par leur id. */
  readonly formats = computed<CalendarFormat[]>(() => availableFormats(this.host.data(), this.formatEditor.own()));
  /** Format en cours : celui choisi, sinon celui d'ouverture de la configuration, sinon le premier. */
  readonly format = computed<CalendarFormat>(() => {
    const all = this.formats();
    return all.find((f) => f.id === this.preferences()?.format) ?? all.find((f) => f.id === this.host.data()?.display.format) ?? all[0];
  });
  /** Champs montrés sur chaque événement, dans l'ordre du format (le total est celui du jour, dans la case). */
  readonly eventFields = computed(() => this.format().fields.filter((f) => f !== 'total'));
  readonly perCell = computed(() => this.preferences()?.perCell ?? this.format()?.perCell ?? this.host.data()?.display.perCell ?? 2);

  constructor(private readonly host: ChoicesHost) {
    this.group.set(host.initialGroup);
  }

  controlAllowed(key: keyof NonNullable<CalendarData['interaction']>['controls']) {
    return this.host.data()?.interaction?.access !== 'hidden' && this.host.data()?.interaction?.controls[key] !== false;
  }

  /** Première lecture : les éléments masqués viennent du paramétrage du calendrier. */
  hideByDefault(data: CalendarData) {
    this.hidden.set(new Set(data.elements.filter((el) => !el.visible).map((el) => el.id)));
  }
  /** Reprend les préférences enregistrées de la personne. */
  restore(data: CalendarData, group: string) {
    const preferences = resolveDisplayPreferences(data);
    this.preferences.set(preferences);
    this.formatEditor.own.set((data.formats ?? []).filter((x) => x.own));
    this.hidden.set(new Set(data.elements.filter((el) => !preferences.sources[el.id]).map((el) => el.id)));
    this.includeDone.set(preferences.includeDone);
    this.group.set(group);
  }

  selectGroup(group: string) {
    if (group === 'all' || this.groups().some((item) => item.key === group)) {
      this.group.set(group);
      this.host.syncGroup(group);
    }
  }
  setIncludeDone(includeDone: boolean) {
    if (!this.controlAllowed('completed')) return;
    this.includeDone.set(includeDone);
    this.save({ includeDone });
  }

  // ---------- sources ----------
  toggleElement(id: string) {
    if (!this.controlAllowed('sources')) return;
    this.hidden.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    this.save({ sources: Object.fromEntries(this.elements().map((el) => [el.id, !this.hidden().has(el.id)])) });
    this.host.releasePeeks();
  }
  showAllSources() {
    if (!this.controlAllowed('sources')) return;
    this.hidden.set(new Set());
    this.save({ sources: Object.fromEntries(this.elements().map((el) => [el.id, true])) });
  }
  plugSource(id: string) {
    if (!this.controlAllowed('sources')) return;
    this.host.saveSources([...this.elements().map((el) => el.id), id]);
  }
  unplugSource(id: string) {
    if (!this.controlAllowed('sources')) return;
    this.host.saveSources(this.elements().map((el) => el.id).filter((x) => x !== id));
  }

  // ---------- format, densité, indicateurs ----------
  showField(field: CalendarFormatField) {
    return this.format().fields.includes(field);
  }
  fieldLabel(field: CalendarFormatField) {
    return FORMAT_FIELDS.find((f) => f.key === field)?.label ?? field;
  }
  chooseFormat(id: string) {
    if (!this.controlAllowed('fields') || !this.formats().some((f) => f.id === id)) return;
    // Le format apporte sa densité : un choix de densité antérieur ne la masque plus.
    this.save({ format: id, perCell: null });
    this.host.releasePeeks();
  }
  setDensity(perCell: number) {
    if (!this.controlAllowed('density')) return;
    if (Number.isInteger(perCell) && perCell >= 0 && perCell <= 8) this.save({ perCell });
  }
  indicatorShown(key: CalendarIndicatorKey) {
    return this.preferences()?.indicators.includes(key) ?? true;
  }
  toggleIndicator(key: CalendarIndicatorKey) {
    if (!this.controlAllowed('indicators')) return;
    const current = this.preferences();
    if (!current) return;
    this.save({
      indicators: current.indicators.includes(key)
        ? current.indicators.filter((value) => value !== key)
        : [...current.indicators, key],
    });
    this.host.releasePeeks();
  }

  /** Revient à l'affichage de la configuration, y compris ses sources branchées. */
  resetDisplay() {
    const data = this.host.data();
    if (!data) return;
    const defaults = displayDefaults(data);
    this.hideByDefault(data);
    this.includeDone.set(defaults.includeDone);
    this.group.set('all');
    this.preferences.set(defaults);
    this.host.savePreferences(null);
    if (data.plugged) this.host.saveSources(null);
    this.formatEditor.draft.set(null);
    this.host.releasePeeks();
  }
  save(change: Partial<CalendarDisplayPreferences>) {
    const current = this.preferences();
    if (!current || !this.host.data()) return;
    const next = { ...current, ...change };
    this.preferences.set(next);
    this.host.savePreferences({ ...next });
  }
}
