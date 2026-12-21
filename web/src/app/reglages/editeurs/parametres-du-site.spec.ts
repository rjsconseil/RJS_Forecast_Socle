import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api.service';
import { couleurDePalette, descriptionLisible, famillesDeLaPalette, genreDuReglage, ParametresDuSiteSettings, PARAMETRES_DU_SITE, PALETTE_PARAMETER } from './parametres-du-site';
import { PALETTE_DU_SITE } from '../../core/palette';
import { declarationsDeLaPalette, feuilleDuSite } from '../../core/seuils';
import { ROUTES_REGLAGES } from '../reglages.routes';

const param = (key: string, value: unknown, extra: object = {}) => ({ key, label: key, description: '[P] Types proposés (C08). Le `type` conditionne les centres de coût standards.', module: 'm', group: 'g', type: 'list', scope: 'site', unit: null, value, defaultValue: value, origin: 'défaut du code', revision: 0, updatedAt: null, history: [], ...extra });
const flush = () => new Promise((r) => setTimeout(r, 0));

async function setup() {
  const store: Record<string, any> = {
    'users.types': param('users.types', [{ key: 'individuel', label: 'Individuel' }, { key: 'famille', label: 'Famille' }]),
    'bpm.verrouCycleSuivant': param('bpm.verrouCycleSuivant', true, { type: 'boolean', origin: 'administration', revision: 3 }),
    'bpm.tableauDeBord': param('bpm.tableauDeBord', [{ id: 'periode', title: 'Synthèse', metrics: ['bpm.revenus', 'bpm.charges'] }]),
    'calendrier.patrimoine': param('calendrier.patrimoine', { description: 'Le `patrimoine` dans le temps.', vue: 'annee', elements: [{ id: 'a', libelle: 'Ouverture', affiche: true }, { id: 'b', libelle: 'Objectif' }] }),
    'format.pourcentage.decimales': param('format.pourcentage.decimales', 1),
    'couleur.palette': param('couleur.palette', {}, { type: 'object' }),
    'chub.interfaceActive': param('chub.interfaceActive', 1, {
      type: 'integer',
      choices: [1, 2],
      choiceLabels: { '1': '1 · BPM-Astra', '2': '2 · Mon projet de vie' },
    }),
    'chub.verrouillerInterfacesInactives': param('chub.verrouillerInterfacesInactives', false, { type: 'boolean' }),
    'chub.exposerVuesMiddleware': param('chub.exposerVuesMiddleware', true, { type: 'boolean' }),
  };
  const api = {
    adminParameters: vi.fn(async () => Object.values(store).map((p) => structuredClone(p))),
    setParameter: vi.fn(async (key: string, body: any) => {
      store[key] = { ...store[key], value: body.value, origin: 'administration', revision: body.expectedRevision + 1 };
      return { written: true, parameter: store[key] };
    }),
    resetParameter: vi.fn(async (key: string) => {
      store[key] = { ...store[key], value: store[key].defaultValue, origin: 'défaut du code', revision: store[key].revision + 1 };
      return { written: true, parameter: store[key] };
    }),
  };
  TestBed.configureTestingModule({ imports: [ParametresDuSiteSettings], providers: [provideRouter([]), { provide: Api, useValue: api }] });
  const fixture = TestBed.createComponent(ParametresDuSiteSettings);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, c: fixture.componentInstance as any, api, root: fixture.nativeElement as HTMLElement };
}

