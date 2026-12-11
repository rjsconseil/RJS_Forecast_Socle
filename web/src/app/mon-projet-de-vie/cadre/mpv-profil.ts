import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecetteContext, UserDirectory } from '../../core/api.service';
import { TextePipe } from '../../core/textes';

@Component({
  selector: 'mpv-profil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  templateUrl: './mpv-profil.html',
})
export class MpvProfil {
  private readonly user = inject(RecetteContext);
  protected readonly profiles = inject(UserDirectory).users;
  protected readonly selectedProfile = signal('');

  protected openProfile(): void {
    const id = this.selectedProfile();
    if (this.profiles().some(profile => profile.id === id)) this.user.select(id);
  }
}
