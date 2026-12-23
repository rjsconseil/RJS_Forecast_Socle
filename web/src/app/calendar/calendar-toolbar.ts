import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CALENDAR } from './calendar-personalization';
import { TextePipe } from '../core/textes';

/** Commandes du calendrier : regroupement, éléments terminés, vue et période. La page hôte peut porter les siennes à la place. */
@Component({
  selector: 'rjs-calendar-toolbar',
  imports: [TextePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar-toolbar.html',
  host: { style: 'display: contents' },
  styleUrl: './calendar-toolbar.host.scss',
})
export class CalendarToolbar {
  protected readonly cal = inject(CALENDAR);

  protected openMonthPicker(input: HTMLInputElement) {
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }
}
