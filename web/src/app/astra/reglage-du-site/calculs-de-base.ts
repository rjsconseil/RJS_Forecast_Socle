import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { CalculDeBase, CalculsDeBase, FigureEvaluation, Period } from '../../core/models';
import { FigureValuePipe } from '../../core/format';
import { CalcTrace } from '../../shared/calc-trace';
import { FigureLabels } from '../../core/figure-labels';
import { astraTabLabels } from '../astra-parts';
import { TextePipe } from '../../core/textes';

/** Nom d'une page du site à partir de son adresse (« /bpm-astra/projets/:id » → « Fiche du projet »). */
export function pageName(page: string): string {
  const slug = page.replace(/^\/bpm-astra\/?/, '');
  if (slug === 'projets/:id') return 'Fiche d’un projet';
  return astraTabLabels()[slug] ?? page;
}

/** Une page à adresse variable (fiche d'un projet) ou un écran nommé (calculs du serveur) n'a pas de lien direct : son nom suffit. */
export function pageLink(page: string): string | null {
  return !page.startsWith('/') || page.includes(':') ? null : page;
}

/** « 1 occurrence », « 3 occurrences », « Aucune occurrence ». */
export function occurrencesText(n: number): string {
  return n === 0 ? 'Aucune occurrence' : `${n} ${n > 1 ? 'occurrences' : 'occurrence'}`;
}

export type FiltreCalculs = 'tous' | 'repris' | 'donnees' | 'chiffres';

export const FILTRES_CALCULS: { value: FiltreCalculs; label: string }[] = [
  { value: 'tous', label: 'Tous les calculs' },
  { value: 'repris', label: 'Repris au moins deux fois' },
  { value: 'donnees', label: 'Calculés sur les données saisies' },
  { value: 'chiffres', label: 'Calculés à partir d’autres calculs' },
];

