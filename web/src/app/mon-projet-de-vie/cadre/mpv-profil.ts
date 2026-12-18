import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BpmProfilePicker } from '../bpm/contrat-interface/composants';

@Component({
  selector: 'mpv-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProfilePicker],
  template: `<bpm-profile-picker idPrefix="mpv-profil" />`,
})
export class MpvProfil {}
