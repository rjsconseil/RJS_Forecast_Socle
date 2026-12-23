import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ForecastStylesHost } from '../../presentation/forecast-styles';
import { BpmProfilePicker } from '../bpm/contrat-interface/profil';

@Component({
  selector: 'mpv-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProfilePicker, ForecastStylesHost],
  template: `<rjs-forecast-styles /><bpm-profile-picker idPrefix="mpv-profil" />`,
})
export class MpvProfil {}
