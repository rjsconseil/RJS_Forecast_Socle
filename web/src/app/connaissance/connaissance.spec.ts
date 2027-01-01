import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SuiteEcran } from '../suite-cadre/essais/suite-ecran';
import { SuiteRelais } from '../suite-cadre/tampon/suite-relais';
import { ConnaissanceAcces } from './tampon/connaissance.acces';
import { ConnaissanceStore } from './tampon/connaissance.store';
import type { KbArticleRow, KbSpaceRow } from './tampon/connaissance.types';
import { ConnaissanceArticlesPage } from './vues/connaissance-articles.page';
import { ConnaissanceEspaceDetailPage } from './vues/connaissance-espace-detail.page';
import { ConnaissanceEspacesPage } from './vues/connaissance-espaces.page';

const ESPACE_MOCK: KbSpaceRow = {
  id: 'kbs_1',
  revision: 1,
  code: 'ESP-01',
  slug: 'exploitation-runbooks',
  title: 'Exploitation & Runbooks',
  description: 'Procédures opérationnelles et reprises.',
  tone: 'quotidien',
  status: 'actif',
  homeArticleId: 'kba_1',
  tags: ['exploitation'],
  articlesTotal: 1,
  articlesPublies: 1,
  articlesBrouillons: 0,
};

const ARTICLE_MOCK: KbArticleRow = {
  id: 'kba_1',
  revision: 2,
  spaceId: 'kbs_1',
  code: 'KB-001',
  title: 'Procédure reprise PG17',
  category: 'runbook',
  status: 'publie',
  summary: 'Étapes de bascule et contrôle d’intégrité.',
  content: '## Étapes\n- Contrôler les verrous',
  tags: ['pg17'],
  sourceTicketId: 'tck_1',
  sourceTicketCode: 'TCK-001',
  publishedAt: '2026-12-28T09:00:00Z',
};

function creerAccesMock() {
  return {
    listerEspaces: vi.fn().mockResolvedValue({ items: [ESPACE_MOCK], articlesSansEspace: 0, totalArticles: 1 }),
    detailEspace: vi.fn().mockResolvedValue({ space: ESPACE_MOCK, articles: [ARTICLE_MOCK], homeArticle: ARTICLE_MOCK }),
    creerEspace: vi.fn().mockResolvedValue({ spaceId: 'kbs_2', space: { ...ESPACE_MOCK, id: 'kbs_2', code: 'ESP-02', title: 'Architecture' } }),
    modifierEspace: vi.fn().mockResolvedValue({ space: { ...ESPACE_MOCK, revision: 2 } }),
    listerArticles: vi.fn().mockResolvedValue({ items: [ARTICLE_MOCK] }),
    detailArticle: vi.fn().mockResolvedValue({
      article: ARTICLE_MOCK,
      revisionsCount: 1,
      space: ESPACE_MOCK,
      sourceTicket: { id: 'tck_1', code: 'TCK-001', title: 'Pic latence', status: 'resolu' },
    }),
    creerArticle: vi.fn().mockResolvedValue({ kbArticleId: 'kba_2', article: { ...ARTICLE_MOCK, id: 'kba_2', code: 'KB-002' } }),
    modifierArticle: vi.fn().mockResolvedValue({ article: { ...ARTICLE_MOCK, revision: 3 }, archivedRevisionId: 'kbr_2', archivedRevisionNumber: 2 }),
    listerRevisions: vi.fn().mockResolvedValue({
      articleId: 'kba_1',
      code: 'KB-001',
      currentRevision: 2,
      total: 1,
      items: [{
        id: 'kbr_1',
        articleId: 'kba_1',
        revisionNumber: 1,
        title: 'Procédure reprise PG17',
        summary: 'Synthèse initiale',
        content: '## Étapes\n- Version 1',
        category: 'runbook',
        status: 'publie',
        tags: ['pg17'],
        author: 'ops@rjs.local',
        changeNote: 'Ajout contrôle verrous',
        capturedAt: '2026-12-27T09:00:00Z',
      }],
    }),
    comparerRevisions: vi.fn().mockResolvedValue({
      articleId: 'kba_1',
      code: 'KB-001',
      from: { id: 'kbr_1', label: 'Révision #1', title: 'Procédure reprise PG17' },
      to: { id: 'current', label: 'Actuelle (rev 2)', title: 'Procédure reprise PG17' },
      titleChanged: false,
      summaryChanged: false,
      stats: { ajoutes: 1, supprimes: 1, inchanges: 1 },
      lignes: [
        { type: 'context', text: '## Étapes' },
        { type: 'remove', text: '- Version 1' },
        { type: 'add', text: '- Contrôler les verrous' },
      ],
    }),
    restaurerRevision: vi.fn().mockResolvedValue({ article: { ...ARTICLE_MOCK, revision: 3 }, restoredFromNumber: 1 }),
    rechercherArticles: vi.fn().mockResolvedValue({ query: 'verrous', mode: 'sql_tsvector', items: [ARTICLE_MOCK] }),
    exporterArticles: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-kb/1.0', exportedAt: '2026-12-28T09:00:00Z', total: 1, spaces: [ESPACE_MOCK], articles: [ARTICLE_MOCK] }),
  };
}

