import type { EtatDuSite } from '../../core/etat-du-site';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { pageDeLAdresse } from '../../core/carte-des-reglages';
import { pageAReglerDepuis, REGLAGES_PAGES } from '../../platform/reglage-du-site';
import { Api } from '../../core/api.service';
import { CarteDesReglages, FamilleDeLaCarte, PageDeLaCarte } from '../../core/models';
import { adresseOuvrable, chiffresDeLaVue, FAMILLES_DE_LA_VUE, nomDeSection, pagesParSection, ReglagesEnsemblePage } from './ensemble.page';

const VIDE: Record<FamilleDeLaCarte, string[]> = { calculs: [], textes: [], termes: [], formats: [], listes: [], seuils: [], parametres: [] };
const page = (url: string, label: string, section: string | null, reglages: Partial<Record<FamilleDeLaCarte, string[]>> = {}): PageDeLaCarte => {
  const r = { ...VIDE, ...reglages };
  return {
    url, label, section, application: false, ecran: 'X', source: 'web/src/app/x.ts', composants: [],
    reglages: r, totaux: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.length])) as Record<FamilleDeLaCarte, number>,
  };
};
const textes = Array.from({ length: 15 }, (_, i) => `libelle.t${i}`);
const CARTE: CarteDesReglages = {
  familles: FAMILLES_DE_LA_VUE.map((f) => ({ cle: f.cle, label: f.cle })),
  pages: [
    page('/bpm-astra/bilans', 'Bilans des cycles', 'cycles', { calculs: ['bpm.revenus'], textes }),
    page('/bpm-astra/projets/:id', 'Fiche du projet', 'projets', { formats: ['format.date.style'] }),
    page('/reglages/calculs', 'Calculs', 'reglages', { parametres: ['bpm.verrou'] }),
    page('/bpm-astra/plafonds', 'Plafonds', 'budget', { seuils: ['seuil.jauges'] }),
  ],
  reglages: { ...VIDE, calculs: {}, textes: {}, termes: {}, formats: {}, listes: {}, seuils: {}, parametres: {} } as unknown as CarteDesReglages['reglages'],
  pagesSansEcran: [],
  composantsHorsPages: ['A', 'B'],
  totaux: { pages: 4, textes: 15, termes: 0, calculs: 1, formats: 1, listes: 0, seuils: 1, parametres: 1 },
} as unknown as CarteDesReglages;

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Réglages › Vue d’ensemble (règles)', () => {
  it('range les pages par section dans l’ordre du menu, Réglages en dernier', () => {
    expect(pagesParSection(CARTE, '', '').map((g) => g.section)).toEqual(['projets', 'budget', 'cycles', 'reglages']);
    expect(pagesParSection(null, '', '')).toEqual([]);
  });
  it('filtre par section et par recherche sans accents', () => {
    expect(pagesParSection(CARTE, '', 'budget').map((g) => g.pages.map((p) => p.label))).toEqual([['Plafonds']]);
    expect(pagesParSection(CARTE, 'BILAN', '').flatMap((g) => g.pages.map((p) => p.url))).toEqual(['/bpm-astra/bilans']);
    expect(pagesParSection(CARTE, 'fiché', '').flatMap((g) => g.pages.map((p) => p.url))).toEqual(['/bpm-astra/projets/:id']);
  });
  it('compte les chiffres de la bande', () => {
    expect(chiffresDeLaVue(CARTE)).toEqual({ pages: 4, textes: 15, termes: 0, calculs: 1, autres: 3, horsPages: 2 });
    expect(chiffresDeLaVue(null).pages).toBe(0);
  });
  it('n’ouvre pas une page qui attend un identifiant', () => {
    expect(adresseOuvrable('/bpm-astra/projets/:id')).toBeNull();
    expect(adresseOuvrable('/bpm-astra/bilans')).toBe('/bpm-astra/bilans');
  });
  it('nomme les sections, Réglages compris', () => {
    expect(nomDeSection('reglages')).toBe('Réglages');
    expect(nomDeSection(null)).toBe('—');
    expect(nomDeSection('inconnue')).toBe('inconnue');
    // Mon projet de vie range toutes ses pages ensemble : la section porte le nom de l'interface.
    expect(nomDeSection('mon-projet-de-vie')).toBe('Mon projet de vie');
  });
  it('envoie chaque famille vers une page de Réglages', () => {
    expect(FAMILLES_DE_LA_VUE.map((f) => f.page)).toEqual(['calculs', 'contenus', 'vocabulaire', 'formats', 'formats', 'parametres', 'parametres']);
  });
});

describe('Réglages › « Réglages de cette page »', () => {
  it('retrouve la page de la carte d’une adresse, modèle le plus précis en dernier recours', () => {
    expect(pageDeLAdresse(CARTE, '/bpm-astra/bilans?x=1#y')).toBe('/bpm-astra/bilans');
    expect(pageDeLAdresse(CARTE, '/bpm-astra/projets/prj_1')).toBe('/bpm-astra/projets/:id');
    expect(pageDeLAdresse(CARTE, '/bpm-astra/projets/prj_1/taches')).toBeNull();
    expect(pageDeLAdresse(null, '/bpm-astra/bilans')).toBeNull();
  });
  it('ne montre le bouton que sur une page du site, hors Réglages, à qui voit la Vue d’ensemble', () => {
    expect(pageAReglerDepuis('/bpm-astra/bilans', true, REGLAGES_PAGES)).toBe('/bpm-astra/bilans');
    expect(pageAReglerDepuis('/bpm-astra/bilans', false, REGLAGES_PAGES)).toBeNull();
    expect(pageAReglerDepuis('/reglages/calculs', true, REGLAGES_PAGES)).toBeNull();
    expect(pageAReglerDepuis('/bpm-astra/reglage-du-site', true, REGLAGES_PAGES)).toBeNull();
    expect(pageAReglerDepuis('/bpm-astra/bilans', true, [])).toBeNull();
  });
});