/** Texte sans accents ni majuscules, pour chercher un calcul par son nom, son nom technique ou sa famille. */
export function sansAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Les calculs retenus par la recherche et le filtre, rangés par famille (dans l'ordre du moteur). */
export function familles(calculs: CalculDeBase[], recherche: string, filtre: FiltreCalculs): { famille: string; calculs: CalculDeBase[] }[] {
  const q = sansAccents(recherche.trim());
  const out = new Map<string, CalculDeBase[]>();
  for (const c of calculs) {
    if (filtre === 'repris' && !c.repris) continue;
    if ((filtre === 'donnees' || filtre === 'chiffres') && c.source !== filtre) continue;
    const famille = c.group ?? 'Autres calculs';
    if (q && !sansAccents(`${c.label} ${c.defaultLabel} ${c.key} ${famille}`).includes(q)) continue;
    out.set(famille, [...(out.get(famille) ?? []), c]);
  }
  return [...out].map(([famille, list]) => ({ famille, calculs: list }));
}

/**
 * Une carte par calcul de base : son nom (renommable), son nom technique, sa valeur sur la période, sa formule
 * avec les données sources (même affichage que l'administration des calculs), les pages qui l'affichent et
 * les calculs qui le reprennent. La formule se modifie sur place, avec un aperçu avant d'enregistrer.
 */
@Component({
  selector: 'astra-calcul-de-base',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, FigureValuePipe, CalcTrace],
  template: `
    @let c = calcul();
    <article class="astra-calcul" [id]="'calcul-' + c.key" [attr.aria-labelledby]="'calcul-titre-' + c.key">
      <header class="astra-calcul-head">
        <div>
          <h3 [id]="'calcul-titre-' + c.key">{{ c.label }}</h3>
          <p class="astra-calcul-tech">Nom technique <code>{{ c.key }}</code>
            @if (c.label !== c.defaultLabel) { · nom d’origine « {{ c.defaultLabel }} » }</p>
        </div>
        <p class="astra-calcul-value" [class.is-unknown]="c.evaluation.value === null">{{ c.evaluation.value | figureValue: c.unit : c.decimals }}</p>
      </header>
      @if (c.description) { <p class="astra-calcul-desc">{{ c.description }}</p> }

      <p class="astra-calcul-tags">
        <span class="astra-poste-tag">{{ c.source === 'donnees' ? 'Source : données saisies' : 'Source : autres calculs' }}</span>
        @if (c.sorte) {
          <span class="astra-poste-tag">{{ c.sorte === 'agregat' ? 'Somme sur les lignes, calculée par le serveur' : 'Calculé ligne à ligne par le serveur' }}</span>
          @if (c.champs?.length) { <span class="muted">Champs servis : @for (ch of c.champs; track ch) { <code>{{ ch }}</code> }</span> }
        }
      </p>

      <details class="astra-calcul-where">
        <summary>{{ occurrences(c.occurrences) }}
          @if (c.occurrences) {
            <span class="muted">· {{ c.usages.length }} {{ c.usages.length > 1 ? 'pages' : 'page' }}, repris dans {{ c.reusedBy.length }} {{ c.reusedBy.length > 1 ? 'calculs' : 'calcul' }}</span>
          }</summary>
        <div class="astra-calcul-uses">
          <div>
            @if (c.usages.length) {
              <h4>Affiché sur {{ c.usages.length }} {{ c.usages.length > 1 ? 'pages' : 'page' }}</h4>
              <ul>
                @for (u of c.usages; track u.page + u.label) {
                  <li>
                    @if (link(u.page); as href) { <a [routerLink]="href">{{ name(u.page) }}</a> } @else { {{ name(u.page) }} }
                    <span class="muted">sous « {{ u.label }} »</span>
                  </li>
                }
              </ul>
            } @else {
              <h4>{{ 'libelle.astra.calculs-de-base.affiche-sur-aucune-page' | texte }}</h4>
              <small class="muted">{{ c.reusedBy.length ? 'Il sert au calcul d’autres chiffres.' : 'Aucune page ni aucun calcul ne l’utilise pour l’instant.' }}</small>
            }
          </div>
          @if (c.reusedBy.length) {
            <div>
              <h4>Repris dans {{ c.reusedBy.length }} {{ c.reusedBy.length > 1 ? 'calculs' : 'calcul' }}</h4>
              <ul>
                @for (r of c.reusedBy; track r.key) {
                  <li><a [href]="'#calcul-' + r.key" (click)="goTo($event, r.key)">{{ r.label }}</a> <code>{{ r.key }}</code></li>
                }
              </ul>
            </div>
          }
        </div>
      </details>

      @if (c.labelParameter) {
      <form class="astra-calcul-rename" (submit)="rename($event)">
        <label [for]="'calcul-nom-' + c.key">Nom du calcul</label>
        <input [id]="'calcul-nom-' + c.key" type="text" maxlength="80" [value]="c.label" (input)="labelDraft.set($any($event.target).value)" />
        <button type="submit" class="btn btn-secondary" [disabled]="busy() || !labelChanged()">{{ 'libelle.astra.calculs-de-base.renommer' | texte }}</button>
        @if (c.label !== c.defaultLabel) {
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="resetLabel()">{{ 'libelle.astra.calculs-de-base.reprendre-le-nom-dorigine' | texte }}</button>
        }
      </form>
      }

      @if (c.sorte === 'agregat' && c.regle) {
        <p class="astra-calcul-regle"><strong>Règle d’origine :</strong> {{ c.regle }}</p>
      }
      @if (c.sorte === 'agregat' && c.ligne) {
        @if (c.sourceParameter; as sp) {
          <form class="astra-calcul-rename" (submit)="saveSource($event)">
            <label [for]="'calcul-source-' + c.key">Source des lignes</label>
            <select [id]="'calcul-source-' + c.key" (change)="sourceDraft.set($any($event.target).value)">
              @for (s of c.sources ?? []; track s.cle) {
                <option [value]="s.cle" [selected]="(sourceDraft() ?? sp.value) === s.cle">{{ s.label }} ({{ s.references.join(', ') }})</option>
              }
            </select>
            <button type="submit" class="btn btn-secondary" [disabled]="busy() || !sourceChanged()">{{ 'libelle.astra.calculs-de-base.changer-la-source' | texte }}</button>
            @if (sp.value !== sp.defaultValue) {
              <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="resetSource()">{{ 'libelle.astra.calculs-de-base.reprendre-la-source-dorigine' | texte }}</button>
            }
          </form>
          <p class="muted">Les lignes lues sont des « {{ c.ligne.objet }} » ; chaque source en lit d’autres valeurs. La formule par ligne
            ne peut employer que les valeurs de la source choisie.</p>
        } @else {
          <p class="astra-calcul-regle"><strong>Source des lignes :</strong> {{ c.ligne.label }} ({{ c.references.join(', ') }})</p>
        }
      }
      <details class="astra-calcul-trace" [open]="open()">
        <summary>{{ c.sorte === 'agregat' ? 'Formule par ligne, sur une ligne d’exemple' : c.sorte ? 'Formule, sur un exemple' : 'Formule et données sources' }}</summary>
        <app-calc-trace [figure]="c.evaluation" [compact]="true" />
      </details>

      @if (c.parameter) {
      <details class="astra-calcul-edit">
        <summary>Modifier le calcul</summary>
        <label [for]="'calcul-formule-' + c.key">Formule</label>
        <textarea [id]="'calcul-formule-' + c.key" rows="2" spellcheck="false" [value]="c.formula" (input)="formulaDraft.set($any($event.target).value); preview.set(null)"></textarea>
        @if (c.sorte === 'agregat') {
          <p class="muted">Cette formule est calculée sur chaque ligne lue, puis additionnée. Les noms utilisables sont les valeurs de la ligne
            affichées ci-dessus ; un indicateur vaut 1 (oui) ou 0 (non) et se teste avec si(…), par exemple <code>si(estRegle, montantRegle, 0)</code>.
            Le changement vaut pour toutes les pages qui affichent ce calcul.</p>
        } @else {
        <p class="muted">Les noms utilisables sont ceux des entrées affichées ci-dessus et des autres calculs (par leur nom technique).
          Le changement vaut pour toutes les pages qui affichent ce calcul.</p>
        }
        @if (preview(); as p) {
          <p class="astra-calcul-preview" role="status">Aperçu : <strong>{{ p.value | figureValue: p.unit : p.decimals }}</strong>
            au lieu de {{ c.evaluation.value | figureValue: c.unit : c.decimals }} · {{ p.explanation }}</p>
        }
        <div class="astra-calcul-actions">
          <button type="button" class="btn btn-secondary" [disabled]="busy() || !formulaChanged()" (click)="runPreview()">{{ 'libelle.astra.calculs-de-base.ouvrir-lapercu' | texte }}</button>
          <button type="button" class="btn btn-primary" [disabled]="busy() || !formulaChanged()" (click)="saveFormula()">{{ 'libelle.astra.calculs-de-base.enregistrer-la-formule' | texte }}</button>
          @if (c.formula !== c.defaultFormula) {
            <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="resetFormula()">{{ 'libelle.astra.calculs-de-base.reprendre-le-calcul-dorigine' | texte }}</button>
            <span class="muted">D’origine : <code>{{ c.defaultFormula }}</code></span>
          }
        </div>
      </details>
      }
      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    </article>
  `,
})
export class CalculDeBaseCard {
  private readonly api = inject(Api);
  private readonly figureLabels = inject(FigureLabels);
  readonly calcul = input.required<CalculDeBase>();
  readonly periodKey = input<string | undefined>(undefined);
  readonly open = input(false);
  /** Rechargé par la liste après chaque enregistrement (les autres calculs peuvent en dépendre). */
  readonly changed = input<() => Promise<void>>(async () => undefined);