async function ouvrir<T>(composant: new () => T, paramId?: string) {
  const acces = creerAccesMock();
  const relais = { rechercher: vi.fn().mockResolvedValue([]), signaler: vi.fn().mockResolvedValue({ ticket: { code: 'TCK-1' } }) };
  TestBed.configureTestingModule({
    imports: [composant],
    providers: [
      provideRouter([]),
      ConnaissanceStore,
      { provide: ConnaissanceAcces, useValue: acces },
      { provide: SuiteRelais, useValue: relais },
    ],
  });
  const store = TestBed.inject(ConnaissanceStore);
  await store.chargerTout();
  const fixture = TestBed.createComponent(composant);
  if (paramId && composant === (ConnaissanceEspaceDetailPage as unknown)) {
    await (fixture.componentInstance as unknown as { charger(id: string): Promise<void> }).charger(paramId);
  }
  const ecran = new SuiteEcran(fixture);
  await ecran.pret();
  return { acces, store, ecran };
}

describe('Connaissance Forecast · espaces wiki et articles révisés', () => {
  it('liste les petits sites (espaces wiki) et permet d’en créer un nouveau', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceEspacesPage);
    expect(ecran.texte).toContain('Exploitation & Runbooks');
    await ecran.appuyer('libelle.connaissance.btn.creer-espace');
    await ecran.remplir('esp-title', 'Architecture & ADR');
    await ecran.remplir('esp-desc', 'Décisions structurantes de la suite.');
    await ecran.enregistrer();
    expect(acces.creerEspace).toHaveBeenCalledWith(expect.objectContaining({ title: 'Architecture & ADR' }));
  });

  it('un petit site d’espace affiche son sommaire, sa page d’accueil Markdown et crée un article sur place', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceEspaceDetailPage, 'kbs_1');
    expect(ecran.texte).toContain('Exploitation & Runbooks');
    expect(ecran.tous('rjs-suite-markdown-view')).toHaveLength(1);
    await ecran.appuyer('libelle.connaissance.btn.creer-article-espace');
    await ecran.remplir('espart-title', 'Guide sauvegarde');
    await ecran.remplir('espart-sum', 'Résumé sauvegarde');
    await ecran.remplir('espart-body', '## Sauvegarde');
    await ecran.enregistrer();
    expect(acces.creerArticle).toHaveBeenCalledWith(expect.objectContaining({ spaceId: 'kbs_1', title: 'Guide sauvegarde' }));
  });

  it('lit un article, affiche son historique de révisions, compare deux versions et restaure', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceArticlesPage);
    await ecran.ouvrir('.suite-row-click');
    expect(ecran.tous('rjs-suite-markdown-view')).toHaveLength(1);
    expect(acces.listerRevisions).toHaveBeenCalledWith('kba_1');
    await ecran.appuyer('libelle.connaissance.btn.comparer');
    expect(acces.comparerRevisions).toHaveBeenCalledWith('kba_1', 'kbr_1', 'current');
    await ecran.appuyer('libelle.connaissance.btn.restaurer');
    expect(acces.restaurerRevision).toHaveBeenCalledWith('kba_1', 2, 'kbr_1');
  });

  it('cherche en plein texte SQL et exporte la base de connaissance en JSON', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceArticlesPage);
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:connaissance');
    URL.revokeObjectURL = vi.fn();
    try {
      await ecran.chercher('verrous');
      await ecran.appuyer('libelle.connaissance.btn.chercher-sql');
      await ecran.appuyer('libelle.connaissance.btn.exporter');
      expect(acces.rechercherArticles).toHaveBeenCalledWith(expect.objectContaining({ q: 'verrous' }));
      expect(acces.exporterArticles).toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalled();
    } finally {
      Object.assign(URL, { createObjectURL, revokeObjectURL });
    }
  });

  it('modifie un espace existant, le cherche, et ouvre la création demandée par le menu « Nouveau »', async () => {
    const { acces, store, ecran } = await ouvrir(ConnaissanceEspacesPage);
    await ecran.appuyer('libelle.connaissance.btn.editer-espace');
    await ecran.remplir('esp-title', 'Runbooks');
    await ecran.enregistrer();
    expect(acces.modifierEspace).toHaveBeenCalledWith('kbs_1', 1, expect.objectContaining({ title: 'Runbooks', status: 'actif', tags: ['exploitation'] }));
    await ecran.chercher('introuvable');
    expect(ecran.tous('.suite-card')).toHaveLength(0);
    store.demandeCreation.set('espace');
    await ecran.pret();
    expect(store.demandeCreation()).toBeNull();
    expect(ecran.tiroir).not.toBeNull();
  });

  it('crée un article, puis archive et modifie celui qui est ouvert', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceArticlesPage);
    await ecran.appuyer('libelle.connaissance.btn.creer-article');
    await ecran.remplir('art-title', 'Guide');
    await ecran.remplir('art-sum', 'Résumé');
    await ecran.remplir('art-body', '## Corps');
    await ecran.enregistrer();
    expect(acces.creerArticle).toHaveBeenCalledWith(expect.objectContaining({ title: 'Guide', spaceId: null }));
    await ecran.ouvrir('.suite-row-click');
    await ecran.appuyer('libelle.connaissance.btn.archiver');
    expect(acces.modifierArticle).toHaveBeenCalledWith('kba_1', 2, { status: 'archive' });
    await ecran.appuyer('libelle.commun.modifier');
    await ecran.remplir('art-note', 'Relecture');
    await ecran.enregistrer();
    expect(acces.modifierArticle).toHaveBeenLastCalledWith('kba_1', 2, expect.objectContaining({ spaceId: 'kbs_1', changeNote: 'Relecture' }));
  });

  it('un refus du serveur se lit et ne laisse jamais une action en cours', async () => {
    const { acces, store } = await ouvrir(ConnaissanceArticlesPage);
    for (const geste of Object.values(acces)) geste.mockRejectedValue(new Error('refus'));
    const espace = { title: 'E', description: 'D', tone: 'projets' as const };
    const article = { title: 'A', category: 'runbook' as const, summary: 'R', content: 'C' };
    const gestes: (() => Promise<unknown>)[] = [
      () => store.chargerTout(),
      () => store.chargerEspaces(),
      () => store.chargerArticles(),
      () => store.rechercherArticlesSql({ q: 'x' }),
      () => store.lireDetailEspace('kbs_1'),
      () => store.lireDetailArticle('kba_1'),
      () => store.listerRevisions('kba_1'),
      () => store.comparerRevisions('kba_1'),
      () => store.creerEspace(espace),
      () => store.modifierEspace('kbs_1', 1, espace),
      () => store.creerArticle(article),
      () => store.modifierArticle('kba_1', 2, article),
      () => store.restaurerRevision('kba_1', 2, 'kbr_1'),
      () => store.exporter(),
    ];
    for (const geste of gestes) {
      store.erreur.set('');
      await geste();
      expect(store.erreur()).not.toBe('');
      expect(store.actionEnCours() || store.chargement()).toBe(false);
    }
    expect(store.articles()).toHaveLength(1);
  });

  it('dans un espace, modifie l’article ouvert et en fait la page d’accueil', async () => {
    const { acces, ecran } = await ouvrir(ConnaissanceEspaceDetailPage, 'kbs_1');
    await ecran.appuyer('libelle.commun.modifier');
    await ecran.remplir('espart-note', 'Relecture');
    await ecran.enregistrer();
    expect(acces.modifierArticle).toHaveBeenCalledWith('kba_1', 2, expect.objectContaining({ changeNote: 'Relecture' }));
    acces.detailEspace.mockResolvedValue({ space: { ...ESPACE_MOCK, homeArticleId: null }, articles: [ARTICLE_MOCK], homeArticle: null });
    await (ecran.fixture.componentInstance as unknown as { charger(id: string): Promise<void> }).charger('kbs_1');
    await ecran.pret();
    await ecran.appuyer('libelle.connaissance.btn.definir-accueil');
    expect(acces.modifierEspace).toHaveBeenCalledWith('kbs_1', 1, { homeArticleId: 'kba_1' });
  });
});
