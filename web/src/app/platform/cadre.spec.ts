import { contextActions } from '../plan/quick-nav';
import { ESPACES_AUTONOMES } from './applications';
import * as archive from '../astra/cadre';
import { ASTRA_PARTS } from '../astra/astra-parts';
import { applicationUrl, sectionHome, BpmPageContext, BpmRefresh, bpmLoader } from './cadre';

describe('Cadre autonome', () => {
  it('ne propose dans MPV que les raccourcis inscrits, uniquement en session ouverte', () => {
    const raccourcis = (connected: boolean) => contextActions('/mon-projet-de-vie/projets?editProject=new', connected)
      .filter(action => action.id.startsWith('mpv-autonome:'))
      .map(({ label, link, query }) => ({ label, link, query }));
    expect(raccourcis(false)).toEqual([]);
    expect(raccourcis(true)).toEqual(ESPACES_AUTONOMES.filter(e => e.raccourciMpv)
      .map(e => ({ label: e.raccourciMpv, link: '/' + e.chemin, query: {} })));
  });

  it('conserve les jetons Angular et le chargeur de l’archive', () => {
    expect(archive.BpmPageContext).toBe(BpmPageContext);
    expect(archive.BpmRefresh).toBe(BpmRefresh);
    expect(archive.bpmLoader).toBe(bpmLoader);
  });

  it('conserve les adresses publiées des cinq sections', () => {
    expect(applicationUrl('')).toBe('/bpm-astra');
    expect(applicationUrl('taches')).toBe('/bpm-astra/taches');
    for (const part of ASTRA_PARTS) expect(sectionHome(part.key)).toBe(archive.astraSectionHome(part.key));
  });
});
