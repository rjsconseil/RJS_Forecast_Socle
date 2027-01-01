import { percentText } from '../../core/format';
import type { SuiteTone } from '../contrat/suite-display';

/**
 * Un taux et son ton, à étaler dans un chiffre clé ou une pastille. Tant que rien n'a été compté, il n'y a pas de taux :
 * « — », sans ton. Un « 100 % » vert sur zéro sauvegarde ferait croire que tout va bien.
 */
export const suiteRate = (pct: number | null | undefined, counted: number, target: number): { readonly value: string; readonly tone: SuiteTone } =>
  (counted > 0 && pct !== null && pct !== undefined
    ? { value: percentText(pct), tone: pct >= target ? 'ok' : 'warn' }
    : { value: '—', tone: 'neutral' });
