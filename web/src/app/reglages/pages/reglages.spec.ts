import type { CarteDesReglages } from '../../core/models';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Api } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { NOMS_D_ORIGINE } from '../../core/noms-des-chiffres';
import { NumberFormatsService } from '../../core/number-formats';
import { appliquerCouleurs, feuilleDesCouleurs, feuilleDUneSection, feuilleDuSite, paletteDe, SeuilsService } from '../../core/seuils';
import { ListesSystemeService } from '../../core/listes';
import { deplacer, estReglee, parFamille } from '../editeurs/listes-systeme';
import { erreurDesJauges, genreDuReglage } from '../editeurs/parametres-du-site';
import { CalculDeBase } from '../../core/models';
import { chiffresDesSaisies, saisiesFiltrees } from './calculs-saisis.page';
import { chiffresDesSources, textesFiltres } from './rjsf-sources.page';
import { ONGLETS_REGLAGES, ongletsDe, REGLAGES_PAGES, REGLAGES_URL, reglagesUrl, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { SITE_SECTIONS } from '../../platform/sections';
import { ROUTES_REGLAGES } from '../reglages.routes';
import { locate } from '../../plan/site-plan';
import { REGLAGES_LOADERS, ReglagesPage } from './reglages-cadre';
import { chiffresDesCalculs } from './calculs.page';
import { chiffresDesFormats, chiffresDesListesSysteme } from './formats.page';
import { chiffresDesListes } from './listes';
import { chiffresDesParametres } from './parametres.page';
import { adresseDuReglage, chiffresDeLHistorique, JOURNAL_PREMIERE_LECTURE, nomDuFichierExport, pageDuReglage, valeurLisible } from './historique.page';
import { controleFiltre, nomDeLEcran } from './controle-ecrans';
import { chiffresDuVocabulaire, listeSaisie, motsParFamille, textesParFamille, verbesFiltres } from './vocabulaire.page';
import { chiffresDuTexte, debugParRaison, ESSAI_D_ORIGINE } from './textes.page';
import { chiffresDeLaGeneration, dependDUnSeuil, situationsParFamille } from './rjsf-generation.page';
import { natureDuTexte } from './rjsf-donnees';
import { blocDuContenu, pagesDeContenu, SANS_PAGE } from './contenus.page';

const evaluation = (value: number | null) => ({ key: 'k', label: 'k', status: 'ok', value, unit: 'eur', decimals: 2, description: null, module: 'bpm', unavailableReason: null, explanation: '', formula: 'x', inputs: [], period: null,
  parameter: { key: 'metric.k', revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true } });
const calcul = (key: string, group: string | null, extra: object = {}) => ({
  key, label: key, defaultLabel: key, unit: 'eur', decimals: 2, group, module: 'bpm', description: null, formula: 'x', defaultFormula: 'x', references: [],
  parameter: { key: 'metric.' + key, revision: 0, origin: 'défaut du code', updatedAt: null, history: [] },
  usages: [{ page: '/bpm-astra/bilans', label: 'Ligne' }], reusedBy: [], labelParameter: { key: 'metric-label.' + key, revision: 0, origin: 'défaut du code', updatedAt: null },
  evaluation: evaluation(10), source: 'donnees', occurrences: 1, repris: false, ...extra,
}) as unknown as CalculDeBase;
const CALCULS = [
  calcul('bpm.revenus', 'Période', { repris: true, occurrences: 6 }),
  calcul('bpm.resultat', 'Période', { source: 'chiffres', parameter: { key: 'metric.bpm.resultat', revision: 2, origin: 'administration', updatedAt: null, history: [] } }),
  calcul('patrimoine.stock', 'Patrimoine', { label: 'Épargne', evaluation: evaluation(null) }),
];
const ecran = (composant: string, titre: string | null, calculs: number, extra: object = {}) => ({
  composant, titre, fichier: `web/src/app/${composant}.ts`, affichages: 4, registre: 1, bruts: 3 - calculs, calculs, sansFormat: 0,
  conformite: ((4 - calculs) / 4) * 100, detailCalculs: calculs ? [{ expression: 'total()', raison: 'Calculé dans le computed total', format: 'cents' }] : [], detailSansFormat: [], ...extra,
});
const SOURCES = {
  sources: [
    { cle: 'statique', label: 'Texte statique', reglage: 'contenus', lead: 'Écrit une fois.', textes: 2 },
    { cle: 'terme', label: 'Terme standard', reglage: 'vocabulaire', lead: 'Clé générique.', textes: 1 },
    { cle: 'calcule', label: 'Valeur calculée', reglage: 'calculs', lead: 'Calcul.', textes: 1 },
    { cle: 'ecran', label: 'Calculée par l’écran', reglage: 'calculs-ecrans', lead: 'Compte.', textes: 1 },
    { cle: 'format', label: 'Format appliqué', reglage: 'formats', lead: 'Mise en forme.', textes: 1 },
  ],
  textes: [
    { cle: 'meteo.cap.reste', famille: 'Météo', termes: [], accords: 0, sources: ['calcule', 'format'], pages: ['/bpm-astra/meteo'],
      valeurs: [{ nom: 'reste', sources: ['calcule'], formats: ['montant'], appels: [{ nom: 'reste', expression: 'eur(reste)', source: 'calcule', formats: ['montant'], detail: 'Calculé par le serveur', cote: 'serveur', fichier: 'api/src/modules/bpm/meteo.mjs', ligne: 12, composant: null }] }] },
    { cle: 'libelle.x.taches', famille: 'Écrans', termes: ['TS_Tache'], accords: 1, sources: ['terme', 'ecran'], pages: [],
      valeurs: [{ nom: 'nombre', sources: ['ecran'], formats: [], appels: [{ nom: 'nombre', expression: 'taches().length', source: 'ecran', formats: [], detail: 'Compté par l’écran', cote: 'site', fichier: 'web/src/app/x.ts', ligne: 3, composant: 'X' }] }] },
  ],
  totaux: { textes: 4, statiques: 2, avecValeurs: 2, valeursSansAppel: 0 },
};

const SAISIES = {
  champs: [
    {
      champ: 'amount', type: 'money', typeLabel: 'Montant', valeursPossibles: 'Un montant en euros, avec centimes', nom: 'Montant', nomDOrigine: 'Montant',
      description: 'Le montant d’une opération.', descriptionDOrigine: 'Le montant d’une opération.', champDuDictionnaire: 'amountCents',
      labelKey: 'metric-label.champ.amountCents', descriptionKey: 'saisie-description.amount',
      labelParameter: { key: 'metric-label.champ.amountCents', value: 'Montant', revision: 2, origin: 'default', updatedAt: null },
      descriptionParameter: { key: 'saisie-description.amount', value: 'Le montant d’une opération.', revision: 0, origin: 'default', updatedAt: null },
      modules: ['bpm'], controles: [{ type: 'money', fichier: 'api/src/modules/bpm/life.mjs', ligne: 40 }],
      ecrans: [
        { fichier: 'bpm/ui/quick-settle.ts', composant: 'QuickSettle', titreCle: 'libelle.commun.chercher', pages: [{ url: '/bpm-astra', label: 'Mon projet de vie', section: 'quotidien' }, { url: '/bpm-astra/projets/:id', label: 'Projet', section: 'projets' }] },
        { fichier: 'bpm/ui/state.ts', composant: 'BpmState', titreCle: null, pages: [{ url: '/bpm-astra', label: 'Mon projet de vie', section: 'quotidien' }] },
      ],
    },
    {
      champ: 'note', type: 'text', typeLabel: 'Texte', valeursPossibles: 'Texte de 500 caractères au plus', nom: 'Note', nomDOrigine: 'Note',
      description: 'Un commentaire libre.', descriptionDOrigine: 'Un commentaire libre.', champDuDictionnaire: null,
      labelKey: 'saisie-label.note', descriptionKey: 'saisie-description.note',
      labelParameter: { key: 'saisie-label.note', value: 'Note', revision: 0, origin: 'default', updatedAt: null },
      descriptionParameter: { key: 'saisie-description.note', value: 'Un commentaire libre.', revision: 0, origin: 'default', updatedAt: null },
      modules: ['bpm'], controles: [{ type: 'text', fichier: 'api/src/modules/bpm/life.mjs', ligne: 41 }], ecrans: [],
    },
  ],
  totaux: { champs: 2, reliesAuxCalculs: 1, sansEcran: 1, pages: 2 },
};

const CONTROLE = {
  formats: ['cents', 'pct'],
  totaux: { ecrans: 2, ecransConformes: 1, affichages: 8, registre: 2, bruts: 5, calculs: 1, sansFormat: 1, conformite: 87.5, champs: 2, nommes: 6, couverture: 75, champsSansNom: 1, champsSansSource: 0, parNature: {} },
  ecrans: [ecran('BpmEnvelopeDialog', 'Bloc de « Projets de la vie »', 1), ecran('BpmBilansPage', 'Bilans des cycles', 0, { sansFormat: 1, detailSansFormat: ['r.completion'] })],
  champs: [
    { champ: 'paidCents', nom: 'Payé', nature: 'registre' as const, natureLabel: 'Calcul de base du registre', calculs: ['bpm.charges'], definitions: [{ fichier: 'api/src/modules/bpm/life.mjs', ligne: 154, expression: "f('bpm.charges')" }], occurrences: 3, ecrans: ['BpmBilansPage', 'BpmEnvelopeDialog'] },
    { champ: 'amountCents', nom: null, nature: 'saisi' as const, natureLabel: 'Saisi', calculs: [], definitions: [], occurrences: 1, ecrans: ['BpmBilansPage'] },
  ],
};
const param = (key: string, value: unknown, origin = 'défaut du code') => ({ key, label: key, description: null, module: 'm', group: 'g', type: 'list', scope: 'site', unit: null, value, defaultValue: value, origin, revision: 0, updatedAt: null, history: [] });
const flush = () => new Promise((r) => setTimeout(r, 0));
const entree = (key: string, label: string, at: string, extra: object = {}) => ({ key, label, group: 'g', module: 'm', type: 'integer', revision: 1, at, value: 0, previous: 1, note: null, by: null, restoredFrom: null, isDefault: false, ...extra });
const JOURNAL = {
  entries: [
    entree('format.pourcentage.decimales', 'Pourcentages', '2026-12-03T06:15:00Z', { by: { id: 'u1', label: 'Roosevelt' }, note: 'Essai' }),
    entree('metric-label.bpm.revenus', 'Libellé : Reçu', '2026-12-01T19:20:00Z', { value: 'Reçu', previous: 'Reçu du cycle' }),
    entree('bpm.verrouCycleSuivant', 'Verrou du cycle suivant', '2026-11-28T12:21:00Z', { value: true, previous: false }),
  ],
  total: 3, parameters: 3,
} as never;
const POINTS = [
  { id: 'rst_1', label: 'Réglages de décembre', note: null, at: '2026-12-03T06:00:00Z', by: { id: 'u1', label: 'Roosevelt' }, automatic: false, parameters: 79, administered: 2,
    changes: [{ key: 'format.pourcentage.decimales', label: 'Pourcentages', group: 'g', from: 0, to: 1, toDefault: true, revision: 2 }], ignored: [] },
] as never[];

describe('section Réglages', () => {
  it('est une section technique REG, hors des cinq sections du site', () => {
    expect(SITE_SECTIONS.map((s) => s.key)).not.toContain('reglages');
    expect(REGLAGES_PAGES.map((p) => p.label)).toEqual(['Vue d’ensemble', 'Formules', 'Champs calculés', 'Champs saisis', 'Contrôle des écrans', 'Formats et listes', 'Vocabulaire', 'Textes des pages', 'Paramètres du site', 'Champs obligatoires', 'Historique', 'État du site', 'Droits', 'RJSF TM', 'Sources du contenu', 'Textes et zones', 'Dictionnaire et termes', 'Contenus des interfaces', 'Génération de texte', 'Débug']);
    expect(ONGLETS_REGLAGES.map((o) => o.label)).toEqual(['Vue d’ensemble', 'Calculs', 'Écriture', 'Règles et paramètres', 'Contrôle', 'RJSF TM']);
    expect(ongletsDe(REGLAGES_PAGES).map((o) => o.pages.length)).toEqual([1, 4, 3, 2, 3, 7]);
    expect(reglagesUrl('formats')).toBe('/reglages/formats');
  });

  it('a une route par page, l’accueil de la section mène à la Vue d’ensemble, l’ancienne page y redirige', () => {
    const routes = ROUTES_REGLAGES;
    for (const page of REGLAGES_PAGES) expect(routes.find((r) => r.path === REGLAGES_URL.slice(1) + '/' + page.slug)?.data?.['reglage']).toBe(page.slug);
    expect(locate(REGLAGES_URL).detailLabel).toBe('Vue d’ensemble');
    expect(locate('/bpm-astra/reglage-du-site/calculs').detailLabel).toBe('Formules');
    expect(locate('/reglages/formats').detailLabel).toBe('Formats et listes');
    expect(locate('/reglages/listes').detailLabel).toBe('Formats et listes');
  });

  it('compte les chiffres de chaque page', () => {
    const c = chiffresDesCalculs({ period: null, calculs: CALCULS, functions: [], references: [] });
    expect(c).toMatchObject({ total: 3, familles: 2, repris: 1, donnees: 2, chiffres: 1, formules: 1, noms: 1, inconnus: 1, occurrences: 8 });
    expect(chiffresDesCalculs(null).total).toBe(0);
    const f = chiffresDesFormats({
      formats: { tableauDecimales: 2, carteDecimales: 0, pourcentageDecimales: 1, separateurDecimal: ',', separateurMilliers: 'espace', espaceAvantPourcentage: true, dateStyle: 'court', abregerGrandsMontants: true, heureStyle: 'h' },
      parameters: [{ key: 'format.a', field: 'tableauDecimales', label: 'Décimales', description: null, value: 2, defaultValue: 2, revision: 1, origin: 'administration' }],
    });
    expect(f.regles).toBe(1);
    expect(f.reglesLabels).toEqual(['Décimales']);
    expect(f.tableau).toMatch(/^10\s?266,12\s?€$/);
    expect(f.pourcentage).toMatch(/^20,5\s?%$/);
    expect(chiffresDesFormats(null).tableau).toBe('—');
    const l = chiffresDesListes({
      postes: param('budget.centresStandards', [{ key: 'a', label: 'A', direction: 'income' }, { key: 'b', label: 'B', direction: 'charge' }], 'administration') as never,
      indispensables: param('bpm.chargesIndispensables', ['std:b']) as never,
      personnels: [{ ref: 'x', label: 'X', direction: 'charge', directionLabel: 'Dépense', standard: false }],
    });
    expect(l).toEqual({ standard: 2, entrees: 1, depenses: 1, personnels: 1, indispensables: 1, regles: 1 });
    const p = chiffresDesParametres([param('users.types', []), param('bpm.verrouCycleSuivant', true, 'administration'), param('calendrier.noyau', {}), param('autre', 1)] as never);
    expect(p).toMatchObject({ total: 3, regles: 1, origine: 2, calendriers: 1, reglesLabels: ['bpm.verrouCycleSuivant'] });
  });
});

const seuilsService = { load: vi.fn(async () => null) };
const liste = (key: string, famille: string, label: string, valeurs: [string, string][], origine: [string, string][] = valeurs, revision = 0) => ({
  key, famille, label, valeurs: valeurs.map(([cle, libelle]) => ({ cle, libelle })), origine: origine.map(([cle, libelle]) => ({ cle, libelle })),
  parameter: { key: 'liste.' + key, revision, origin: revision ? 'administration' : 'défaut du code' },
});
const LISTES_SYS = { listes: [
  liste('taches.statut', 'Projets et tâches', 'Statuts des tâches', [['done', 'Faite'], ['todo', 'À faire']], [['todo', 'À faire'], ['done', 'Terminée']], 1),
  liste('recurrences.cadence', 'Budget et cycles', 'Cadences', [['once', 'Ponctuelle'], ['monthly', 'Mensuelle'], ['yearly', 'Annuelle']]),
] };
const listesService = { load: vi.fn(async () => structuredClone(LISTES_SYS)) };
const VOC = {
  familles: ['Le projet de vie et ses cycles', 'Les dépenses et les postes'],
  mots: [
    { mot: 'Cycle', famille: 'Le projet de vie et ses cycles', definition: 'La suite des périodes.', refuses: [] },
    { cle: 'TS_Poste', mot: 'Poste', famille: 'Les dépenses et les postes', definition: 'Le rangement d’une dépense.', refuses: ['centre de coût'] },
  ],
  verbes: [{ verbe: 'Ouvrir', sens: 'Afficher.', ecartes: ['Voir', 'Consulter'] }, { verbe: 'Régler', sens: 'Marquer payé.', ecartes: [] }],
  parameters: [
    { key: 'vocabulaire.mots', label: 'Mots de RJS_Forecast', description: null, value: [], defaultValue: [], revision: 0, origin: 'défaut du code' },
    { key: 'vocabulaire.verbes', label: 'Verbes des boutons', description: null, value: [], defaultValue: [], revision: 2, origin: 'administration' },
  ],
  textesDeLInterface: {
    familles: ['Météo : règle du temps', 'Météo : patrimoine'],
    textes: [
      { cle: 'meteo.regle.soleil', famille: 'Météo : règle du temps', texte: 'Tous les signaux sont en règle.', origine: 'Tous les signaux sont en règle.', valeurs: [] },
      { cle: 'meteo.cap.reste', famille: 'Météo : patrimoine', texte: 'Encore {reste} à constituer.', origine: '{reste} restent à constituer.', valeurs: ['reste'] },
    ],
    parameter: { key: 'vocabulaire.textes', label: 'Textes de l’interface', description: null, revision: 4, origin: 'administration' },
  },
};
const RJSF = {
  termes: [
    { cle: 'poste', mot: 'Poste', genre: 'm' as const, formes: { le: 'le poste', un: 'un poste', pluriel: 'postes' }, emplois: 0 },
    { cle: 'echeance', mot: 'Échéance', genre: 'f' as const, formes: { le: 'l’échéance', un: 'une échéance', pluriel: 'échéances' }, emplois: 2 },
  ],
  situations: [
    { cle: 'sante.projets', famille: 'Santé du projet de vie', titre: 'Volet « Projets de la vie »', ou: 'Gestion du projet de vie', source: 'api/src/modules/bpm/life.mjs', reglables: 1, enDur: 1,
      cas: [
        { quand: 'Des décisions attendent.', ton: 'alert' as const, tonLibelle: 'Alerte', cle: 'message.sante.projets.decisions', texte: '2 décisions attendues.', reglable: true },
        { quand: 'Des postes dépassent.', ton: 'alert' as const, tonLibelle: 'Alerte', cle: null, texte: 'N poste(s) au-delà.', reglable: false },
        { quand: 'Rien de tout cela.', ton: 'ok' as const, tonLibelle: 'En règle', cle: null, texte: null, reglable: false },
      ] },
  ],
  chiffres: { textes: 2, aTrous: 1, accords: 1, termesEmployes: 1 },
  debug: [
    { cle: 'a.un', terme: 'poste', raison: 'sens', detail: 'aussi un poste de travail', avant: 'Le poste' },
    { cle: 'a.deux', terme: 'poste', raison: 'sens', detail: 'aussi un poste de travail', avant: 'Un poste' },
    { cle: 'a.un', terme: 'echeance', raison: 'genre', detail: '« sa échéance » : à reprendre', avant: 'sa échéance' },
  ],
  reglages: [{ key: 'rjsf.texte.accordZero', label: 'Accord du zéro', description: 'Singulier ou pluriel.', value: 'singulier', defaultValue: 'singulier', revision: 0, origin: 'défaut du code',
    choices: ['singulier', 'pluriel'], choiceLabels: { singulier: 'Singulier', pluriel: 'Pluriel' } }],
  textesDeLInterface: VOC.textesDeLInterface,
  contenusDesInterfaces: { interfaces: [{
    id: 'mon-projet-de-vie', label: 'Mon projet de vie', familles: ['Textes des écrans : Mon projet de vie'],
    propres: [{ cle: 'libelle.mpv.accueil', famille: 'Textes des écrans : Mon projet de vie', texte: 'Mon quotidien' }],
    textes: { key: 'rjsf.interface.mon-projet-de-vie.textes', label: 'Mon projet de vie : textes', description: null, value: [{ cle: 'meteo.cap.reste', texte: 'Il reste {reste}.' }], defaultValue: [], revision: 2, origin: 'administration' },
    mots: { key: 'rjsf.interface.mon-projet-de-vie.mots', label: 'Mon projet de vie : mots du dictionnaire', description: null, value: [], defaultValue: [], revision: 0, origin: 'défaut du code' },
  }] },
};
async function ouvrir(reglage: string, autres: Record<string, unknown> = {}) {
  const api = {
    calculsDeBase: vi.fn(async () => ({ period: { key: '2026-11', label: 'Novembre 2026' }, calculs: CALCULS, functions: [], references: [] })),
    controleEcrans: vi.fn(async () => CONTROLE),
    champsSaisis: vi.fn(async () => structuredClone(SAISIES)),
    sourcesDuContenu: vi.fn(async () => structuredClone(SOURCES)),
    metricPeriods: vi.fn(async () => ({ periods: [{ key: '2026-11', label: 'Novembre 2026' }] })),
    adminParameters: vi.fn(async () => [param('users.types', [{ key: 'individuel', label: 'Individuel' }]), param('bpm.verrouCycleSuivant', true, 'administration')]),
    adminParameter: vi.fn(async (key: string) => param(key, key === 'budget.centresStandards' ? [{ key: 'a', label: 'A', direction: 'charge' }] : [])),
    budgetCostCenters: vi.fn(async () => []),
    settingsJournal: vi.fn(async () => JOURNAL),
    settingsSnapshots: vi.fn(async () => ({ snapshots: [...POINTS] })),
    createSettingsSnapshot: vi.fn(async () => ({ written: true, snapshot: { id: 'rst_2' } })),
    exportSettings: vi.fn(async () => ({ format: 'rjs-forecast-reglages', version: 1, exportedAt: '2026-12-03T10:00:00Z', parameters: 79, values: {} })),
    importSettings: vi.fn(async () => ({ written: true, snapshot: { id: 'rst_3' }, parameters: 78, ignored: ['reglage.disparu'] })),
    restoreSettingsSnapshot: vi.fn(async () => ({ written: true, restored: ['format.pourcentage.decimales'], ignored: [], before: 'rst_3' })),
    deleteSettingsSnapshot: vi.fn(async () => ({ written: true, deleted: 'rst_1' })),
    vocabulaire: vi.fn(async () => structuredClone(VOC)),
    rjsfTexte: vi.fn(async () => structuredClone(RJSF)),
    ...autres,
  };
  const screen = await REGLAGES_LOADERS[reglage as PageReglagesSlug]();
  TestBed.configureTestingModule({
    imports: [ReglagesPage],
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: FigureLabels, useValue: { refresh: vi.fn(async () => undefined), of: (k: string) => NOMS_D_ORIGINE[k] ?? k } },
      { provide: NumberFormatsService, useValue: { load: vi.fn(async () => null), duSite: vi.fn(async () => null) } },
      { provide: SeuilsService, useValue: seuilsService },
      { provide: ListesSystemeService, useValue: listesService },
      { provide: ActivatedRoute, useValue: { data: of({ reglage, screen }), snapshot: { data: { reglage, screen } } } },
    ],
  });
  const fixture = TestBed.createComponent(ReglagesPage);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, api, root: fixture.nativeElement as HTMLElement };
}

