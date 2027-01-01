import { describe, expect, it } from 'vitest';
import { hasPageMenu, hasSectionHome, locate, pageChildren, planContext, planTitle, planZone, PLAN_ZONES, sectionEntry, zoneHomeLink, zoneSections } from './site-plan';
import { PAGE_WORKSPACES } from './page-workspaces';

describe('plan du site', () => {
  it('range les zones : Mon projet de vie, Budget Famille, Financement et Pilotage Programme d’abord, puis le socle et l’administration', () => {
    // Une application de plus s’ajoute par sa seule fiche : seul l’ordre des zones nommées ici est tenu.
    const ordre = ['Mon projet de vie', 'Budget Famille', 'Financement', 'Pilotage Programme', 'Suite Exploitation', 'Forge Forecast', 'Budget management', 'Patrimoine Management', 'Cycle et temps', 'Noyau transverse', 'Applications autonomes', 'Administration du site', 'Navigation system'];
    expect(PLAN_ZONES.map((z) => z.label).filter((label) => ordre.includes(label))).toEqual(ordre);
    expect(planZone('bpm'), 'l’ancienne application BPM n’existe plus').toBeNull();
    expect(planZone('bpm-astra'), 'l’ancienne archive BPM-Astra n’existe plus').toBeNull();
  });

  it('situe une page, un détail et l’accueil', () => {
    expect(locate('/')).toMatchObject({ kind: 'portal', zone: null });
    expect(locate('/mon-projet-de-vie')).toMatchObject({ kind: 'page', zone: { id: 'mon-projet-de-vie' }, section: { id: 'mpv-quotidien' }, page: { link: '/mon-projet-de-vie' } });
    expect(locate('/mon-projet-de-vie/projets/prj_1')).toMatchObject({ kind: 'detail', section: { id: 'mpv-projets' }, page: { link: '/mon-projet-de-vie/projets' } });
    expect(locate('/mon-projet-de-vie/cloture/reglages')).toMatchObject({ kind: 'subpage', section: { id: 'mpv-cycles' }, page: { link: '/mon-projet-de-vie/cloture' }, subpage: { id: 'settings-cycle' } });
    expect(locate('/piloter').kind).toBe('none');
    expect(locate('/tasks')).toMatchObject({ zone: { id: 'noyau' }, section: { id: 'taches' } });
    expect(locate('/projects/abc')).toMatchObject({ kind: 'detail', detailLabel: 'Détail du projet' });
    expect(locate('/admin/calculs')).toMatchObject({ page: { id: 'calculs' } });
  });

  it('ouvre chaque zone sur son accueil et chaque section sur son accueil ou sa page utile', () => {
    const mpv = planZone('mon-projet-de-vie')!;
    expect(zoneHomeLink(mpv)).toBe('/mon-projet-de-vie');
    expect(mpv.sections.map((s) => sectionEntry(mpv, s).link)).toEqual(['/mon-projet-de-vie', '/mon-projet-de-vie/projets', '/mon-projet-de-vie/cloture']);
    expect(zoneSections(mpv, true).map((s) => s.id)).toEqual(['mpv-quotidien', 'mpv-projets', 'mpv-cycles']);
    const admin = planZone('administration')!;
    const parametres = admin.sections.find((s) => s.id === 'parametres')!;
    expect(hasSectionHome(parametres)).toBe(true);
    expect(sectionEntry(admin, parametres).link).toBe('/zones/administration/parametres');
    expect(locate('/zones/administration/parametres')).toMatchObject({ kind: 'section', section: { id: 'parametres' } });
    expect(locate('/zones/inconnue')).toMatchObject({ kind: 'unknown' });
  });





  it('rattache chaque vue spécialisée à une page principale visible du même plan', () => {
    for (const view of PAGE_WORKSPACES) {
      const path = '/' + view.path.replace(':id', 'prj_test');
      const at = locate(path + '?period=2026-10');
      // Navigation system v2 : une route déclarée comme page est une page du plan, pas une sous-page.
      if (view.page) { expect(at.kind, path).toBe('page'); continue; }
      expect(at.kind, path).toBe('subpage');
      expect(at.page?.link, path).toBe(view.parent);
      expect(at.page?.hidden, path).not.toBe(true);
      expect(at.subpage?.label, path).toBe(view.label);
      // Une vue ouverte par un bouton ou un geste garde son contexte, sans entrée de menu.
      expect(pageChildren(at.page!, path).some(child => child.link === path), path).toBe(view.menu !== false);
    }
  });

  it('propose le détail courant sans exposer un identifiant de projet non résolu', () => {
    const page = locate('/mon-projet-de-vie/projets').page!;
    expect(pageChildren(page).some(child => child.link.includes(':id'))).toBe(false);
    expect(pageChildren(page, '/mon-projet-de-vie/projets/prj_42').find(child => child.link === '/mon-projet-de-vie/projets/prj_42')).toBeTruthy();
    expect(pageChildren(locate('/projects').page!, '/projects/prj_42/edit').at(-1)?.link).toBe('/projects/prj_42/edit');
  });

  it('ouvre les pages spécialisées des sections simples sans ajouter un accueil intermédiaire', () => {
    const budget = planZone('budget')!;
    const section = budget.sections.find(section => section.id === 'tests')!;
    expect(hasPageMenu(section)).toBe(true);
    expect(hasSectionHome(section)).toBe(false);
    expect(sectionEntry(budget, section).link).toBe('/socle/budget');
  });

  it('titre les accueils génériques', () => {
    expect(planTitle('administration', 'parametres')).toBe('Administration · Administration du site · RJS Forecast');
    expect(planTitle('noyau')).toBe('Noyau transverse · RJS Forecast');
    expect(planTitle('x')).toBe('Destination introuvable · RJS Forecast');
  });

  it('donne à chaque adresse le même contexte : surtitre, niveau supérieur, onglets et fil', () => {
    const page = planContext('/socle/budget');
    expect(page.up).toBeNull();
    expect(page.tabs.map(t => [t.label, t.current])[0]).toEqual(['Vue principale', true]);
    expect(page.tabs.length).toBeGreaterThanOrEqual(2);
    const sub = planContext('/socle/budget/centres');
    expect(sub.up).toEqual({ label: 'Budget (test)', link: '/socle/budget' });
    expect(sub.tabs.find(t => t.current)?.link).toBe('/socle/budget/centres');
    const mpvSub = planContext('/mon-projet-de-vie/cloture/reglages');
    expect(mpvSub.eyebrow).toBe('Cycles · Clôture du cycle');
    expect(mpvSub.up).toEqual({ label: 'Clôture du cycle', link: '/mon-projet-de-vie/cloture' });
  });



  it('nomme la fiche ouverte et range ses sous-pages en onglets', () => {
    const fiche = planContext('/mon-projet-de-vie/projets/prj_42?period=2026-10', 'Cuisine');
    expect(fiche.location.object).toMatchObject({ kind: 'project', id: 'prj_42', link: '/mon-projet-de-vie/projets/prj_42' });
    expect(fiche.crumbs.map(c => c.label)).toEqual(['Mon projet de vie', 'Mes projets', 'Projets de la vie', 'Cuisine']);
    expect(fiche.up).toEqual({ label: 'Projets de la vie', link: '/mon-projet-de-vie/projets' });
    expect(fiche.tabs.map(t => [t.label, t.current])).toEqual([['Vue d’ensemble', true], ['Budget et décisions', false], ['Tâches', false]]);
    const budget = planContext('/mon-projet-de-vie/projets/prj_42/budget', 'Cuisine');
    expect(budget.up).toEqual({ label: 'Cuisine', link: '/mon-projet-de-vie/projets/prj_42' });
    expect(budget.crumbs.map(c => c.label).slice(-2)).toEqual(['Cuisine', 'Budget du projet']);
    expect(budget.eyebrow).toBe('Mes projets · Projets de la vie');
    const menu = pageChildren(locate('/mon-projet-de-vie/projets').page!, '/mon-projet-de-vie/projets/prj_42/taches', 'Cuisine');
    expect(menu.map(c => [c.label, c.depth])).toEqual([['Cuisine', 1]]);
  });

  it('rattache un détail à sa page et donne le chemin de retour', () => {
    const detail = planContext('/mon-projet-de-vie/objectif/echeances');
    expect(detail.up).toEqual({ label: 'Objectif et projection', link: '/mon-projet-de-vie/objectif' });
    expect(detail.tabs).toEqual([]);
    expect(detail.crumbs.at(-1)!.label).toBe('Objectifs datés');
  });
});
