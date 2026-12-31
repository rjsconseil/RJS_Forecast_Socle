import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ActivatedRouteSnapshot, provideRouter, Router, UrlTree } from '@angular/router';
import { of } from 'rxjs';
import { Api } from '../../core/api.service';
import { AuthSession } from '../../core/auth-session';
import { DroitsReglagesService, familleDuReglage, niveauSurLaPage, pageDeReglagesVisible } from '../../core/droits-reglages';
import { DroitsDesComptes, DroitsReglages } from '../../core/models';
import { REGLAGES_PAGES, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { REGLAGES_LOADERS, ReglagesPage } from './reglages-cadre';
import { chiffresDesDroits, NIVEAUX_LISIBLES, pagesDeLaFamille } from './droits.page';

const flush = () => new Promise((r) => setTimeout(r, 0));
const AUCUN: DroitsReglages = { calculs: 'aucun', formats: 'aucun', parametres: 'aucun', vocabulaire: 'aucun', historique: 'aucun' };
const FAMILLES = REGLAGES_PAGES.filter((p) => !p.administration && !p.famille && !p.touteLaSection).map((p) => ({ key: p.slug, label: p.label, page: p.slug }));
const COMPTES: DroitsDesComptes = {
  familles: FAMILLES as DroitsDesComptes['familles'],
  niveaux: ['aucun', 'voir', 'regler'],
  comptes: [
    { userId: 'usr_c', label: 'Camille', role: 'member', droits: { ...AUCUN, formats: 'voir' }, revision: 1, updatedAt: '2026-12-03T10:00:00Z', by: { id: 'usr_r', label: 'Roosevelt' } },
    { userId: 'usr_r', label: 'Roosevelt', role: 'admin', droits: { calculs: 'regler', formats: 'regler', parametres: 'regler', vocabulaire: 'regler', historique: 'regler' }, revision: 0, updatedAt: null, by: null },
  ],
};

function configurer(droits: DroitsReglages, admin: boolean, reglage = 'vocabulaire', autres: Record<string, unknown> = {}) {
  const api = {
    mesDroitsReglages: vi.fn(async () => ({ familles: FAMILLES, niveaux: ['aucun', 'voir', 'regler'], droits })),
    droitsDesComptes: vi.fn(async () => structuredClone(COMPTES)),
    setDroitsReglages: vi.fn(async () => ({ written: true })),
    vocabulaire: vi.fn(async () => ({ familles: [], mots: [], verbes: [], parameters: [] })),
    ...autres,
  };
  const auth = {
    administrateur: signal(admin),
    status: signal({ mode: 'required', user: { id: 'usr_c', label: 'Camille' }, account: { email: 'x', role: admin ? 'admin' : 'member' } }),
  };
  const routeData: Record<string, unknown> = { reglage };
  TestBed.configureTestingModule({
    imports: [ReglagesPage],
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: AuthSession, useValue: auth },
      { provide: ActivatedRoute, useValue: { data: of(routeData), snapshot: { data: routeData } } },
    ],
  });
  return { api, service: TestBed.inject(DroitsReglagesService) };
}

