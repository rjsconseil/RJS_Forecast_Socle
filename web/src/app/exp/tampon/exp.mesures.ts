import { suiteFigure } from '../../suite-cadre';

/**
 * La mesure d'un banc telle qu'elle se lit. La base garde des nombres entiers : une durée y est en centièmes de
 * milliseconde (« 0,01 ms »), et l'écran la montre en millisecondes.
 */
export const mesureDeBanc = (valeur: number, unite: string): string =>
  (unite === '0,01 ms' ? `${suiteFigure(valeur / 100)} ms` : `${suiteFigure(valeur)} ${unite}`.trim());