describe('cadre des pages Réglages', () => {
  it('Calculs de base : bandeau, onglets, bande de chiffres, recherche dans la colonne d’outils', async () => {
    const { root, fixture } = await ouvrir('calculs');
    expect(root.querySelector('h1')?.textContent).toBe('Formules');
    expect(root.querySelector('.astra-part-band b')?.textContent).toBe('Réglages');
    // Calculs : une même notion découpée en parties numérotées, la partie ouverte marquée.
    const parties = [...root.querySelectorAll('.astra-calculs-decoupage li')];
    expect(parties.map((li) => li.querySelector('a')?.textContent?.trim())).toEqual(['1Formules', '2Champs calculés', '3Champs saisis', '4Contrôle des écrans']);
    expect(parties[0].classList.contains('is-current')).toBe(true);
    expect(root.querySelector('.astra-calculs-decoupage-titre')?.textContent).toContain('4 parties');
    const tabs = [...root.querySelectorAll('.astra-tabs a:not(.astra-tab-step)')];
    expect(tabs.map((a) => a.textContent?.trim())).toEqual(['Vue d’ensemble', 'Calculs ▾', 'Formules', 'Champs calculés', 'Champs saisis', 'Contrôle des écrans', 'Écriture ▾', 'Formats et listes', 'Vocabulaire', 'Textes des pages', 'Règles et paramètres ▾', 'Paramètres du site', 'Champs obligatoires', 'Contrôle ▾', 'Historique', 'État du site', 'Droits', 'RJSF TM ▾', 'RJSF TM', 'Sources du contenu', 'Textes et zones', 'Dictionnaire et termes', 'Contenus des interfaces', 'Génération de texte', 'Débug']);
    expect(tabs[2].getAttribute('aria-current')).toBe('page');
    // La flèche « précédente » mène à la Vue d’ensemble, première page de la section.
    expect(root.querySelector('.astra-tab-step:not(.is-off)')?.getAttribute('href')).toBe('/reglages/ensemble');
    const kpis = [...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim());
    expect(kpis).toEqual(['3', '1', '2', '1', '2', '1']);
    // Une ligne par calcul, sans fiche ouverte : la page reste courte.
    const lignes = () => [...root.querySelectorAll<HTMLTableRowElement>('.astra-calculs-table tbody tr[data-reglage]')];
    expect(lignes().map((r) => r.dataset['reglage'])).toEqual(['bpm.revenus', 'bpm.resultat', 'patrimoine.stock']);
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(0);
    expect(lignes()[1].textContent).toContain('Autres calculs');
    expect(lignes()[1].textContent).toContain('Réglé ici');
    expect(lignes()[2].textContent).toContain('Inconnu');
    const rail = root.querySelector('.astra-rail') as HTMLElement;
    expect(rail.querySelector('[data-mod="focus"]')?.textContent).toContain('1 calcul inconnu');
    const search = rail.querySelector('#calculs-recherche') as HTMLInputElement;
    search.value = 'epargne';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(lignes().length).toBe(1);
    expect(rail.textContent).toContain('1 sur 3 calculs affichés');
    // Un clic sur le nom ouvre la fiche du calcul sous sa ligne ; un second la ferme.
    const nom = lignes()[0].querySelector('button')!;
    nom.click();
    fixture.detectChanges();
    expect(nom.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelectorAll('.astra-calculs-fiche astra-calcul-de-base').length).toBe(1);
    (rail.querySelector('[data-mod="act"] button') as HTMLButtonElement).click();
    expect([...root.querySelectorAll<HTMLDetailsElement>('details.astra-calcul-where')].every((d) => d.open)).toBe(true);
    expect([...rail.querySelectorAll('[data-mod="go"] a')].map((a) => a.textContent)).not.toContain('Ancienne page Réglage du site');
  });

  it('Calculs › Champs calculés : le dictionnaire des champs, sa bande de chiffres, la recherche', async () => {
    const { root, fixture } = await ouvrir('calculs-champs');
    expect(root.querySelector('h1')?.textContent).toBe('Champs calculés');
    expect(root.querySelector('.astra-calculs-decoupage li.is-current a')?.textContent?.trim()).toBe('2Champs calculés');
    expect(root.querySelector('#dictionnaire-des-champs')?.textContent).toContain('(2)');
    const paye = root.querySelector('[data-champ="paidCents"]')!;
    expect(paye.getAttribute('data-reglage')).toBe('paidCents');
    expect(paye.textContent).toContain('Payé');
    expect(paye.textContent).toContain('Reprend bpm.charges');
    expect(paye.textContent).toContain('api/src/modules/bpm/life.mjs:154');
    expect(root.querySelector('[data-champ="amountCents"]')?.getAttribute('data-state')).toBe('warning');
    expect(root.querySelector('[data-champ="amountCents"]')?.textContent).toContain('Sans nom');
    expect(root.querySelector('table[aria-label="Dictionnaire des champs"] tbody tr')?.textContent).toContain('2 écrans');
    expect(root.querySelector('table[aria-label="Contrôle des écrans"]')).toBeNull();
    const search = root.querySelector('#champs-recherche') as HTMLInputElement;
    search.value = 'amount';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('table[aria-label="Dictionnaire des champs"] tbody tr').length).toBe(1);
  });

  it('Calculs › Champs saisis : entrées, nom partagé avec le champ calculé, description, valeurs, pages et blocs', async () => {
    const setParameter = vi.fn(async () => ({ parameter: { revision: 3 } }));
    const { root, fixture } = await ouvrir('calculs-saisis', { setParameter });
    expect(root.querySelector('h1')?.textContent).toBe('Champs saisis');
    expect(root.querySelector('.astra-calculs-decoupage li.is-current a')?.textContent?.trim()).toBe('3Champs saisis');
    expect(root.querySelector('.astra-kpi-main strong')?.textContent?.trim()).toBe('2');
    const montant = root.querySelector('[data-champ="amount"]')!;
    expect(montant.getAttribute('data-reglage')).toBe('amount');
    expect(montant.textContent).toContain('Source du champ calculé');
    expect(montant.querySelector('a')?.getAttribute('href')).toContain('/reglages/calculs-champs?cle=amountCents');
    expect(montant.textContent).toContain('Un montant en euros, avec centimes');
    expect(montant.textContent).toContain('1 contrôle du serveur');
    // Une page portée par deux blocs n'apparaît qu'une fois ; une adresse à paramètre n'est pas un lien.
    const pages = [...montant.querySelectorAll('.astra-saisie-pages li')];
    expect(pages.length).toBe(2);
    expect(pages[0].querySelector('a')?.getAttribute('href')).toBe('/bpm-astra');
    expect([...pages[0].querySelectorAll('small')].map((x) => x.textContent?.trim())).toEqual(['Bloc « Chercher »', 'Bloc « BpmState »']);
    expect(pages[1].textContent).toContain('/bpm-astra/projets/:id');
    expect(pages[1].querySelector('a')).toBeNull();
    expect(root.querySelector('[data-champ="note"]')?.getAttribute('data-state')).toBe('warning');
    expect(root.querySelector('[data-champ="note"]')?.textContent).toContain('Aucune page détectée');
    // Renommer l'entrée source d'un calcul écrit le nom du champ calculé (un seul nom).
    const form = montant.querySelector('form.astra-champ-nom') as HTMLFormElement;
    (form.querySelector('input') as HTMLInputElement).value = 'Somme';
    form.dispatchEvent(new Event('submit'));
    await flush();
    fixture.detectChanges();
    expect(setParameter).toHaveBeenCalledWith('metric-label.champ.amountCents', { value: 'Somme', expectedRevision: 2 });
    expect(montant.textContent).toContain('nom d’origine : Montant');
    const desc = root.querySelector('[data-champ="note"] form.astra-saisie-description') as HTMLFormElement;
    (desc.querySelector('textarea') as HTMLTextAreaElement).value = 'Un mot libre.';
    desc.dispatchEvent(new Event('submit'));
    await flush();
    fixture.detectChanges();
    expect(setParameter).toHaveBeenCalledWith('saisie-description.note', { value: 'Un mot libre.', expectedRevision: 0 });
    expect(root.querySelector('.astra-kpi[data-state="set"] strong')?.textContent?.trim()).toBe('2');
    const search = root.querySelector('#saisies-recherche') as HTMLInputElement;
    search.value = 'projet de vie';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect([...root.querySelectorAll('table[aria-label="Champs saisis"] tbody tr')].map((r) => r.getAttribute('data-champ'))).toEqual(['amount']);
  });

  it('RJSF TM › Sources du contenu : la chaîne source → réglage, les textes à trous et leurs valeurs, le filtre', async () => {
    const { root, fixture } = await ouvrir('rjsf-sources');
    expect(root.querySelector('h1')?.textContent).toBe('Sources du contenu');
    expect(root.querySelector('.astra-kpi-main strong')?.textContent?.trim()).toBe('4');
    const chaine = [...root.querySelectorAll('.astra-rjsf-sources-liste li')];
    expect(chaine.map((li) => li.getAttribute('data-source'))).toEqual(['statique', 'terme', 'calcule', 'ecran', 'format']);
    expect(chaine[2].querySelector('a')?.getAttribute('href')).toBe('/reglages/calculs');
    expect(chaine[2].textContent).toContain('Régler dans « Formules »');
    const reste = root.querySelector('[data-texte="meteo.cap.reste"]')!;
    expect(reste.getAttribute('data-reglage')).toBe('meteo.cap.reste');
    expect(reste.textContent).toContain('Format : montant');
    expect(reste.textContent).toContain('eur(reste)');
    expect(reste.textContent).toContain('api/src/modules/bpm/meteo.mjs:12');
    // Choisir une source ne garde que ses textes ; la rechoisir les rend tous.
    (chaine[3].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect([...root.querySelectorAll('table[aria-label="Sources des textes à trous"] tbody tr')].map((r) => r.getAttribute('data-texte'))).toEqual(['libelle.x.taches']);
    (chaine[3].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelectorAll('table[aria-label="Sources des textes à trous"] tbody tr').length).toBe(2);
    expect(textesFiltres(SOURCES.textes as never, 'eur(', '').map((t) => t.cle)).toEqual(['meteo.cap.reste']);
    expect(chiffresDesSources(null)).toEqual({ textes: 0, statiques: 0, avecValeurs: 0, termes: 0, ecran: 0 });
  });

  it('RJSF TM › Sources du contenu : une lecture impossible le dit sans casser la page', async () => {
    const { root } = await ouvrir('rjsf-sources', { sourcesDuContenu: vi.fn(async () => { throw new Error('absent'); }) });
    expect(root.textContent).toContain('Les sources du contenu n’ont pas pu être lues');
  });

  it('Calculs › Champs saisis : un champ figé se corrige par l’administration, avec un motif, et garde ses corrections', async () => {
    const compte = { userId: 'usr_1', label: 'Camille', recordId: 'pat_1', revision: 4, valeur: 12000, renseigne: true,
      corrections: [{ champ: 'amount', field: 'amountCents', ancienne: 10000, nouvelle: 12000, motif: 'Relevé', by: { id: 'usr_admin', label: 'Admin' }, at: '2026-12-01T10:00:00Z' }] };
    const champsFiges = vi.fn(async () => ({ champs: [{ champ: 'amount', kind: 'patrimoine', field: 'amountCents', type: 'money', users: [structuredClone(compte)] }] }));
    const corrigerChampFige = vi.fn(async () => ({ ...compte, champ: 'amount' }));
    const { root, fixture } = await ouvrir('calculs-saisis', { champsFiges, corrigerChampFige });
    const montant = root.querySelector('[data-champ="amount"]')!;
    expect(montant.querySelector('.astra-saisie-fige')?.textContent?.trim()).toBe('Champ figé');
    expect(root.querySelector('[data-champ="note"] .astra-saisie-fige')).toBeNull();
    const bloc = montant.querySelector('[data-fige="amount"]')!;
    expect(bloc.querySelector('summary')?.textContent).toContain('Corriger la valeur (1 comptes)');
    const form = bloc.querySelector('form[data-user="usr_1"]') as HTMLFormElement;
    expect(form.textContent).toContain('Camille');
    expect(form.textContent).toContain('Relevé');
    expect(form.querySelectorAll('.astra-saisie-corrections li').length).toBe(1);
    // Sans motif, rien n'est envoyé.
    (form.querySelector('input[name="valeur"]') as HTMLInputElement).value = '11000.5';
    form.dispatchEvent(new Event('submit'));
    await flush();
    expect(corrigerChampFige).not.toHaveBeenCalled();
    (form.querySelector('input[name="motif"]') as HTMLInputElement).value = 'Erreur de saisie';
    form.dispatchEvent(new Event('submit'));
    await flush();
    fixture.detectChanges();
    expect(corrigerChampFige).toHaveBeenCalledWith('amount', { userId: 'usr_1', valeur: 11000.5, motif: 'Erreur de saisie', expectedRevision: 4 });
    expect(champsFiges).toHaveBeenCalledTimes(2);
    expect(root.querySelector('[data-fige="amount"]')?.textContent).toContain('Correction enregistrée.');
  });

  it('Calculs › Champs saisis : une correction refusée le dit sur la ligne du compte', async () => {
    const compte = { userId: 'usr_1', label: 'Camille', recordId: 'pat_1', revision: 4, valeur: '2026-08-01', renseigne: true, corrections: [] };
    const champsFiges = vi.fn(async () => ({ champs: [{ champ: 'note', kind: 'patrimoine', field: 'note', type: 'date', users: [compte] }] }));
    const corrigerChampFige = vi.fn(async () => { throw new Error('Version dépassée'); });
    const { root, fixture } = await ouvrir('calculs-saisis', { champsFiges, corrigerChampFige });
    const form = root.querySelector('[data-fige="note"] form') as HTMLFormElement;
    expect((form.querySelector('input[name="valeur"]') as HTMLInputElement).type).toBe('date');
    (form.querySelector('input[name="motif"]') as HTMLInputElement).value = 'Date du relevé';
    form.dispatchEvent(new Event('submit'));
    await flush();
    fixture.detectChanges();
    expect(corrigerChampFige).toHaveBeenCalledWith('note', { userId: 'usr_1', valeur: '2026-08-01', motif: 'Date du relevé', expectedRevision: 4 });
    expect(form.querySelector('[role="alert"]')?.textContent).toContain('Version dépassée');
  });

  it('Calculs › Champs saisis : une lecture impossible le dit sans casser la page', async () => {
    const { root } = await ouvrir('calculs-saisis', { champsSaisis: vi.fn(async () => { throw new Error('absent'); }) });
    expect(root.textContent).toContain('Les champs saisis n’ont pas pu être lus');
    expect(saisiesFiltrees([], 'x')).toEqual([]);
    expect(chiffresDesSaisies(null, 0)).toEqual({ champs: 0, relies: 0, pages: 0, sansEcran: 0, regles: 0 });
  });

  it('Calculs › Contrôle des écrans : écran par écran, conformité en tête, recherche', async () => {
    const { root, fixture } = await ouvrir('calculs-ecrans');
    expect(root.querySelector('h1')?.textContent).toBe('Contrôle des écrans');
    expect(root.querySelector('.astra-kpi-main strong')?.textContent?.trim()).toMatch(/^87,5\s?%$/);
    const rows = [...root.querySelectorAll('table[aria-label="Contrôle des écrans"] tbody tr')];
    expect(rows.length).toBe(2);
    expect(rows[0].getAttribute('data-state')).toBe('warning');
    expect(rows[0].textContent).toContain('Bloc de « Projets de la vie »');
    expect(rows[0].querySelector('details')?.textContent).toContain('total()');
    expect(rows[1].textContent).toContain('sans format du site : r.completion');
    const search = root.querySelector('#ecrans-recherche') as HTMLInputElement;
    search.value = 'bilans';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('table[aria-label="Contrôle des écrans"] tbody tr').length).toBe(1);
  });

  it('Calculs › Contrôle des écrans : un relevé illisible le dit sans casser la page', async () => {
    const { root } = await ouvrir('calculs-ecrans', { controleEcrans: vi.fn(async () => { throw new Error('absent'); }) });
    expect(root.textContent).toContain('Le contrôle des écrans n’a pas pu être lu');
    expect(root.querySelector('#controle-ecrans')).toBeNull();
    expect(nomDeLEcran({ titre: 'Bloc de « libelle.navigation.ecrans.projets-finances »', composant: 'Bloc' })).toBe('Bloc de « Projets financés »');
    expect(nomDeLEcran({ titre: null, composant: 'BpmMeteoPage' })).toBe('BpmMeteoPage');
    expect(controleFiltre(null, 'x')).toEqual({ ecrans: [], champs: [] });
    expect(controleFiltre(CONTROLE, 'amount').champs.map((c) => c.champ)).toEqual(['amountCents']);
    expect(controleFiltre(CONTROLE, 'projets de la').ecrans.map((e) => e.composant)).toEqual(['BpmEnvelopeDialog']);
  });

  it('Paramètres du site : sa bande de chiffres et sa priorité', async () => {
    const { root } = await ouvrir('parametres');
    expect(root.querySelector('h1')?.textContent).toBe('Paramètres du site');
    expect([...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim())).toEqual(['2', '1', '1', '0']);
    expect(root.querySelector('.astra-rail [data-mod="focus"]')?.textContent).toContain('1 paramètre réglé ici');
    expect(root.querySelector('.astra-tab-step:not(.is-off)')).not.toBeNull();
  });

  it('Formats et listes : une page, deux colonnes, une bande de chiffres commune', async () => {
    const { root } = await ouvrir('formats');
    expect(root.querySelector('h1')?.textContent).toBe('Formats et listes');
    expect([...root.querySelectorAll('.astra-reglages-colonne-titre')].map((h) => h.textContent)).toEqual(['Formats des chiffres', 'Listes du site']);
    expect(root.querySelector('.astra-reglages-colonnes astra-formats')).not.toBeNull();
    expect(root.querySelector('.astra-reglages-colonnes astra-listes-standard')).not.toBeNull();
    expect([...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim()).slice(-4)).toEqual(['1', '0', '0', '2']);
    expect(root.querySelector('.astra-kpi-main small')?.textContent).toContain('1 liste');
    expect(root.querySelector('.astra-reglages-colonnes astra-listes-systeme')).not.toBeNull();
    expect(root.querySelector('.astra-rail [data-mod="focus"]')?.textContent).toContain('1 liste système réglée');
  });

  it('Listes système : chaque liste se lit sur une ligne, se modifie (libellé, ordre) et se reprend à l’origine', async () => {
    expect(deplacer([{ cle: 'a', libelle: 'A' }, { cle: 'b', libelle: 'B' }], 1, -1).map((x) => x.cle)).toEqual(['b', 'a']);
    expect(deplacer([{ cle: 'a', libelle: 'A' }], 0, -1).map((x) => x.cle)).toEqual(['a']);
    expect(LISTES_SYS.listes.map(estReglee)).toEqual([true, false]);
    expect(parFamille(LISTES_SYS.listes as never).map((g) => g.famille)).toEqual(['Projets et tâches', 'Budget et cycles']);
    expect(chiffresDesListesSysteme(LISTES_SYS as never)).toEqual({ total: 2, valeurs: 5, regles: 1, reglesLabels: ['Statuts des tâches'] });
    const setParameter = vi.fn(async () => ({}));
    const resetParameter = vi.fn(async () => ({}));
    const { root, fixture } = await ouvrir('formats', { setParameter, resetParameter });
    const cadences = root.querySelector('[data-liste="recurrences.cadence"]')!;
    expect(cadences.textContent).toContain('Ponctuelle · Mensuelle · Annuelle');
    expect(root.querySelector('[data-liste="taches.statut"]')?.textContent).toContain('Réglée');
    expect(root.querySelector('.astra-rail [data-mod="focus"]')?.textContent).toContain('Statuts des tâches');
    cadences.querySelector<HTMLButtonElement>('[aria-label="Modifier la liste Cadences"]')!.click();
    fixture.detectChanges();
    const input = root.querySelector<HTMLInputElement>('#liste-recurrences\\.cadence-monthly')!;
    input.value = 'Chaque mois';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[aria-label="Monter Chaque mois"]')!.click();
    fixture.detectChanges();
    expect(root.querySelector<HTMLButtonElement>('[aria-label="Monter Chaque mois"]')!.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-liste="recurrences.cadence"] .btn-primary')!.click();
    await fixture.whenStable();
    expect(setParameter).toHaveBeenCalledWith('liste.recurrences.cadence', { value: [{ cle: 'monthly', libelle: 'Chaque mois' }, { cle: 'once', libelle: 'Ponctuelle' }, { cle: 'yearly', libelle: 'Annuelle' }], expectedRevision: 0 });
    root.querySelector<HTMLButtonElement>('[aria-label="Modifier la liste Statuts des tâches"]')!.click();
    fixture.detectChanges();
    [...root.querySelectorAll<HTMLButtonElement>('[data-liste="taches.statut"] button')].find((b) => b.textContent?.includes('Reprendre l’origine'))!.click();
    await fixture.whenStable();
    expect(resetParameter).toHaveBeenCalledWith('liste.taches.statut', 1);
  });

  it('Paramètres du site : deux colonnes, la navigation résumée à droite', async () => {
    const { root } = await ouvrir('parametres', {
      adminParameters: vi.fn(async () => [param('users.types', [{ key: 'individuel', label: 'Individuel' }]), param('navigation.presentation', { version: 1, scopes: { site: { labels: { a: 'A', b: 'B' } }, 'module:bpm': {} } })]),
    });
    const colonnes = [...root.querySelectorAll('astra-parametres-du-site .astra-reglages-colonne')];
    expect(colonnes.length).toBe(2);
    expect(colonnes[0].textContent).toContain('Profils');
    expect(colonnes[1].textContent).toContain('2 portées réglées');
    expect(colonnes[1].textContent).toContain('2 libellés de page renommés');
    expect(colonnes[1].querySelector('button')).toBeNull();
  });

  it('Seuils et règles : les niveaux des jauges et les seuils entiers se règlent, puis le site les relit', async () => {
    expect(['calendrier.noyau', 'seuil.jauges', 'seuil.meteo.orage', 'users.types'].map(genreDuReglage)).toEqual(['calendrier', 'jauges', 'entier', 'users.types']);
    expect(erreurDesJauges({ mid: 50, high: 75, near: 90 })).toBeNull();
    expect(erreurDesJauges({ mid: 80, high: 75, near: 90 })).toContain('dépasser');
    expect(erreurDesJauges({ mid: 0, high: 75, near: 90 })).toContain('entre 1 et 100');
    const setParameter = vi.fn(async () => ({}));
    seuilsService.load.mockClear();
    const { root, fixture } = await ouvrir('parametres', {
      adminParameters: vi.fn(async () => [
        param('seuil.jauges', { mid: 50, high: 75, near: 90 }),
        { ...param('seuil.meteo.orage', 2), type: 'integer', unit: 'signaux', min: 1, max: 10 },
      ]),
      setParameter,
    });
    const colonnes = [...root.querySelectorAll('astra-parametres-du-site .astra-reglages-colonne')];
    expect(colonnes[0].textContent).toContain('Seuils et règles');
    expect(root.querySelectorAll('.astra-param-niveau').length).toBe(5);
    const haut = root.querySelector<HTMLInputElement>('#jauge-mid')!;
    haut.value = '80';
    haut.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('dépasser');
    haut.value = '40';
    haut.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const article = root.querySelector('[aria-label="seuil.jauges"]')!;
    (article.querySelector('.btn-primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(setParameter).toHaveBeenCalledWith('seuil.jauges', { value: { mid: 40, high: 75, near: 90 }, expectedRevision: 0 });
    expect(seuilsService.load).toHaveBeenCalled();
    expect(root.querySelector('#seuil-seuil\\.meteo\\.orage')?.getAttribute('max')).toBe('10');
    expect(root.textContent).toContain('De 1 à 10 signaux');
  });

  it('Couleurs des signaux : une couleur par signal ou celle d’origine, posée sur tout le site', async () => {
    expect(genreDuReglage('couleur.signaux')).toBe('couleurs');
    expect(feuilleDesCouleurs({ succes: '', attention: '', danger: '' })).toBe('');
    expect(feuilleDesCouleurs({ succes: '#0a7f5a', attention: 'rouge', danger: '' })).toBe(':root, :root * { --status-success: #0a7f5a !important; }');
    appliquerCouleurs({ couleurs: { succes: '', attention: '', danger: '#c0392b' } });
    expect(document.getElementById('couleurs-des-signaux')?.textContent).toContain('--status-danger: #c0392b');
    appliquerCouleurs({ couleurs: { succes: '', attention: '', danger: '' } });
    expect(document.getElementById('couleurs-des-signaux')).toBeNull();
    const setParameter = vi.fn(async () => ({}));
    seuilsService.load.mockClear();
    const { root, fixture } = await ouvrir('parametres', {
      adminParameters: vi.fn(async () => [param('couleur.signaux', { succes: '', attention: '', danger: '#c0392b' })]),
      setParameter,
    });
    expect(root.querySelectorAll('.astra-param-couleur').length).toBe(3);
    expect(root.querySelector<HTMLInputElement>('#couleur-succes')!.value).toBe('#087657');
    const succes = root.querySelector<HTMLInputElement>('#couleur-succes')!;
    succes.value = '#112233';
    succes.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    // Le danger réglé revient à sa couleur d'origine d'un clic.
    const danger = root.querySelector('.astra-param-couleur[data-signal="danger"]')!;
    (danger.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (root.querySelector('[aria-label="couleur.signaux"] .btn-primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(setParameter).toHaveBeenCalledWith('couleur.signaux', { value: { succes: '#112233', attention: '', danger: '' }, expectedRevision: 0 });
    expect(seuilsService.load).toHaveBeenCalled();
  });

  it('Couleurs des jauges, des sections et du calendrier : jetons de style et teintes de section déduites', async () => {
    expect(genreDuReglage('couleur.sections')).toBe('couleurs');
    expect(paletteDe('couleur.jauges')?.champs.map((c) => c.champ)).toEqual(['bas', 'moyen', 'haut', 'proche', 'depasse']);
    expect(paletteDe('inconnu')).toBeNull();
    expect(feuilleDuSite(null)).toBe('');
    const css = feuilleDuSite({ couleursJauges: { bas: '', moyen: '#123456', haut: '', proche: '', depasse: 'rouge' }, couleursCalendrier: { positif: '#00aa00', negatif: '', neutre: '' }, couleursSections: { quotidien: '', projets: '#2244aa', budget: '', patrimoine: '', cycles: '' } });
    expect(css).toContain('--cap-mid: #123456 !important; --cap-mid-ink: #123456 !important;');
    expect(css).toContain('--cal-state-positive: #00aa00 !important;');
    expect(css).not.toContain('rouge');
    expect(css).toContain("[data-section-tone='astra-projets'] { --astra-iris: #2244aa !important; }");
    expect(css).toContain("--astra-wash: color-mix(in srgb, #2244aa 10%, white) !important;");
    expect(css).toContain(".astra-nav-group[data-tone='astra-projets'] { --nav-part: #2244aa !important; }");
    expect(feuilleDUneSection('budget', '#6a46c4')).toContain(":not(.editorial-style)");
    const { root } = await ouvrir('parametres', {
      adminParameters: vi.fn(async () => [param('couleur.jauges', { bas: '', moyen: '', haut: '', proche: '#ff0000', depasse: '' }), param('couleur.sections', { quotidien: '', projets: '', budget: '', patrimoine: '', cycles: '' }), param('couleur.calendrier', { positif: '', negatif: '', neutre: '' })]),
    });
    expect(root.querySelectorAll('.astra-param-couleur').length).toBe(13);
    expect(root.querySelector<HTMLInputElement>('#couleur-proche')!.value).toBe('#ff0000');
    expect(root.querySelector<HTMLInputElement>('#couleur-projets')!.value).toBe('#2f5bd0');
    expect(root.querySelector('[aria-label="Couleurs du calendrier"]')).not.toBeNull();
  });
});

describe('Réglages › Historique', () => {
  it('range chaque réglage dans sa page et écrit les valeurs en clair', () => {
    expect(pageDuReglage('metric.bpm.revenus')).toBe('calculs');
    expect(pageDuReglage('metric-label.bpm.revenus')).toBe('calculs');
    expect(pageDuReglage('format.pourcentage.decimales')).toBe('formats');
    expect(pageDuReglage('liste.taches.statut')).toBe('listes');
    expect(pageDuReglage('budget.centresStandards')).toBe('listes');
    expect(pageDuReglage('calendrier.noyau')).toBe('parametres');
    expect(pageDuReglage('chub.champsObligatoires')).toBe('parametres');
    expect(pageDuReglage('users.inconnu')).toBe('autres');
    expect([true, false, 1.5, null, 'abc', [1, 2], [1], { a: 1 }].map(valeurLisible)).toEqual(['Oui', 'Non', '1,5', '—', 'abc', '2 éléments', '1 élément', 'Réglage composé']);
    expect(valeurLisible('x'.repeat(100)).length).toBe(80);
    const k = chiffresDeLHistorique(JOURNAL, POINTS as never);
    expect(k).toMatchObject({ changements: 3, reglages: 3, points: 1, manuels: 1, dernierReglage: 'Pourcentages' });
    expect(chiffresDeLHistorique(null, null)).toMatchObject({ changements: 0, points: 0, dernierChangement: '—', dernierPoint: null });
  });

  it('montre le journal filtrable, crée, restaure (après confirmation) et supprime un point', async () => {
    const { root, fixture, api } = await ouvrir('historique');
    expect(root.querySelector('h1')?.textContent).toBe('Historique');
    expect([...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim())[0]).toBe('3');
    expect(root.querySelectorAll('.astra-historique-table tbody tr').length).toBe(3);
    const rail = root.querySelector('.astra-rail') as HTMLElement;
    expect(rail.querySelector('[data-mod="focus"]')?.textContent).toContain('Réglages de décembre');
    const page = rail.querySelector('#historique-page') as HTMLSelectElement;
    page.value = 'calculs';
    page.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelectorAll('.astra-historique-table tbody tr').length).toBe(1);
    page.value = '';
    page.dispatchEvent(new Event('change'));
    const search = rail.querySelector('#historique-recherche') as HTMLInputElement;
    search.value = 'roosevelt';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('.astra-historique-table tbody tr').length).toBe(1);
    expect(rail.textContent).toContain('1 sur 3 changements affichés');
    // Créer un point.
    const nom = root.querySelector('#point-nom') as HTMLInputElement;
    nom.value = 'Avant essais';
    nom.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (root.querySelector('.astra-historique-new button[type="submit"]') as HTMLButtonElement).click();
    await flush(); await flush();
    fixture.detectChanges();
    expect(api.createSettingsSnapshot).toHaveBeenCalledWith({ label: 'Avant essais' });
    expect(root.querySelector('.astra-historique-info')?.textContent).toContain('Avant essais');
    // Un point qui garde aussi les préférences du profil.
    nom.value = 'Mon affichage';
    nom.dispatchEvent(new Event('input'));
    const prefs = root.querySelector('.astra-historique-prefs input') as HTMLInputElement;
    prefs.checked = true;
    prefs.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (root.querySelector('.astra-historique-new button[type="submit"]') as HTMLButtonElement).click();
    await flush(); await flush();
    fixture.detectChanges();
    expect(api.createSettingsSnapshot).toHaveBeenLastCalledWith({ label: 'Mon affichage', avecPreferences: true });
    expect(prefs.checked).toBe(false);
    // Restaurer : il faut confirmer.
    const point = root.querySelector('.astra-historique-point') as HTMLElement;
    const bouton = (label: string) => [...point.querySelectorAll('button')].find((b) => b.textContent?.includes(label)) as HTMLButtonElement;
    bouton('Restaurer ce point').click();
    fixture.detectChanges();
    expect(api.restoreSettingsSnapshot).not.toHaveBeenCalled();
    bouton('Confirmer : remettre 1').click();
    await flush(); await flush();
    fixture.detectChanges();
    expect(api.restoreSettingsSnapshot).toHaveBeenCalledWith('rst_1');
    expect(root.querySelector('.astra-historique-info')?.textContent).toContain('avant restauration');
    // Supprimer : confirmation aussi.
    const point2 = root.querySelector('.astra-historique-point') as HTMLElement;
    [...point2.querySelectorAll('button')].find((b) => b.textContent?.includes('Supprimer'))!.click();
    fixture.detectChanges();
    [...point2.querySelectorAll('button')].find((b) => b.textContent?.includes('Confirmer la suppression'))!.click();
    await flush(); await flush();
    expect(api.deleteSettingsSnapshot).toHaveBeenCalledWith('rst_1');
  });
});

describe('Réglages › Historique : journal complet, export et import', () => {
  it('lit tout le journal sur demande, exporte un fichier daté et importe un fichier comme point', async () => {
    expect(nomDuFichierExport('2026-12-03T10:00:00Z')).toBe('reglages-du-site-2026-12-03.json');
    const long = { ...(JOURNAL as object), total: 420 };
    const { root, fixture, api } = await ouvrir('historique', { settingsJournal: vi.fn(async () => long) });
    expect(api.settingsJournal).toHaveBeenCalledWith(JOURNAL_PREMIERE_LECTURE);
    const plus = [...root.querySelectorAll('.astra-historique-plus button')][0] as HTMLButtonElement;
    expect(root.querySelector('.astra-historique-plus')?.textContent).toContain('sur 420');
    plus.click();
    await flush(); await flush();
    expect(api.settingsJournal).toHaveBeenLastCalledWith(5000);
    // Export : un lien de téléchargement est cliqué.
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const rail = root.querySelector('.astra-rail') as HTMLElement;
    (rail.querySelector('[data-action="exporter"]') as HTMLButtonElement).click();
    await flush(); await flush();
    fixture.detectChanges();
    expect(api.exportSettings).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(root.querySelector('.astra-historique-info')?.textContent).toContain('reglages-du-site-2026-12-03.json');
    // Import : le fichier lu est envoyé tel quel, avec son nom.
    const input = rail.querySelector('#historique-import') as HTMLInputElement;
    const fichier = { format: 'rjs-forecast-reglages', version: 1, values: {} };
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'copie.json', text: async () => JSON.stringify(fichier) }] });
    input.dispatchEvent(new Event('change'));
    await flush(); await flush(); await flush();
    fixture.detectChanges();
    expect(api.importSettings).toHaveBeenCalledWith({ fichier, label: 'Import de « copie.json »' });
    expect(root.querySelector('.astra-historique-info')?.textContent).toContain('1 réglage que le site ne connaît plus');
    // Fichier illisible : message clair, rien n'est envoyé.
    (api.importSettings as ReturnType<typeof vi.fn>).mockClear();
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'x.json', text: async () => 'pas du json' }] });
    input.dispatchEvent(new Event('change'));
    await flush(); await flush(); await flush();
    fixture.detectChanges();
    expect(api.importSettings).not.toHaveBeenCalled();
    expect(root.querySelector('.astra-calcul-error')?.textContent).toContain('JSON lisible');
    click.mockRestore();
  });
});

