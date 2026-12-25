import { describe, expect, it } from 'vitest';
import { pageLink, pageName } from './calculs-de-base';
import { ROUTES_REGLAGES } from '../reglages.routes';
import { REDIRECTIONS_REGLAGES } from '../../platform/reglage-du-site';

describe('Réglage du site › Calculs de base', () => {
  it('nomme les pages du site par le libellé de leur onglet', () => {
    expect(pageName('/mon-projet-de-vie')).toBe('Mon quotidien');
    expect(pageName('/mon-projet-de-vie/cloture')).toBe('Clôture du cycle');
    expect(pageName('/mon-projet-de-vie/cloture/reglages')).toBe('Réglages du cycle');
    expect(pageName('/mon-projet-de-vie/projets/:id')).toBe('Fiche d’un projet');
  });

  it('ne fait pas de lien vers une page à adresse variable', () => {
    expect(pageLink('/mon-projet-de-vie/projets/:id')).toBeNull();
    expect(pageLink('/mon-projet-de-vie/bilans')).toBe('/mon-projet-de-vie/bilans');
  });

  it('l’ancienne page Réglage du site mène aux pages de Réglages qui l’ont reprise', () => {
    const vers = (path: string) => REDIRECTIONS_REGLAGES['/' + path];
    expect(vers('bpm-astra/reglage-du-site')).toBe('/reglages/ensemble');
    expect(vers('bpm-astra/reglage-du-site/calculs')).toBe('/reglages/calculs');
    expect(vers('bpm-astra/reglage-du-site/chiffres')).toBe('/reglages/calculs');
    expect(vers('bpm-astra/reglage-du-site/listes')).toBe('/reglages/formats');
    expect(vers('bpm-astra/reglage-du-site/parametres')).toBe('/reglages/parametres');
    expect(ROUTES_REGLAGES.some(r => r.path?.startsWith('bpm-astra/reglage-du-site') && !r.redirectTo)).toBe(false);
  });
});
