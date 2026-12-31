import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { SEMANTIC_PAGES } from '../../../../m_moteur/shared/m_targets.mjs';
import { ChubContextService } from '../chub/chub-context.service';
import { MPV_APPLICATION } from '../mon-projet-de-vie/mpv.application';
import type { ApplicationDeclaration } from './application';
import {
  FICHES_SEMANTIQUES,
  parseFallbackLink,
  resolveSemanticTarget,
  TargetNavigation,
  type SemanticTarget,
} from './target';

describe('TargetNavigation et cibles sémantiques (DEC-03)', () => {
  const sampleTargets: SemanticTarget[] = [
    ...SEMANTIC_PAGES.map((page): SemanticTarget => ({ kind: 'page', page })),
    { kind: 'line', id: 'op_1', page: 'mouvements' },
    { kind: 'line', id: 'op_2', coreProjectId: 'prj_9', page: 'echeances' },
    { kind: 'project', coreProjectId: 'prj_9', tab: 'budget', lineId: 'op_2' },
    { kind: 'project', coreProjectId: 'prj_9', taskId: 'tsk_4' },
    { kind: 'task', id: 'tsk_4', projectId: 'prj_9' },
    { kind: 'task', id: 'tsk_5' },
    { kind: 'center', id: 'cc_1' },
    { kind: 'decisions', fragment: 'project-decisions-title' },
    { kind: 'goal', id: 'obj_1' },
    { kind: 'core-project', id: 'prj_9' },
    { kind: 'core-tasks', taskId: 'tsk_4' },
  ];

  it('résout chaque cible sémantique dans Mon projet de vie sous /mon-projet-de-vie (sans fuir vers le noyau)', () => {
    for (const t of sampleTargets) {
      const resolved = resolveSemanticTarget(t, MPV_APPLICATION.id);
      expect(resolved, JSON.stringify(t)).not.toBeNull();
      expect(resolved!.link.startsWith('/mon-projet-de-vie'), `${JSON.stringify(t)} -> ${resolved!.link}`).toBe(true);
    }
    const plafonds = resolveSemanticTarget({ kind: 'page', page: 'plafonds' }, MPV_APPLICATION.id);
    expect(plafonds).toEqual({ link: '/mon-projet-de-vie/mouvements', query: { volet: 'plafonds' } });
  });

  it('replie sur fallbackLink quand target est absent et détecte la zone active depuis Router.url', () => {
    expect(parseFallbackLink('/mon-projet-de-vie/mouvements?ligne=op_1#ancre')).toEqual({
      link: '/mon-projet-de-vie/mouvements',
      query: { ligne: 'op_1' },
      fragment: 'ancre',
    });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const nav = TestBed.inject(TargetNavigation);
    const router = TestBed.inject(Router);
    expect(nav.activeApplicationId('/mon-projet-de-vie/calendrier')).toBe(MPV_APPLICATION.id);
    expect(nav.resolve(null, '/mon-projet-de-vie/cloture')).toEqual({ link: '/mon-projet-de-vie/cloture' });
    void router;
  });

  it('lit rjs.menu.interface dans le périmètre du CHUB actif (clé historique sur principal, préfixée sur secondaire)', () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const nav = TestBed.inject(TargetNavigation);
    const chub = TestBed.inject(ChubContextService);

    sessionStorage.setItem('rjs.menu.interface', MPV_APPLICATION.id);
    expect(nav.activeApplicationId('/reglages')).toBe(MPV_APPLICATION.id);

    // Sur sandbox : la mémorisation de principal ne fuit pas.
    chub.setChubId('sandbox');
    expect(nav.activeApplicationId('/reglages')).toBeNull();

    sessionStorage.setItem('chub:sandbox:rjs.menu.interface', MPV_APPLICATION.id);
    expect(nav.activeApplicationId('/reglages')).toBe(MPV_APPLICATION.id);
    sessionStorage.clear();
  });

  it('couvre FICHES_SEMANTIQUES, parseFallbackLink limites, resolveSemanticTarget sans correspondance et navigate()', async () => {
    expect(FICHES_SEMANTIQUES['projets']('p1')).toEqual({ kind: 'project', coreProjectId: 'p1' });
    expect(FICHES_SEMANTIQUES['plafonds']('c1')).toEqual({ kind: 'center', id: 'c1' });
    expect(FICHES_SEMANTIQUES['postes']('c2')).toEqual({ kind: 'center', id: 'c2' });
    expect(FICHES_SEMANTIQUES['mouvements']('l1')).toEqual({ kind: 'line', id: 'l1' });
    expect(FICHES_SEMANTIQUES['taches']('t1')).toEqual({ kind: 'task', id: 't1' });

    // parseFallbackLink : cas limites (vide, fragment seul, chemin sans query/fragment, query vide)
    expect(parseFallbackLink(null)).toBeNull();
    expect(parseFallbackLink('')).toBeNull();
    expect(parseFallbackLink('#ancre-seule')).toBeNull();
    expect(parseFallbackLink('?a=1')).toBeNull();
    expect(parseFallbackLink('/chemin?')).toEqual({ link: '/chemin' });
    expect(parseFallbackLink('/chemin#section')).toEqual({ link: '/chemin', fragment: 'section' });

    // resolveSemanticTarget : target absent, sans applicationId, app sans resolveTarget et sans correspondance
    expect(resolveSemanticTarget(null)).toBeNull();
    const customApps = [
      { id: 'app-a' } as unknown as ApplicationDeclaration,
      { id: 'app-b', resolveTarget: () => null } as unknown as ApplicationDeclaration,
    ];
    expect(resolveSemanticTarget({ kind: 'page', page: 'plafonds' }, 'app-a', customApps)).toBeNull();
    expect(resolveSemanticTarget({ kind: 'page', page: 'plafonds' }, undefined, customApps)).toBeNull();

    // TargetNavigation : URL exacte sur home, valeur sessionStorage inconnue, sessionStorage qui lève une erreur, et navigate()
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const nav = TestBed.inject(TargetNavigation);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(nav.activeApplicationId('/mon-projet-de-vie')).toBe(MPV_APPLICATION.id);
    expect(nav.activeApplicationId()).toBeNull();

    sessionStorage.setItem('rjs.menu.interface', 'interface-inconnue');
    expect(nav.activeApplicationId('/reglages')).toBeNull();

    const storageSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Quota/Storage indisponible');
    });
    expect(nav.activeApplicationId('/reglages')).toBeNull();
    storageSpy.mockRestore();

    // resolve() avec applicationId explicite
    expect(nav.resolve({ kind: 'page', page: 'plafonds' }, null, MPV_APPLICATION.id)).toEqual({
      link: '/mon-projet-de-vie/mouvements',
      query: { volet: 'plafonds' },
    });

    // navigate() : non résolu -> false, sans query ni extraQuery, et avec fusion query + extraQuery
    expect(await nav.navigate(null, null)).toBe(false);
    expect(navigateSpy).not.toHaveBeenCalled();

    expect(await nav.navigate(null, '/mon-projet-de-vie/cloture')).toBe(true);
    expect(navigateSpy).toHaveBeenLastCalledWith(['/mon-projet-de-vie/cloture'], {
      queryParams: undefined,
      fragment: undefined,
    });

    expect(await nav.navigate(null, '/mon-projet-de-vie/mouvements?a=1#haut', { b: '2' })).toBe(true);
    expect(navigateSpy).toHaveBeenLastCalledWith(['/mon-projet-de-vie/mouvements'], {
      queryParams: { a: '1', b: '2' },
      fragment: 'haut',
    });

    expect(await nav.navigate(null, '/mon-projet-de-vie/cloture', { mode: 'rapide' })).toBe(true);
    expect(navigateSpy).toHaveBeenLastCalledWith(['/mon-projet-de-vie/cloture'], {
      queryParams: { mode: 'rapide' },
      fragment: undefined,
    });
    sessionStorage.clear();
  });
});