describe('Réglages › Vocabulaire', () => {
  it('compte, range et filtre les mots et les verbes', () => {
    expect(chiffresDuVocabulaire(VOC as never)).toMatchObject({ mots: 2, familles: 2, refuses: 1, verbes: 2, ecartes: 2, textes: 2, textesModifies: 1, listes: 3, regles: 2, reglesLabels: ['Verbes des boutons', 'Textes de l’interface'] });
    expect(textesParFamille(VOC.textesDeLInterface.familles, VOC.textesDeLInterface.textes, 'constituer').map((f) => f.famille)).toEqual(['Météo : patrimoine']);
    expect(chiffresDuVocabulaire(null)).toMatchObject({ mots: 0, regles: 0 });
    expect(motsParFamille(VOC.familles, VOC.mots, '').map((f) => f.mots.length)).toEqual([1, 1]);
    expect(motsParFamille(VOC.familles, VOC.mots, 'COUT').map((f) => f.famille)).toEqual(['Les dépenses et les postes']);
    expect(verbesFiltres(VOC.verbes, 'consulter').map((x) => x.v.verbe)).toEqual(['Ouvrir']);
    expect(listeSaisie(' a, b ,, c ')).toEqual(['a', 'b', 'c']);
  });

  it('montre les mots à gauche et les verbes à droite, enregistre une définition et un mot créé', async () => {
    const setParameter = vi.fn(async () => ({}));
    const { root, fixture, api } = await ouvrir('vocabulaire', { setParameter });
    expect(root.querySelector('h1')?.textContent).toBe('Vocabulaire');
    const colonnes = [...root.querySelectorAll('astra-reglages-vocabulaire .astra-reglages-colonne')];
    expect(colonnes.length).toBe(2);
    expect(colonnes[0].querySelector('[data-mot="Poste"]')).not.toBeNull();
    expect(colonnes[1].querySelector('[data-verbe="Ouvrir"]')).not.toBeNull();
    // Deux familles : la première à gauche, la seconde à droite au-dessus des verbes.
    expect(colonnes[1].querySelector('[data-mot]')).toBeNull();
    expect(root.querySelector('[aria-label="Définition de Poste"]')).toBeNull();
    expect(colonnes[0].querySelector('[data-mot="Poste"] s')?.textContent).toBe('centre de coût');
    // La clé générique figée (TS_…) est montrée à côté de la valeur réglable.
    expect(colonnes[0].querySelector('[data-mot="Poste"] .astra-vocabulaire-cle')?.textContent?.trim()).toBe('Clé générique : TS_Poste');
    root.querySelector<HTMLButtonElement>('[aria-label="Modifier Poste"]')!.click();
    fixture.detectChanges();
    const def = root.querySelector<HTMLTextAreaElement>('[aria-label="Définition de Poste"]')!;
    def.value = 'Le seul mot du rangement.';
    def.dispatchEvent(new Event('input'));
    const nouveau = root.querySelector<HTMLInputElement>('#nouveau-mot')!;
    nouveau.value = 'Enveloppe';
    nouveau.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Créer le mot'))!.click();
    fixture.detectChanges();
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Enregistrer les mots'))!.click();
    await fixture.whenStable();
    const [key, body] = setParameter.mock.calls[0] as unknown as [string, { value: { mot: string; definition: string }[]; expectedRevision: number }];
    expect(key).toBe('vocabulaire.mots');
    expect(body.expectedRevision).toBe(0);
    expect(body.value.map((m) => m.mot)).toEqual(['Cycle', 'Poste', 'Enveloppe']);
    expect(body.value[1].definition).toBe('Le seul mot du rangement.');
    expect((api as { vocabulaire: ReturnType<typeof vi.fn> }).vocabulaire).toHaveBeenCalledTimes(2);
    // Les verbes réglés peuvent reprendre leur valeur d'origine.
    expect([...root.querySelectorAll('button')].some((b) => b.textContent?.includes('Reprendre les verbes d’origine'))).toBe(true);
  });

  it('renvoie le réglage des textes de l’interface vers RJSF Texte Management', async () => {
    const { root } = await ouvrir('vocabulaire');
    expect(root.querySelector('.astra-reglages-textes')).toBeNull();
    expect(root.querySelector('.astra-vocabulaire-vers-textes a')?.getAttribute('href')).toBe('/reglages/textes');
  });
});

