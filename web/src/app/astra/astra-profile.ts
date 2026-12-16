import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BpmProfilePicker } from '../bpm/ui/profile-picker';

@Component({
  selector: 'astra-profile-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProfilePicker],
  template: `<bpm-profile-picker idPrefix="astra-profile" />`,
})
export class AstraProfilePicker {}
