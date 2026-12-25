import { contextActions, contextLinks, searchLinks, siteDestinations, uniqueLinks } from './quick-nav';
import { PIN_LIMIT, togglePin } from './shell-preferences';

describe('accès rapides dérivés du plan', () => {
  it('liste chaque destination du plan une seule fois, selon le public', () => {
    const connected = siteDestinations(true);
    const links = connected.map((link) => link.link);
    expect(new Set(links).size).toBe(links.length);
    for (const link of ['/mon-projet-de-vie', '/mon-projet-de-vie/projets', '/mon-projet-de-vie/taches', '/mon-projet-de-vie/calendrier', '/mon-projet-de-vie/mouvements', '/mon-projet-de-vie/objectif']) expect(links).toContain(link);
    // Les anciennes adresses BPM / BPM-Astra ne sont plus des destinations ; les fiches (`:id`) non plus.
    for (const old of ['/bpm-astra', '/zones/bpm', '/app/gestion-projet', '/tableau-de-bord', '/creer']) expect(links).not.toContain(old);
    expect(links.some((link) => link.includes(':'))).toBe(false);
  });

  it('propose le niveau supérieur, les autres vues et les pages voisines en gardant la lecture', () => {
    const links = contextLinks('/mon-projet-de-vie/cloture/reglages?period=2026-10&entry=new');
    expect(links.map((link) => `${link.kind}:${link.link}`).slice(0, 3)).toEqual([
      'up:/mon-projet-de-vie/cloture',
      'view:/mon-projet-de-vie/cloture',
      'sibling:/mon-projet-de-vie/bilans',
    ]);
    // La période suit le lien, jamais la saisie ouverte.
    expect(links.every((link) => link.query?.['period'] === '2026-10' && !link.query?.['entry'])).toBe(true);
    expect(links.every((link) => link.carries)).toBe(true);
  });

  it('nomme la fiche ouverte dans ses liens de contexte', () => {
    const links = contextLinks('/mon-projet-de-vie/projets/prj_1/taches', 'Cuisine');
    expect(links[0]).toMatchObject({ kind: 'up', label: 'Cuisine', link: '/mon-projet-de-vie/projets/prj_1' });
    expect(links.filter((link) => link.kind === 'view').map((link) => link.label)).toEqual(['Vue d’ensemble', 'Budget et décisions']);
    expect(contextLinks('/')).toEqual([]);
  });

  it('ouvre la saisie sur la période lue et propose les créations de Mon projet de vie', () => {
    const actions = contextActions('/mon-projet-de-vie?period=2026-10', true);
    expect(actions.find((a) => a.id === 'mpv-entry:charge')).toMatchObject({ label: 'Saisir une dépense', link: '/mon-projet-de-vie/mouvements', query: { period: '2026-10', entry: 'new', entryDirection: 'charge' } });
    expect(actions.find((a) => a.id === 'mpv-entry:income')?.query).toMatchObject({ entryDirection: 'income' });
    expect(actions.find((a) => a.id === 'mpv-create:project')).toMatchObject({ link: '/mon-projet-de-vie/projets', query: { editProject: 'new' } });
    expect(contextActions('/mon-projet-de-vie/projets/prj_1', true, 'Cuisine').find((action) => action.id.startsWith('mpv-object-tasks'))).toMatchObject({ link: '/mon-projet-de-vie/taches', query: { project: 'prj_1' } });
    // Les créations restent dans leur zone ; sans utilisateur, aucune saisie n'est proposée.
    expect(contextActions('/projects', true).map((action) => action.link)).toEqual(['/projects/new', '/tasks/new']);
    expect(contextActions('/mon-projet-de-vie', false).some((action) => action.id.startsWith('mpv-entry:'))).toBe(false);
  });

  it('cherche sans accents ni casse et place la zone courante devant', () => {
    const all = siteDestinations(true);
    expect(searchLinks(all, 'TACHES', 'noyau')[0].link).toBe('/tasks');
    expect(searchLinks(all, 'TACHES', 'mon-projet-de-vie')[0].link).toBe('/mon-projet-de-vie/taches');
    expect(searchLinks(all, 'zzz')).toEqual([]);
    expect(searchLinks(all, '   ')).toBe(all);
  });

  it('ne garde qu’un lien par adresse, le plus proche du contexte', () => {
    const near = contextLinks('/mon-projet-de-vie/cloture');
    const unique = uniqueLinks([...near, ...siteDestinations(true)]);
    expect(unique.filter((link) => link.link === '/mon-projet-de-vie/bilans')).toHaveLength(1);
    expect(unique.find((link) => link.link === '/mon-projet-de-vie/bilans')?.group).toBe('context');
  });

  it('épingle et désépingle une page, dans la limite prévue', () => {
    const pin = (link: string) => ({ link, label: link, hint: '' });
    let pins = togglePin([], pin('/mon-projet-de-vie/objectif/echeances'));
    expect(pins.map((entry) => entry.link)).toEqual(['/mon-projet-de-vie/objectif/echeances']);
    pins = togglePin(pins, pin('/mon-projet-de-vie/objectif/echeances'));
    expect(pins).toEqual([]);
    for (let i = 0; i < PIN_LIMIT + 3; i++) pins = togglePin(pins, pin(`/mon-projet-de-vie/projets/prj_${i}`));
    expect(pins).toHaveLength(PIN_LIMIT);
    expect(pins.at(-1)?.link).toBe(`/mon-projet-de-vie/projets/prj_${PIN_LIMIT + 2}`);
  });
});
