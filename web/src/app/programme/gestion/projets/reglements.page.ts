import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmState } from '../ui/state';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { PageToolbar } from '../../../shared/page-toolbar.component';
import { inputValue } from '../../../shared/dom-events';
import { BpmReglementsRelais } from './reglements.relais';

/**
 * Règlements par cycle (Mes projets) : Présentation pure. Toutes les lectures et états transitent par
 * `BpmReglementsRelais` (Zone Tampon). Tous les montants viennent du serveur : aucun calcul à l'écran.
 */
@Component({
  selector: 'bpm-reglements-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmRouterLink, PageToolbar, BpmState, CentsPipe],
  providers: [TamponContextePage, BpmReglementsRelais],
  templateUrl: './reglements.page.html',
  styleUrl: './reglements.page.scss',
})
export class BpmReglementsPage {
  protected readonly inputValue = inputValue;
  protected readonly ctx = inject(TamponContextePage);
  private readonly relais = inject(BpmReglementsRelais);

  protected readonly nombres = this.relais.nombres;
  protected readonly nombre = this.relais.nombre;
  protected readonly lecture = this.relais.lecture;
  protected readonly colonnes = this.relais.colonnes;
  protected readonly enCours = this.relais.enCours;

  protected choisir(valeur: string) {
    this.relais.choisir(valeur);
  }
}
