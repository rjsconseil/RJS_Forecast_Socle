import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api.service';
import { CarteDesReglagesService, pagesDuReglage } from '../../core/carte-des-reglages';
import { CarteDesReglages } from '../../core/models';
import { marquerLeReglage } from './ciblage';
import { UtiliseSur } from './utilise-sur';

const page = (url: string, label: string) => ({ url, label, section: 'budget' });
const CARTE = {
  familles: [],
  pages: ['/a', '/b', '/c', '/d', '/e', '/f/:id'].map((u, i) => page(u, 'Page ' + 'ABCDEF'[i])),
  reglages: {
    calculs: {}, textes: { 'libelle.x': ['/a'] }, termes: {}, formats: { 'format.date.style': ['/a', '/b', '/c', '/d', '/e', '/f/:id'] },
    listes: {}, seuils: { 'seuil.jauges': ['/b'] }, parametres: { 'seuil.jauges': ['/c'] },
  },
  pagesSansEcran: [], composantsHorsPages: [], totaux: {},
} as unknown as CarteDesReglages;
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('carte des réglages : pages d’un réglage', () => {
  it('ne compte pas les pages de Réglages, qui montrent le réglage pour le régler', () => {
    const avecReglages = { ...CARTE, pages: [...CARTE.pages, { url: '/bpm-astra/reglages/parametres', label: 'Paramètres du site', section: 'reglages' }],
      reglages: { ...CARTE.reglages, textes: { 'libelle.x': ['/a', '/bpm-astra/reglages/parametres'] } } } as unknown as CarteDesReglages;
    expect(pagesDuReglage(avecReglages, 'libelle.x').map((p) => p.url)).toEqual(['/a']);
  });

  it('réunit les pages de toutes les familles, dans l’ordre de la carte', () => {
    expect(pagesDuReglage(CARTE, 'seuil.jauges').map((p) => p.url)).toEqual(['/b', '/c']);
    expect(pagesDuReglage(CARTE, 'libelle.x').map((p) => p.label)).toEqual(['Page A']);
    expect(pagesDuReglage(CARTE, 'inconnu')).toEqual([]);
    expect(pagesDuReglage(null, 'libelle.x')).toEqual([]);
  });

  it('lit la carte une seule fois, et reste vide sans elle', async () => {
    let appels = 0;
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: { carteDesReglages: async () => { appels++; return CARTE; } } }] });
    const s = TestBed.inject(CarteDesReglagesService);
    await Promise.all([s.charger(), s.charger()]);
    expect(appels).toBe(1);
    expect(s.pagesDe('libelle.x').length).toBe(1);
  });

  it('une carte illisible laisse les pages sans « Utilisé sur »', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: { carteDesReglages: async () => { throw new Error('non'); } } }] });
    const s = TestBed.inject(CarteDesReglagesService);
    expect(await s.charger()).toBeNull();
    expect(s.carte()).toBeNull();
    expect(s.erreur()).toBeTruthy();
  });
});

describe('« Utilisé sur »', () => {
  async function monter(cle: string | string[]) {
    TestBed.configureTestingModule({ imports: [UtiliseSur], providers: [provideRouter([]), { provide: Api, useValue: { carteDesReglages: async () => CARTE } }] });
    const f = TestBed.createComponent(UtiliseSur);
    f.componentRef.setInput('cle', cle);
    f.detectChanges();
    await flush();
    f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement };
  }

  it('montre les 4 premières pages, puis toutes à la demande ; une page à identifiant ne se lie pas', async () => {
    const { f, el } = await monter('format.date.style');
    expect(el.querySelector('.astra-utilise-sur-titre')?.textContent).toContain('6 pages');
    expect([...el.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/a', '/b', '/c', '/d']);
    const plus = el.querySelector<HTMLButtonElement>('.astra-utilise-sur-plus')!;
    expect(plus.textContent).toContain('2 autres');
    plus.click();
    f.detectChanges();
    expect(el.querySelectorAll('a').length).toBe(5);
    expect(el.querySelector('span[title="/f/:id"]')?.textContent).toBe('Page F');
    expect(el.querySelector('.astra-utilise-sur-plus')).toBeNull();
  });

  it('réunit plusieurs clés, et dit quand aucune page ne l’emploie', async () => {
    const { el } = await monter(['seuil.jauges', 'libelle.x']);
    expect(el.querySelector('.astra-utilise-sur-titre')?.textContent).toContain('3 pages');
    TestBed.resetTestingModule();
    const vide = await monter('inconnu');
    expect(vide.el.textContent).toContain('Aucune page du site');
  });
});

describe('ciblage d’un réglage par l’adresse', () => {
  it('ouvre les blocs repliés, met le réglage en évidence et retire la marque précédente', () => {
    const hote = document.createElement('div');
    hote.innerHTML = `<div data-reglage="a" class="is-cible"></div><details><summary>x</summary><div><p data-reglage="b">b</p></div></details>`;
    const el = marquerLeReglage(hote, 'b');
    expect(el?.textContent).toBe('b');
    expect(el?.classList.contains('is-cible')).toBe(true);
    expect(hote.querySelector('details')?.open).toBe(true);
    expect(hote.querySelectorAll('.is-cible').length).toBe(1);
    expect(marquerLeReglage(hote, 'absent')).toBeNull();
  });
});
