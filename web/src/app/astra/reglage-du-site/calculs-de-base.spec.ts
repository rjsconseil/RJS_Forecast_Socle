import { describe, expect, it } from 'vitest';
import { pageLink, pageName } from './calculs-de-base';
import { REGLAGE_DU_SITE_ONGLETS } from '../../platform/reglage-du-site';
import { ASTRA_APPLICATION } from '../astra.application';

describe('Réglage du site › Calculs de base', () => {
  it('nomme les pages du site par le libellé de leur onglet', () => {
    expect(pageName('/bpm-astra')).toBe('Mon projet de vie');
    expect(pageName('/bpm-astra/cloture')).toBe('Clôture du cycle');
    expect(pageName('/bpm-astra/mouvements/echeances')).toBe('Échéances');
    expect(pageName('/bpm-astra/projets/:id')).toBe('Fiche d’un projet');
  });

  it('ne fait pas de lien vers une page à adresse variable', () => {
    expect(pageLink('/bpm-astra/projets/:id')).toBeNull();
    expect(pageLink('/bpm-astra/bilans')).toBe('/bpm-astra/bilans');
  });

  it('a un onglet prêt et sa route', () => {
    const onglet = REGLAGE_DU_SITE_ONGLETS.find(o => o.slug === 'calculs');
    expect(onglet?.pret).toBe(true);
    const route = ASTRA_APPLICATION.routes.find(r => r.path === 'bpm-astra/reglage-du-site/calculs');
    expect(route?.data?.['onglet']).toBe('calculs');
  });
});
