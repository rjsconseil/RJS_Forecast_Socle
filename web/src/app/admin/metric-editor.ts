import { dateHeure } from '../core/format';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, ApiError, RecetteContext, toApiError } from '../core/api.service';
import { FigureEvaluation, FormulaReference, MetricCatalog, EffectiveParameter, MetricDefinitionRow, Period } from '../core/models';
import { CalcTrace } from '../shared/calc-trace';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { functionDoc } from './metrics';
import { TextePipe } from '../core/textes';
import { inputValue } from '../shared/dom-events';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-metric-editor',
  imports: [TextePipe, RouterLink, JsonPipe, CalcTrace, AppHeroComponent],
  // Gabarits de la source : Configuration (cartes, héritage, comparaison d'impact).
  styleUrls: ['./configuration.page.scss', './admin-pages.scss'],
  template: `
    <section class="page cfg-page" data-ui-pattern="page" aria-labelledby="adm-formula-title">
      <rjs-app-hero
        data-sticky-hero
        tone="indigo"
        headingId="adm-formula-title"
        [title]="def()?.label ?? key()"
        [kicker]="'libelle.admin.metric-editor.administration-du-site-calculs-formule' | texte"
        [lead]="'Paramètre metric.' + key() + ' : formule du chiffre, aperçu sur les données du user actif puis enregistrement révisé.'"
        [chips]="heroChips()"
      >
        <a heroActions class="app-hero-action is-secondary" routerLink="/admin/calculs">{{ 'libelle.admin.metric-editor.catalogue-des-calculs' | texte }}</a>
        <a heroActions class="app-hero-action is-secondary" routerLink="/admin">{{ 'libelle.commun.administration' | texte }}</a>
      </rjs-app-hero>

      @if (loadError()) {
        <p class="cfg-error" role="alert">{{ loadError() }}</p>
        <div class="cfg-actions"><a class="btn btn-secondary" routerLink="/admin/calculs">{{ 'libelle.admin.metric-editor.retour-au-catalogue' | texte }}</a></div>
      } @else if (def(); as d) {
        <div class="adm-layout is-editor">
          <div class="adm-panel-stack">
            <section class="cfg-panel" data-ui-pattern="panel" aria-labelledby="adm-def-title">
              <span class="cfg-number"><code>{{ key() }}</code> {{ 'libelle.admin.metric-editor.parametre' | texte }} <code>metric.{{ key() }}</code></span>
              <h2 id="adm-def-title">{{ 'libelle.admin.metric-editor.definition' | texte }}</h2>
              @if (d.description) {
                <p>{{ d.description }}</p>
              }
              <div class="cfg-inheritance">
                <dl>
                  <div><dt>{{ 'libelle.admin.metric-editor.unite' | texte }}</dt><dd>{{ d.unit }} <small>· {{ 'libelle.admin.metric-editor.decimale-s' | texte: { nombre: d.decimals } }}</small></dd></div>
                  <div><dt>{{ 'libelle.admin.metric-editor.groupe' | texte }}</dt><dd>{{ d.group ?? '—' }}</dd></div>
                  <div><dt>{{ 'libelle.admin.metric-editor.module' | texte }}</dt><dd>{{ d.module }}</dd></div>
                  <div><dt>{{ 'libelle.commun.origine' | texte }}</dt><dd>{{ d.parameter.origin }} <small>{{ 'libelle.admin.metric-editor.point-revision' | texte: { revision: d.parameter.revision } }}</small></dd></div>
                  @if (d.parameter.updatedAt) {
                    <div><dt>{{ 'libelle.admin.metric-editor.modifiee-le' | texte }}</dt><dd>{{ dateHeure(d.parameter.updatedAt) }}</dd></div>
                  }
                </dl>
              </div>
              <h3>{{ 'libelle.admin.metric-editor.formule-actuelle' | texte }}</h3>
              <p class="adm-formula">{{ d.formula }}</p>
              <h3>{{ 'libelle.admin.metric-editor.formule-par-defaut-code' | texte }}</h3>
              <p class="adm-formula">{{ d.defaultFormula }}</p>
              @if (d.references.length) {
                <p class="cfg-hint">{{ 'libelle.admin.metric-editor.references' | texte }} @for (r of d.references; track r) {<code>{{ r }}</code>{{ $last ? '' : ', ' }}}</p>
              }
              @if (d.parameter.history.length) {
                <details class="adm-history">
                  <summary>{{ 'libelle.admin.metric-editor.historique' | texte: { nombre: d.parameter.history.length } }}</summary>
                  <ol reversed>
                    @for (h of d.parameter.history.slice().reverse(); track h.revision) {
                      <li>
                        <strong>{{ 'libelle.admin.metric-editor.revision' | texte: { revision: h.revision } }}</strong> · {{ h.at }}{{ h.note ? ' · ' + h.note : '' }}<br />
                        <code>{{ h.previous | json }}</code> → <code>{{ h.value | json }}</code>
                      </li>
                    }
                  </ol>
                </details>
              }
            </section>

            @if (saved(); as s) {
              <div class="cfg-success" role="status">
                <p><strong>{{ s }}</strong></p>
                <p>{{ 'libelle.admin.metric-editor.tous-les-chiffres-qui-utilisent-cette-me' | texte }}</p>
                <p>{{ 'libelle.admin.metric-editor.les-clotures-passees-conservent-la-formu' | texte }}</p>
              </div>
            }

            <section class="cfg-panel" data-ui-pattern="panel" aria-labelledby="adm-edit-title">
              <span class="cfg-number">{{ dirty() ? 'Brouillon non enregistré' : 'Formule enregistrée' }}</span>
              <h2 id="adm-edit-title">{{ 'libelle.admin.metric-editor.editer-la-formule' | texte }}</h2>
              <form class="adm-edit" (submit)="$event.preventDefault(); preview()">
                <label>
                  <span>{{ 'libelle.commun.formule' | texte }}</span>
                  <textarea #editor [value]="formula()" (input)="onInput(inputValue($event))" spellcheck="false" rows="4" aria-describedby="formula-help"></textarea>
                  <small class="cfg-hint" id="formula-help">{{ 'libelle.admin.metric-editor.cliquer-une-reference-ou-une-fonction-de' | texte }}</small>
                </label>

                @if (formulaError(); as e) {
                  <div class="cfg-error" role="alert">
                    <strong>{{ e.body.code === 'FORMULA_INVALID' ? 'Formule invalide' : e.body.code }}</strong> — {{ e.message }}
                    @if (e.body.details?.['reference']) {
                      <p>{{ 'libelle.admin.metric-editor.reference-en-cause' | texte }} <code>{{ e.body.details['reference'] }}</code>{{ 'libelle.admin.metric-editor.utiliser-une-reference-de-la-palette' | texte }}</p>
                    }
                    @if (e.isConflict) {
                      <p>{{ 'libelle.admin.metric-editor.la-formule-a-ete-modifiee-entre-temps-re' | texte }}</p>
                      <button type="button" class="btn btn-secondary" (click)="reloadDefinition()">{{ 'libelle.commun.relire-la-version-actuelle' | texte }}</button>
                    }
                  </div>
                }

                <div class="adm-row">
                  <label class="adm-field">
                    <span>{{ 'libelle.admin.metric-editor.periode-de-l-apercu' | texte }}</span>
                    <select [value]="periodKey()" (change)="periodKey.set(inputValue($event))" [disabled]="!periods().length">
                      <option value="">{{ 'libelle.admin.metric-editor.periode-courante' | texte }}</option>
                      @for (p of periods(); track p.key) {
                        <option [value]="p.key" [selected]="p.key === periodKey()">{{ p.label }}{{ p.status ? ' (' + statusLabel(p.status) + ')' : '' }}</option>
                      }
                    </select>
                  </label>
                  <button class="btn btn-secondary" type="submit" [disabled]="busy() || !ctx.userId()">{{ 'libelle.commun.apercu' | texte }}</button>
                </div>
                @if (!ctx.userId()) {
                  <p class="cfg-hint">{{ 'libelle.admin.metric-editor.l-apercu-est-evalue-sur-les-donnees-du-u' | texte }}</p>
                } @else {
                  <p class="cfg-hint">{{ 'libelle.admin.metric-editor.apercu-evalue-sur-les-donnees-du-user-ac' | texte }}</p>
                }

                <label>
                  <span>{{ 'libelle.admin.metric-editor.note-de-modification-facultative' | texte }}</span>
                  <input [value]="note()" (input)="note.set(inputValue($event))" maxlength="300" />
                </label>
                <div class="cfg-actions">
                  <button class="btn btn-primary" type="button" (click)="save()" [disabled]="busy() || !dirty()">{{ busy() ? 'En cours…' : 'Enregistrer' }}</button>
                  <button class="btn btn-secondary" type="button" (click)="formula.set(d.formula); formulaError.set(null)" [disabled]="!dirty()">{{ 'libelle.admin.metric-editor.annuler-la-saisie' | texte }}</button>
                  @if (d.parameter.origin === 'administration') {
                    <button class="btn btn-secondary" type="button" (click)="reset()" [disabled]="busy()">{{ 'libelle.admin.metric-editor.revenir-a-la-formule-par-defaut' | texte }}</button>
                  }
                </div>
              </form>
            </section>

            @if (comparison(); as cmp) {
              <section class="cfg-panel" data-ui-pattern="panel" aria-live="polite" aria-labelledby="adm-preview-title">
                <span class="cfg-number">{{ 'libelle.admin.metric-editor.apercu-non-enregistre' | texte }}</span>
                <h2 id="adm-preview-title">{{ 'libelle.admin.metric-editor.apercu-periode' | texte: { periode: cmp.current.period ? ' — ' + cmp.current.period.label : '' } }}</h2>
                <div class="cfg-impact">
                  <div>
                    <h3>{{ 'libelle.admin.metric-editor.formule-actuelle' | texte }}</h3>
                    <app-calc-trace [figure]="cmp.current" />
                  </div>
                  <div>
                    <h3>{{ 'libelle.admin.metric-editor.formule-proposee-non-enregistree' | texte }}</h3>
                    <app-calc-trace [figure]="cmp.preview" />
                  </div>
                </div>
              </section>
            }
          </div>

          <aside class="cfg-panel" data-ui-pattern="panel" aria-labelledby="adm-palette-title">
            <span class="cfg-number">{{ 'libelle.admin.metric-editor.references-2' | texte }}</span>
            <h2 id="adm-palette-title">{{ 'libelle.admin.metric-editor.palette' | texte }}</h2>
            <h3>{{ 'libelle.admin.metric-editor.variables-niveau-2' | texte }}</h3>
            <div class="adm-chips">
              @for (r of variables(); track r.name) {
                <button type="button" class="adm-chip" (click)="insert(r.name)" [title]="r.label + ' (' + r.unit + ') — ' + (r.description ?? '')">{{ r.name }}</button>
              }
            </div>
            <h3>{{ 'libelle.commun.metriques' | texte }}</h3>
            <div class="adm-chips">
              @for (r of metricRefs(); track r.name) {
                <button type="button" class="adm-chip" [disabled]="r.name === key()" (click)="insert(r.name)" [title]="r.label + ' (' + r.unit + ')'">{{ r.name }}</button>
              }
            </div>
            <h3>{{ 'libelle.admin.metric-editor.fonctions' | texte }}</h3>
            <div class="adm-chips">
              @for (f of functions(); track f) {
                <button type="button" class="adm-chip" (click)="insert(f + '(', ')')" [title]="doc(f).signature + ' : ' + doc(f).doc">{{ doc(f).signature }}</button>
              }
            </div>
            <h3>{{ 'libelle.admin.metric-editor.operateurs' | texte }}</h3>
            <div class="adm-chips">
              @for (o of operators; track o) {
                <button type="button" class="adm-chip" (click)="insert(' ' + o + ' ')">{{ o }}</button>
              }
            </div>
            <p class="cfg-hint">{{ 'libelle.admin.metric-editor.une-valeur-inconnue-se-propage' | texte }} <code>siInconnu(x, 0)</code> {{ 'libelle.admin.metric-editor.la-remplace-explicitement' | texte }}</p>
          </aside>
        </div>
      } @else {
        <p class="cfg-notice" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
      }
    </section>
  `,
})
export class MetricEditor {
  protected readonly dateHeure = dateHeure;
  protected readonly inputValue = inputValue;
  readonly key = input.required<string>();
  private api = inject(Api);
  protected ctx = inject(RecetteContext);
  private editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');

