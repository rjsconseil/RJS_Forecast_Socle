import { applyFormats, cents, dateEnClair, dateHeure, plageDeDates, eurosAbreges, figureValue, FORMATS_ORIGINE, heure, moisAnnee, percentText, shortDate } from './format';

describe('formats réglables du site', () => {
  afterEach(() => applyFormats(FORMATS_ORIGINE));

  it('écrit les dates, les mois et les axes selon les formats d’origine', () => {
    expect(shortDate('2026-11-03')).toBe('3 nov. 2026');
    expect(shortDate(null)).toBe('—');
    expect(moisAnnee('2026-11-03')).toBe('novembre 2026');
    expect(moisAnnee('2026-11-03', false)).toBe('nov. 26');
    expect(eurosAbreges(12300)).toBe('12,3 k€');
    expect(eurosAbreges(1_250_000)).toBe('1,3 M€');
    expect(dateHeure('2026-11-03T14:05:00')).toBe('3 nov. 2026, 14 h 05');
    applyFormats({ ...FORMATS_ORIGINE, heureStyle: 'deux-points' });
    expect(dateHeure('2026-11-03T09:05:00')).toBe('3 nov. 2026, 09:05');
    expect(heure(new Date(2026, 10, 3, 9, 5))).toBe('09:05');
    applyFormats(FORMATS_ORIGINE);
    expect(heure(new Date(2026, 10, 3, 9, 5))).toBe('9 h 05');
    expect(dateHeure('pas une date')).toBe('pas une date');
  });

  it('suit les dates et les grands montants réglés pour tout le site', () => {
    applyFormats({ dateStyle: 'long', abregerGrandsMontants: false });
    expect(shortDate('2026-11-03')).toBe('3 novembre 2026');
    expect(eurosAbreges(12300)).toBe('12 300 €');
    applyFormats({ dateStyle: 'numerique', separateurDecimal: '.', separateurMilliers: 'aucun' });
    expect(shortDate('2026-11-03')).toBe('03/11/2026');
    expect(cents(123450)).toBe('1234.50 €');
    expect(percentText(20.53)).toBe('20.5 %');
  });
});

describe('valeur d’un calcul selon son unité', () => {
  it('écrit les euros, les pourcentages, les heures et les nombres sans unité', () => {
    expect(figureValue(null, 'EUR')).toBe('Inconnu');
    expect(figureValue(12.5, 'h')).toBe('12,5 h');
    expect(figureValue(1.0404, 'nombre')).toBe('1,0404');
    expect(figureValue(3, 'nombre')).toBe('3');
  });
});

describe('formes des dates du site', () => {
  afterEach(() => applyFormats(FORMATS_ORIGINE));
  it('une forme par usage, lue sans décalage de fuseau', () => {
    expect(dateEnClair('2026-11-03', 'jourMois')).toBe('3 nov.');
    expect(dateEnClair('2026-11-03', 'jourMoisAnnee')).toBe('3 nov. 2026');
    expect(dateEnClair('2026-11-03', 'dateLongue')).toBe('3 novembre 2026');
    expect(dateEnClair('2026-11-03', 'jourMoisChiffres')).toBe('03/11');
    expect(dateEnClair('2026-11', 'mois', { majuscule: true })).toBe('Novembre');
    expect(dateEnClair('2026-11', 'moisCourtAnnee')).toBe('nov. 2026');
    expect(dateEnClair('2026-11', 'moisAnnee', { majuscule: true })).toBe('Novembre 2026');
    expect(dateEnClair('2026-11-03', 'complete')).toBe('mardi 3 novembre 2026');
    expect(plageDeDates('2026-11-02', '2026-11-08', 'jourMois')).toBe('2–8 nov.');
  });
  it('le style « numérique » réglé écrit les dates complètes en chiffres', () => {
    applyFormats({ dateStyle: 'numerique' });
    expect(dateEnClair('2026-11-03', 'dateLongue')).toBe('03/11/2026');
    expect(dateEnClair('2026-11-03', 'jourMoisAnnee')).toBe('03/11/2026');
    expect(dateEnClair('2026-11-03', 'jourMois')).toBe('3 nov.');
  });
  it('un montant arrondi à zéro s’écrit sans signe', () => {
    applyFormats({});
    expect(cents(-40, 'carte')).toBe('0\u00a0€');
    expect(cents(-40)).toBe('−0,40\u00a0€');
  });
});
