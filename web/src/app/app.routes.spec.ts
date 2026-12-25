import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, Router, RouterStateSnapshot } from '@angular/router';
import { Component } from '@angular/core';
import { routes } from './app.routes';
import { REGLAGES_PAGES, reglagesUrl } from './platform/reglage-du-site';
import { pageDeReglagesVisible } from './core/droits-reglages';
import { TextesDuSiteService } from './core/textes';
import { locate, PLAN_ZONES } from './plan/site-plan';
import { RecetteContext } from './core/api.service';

@Component({ template: '' })
class Blank {}

// Mon projet de vie est l'interface standard du site et son module par défaut.
describe('routes du site · Mon projet de vie par défaut', () => {
  const find = (path: string) => routes.find((r) => r.path === path);

  it('ouvre Mon projet de vie à la racine et garde le portail des zones dans « Tous les modules »', async () => {
    expect(find('modules')?.loadComponent).toBeTypeOf('function');
    expect(find('**')?.redirectTo).toBe('');
    TestBed.configureTestingModule({ providers: [provideRouter([find('')!, { path: 'mon-projet-de-vie', component: Blank }])] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?period=2026-10');
    expect(router.url).toBe('/mon-projet-de-vie?period=2026-10');
  });

  it('réserve « Démarrer un projet » au visiteur : un user connecté retrouve l’application par défaut', () => {
    for (const path of ['creer', 'creer/projet-de-vie']) {
      const guard = find(path)!.canActivate![0] as () => unknown;
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideRouter([])] });
      const ctx = TestBed.inject(RecetteContext);
      ctx.userId.set(null);
      expect(TestBed.runInInjectionContext(guard), path).toBe(true);
      ctx.userId.set('usr_1');
      expect(String(TestBed.runInInjectionContext(guard)), path).toBe('/');
    }
  });

  it('hérite de la configuration du bon calendrier', () => {
    for (const parent of ['calendrier', 'patrimoine/calendrier'])
      for (const mode of ['agenda', 'sources']) expect(find(`${parent}/${mode}`)?.data?.['calendar']).toBe(find(parent)?.data?.['calendar']);
  });

  it('déclare les accueils génériques de zone et de section', () => {
    for (const path of ['zones/:zone', 'zones/:zone/:section']) {
      const r = find(path);
      expect(r?.loadComponent, path).toBeTypeOf('function');
      expect(r?.title, path).toBeTypeOf('function');
    }
  });

  it('ouvre chaque page avec les textes de l’application qui la déclare, même hors de son adresse', async () => {
    const charger = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), { provide: TextesDuSiteService, useValue: { charger } }] });
    const attendus: Record<string, string | null> = { creer: 'mon-projet-de-vie', 'mon-projet-de-vie/projets': 'mon-projet-de-vie', 'mon-projet-de-vie': 'mon-projet-de-vie', famille: 'famille', financement: 'financement', modules: null, admin: null };
    for (const [path, application] of Object.entries(attendus)) {
      const garde = find(path)!.canActivate!.at(-1) as CanActivateFn;
      expect(await TestBed.runInInjectionContext(() => garde({} as ActivatedRouteSnapshot, { url: '/' + path } as RouterStateSnapshot)), path).toBe(true);
      expect(charger, path).toHaveBeenLastCalledWith(application);
    }
    for (const { path, redirectTo, canActivate } of routes) if (redirectTo === undefined) expect(canActivate?.length, path).toBeGreaterThan(0);
  });

  it('garde le socle, Object Management et l’Administration distincts de l’espace métier', () => {
    for (const path of ['projects', 'tasks', 'socle/budget', 'socle/patrimoine', 'object-management', 'admin', 'utilisateurs']) expect(find(path), path).toBeTruthy();
  });
});

describe('Réglages et RJSF TM · zone transverse', () => {
  it('protège les pages des interfaces sans publier les réglages au portail général', () => {
    expect(PLAN_ZONES.some(zone => zone.id === 'reglages')).toBe(false);
    for (const { slug, label } of REGLAGES_PAGES) {
      const url = reglagesUrl(slug);
      const page = routes.find(route => route.path === url.slice(1));
      expect(page?.canActivate).toContain(pageDeReglagesVisible);
      expect(page?.data?.['reglage']).toBe(slug);
      expect(locate(url)).toMatchObject({ zone: { id: 'reglages' }, detailLabel: label });
      expect(locate('/bpm-astra' + url)).toEqual(locate(url));
    }
  });

  it('lit les textes de toutes les interfaces avant une page qui les montre (nouvelle page : dire si elle en montre)', () => {
    const lus = (slug: string) => routes.find((route) => route.path === `reglages/${slug}`)?.resolve?.['tousLesTextes'];
    expect(REGLAGES_PAGES.map(({ slug }) => slug).filter((slug) => !lus(slug)))
      .toEqual(['calculs', 'calculs-saisis', 'formats', 'parametres', 'champs-obligatoires', 'historique', 'etat-du-site', 'droits']);
  });

  it('garde les paramètres et l’ancre des anciens liens directs en passant à la zone commune', async () => {
    const pages = REGLAGES_PAGES.map(({ slug }) => ({ path: reglagesUrl(slug).slice(1), component: Blank }));
    TestBed.configureTestingModule({ providers: [provideRouter([...pages, ...routes])] });
    const router = TestBed.inject(Router);
    const cas = [
      ['/reglages', '/reglages/ensemble'],
      ['/bpm-astra/reglages', '/reglages/ensemble'],
      ['/bpm-astra/reglages/listes', '/reglages/formats'],
      ['/bpm-astra/reglage-du-site/chiffres', '/reglages/calculs'],
      ...REGLAGES_PAGES.map(({ slug }) => ['/bpm-astra' + reglagesUrl(slug), reglagesUrl(slug)]),
    ];
    const lecture = '?page=%2Fmon-projet-de-vie%2Fprojets&cle=libelle.x#titre';
    for (const [ancien, nouveau] of cas) {
      await router.navigateByUrl(ancien + lecture);
      expect(router.url, ancien).toBe(nouveau + lecture);
    }
  });
});
