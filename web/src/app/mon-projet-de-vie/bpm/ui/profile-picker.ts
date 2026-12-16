import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecetteContext, UserDirectory } from '../../../core/api.service';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';

@Component({
  selector: 'bpm-profile-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  templateUrl: './profile-picker.html',
})
export class BpmProfilePicker {
  protected readonly inputValue = inputValue;
  readonly idPrefix = input('astra-profile');
  private readonly user = inject(RecetteContext);
  protected readonly profiles = inject(UserDirectory).users;
  protected readonly selectedProfile = signal('');

  protected openProfile(): void {
    const id = this.selectedProfile();
    if (this.profiles().some(profile => profile.id === id)) this.user.select(id);
  }
}
