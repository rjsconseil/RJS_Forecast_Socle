import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { validDate } from './calendar-dates';
import { CALENDAR } from './calendar-personalization';
import { TextePipe } from '../core/textes';

/** Agenda : les repères de la période, jour par jour, et la saisie d’une nouvelle date. */
@Component({
  selector: 'rjs-calendar-agenda',
  imports: [TextePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-agenda.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-agenda.host.scss',
})
export class CalendarAgenda {
  protected readonly cal = inject(CALENDAR);
  protected readonly valid = validDate;
}