  protected def = signal<MetricDefinitionRow | null>(null);
  protected catalog = signal<MetricCatalog | null>(null);
  protected periods = signal<Period[]>([]);
  protected loadError = signal<string | null>(null);

  protected formula = signal('');
  protected note = signal('');
  protected periodKey = signal('');
  protected busy = signal(false);
  protected formulaError = signal<ApiError | null>(null);
  protected comparison = signal<{ current: FigureEvaluation; preview: FigureEvaluation } | null>(null);
  protected saved = signal<string | null>(null);

  protected operators = ['+', '-', '*', '/', '(', ')', '>', '<', '>=', '<=', '==', '!='];
  protected doc = functionDoc;

  protected dirty = computed(() => !!this.def() && this.formula().trim() !== this.def()!.formula.trim() && this.formula().trim() !== '');
  /** Pastilles du bandeau : définition lue (unité, origine, révision, groupe). */
  protected heroChips = computed<HeroChip[]>(() => {
    const d = this.def();
    if (!d) return [];
    return [
      { label: 'Unité', value: d.unit },
      { label: 'Origine', value: d.parameter.origin },
      { label: 'Révision', value: String(d.parameter.revision) },
      { label: 'Groupe', value: d.group ?? '—' },
    ];
  });
  protected variables = computed<FormulaReference[]>(() => (this.catalog()?.references ?? []).filter((r) => r.type === 'variable'));
  protected metricRefs = computed<FormulaReference[]>(() => (this.catalog()?.references ?? []).filter((r) => r.type === 'metric'));
  protected functions = computed(() => this.catalog()?.functions ?? []);

