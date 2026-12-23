import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CalendarDayPeek } from './calendar-day-peek';
import { WEEKDAYS } from './calendar-dates';
import { CALENDAR } from './calendar-personalization';
import { TopLayerDirective } from './top-layer.directive';
import { TextePipe } from '../core/textes';

/** Vue annuelle : douze mois, un jour coloré par sa charge, et son aperçu. */
@Component({
  selector: 'rjs-calendar-year-grid',
  imports: [TextePipe, TopLayerDirective, CalendarDayPeek],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-year-grid.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-year-grid.host.scss',
})
export class CalendarYearGrid {
  protected readonly cal = inject(CALENDAR);
  protected readonly weekdays = WEEKDAYS;
}
