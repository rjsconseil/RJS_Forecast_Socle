import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleFoyer, GestesDecisions, GestesProjets } from '../tampon';
import { FamilleVide } from './famille-vide';

const SORTES = {
  vote: { icone: 'votes', titre: 'libelle.famille.conseil.rien.vote', texte: 'libelle.famille.conseil.rien.vote.texte', geste: 'libelle.famille.conseil.rien.vote.geste' },
  projet: { icone: 'projets', titre: 'libelle.famille.conseil.rien.projet', texte: 'libelle.famille.conseil.rien.projet.texte', geste: 'libelle.famille.conseil.rien.projet.geste' },
  tache: { icone: 'taches', titre: 'libelle.famille.conseil.rien.tache', texte: 'libelle.famille.conseil.rien.tache.texte', geste: 'libelle.famille.evenement.tache' },
} as const;

/** Un temps du conseil où il n'y a rien à voir : à quoi il sert, et de quoi commencer. */
@Component({
  selector: 'famille-conseil-rien',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleVide],
  template: `<famille-vide [icone]="s().icone" [titre]="s().titre" [texte]="s().texte">@if (peut()) { <button type="button" class="btn btn-secondary" (click)="commencer()">{{ s().geste | texte }}</button> }</famille-vide>`,
})
export class FamilleConseilRien {
  private readonly projets = inject(GestesProjets);
  private readonly decisions = inject(GestesDecisions);
  private readonly droits = inject(FamilleFoyer).droits;
  readonly sorte = input.required<keyof typeof SORTES>();
  protected readonly s = computed(() => SORTES[this.sorte()]);
  protected readonly peut = computed(() => (this.sorte() === 'projet' ? this.droits().gerer : this.droits().contribuer));

  protected commencer(): void {
    if (this.sorte() === 'projet') this.projets.creer(() => undefined);
    else if (this.sorte() === 'vote') void this.decisions.ouvrirVote();
    else void this.projets.ajouterTache();
  }
}
