import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';

/**
 * Poupée 2 · les deux feuilles communes de la suite, chargées une fois avec le cadre (comme `presentation/forecast-styles.ts`
 * pour *Mon projet de vie*) : le cadre, puis le vocabulaire des blocs. Un outil n'a pas de feuille à lui pour un bouton, un
 * panneau ou un tableau ; il garde dans ses `styles` ce qu'il est seul à dessiner (une matrice, un kanban).
 */
@Component({
  selector: 'rjs-suite-styles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: '',
  styleUrls: ['../styles/_suite-frame.scss', '../styles/_suite-blocks.scss'],
})
export class SuiteStylesHost {}