  protected readonly labelDraft = signal<string | null>(null);
  protected readonly formulaDraft = signal<string | null>(null);
  protected readonly preview = signal<FigureEvaluation | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly labelChanged = computed(() => {
    const d = this.labelDraft()?.trim();
    return !!d && d !== this.calcul().label;
  });
  protected readonly sourceDraft = signal<string | null>(null);
  protected readonly sourceChanged = computed(() => {
    const d = this.sourceDraft();
    return !!d && d !== this.calcul().sourceParameter?.value;
  });
  protected readonly formulaChanged = computed(() => {
    const d = this.formulaDraft()?.trim();
    return !!d && d !== this.calcul().formula;
  });
  protected readonly name = pageName;
  protected readonly link = pageLink;
  protected readonly occurrences = occurrencesText;

  protected goTo(event: Event, key: string) {
    const el = document.getElementById('calcul-' + key);
    if (!el) return;
    event.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private async act(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      this.labelDraft.set(null);
      this.formulaDraft.set(null);
      this.sourceDraft.set(null);
      this.preview.set(null);
      await Promise.all([this.changed()(), this.figureLabels.refresh()]);
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected rename(event: Event) {
    event.preventDefault();
    const c = this.calcul();
    const value = this.labelDraft()?.trim();
    const p = c.labelParameter;
    if (!value || value === c.label || !p) return;
    void this.act(() => this.api.setParameter(p.key, { value, expectedRevision: p.revision }));
  }

  protected resetLabel() {
    const p = this.calcul().labelParameter;
    if (!p) return;
    void this.act(() => this.api.resetParameter(p.key, p.revision));
  }

  protected async runPreview() {
    const c = this.calcul();
    const formula = this.formulaDraft()?.trim();
    if (!formula) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.preview.set((await this.api.previewMetric(c.key, { formula, periodKey: this.periodKey() })).preview);
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected saveFormula() {
    const c = this.calcul();
    const value = this.formulaDraft()?.trim();
    const p = c.parameter;
    if (!value || !p) return;
    void this.act(() => this.api.setParameter(p.key, { value, expectedRevision: p.revision }));
  }

  protected saveSource(event: Event) {
    event.preventDefault();
    const p = this.calcul().sourceParameter;
    const value = this.sourceDraft();
    if (!p || !value || value === p.value) return;
    void this.act(() => this.api.setParameter(p.key, { value, expectedRevision: p.revision }));
  }

  protected resetSource() {
    const p = this.calcul().sourceParameter;
    if (!p) return;
    void this.act(() => this.api.resetParameter(p.key, p.revision));
  }

  protected resetFormula() {
    const p = this.calcul().parameter;
    if (!p) return;
    void this.act(() => this.api.resetParameter(p.key, p.revision));
  }
}

/**
 * Onglet « Calculs de base » du Réglage du site : tous les calculs du site, rangés par famille, sur une période.
 * Chacun dit son nombre d'occurrences ; les pages et les calculs où il apparaît sont en replié.
 */
@Component({
  selector: 'astra-calculs-de-base',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CalculDeBaseCard],
  template: `
    <section class="astra-reglage-intro" aria-labelledby="calculs-role">
      <h2 id="calculs-role">{{ 'libelle.astra.calculs-de-base.calculs-de-base' | texte }}</h2>
      <p>Tous les calculs du site, rangés par famille. Chacun porte un nom technique fixe, pour en parler sans ambiguïté,
        et un nom affiché que tu peux changer. Son nombre d’occurrences compte les pages qui l’affichent et les calculs qui
        le reprennent : déplie-le pour les voir. Sa formule et les données sources sont montrées sur la période choisie ;
        la modifier ici la change partout où le calcul apparaît.</p>
      <div class="astra-calculs-tools">
        <label for="calculs-periode">Période</label>
        <select id="calculs-periode" (change)="choosePeriod($any($event.target).value)">
          @if (!periods().length) { <option value="">{{ data()?.period?.label ?? 'Période en cours' }}</option> }
          @for (p of periods(); track p.key) { <option [value]="p.key" [selected]="p.key === periodKey()">{{ p.label }}</option> }
        </select>
        <label for="calculs-filtre">Afficher</label>
        <select id="calculs-filtre" (change)="filtre.set($any($event.target).value)">
          @for (f of filtres; track f.value) { <option [value]="f.value" [selected]="f.value === filtre()">{{ f.label }}</option> }
        </select>
        <label for="calculs-recherche">Chercher</label>
        <input id="calculs-recherche" type="search" placeholder="Nom ou famille" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        @if (data(); as d) { <span class="muted" role="status">{{ compte() }} sur {{ d.calculs.length }} calculs</span> }
      </div>
    </section>

    @if (error()) {
      <p class="astra-calcul-error" role="alert">{{ error() }}</p>
    } @else if (!data()) {
      <p class="muted" role="status">Chargement des calculs…</p>
    } @else if (!groupes().length) {
      <p class="muted">Aucun calcul ne correspond à ta recherche.</p>
    } @else {
      <nav class="astra-calculs-index" aria-label="Familles de calculs">
        @for (g of groupes(); track g.famille) { <a [href]="'#famille-' + $index" (click)="goTo($event, 'famille-' + $index)">{{ g.famille }} ({{ g.calculs.length }})</a> }
      </nav>
      @for (g of groupes(); track g.famille) {
        <h3 class="astra-param-famille" [id]="'famille-' + $index">{{ g.famille }}</h3>
        <div class="astra-calculs-list">
          @for (c of g.calculs; track c.key) {
            <astra-calcul-de-base [calcul]="c" [periodKey]="periodKey()" [changed]="reload" />
          }
        </div>
      }
    }
  `,
})
export class CalculsDeBaseList implements OnInit {
  private readonly api = inject(Api);
  protected readonly filtres = FILTRES_CALCULS;
  protected readonly data = signal<CalculsDeBase | null>(null);
  protected readonly periods = signal<Period[]>([]);
  protected readonly periodKey = signal<string | undefined>(undefined);
  protected readonly error = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly filtre = signal<FiltreCalculs>('tous');
  protected readonly groupes = computed(() => familles(this.data()?.calculs ?? [], this.recherche(), this.filtre()));
  protected readonly compte = computed(() => this.groupes().reduce((n, g) => n + g.calculs.length, 0));

  protected readonly reload = async () => {
    try {
      const d = await this.api.calculsDeBase(this.periodKey());
      this.data.set(d);
      if (!this.periodKey() && d.period) this.periodKey.set(d.period.key);
      this.error.set(null);
    } catch (e) {
      this.error.set('Les calculs n’ont pas pu être lus : ' + toApiError(e).message);
    }
  };

  async ngOnInit() {
    await this.reload();
    try {
      const { periods } = await this.api.metricPeriods();
      this.periods.set(periods);
    } catch {
      // Sans liste des périodes, les calculs restent montrés sur la période en cours.
    }
  }

  protected choosePeriod(key: string) {
    this.periodKey.set(key || undefined);
    void this.reload();
  }

  protected goTo(event: Event, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
