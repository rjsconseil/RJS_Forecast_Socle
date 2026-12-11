import { describe, expect, it } from 'vitest';
import { TEXTES_DE_TOUT_LE_SITE as TEXTES_D_ORIGINE, texteDuSite } from '../core/textes';
import { APPLICATIONS } from '../platform/applications';
import { auditApplication, checkApplication } from '../platform/install-application';
import { BPM_SCREEN_ROUTES, BPM_SCREEN_WORKSPACES } from '../bpm/bpm.screens';
import {
  MPV_BASE, MPV_ECRANS, MPV_ETAPES, MPV_ETAPES_DU_CYCLE, MPV_FICHES, MPV_ORDRE, MPV_PAGES,
  mpvAide, mpvEtapeOf, mpvLibelle, mpvMenuSlug, mpvNomDEtape, mpvOngletsDe, mpvPagePath, mpvUrl,
} from './mpv-parcours';
import { MPV_APPLICATION } from './mpv.application';

const toutes = [...MPV_PAGES, ...MPV_ECRANS, ...MPV_FICHES];
const routes = MPV_APPLICATION.routes.filter(r => !r.redirectTo);

describe('Mon projet de vie · le parcours', () => {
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

  it('chaque adresse a sa route, servie par le cadre du parcours, avec son écran propre ou l’écran métier partagé', () => {
    for (const d of toutes) {
      const route = routes.find(r => '/' + r.path === mpvUrl(d.slug));
      expect(route, d.slug).toBeTruthy();
      expect(route!.data!['mpvSlug']).toBe(d.slug);
      expect(typeof route!.data!['mpvScreen'], d.slug).toBe('function');
      // Sans écran propre, l'écran métier partagé : une route de BPM ou une de ses vues (pages secondaires).
      if (d.source && !d.ecran) expect(BPM_SCREEN_ROUTES.some(r => r.path === d.source) || BPM_SCREEN_WORKSPACES.some(v => v.path === d.source), d.source).toBe(true);
    }
    expect(MPV_ORDRE.length).toBe(toutes.length);
  });

  it('les onglets sont les pages de l’étape ; une fiche ne s’ouvre que depuis une fiche', () => {
    expect(mpvOngletsDe('plafonds').onglets.map(o => o.slug)).toEqual(['budget', 'plafonds', 'plafonds/postes']);
    expect(mpvOngletsDe('plafonds/:poste').onglets.map(o => o.slug)).toContain('plafonds/:poste');
    expect(mpvOngletsDe('projets').onglets.every(o => !o.slug.includes(':'))).toBe(true);
    expect(mpvOngletsDe('projets').onglets.find(o => o.current)?.slug).toBe('projets');
    expect(mpvEtapeOf('projets/:id/budget').cle).toBe('projets');
    expect(mpvMenuSlug('cloture/reglages')).toBe('cloture');
  });

  it('précédent et suivant lisent tout le parcours de bout en bout, puis reviennent à Mon quotidien', () => {
    expect(mpvOngletsDe('').suivant).toBe('budget');
    expect(mpvOngletsDe('budget').precedent).toBe('');
    expect(mpvOngletsDe('plafonds/postes').suivant).toBe('mouvements');
    expect(mpvOngletsDe('mouvements').precedent).toBe('plafonds/postes');
    const derniere = MPV_ORDRE.filter(s => !s.includes(':') && mpvEtapeOf(s).cle === 'patrimoine').at(-1)!;
    expect(mpvOngletsDe(derniere).suivant).toBe('');
    expect(mpvOngletsDe('').precedent).toBe(derniere);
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

describe('Mon projet de vie · la déclaration', () => {
  it('est une interface sœur de BPM-Astra : bâtie sur BPM, même présentation, inscrite après elle', () => {
    expect(APPLICATIONS.map(a => a.id)).toEqual(['bpm-astra', 'mon-projet-de-vie']);
    expect(MPV_APPLICATION.builtOn).toBe('bpm');
    expect(MPV_APPLICATION.presentation).toBe('astra');
    expect(texteDuSite(MPV_APPLICATION.marque!.cle)).toBe('Mon projet de vie');
    expect(MPV_APPLICATION.zone.home).toBe(MPV_BASE);
  });

  it('rassemble toutes ses pages dans la section Mon quotidien, groupées par étape', () => {
    expect(MPV_APPLICATION.zone.sections).toHaveLength(1);
    const [section] = MPV_APPLICATION.zone.sections;
    expect(section.label).toBe('Mon quotidien');
    expect(section.pages.map(p => p.link)).toEqual(MPV_PAGES.map(p => mpvUrl(p.slug)));
    expect(section.pages[0].step).toBeUndefined();
    expect(section.pages.find(p => p.link === mpvUrl('cloture'))?.step).toBe('4. ' + texteDuSite('libelle.mpv.cloturer'));
  });

  it('respecte le contrat des applications et les règles de navigation', () => {
    expect(checkApplication(MPV_APPLICATION)).toEqual([]);
    expect(auditApplication(MPV_APPLICATION.id).filter(f => f.level === 'error')).toEqual([]);
  });

  it('chaque page dit où continuer : la page suivante du parcours', () => {
    const route = routes.find(r => r.path === 'mon-projet-de-vie/plafonds')!;
    const guidance = (route.providers as { provide: unknown; useValue: { nextPath: string; lead: string } }[]).find(p => p.useValue && 'nextPath' in p.useValue)!.useValue;
    expect(guidance.nextPath).toBe(mpvUrl('plafonds/postes'));
    expect(guidance.lead).toBe(texteDuSite('libelle.mpv.preparer.plafonds.aide'));
  });
});
