import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMarkdownViewComponent,
  SuiteMomentPipe,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  telechargerFichier,
  type SuiteKpi,
  type SuiteOption,
} from '../../suite-cadre';
import { CONNAISSANCE_ETATS } from '../connaissance.etats';
import { ConnaissanceStore } from '../tampon/connaissance.store';
import type {
  KbArticleCategory,
  KbArticleDetailData,
  KbArticleRow,
  KbArticleStatus,
  KbRevisionDiffData,
  KbRevisionRow,
} from '../tampon/connaissance.types';

/**
 * Outil « Articles & Révisions » : chercher un article (plein texte PostgreSQL 17 ou filtre), le lire en Markdown,
 * suivre ses révisions archivées, comparer deux versions (LCS) et restaurer si besoin.
 * `/connaissance/articles?article=<id>` arrive directement sur l'article ouvert (depuis Ticketing ou Programme).
 */
@Component({
  selector: 'connaissance-articles-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMarkdownViewComponent,
    SuiteMomentPipe,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
    SuiteToolbarComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirSaisie()">
            {{ 'libelle.connaissance.btn.creer-article' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="exporterJson()">
            {{ 'libelle.connaissance.btn.exporter' | texte }}
          </button>
        </ng-container>

        <rjs-suite-toolbar
          [search]="recherche()"
          [searchPlaceholder]="'libelle.connaissance.recherche.placeholder' | texte"
          (searchChange)="changerRecherche($event)"
        >
          <rjs-suite-filter toolbarFilters [label]="'libelle.connaissance.filtre.espace' | texte" [options]="optionsEspacesFiltre()" [(value)]="filtreEspace" />
          <rjs-suite-filter toolbarFilters [label]="'libelle.connaissance.filtre.categorie' | texte" [options]="categories" [(value)]="filtreCat" />
          <rjs-suite-filter toolbarFilters [label]="'libelle.connaissance.filtre.statut' | texte" [options]="statuts" [(value)]="filtreStatut" />
          <button toolbarActions type="button" class="suite-btn" (click)="rechercherSql()">
            {{ 'libelle.connaissance.btn.chercher-sql' | texte }}
          </button>
        </rjs-suite-toolbar>

        <section class="suite-grid-cards">
          @for (art of articlesFiltres(); track art.id) {
            <article class="suite-card" [attr.data-hue]="teinteDe(art)" (suiteOpen)="ouvrirDetail(art.id)">
              <div class="suite-panel-head">
                <span class="suite-code">{{ art.code }}</span>
                <div class="suite-actions">
                  <rjs-suite-state [of]="etats.categorie" [value]="art.category" />
                  <rjs-suite-state [of]="etats.article" [value]="art.status" />
                </div>
              </div>
              <strong>{{ art.title }}</strong>
              <p class="suite-muted">{{ art.summary }}</p>
              <div class="suite-chips">
                @if (nomEspaceDe(art); as espNom) {
                  <rjs-suite-badge [label]="espNom" tone="accent" />
                } @else {
                  <rjs-suite-badge [label]="'libelle.connaissance.article.sans-espace' | texte" />
                }
                @if (art.sourceTicketCode) {
                  <rjs-suite-badge [label]="'libelle.connaissance.article.source-ticket' | texte: { code: art.sourceTicketCode }" tone="info" />
                }
                @for (tag of art.tags; track tag) {
                  <rjs-suite-badge [label]="tag" />
                }
              </div>
            </article>
          } @empty {
            <p class="suite-muted">{{ 'libelle.connaissance.article.aucun' | texte }}</p>
          }
        </section>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="detail() !== null && saisie() === null"
        [title]="detail()?.article?.title ?? ''"
        [subtitle]="detail()?.article?.code ?? ''"
        [error]="store.erreur()"
        (closed)="fermerDetail()"
      >
        @if (detail(); as det) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.categorie" [value]="det.article.category" />
            <rjs-suite-state [of]="etats.article" [value]="det.article.status" />
            @if (det.space; as esp) {
              <a class="suite-btn" [routerLink]="'connaissance-espaces' | suiteLink: esp.id">{{ esp.title }}</a>
            }
            @if (det.sourceTicket; as ticket) {
              <a class="suite-btn" [routerLink]="'ticketing-file' | suiteLink" [queryParams]="{ ticket: ticket.id }">
                {{ 'libelle.connaissance.btn.voir-ticket' | texte: { code: ticket.code } }}
              </a>
            }
          </div>
          <p class="suite-muted">{{ det.article.summary }}</p>
          <rjs-suite-markdown-view [content]="det.article.content" />

          <rjs-suite-panel [title]="'libelle.connaissance.article.revisions-titre' | texte">
            <rjs-suite-badge panelActions [label]="'' + revisions().length" />
            @if (revisions().length === 0) {
              <p class="suite-muted">{{ 'libelle.connaissance.article.revisions-vide' | texte }}</p>
            } @else {
              <div class="suite-list">
                @for (rev of revisions(); track rev.id) {
                  <div class="suite-row">
                    <div class="suite-row-main">
                      <strong>{{ 'libelle.connaissance.article.version' | texte: { numero: rev.revisionNumber } }}</strong>
                      <span class="suite-muted">{{ rev.capturedAt | suiteMoment }} · {{ rev.changeNote || rev.title }}</span>
                    </div>
                    <div class="suite-row-meta">
                      <button type="button" class="suite-btn" (click)="comparerAvec(det.article.id, rev.id)">
                        {{ 'libelle.connaissance.btn.comparer' | texte }}
                      </button>
                      <button type="button" class="suite-btn suite-btn-warn" [disabled]="store.actionEnCours()" (click)="restaurer(det.article, rev)">
                        {{ 'libelle.connaissance.btn.restaurer' | texte }}
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </rjs-suite-panel>

          @if (diff(); as d) {
            <rjs-suite-panel [title]="'libelle.connaissance.article.diff-titre' | texte: { de: d.from.label, vers: d.to.label }">
              <p class="suite-muted">
                {{ 'libelle.connaissance.article.diff-stats' | texte: { ajouts: d.stats.ajoutes, suppressions: d.stats.supprimes } }}
              </p>
              <div class="suite-list">
                @for (line of d.lignes; track $index) {
                  <div class="suite-row">
                    <span class="suite-code">{{ line.type === 'add' ? '+' : (line.type === 'remove' ? '−' : '·') }}</span>
                    <span>{{ line.text }}</span>
                  </div>
                }
              </div>
            </rjs-suite-panel>
          }
        }
        <ng-container drawerActions>
          @if (detail(); as det) {
            <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirSaisie(det.article)">
              {{ 'libelle.connaissance.btn.editer-article' | texte }}
            </button>
            @if (det.article.status !== 'publie') {
              <button type="button" class="suite-btn suite-btn-ok" (click)="changerStatut(det.article, 'publie')">
                {{ 'libelle.connaissance.btn.publier' | texte }}
              </button>
            }
            @if (det.article.status !== 'archive') {
              <button type="button" class="suite-btn suite-btn-warn" (click)="changerStatut(det.article, 'archive')">
                {{ 'libelle.connaissance.btn.archiver' | texte }}
              </button>
            }
          }
        </ng-container>
      </rjs-suite-drawer>

      <rjs-suite-drawer
        [open]="saisie() !== null"
        [title]="(saisie() === 'nouveau' ? 'libelle.connaissance.btn.creer-article' : 'libelle.connaissance.btn.editer-article') | texte"
        [error]="store.erreur()"
        (closed)="saisie.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="art-space" [label]="'libelle.connaissance.champ.espace' | texte" [options]="optionsEspacesSaisie()" [(value)]="formEspaceId" />
          <rjs-suite-field name="art-title" [label]="'libelle.connaissance.champ.titre' | texte" [(value)]="formTitre" />
          <rjs-suite-field name="art-cat" [label]="'libelle.connaissance.champ.categorie' | texte" [options]="categories" [(value)]="formCat" />
          <rjs-suite-field name="art-status" [label]="'libelle.connaissance.champ.statut' | texte" [options]="statuts" [(value)]="formStatut" />
          <rjs-suite-field name="art-sum" [label]="'libelle.connaissance.champ.resume' | texte" [(value)]="formResume" />
          <rjs-suite-field name="art-body" kind="longtext" [label]="'libelle.connaissance.champ.contenu' | texte" [(value)]="formContenu" />
          <rjs-suite-field name="art-tags" [label]="'libelle.connaissance.champ.tags' | texte" [(value)]="formTags" />
          @if (saisie() !== 'nouveau') {
            <rjs-suite-field name="art-note" [label]="'libelle.connaissance.champ.note-version' | texte" [(value)]="formNote" />
          }
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="!formTitre().trim() || !formResume().trim() || !formContenu().trim() || store.actionEnCours()"
          (save)="enregistrer()"
          (cancelled)="saisie.set(null)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ConnaissanceArticlesPage implements OnInit {
  protected readonly store = inject(ConnaissanceStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly etats = CONNAISSANCE_ETATS;
  protected readonly categories = suiteStateOptions(CONNAISSANCE_ETATS.categorie);
  protected readonly statuts = suiteStateOptions(CONNAISSANCE_ETATS.article);

  protected readonly recherche = signal('');
  private readonly resultatServeur = signal(false);
  protected readonly filtreEspace = signal('');
  protected readonly filtreCat = signal<KbArticleCategory | ''>('');
  protected readonly filtreStatut = signal<KbArticleStatus | ''>('');

  protected readonly detail = signal<KbArticleDetailData | null>(null);
  protected readonly revisions = signal<KbRevisionRow[]>([]);
  protected readonly diff = signal<KbRevisionDiffData | null>(null);

  protected readonly saisie = signal<KbArticleRow | 'nouveau' | null>(null);
  protected readonly formEspaceId = signal('');
  protected readonly formTitre = signal('');
  protected readonly formCat = signal<KbArticleCategory>('procedure');
  protected readonly formStatut = signal<KbArticleStatus>('publie');
  protected readonly formResume = signal('');
  protected readonly formContenu = signal('');
  protected readonly formTags = signal('');
  protected readonly formNote = signal('');

  protected readonly optionsEspacesFiltre = computed<SuiteOption[]>(() => [
    ...this.store.espaces().map((e) => ({ value: e.id, label: `${e.code} · ${e.title}` })),
    { value: '__sans_espace__', label: texteDuSite('libelle.connaissance.article.sans-espace') },
  ]);

  protected readonly optionsEspacesSaisie = computed<SuiteOption[]>(() => [
    { value: '', label: texteDuSite('libelle.connaissance.article.sans-espace') },
    ...this.store.espaces().map((e) => ({ value: e.id, label: `${e.code} · ${e.title}` })),
  ]);

  protected readonly kpis = computed<SuiteKpi[]>(() => [
    { id: 'kb-total', label: texteDuSite('libelle.connaissance.kpi.articles'), value: this.store.articles().length, tone: 'accent' },
    { id: 'kb-publies', label: texteDuSite('libelle.connaissance.kpi.publies'), value: this.store.articlesPublies().length, tone: 'ok' },
    {
      id: 'kb-brouillons',
      label: texteDuSite('libelle.connaissance.kpi.brouillons'),
      value: this.store.articlesBrouillons().length,
      tone: this.store.articlesBrouillons().length > 0 ? 'warn' : 'ok',
    },
    { id: 'kb-espaces', label: texteDuSite('libelle.connaissance.kpi.espaces'), value: this.store.espacesActifs().length, tone: 'info', tool: 'connaissance-espaces' },
  ]);

  protected readonly articlesFiltres = computed(() => {
    const q = this.resultatServeur() ? '' : this.recherche().trim().toLowerCase();
    const esp = this.filtreEspace();
    const cat = this.filtreCat();
    const st = this.filtreStatut();
    return this.store.articles().filter(
      (a) => (!esp || (esp === '__sans_espace__' ? !a.spaceId : a.spaceId === esp))
        && (!cat || a.category === cat)
        && (!st || a.status === st)
        && (!q || `${a.code} ${a.title} ${a.summary} ${a.content} ${a.tags.join(' ')}`.toLowerCase().includes(q)),
    );
  });

  constructor() {
    effect(() => {
      if (this.store.consommerDemandeCreation('article')) {
        this.ouvrirSaisie();
      }
    });
  }

  ngOnInit(): void {
    void this.store.chargerArticles();
    const article = this.route.snapshot.queryParamMap.get('article');
    if (article) void this.ouvrirDetail(article);
  }

  protected teinteDe(art: KbArticleRow): string {
    return (art.spaceId ? this.store.parIdEspace().get(art.spaceId)?.tone : null) ?? 'projets';
  }

  protected nomEspaceDe(art: KbArticleRow): string {
    return art.spaceId ? (this.store.parIdEspace().get(art.spaceId)?.title ?? '') : '';
  }

  protected rechercherSql(): void {
    if (!this.recherche().trim()) {
      this.resultatServeur.set(false);
      void this.store.chargerArticles();
      return;
    }
    this.resultatServeur.set(true);
    void this.store.rechercherArticlesSql({
      q: this.recherche().trim(),
      spaceId: this.filtreEspace() || undefined,
      category: this.filtreCat() || undefined,
      status: this.filtreStatut() || undefined,
    });
  }

  protected changerRecherche(texte: string): void {
    this.recherche.set(texte);
    if (!this.resultatServeur()) return;
    this.resultatServeur.set(false);
    void this.store.chargerArticles();
  }

  protected async ouvrirDetail(id: string): Promise<void> {
    this.diff.set(null);
    const [det, revs] = await Promise.all([
      this.store.lireDetailArticle(id),
      this.store.listerRevisions(id),
    ]);
    if (det) {
      this.detail.set(det);
      this.revisions.set(revs);
    }
  }

  protected fermerDetail(): void {
    this.detail.set(null);
    this.revisions.set([]);
    this.diff.set(null);
  }

  protected async comparerAvec(articleId: string, revisionId: string): Promise<void> {
    const res = await this.store.comparerRevisions(articleId, revisionId, 'current');
    if (res) this.diff.set(res);
  }

  protected async restaurer(art: KbArticleRow, rev: KbRevisionRow): Promise<void> {
    const maj = await this.store.restaurerRevision(art.id, art.revision, rev.id);
    if (maj) await this.ouvrirDetail(art.id);
  }

  protected async changerStatut(art: KbArticleRow, status: KbArticleStatus): Promise<void> {
    const maj = await this.store.modifierArticle(art.id, art.revision, { status });
    if (maj) await this.ouvrirDetail(art.id);
  }

  protected ouvrirSaisie(art?: KbArticleRow): void {
    this.formEspaceId.set(art?.spaceId ?? (this.filtreEspace() && this.filtreEspace() !== '__sans_espace__' ? this.filtreEspace() : ''));
    this.formTitre.set(art?.title ?? '');
    this.formCat.set(art?.category ?? 'procedure');
    this.formStatut.set(art?.status ?? 'publie');
    this.formResume.set(art?.summary ?? '');
    this.formContenu.set(art?.content ?? '');
    this.formTags.set((art?.tags ?? []).join(', '));
    this.formNote.set('');
    this.saisie.set(art ?? 'nouveau');
  }

  protected async enregistrer(): Promise<void> {
    const cible = this.saisie();
    if (!cible) return;
    const tags = this.formTags().split(',').map((t) => t.trim()).filter(Boolean);
    const spaceId = this.formEspaceId() || null;
    const res = cible === 'nouveau'
      ? await this.store.creerArticle({
        spaceId,
        title: this.formTitre().trim(),
        category: this.formCat(),
        status: this.formStatut(),
        summary: this.formResume().trim(),
        content: this.formContenu().trim(),
        tags,
      })
      : await this.store.modifierArticle(cible.id, cible.revision, {
        spaceId,
        title: this.formTitre().trim(),
        category: this.formCat(),
        status: this.formStatut(),
        summary: this.formResume().trim(),
        content: this.formContenu().trim(),
        tags,
        changeNote: this.formNote().trim() || undefined,
      });
    if (res) {
      this.saisie.set(null);
      if (this.detail()) await this.ouvrirDetail(res.id);
    }
  }

  protected async exporterJson(): Promise<void> {
    const esp = this.filtreEspace();
    const data = await this.store.exporter(esp && esp !== '__sans_espace__' ? esp : undefined);
    if (data) telechargerFichier('connaissance-forecast.json', JSON.stringify(data, null, 2));
  }
}
