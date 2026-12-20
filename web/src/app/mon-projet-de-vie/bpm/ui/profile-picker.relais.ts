import { Injectable, inject, signal } from '@angular/core';
import { RecetteContext, UserDirectory } from '../../../core/api.service';

/** Relais Zone Tampon du sélecteur de profil (`bpm-profile-picker`). */
@Injectable()
export class BpmProfilePickerRelais {
  private readonly user = inject(RecetteContext);
  readonly profiles = inject(UserDirectory).users;
  readonly selectedProfile = signal('');

  openProfile(): void {
    const id = this.selectedProfile();
    if (this.profiles().some(profile => profile.id === id)) this.user.select(id);
  }
}
