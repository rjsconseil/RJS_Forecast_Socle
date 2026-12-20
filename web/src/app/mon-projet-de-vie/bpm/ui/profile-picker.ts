import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { BpmProfilePickerRelais } from './profile-picker.relais';

/** Sélecteur de profil : Présentation pure, branchée à `BpmProfilePickerRelais` (Zone Tampon). */
@Component({
  selector: 'bpm-profile-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  providers: [BpmProfilePickerRelais],
  templateUrl: './profile-picker.html',
})
export class BpmProfilePicker {
  protected readonly inputValue = inputValue;
  readonly idPrefix = input('astra-profile');
  private readonly relais = inject(BpmProfilePickerRelais);

  protected readonly profiles = this.relais.profiles;
  protected readonly selectedProfile = this.relais.selectedProfile;

  protected openProfile(): void {
    this.relais.openProfile();
  }
}