  constructor() {
    // La même instance peut servir plusieurs clés (lien vers une métrique référencée).
    effect(() => {
      const key = this.key();
      untracked(() => this.load(key));
    });
    // Périodes du user actif (pour l'aperçu) ; l'aperçu précédent ne vaut plus pour un autre user.
    effect(() => {
      const userId = this.ctx.userId();
      untracked(() => {
        this.comparison.set(null);
        this.loadPeriods(userId);
      });
    });
  }

  private async load(key: string) {
    this.loadError.set(null);
    this.def.set(null);
    this.comparison.set(null);
    this.formulaError.set(null);
    this.saved.set(null);
    try {
      const [def, catalog] = await Promise.all([this.api.metric(key), this.catalog() ? Promise.resolve(this.catalog()!) : this.api.metricCatalog()]);
      if (key !== this.key()) return;
      this.def.set(def);
      this.catalog.set(catalog);
      this.formula.set(def.formula);
      this.note.set('');
    } catch (err) {
      if (key === this.key()) this.loadError.set(toApiError(err).message);
    }
  }

  private async loadPeriods(userId: string | null) {
    this.periods.set([]);
    this.periodKey.set('');
    if (!userId) return;
    try {
      const { periods } = await this.api.metricPeriods();
      this.periods.set(periods);
    } catch {
      // Sans cycle configuré, l'aperçu porte sur la période courante calculée par l'API.
    }
  }

