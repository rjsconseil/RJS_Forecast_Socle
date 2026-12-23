import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CALENDAR, CalendarPersonalization } from './calendar-personalization';
import { TextePipe } from '../core/textes';

/** Volet « Sources et affichage » du calendrier, ou la même chose en page de réglages ; un simple résumé quand il est fermé à la personne. */
@Component({
  selector: 'rjs-calendar-settings',
  imports: [TextePipe, CalendarPersonalization],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-settings.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-settings.host.scss',
})
export class CalendarSettings {
  protected readonly cal = inject(CALENDAR);
}
