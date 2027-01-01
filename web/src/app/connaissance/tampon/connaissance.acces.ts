import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type {
  KbArticleCategory,
  KbArticleDetailData,
  KbArticleRow,
  KbArticleStatus,
  KbExportPayload,
  KbRevisionDiffData,
  KbRevisionRow,
  KbSpaceDetailData,
  KbSpaceRow,
  KbSpaceStatus,
  KbSpaceTone,
} from './connaissance.types';

/**
 * Passerelle CHUB exclusive de Connaissance Forecast (`CHUB.CON.*`).
 * Aucune route HTTP directe, aucun appel vers `CHUB.PRG.*`.
 */
@Injectable({ providedIn: 'root' })
export class ConnaissanceAcces {
  private readonly chub = inject(ChubClient);

  listerEspaces(filtres: { status?: string; q?: string } = {}): Promise<{
    items: KbSpaceRow[];
    articlesSansEspace: number;
    totalArticles: number;
  }> {
    const params: Record<string, string> = {};
    if (filtres.status) params['status'] = filtres.status;
    if (filtres.q) params['q'] = filtres.q;
    return this.chub.lireDonnees('CHUB.CON.ESPACES.LISTER', params);
  }

  detailEspace(id: string): Promise<KbSpaceDetailData> {
    return this.chub.lireDonnees('CHUB.CON.ESPACES.DETAIL.LIRE', { id });
  }

  creerEspace(input: {
    title: string;
    slug?: string;
    description: string;
    tone: KbSpaceTone;
    icon?: string;
    tags?: string[];
  }): Promise<{ spaceId: string; space: KbSpaceRow }> {
    return this.chub.executerDonnees('CHUB.CON.ESPACES.CREER', { ...input });
  }

  modifierEspace(
    id: string,
    expectedRevision: number,
    patch: {
      title?: string;
      slug?: string;
      description?: string;
      tone?: KbSpaceTone;
      icon?: string;
      status?: KbSpaceStatus;
      homeArticleId?: string | null;
      tags?: string[];
    },
  ): Promise<{ space: KbSpaceRow }> {
    return this.chub.executerDonnees('CHUB.CON.ESPACES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  listerArticles(filtres: { spaceId?: string; category?: string; status?: string; q?: string } = {}): Promise<{ items: KbArticleRow[] }> {
    const params: Record<string, string> = {};
    if (filtres.spaceId) params['spaceId'] = filtres.spaceId;
    if (filtres.category) params['category'] = filtres.category;
    if (filtres.status) params['status'] = filtres.status;
    if (filtres.q) params['q'] = filtres.q;
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.LISTER', params);
  }

  detailArticle(id: string): Promise<KbArticleDetailData> {
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.DETAIL.LIRE', { id });
  }

  creerArticle(input: {
    spaceId?: string | null;
    title: string;
    category: KbArticleCategory;
    status?: KbArticleStatus;
    summary: string;
    content: string;
    tags?: string[];
  }): Promise<{ kbArticleId: string; article: KbArticleRow }> {
    return this.chub.executerDonnees('CHUB.CON.ARTICLES.CREER', { ...input });
  }

  modifierArticle(
    id: string,
    expectedRevision: number,
    patch: {
      spaceId?: string | null;
      title?: string;
      category?: KbArticleCategory;
      status?: KbArticleStatus;
      summary?: string;
      content?: string;
      tags?: string[];
      changeNote?: string;
    },
  ): Promise<{ article: KbArticleRow; archivedRevisionId: string; archivedRevisionNumber: number }> {
    return this.chub.executerDonnees('CHUB.CON.ARTICLES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  listerRevisions(articleId: string): Promise<{
    articleId: string;
    code: string;
    currentRevision: number;
    total: number;
    items: KbRevisionRow[];
  }> {
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.REVISIONS.LISTER', { id: articleId });
  }

  comparerRevisions(articleId: string, from?: string, to = 'current'): Promise<KbRevisionDiffData> {
    const params: Record<string, string> = { id: articleId, to };
    if (from) params['from'] = from;
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.DIFF.LIRE', params);
  }

  restaurerRevision(
    articleId: string,
    expectedRevision: number,
    revisionId: string,
  ): Promise<{ article: KbArticleRow; restoredFromNumber: number }> {
    return this.chub.executerDonnees('CHUB.CON.ARTICLES.RESTAURER', { id: articleId, revisionId }, { expectedRevision });
  }

  rechercherArticles(filtres: { q: string; spaceId?: string; category?: string; status?: string }): Promise<{
    query: string;
    mode: string;
    items: KbArticleRow[];
  }> {
    const params: Record<string, string> = { q: filtres.q };
    if (filtres.spaceId) params['spaceId'] = filtres.spaceId;
    if (filtres.category) params['category'] = filtres.category;
    if (filtres.status) params['status'] = filtres.status;
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.RECHERCHER', params);
  }

  exporterArticles(spaceId?: string): Promise<KbExportPayload> {
    return this.chub.lireDonnees('CHUB.CON.ARTICLES.EXPORTER', spaceId ? { spaceId } : {});
  }
}