describe('Réglages › RJSF Texte Management', () => {
  it('compte les textes, les phrases à trous, les termes et les situations', () => {
    expect(chiffresDuTexte(RJSF as never)).toMatchObject({ textes: 2, modifies: 1, aTrous: 1, accords: 1, termes: 2, termesEmployes: 1, situations: 1, cas: 3, reglables: 1, enDur: 1 });
    expect(chiffresDuTexte(null)).toMatchObject({ textes: 0, situations: 0 });
    expect(ESSAI_D_ORIGINE).toContain('{terme:TS_Poste|#nombre}');
  });

  it('range la page parmi les fonctionnalités transverses, compose l’essai et montre dictionnaire et situations', async () => {
    const { root, fixture } = await ouvrir('textes');
    expect(root.querySelector('h1')?.textContent).toBe('RJSF TM');
    // Les textes des pages sont sous l'onglet Écriture, en liste verticale.
    expect([...root.querySelectorAll('.astra-tab-sous a')].map((a) => a.textContent?.trim())).toContain('Textes des pages');
    expect(root.querySelector('.astra-tabs-categorie')?.textContent).toBe('Fonctionnalités transverses');
    // L'essai est composé par le moteur commun au serveur : accord, terme accordé, article selon le genre.
    expect(root.querySelector('.astra-rjsf-rendu')?.textContent).toContain('3 postes sans plafond. L’échéance suivante attend un accord.');
    const nombre = root.querySelector<HTMLInputElement>('#rjsf-nombre')!;
    nombre.value = '1';
    nombre.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelector('.astra-rjsf-rendu')?.textContent).toContain('1 poste sans plafond.');
    // Le chemin d'une phrase en cinq étapes, et un lien vers chaque sous-page.
    expect(root.querySelectorAll('.astra-rjsf-etapes li').length).toBe(5);
    expect([...root.querySelectorAll('.astra-rjsf-sous-pages a')].map((a) => a.getAttribute('href'))).toEqual(
      ['/reglages/rjsf-sources', '/reglages/rjsf-zones', '/reglages/rjsf-termes', '/reglages/rjsf-interfaces', '/reglages/rjsf-generation', '/reglages/rjsf-debug']);
    // Suivre une phrase : sa clé, son texte réglé et d'origine, ses trous, la phrase écrite.
    const suivre = root.querySelector<HTMLInputElement>('#rjsf-suivre-recherche')!;
    suivre.value = 'meteo.cap.reste';
    suivre.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const chemin = root.querySelector('.astra-rjsf-chemin')!;
    expect(chemin.getAttribute('data-cle')).toBe('meteo.cap.reste');
    expect(chemin.textContent).toContain('{reste} restent à constituer.');
    expect(chemin.textContent).toContain('{reste}');
    suivre.value = 'introuvable-xyz';
    suivre.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelector('.astra-rjsf-chemin')).toBeNull();
    expect(root.textContent).toContain('Aucun texte ne correspond.');
  });

  it('Dictionnaire et termes : les formes de chaque terme, ses phrases et le lien vers Vocabulaire', async () => {
    const { root, fixture } = await ouvrir('rjsf-termes');
    expect(root.querySelector('h1')?.textContent).toBe('Dictionnaire et termes');
    const lignes = [...root.querySelectorAll('.astra-rjsf-termes tbody tr[data-terme]')];
    expect(lignes.map((l) => l.getAttribute('data-terme'))).toEqual(['echeance', 'poste']);
    expect(lignes[0].textContent).toContain('l’échéance');
    (lignes[0].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const fiche = root.querySelector('.astra-calculs-fiche')!;
    expect(fiche.querySelector('a[href*="vocabulaire"]')?.getAttribute('href')).toBe('/reglages/vocabulaire?cle=echeance');
  });

  it('Génération de texte : le processus en cinq étapes et les situations par famille', async () => {
    expect(chiffresDeLaGeneration(RJSF as never)).toMatchObject({ situations: 1, familles: 1, cas: 3, reglables: 1, enDur: 1, seuils: 0 });
    expect(dependDUnSeuil({ quand: 'Le solde est sous le budget (seuil réglé).' })).toBe(true);
    expect(situationsParFamille(RJSF.situations as never, '', true).length).toBe(1);
    expect(situationsParFamille(RJSF.situations as never, 'Autre', false)).toEqual([]);
    const { root } = await ouvrir('rjsf-generation');
    expect(root.querySelectorAll('.astra-rjsf-etapes li').length).toBe(5);
    const situation = root.querySelector('[data-situation="sante.projets"]')!;
    expect(situation.querySelector('summary')?.textContent).toContain('3 cas, dont 1 phrase écrite dans le code');
    expect(situation.querySelectorAll('.astra-rjsf-en-dur').length).toBe(1);
    expect(situation.querySelector('a[href*="contenus"]')?.getAttribute('href')).toBe('/reglages/contenus?cle=message.sante.projets.decisions');
  });

  it('Textes et zones : une ligne par zone, sa nature et ses pages', async () => {
    expect(natureDuTexte('libelle.bpm.x')).toBe('ecran');
    expect(natureDuTexte('message.sante.x')).toBe('message');
    expect(natureDuTexte('autre.x')).toBe('autre');
    const { root, fixture } = await ouvrir('rjsf-zones');
    expect(root.querySelector('h1')?.textContent).toBe('Textes et zones');
    const zones = [...root.querySelectorAll('.astra-rjsf-zones tbody tr[data-zone]')];
    expect(zones.length).toBeGreaterThan(0);
    (zones[0].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(root.querySelector('.astra-calculs-fiche a[href="/reglages/contenus"]')).not.toBeNull();
  });

  it('Contenus des interfaces : le fork montre tout le standard, garde ses différences et les enregistre', async () => {
    const setParameter = vi.fn(async () => ({}));
    const { root, fixture } = await ouvrir('rjsf-interfaces', { setParameter });
    expect(root.querySelector('h1')?.textContent).toBe('Contenus des interfaces');
    const lignes = [...root.querySelectorAll<HTMLTableRowElement>('.astra-rjsf-interfaces tbody tr')];
    expect(lignes.map((l) => [l.dataset['reglage'], l.dataset['etat']])).toEqual([
      ['libelle.mpv.accueil', 'propre'], ['meteo.regle.soleil', 'herite'], ['meteo.cap.reste', 'reecrit']]);
    // Un texte réécrit revient au standard ; un texte hérité réécrit devient une différence.
    (lignes[2].querySelector('button') as HTMLButtonElement).click();
    const zone = lignes[1].querySelector('textarea')!;
    zone.value = 'Tout est en règle.';
    zone.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Enregistrer le fork'))!.click();
    await fixture.whenStable();
    expect(setParameter).toHaveBeenCalledWith('rjsf.interface.mon-projet-de-vie.textes', { value: [{ cle: 'meteo.regle.soleil', texte: 'Tout est en règle.' }], expectedRevision: 2 });
    // Les mots du dictionnaire : chaque terme standard, hérité.
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Mots du dictionnaire')!.click();
    fixture.detectChanges();
    expect([...root.querySelectorAll<HTMLTableRowElement>('.astra-rjsf-interfaces tbody tr')].map((l) => l.dataset['etat'])).toEqual(['herite', 'herite']);
  });

  it('range les ambiguïtés de la section Débug par raison puis par terme', async () => {
    const groupes = debugParRaison(RJSF.debug as never, { poste: 'Poste', echeance: 'Échéance' });
    expect(groupes.map((g) => [g.raison, g.total, g.termes.map((t) => t.mot)])).toEqual([['genre', 1, ['Échéance']], ['sens', 2, ['Poste']]]);
    expect(debugParRaison([], {})).toEqual([]);
    const { root } = await ouvrir('rjsf-debug');
    expect(root.querySelector('h1')?.textContent).toBe('Débug');
    const debug = root.querySelector('.astra-rjsf-debug')!;
    expect(debug.querySelector('h2')?.textContent).toBe('Débug');
    expect([...debug.querySelectorAll('[data-raison]')].map((h) => h.getAttribute('data-raison'))).toEqual(['genre', 'sens']);
    expect(debug.querySelector('[data-debug-terme="poste"] summary')?.textContent).toContain('2 emplois');
  });

  it('enregistre l’accord du zéro et recharge les textes du site', async () => {
    const setParameter = vi.fn(async () => ({}));
    const { root, fixture } = await ouvrir('textes', { setParameter });
    const select = root.querySelector<HTMLSelectElement>('#rjsf-rjsf\\.texte\\.accordZero')!;
    select.value = 'pluriel';
    select.dispatchEvent(new Event('change'));
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Enregistrer le réglage'))!.click();
    await fixture.whenStable();
    expect(setParameter).toHaveBeenCalledWith('rjsf.texte.accordZero', { value: 'pluriel', expectedRevision: 0 });
  });

  it('Content Management : range les contenus par bloc, règle un texte et montre son texte d’origine', async () => {
    expect(blocDuContenu({ cle: 'libelle.budget.mouvements.plafond', famille: 'x' })).toBe('Écran budget › mouvements');
    expect(blocDuContenu({ cle: 'meteo.cap.reste', famille: 'Météo : patrimoine' })).toBe('Météo : patrimoine');
    const setParameter = vi.fn(async () => ({}));
    const { root, fixture } = await ouvrir('contenus', { setParameter });
    expect(root.querySelector('h1')?.textContent).toBe('Textes des pages');
    const section = root.querySelector('.astra-reglages-textes')!;
    expect(section.querySelector('#titre-contenus')?.textContent).toBe('Textes de l’interface');
    // Les familles sont repliées : leurs textes ne s'affichent qu'une fois dépliées.
    expect(section.querySelector('[data-texte]')).toBeNull();
    for (const d of section.querySelectorAll<HTMLDetailsElement>('details.astra-textes-famille')) {
      d.open = true;
      d.dispatchEvent(new Event('toggle'));
    }
    fixture.detectChanges();
    expect(section.querySelector('[data-texte="meteo.cap.reste"] .astra-vocabulaire-refus')?.textContent).toContain('{reste} restent à constituer.');
    expect(section.querySelector('[data-texte="meteo.regle.soleil"] .astra-vocabulaire-refus')).toBeNull();
    const zone = section.querySelector<HTMLTextAreaElement>('[aria-label="Texte meteo.regle.soleil"]')!;
    zone.value = 'Rien à signaler.';
    zone.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    [...section.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Enregistrer les textes'))!.click();
    await fixture.whenStable();
    const [key, body] = setParameter.mock.calls[0] as unknown as [string, { value: { cle: string; texte: string }[]; expectedRevision: number }];
    expect(key).toBe('vocabulaire.textes');
    expect(body.expectedRevision).toBe(4);
    expect(body.value).toEqual([{ cle: 'meteo.regle.soleil', texte: 'Rien à signaler.' }, { cle: 'meteo.cap.reste', texte: 'Encore {reste} à constituer.' }]);
    expect([...section.querySelectorAll('button')].some((b) => b.textContent?.includes('Reprendre les textes d’origine'))).toBe(true);
  });

  it('Textes des pages : range les textes sous chaque page du site, un texte partagé reste le même partout', async () => {
    const pageDe = (url: string, label: string, section: string | null, textes: string[]) =>
      ({ url, label, section, application: false, ecran: null, source: null, composants: [], reglages: { calculs: [], textes, termes: [], formats: [], listes: [], seuils: [], parametres: [] }, totaux: {} });
    const carte = {
      familles: [], reglages: {}, pagesSansEcran: [], composantsHorsPages: [], totaux: { pages: 3 },
      pages: [
        pageDe('/reglages/textes', 'RJSF TM', 'reglages', ['meteo.cap.reste']),
        pageDe('/bpm-astra/meteo', 'Météo', 'cycles', ['meteo.regle.soleil', 'meteo.cap.reste']),
        pageDe('/bpm-astra/projets/:id', 'Fiche du projet', 'projets', ['meteo.cap.reste']),
      ],
    } as unknown as CarteDesReglages;
    const textes = VOC.textesDeLInterface.textes;
    const groupes = pagesDeContenu(textes, carte, '');
    expect(groupes.map((g) => [g.titre, g.url, g.contenus.length])).toEqual([['Météo', '/bpm-astra/meteo', 2], ['Fiche du projet', null, 1], ['RJSF TM', '/reglages/textes', 1]]);
    expect(groupes[2].section).toBe('Réglages');
    expect(pagesDeContenu([...textes, { ...textes[0], cle: 'message.x' }], carte, '').at(-1)).toMatchObject({ id: SANS_PAGE, contenus: [{ cle: 'message.x' }] });
    expect(pagesDeContenu(textes, carte, 'constituer').map((g) => g.contenus.map((x) => x.cle))).toEqual([['meteo.cap.reste'], ['meteo.cap.reste'], ['meteo.cap.reste']]);
    expect(pagesDeContenu(textes, null, '')).toMatchObject([{ id: SANS_PAGE }]);

    const { root, fixture } = await ouvrir('contenus', { carteDesReglages: vi.fn(async () => carte) });
    for (let i = 0; i < 2; i++) { fixture.detectChanges(); await fixture.whenStable(); }
    const titres = () => [...root.querySelectorAll('details.astra-textes-famille h3')].map((h) => h.firstChild?.textContent?.trim());
    expect(titres()).toEqual(['Météo', 'Fiche du projet', 'RJSF TM']);
    expect(root.querySelector('details[data-bloc="/bpm-astra/meteo"] .astra-contenus-ouvrir a')?.getAttribute('href')).toBe('/bpm-astra/meteo?reperes=textes');
    for (const d of root.querySelectorAll<HTMLDetailsElement>('details.astra-textes-famille')) { d.open = true; d.dispatchEvent(new Event('toggle')); }
    fixture.detectChanges();
    const zones = () => [...root.querySelectorAll<HTMLTextAreaElement>('[aria-label="Texte meteo.cap.reste"]')];
    expect(zones().length).toBe(3);
    zones()[0].value = 'Il reste {reste}.';
    zones()[0].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(zones().map((z) => z.value)).toEqual(['Il reste {reste}.', 'Il reste {reste}.', 'Il reste {reste}.']);
    // Rangement par bloc du fichier : les familles du catalogue reviennent.
    root.querySelector<HTMLInputElement>('input[name="contenus-rangement"][value="bloc"]')!.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titres()).toEqual(['Météo : règle du temps', 'Météo : patrimoine']);
  });

  it('Historique : chaque réglage du journal mène à sa page, et à sa fiche quand la page sait la viser', () => {
    expect(adresseDuReglage('metric-label.bpm.revenus')).toEqual({ url: '/reglages/calculs', cle: 'bpm.revenus' });
    expect(adresseDuReglage('calcul-source.bpm.x')).toEqual({ url: '/reglages/calculs', cle: 'bpm.x' });
    expect(adresseDuReglage('metric-label.champ.paidCents')).toEqual({ url: '/reglages/calculs-champs', cle: 'paidCents' });
    expect(adresseDuReglage('saisie-description.note')).toEqual({ url: '/reglages/calculs-saisis', cle: 'note' });
    expect(adresseDuReglage('saisie-label.note')).toEqual({ url: '/reglages/calculs-saisis', cle: 'note' });
    expect(adresseDuReglage('liste.taches.statut')).toEqual({ url: '/reglages/formats', cle: 'liste.taches.statut' });
    expect(adresseDuReglage('chub.champsObligatoires')).toEqual({ url: '/reglages/champs-obligatoires', cle: null });
    expect(adresseDuReglage('vocabulaire.textes')).toEqual({ url: '/reglages/contenus', cle: null });
    expect(adresseDuReglage('rjsf.texte.accordZero')).toEqual({ url: '/reglages/textes', cle: null });
    expect(adresseDuReglage('reglage.inconnu')).toBeNull();
    expect(adresseDuReglage('financement.allowZeroAllocation', 'financement')).toEqual({ url: '/admin/Financement', cle: null });
    expect(adresseDuReglage('app:famille/financement/financement.allowZeroAllocation', 'financement')).toEqual({ url: '/admin/Financement', cle: null });
  });
});