async function ouvrir() {
  const route = TestBed.inject(ActivatedRoute);
  const slug = (route.snapshot.data['reglage'] ?? 'vocabulaire') as PageReglagesSlug;
  route.snapshot.data['screen'] = await REGLAGES_LOADERS[slug]();
  const fixture = TestBed.createComponent(ReglagesPage);
  for (let i = 0; i < 3; i++) { fixture.detectChanges(); await flush(); }
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

describe('Réglages › droits par famille', () => {
  it('donne le niveau d’un compte sur chaque page ; la page des droits est à l’administration seule', () => {
    const droitsPage = REGLAGES_PAGES.find((p) => p.slug === 'droits')!;
    const formats = REGLAGES_PAGES.find((p) => p.slug === 'formats')!;
    expect(niveauSurLaPage(droitsPage, AUCUN, true)).toBe('regler');
    expect(niveauSurLaPage(droitsPage, { ...AUCUN, formats: 'regler' }, false)).toBe('aucun');
    expect(niveauSurLaPage(formats, { ...AUCUN, formats: 'voir' }, false)).toBe('voir');
    const parametres = REGLAGES_PAGES.find((p) => p.slug === 'parametres')!;
    expect(niveauSurLaPage(parametres, { ...AUCUN, 'aa.budget': 'regler' }, false)).toBe('regler');
    expect(niveauSurLaPage(formats, { ...AUCUN, 'aa.budget': 'regler' }, false)).toBe('aucun');
    expect(familleDuReglage('aa.budget.reserveSecurite')).toBe('aa.budget');
    expect(familleDuReglage('calcul.aa.patrimoine.effortMensuel')).toBe('aa.patrimoine');
    expect(familleDuReglage('bpm.verrouCycleSuivant')).toBe('parametres');
    expect(NIVEAUX_LISIBLES.voir).toBe('Voir');
    expect(chiffresDesDroits(COMPTES)).toEqual({ comptes: 2, administrateurs: 1, avecAcces: 1, sansAcces: 0 });
    expect(chiffresDesDroits(null).comptes).toBe(0);
    expect(pagesDeLaFamille('vocabulaire').map((p) => p.slug)).toEqual(['vocabulaire', 'contenus', 'textes', 'rjsf-sources', 'rjsf-zones', 'rjsf-termes', 'rjsf-interfaces', 'rjsf-generation', 'rjsf-debug']);
    expect(pagesDeLaFamille('historique').map((p) => p.slug)).toEqual(['historique']);
    expect(pagesDeLaFamille('aa.budget').map((p) => p.slug)).toEqual(['parametres', 'champs-obligatoires']);
  });

  it('ne propose que les pages visibles et ouvre en lecture seule une page qu’on peut voir sans la régler', async () => {
    const { service } = configurer({ ...AUCUN, vocabulaire: 'voir', historique: 'regler' }, false);
    await service.charger();
    // La Vue d’ensemble se lit dès qu’une famille se voit ; Textes des pages et RJSF TM suivent les droits du Vocabulaire.
    expect(service.pagesVisibles().map((p) => p.slug)).toEqual(['ensemble', 'vocabulaire', 'contenus', 'historique', 'textes', 'rjsf-sources', 'rjsf-zones', 'rjsf-termes', 'rjsf-interfaces', 'rjsf-generation', 'rjsf-debug']);
    expect(service.niveau('ensemble')).toBe('voir');
    expect(service.niveau('textes')).toBe('voir');
    expect(service.niveau('vocabulaire')).toBe('voir');
    expect(service.niveau('droits')).toBe('aucun');
    const { root } = await ouvrir();
    expect([...root.querySelectorAll('.astra-tabs a:not(.astra-tab-step)')].map((a) => a.textContent?.trim())).toEqual(['Vue d’ensemble', 'Écriture ▾', 'Vocabulaire', 'Textes des pages', 'Contrôle', 'RJSF TM ▾', 'RJSF TM', 'Sources du contenu', 'Textes et zones', 'Dictionnaire et termes', 'Contenus des interfaces', 'Génération de texte', 'Débug']);
    expect(root.querySelector('.astra-reglages-lecture-note')?.textContent).toContain('Lecture seule');
    expect((root.querySelector('.astra-screen fieldset') as HTMLFieldSetElement).disabled).toBe(true);
    // La colonne d'outils (recherche, filtres, export) reste utilisable.
    expect(root.querySelector('.astra-rail fieldset:disabled')).toBeNull();
  });

  it('une page qu’on peut régler reste modifiable', async () => {
    const { service } = configurer({ ...AUCUN, vocabulaire: 'regler' }, false);
    await service.charger();
    const { root } = await ouvrir();
    expect(root.querySelector('.astra-reglages-lecture-note')).toBeNull();
    expect((root.querySelector('.astra-screen fieldset') as HTMLFieldSetElement).disabled).toBe(false);
  });

  it('la garde renvoie à la première page visible, sinon à l’accueil', async () => {
    const { service } = configurer({ ...AUCUN, historique: 'voir' }, false);
    await service.charger();
    const garde = (reglage: string) => TestBed.runInInjectionContext(() => pageDeReglagesVisible({ data: { reglage } } as unknown as ActivatedRouteSnapshot, {} as never)) as Promise<boolean | UrlTree>;
    expect(await garde('historique')).toBe(true);
    const router = TestBed.inject(Router);
    expect(router.serializeUrl(await garde('calculs') as UrlTree)).toBe('/reglages/ensemble');
    service.droits.set(AUCUN);
    expect(router.serializeUrl(await garde('calculs') as UrlTree)).toBe('/modules');
  });

  it('Réglages › Droits : un compte par ligne, un choix par famille, enregistré pour ce compte', async () => {
    const { service, api } = configurer(AUCUN, true, 'droits');
    await service.charger();
    const { root, fixture } = await ouvrir();
    expect(root.querySelector('h1')?.textContent).toBe('Droits');
    const lignes = [...root.querySelectorAll('tbody tr')];
    expect(lignes.map((l) => l.getAttribute('data-compte'))).toEqual(['usr_c', 'usr_r']);
    expect(lignes[0].querySelector('th')?.textContent).toContain('Camille');
    expect(lignes[0].querySelector('th small')?.textContent).toContain('par Roosevelt');
    expect(lignes[1].querySelectorAll('select').length).toBe(0);
    expect(lignes[1].textContent).toContain('Administrateur');
    const selects = [...lignes[0].querySelectorAll('select')] as HTMLSelectElement[];
    expect(selects.length).toBe(5);
    expect(selects[1].value).toBe('voir');
    selects[0].value = 'regler';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const boutons = [...lignes[0].querySelectorAll('button')] as HTMLButtonElement[];
    expect(boutons.map((b) => b.textContent?.trim())).toEqual(['Enregistrer', 'Annuler']);
    boutons[0].click();
    await flush();
    expect(api.setDroitsReglages).toHaveBeenCalledWith('usr_c', { ...AUCUN, formats: 'voir', calculs: 'regler' }, 1);
    fixture.detectChanges();
    expect(root.textContent).toContain('Droits enregistrés.');
  });

  it('dit quand les droits ne peuvent pas être lus', async () => {
    const { service } = configurer(AUCUN, true, 'droits', { droitsDesComptes: vi.fn(async () => { throw new Error('hors ligne'); }) });
    await service.charger();
    const { root } = await ouvrir();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Les droits n’ont pas pu être lus');
  });
});
