import { describe, expect, it } from 'vitest';
import { pageLink, pageName } from './calculs-de-base';
import { ASTRA_APPLICATION } from '../astra.application';

describe('Réglage du site › Calculs de base', () => {
  it('nomme les pages du site par le libellé de leur onglet', () => {
    expect(pageName('/bpm-astra')).toBe('Mon projet de vie');
    expect(pageName('/bpm-astra/cloture')).toBe('Clôture du cycle');
    expect(pageName('/bpm-astra/plafonds/postes')).toBe('Postes et revenus');
    expect(pageName('/bpm-astra/projets/:id')).toBe('Fiche d’un projet');
  });

  it('ne fait pas de lien vers une page à adresse variable', () => {
    expect(pageLink('/bpm-astra/projets/:id')).toBeNull();
    expect(pageLink('/bpm-astra/bilans')).toBe('/bpm-astra/bilans');
  });

  it('l’ancienne page Réglage du site mène aux pages de Réglages qui l’ont reprise', () => {
    const vers = (path: string) => ASTRA_APPLICATION.routes.find(r => r.path === path)?.redirectTo;
    expect(vers('bpm-astra/reglage-du-site')).toBe('bpm-astra/reglages/ensemble');
    expect(vers('bpm-astra/reglage-du-site/calculs')).toBe('bpm-astra/reglages/calculs');
    expect(vers('bpm-astra/reglage-du-site/chiffres')).toBe('bpm-astra/reglages/calculs');
    expect(vers('bpm-astra/reglage-du-site/listes')).toBe('bpm-astra/reglages/formats');
    expect(vers('bpm-astra/reglage-du-site/parametres')).toBe('bpm-astra/reglages/parametres');
    expect(ASTRA_APPLICATION.routes.some(r => r.path?.startsWith('bpm-astra/reglage-du-site') && !r.redirectTo)).toBe(false);
  });
});
