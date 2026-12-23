import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CalendarDayPeek } from './calendar-day-peek';
import { WEEKDAYS } from './calendar-dates';
import { CALENDAR } from './calendar-personalization';
import { TopLayerDirective } from './top-layer.directive';
import { TextePipe } from '../core/textes';

/** Grille de la semaine ou du mois : une case par jour, ses repères et son aperçu. */
@Component({
  selector: 'rjs-calendar-month-grid',
  imports: [TextePipe, TopLayerDirective, CalendarDayPeek],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-month-grid.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-month-grid.host.scss',
})
export class CalendarMonthGrid {
  protected readonly cal = inject(CALENDAR);
  protected readonly weekdays = WEEKDAYS;
}
