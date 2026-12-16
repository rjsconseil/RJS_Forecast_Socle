import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CalendarInteraction, CalendarFormatField, CalendarLayout } from './calendar.models';
import { FORMAT_FIELDS, LAYOUTS, LAYOUT_LABELS } from './calendar-formats';
import { injectCalendarPresentation } from './presentation/calendar-presentation';
import { TextePipe } from '../core/textes';
import { inputChecked } from '../shared/dom-events';

interface ConfigFormat {
  id: string;
  libelle: string;
  disposition: CalendarLayout;
  champs: CalendarFormatField[];
  reperesParCase?: number;
}

interface Configuration {
  libelle: string;
  vue?: string;
  reperesParCase?: number;
  indicateurs?: string[];
  format?: string;
  formats?: ConfigFormat[];
  design?: string;
  effet?: string;
  elements: { id: string; libelle: string; disponible?: boolean; affiche?: boolean; branche?: boolean }[];
  interaction?: Partial<CalendarInteraction>;
}

/** Formats livrés par le module : toujours proposés, appelés par leur identifiant. */
const BUILT_IN = [
  { id: 'standard', label: 'Standard' },
  { id: 'compact', label: 'Compact' },
  { id: 'detaille', label: 'Détaillé' },
];

/**
 * Édite le contrat de l'instance (paramètre `calendrier.<id>`) sans modifier les règles métier ni le rendu
 * commun : accès au volet, commandes laissées à la personne, lecture initiale, sources (disponibles, branchées
 * et affichées au départ), formats propres à ce calendrier et format d'ouverture, indicateurs du survol.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'rjs-calendar-settings-editor',
  imports: [TextePipe, FormsModule],
  styles: [`
    :host { display: block; min-width: 0; }
    .settings-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(240px,100%),1fr)); gap: 1rem; }
    fieldset { min-width: 0; margin: 0 0 1rem; padding: 1rem; border: 1px solid var(--line, var(--palette-ardoise-87)); border-radius: 12px; }
    legend { font-weight: 650; padding: 0 .4rem; }
    label { display: flex; flex-wrap: wrap; align-items: center; gap: .65rem; margin: .7rem 0; }
    input[type=checkbox] { width: 1rem; height: 1rem; flex: 0 0 auto; }
    input[type=text], select { min-width: 0; flex: 1 1 180px; max-width: 100%; padding: .6rem; border: 1px solid var(--palette-ardoise-82); border-radius: 8px; background: var(--surface, white); color: inherit; }
    p, small { color: var(--muted, var(--palette-ardoise-45)); line-height: 1.5; }
    .source, .format { padding: .6rem 0; border-bottom: 1px solid var(--line, var(--palette-ardoise-90-b)); }
    .source:last-child, .format:last-of-type { border: 0; }
    .source-options, .format-fields { display: flex; flex-wrap: wrap; gap: .25rem 1rem; }
    .format-head { display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center; }
    .format-head > button, .add { border: 0; background: none; color: var(--link, var(--palette-bleu-48)); cursor: pointer; padding: 0; font: inherit; }
  `],
  template: `
    @if (config(); as c) {
      <p>{{ 'libelle.site.calendar-settings-editor.une-instance-un-reglage-commun-a-ses-pag' | texte }}</p>
      <div class="settings-grid">
        <fieldset><legend>{{ 'libelle.site.calendar-settings-editor.acces-a-sources-et-affichage' | texte }}</legend>
          <label>{{ 'libelle.site.calendar-settings-editor.presentation' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.acces-aux-reglages-du-calendrier' | texte" [ngModel]="c.interaction?.access ?? 'collapsed'" (ngModelChange)="interaction('access', $event)" [ngModelOptions]="{standalone:true}">
            <option value="collapsed">{{ 'libelle.site.calendar-settings-editor.volet-ferme-a-louverture' | texte }}</option>
            <option value="expanded">{{ 'libelle.site.calendar-settings-editor.volet-ouvert-a-larrivee' | texte }}</option>
            <option value="hidden">{{ 'libelle.site.calendar-settings-editor.masque-reglages-imposes' | texte }}</option>
          </select></label>
          <p>{{ 'libelle.site.calendar-settings-editor.commandes-que-lutilisateur-peut-modifier' | texte }}</p>
          @for (control of controls; track control.key) {
            <label><input type="checkbox" [checked]="c.interaction?.controls?.[control.key] !== false" [disabled]="c.interaction?.access === 'hidden'" (change)="controlValue(control.key, inputChecked($event))" />{{ control.label }}</label>
          }
        </fieldset>
        <fieldset><legend>{{ 'libelle.site.calendar-settings-editor.lecture-initiale' | texte }}</legend>
          <label>{{ 'libelle.site.calendar-settings-editor.vue' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.vue-initiale' | texte" [ngModel]="c.vue ?? 'mois'" (ngModelChange)="change('vue', $event)" [ngModelOptions]="{standalone:true}"><option value="semaine">{{ 'libelle.commun.semaine' | texte }}</option><option value="mois">{{ 'libelle.commun.mois' | texte }}</option><option value="annee">{{ 'libelle.commun.annee' | texte }}</option></select></label>
          <label>{{ 'libelle.site.calendar-settings-editor.evenements-par-case' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.nombre-initial-devenements-par-case' | texte" [ngModel]="c.reperesParCase ?? 2" (ngModelChange)="change('reperesParCase', $event)" [ngModelOptions]="{standalone:true}">@for (n of [0,1,2,3,4,5,6,7,8]; track n) {<option [ngValue]="n">{{n}}</option>}</select></label>
          <label>{{ 'libelle.site.calendar-settings-editor.format-douverture' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.format-daffichage-a-louverture' | texte" [ngModel]="c.format ?? 'standard'" (ngModelChange)="change('format', $event)" [ngModelOptions]="{standalone:true}">
            @for (f of formatChoices(); track f.id) { <option [value]="f.id">{{ f.label }}</option> }
          </select></label>
          <label>{{ 'libelle.site.calendar-settings-editor.design' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.design-a-louverture' | texte" [ngModel]="c.design ?? 'standard'" (ngModelChange)="change('design', $event === 'standard' ? undefined : $event)" [ngModelOptions]="{standalone:true}">
            @for (d of presentation.designs; track d.id) { <option [value]="d.id">{{ d.label }}</option> }
          </select></label>
          <label>{{ 'libelle.site.calendar-settings-editor.effets-daffichage' | texte }} <select [attr.aria-label]="'libelle.site.calendar-settings-editor.effets-daffichage-a-louverture' | texte" [ngModel]="c.effet ?? 'standard'" (ngModelChange)="change('effet', $event === 'standard' ? undefined : $event)" [ngModelOptions]="{standalone:true}">
            @for (e of presentation.effects; track e.id) { <option [value]="e.id">{{ e.label }}</option> }
          </select></label>
          <label><input type="checkbox" [checked]="c.interaction?.includeDone !== false" (change)="interaction('includeDone', inputChecked($event))" />{{ 'libelle.site.calendar-settings-editor.inclure-les-elements-termines' | texte }}</label>
          <small>{{ 'libelle.site.calendar-settings-editor.lapparence-et-les-effets-restent-definis' | texte }}</small>
        </fieldset>
      </div>
      <fieldset><legend>{{ 'libelle.site.calendar-settings-editor.sources-de-cette-instance' | texte }}</legend>
        <p>{{ 'libelle.site.calendar-settings-editor.disponible-lisible-dans-ce-calendrier-br' | texte }}</p>
        @for (source of c.elements; track source.id; let i = $index) {
          <div class="source"><strong>{{source.libelle}}</strong><div class="source-options">
            <label><input type="checkbox" [attr.aria-label]="source.libelle + ' · Disponible'" [checked]="source.disponible !== false" (change)="sourceValue(i, 'disponible', inputChecked($event))" />{{ 'libelle.site.calendar-settings-editor.disponible' | texte }}</label>
            <label><input type="checkbox" [attr.aria-label]="source.libelle + ' · Branchée au départ'" [checked]="source.branche !== false" [disabled]="source.disponible === false" (change)="sourceValue(i, 'branche', inputChecked($event))" />{{ 'libelle.site.calendar-settings-editor.branchee-au-depart' | texte }}</label>
            <label><input type="checkbox" [attr.aria-label]="source.libelle + ' · Affichée au départ'" [checked]="source.affiche !== false" [disabled]="source.disponible === false || source.branche === false" (change)="sourceValue(i, 'affiche', inputChecked($event))" />{{ 'libelle.site.calendar-settings-editor.affichee-au-depart' | texte }}</label>
          </div></div>
        }
      </fieldset>
      <fieldset><legend>{{ 'libelle.site.calendar-settings-editor.formats-propres-a-ce-calendrier' | texte }}</legend>
        <p>{{ 'libelle.site.calendar-settings-editor.proposes-a-cote-des-formats-livres-stand' | texte }}</p>
        @for (f of c.formats ?? []; track f.id; let i = $index) {
          <div class="format">
            <div class="format-head">
              <label>{{ 'libelle.site.calendar-settings-editor.nom' | texte }} <input type="text" [attr.aria-label]="'Nom du format ' + f.libelle" [ngModel]="f.libelle" (ngModelChange)="formatValue(i, 'libelle', $event)" [ngModelOptions]="{standalone:true}" /></label>
              <label>{{ 'libelle.site.calendar-settings-editor.disposition' | texte }} <select [attr.aria-label]="'Disposition du format ' + f.libelle" [ngModel]="f.disposition" (ngModelChange)="formatValue(i, 'disposition', $event)" [ngModelOptions]="{standalone:true}">@for (l of layouts; track l) {<option [value]="l">{{ layoutLabels[l] }}</option>}</select></label>
              <label>{{ 'libelle.site.calendar-settings-editor.par-case' | texte }} <select [attr.aria-label]="'Événements par case du format ' + f.libelle" [ngModel]="f.reperesParCase ?? null" (ngModelChange)="formatValue(i, 'reperesParCase', $event)" [ngModelOptions]="{standalone:true}"><option [ngValue]="null">{{ 'libelle.site.calendar-settings-editor.selon-le-calendrier' | texte }}</option>@for (n of [0,1,2,3,4,5,6,7,8]; track n) {<option [ngValue]="n">{{n}}</option>}</select></label>
              <button type="button" (click)="removeFormat(i)" [attr.aria-label]="'Retirer le format ' + f.libelle">{{ 'libelle.commun.retirer' | texte }}</button>
            </div>
            <div class="format-fields" role="group" [attr.aria-label]="'Informations du format ' + f.libelle + ', dans l’ordre de sélection'">
              @for (field of fields; track field.key) {
                <label><input type="checkbox" [checked]="f.champs.includes(field.key)" (change)="formatField(i, field.key, inputChecked($event))" />{{ field.label }}@if (f.champs.includes(field.key)) { <small>({{ f.champs.indexOf(field.key) + 1 }})</small> }</label>
              }
            </div>
          </div>
        }
        <button type="button" class="add" (click)="addFormat()">{{ 'libelle.site.calendar-settings-editor.ajouter-un-format' | texte }}</button>
      </fieldset>
      <fieldset><legend>{{ 'libelle.site.calendar-settings-editor.indicateurs-proposes-au-survol' | texte }}</legend>
        <p>{{ 'libelle.site.calendar-settings-editor.entre-un-et-quatre-indicateurs-partages' | texte }}</p>
        @for (indicator of indicators; track indicator.key) {<label><input type="checkbox" [checked]="(c.indicateurs ?? ['elements','dates','suivi']).includes(indicator.key)" (change)="toggleIndicator(indicator.key, inputChecked($event))" />{{indicator.label}}</label>}
      </fieldset>
      <p>{{ 'libelle.site.calendar-settings-editor.apres-enregistrement-les-pages-relues-ap' | texte }}</p>
    }
  `,
})
export class CalendarSettingsEditorComponent {
  protected readonly inputChecked = inputChecked;
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
  protected readonly config = computed(() => {
    try { return JSON.parse(this.value()) as Configuration; } catch { return null; }
  });
  protected readonly fields = FORMAT_FIELDS;
  protected readonly layouts = LAYOUTS;
  protected readonly layoutLabels = LAYOUT_LABELS;
  protected readonly formatChoices = computed(() => [...BUILT_IN, ...(this.config()?.formats ?? []).map((f) => ({ id: f.id, label: f.libelle }))]);
  protected readonly controls: { key: keyof CalendarInteraction['controls']; label: string }[] = [
    { key: 'sources', label: 'Choix et branchement des sources' }, { key: 'fields', label: 'Format d’affichage (choisir, créer)' },
    { key: 'indicators', label: 'Indicateurs au survol' }, { key: 'density', label: 'Nombre d’événements par case' },
    { key: 'completed', label: 'Inclusion des éléments terminés' },
    { key: 'appearance', label: 'Apparence (design et effets d’affichage)' },
  ];
  /** Designs et effets proposés : ceux du module, puis ceux du site. */
  protected readonly presentation = injectCalendarPresentation();
  protected readonly indicators = [{key:'elements',label:'Éléments'}, {key:'dates',label:'Dates'}, {key:'suivi',label:'Suivi'}, {key:'flux',label:'Flux'}, {key:'solde',label:'Solde'}];
  protected change(key: string, value: unknown) {
    const next: Record<string, unknown> = { ...this.config(), [key]: value };
    if (value === undefined) delete next[key];
    this.valueChange.emit(JSON.stringify(next, null, 2));
  }
  protected interaction(key: string, value: unknown) { this.change('interaction', {...this.config()?.interaction, [key]: value}); }
  protected controlValue(key: string, value: boolean) { this.interaction('controls', {...this.config()?.interaction?.controls, [key]: value}); }
  protected sourceValue(index: number, key: string, value: boolean) { this.change('elements', this.config()!.elements.map((s,i) => i === index ? {...s, [key]:value} : s)); }
  protected toggleIndicator(key: string, checked: boolean) { const current = this.config()?.indicateurs ?? ['elements','dates','suivi']; this.change('indicateurs', checked ? [...current,key] : current.filter(k=>k!==key)); }

  // ---------- formats de la configuration ----------
  private setFormats(formats: ConfigFormat[]) {
    const c = this.config()!;
    const ids = new Set([...BUILT_IN.map((f) => f.id), ...formats.map((f) => f.id)]);
    const next: Record<string, unknown> = { ...c, formats };
    // Le format d'ouverture suit : un format retiré ramène au format standard.
    if (c.format && !ids.has(c.format)) delete next['format'];
    this.valueChange.emit(JSON.stringify(next, null, 2));
  }
  protected addFormat() {
    const formats = this.config()?.formats ?? [];
    const taken = new Set([...BUILT_IN.map((f) => f.id), ...formats.map((f) => f.id)]);
    let n = formats.length + 1;
    while (taken.has(`format-${n}`)) n++;
    this.setFormats([...formats, { id: `format-${n}`, libelle: `Format ${n}`, disposition: 'ligne', champs: ['amount', 'total'] }]);
  }
  protected removeFormat(index: number) { this.setFormats((this.config()?.formats ?? []).filter((_, i) => i !== index)); }
  protected formatValue(index: number, key: keyof ConfigFormat, value: unknown) {
    this.setFormats((this.config()?.formats ?? []).map((f, i) => {
      if (i !== index) return f;
      const next = { ...f, [key]: value } as ConfigFormat;
      if (key === 'reperesParCase' && value === null) delete next.reperesParCase;
      return next;
    }));
  }
  /** Cocher ajoute l'information en fin d'ordre ; décocher la retire. */
  protected formatField(index: number, field: CalendarFormatField, on: boolean) {
    const f = this.config()?.formats?.[index];
    if (!f) return;
    this.formatValue(index, 'champs', on ? [...f.champs.filter((c) => c !== field), field] : f.champs.filter((c) => c !== field));
  }
}
