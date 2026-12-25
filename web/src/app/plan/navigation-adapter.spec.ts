import { describe, it, expect } from 'vitest';
import { SITE_NAVIGATION } from './navigation-adapter';
import { PLAN_ZONES, menuPages, planZone, zoneSections } from './site-plan';
import { APPLICATIONS } from '../platform/applications';
describe('adaptateur de navigation du socle', () => {
  it('enregistre tous les modules, les pages et les modèles de fiches sans modifier les destinations', () => {
    expect(SITE_NAVIGATION.modules.map(m => m.id)).toEqual(PLAN_ZONES.map(z => z.id));
    expect(new Set(SITE_NAVIGATION.entries.map(e => e.key)).size).toBe(SITE_NAVIGATION.entries.length);
    for (const zone of PLAN_ZONES) for (const section of zone.sections) for (const page of section.pages)
      expect(SITE_NAVIGATION.entries.find(e => e.key === page.link)?.link).toBe(page.link);
    expect(SITE_NAVIGATION.context('/mon-projet-de-vie/projets/prj_1/budget?period=2026-11')).toEqual({ module: 'mon-projet-de-vie', page: '/mon-projet-de-vie/projets/:id/budget' });
    expect(SITE_NAVIGATION.context('/projects/prj_1/edit')).toEqual({ module: 'noyau', page: '/projects/:id/edit' });
    expect(SITE_NAVIGATION.context('/navigation')).toEqual({ module: 'navigation', page: '/navigation' });
  });
  it('sert à chaque interface SA navigation (navigationOf), celle que la coquille affiche', () => {
    const interfaces = APPLICATIONS.filter((app) => app.presentation === 'forecast').map((app) => app.zone.id);
    expect(interfaces).toContain('mon-projet-de-vie');
    expect(interfaces).toContain('famille');
    for (const id of interfaces) for (const connected of [true, false]) {
      const menu = SITE_NAVIGATION.navigationOf!(id, connected)!;
      const zone = planZone(id)!;
      expect(menu.module).toBe(id);
      expect(menu.sections.map((s) => s.id)).toEqual(zoneSections(zone, connected).map((s) => s.id));
      for (const section of menu.sections) {
        const plan = zoneSections(zone, connected).find((s) => s.id === section.id)!;
        expect(section.pages.map((p) => p.link)).toEqual(menuPages(plan).map((p) => p.link));
      }
    }
    expect(SITE_NAVIGATION.navigationOf!('inconnue', true)).toBeNull();
  });
});
