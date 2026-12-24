import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { FamilleFoyer, imageDeLObjectif, moisDuJour, type MouvementEpargne, type Objectif } from '../tampon';
import { FamilleSection } from './famille-section';
import { FamilleVisages } from './famille-visage';

/** Les objectifs atteints, repliés : on les ouvre pour se féliciter, voir qui y a participé et se servir de la somme encore rangée. */
@Component({
  selector: 'famille-objectifs-reussites',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleSection, FamilleVisages],
  template: `
    <famille-section [titre]="'libelle.famille.objectifs.reussites.titre'" icone="cloture" [nombre]="objectifs().length" [repliable]="true" [ouverte]="ouverte()" [resume]="resume()" (basculer)="ouverte.set(!ouverte())">
      <div class="fam-fete" aria-hidden="true">@for (c of confettis; track c) { <i></i> }</div>
      <ul class="fam-reussites">
        @for (o of objectifs(); track o.id) {
          <li>
            <span class="fam-embleme" data-taille="grand" aria-hidden="true">{{ image(o) }}</span>
            <div><b>{{ o.nom }}</b>
              <small>{{ 'libelle.famille.objectifs.reussites.reuni' | texte: { montant: o.cibleCents } }}@if (o.suivi.dernierLe) { · {{ mois(o.suivi.dernierLe) }} }</small>
              @let qui = merci(o.id);
              @if (qui.length) { <span class="fam-merci"><famille-visages [membres]="qui" />{{ 'libelle.famille.objectifs.reussites.merci' | texte }}</span> }</div>
            @if (o.chiffres.placeCents > 0 && droits().gerer) { <button type="button" class="btn btn-secondary fam-petit" (click)="utiliser.emit(o)">{{ 'libelle.famille.objectifs.reussites.utiliser' | texte: { montant: o.chiffres.placeCents } }}</button> }
            @if (droits().gerer) { <button type="button" class="fam-lien" (click)="modifier.emit(o)">{{ 'libelle.commun.modifier' | texte }}</button> }
          </li>
        }
      </ul>
    </famille-section>
  `,
})
export class FamilleObjectifsReussites {
  readonly objectifs = input.required<readonly Objectif[]>();
  readonly mouvements = input.required<readonly MouvementEpargne[]>();
  readonly utiliser = output<Objectif>();
  readonly modifier = output<Objectif>();
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly ouverte = signal(false);
  protected readonly confettis = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  protected readonly image = imageDeLObjectif;
  protected readonly mois = moisDuJour;
  protected readonly resume = computed(() => texteDuSite('libelle.famille.objectifs.reussites.resume', { noms: this.objectifs().map((o) => o.nom).join(', ') }));
  /** Ceux qui ont mis de l'argent de côté pour cet objectif. */
  protected merci(id: string): string[] { return [...new Set(this.mouvements().filter((m) => m.objectifId === id && m.sens !== 'sortie').flatMap((m) => m.membreId ?? []))]; }
}
