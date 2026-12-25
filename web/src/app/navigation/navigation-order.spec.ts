import { afterEach, describe, expect, it } from 'vitest';
import { NavigationNode, filterTree, moveItem, orderItems, orderedChildren, reorder } from './navigation-model';
import { SITE_NAVIGATION } from '../plan/navigation-adapter';
import { PLAN_ZONES, menuPages, orderedZones, pageChildren, planContext, planZone, sectionEntry, zoneSections } from '../plan/site-plan';
import { planOrder } from '../plan/plan-order';

const leaf = (key: string, fixed = false): NavigationNode => ({ key, label: key, level: 'page', surfaces: ['primary'], fixed });
const parent: NavigationNode = { ...leaf('p'), children: [leaf('a'), leaf('b'), leaf('c'), leaf('fiche', true)] };
const walk = (nodes: NavigationNode[]): NavigationNode[] => nodes.flatMap(node => [node, ...walk(node.children ?? [])]);

describe('ordre des liens de navigation', () => {
  afterEach(() => planOrder.set({}));

  it('range selon l’ordre réglé et laisse les liens inconnus ou nouveaux à leur place d’origine', () => {
    expect(orderItems(['a', 'b', 'c'], key => key, ['c', 'zzz', 'a'])).toEqual(['c', 'a', 'b']);
    expect(orderItems(['a', 'b'], key => key)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 1, 9)).toEqual(['a', 'b', 'c']);
  });
  it('déplace un lien parmi ses voisins, garde les liens fixes en fin de liste et oublie un ordre revenu au plan', () => {
    let order = reorder({}, parent, 2, 0);
    expect(order).toEqual({ p: ['c', 'a', 'b'] });
    expect(orderedChildren(parent, order).map(node => node.key)).toEqual(['c', 'a', 'b', 'fiche']);
    order = reorder(order, parent, 0, 2);
    expect(order).toEqual({});
  });
  it('la recherche garde les parents des liens trouvés', () => {
    const found = filterTree([{ ...leaf('root'), children: [parent] }], node => node.key === 'b');
    expect(found[0].children?.[0].children?.map(node => node.key)).toEqual(['b']);
  });
  it('déclare l’accueil puis chaque module, niveau par niveau, sans oublier un lien du catalogue', () => {
    const tree = SITE_NAVIGATION.tree;
    expect(tree.map(part => part.key)).toEqual(['/', ...PLAN_ZONES.map(zone => 'zone:' + zone.id)]);
    expect(tree[0].children?.every(band => band.children?.every(zone => zone.key.startsWith('zone:')))).toBe(true);
    const keys = new Set(walk(tree).map(node => node.key));
    for (const entry of SITE_NAVIGATION.entries) expect(keys.has(entry.key), entry.key).toBe(true);
    // Sous un même parent, chaque lien n'apparaît qu'une fois : sa clé suffit à le ranger.
    for (const node of walk(tree)) expect(new Set(node.children?.map(child => child.key)).size).toBe(node.children?.length ?? 0);
    const mpv = tree.find(part => part.key === 'zone:mon-projet-de-vie')!;
    const page = walk([mpv]).find(node => node.key === '/mon-projet-de-vie/projets')!;
    expect(page.level).toBe('page');
    expect(page.children?.find(child => child.key === '/mon-projet-de-vie/projets/:id')).toMatchObject({ fixed: true });
    expect(page.children?.find(child => child.key === '/mon-projet-de-vie/projets/:id')?.children?.map(child => child.key)).toEqual(['/mon-projet-de-vie/projets/:id/budget', '/mon-projet-de-vie/projets/:id/taches']);
  });
  it('applique l’ordre aux parties, aux pages et aux onglets de Mon projet de vie', () => {
    const mpv = planZone('mon-projet-de-vie')!;
    const sections = zoneSections(mpv, true).map(section => section.id);
    const section = mpv.sections[0];
    const topLevel = menuPages(section).filter(page => !page.menuParent).map(page => page.link);
    planOrder.set({
      'zone:mon-projet-de-vie': [...sections].reverse().map(id => `section:mon-projet-de-vie:${id}`),
      [`section:mon-projet-de-vie:${section.id}`]: [...topLevel].reverse(),
      '/mon-projet-de-vie/projets/:id': ['/mon-projet-de-vie/projets/:id/taches', '/mon-projet-de-vie/projets/:id/budget'],
      '/': ['anchor:portal:technical'],
    });
    expect(zoneSections(mpv, true).map(item => item.id)).toEqual([...sections].reverse());
    expect(menuPages(section).filter(page => !page.menuParent).map(page => page.link)).toEqual([...topLevel].reverse());
    expect(sectionEntry(mpv, section).link).toBe(menuPages(section)[0].link);
    expect(planContext('/mon-projet-de-vie/projets/prj_1').tabs.map(tab => tab.id)).toEqual(['object', 'project-tasks', 'project-budget']);
    expect(orderedZones()[0].band).toBe('technical');
    expect(orderedZones()).toHaveLength(PLAN_ZONES.length);
  });
  it('donne à chaque onglet ses gestes, rangés dans l’ordre réglé, et les déclare dans l’arbre', () => {
    // N4 : l'accueil porte les actions de la page ; les autres sous-pages n'en ont pas.
    const closing = planContext('/mon-projet-de-vie/cloture').tabs;
    expect(closing[0].links.map(link => link.link)).toEqual(['/mon-projet-de-vie/cloture/reglages']);
    expect(closing.slice(1).every(tab => tab.links.length === 0)).toBe(true);
    expect(planContext('/mon-projet-de-vie/mouvements?period=2026-10').tabs[0].links.slice(0, 2).map(link => link.query['entryDirection'])).toEqual(['charge', 'income']);
    planOrder.set({ '/mon-projet-de-vie/mouvements#main': ['/mon-projet-de-vie/mouvements?entry=new&entryDirection=income'] });
    expect(planContext('/mon-projet-de-vie/mouvements').tabs[0].links.slice(0, 2).map(link => link.query['entryDirection'])).toEqual(['income', 'charge']);
    const mpv = walk(SITE_NAVIGATION.tree.filter(part => part.key === 'zone:mon-projet-de-vie'));
    expect(mpv.find(node => node.key === '/mon-projet-de-vie/mouvements#main')).toMatchObject({ fixed: true });
    expect(mpv.find(node => node.key === '/mon-projet-de-vie/mouvements#main')?.children?.some(child => child.key === '/mon-projet-de-vie/mouvements?entry=new&entryDirection=charge')).toBe(true);
  });
  it('sans réglage, garde l’ordre du plan', () => {
    expect(orderedZones()).toBe(PLAN_ZONES);
  });
});
