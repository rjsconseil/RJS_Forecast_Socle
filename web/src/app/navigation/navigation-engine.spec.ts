import { INTERFACES_INSCRITES } from '../platform/interfaces.gen';
import { describe, expect, it } from 'vitest';
import { auditNavigation, navigationLoop, AppNavigation } from './navigation-engine';
import { applicationModules, applicationNavigation } from '../plan/application-navigation';
import { planZone } from '../plan/site-plan';

describe('Navigation system · moteur des modules applicatifs', () => {
  it('Mon projet de vie (interface standard) est d’équerre pour un utilisateur connecté comme pour un visiteur', () => {
    expect(applicationModules()).toEqual(INTERFACES_INSCRITES.map((a) => a.id));
    for (const connected of [true, false]) {
      const nav = applicationNavigation('mon-projet-de-vie', connected)!;
      expect(auditNavigation(nav), connected ? 'connecté' : 'visiteur').toEqual([]);
      expect(nav.sections.map((s) => s.label)).toEqual(['Quotidien', 'Mes projets', 'Cycles']);
      expect(nav.sections[0].pages[0].link).toBe('/mon-projet-de-vie');
    }
  });
  it('organise les trois rubriques numérotées de Mon projet de vie', () => {
    const nav = applicationNavigation('mon-projet-de-vie')!;
    expect(nav.sections.map((s) => `${s.mark} ${s.label}`)).toEqual(['01 Quotidien', '02 Mes projets', '03 Cycles']);
    expect(planZone('mon-projet-de-vie')!.sections.map(section => section.tone)).toEqual(['astra-quotidien', 'astra-projets', 'astra-cycles']);
  });
  it('chaque rubrique range ses pages dans l’ordre du menu, l’accueil en tête du quotidien', () => {
    const nav = applicationNavigation('mon-projet-de-vie')!;
    expect(nav.sections[0].pages.map((p) => p.link)).toEqual(['/mon-projet-de-vie', '/mon-projet-de-vie/budget', '/mon-projet-de-vie/mouvements', '/mon-projet-de-vie/patrimoine', '/mon-projet-de-vie/objectif', '/mon-projet-de-vie/calendrier', '/mon-projet-de-vie/taches']);
    expect(nav.sections[1].pages.map((p) => p.link)).toEqual(['/mon-projet-de-vie/projets']);
    expect(nav.sections[2].pages.map((p) => p.link)).toEqual(['/mon-projet-de-vie/cloture', '/mon-projet-de-vie/bilans']);
  });
  it('parcourt la boucle de toutes les sous-pages, sans adresse en double', () => {
    const loop = navigationLoop(applicationNavigation('mon-projet-de-vie')!);
    expect(new Set(loop.map((entry) => entry.subpage.link)).size).toBe(loop.length);
    expect(loop[0].subpage.link).toBe('/mon-projet-de-vie');
    expect(loop.some((entry) => entry.subpage.link === '/mon-projet-de-vie/cloture')).toBe(true);
    expect(loop.some((entry) => entry.subpage.link === '/mon-projet-de-vie/cloture/compte')).toBe(false);
  });
  it('signale ce qui manque à une navigation incomplète', () => {
    const broken: AppNavigation = { module: 'demo', label: 'Démo', sections: [
      { id: 'vide', mark: '01', label: 'Vide', tone: '', pages: [] },
      { id: 'a', mark: '02', label: 'A', tone: '', pages: [{ link: '/a', label: 'A', subpages: [
        { link: '/a', label: 'Accueil', home: true, actions: [], anchors: [] },
        { link: '/a/b', label: 'B', home: false, actions: [], anchors: [{ id: 'x', label: 'X' }, { id: 'x', label: 'Y' }] },
        { link: '/a/c', label: 'C', home: false, actions: [], anchors: [] },
      ] }] },
    ] };
    expect(auditNavigation(broken).map((f) => f.rule).sort()).toEqual(['N2', 'N4', 'N5', 'N6']);
  });
});