const NUIT_EN_ORDRE: EtatDuSite = { etat: 'ok', derniereSauvegardeLe: null, nuits: [] };

describe('Réglages › Vue d’ensemble (écran)', () => {
  async function monter(api: Partial<Api>) {
    TestBed.configureTestingModule({ imports: [ReglagesEnsemblePage], providers: [provideRouter([]), { provide: Api, useValue: { etatDuSite: async () => NUIT_EN_ORDRE, ...api } }] });
    const f = TestBed.createComponent(ReglagesEnsemblePage);
    f.detectChanges();
    await f.componentInstance.ngOnInit();
    await flush();
    f.detectChanges();
    return f;
  }

  it('montre une interface à la fois, et cherche dans toutes', async () => {
    const carte = { ...CARTE, pages: [...CARTE.pages, page('/mon-projet-de-vie/bilans', 'Bilans', 'mon-projet-de-vie'), page('/famille/bilans', 'Bilans', 'famille')] };
    const f = await monter({ carteDesReglages: async () => carte });
    const el: HTMLElement = f.nativeElement;
    const adresses = () => [...el.querySelectorAll<HTMLElement>('tr[data-page]')].map((x) => x.dataset['page']);
    const bascule = [...el.querySelectorAll<HTMLButtonElement>('.astra-reglages-bascule button')];
    expect(bascule.map((b) => b.textContent?.trim())).toEqual(['Mon projet de vie', 'Budget Famille', 'Réglages']);
    bascule[1].click();
    f.detectChanges();
    expect(adresses()).toEqual(['/famille/bilans']);
    f.componentInstance['recherche'].set('bilans');
    f.detectChanges();
    expect(adresses()).toEqual(['/bpm-astra/bilans', '/mon-projet-de-vie/bilans', '/famille/bilans']);
  });

  it('montre une table par section et déplie le détail d’une page', async () => {
    const f = await monter({ carteDesReglages: async () => CARTE });
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.astra-ensemble-section').length).toBe(3);
    const bouton = [...el.querySelectorAll<HTMLButtonElement>('.astra-ensemble-toggle')].find((b) => b.textContent?.includes('Bilans'))!;
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    bouton.click();
    f.detectChanges();
    expect(bouton.getAttribute('aria-expanded')).toBe('true');
    const detail = el.querySelector('.astra-ensemble-detail')!;
    expect(detail.querySelectorAll('.astra-ensemble-famille').length).toBeGreaterThanOrEqual(2);
    // 15 textes : les 12 premiers, puis « Voir les 15 ».
    const voir = [...detail.querySelectorAll<HTMLButtonElement>('button')].find((b) => /15/.test(b.textContent ?? ''));
    expect(voir).toBeTruthy();
    voir!.click();
    f.detectChanges();
    expect([...detail.querySelectorAll<HTMLButtonElement>('button')].some((b) => /15/.test(b.textContent ?? ''))).toBe(false);
    bouton.click();
    f.detectChanges();
    expect(el.querySelector('.astra-ensemble-detail')).toBeNull();
  });

  it('ouvre la ligne de la page visée par ?page= et dit de quelle page il s’agit', async () => {
    TestBed.configureTestingModule({ imports: [ReglagesEnsemblePage], providers: [provideRouter([{ path: '**', children: [] }]), { provide: Api, useValue: { carteDesReglages: async () => CARTE, etatDuSite: async () => NUIT_EN_ORDRE } }] });
    await TestBed.inject(Router).navigateByUrl('/reglages/ensemble?page=%2Fbpm-astra%2Fprojets%2Fprj_1');
    const f = TestBed.createComponent(ReglagesEnsemblePage);
    f.detectChanges();
    await f.componentInstance.ngOnInit();
    await flush();
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.astra-ensemble-cible')?.textContent).toContain('Fiche du projet');
    expect(el.querySelector('tr.is-cible')?.getAttribute('data-page')).toBe('/bpm-astra/projets/:id');
    expect(el.querySelector('tr.is-cible + tr.astra-ensemble-detail')).not.toBeNull();
    expect(el.querySelector('.astra-ensemble-cible a')?.getAttribute('href')).toBe('/bpm-astra/projets/prj_1');
  });

  it('annonce une nuit à regarder, avec le lien vers l’état du site, et rien quand tout va bien', async () => {
    const sain = await monter({ carteDesReglages: async () => CARTE });
    expect(sain.nativeElement.querySelector('[role=alert]')).toBeNull();
    TestBed.resetTestingModule();
    const f = await monter({ carteDesReglages: async () => CARTE, etatDuSite: async () => ({ ...NUIT_EN_ORDRE, etat: 'retard' }) });
    expect(f.nativeElement.querySelector('[role=alert]')?.textContent).toContain('Aucune nuit notée depuis plus de 36 heures');
    expect(f.nativeElement.querySelector('[role=alert] a')?.getAttribute('href')).toBe('/reglages/etat-du-site');
  });

  it('dit l’erreur quand la carte ne se lit pas', async () => {
    const f = await monter({ carteDesReglages: async () => { throw new Error('Carte introuvable'); } });
    expect(f.nativeElement.textContent).toContain('Carte introuvable');
  });
});
