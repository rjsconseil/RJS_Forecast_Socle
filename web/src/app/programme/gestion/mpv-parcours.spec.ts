import '../../platform/interfaces.gen';
import { reflectComponentType } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { TEXTES_DE_TOUT_LE_SITE as TEXTES_D_ORIGINE, texteDuSite } from '../../core/textes';
import { auditApplication, checkApplication } from '../../platform/install-application';
import {
  MPV_BASE, MPV_ECRANS, MPV_ETAPES, MPV_ETAPES_DU_CYCLE, MPV_FICHES, MPV_ORDRE, MPV_PAGES,
  mpvAide, mpvEtapeOf, mpvLibelle, mpvMenuSlug, mpvNomDEtape, mpvOngletsDe, mpvPagePath, mpvUrl,
} from './mpv-parcours';
import { PROGRAMME_APPLICATION, PROGRAMME_SUITE } from '../programme.application';
import type { SemanticTarget } from '../../platform/target';
import { resoudreCible } from './gestion.declaration';

const toutes = [...MPV_PAGES, ...MPV_ECRANS, ...MPV_FICHES];
const adresses = PROGRAMME_APPLICATION.routes.flatMap(r => r.children ?? [r]);
const routes = adresses.filter(r => !r.redirectTo);

describe('Écrans repris · le parcours', () => {
  for (const destination of toutes) {
    it('charge le composant du parcours ' + mpvUrl(destination.slug), async () => {
      const component = await destination.ecran();
      expect(reflectComponentType(component)?.isStandalone).toBe(true);
    });
  }

  it('part de Mon quotidien, puis suit les cinq étapes du cycle, numérotées dans l’ordre', () => {
    expect(MPV_ETAPES.map(e => e.cle)).toEqual(['quotidien', 'preparer', 'vivre', 'projets', 'cloturer', 'patrimoine']);
    expect(MPV_ETAPES.map(e => e.numero)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(MPV_ETAPES_DU_CYCLE).toHaveLength(5);
    expect(MPV_PAGES[0].slug).toBe('');
    expect(mpvNomDEtape(MPV_ETAPES[1])).toBe('1. ' + texteDuSite(MPV_ETAPES[1].label));
    expect(mpvNomDEtape(MPV_ETAPES[0])).toBe('Mon quotidien');
  });

  it('chaque page, écran et fiche est nommé et expliqué par des textes déclarés (RJSF TM)', () => {
    for (const etape of MPV_ETAPES) for (const cle of [etape.label, etape.role]) expect(cle in TEXTES_D_ORIGINE, cle).toBe(true);
    for (const d of toutes) {
      expect(d.label in TEXTES_D_ORIGINE, d.label).toBe(true);
      expect(d.aide in TEXTES_D_ORIGINE, d.aide).toBe(true);
      expect(mpvLibelle(d.slug)).toBe(d.label);
      expect(mpvAide(d.slug)).toBe(d.aide);
    }
  });

  it('chaque adresse a sa route, servie par le cadre du parcours, avec son écran propre', () => {
    for (const d of toutes) {
      const route = routes.find(r => '/programme/' + r.path === mpvUrl(d.slug));
      expect(route, d.slug).toBeTruthy();
      expect(route!.data!['mpvSlug']).toBe(d.slug);
      expect(typeof route!.data!['mpvScreen'], d.slug).toBe('function');
      expect(route!.data!['mpvScreen']).toBe(d.ecran);
    }
    expect(MPV_ORDRE.length).toBe(toutes.length);
  });

  it('les onglets suivent la page principale sans exposer une fiche hors contexte', () => {
    expect(mpvOngletsDe('mouvements').onglets.map(o => o.slug)).toEqual(['', 'previsions', 'budget', 'mouvements']);
    expect(mpvOngletsDe('calendrier').onglets.map(o => o.slug)).toEqual(['calendrier', 'taches']);
    expect(mpvOngletsDe('projets').onglets.map(o => o.slug)).toEqual(['projets', 'reglements']);
    expect(mpvOngletsDe('projets').onglets.every(o => !o.slug.includes(':'))).toBe(true);
    expect(mpvOngletsDe('projets').onglets.find(o => o.current)?.slug).toBe('projets');
    expect(mpvEtapeOf('projets/:id/budget').cle).toBe('projets');
    expect(mpvMenuSlug('cloture/reglages')).toBe('cloture');
  });

  it('précédent et suivant lisent tout le parcours de bout en bout, puis reviennent à Mon quotidien', () => {
    expect(mpvOngletsDe('').suivant).toBe('previsions');
    expect(mpvOngletsDe('budget').precedent).toBe('previsions');
    const ordre = MPV_ORDRE.filter(s => !s.includes(':'));
    for (const [i, slug] of ordre.entries()) {
      expect(mpvOngletsDe(slug).suivant).toEqual(ordre[(i + 1) % ordre.length]);
      expect(mpvOngletsDe(slug).precedent).toEqual(ordre.at(i - 1));
    }
    // Les pages qui lisent la situation à date n'ont pas de choix de période.
    expect(mpvOngletsDe('patrimoine').periode).toBe(false);
    expect(mpvOngletsDe('mouvements').periode).toBe(true);
  });

  it('traduit les adresses métier de BPM vers les pages de l’interface', () => {
    for (const p of MPV_PAGES.filter(p => p.source)) expect(mpvPagePath('/' + p.source), p.source).toBe(mpvUrl(p.slug));
    expect(mpvPagePath('/projet-de-vie')).toBe(MPV_BASE);
    expect(mpvPagePath('/projet-de-vie/financement')).toBe(mpvUrl('projets'));
    expect(mpvPagePath('/app/projets/suivi')).toBe(mpvUrl('reglements'));
    expect(mpvPagePath('/vision')).toBe(mpvUrl('objectif/echeances'));
    expect(mpvPagePath('/app/reglages/cycle')).toBe(mpvUrl('cloture/reglages'));
    expect(mpvPagePath('/app/gestion-projet/prj_12')).toBe(mpvUrl('projets/prj_12'));
    expect(mpvPagePath('/app/projets/prj_12/taches')).toBe(mpvUrl('projets/prj_12/taches'));
    expect(mpvPagePath('/argent/postes/alimentation')).toBe(mpvUrl('plafonds/alimentation'));
    expect(mpvPagePath('/adresse/inconnue')).toBe('/adresse/inconnue');
  });
});

describe('Écrans repris · la déclaration', () => {
  it('suivent Opérations, en trois familles, avec leurs sous-pages rattachées', () => {
    const familles = PROGRAMME_SUITE.families;
    const place = familles.findIndex(f => f.id === 'programme-famille-operations');
    expect(familles.slice(place + 1).map(f => f.id)).toEqual(['gestion-famille-quotidien', 'gestion-famille-projets', 'gestion-famille-cycles']);
    const sections = PROGRAMME_APPLICATION.zone.sections.filter(s => s.pages.every(p => p.link.startsWith(MPV_BASE)));
    expect(sections).toHaveLength(3);
    const rattachees = sections.flatMap(s => s.pages).filter(p => p.menuParent);
    expect(rattachees.length).toBeGreaterThan(0);
    for (const p of rattachees) expect(sections.flatMap(s => s.pages).some(q => q.link === p.menuParent && !q.menuParent), p.link).toBe(true);
  });

  it('les anciennes adresses de création mènent à la page qui porte la saisie', () => {
    const redirigees = adresses.filter(r => r.redirectTo).map(r => r.path);
    for (const slug of ['plafonds', 'nouveau', 'taches/nouvelle', 'taches/rattacher']) expect(redirigees).toContain('gestion/' + slug);
  });

  it('respectent le contrat des applications et les règles de navigation', () => {
    expect(checkApplication(PROGRAMME_APPLICATION)).toEqual([]);
    expect(auditApplication(PROGRAMME_APPLICATION.id).filter(f => f.level === 'error')).toEqual([]);
  });

  it('chaque page dit où continuer : la page suivante du parcours', () => {
    const route = routes.find(r => r.path === 'gestion/budget')!;
    const guidance = (route.providers as { provide: unknown; useValue: { nextPath: string; lead: string } }[]).find(p => p.useValue && 'nextPath' in p.useValue)!.useValue;
    expect(guidance.nextPath).toBe(mpvUrl('mouvements'));
    expect(guidance.lead).toBe(texteDuSite('libelle.mpv.preparer.budget.aide'));
  });

  it('ce que le serveur désigne sans adresse s’ouvre dans Programme', () => {
    expect(resoudreCible({ kind: 'page', page: 'plafonds' })).toEqual({ link: mpvUrl('mouvements'), query: { volet: 'plafonds' } });
    expect(resoudreCible({ kind: 'page', page: 'home', fragment: 'f' })).toEqual({ link: MPV_BASE, fragment: 'f' });
    expect(resoudreCible({ kind: 'line', id: 'lin_1' })).toEqual({ link: mpvUrl('mouvements'), query: { ligne: 'lin_1' } });
    expect(resoudreCible({ kind: 'line', id: 'lin_1', coreProjectId: 'prj_1' })?.link).toBe(mpvUrl('projets/prj_1/budget'));
    expect(resoudreCible({ kind: 'project', coreProjectId: 'prj_1', tab: 'taches', taskId: 't', lineId: 'l' } as SemanticTarget)).toEqual({ link: mpvUrl('projets/prj_1/taches'), query: { ligne: 'l', task: 't' } });
    expect(resoudreCible({ kind: 'project' } as SemanticTarget)).toEqual({ link: mpvUrl('projets') });
    expect(resoudreCible({ kind: 'task', id: 't' } as SemanticTarget)).toEqual({ link: mpvUrl('taches'), query: { task: 't' } });
    expect(resoudreCible({ kind: 'center', id: 'c' } as SemanticTarget)?.query).toEqual({ volet: 'poste', poste: 'c' });
    expect(resoudreCible({ kind: 'decisions' } as SemanticTarget)).toEqual({ link: mpvUrl('projets') });
    expect(resoudreCible({ kind: 'goal' } as SemanticTarget)).toEqual({ link: mpvUrl('objectif/echeances') });
    expect(resoudreCible({ kind: 'core-project', id: 'prj_1' } as SemanticTarget)).toEqual({ link: mpvUrl('projets/prj_1') });
    expect(resoudreCible({ kind: 'core-tasks', taskId: 't' } as SemanticTarget)).toEqual({ link: mpvUrl('taches'), query: { task: 't' } });
  });
});
