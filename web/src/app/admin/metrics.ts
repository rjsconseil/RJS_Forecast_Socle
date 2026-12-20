import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../core/api.service';
import { FormulaReference, MetricCatalog, MetricDefinitionRow } from '../core/models';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { injectPageWorkspace } from '../plan/page-workspace';
import { TextePipe } from '../core/textes';

/** Documentation d'une ligne des fonctions admises dans une formule. */
export const FUNCTION_DOCS: Record<string, { signature: string; doc: string }> = {
  min: { signature: 'min(a, b, …)', doc: 'plus petite des valeurs (inconnue si une valeur est inconnue)' },
  max: { signature: 'max(a, b, …)', doc: 'plus grande des valeurs (inconnue si une valeur est inconnue)' },
  abs: { signature: 'abs(x)', doc: 'valeur absolue' },
  arrondi: { signature: 'arrondi(x, n)', doc: 'arrondi à n décimales (0 par défaut)' },
  pourcentage: { signature: 'pourcentage(part, total)', doc: 'part / total × 100 ; inconnu si le total vaut 0' },
  si: { signature: 'si(condition, alors, sinon)', doc: 'choisit « alors » si la condition est vraie, sinon « sinon »' },
  siInconnu: { signature: 'siInconnu(x, v)', doc: 'remplace une valeur inconnue par v (explicite)' },
};

export function functionDoc(name: string) {
  return FUNCTION_DOCS[name] ?? { signature: `${name}(…)`, doc: '' };
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-admin-metrics',
  imports: [TextePipe, RouterLink, AppHeroComponent],
  // Gabarits de la source : Configuration (cartes) et Journal d'activité (tableaux).
  styleUrls: ['./configuration.page.scss', './audit-admin.page.scss', './admin-pages.scss'],
  template: `
    <section class="page cfg-page" data-ui-pattern="page" aria-labelledby="adm-metrics-title">
      <rjs-app-hero
        data-sticky-hero
        tone="indigo"
        headingId="adm-metrics-title"
        [title]="workspace()?.title ?? 'Calculs des chiffres présentés'"
        [kicker]="'libelle.admin.metrics.administration-du-site-calculs' | texte"
        [lead]="workspace()?.lead ?? 'Chaque chiffre affiché par l’application est une métrique ; sa formule est le paramètre administrable metric.<clé>. Une valeur inconnue se propage : elle n’est jamais remplacée par 0 sans siInconnu(x, 0) explicite.'"
        [chips]="heroChips()"
      >
        <button heroActions type="button" class="app-hero-action" (click)="load()">{{ 'libelle.commun.relire' | texte }}</button>
        @if (!workspace()) {
          <a heroActions class="app-hero-action is-secondary" routerLink="/admin/calculs/references">{{ 'libelle.admin.metrics.explorer-les-references' | texte }}</a>
        }
        @if (!workspace()) {
          <a heroActions class="app-hero-action is-secondary" routerLink="/admin">{{ 'libelle.admin.metrics.administration' | texte }}</a>
        }
      </rjs-app-hero>

      @if (error()) {
        <p class="cfg-error" role="alert">{{ error() }}</p>
      }

      @if (catalog(); as c) {
        <div class="adm-layout" [class.is-specialized]="!!workspace()">
          @if (!workspace()) {
          <div class="adm-panel-stack" role="region" [attr.aria-label]="'libelle.commun.metriques' | texte">
            @for (g of groups(); track g.group; let gi = $index) {
              <section class="cfg-panel" data-ui-pattern="panel" [attr.aria-labelledby]="'adm-metric-group-' + gi">
                <span class="cfg-number">{{ 'libelle.admin.metrics.chiffre-s' | texte: { nombre: g.metrics.length } }}</span>
                <h2 [id]="'adm-metric-group-' + gi">{{ g.group }}</h2>
                <div class="audit-table-wrap" role="region" tabindex="0" [attr.aria-label]="'Métriques — ' + g.group">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{{ 'libelle.admin.metrics.chiffre' | texte }}</th>
                        <th scope="col">{{ 'libelle.admin.metrics.unite' | texte }}</th>
                        <th scope="col">{{ 'libelle.admin.metrics.formule-actuelle' | texte }}</th>
                        <th scope="col">{{ 'libelle.commun.origine' | texte }}</th>
                        <th scope="col"><span class="visually-hidden">{{ 'libelle.admin.metrics.action' | texte }}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (m of g.metrics; track m.key) {
                        <tr>
                          <td><strong>{{ m.label }}</strong><small><code>{{ m.key }}</code></small></td>
                          <td>{{ m.unit }}</td>
                          <td><code class="adm-formula">{{ m.formula }}</code></td>
                          <td>
                            <strong>{{ m.parameter.origin === 'administration' ? 'Réglé' : 'Valeur livrée' }}</strong>
                            <small>{{ 'libelle.admin.metrics.rev' | texte: { origine: m.parameter.origin, revision: m.parameter.revision } }}</small>
                          </td>
                          <td><a class="btn btn-secondary" [routerLink]="['/admin/calculs', m.key]" [attr.aria-label]="'Éditer la formule : ' + m.label">{{ 'libelle.admin.metrics.editer' | texte }}</a></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </section>
            }
          </div>
          }

          <aside class="cfg-panel" data-ui-pattern="panel" aria-labelledby="adm-refs-title">
            <span class="cfg-number">{{ 'libelle.admin.metrics.references-utilisables' | texte }}</span>
            <h2 id="adm-refs-title">{{ 'libelle.admin.metrics.references-disponibles' | texte }}</h2>
            <p>{{ 'libelle.admin.metrics.variables-fournies-par-les-modules-de-ni' | texte }}</p>
            <h3>{{ 'libelle.admin.metrics.variables' | texte: { nombre: variables().length } }}</h3>
            <ul class="adm-refs">
              @for (r of variables(); track r.name) {
                <li>
                  <code>{{ r.name }}</code> · {{ r.label }}
                  <small>{{ r.unit }} · {{ r.module }}{{ r.description ? ' — ' + r.description : '' }}</small>
                </li>
              }
            </ul>
            <h3>{{ 'libelle.admin.metrics.metriques' | texte: { nombre: metricRefs().length } }}</h3>
            <ul class="adm-refs">
              @for (r of metricRefs(); track r.name) {
                <li>
                  <a [routerLink]="['/admin/calculs', r.name]"><code>{{ r.name }}</code></a> · {{ r.label }}
                  <small>{{ r.unit }} · {{ r.module }}{{ r.description ? ' — ' + r.description : '' }}</small>
                </li>
              }
            </ul>
            <h3>{{ 'libelle.admin.metrics.fonctions' | texte }}</h3>
            <ul class="adm-refs">
              @for (f of c.functions; track f) {
                <li><code>{{ doc(f).signature }}</code><small>{{ doc(f).doc }}</small></li>
              }
            </ul>
            <h3>{{ 'libelle.admin.metrics.operateurs' | texte }}</h3>
            <p class="cfg-hint"><code>+ - * /</code>{{ 'libelle.admin.metrics.parentheses-comparaisons' | texte }} <code>&gt; &lt; &gt;= &lt;= == !=</code> {{ 'libelle.admin.metrics.dans' | texte }} <code>si</code>{{ 'libelle.admin.metrics.nombres-decimaux-avec-un-point' | texte }}<code>1.5</code>).</p>
          </aside>
        </div>
      } @else if (!error()) {
        <p class="cfg-notice" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
      }
    </section>
  `,
})
export class AdminMetrics implements OnInit {
  private api = inject(Api);
  protected workspace = injectPageWorkspace();
  protected catalog = signal<MetricCatalog | null>(null);
  protected error = signal<string | null>(null);
  protected doc = functionDoc;