  async reloadDefinition() {
    try {
      const key = this.key();
      const def = await this.api.metric(key);
      if (key !== this.key()) return;
      this.def.set(def);
      this.formulaError.set(null);
    } catch (err) {
      this.formulaError.set(toApiError(err));
    }
  }

  protected statusLabel(s: string) {
    return ({ closed: 'close', ended: 'terminée', current: 'en cours', future: 'à venir' } as Record<string, string>)[s] ?? s;
  }

  onInput(value: string) {
    this.formula.set(value);
    this.saved.set(null);
  }

  /** Insère au curseur (ou remplace la sélection) ; `after` entoure la sélection (ex. fonctions). */
  insert(text: string, after = '') {
    const el = this.editor()?.nativeElement;
    const value = this.formula();
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end);
    const next = value.slice(0, start) + text + selected + after + value.slice(end);
    this.formula.set(next);
    if (el) {
      el.value = next;
      const caret = start + text.length + selected.length;
      el.focus();
      el.setSelectionRange(caret, caret);
    }
  }

  async preview() {
    if (!this.ctx.userId()) return;
    this.formulaError.set(null);
    this.busy.set(true);
    try {
      this.comparison.set(await this.api.previewMetric(this.key(), { formula: this.formula(), periodKey: this.periodKey() || undefined }));
    } catch (err) {
      this.comparison.set(null);
      this.formulaError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async save() {
    const d = this.def();
    const key = this.key();
    if (!d) return;
    this.formulaError.set(null);
    this.busy.set(true);
    try {
      const res = await this.api.setParameter('metric.' + key, { value: this.formula().trim(), expectedRevision: d.parameter.revision, note: this.note().trim() || undefined });
      await this.afterWrite(key, res.parameter, `Formule enregistrée (révision ${res.parameter.revision}).`);
    } catch (err) {
      this.formulaError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }

  async reset() {
    const d = this.def();
    const key = this.key();
    if (!d) return;
    this.formulaError.set(null);
    this.busy.set(true);
    try {
      const res = await this.api.resetParameter('metric.' + key, d.parameter.revision);
      await this.afterWrite(key, res.parameter, `Formule par défaut rétablie (révision ${res.parameter.revision}).`);
    } catch (err) {
      this.formulaError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }

  /** L'écriture est faite : elle s'annonce d'abord, une relecture en échec ne la présente pas comme refusée. */
  private async afterWrite(key: string, parameter: EffectiveParameter, message: string) {
    if (key !== this.key()) return;
    const formula = String(parameter.value ?? this.formula());
    this.def.update((d) => (d ? { ...d, formula, parameter: { ...d.parameter, ...parameter } } : d));
    this.formula.set(formula);
    this.note.set('');
    this.comparison.set(null);
    this.saved.set(message);
    const [def, catalog] = await Promise.all([this.api.metric(key).catch(() => null), this.api.metricCatalog().catch(() => null)]);
    if (catalog) this.catalog.set(catalog);
    if (!def || key !== this.key()) return;
    this.def.set(def);
    this.formula.set(def.formula);
  }
}
