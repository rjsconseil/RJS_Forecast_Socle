import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';

/**
 * Feuilles métier de la présentation Forecast (Axe 1) : chargées paresseusement avec les cadres
 * `astra-part` et `mpv-cadre` plutôt que dans la feuille globale `styles.scss`.
 * L'ordre de `styleUrls` reproduit exactement l'ordre de cascade historique de `presentation/styles/_index.scss`.
 */
@Component({
  selector: 'rjs-forecast-styles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: '',
  styleUrls: [
    './styles/bpm/_presentation.scss',
    './styles/bpm/_projects.scss',
    './styles/bpm/_projects-detail.scss',
    './styles/bpm/_budget-cycle-host.scss',
    './styles/bpm/_application.scss',
    './styles/bpm/_application-surfaces.scss',
    './styles/bpm/_finitions.scss',
    './styles/bpm/_semantics.scss',
    './styles/_home.scss',
    './styles/_frame.scss',
    './styles/_toolbar.scss',
    './styles/_rail.scss',
    './styles/_screens.scss',
    './styles/_pages.scss',
    './styles/_pages-wealth.scss',
    './styles/_narrow.scss',
    './styles/_movements.scss',
    './styles/_dialogs.scss',
    './styles/_alignment.scss',
    './styles/_metrics.scss',
    './styles/_mon-projet-de-vie.scss',
  ],
})
export class ForecastStylesHost {}
