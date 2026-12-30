import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarPage } from '../../../calendar/calendar.page';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

/**
 * Calendrier de l'étape « Vivre le cycle » : copie de l'habillage BPM du calendrier transverse (bpm/pages/calendar.page).
 * Le moteur du calendrier reste PARTAGÉ (fonctionnalité transverse) ; les réglages de la page (sources proposées, vue
 * compacte) viennent des données de route de la source `calendrier-budget` et de l'étape. La boussole de BPM n'est pas
 * reprise : le parcours de Mon projet de vie (bandeau et menu des étapes) mène déjà à l'étape suivante.
 */
@Component({
  selector: 'mpv-calendrier',
  imports: [CalendarPage, Rjs2iamDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-calendar-page rjs2iam="56" />`,
})
export class MpvCalendrierPage {}
