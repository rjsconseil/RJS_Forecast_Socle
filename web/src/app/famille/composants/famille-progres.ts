import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { Groupe } from '../tampon';

/** L'avancement expliqué : la part des tâches faites, comptée par la base, et ce qui est en retard. */
@Component({
  selector: 'famille-progres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe],
  host: { class: 'fam-progres' },
  template: `
    @let s = suivi();
    <span>{{ titre() | texte }}</span><b>{{ s.avancement | pct }}</b>
    <progress class="fam-jauge" [value]="s.avancement ?? 0" max="100" [attr.aria-label]="titre() | texte"></progress>
    <small>{{ 'libelle.famille.projet.etapes-courtes' | texte: { faites: s.faites, total: s.nombre } }}@if (s.enRetard) { <strong data-ton="danger">{{ 'libelle.quotidien.gestion.en-retard-2' | texte: { nombre: s.enRetard } }}</strong> }</small>
  `,
})
export class FamilleProgres {
  readonly suivi = input.required<Groupe>();
  readonly titre = input('libelle.commun.avancement');
}