  protected groups = computed(() => {
    const groups = new Map<string, MetricDefinitionRow[]>();
    for (const m of this.catalog()?.metrics ?? []) {
      const g = m.group ?? 'Sans groupe';
      groups.set(g, [...(groups.get(g) ?? []), m]);
    }
    return [...groups].map(([group, metrics]) => ({ group, metrics }));
  });
  /** Pastilles du bandeau : volumes du catalogue lu. */
  protected heroChips = computed<HeroChip[]>(() => {
    const c = this.catalog();
    if (!c) return [];
    return [
      { label: 'Chiffres', value: String(c.metrics.length) },
      { label: 'Administrés', value: String(c.metrics.filter((m) => m.parameter.origin === 'administration').length) },
      { label: 'Variables', value: String(this.variables().length) },
      { label: 'Fonctions', value: String(c.functions.length) },
    ];
  });
  protected variables = computed<FormulaReference[]>(() => (this.catalog()?.references ?? []).filter((r) => r.type === 'variable'));
  protected metricRefs = computed<FormulaReference[]>(() => (this.catalog()?.references ?? []).filter((r) => r.type === 'metric'));

  ngOnInit() {
    this.load();
  }

  async load() {
    this.error.set(null);
    try {
      this.catalog.set(await this.api.metricCatalog());
    } catch (err) {
      this.error.set(toApiError(err).message);
    }
  }
}
