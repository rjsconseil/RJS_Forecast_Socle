import { Pipe, type PipeTransform } from '@angular/core';
import { dateHeure, shortDate } from '../../core/format';

/** Un jour, ou un jour et son heure, au format réglé pour tout le site ; « — » quand il n'y en a pas. */
export const suiteMoment = (value: string | null | undefined): string =>
  (value && /^\d{4}-\d{2}-\d{2}[T ]\d/.test(value) ? dateHeure(value) : shortDate(value));

/** `{{ nuit.ranAt | suiteMoment }}` : aucun écran de la suite ne montre une date telle que le serveur l'écrit. */
@Pipe({ name: 'suiteMoment' })
export class SuiteMomentPipe implements PipeTransform {
  transform = suiteMoment;
}
