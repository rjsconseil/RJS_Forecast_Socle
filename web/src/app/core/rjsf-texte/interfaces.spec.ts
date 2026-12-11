import { afterEach, describe, expect, it } from 'vitest';
import { appliquerForks, choisirInterface, FORKS_D_ORIGINE, interfaceEnCours, texteDuSite, terme } from '.';

describe('RJSF TM côté site : le contenu de l’interface ouverte', () => {
  afterEach(() => {
    choisirInterface(null);
    appliquerForks(null);
  });

  it('compose avec le fork de l’interface ouverte, puis le standard', () => {
    expect(Object.keys(FORKS_D_ORIGINE)).toContain('mon-projet-de-vie');
    const standard = texteDuSite('libelle.commun.fermer');
    appliquerForks({ 'mon-projet-de-vie': { textes: { 'libelle.commun.fermer': 'Refermer', 'libelle.essai.propre': 'Propre' }, mots: { TS_Cycle: { mot: 'Saison', genre: 'f' } } } });
    expect(texteDuSite('libelle.commun.fermer')).toBe(standard);
    // Un texte propre à une interface s'écrit avec son fork, quelle que soit l'interface ouverte.
    expect(texteDuSite('libelle.essai.propre')).toBe('Propre');
    choisirInterface('mon-projet-de-vie');
    expect(interfaceEnCours()).toBe('mon-projet-de-vie');
    expect(texteDuSite('libelle.commun.fermer')).toBe('Refermer');
    expect(terme('TS_Cycle', 'un')).toBe('une saison');
    // Une interface sans fork (l'interface standard) écrit avec le standard.
    choisirInterface('bpm-astra');
    expect(interfaceEnCours()).toBeNull();
    expect(terme('TS_Cycle', 'un')).toBe('un cycle');
  });
});
