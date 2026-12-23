import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ForecastStylesHost } from '../presentation/forecast-styles';
import { BpmProfilePicker } from '../bpm/ui/profile-picker';

@Component({
  selector: 'astra-profile-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProfilePicker, ForecastStylesHost],
  template: `<rjs-forecast-styles /><bpm-profile-picker idPrefix="astra-profile" />`,
})
export class AstraProfilePicker {}
