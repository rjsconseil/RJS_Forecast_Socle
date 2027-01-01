import { Pipe, type PipeTransform } from '@angular/core';
import { formatNumber } from '../../core/format';

/** Un nombre au format réglé pour tout le site, avec deux décimales au plus ; « — » quand il n'y en a pas. */
export const suiteFigure = (value: number | null | undefined): string =>
  (value === null || value === undefined || !Number.isFinite(value) ? '—' : formatNumber(value, 2, 0));

/** `{{ mesure.valeur | suiteFigure }}` : aucun écran de la suite ne montre un nombre tel que le serveur l'écrit. */
@Pipe({ name: 'suiteFigure' })
export class SuiteFigurePipe implements PipeTransform {
  transform = suiteFigure;
}

/** Ce qui se montre tel quel, sauf un nombre, qui prend le format du site. */
export const suiteWritten = (value: string | number | null | undefined): string =>
  (typeof value === 'string' ? value : suiteFigure(value));
