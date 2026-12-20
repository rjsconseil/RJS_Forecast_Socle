import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, ApiError, RecetteContext, toApiError } from '../core/api.service';
import { PatrimoineRead } from '../core/models';
import { euros, EurosPipe, parseAmount } from '../core/format';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { MetricTile, MetricTilesComponent } from '../shared/metric-tiles.component';
import { injectPageWorkspace } from '../plan/page-workspace';
import { FigureLabelPipe } from '../core/figure-labels';
import { TextePipe } from '../core/textes';
import { inputValue } from '../shared/dom-events';

/** Interface de test du niveau 2 (Patrimoine Management) : lecture brute et mise à jour du Patrimoine. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-patrimoine-test',
  imports: [TextePipe, FigureLabelPipe, JsonPipe, RouterLink, EurosPipe, AppHeroComponent, MetricTilesComponent],
  styleUrl: './patrimoine-test.scss',
  template: `
    <div class="page page-wide management-page psy" data-tone="budget">
      <!-- En-tête de la référence (rjs-app-hero, ambiance Patrimoine) : la coquille le fige sous la barre du haut. -->
      <rjs-app-hero
        tone="lagoon"
        headingId="patrimoine-test-title"
        [kicker]="'libelle.site.patrimoine-test.patrimoine-management-interface-de-test' | texte"
        [title]="workspace()?.title ?? 'Patrimoine — middleware'"
        [lead]="workspace()?.lead ?? 'Lecture brute du Patrimoine du user actif et de ses capitalisations. Les capitalisations ne sont créées que par les clôtures de période BPM (niveau 3) ; les sommes ci-dessous sont brutes, les chiffres présentés à l’utilisateur passent par les métriques.'"
        [chips]="chips()"
        [result]="saveError() ? { message: saveError()!.message, tone: 'danger' } : savedNote() ? { message: savedNote()!, tone: 'success' } : null"
        [toolsLabel]="'libelle.commun.commandes-du-middleware' | texte"
      >
        @if (workspace()?.key === 'patrimoine-settings' && data(); as d) {
          <button heroPrimary type="button" class="app-hero-action" (click)="save(d)" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer les réglages' }}</button>
        }
        <button heroActions type="button" class="app-hero-action" (click)="load()" [disabled]="!ctx.userId()">{{ 'libelle.commun.relire' | texte }}</button>
        <ng-container heroActions>
        @if (!workspace()) {
          <a heroActions class="app-hero-action is-secondary" routerLink="/socle/patrimoine/reglages">{{ 'libelle.site.patrimoine-test.regler-le-patrimoine' | texte }}</a>
          <a heroActions class="app-hero-action is-secondary" routerLink="/socle/patrimoine/capitalisations">{{ 'libelle.site.patrimoine-test.examiner-les-capitalisations' | texte }}</a>
        }
        </ng-container>
      </rjs-app-hero>

      @if (!ctx.userId()) {
        <section class="plan-empty" role="status">
          <p>{{ 'libelle.site.patrimoine-test.choisir-un-user-de-test-dans-l-en-tete-l' | texte }}</p>
        </section>
      } @else {
        @if (loadError(); as e) {
          <section class="plan-empty" role="alert">
            <div class="psy-error"><span><strong>{{ e.body.code }}</strong> — {{ e.message }}</span><pre>{{ e.body.details | json }}</pre></div>
            <button class="btn btn-secondary" type="button" (click)="load()">{{ 'libelle.site.patrimoine-test.relire-les-donnees' | texte }}</button>
          </section>
        }
        @if (data(); as d) {
          <rjs-metric-tiles [label]="'libelle.site.patrimoine-test.sommes-brutes-du-patrimoine-raw' | texte" [tiles]="tiles()" />

          @if (workspace()?.key !== 'patrimoine-capitalizations') {
          <div class="management-columns" [class.is-specialized]="!!workspace()">
            @if (!workspace()) {
            <section class="management-panel" aria-labelledby="patrimoine-test-object-title" data-ui-pattern="panel">
              <h2 id="patrimoine-test-object-title">{{ 'libelle.site.patrimoine-test.objet-patrimoine' | texte: { libelle: d.patrimoine.label } }}</h2>
              <p>{{ 'libelle.site.patrimoine-test.valeurs-enregistrees-par-le-middleware-r' | texte: { revision: d.patrimoine.revision } }}</p>
              <dl class="management-totals">
                <div>
                  <dt>{{ 'libelle.site.patrimoine-test.stock-d-ouverture' | texte }}</dt>
                  <dd>
                    @if (d.patrimoine.openingStock === null) {
                      <span class="psy-unknown">{{ 'libelle.site.patrimoine-test.inconnu' | texte }}</span> <small><code>null</code></small>
                    } @else {
                      {{ d.patrimoine.openingStock | euros }} <small><code>{{ d.patrimoine.openingStockCents }}</code> {{ 'libelle.site.patrimoine-test.centimes' | texte }}</small>
                    }
                  </dd>
                </div>
                <div>
                  <dt>{{ 'champ.targetCents' | chiffre }}</dt>
                  <dd>
                    @if (d.patrimoine.objective === null) {
                      <span class="psy-unknown">{{ 'libelle.site.patrimoine-test.inconnu' | texte }}</span> <small><code>null</code></small>
                    } @else {
                      {{ d.patrimoine.objective | euros }} <small><code>{{ d.patrimoine.objectiveCents }}</code> {{ 'libelle.site.patrimoine-test.centimes' | texte }}</small>
                    }
                  </dd>
                </div>
              </dl>
              <ul class="management-records">
                <li>
                  <div><strong>{{ d.patrimoine.label }}</strong><small><code>{{ d.patrimoine.id }}</code></small></div>
                  <a class="btn btn-secondary" [routerLink]="['/object-management']" [queryParams]="{ inspect: d.patrimoine.id }">{{ 'libelle.site.patrimoine-test.inspecter' | texte }}</a>
                </li>
                <li>
                  <div><strong>{{ 'libelle.site.patrimoine-test.projet-noyau-racine' | texte }}</strong><small><code>{{ d.patrimoine.coreProjectId }}</code></small></div>
                  <a class="btn btn-secondary" [routerLink]="['/object-management']" [queryParams]="{ inspect: d.patrimoine.coreProjectId }">{{ 'libelle.site.patrimoine-test.inspecter' | texte }}</a>
                </li>
                <li>
                  <div><strong>{{ 'libelle.site.patrimoine-test.budget-principal' | texte }}</strong><small><code>{{ d.patrimoine.principalBudgetId }}</code></small></div>
                  <a class="btn btn-secondary" [routerLink]="['/object-management']" [queryParams]="{ inspect: d.patrimoine.principalBudgetId }">{{ 'libelle.site.patrimoine-test.inspecter' | texte }}</a>
                </li>
                <li><div><strong>{{ 'libelle.site.patrimoine-test.date-d-ouverture' | texte }}</strong><small>{{ d.patrimoine.openingDate ?? 'null' }}</small></div></li>
                <li><div><strong>{{ 'libelle.site.patrimoine-test.revision' | texte: { revision: d.patrimoine.revision } }}</strong><small><code>{{ d.patrimoine.provenance.command }}</code> · {{ d.patrimoine.updatedAt }}</small></div></li>
              </ul>
            </section>
            }

            <section class="management-panel" aria-labelledby="patrimoine-test-update-title" data-ui-pattern="panel">
              <h2 id="patrimoine-test-update-title">{{ 'libelle.site.patrimoine-test.modifier' | texte: { libelle: d.patrimoine.label } }}</h2>
              <p>{{ 'libelle.site.patrimoine-test.commande-du-middleware-test-brut-version' | texte: { revision: d.patrimoine.revision } }}</p>
              <form class="management-form" (submit)="$event.preventDefault(); save(d)" [attr.aria-busy]="busy()">
                <label>
                  {{ 'libelle.commun.stock-d-ouverture' | texte }}
                  <input [value]="openingStock()" (input)="openingStock.set(inputValue($event))" inputmode="decimal" [placeholder]="'libelle.site.patrimoine-test.vide-inconnu-null' | texte" />
                  <small class="psy-hint">{{ 'libelle.site.patrimoine-test.signe-vide-envoie' | texte }} <code>null</code> {{ 'libelle.site.patrimoine-test.inconnu-distinct-de-0' | texte }}</small>
                </label>
                <label>
                  {{ 'libelle.site.patrimoine-test.date-d-ouverture' | texte }}
                  <input type="date" [value]="openingDate()" (input)="openingDate.set(inputValue($event))" />
                  <small class="psy-hint">{{ 'libelle.site.patrimoine-test.vide-envoie' | texte }} <code>null</code>.</small>
                </label>
                <label>
                  {{ 'libelle.site.patrimoine-test.objectif-facultatif' | texte }}
                  <input [value]="objective()" (input)="objective.set(inputValue($event))" inputmode="decimal" [placeholder]="'libelle.site.patrimoine-test.vide-inconnu-null' | texte" />
                  <small class="psy-hint">{{ 'libelle.site.patrimoine-test.vide-envoie' | texte }} <code>null</code>.</small>
                </label>
                @if (saveError(); as e) {
                  <div class="psy-error" role="alert">
                    <span><strong>{{ e.body.code }}</strong> — {{ e.message }}</span><pre>{{ e.body.details | json }}</pre>
                    @if (e.isConflict) {
                      <p>{{ 'libelle.site.patrimoine-test.le-patrimoine-a-ete-modifie-entre-temps' | texte }}</p>
                      <button type="button" class="btn btn-secondary" (click)="reloadKeepingInput()">{{ 'libelle.commun.relire-la-version-actuelle' | texte }}</button>
                    }
                  </div>
                }
                @if (savedNote()) {
                  <p role="status" class="management-message">{{ savedNote() }}</p>
                }
                <div class="bw-actions">
                  <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : 'Enregistrer les modifications' }}</button>
                  <button class="btn btn-secondary" type="button" (click)="fill(d)">{{ 'libelle.site.patrimoine-test.retablir-les-valeurs-lues' | texte }}</button>
                </div>
              </form>
            </section>
          </div>
          }

          @if (workspace()?.key !== 'patrimoine-settings') {
          <section class="psy-panel" aria-labelledby="patrimoine-test-caps-title" data-ui-pattern="panel">
            <header>
              <p class="psy-kicker">{{ 'libelle.site.patrimoine-test.capitalisations' | texte: { nombre: d.capitalizations.length } }}</p>
              <h2 id="patrimoine-test-caps-title">{{ 'libelle.site.patrimoine-test.les-clotures-recues-dans-le-stock' | texte }}</h2>
              <p>{{ 'libelle.site.patrimoine-test.elles-naissent-des-clotures-de-periode-b' | texte }}</p>
            </header>
            @if (d.capitalizations.length) {
              <ul class="psy-projects">
                @for (c of d.capitalizations; track c.id) {
                  <li>
                    <div>
                      <strong>{{ c.label }}</strong>
                      <small>
                        {{ c.date }} · <code>{{ c.amountCents }}</code> {{ 'libelle.site.patrimoine-test.centimes-rev' | texte: { revision: c.revision } }}
                        @if (c.source) {
                          {{ 'libelle.site.patrimoine-test.source-type' | texte: { type: c.source.kind } }}
                          <a [routerLink]="['/object-management']" [queryParams]="{ inspect: c.source.id }"><code>{{ c.source.id }}</code></a>
                        } @else {
                          {{ 'libelle.site.patrimoine-test.source' | texte }} <code>null</code>
                        }
                      </small>
                    </div>
                    <span [attr.data-tone]="c.amount < 0 ? 'danger' : c.amount > 0 ? 'success' : null">{{ c.amount | euros }}</span>
                    <a [routerLink]="['/object-management']" [queryParams]="{ inspect: c.id }">{{ 'libelle.site.patrimoine-test.inspecter' | texte }}</a>
                  </li>
                }
              </ul>
            } @else {
              <p class="psy-state">{{ 'libelle.site.patrimoine-test.aucune-capitalisation-elles-naissent-des' | texte }}</p>
            }
          </section>
          }

          @if (!workspace()) {
          <details class="psy-json app-disclosure">
            <summary>{{ 'libelle.site.patrimoine-test.json-brut' | texte }}</summary>
            <pre>{{ d | json }}</pre>
          </details>
          }
        } @else if (!loadError()) {
          <p class="psy-state" role="status">{{ 'libelle.site.patrimoine-test.lecture-du-patrimoine' | texte }}</p>
        }
      }
    </div>
  `,
})
export class PatrimoineTest {
  protected readonly inputValue = inputValue;
  private api = inject(Api);
  protected ctx = inject(RecetteContext);
  protected workspace = injectPageWorkspace();

  protected data = signal<PatrimoineRead | null>(null);
  protected loadError = signal<ApiError | null>(null);
  protected openingStock = signal('');
  protected openingDate = signal('');
  protected objective = signal('');
  protected busy = signal(false);
  protected saveError = signal<ApiError | null>(null);
  protected savedNote = signal<string | null>(null);

  /** Pastilles du bandeau : valeurs lues, sans calcul. */
  protected chips = computed<HeroChip[]>(() => {
    const d = this.data();
    if (!this.ctx.userId() || !d) return [];
    return [
      { label: 'Révision', value: String(d.patrimoine.revision) },
      { label: "Date d'ouverture", value: d.patrimoine.openingDate ?? 'null' },
      { label: 'Capitalisations', value: String(d.capitalizations.length) },
    ];
  });

  /** Tuiles des sommes brutes (raw) renvoyées par le middleware ; aucune somme n'est recalculée ici. */
  protected tiles = computed<MetricTile[]>(() => {
    const d = this.data();
    if (!d) return [];
    return [
      {
        id: 'opening',
        label: "Stock d'ouverture",
        value: d.raw.openingStock === null ? 'Inconnu' : euros(d.raw.openingStock),
        tone: d.raw.openingStock === null ? 'warning' : null,
        emphasis: true,
        note: d.raw.openingStock === null ? 'raw.openingStock · null (inconnu, distinct de 0).' : 'raw.openingStock',
      },
      { id: 'capitalized', label: 'Capitalisé', value: euros(d.raw.capitalized), note: 'raw.capitalized · somme brute des capitalisations.' },
      { id: 'caps', label: 'Capitalisations', value: String(d.capitalizations.length), note: 'Nées des clôtures de période BPM.' },
    ];
  });

  constructor() {
    effect(() => {
      const userId = this.ctx.userId();
      untracked(() => {
        this.data.set(null);
        if (userId) this.load();
      });
    });
  }

  async load() {
    this.loadError.set(null);
    try {
      const d = await this.api.patrimoine();
      this.data.set(d);
      this.fill(d);
    } catch (err) {
      this.loadError.set(toApiError(err));
    }
  }

  /** Relit la version actuelle sans écraser la saisie (nouvelle base pour expectedRevision). */
  async reloadKeepingInput() {
    try {
      this.data.set(await this.api.patrimoine());
      this.saveError.set(null);
    } catch (err) {
      this.saveError.set(toApiError(err));
    }
  }

  fill(d: PatrimoineRead) {
    this.openingStock.set(d.patrimoine.openingStock === null ? '' : String(d.patrimoine.openingStock));
    this.openingDate.set(d.patrimoine.openingDate ?? '');
    this.objective.set(d.patrimoine.objective === null ? '' : String(d.patrimoine.objective));
  }

  async save(d: PatrimoineRead) {
    this.saveError.set(null);
    this.savedNote.set(null);
    const stock = parseAmount(this.openingStock());
    const objective = parseAmount(this.objective());
    const invalid = (field: string, message: string) => this.saveError.set(new ApiError(400, { code: 'VALIDATION', action: 'local', message, details: { field } }));
    if (stock === 'invalid') return invalid('openingStock', "Stock d'ouverture : montant en euros attendu, ou vide.");
    if (objective === 'invalid') return invalid('objective', 'Objectif : montant en euros attendu, ou vide.');
    this.busy.set(true);
    try {
      const fresh = await this.api.updatePatrimoine(d.patrimoine.id, {
        expectedRevision: d.patrimoine.revision,
        openingStock: stock,
        openingDate: this.openingDate() || null,
        objective,
      });
      this.data.set(fresh);
      this.fill(fresh);
      this.savedNote.set(`Enregistré : révision ${fresh.patrimoine.revision}.`);
    } catch (err) {
      this.saveError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }
}
