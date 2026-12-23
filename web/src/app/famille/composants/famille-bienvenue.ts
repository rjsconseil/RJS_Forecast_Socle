import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { GestesAccueil } from '../tampon';

/** Première ouverture : la personne n'appartient encore à aucun foyer. */
@Component({
  selector: 'famille-bienvenue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <section class="astra-card fam-bienvenue" aria-labelledby="fam-bienvenue-titre">
      <h2 id="fam-bienvenue-titre">{{ 'libelle.famille.bienvenue.titre' | texte }}</h2>
      <p>{{ 'libelle.famille.bienvenue.texte' | texte }}</p>
      <div class="fam-deux">
        <div><h3>{{ 'libelle.famille.bienvenue.creer' | texte }}</h3><p>{{ 'libelle.famille.bienvenue.creer-aide' | texte }}</p>
          <button type="button" class="btn btn-primary" (click)="gestes.creerFoyer()">{{ 'libelle.famille.geste.creer-mon-foyer' | texte }}</button></div>
        <div><h3>{{ 'libelle.famille.bienvenue.rejoindre' | texte }}</h3><p>{{ 'libelle.famille.bienvenue.rejoindre-aide' | texte }}</p>
          <button type="button" class="btn btn-secondary" (click)="gestes.rejoindre()">{{ 'libelle.famille.geste.rejoindre-un-foyer' | texte }}</button></div>
      </div>
    </section>
  `,
})
export class FamilleBienvenue { protected readonly gestes = inject(GestesAccueil); }
