import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SEMANTIC_PAGES } from '../../../../shared/moteur/m_cibles.mjs';
import { ASTRA_APPLICATION } from '../astra/astra.application';
import { MPV_APPLICATION } from '../mon-projet-de-vie/mpv.application';
import { parseFallbackLink, resolveSemanticTarget, TargetNavigation, type SemanticTarget } from './target';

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

  it('résout chaque cible sémantique dans BPM-Astra sous /bpm-astra', () => {
    for (const t of sampleTargets) {
      const resolved = resolveSemanticTarget(t, ASTRA_APPLICATION.id);
      expect(resolved, JSON.stringify(t)).not.toBeNull();
      expect(resolved!.link.startsWith('/bpm-astra'), `${JSON.stringify(t)} -> ${resolved!.link}`).toBe(true);
    }
  });

  it('résout chaque cible sémantique dans Mon projet de vie sous /mon-projet-de-vie (sans fuir vers Astra ni le noyau)', () => {
    for (const t of sampleTargets) {
      const resolved = resolveSemanticTarget(t, MPV_APPLICATION.id);
      expect(resolved, JSON.stringify(t)).not.toBeNull();
      expect(resolved!.link.startsWith('/mon-projet-de-vie'), `${JSON.stringify(t)} -> ${resolved!.link}`).toBe(true);
    }
    const plafonds = resolveSemanticTarget({ kind: 'page', page: 'plafonds' }, MPV_APPLICATION.id);
    expect(plafonds).toEqual({ link: '/mon-projet-de-vie/mouvements', query: { volet: 'plafonds' } });
  });

  it('replie sur fallbackLink quand target est absent et détecte la zone active depuis Router.url', () => {
    expect(parseFallbackLink('/bpm-astra/mouvements?ligne=op_1#ancre')).toEqual({
      link: '/bpm-astra/mouvements',
      query: { ligne: 'op_1' },
      fragment: 'ancre',
    });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const nav = TestBed.inject(TargetNavigation);
    const router = TestBed.inject(Router);
    expect(nav.activeApplicationId('/mon-projet-de-vie/calendrier')).toBe(MPV_APPLICATION.id);
    expect(nav.activeApplicationId('/bpm-astra/calendrier')).toBe(ASTRA_APPLICATION.id);
    expect(nav.resolve(null, '/bpm-astra/cloture')).toEqual({ link: '/bpm-astra/cloture' });
    void router;
  });
});