describe('onglet Paramètres du site', () => {
  it('a son onglet prêt et sa route', () => {
    expect(ROUTES_REGLAGES.find((r) => r.path === 'reglages/parametres')?.data?.['reglage']).toBe('parametres');
    expect(PARAMETRES_DU_SITE.flatMap((f) => f.keys)).toContain('bpm.verrouCycleSuivant');
    expect(PARAMETRES_DU_SITE.flatMap((f) => f.keys)).toContain('chub.interfaceActive');
    expect(PARAMETRES_DU_SITE.flatMap((f) => f.keys)).toContain('chub.verrouillerInterfacesInactives');
    expect(PARAMETRES_DU_SITE.flatMap((f) => f.keys)).toContain('chub.exposerVuesMiddleware');
    expect(genreDuReglage('chub.interfaceActive')).toBe('choix-site');
    expect(genreDuReglage('chub.verrouillerInterfacesInactives')).toBe('booleen-site');
    expect(genreDuReglage('chub.exposerVuesMiddleware')).toBe('booleen-site');
  });

  it('rend une description lisible, avec le mot « poste »', () => {
    expect(descriptionLisible('[P] Types proposés (C08). Le `type` conditionne les centres de coût standards.')).toBe('Types proposés. Le type conditionne les postes standards.');
    expect(descriptionLisible(null)).toBe('');
  });

  it('montre les réglages présents, sans ceux des autres onglets', async () => {
    const { root } = await setup();
    const titles = [...root.querySelectorAll('h4')].map((h) => h.textContent?.trim());
    expect(titles).toContain('Sections du tableau de bord');
    expect(root.textContent).not.toContain('format.pourcentage');
    expect(root.textContent).toContain('réglé ici');
    expect(root.querySelectorAll('.astra-param-elements input[type=checkbox]').length).toBe(2);
    expect(root.querySelector<HTMLSelectElement>('#verrou')!.selectedOptions[0].textContent).toContain('Oui');
    expect(root.querySelector<HTMLSelectElement>('#vue-calendrier\\.patrimoine')!.selectedOptions[0].textContent).toBe('Année');
  });

  it('enregistre un type renommé et une section renommée', async () => {
    const { c, api } = await setup();
    c.save('users.types');
    expect(c.info().text).toContain('Aucun changement');
    expect(api.setParameter).not.toHaveBeenCalled();
    c.setAt('users.types', 1, 'label', 'Foyer');
    expect(c.changed('users.types')).toBe(true);
    c.setAt('bpm.tableauDeBord', 0, 'title', 'Brouillon gardé');
    c.save('users.types');
    await flush();
    expect(c.sections()[0].title).toBe('Brouillon gardé');
    expect(api.setParameter.mock.calls[0][1]).toEqual({ value: [{ key: 'individuel', label: 'Individuel' }, { key: 'famille', label: 'Foyer' }], expectedRevision: 0 });
    c.setAt('bpm.tableauDeBord', 0, 'title', 'Ce mois-ci');
    expect(c.sections()[0].title).toBe('Ce mois-ci');
    c.cancel('bpm.tableauDeBord');
    expect(c.changed('bpm.tableauDeBord')).toBe(false);
  });

  it('règle un calendrier, le verrou, puis reprend la valeur d’origine', async () => {
    const { c, api } = await setup();
    c.setField('calendrier.patrimoine', 'vue', 'mois');
    c.setElement('calendrier.patrimoine', 1, false);
    expect(c.calendar('calendrier.patrimoine').elements[1].affiche).toBe(false);
    c.save('calendrier.patrimoine');
    await flush();
    expect(api.setParameter.mock.calls[0][1].value.vue).toBe('mois');
    c.setValue('bpm.verrouCycleSuivant', false);
    expect(c.changed('bpm.verrouCycleSuivant')).toBe(true);
    c.reset('bpm.verrouCycleSuivant');
    await flush();
    expect(api.resetParameter).toHaveBeenCalledWith('bpm.verrouCycleSuivant', 3);
    expect(c.description({ key: 'calendrier.x', value: {} })).toBe('Calendrier du site.');
  });

  it('range la palette du site par famille et garde l’opacité d’un jeton transparent', () => {
    expect(genreDuReglage(PALETTE_PARAMETER)).toBe('palette');
    const familles = famillesDeLaPalette();
    expect(familles.reduce((n, f) => n + f.couleurs.length, 0)).toBe(PALETTE_DU_SITE.length);
    expect(familles.map((f) => f.famille)).toContain('Gris');
    expect(couleurDePalette({ nom: 'palette-noir-a20', famille: 'Noir', hex: '#000000', alpha: '33' }, '#FF0000')).toBe('#ff000033');
    expect(couleurDePalette({ nom: 'palette-gris-96', famille: 'Gris', hex: '#f5f5f7', alpha: '' }, '#123456')).toBe('#123456');
  });

  it('pose les couleurs réglées de la palette sur leurs jetons, et ignore le reste', () => {
    expect(declarationsDeLaPalette({ 'palette-gris-96': '#123456', 'palette-noir-a20': '#00000033', 'status-danger': '#ff0000', 'palette-x': 'rouge' }))
      .toEqual(['--palette-gris-96: #123456 !important;', '--palette-noir-a20: #00000033 !important;']);
    expect(feuilleDuSite({ couleursPalette: { 'palette-gris-96': '#123456' } })).toBe(':root { --palette-gris-96: #123456 !important; }');
  });

  it('règle une couleur de la palette, puis lui rend sa couleur d’origine', async () => {
    const { c, api, root, fixture } = await setup();
    const premiere = PALETTE_DU_SITE.find((p) => !p.alpha)!;
    expect(root.querySelectorAll('.astra-palette-couleur').length).toBe(PALETTE_DU_SITE.length);
    expect(root.textContent).toContain('0 couleur changée');
    c.setField(PALETTE_PARAMETER, premiere.nom, '#123456');
    fixture.detectChanges();
    expect(root.querySelector(`[data-jeton="${premiere.nom}"]`)!.classList).toContain('is-reglee');
    c.save(PALETTE_PARAMETER);
    await flush();
    expect(api.setParameter.mock.calls[0]).toEqual([PALETTE_PARAMETER, { value: { [premiere.nom]: '#123456' }, expectedRevision: 0 }]);
    c.sansCouleur(PALETTE_PARAMETER, premiere.nom);
    expect(c.draft()[PALETTE_PARAMETER]).toEqual({});
  });

  it('enregistre un identifiant numérique entier (1 ou 2) pour chub.interfaceActive', async () => {
    const { c, api, root } = await setup();
    const select = root.querySelector<HTMLSelectElement>('#choix-chub\\.interfaceActive')!;
    expect(select).toBeTruthy();
    expect(select.value).toBe('1');
    c.setChoice('chub.interfaceActive', c.params()['chub.interfaceActive'], '2');
    expect(c.draft()['chub.interfaceActive']).toBe(2);
    c.save('chub.interfaceActive');
    await flush();
    expect(api.setParameter).toHaveBeenCalledWith('chub.interfaceActive', { value: 2, expectedRevision: 0 });
  });
});
