import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { Direction } from '../../../platform/connexion';
import { cents, CentsPipe, ShortDatePipe } from '../../../core/format';
import { MetricTilesComponent } from '../../../shared/metric-tiles.component';
import { TextePipe } from '../../../core/textes';
import { inputValue, inputChecked } from '../../../shared/dom-events';
import { BpmAmount } from '../ui/amount';
import { BpmState } from '../ui/state';
import { BpmActBudgetTypeRead } from './act-budget-type-read';
import {
  BpmActBudgetTypeRelais,
  type BudgetTypeNewDraft,
  type BudgetTypeRowDraft,
} from './act-budget-type.relais';

/**
 * Panneau « Budget type » du Budget du projet de vie : Présentation pure.
 * Toute la logique de lecture, brouillons et écritures transite par `BpmActBudgetTypeRelais` (Zone Tampon).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-act-budget-type',
  imports: [TextePipe, BpmAmount, BpmState, MetricTilesComponent, CentsPipe, ShortDatePipe, BpmActBudgetTypeRead],
  providers: [BpmActBudgetTypeRelais],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-month-type.component.scss', '../ref-styles/bpm-month-type-modes.scss'],
  templateUrl: './act-budget-type.html',
})
export class BpmActBudgetType {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  private readonly relais = inject(BpmActBudgetTypeRelais);

  protected readonly directions = this.relais.directions;
  protected readonly cadences = this.relais.cadences;
  protected readonly cadenceLabel = this.relais.cadenceLabel;
  protected readonly bt = this.relais.bt;
  protected readonly tiles = this.relais.tiles;
  protected readonly rows = this.relais.rows;
  protected readonly news = this.relais.news;
  protected readonly busy = this.relais.busy;
  readonly editing = this.relais.editing;
  protected readonly savingRow = this.relais.savingRow;
  protected readonly message = this.relais.message;
  protected readonly confirmRemove = this.relais.confirmRemove;
  protected readonly removing = this.relais.removing;
  protected readonly pendingCount = this.relais.pendingCount;

  readonly pendingChanges = computed(() => this.relais.pendingCount());
  readonly saving = computed(() => this.relais.busy());
  readonly feedback = computed(() => this.relais.message());
  readonly ready = this.relais.ready;

  addRecurring(direction: Direction) { this.relais.addLine(direction); }
  startEditing() { this.relais.startEditing(); }
  stopEditing() { this.relais.stopEditing(); }

  protected rowsOf = (d: Direction) => this.relais.rowsOf(d);
  protected newsOf = (d: Direction) => this.relais.newsOf(d);
  protected centersOf = (d: Direction) => this.relais.centersOf(d);
  protected isDirty = (r: BudgetTypeRowDraft) => this.relais.isDirty(r);
  protected settledToFix = (r: BudgetTypeRowDraft) => this.relais.settledToFix(r);
  protected settledNotice = (r: BudgetTypeRowDraft) => this.relais.settledNotice(r);
  protected patch = (id: string, p: Partial<BudgetTypeRowDraft>) => this.relais.patch(id, p);
  protected resetRow = (id: string) => this.relais.resetRow(id);
  protected patchNew = (key: string, p: Partial<BudgetTypeNewDraft>) => this.relais.patchNew(key, p);
  protected dropNew = (key: string) => this.relais.dropNew(key);
  protected addLine = (direction: Direction) => this.relais.addLine(direction);
  protected isLeaving = (r: BudgetTypeRowDraft) => this.relais.isLeaving(r);
  protected notStartedRow = (r: BudgetTypeRowDraft) => this.relais.notStartedRow(r);
  protected removalNotice = (r: BudgetTypeRowDraft) => this.relais.removalNotice(r);
  protected countsInCycle = (r: BudgetTypeRowDraft) => this.relais.countsInCycle(r);
  protected askRemove = (id: string) => this.relais.askRemove(id);

  removeLine(r: BudgetTypeRowDraft) { return this.relais.removeLine(r); }
  keepLine(r: BudgetTypeRowDraft) { return this.relais.keepLine(r); }
  saveRow(r: BudgetTypeRowDraft) { return this.relais.saveRow(r); }
  saveNewLine(n: BudgetTypeNewDraft) { return this.relais.saveNewLine(n); }
  saveAll() { return this.relais.saveAll(); }

  protected readonly fmt = cents;
}
