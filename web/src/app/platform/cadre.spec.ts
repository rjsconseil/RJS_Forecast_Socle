import { contextActions } from '../plan/quick-nav';
import { ESPACES_AUTONOMES } from './applications';
import { SITE_SECTIONS } from './sections';
import { applicationUrl, sectionHome, TamponContextePage, TamponRafraichissement, creerChargeurTampon } from './cadre';

describe('Cadre autonome', () => {
  it('ne propose dans MPV que les raccourcis inscrits, uniquement en session ouverte', () => {
    const raccourcis = (connected: boolean) => contextActions('/mon-projet-de-vie/projets?editProject=new', connected)
      .filter(action => action.id.startsWith('mpv-autonome:'))
      .map(({ label, link, query }) => ({ label, link, query }));
    expect(raccourcis(false)).toEqual([]);
    expect(raccourcis(true)).toEqual(ESPACES_AUTONOMES.filter(e => e.raccourciMpv)
      .map(e => ({ label: e.raccourciMpv, link: '/' + e.chemin, query: {} })));
  });

  it('expose les jetons Angular et le chargeur du socle', () => {
    expect(TamponContextePage).toBeTruthy();
    expect(TamponRafraichissement).toBeTruthy();
    expect(creerChargeurTampon).toBeTypeOf('function');
  });

  it('construit les adresses publiées des cinq sections sous Mon projet de vie', () => {
    expect(applicationUrl('')).toBe('/mon-projet-de-vie');
    expect(applicationUrl('taches')).toBe('/mon-projet-de-vie/taches');
    for (const s of SITE_SECTIONS) expect(sectionHome(s.key).startsWith('/mon-projet-de-vie')).toBe(true);
  });
});
