import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CALENDAR } from './calendar-personalization';
import { CalendarEvent } from './calendar.models';
import { TopLayerDirective } from './top-layer.directive';
import { TextePipe } from '../core/textes';

/** Aperçu d’une journée, commun à la grille et à la vue annuelle : son bilan, le détail d’un indicateur et ses repères. */
@Component({
  selector: 'rjs-calendar-day-peek',
  imports: [TextePipe, TopLayerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-day-peek.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-day-peek.host.scss',
})
export class CalendarDayPeek {
  protected readonly cal = inject(CALENDAR);
  readonly day = input.required<string>();
  readonly events = input.required<CalendarEvent[]>();
  readonly expanded = input.required<boolean>();
  /** Ouvert depuis la vue annuelle (sinon depuis la grille). */
  readonly year = input.required<boolean>();
}
