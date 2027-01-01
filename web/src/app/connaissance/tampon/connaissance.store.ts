import { Injectable, computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { traduireErreurTampon } from '../../platform/tampon';
import type { SuiteToastNotice } from '../../suite-cadre';
import { ConnaissanceAcces } from './connaissance.acces';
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

/** État réactif partagé par le cadre et les vues de Connaissance Forecast. */
@Injectable()
export class ConnaissanceStore {
  private readonly acces = inject(ConnaissanceAcces);

  readonly espaces = signal<KbSpaceRow[]>([]);
  readonly articles = signal<KbArticleRow[]>([]);
  readonly articlesSansEspace = signal(0);
  readonly totalArticles = signal(0);

  readonly chargement = signal(false);
  readonly actionEnCours = signal(false);
  readonly erreur = signal('');
  readonly toast = signal<SuiteToastNotice | null>(null);
  readonly pret = signal(false);

  /** Intention de création déclenchée depuis le menu « Nouveau » du cadre commun. */
  readonly demandeCreation = signal<'espace' | 'article' | null>(null);

  readonly espacesActifs = computed(() => this.espaces().filter((e) => e.status === 'actif'));
  readonly articlesPublies = computed(() => this.articles().filter((a) => a.status === 'publie'));
  readonly articlesBrouillons = computed(() => this.articles().filter((a) => a.status === 'brouillon'));
  readonly parIdEspace = computed(() => new Map(this.espaces().map((e) => [e.id, e])));

  effacerToast(): void {
    this.toast.set(null);
  }

  consommerDemandeCreation(kind: 'espace' | 'article'): boolean {
    if (this.demandeCreation() !== kind) return false;
    this.demandeCreation.set(null);
    return true;
  }

  async chargerTout(): Promise<void> {
    this.chargement.set(true);
    this.erreur.set('');
    try {
      const [esp, arts] = await Promise.all([
        this.acces.listerEspaces(),
        this.acces.listerArticles(),
      ]);
      this.espaces.set(esp.items ?? []);
      this.articlesSansEspace.set(esp.articlesSansEspace ?? 0);
      this.totalArticles.set(esp.totalArticles ?? arts.items?.length ?? 0);
      this.articles.set(arts.items ?? []);
      this.pret.set(true);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    } finally {
      this.chargement.set(false);
    }
  }

  async chargerEspaces(): Promise<void> {
    this.erreur.set('');
    try {
      const esp = await this.acces.listerEspaces();
      this.espaces.set(esp.items ?? []);
      this.articlesSansEspace.set(esp.articlesSansEspace ?? 0);
      this.totalArticles.set(esp.totalArticles ?? 0);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async chargerArticles(filtres: { spaceId?: string; category?: string; status?: string; q?: string } = {}): Promise<void> {
    this.erreur.set('');
    try {
      const res = await this.acces.listerArticles(filtres);
      this.articles.set(res.items ?? []);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async rechercherArticlesSql(filtres: { q: string; spaceId?: string; category?: string; status?: string }): Promise<void> {
    this.erreur.set('');
    try {
      const res = await this.acces.rechercherArticles(filtres);
      this.articles.set(res.items ?? []);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
    }
  }

  async lireDetailEspace(id: string): Promise<KbSpaceDetailData | null> {
    this.erreur.set('');
    try {
      return await this.acces.detailEspace(id);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    }
  }

  async lireDetailArticle(id: string): Promise<KbArticleDetailData | null> {
    this.erreur.set('');
    try {
      return await this.acces.detailArticle(id);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    }
  }

  async listerRevisions(articleId: string): Promise<KbRevisionRow[]> {
    this.erreur.set('');
    try {
      const res = await this.acces.listerRevisions(articleId);
      return res.items ?? [];
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return [];
    }
  }

  async comparerRevisions(articleId: string, from?: string, to = 'current'): Promise<KbRevisionDiffData | null> {
    this.erreur.set('');
    try {
      return await this.acces.comparerRevisions(articleId, from, to);
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    }
  }

  async creerEspace(input: {
    title: string;
    slug?: string;
    description: string;
    tone: KbSpaceTone;
    icon?: string;
    tags?: string[];
  }): Promise<KbSpaceRow | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const res = await this.acces.creerEspace(input);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.espace-cree', { code: res.space.code }) });
      await this.chargerEspaces();
      return res.space;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async modifierEspace(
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
  ): Promise<KbSpaceRow | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const res = await this.acces.modifierEspace(id, expectedRevision, patch);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.espace-maj') });
      await this.chargerEspaces();
      return res.space;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async creerArticle(input: {
    spaceId?: string | null;
    title: string;
    category: KbArticleCategory;
    status?: KbArticleStatus;
    summary: string;
    content: string;
    tags?: string[];
  }): Promise<KbArticleRow | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const res = await this.acces.creerArticle(input);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.article-cree', { code: res.article.code }) });
      await this.chargerTout();
      return res.article;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async modifierArticle(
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
  ): Promise<KbArticleRow | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const res = await this.acces.modifierArticle(id, expectedRevision, patch);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.article-maj') });
      await this.chargerTout();
      return res.article;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async restaurerRevision(articleId: string, expectedRevision: number, revisionId: string): Promise<KbArticleRow | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const res = await this.acces.restaurerRevision(articleId, expectedRevision, revisionId);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.restaure', { numero: res.restoredFromNumber }) });
      await this.chargerTout();
      return res.article;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }

  async exporter(spaceId?: string): Promise<KbExportPayload | null> {
    this.actionEnCours.set(true);
    this.erreur.set('');
    try {
      const data = await this.acces.exporterArticles(spaceId);
      this.toast.set({ text: texteDuSite('libelle.connaissance.toast.export', { nombre: data.total }) });
      return data;
    } catch (e) {
      this.erreur.set(traduireErreurTampon(e).messageUtilisateur);
      return null;
    } finally {
      this.actionEnCours.set(false);
    }
  }
}
