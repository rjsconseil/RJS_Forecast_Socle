export type KbSpaceStatus = 'actif' | 'archive';
export type KbSpaceTone = 'projets' | 'quotidien' | 'cycles' | 'patrimoine';
export type KbArticleStatus = 'brouillon' | 'publie' | 'archive';
export type KbArticleCategory = 'incident_resolu' | 'runbook' | 'architecture' | 'procedure' | 'postmortem';

export interface KbSpaceRow {
  id: string;
  revision: number;
  code: string;
  slug: string;
  title: string;
  description: string;
  tone: KbSpaceTone;
  icon?: string | null;
  status: KbSpaceStatus;
  homeArticleId?: string | null;
  tags: string[];
  articlesTotal?: number;
  articlesPublies?: number;
  articlesBrouillons?: number;
}

export interface KbArticleRow {
  id: string;
  revision: number;
  programId?: string | null;
  deliverableId?: string | null;
  spaceId?: string | null;
  code: string;
  title: string;
  category: KbArticleCategory;
  status: KbArticleStatus;
  summary: string;
  content: string;
  tags: string[];
  sourceTicketId?: string | null;
  sourceTicketCode?: string | null;
  sourceToolCode?: string | null;
  runbookCode?: string | null;
  publishedAt?: string | null;
}

export interface KbSpaceDetailData {
  space: KbSpaceRow;
  articles: KbArticleRow[];
  homeArticle: KbArticleRow | null;
}

export interface KbSourceTicketRef {
  id: string;
  code: string;
  title: string;
  status: string;
}

export interface KbArticleDetailData {
  article: KbArticleRow;
  revisionsCount: number;
  space: KbSpaceRow | null;
  sourceTicket: KbSourceTicketRef | null;
}

export interface KbRevisionRow {
  id: string;
  articleId: string;
  revisionNumber: number;
  title: string;
  summary: string;
  content: string;
  category: string;
  status: string;
  tags: string[];
  author: string;
  changeNote: string;
  capturedAt: string;
}

export interface KbRevisionDiffLine {
  type: 'context' | 'add' | 'remove';
  lineBefore?: number | null;
  lineAfter?: number | null;
  text: string;
}

export interface KbRevisionDiffData {
  articleId: string;
  code: string;
  from: { id: string; label: string; title: string };
  to: { id: string; label: string; title: string };
  titleChanged: boolean;
  summaryChanged: boolean;
  stats: { ajoutes: number; supprimes: number; inchanges: number };
  lignes: KbRevisionDiffLine[];
  unified?: string;
}

export interface KbExportPayload {
  schema: string;
  exportedAt: string;
  total: number;
  spaces: KbSpaceRow[];
  articles: KbArticleRow[];
}
