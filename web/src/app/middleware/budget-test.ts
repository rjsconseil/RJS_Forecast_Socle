import { localToday } from '../calendar/calendar-dates';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, ApiError, newRequestKey, RecetteContext, toApiError } from '../core/api.service';
import { BudgetObject, CostCenter, Direction, Operation } from '../core/models';
import { EurosPipe, parseAmount } from '../core/format';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { injectPageWorkspace } from '../plan/page-workspace';
import { TextePipe } from '../core/textes';
import { inputValue } from '../shared/dom-events';

interface OperationForm {
  budgetId: string;
  direction: Direction;
  label: string;
  amount: string;
  date: string;
  status: 'planned' | 'realized';
  costCenterRef: string;
}

/** Interface de test du niveau 2 (Budget Management) : lecture brute et commandes du middleware. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-budget-test',
  imports: [TextePipe, JsonPipe, RouterLink, EurosPipe, AppHeroComponent],
  styleUrl: './budget-test.scss',
  template: `
    <div class="page page-wide budget-page">
      <!-- En-tête de la référence (rjs-app-hero, ambiance Budget) : la coquille le fige sous la barre du haut. -->
      <rjs-app-hero
        tone="indigo"
        headingId="budget-test-title"
        [kicker]="'libelle.site.budget-test.budget-management-interface-de-test-nive' | texte"
        [title]="workspace()?.title ?? 'Budget — middleware'"
        [lead]="workspace()?.lead ?? 'Lecture brute des Budgets, opérations et postes du user actif. Les commandes appellent directement le middleware (hors parcours applicatif BPM).'"
        [chips]="chips()"
        [result]="createError() || realizeError() ? { message: (createError() ?? realizeError())!.message, tone: 'danger' } : created() ? { message: 'Opération créée. Le Budget sélectionné a été relu.', tone: 'success' } : null"
        [toolsLabel]="'libelle.commun.commandes-du-middleware' | texte"
      >
        <button heroActions type="button" class="app-hero-action" (click)="load()" [disabled]="!ctx.userId()">{{ 'libelle.commun.relire' | texte }}</button>
        <ng-container heroActions>
        @if (!workspace()) {
          <a heroActions class="app-hero-action is-secondary" routerLink="/socle/budget/operations" [queryParams]="{ budget: selectedId() }">{{ 'libelle.site.budget-test.gerer-les-operations' | texte }}</a>
          <a heroActions class="app-hero-action is-secondary" routerLink="/socle/budget/centres">{{ 'libelle.site.budget-test.postes' | texte }}</a>
        }
        </ng-container>
        @if (workspace()?.key === 'budget-operations') {
          <button heroPrimary type="button" class="app-hero-action" (click)="create()" [disabled]="busy() || !budgets().length">{{ busy() ? 'Envoi…' : 'Créer l’opération saisie' }}</button>
        }
        @if (workspace()?.key === 'budget-operations') {
          <label heroTools class="adm-hero-field">{{ 'libelle.commun.budget' | texte }}
            <select [value]="selectedId() ?? ''" (change)="select(inputValue($event)); patch({ budgetId: inputValue($event) })">
              @for (b of budgets(); track b.id) { <option [value]="b.id" [selected]="selectedId() === b.id">{{ b.name }} · {{ b.role }}</option> }
            </select>
          </label>
        }
      </rjs-app-hero>

      @if (!ctx.userId()) {
        <section class="plan-empty" role="status">
          <p>{{ 'libelle.site.budget-test.choisir-un-user-de-test-dans-l-en-tete-l' | texte }}</p>
        </section>
      } @else {
        <section class="budget-workspace" aria-labelledby="budget-test-title">
          @if (loadError(); as e) {
            <div class="bw-feedback" data-tone="danger" role="alert"><strong>{{ e.body.code }}</strong> — {{ e.message }}<pre>{{ e.body.details | json }}</pre></div>
          }

          @if (!workspace()) {
          <div class="bw-manager-toolbar">
            <p>{{ 'libelle.site.budget-test.choisissez-un-budget-relisez-ses-valeurs' | texte }}</p>
            <div class="bw-actions">
              <a class="btn btn-secondary" routerLink="/socle/budget/centres">{{ 'libelle.site.budget-test.postes' | texte }}</a>
              <a class="btn btn-primary" routerLink="/socle/budget/operations" [queryParams]="{ budget: selectedId() }">{{ 'libelle.site.budget-test.ouvrir-les-operations' | texte }}</a>
            </div>
          </div>

          <section class="bw-manager-columns" id="budget-manage" [attr.aria-label]="'libelle.site.budget-test.elements-et-valeurs-enregistrees' | texte">
            <section class="bw-section bw-manager-list-panel" aria-labelledby="budget-test-list-title">
              <div class="bw-section-head">
                <div>
                  <h2 id="budget-test-list-title">{{ 'libelle.site.budget-test.budgets-enregistres' | texte }} <span>{{ 'libelle.site.budget-test.objets-du-middleware' | texte }}</span></h2>
                  <p>{{ 'libelle.site.budget-test.selectionnez-un-budget-pour-relire-ses-v' | texte }}</p>
                </div>
                <strong class="bw-manager-count">{{ budgets().length }}</strong>
              </div>
              @if (budgets().length) {
                <div class="bw-manager-list-scroll" tabindex="0" [attr.aria-label]="'libelle.site.budget-test.liste-des-budgets' | texte">
                  @for (group of budgetGroups(); track group.id) {
                    <section class="bw-manager-core-group" [attr.aria-label]="'Projet du noyau : ' + group.title">
                      <h3>{{ 'libelle.site.budget-test.projet-du-noyau' | texte }} <strong>{{ group.title }}</strong><span>{{ 'libelle.site.budget-test.budget-s' | texte: { nombre: group.budgets.length } }}</span></h3>
                      <ul class="bw-manager-list">
                        @for (b of group.budgets; track b.id) {
                          <li>
                            <button
                              type="button"
                              (click)="select(b.id)"
                              [class.is-selected]="selectedId() === b.id"
                              [attr.aria-pressed]="selectedId() === b.id"
                            >
                              <span>
                                <strong>{{ b.name }}</strong>
                                <small>{{ 'libelle.site.budget-test.operation-s' | texte: { nombre: b.operationCount } }} {{ 'libelle.site.budget-test.realisee-s-rev' | texte: { nombre: b.realizedCount } }} {{ b.revision }}</small>
                                <span class="bw-badge" [attr.data-tone]="b.role === 'life' ? 'success' : 'neutral'">{{ b.role }}</span>
                              </span>
                              <span aria-hidden="true">→</span>
                            </button>
                          </li>
                        }
                      </ul>
                    </section>
                  }
                </div>
              } @else {
                <div class="bw-empty bw-manager-empty">
                  <strong>{{ 'libelle.site.budget-test.aucun-budget-pour-le-moment' | texte }}</strong>
                  <p>{{ 'libelle.site.budget-test.le-middleware-ne-renvoie-aucun-budget-po' | texte }}</p>
                </div>
              }
            </section>

            <section class="bw-section bw-manager-detail-panel" aria-labelledby="budget-test-detail-title">
              @if (selected(); as s) {
                <header class="bw-manager-detail-head">
                  <h2 id="budget-test-detail-title">{{ 'libelle.site.budget-test.element-enregistre' | texte }} <span>{{ 'libelle.site.budget-test.budget' | texte: { role: s.budget.role } }}</span></h2>
                  <h3>{{ s.budget.name }}</h3>
                  <small>{{ 'libelle.site.budget-test.reference' | texte: { reference: s.budget.id } }}</small>
                  <p class="bw-manager-link-path">
                    <a [routerLink]="['/object-management']" [queryParams]="{ inspect: s.budget.coreProjectId }">{{ s.budget.projectTitle ?? 'Projet du noyau' }}</a>
                    <span aria-hidden="true">→</span>
                    <a [routerLink]="['/object-management']" [queryParams]="{ inspect: s.budget.id }">{{ s.budget.name }}</a>
                  </p>
                </header>
                <div class="bw-manager-detail-scroll" tabindex="0" [attr.aria-label]="'Valeurs du Budget ' + s.budget.name">
                  <section class="bw-manager-characteristics">
                    <h3>{{ 'libelle.site.budget-test.caracteristiques-enregistrees' | texte }}</h3>
                    <dl class="bw-manager-fields">
                      <div><dt>{{ 'libelle.site.budget-test.id' | texte }}</dt><dd><code>{{ s.budget.id }}</code></dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.role' | texte }}</dt><dd>{{ s.budget.role }}</dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.projet-noyau' | texte }}</dt><dd>{{ s.budget.projectTitle ?? '—' }}<br /><code>{{ s.budget.coreProjectId }}</code></dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.budget-pere' | texte }}</dt><dd>{{ s.budget.parentBudgetName ?? '—' }}<br /><code>{{ s.budget.parentBudgetId ?? 'null' }}</code></dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.operations' | texte }}</dt><dd>{{ s.budget.operationCount }}</dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.realisees' | texte }}</dt><dd>{{ s.budget.realizedCount }}</dd></div>
                      <div><dt>{{ 'libelle.site.budget-test.revision' | texte }}</dt><dd>{{ s.budget.revision }}</dd></div>
                    </dl>
                  </section>
                  <details class="budget-test-json app-disclosure">
                    <summary>{{ 'libelle.site.budget-test.json-brut-du-budget' | texte }}</summary>
                    <pre>{{ s.budget | json }}</pre>
                  </details>
                </div>
                <a class="btn btn-secondary bw-manager-open" [routerLink]="['/object-management']" [queryParams]="{ inspect: s.budget.id }">
                  {{ 'libelle.site.budget-test.inspecter-lobjet' | texte }}
                  <span aria-hidden="true">↗</span>
                </a>
              } @else {
                <div class="bw-empty bw-manager-detail-empty">
                  <h2 id="budget-test-detail-title">{{ 'libelle.site.budget-test.element-enregistre-budget' | texte }}</h2>
                  <strong>{{ 'libelle.site.budget-test.choisissez-un-element' | texte }}</strong>
                  <p>{{ 'libelle.site.budget-test.ses-valeurs-brutes-et-ses-operations-app' | texte }}</p>
                </div>
              }
            </section>
          </section>
          }

          @if (workspace()?.key !== 'budget-centers') {
          @if (selected(); as s) {
            <section class="bw-section" aria-labelledby="budget-test-operations-title">
              <div class="bw-section-head">
                <div>
                  <h2 id="budget-test-operations-title">{{ 'libelle.site.budget-test.operations-du-budget' | texte }} <span>« {{ s.budget.name }} »</span></h2>
                  <p>{{ 'libelle.site.budget-test.valeurs-brutes-du-middleware-une-operati' | texte }}</p>
                </div>
                <strong class="bw-manager-count">{{ s.operations.length }}</strong>
              </div>
              @if (realizeError(); as e) {
                <div class="bw-feedback" data-tone="danger" role="alert">
                  <strong>{{ e.body.code }}</strong> — {{ e.message }}<pre>{{ e.body.details | json }}</pre>
                  @if (e.isConflict) {
                    <button type="button" class="btn btn-secondary" (click)="select(s.budget.id)">{{ 'libelle.site.budget-test.relire-les-operations' | texte }}</button>
                  }
                </div>
              }
              @for (o of s.operations; track o.id) {
                <article class="budget-list-card" [class.is-selected]="realizingId() === o.id">
                  <div>
                    <span class="budget-tag" [attr.data-kind]="o.direction === 'income' ? 'income' : null">{{ o.direction }} · {{ o.directionLabel }}</span>
                    <h4>
                      <a [routerLink]="['/object-management']" [queryParams]="{ inspect: o.id }">{{ o.label }}</a>
                    </h4>
                    <p>
                      {{ 'libelle.commun.centre' | texte }} <code>{{ o.costCenterRef }}</code>{{ 'libelle.site.budget-test.provenance' | texte: { centre: o.costCenterLabel ? ' · ' + o.costCenterLabel : '' } }} <code>{{ o.provenance.command }}</code>
                      @if (o.provenance.requestKey) {
                        · <code>{{ o.provenance.requestKey }}</code>
                      }
                    </p>
                    <small>
                      <code>{{ o.id }}</code> {{ 'libelle.site.budget-test.rev' | texte: { revision: o.revision, date: o.date } }} <code>{{ o.amountCents }}</code> {{ 'libelle.site.budget-test.centimes-realise' | texte }} <code>{{ o.realizedAmountCents ?? 'null' }}</code> {{ 'libelle.site.budget-test.centimes-date-realisee' | texte: { date: o.realizedDate ?? '—' } }}
                    </small>
                    @if (o.status === 'planned' && realizingId() === o.id) {
                      <form class="budget-form-inline budget-test-realize" (submit)="$event.preventDefault(); realize(o)" [attr.aria-busy]="busy()">
                        <label>{{ 'libelle.site.budget-test.montant-realise' | texte }}<input [value]="realizedAmount()" (input)="realizedAmount.set(inputValue($event))" inputmode="decimal" [placeholder]="'' + o.amount" /></label>
                        <label>{{ 'libelle.site.budget-test.date-realisee' | texte }}<input type="date" [value]="realizedDate()" (input)="realizedDate.set(inputValue($event))" /></label>
                        <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ 'libelle.site.budget-test.realiser' | texte }}</button>
                        <button class="btn btn-secondary" type="button" (click)="realizingId.set(null)">{{ 'libelle.commun.annuler' | texte }}</button>
                      </form>
                    }
                  </div>
                  <div class="budget-list-card-side">
                    <strong>{{ o.amount | euros }}</strong>
                    <span class="bw-badge" [attr.data-tone]="o.status === 'realized' ? 'success' : 'neutral'">{{ o.status }}</span>
                    <span>{{ o.realizedAmount === null ? 'Non réalisé' : 'Réalisé ' + (o.realizedAmount | euros) }}</span>
                    @if (o.status === 'planned' && realizingId() !== o.id) {
                      <button class="text-link" type="button" [attr.aria-label]="'Réaliser l’opération ' + o.label + ' (' + o.id + ')'" (click)="startRealize(o)">{{ 'libelle.site.budget-test.realiser-2' | texte }}</button>
                    }
                  </div>
                </article>
              } @empty {
                <p class="budget-empty-copy">{{ 'libelle.site.budget-test.aucune-operation-sur-ce-budget' | texte }}</p>
              }
            </section>
          }
          }

          <div class="bw-foundations" [class.is-specialized]="!!workspace()">
            @if (workspace()?.key !== 'budget-centers') {
            <section class="bw-section" id="budget-test-create" #createSection aria-labelledby="budget-test-create-title">
              <div class="bw-section-head">
                <div>
                  <h2 id="budget-test-create-title">{{ 'libelle.site.budget-test.creer-une-operation' | texte }} <span>{{ 'libelle.site.budget-test.test-brut' | texte }}</span></h2>
                  <p>{{ 'libelle.site.budget-test.la-commande-est-envoyee-telle-quelle-au' | texte }}</p>
                </div>
              </div>
              <form class="bw-manager-config" (submit)="$event.preventDefault(); create()" [attr.aria-busy]="busy()">
                <div class="bw-manager-config-grid">
                  <label class="bw-manager-config-wide">
                    <span>{{ 'libelle.site.budget-test.budget-budgetid' | texte }}</span>
                    <select [value]="form().budgetId" (change)="patch({ budgetId: inputValue($event) })">
                      @for (b of budgets(); track b.id) {
                        <option [value]="b.id" [selected]="form().budgetId === b.id">{{ b.name }} · {{ b.role }} · {{ b.id }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>{{ 'libelle.site.budget-test.sens-direction' | texte }}</span>
                    <select [value]="form().direction" (change)="patch({ direction: inputValue($event), costCenterRef: '' })">
                      <option value="charge">{{ 'libelle.site.budget-test.charge' | texte }}</option>
                      <option value="income">{{ 'libelle.site.budget-test.income' | texte }}</option>
                    </select>
                  </label>
                  <label>
                    <span>{{ 'libelle.commun.statut' | texte }}</span>
                    <select [value]="form().status" (change)="patch({ status: inputValue($event) })">
                      <option value="planned">{{ 'libelle.site.budget-test.planned' | texte }}</option>
                      <option value="realized">{{ 'libelle.site.budget-test.realized' | texte }}</option>
                    </select>
                  </label>
                  <label class="bw-manager-config-wide">
                    <span>{{ 'libelle.commun.libelle' | texte }}</span>
                    <input [value]="form().label" (input)="patch({ label: inputValue($event) })" maxlength="200" />
                  </label>
                  <label>
                    <span>{{ 'libelle.site.budget-test.montant' | texte }}</span>
                    <input [value]="form().amount" (input)="patch({ amount: inputValue($event) })" inputmode="decimal" />
                  </label>
                  <label>
                    <span>{{ 'libelle.site.budget-test.date' | texte }}</span>
                    <input type="date" [value]="form().date" (input)="patch({ date: inputValue($event) })" />
                  </label>
                  <label class="bw-manager-config-wide">
                    <span>{{ 'libelle.site.budget-test.poste-costcenterref' | texte }}</span>
                    <select [value]="form().costCenterRef" (change)="patch({ costCenterRef: inputValue($event) })">
                      <option value="">{{ 'libelle.site.budget-test.choisir' | texte }}</option>
                      @for (c of centersForDirection(); track c.ref) {
                        <option [value]="c.ref" [selected]="c.ref === form().costCenterRef">{{ c.label }} · {{ c.ref }}</option>
                      }
                    </select>
                  </label>
                </div>
                <small class="field-hint">{{ 'libelle.site.budget-test.cle-de-demande' | texte }} <code>{{ requestKey }}</code> {{ 'libelle.site.budget-test.conservee-pour-toute-nouvelle-tentative' | texte }}</small>
                @if (createError(); as e) {
                  <div class="bw-feedback" data-tone="danger" role="alert"><strong>{{ e.body.code }}</strong> — {{ e.message }}<pre>{{ e.body.details | json }}</pre></div>
                }
                @if (created(); as c) {
                  <pre class="budget-test-created" role="status">{{ c | json }}</pre>
                }
                <div class="bw-manager-config-actions">
                  <button class="btn btn-primary" type="submit" [disabled]="busy() || !budgets().length">{{ busy() ? 'Envoi…' : 'Créer l’opération' }}</button>
                </div>
              </form>
            </section>
            }

            @if (workspace()?.key !== 'budget-operations') {
            <section class="bw-section" #centersSection aria-labelledby="budget-test-centers-title">
              <div class="bw-section-head">
                <div>
                  <h2 id="budget-test-centers-title">{{ 'libelle.site.budget-test.postes' | texte }}</h2>
                  <p>{{ 'libelle.site.budget-test.centres-standards-et-centres-propres-au' | texte }}</p>
                </div>
                <strong class="bw-manager-count">{{ costCenters().length }}</strong>
              </div>
              @for (c of costCenters(); track c.ref) {
                <article class="budget-list-card">
                  <div>
                    <span class="budget-tag" [attr.data-kind]="c.direction === 'income' ? 'income' : null">{{ c.direction }} · {{ c.directionLabel }}</span>
                    <h4>{{ c.label }}</h4>
                    <small>{{ 'libelle.site.budget-test.ref' | texte }} <code>{{ c.ref }}</code></small>
                  </div>
                  <div class="budget-list-card-side">
                    <strong>{{ c.standard ? 'Standard' : 'Propre au user' }}</strong>
                    @if (c.id) {
                      <a class="text-link" [routerLink]="['/object-management']" [queryParams]="{ inspect: c.id }"><code>{{ c.id }}</code></a>
                    } @else {
                      <span>{{ 'libelle.site.budget-test.cle' | texte }} <code>{{ c.key ?? '—' }}</code></span>
                    }
                  </div>
                </article>
              } @empty {
                <p class="budget-empty-copy">{{ 'libelle.site.budget-test.aucun-poste' | texte }}</p>
              }
            </section>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class BudgetTest {
  protected readonly inputValue = inputValue;
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected ctx = inject(RecetteContext);
  protected workspace = injectPageWorkspace();

  protected budgets = signal<BudgetObject[]>([]);
  protected costCenters = signal<CostCenter[]>([]);
  protected selectedId = signal<string | null>(null);
  protected selected = signal<{ budget: BudgetObject; operations: Operation[] } | null>(null);
  protected loadError = signal<ApiError | null>(null);

  protected form = signal<OperationForm>({ budgetId: '', direction: 'charge', label: '', amount: '', date: localToday(), status: 'planned', costCenterRef: '' });
  protected requestKey = newRequestKey();
  protected busy = signal(false);
  protected createError = signal<ApiError | null>(null);
  protected created = signal<unknown>(null);

  protected realizingId = signal<string | null>(null);
  protected realizedAmount = signal('');
  protected realizedDate = signal('');
  protected realizeError = signal<ApiError | null>(null);

  /** Pastilles du bandeau : volumes lus, sans calcul métier. */
  protected chips = computed<HeroChip[]>(() => {
    if (!this.ctx.userId()) return [];
    const s = this.selected();
    return [
      { label: 'Budgets', value: String(this.budgets().length) },
      { label: 'Postes', value: String(this.costCenters().length) },
      ...(s ? [{ label: 'Budget lu', value: s.budget.name }] : []),
    ];
  });

  /** Budgets regroupés par projet du noyau, comme la liste Manager de la référence (aucun calcul métier). */
  protected budgetGroups = computed(() => {
    const groups = new Map<string, { id: string; title: string; budgets: BudgetObject[] }>();
    for (const b of this.budgets()) {
      const group = groups.get(b.coreProjectId) ?? { id: b.coreProjectId, title: b.projectTitle ?? 'Projet noyau sans titre', budgets: [] };
      group.budgets.push(b);
      groups.set(b.coreProjectId, group);
    }
    return [...groups.values()];
  });

  protected centersForDirection = computed(() => this.costCenters().filter((c) => c.direction === this.form().direction));

  constructor() {
    effect(() => {
      const userId = this.ctx.userId();
      untracked(() => {
        this.selected.set(null);
        this.selectedId.set(null);
        if (userId) this.load();
      });
    });
  }

  patch(p: Partial<OperationForm>) {
    this.form.update((f) => ({ ...f, ...p }));
    // Une autre saisie est une autre demande ; la même, renvoyée, garde sa clé.
    this.requestKey = newRequestKey();
  }

  async load() {
    this.loadError.set(null);
    try {
      const [budgets, centers] = await Promise.all([this.api.budgets(), this.api.budgetCostCenters()]);
      this.budgets.set(budgets);
      this.costCenters.set(centers);
      if (!budgets.some((b) => b.id === this.form().budgetId)) this.patch({ budgetId: budgets[0]?.id ?? '' });
      const sel = this.selectedId() ?? this.route.snapshot.queryParamMap.get('budget');
      if (sel && budgets.some((b) => b.id === sel)) await this.select(sel);
      else if (budgets[0]) await this.select(budgets[0].id);
    } catch (err) {
      this.loadError.set(toApiError(err));
    }
  }

  async select(id: string) {
    this.selectedId.set(id);
    if (this.route.snapshot.queryParamMap.get('budget') !== id) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: { budget: id }, queryParamsHandling: 'merge', replaceUrl: true });
    }
    if (this.workspace()?.key === 'budget-operations') this.patch({ budgetId: id });
    this.realizeError.set(null);
    try {
      const lu = await this.api.budget(id);
      if (this.selectedId() === id) this.selected.set(lu);
    } catch (err) {
      if (this.selectedId() === id) this.loadError.set(toApiError(err));
    }
  }

  private local(message: string, field: string) {
    this.createError.set(new ApiError(400, { code: 'VALIDATION', action: 'local', message, details: { field } }));
  }

  async create() {
    const f = this.form();
    this.createError.set(null);
    this.created.set(null);
    const amount = parseAmount(f.amount);
    // Contrôle minimal côté test : l'API reste juge (les erreurs sont affichées brutes).
    if (amount === 'invalid' || amount === null) return this.local('Montant en euros attendu (ex. 12,50).', 'amount');
    this.busy.set(true);
    try {
      const r = await this.api.createBudgetOperation({
        requestKey: this.requestKey,
        budgetId: f.budgetId,
        direction: f.direction,
        label: f.label,
        amount,
        date: f.date,
        status: f.status,
        costCenterRef: f.costCenterRef,
      });
      this.created.set(r);
      this.requestKey = newRequestKey();
      await this.load();
      if (r.operation?.budgetId) await this.select(r.operation.budgetId);
    } catch (err) {
      this.createError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }

  startRealize(o: Operation) {
    this.realizingId.set(o.id);
    this.realizedAmount.set('');
    this.realizedDate.set('');
    this.realizeError.set(null);
  }

  async realize(o: Operation) {
    this.realizeError.set(null);
    const body: { expectedRevision: number; realizedAmount?: number; realizedDate?: string } = { expectedRevision: o.revision };
    const amount = parseAmount(this.realizedAmount());
    if (amount === 'invalid') {
      this.realizeError.set(new ApiError(400, { code: 'VALIDATION', action: 'local', message: 'Montant réalisé invalide.', details: { field: 'realizedAmount' } }));
      return;
    }
    if (amount !== null) body.realizedAmount = amount;
    if (this.realizedDate()) body.realizedDate = this.realizedDate();
    this.busy.set(true);
    try {
      await this.api.realizeBudgetOperation(o.id, body);
      this.realizingId.set(null);
      await this.load();
    } catch (err) {
      this.realizeError.set(toApiError(err));
    } finally {
      this.busy.set(false);
    }
  }
}
