import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { detailsOpen, inputValue } from '../../../shared/dom-events';
import { BpmExpensesController } from './expenses.controller';

/** Mouvements : regroupement, dates lues, recherche, sens et panneau « Affiner ». Chaque choix est gardé dans l'adresse. */
@Component({
  selector: 'bpm-expense-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FormsModule],
  host: { style: 'display: contents' },
  styleUrls: ['../ref-styles/bpm-pages.scss', './expense-filters.scss'],
  templateUrl: './expense-filters.html',
})
export class BpmExpenseFilters {
  protected readonly inputValue = inputValue;
  protected readonly detailsOpen = detailsOpen;
  protected readonly ctx = inject(TamponContextePage);
  protected readonly ctrl = inject(BpmExpensesController);
}
