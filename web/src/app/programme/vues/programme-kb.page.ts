import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { percentText } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteMarkdownViewComponent,
  SuiteOpenDirective,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  telechargerFichier,
  type SuiteKpi,
} from '../../suite-cadre';
import { PROGRAMME_ETATS } from '../programme.etats';
import { ProgrammeStore } from '../tampon/programme.store';
import type { KbArticleRow, KbDetailData } from '../tampon/programme.types';

/**
 * Outil « Base de Connaissance » : chercher un article, le lire, l'écrire, le publier.
 * `/programme/connaissance?article=<id>` arrive sur l'article ouvert : c'est ainsi qu'un ticket mène à ce qu'il a appris.
 */
@Component({
  selector: 'programme-kb-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuiteMarkdownViewComponent,
    SuiteOpenDirective,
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
            {{ 'libelle.programme.kb.creer' | texte }}
          </button>
          <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="exporterJson()">
            {{ 'libelle.programme.kb.exporter' | texte }}
          </button>
        </ng-container>

        <rjs-suite-toolbar
          [search]="recherche()"
          [searchPlaceholder]="'libelle.programme.kb.recherche' | texte"
          (searchChange)="changerRecherche($event)"
        >
          <rjs-suite-filter toolbarFilters [label]="'libelle.programme.col.categorie' | texte" [options]="categoriesKb" [(value)]="filtreCat" />
          <button toolbarActions type="button" class="suite-btn" (click)="rechercherSql()">
            {{ 'libelle.programme.kb.chercher-sql' | texte }}
          </button>
        </rjs-suite-toolbar>

        <section class="suite-grid-cards">
          @for (art of articlesFiltres(); track art.id) {
            <article class="suite-card" (suiteOpen)="ouvrirDetail(art.id)">
              <div class="suite-panel-head">
                <span class="suite-code">{{ art.code }}</span>
                <div class="suite-actions">
                  <rjs-suite-state [of]="etats.categorieArticle" [value]="art.category" />
                  <rjs-suite-state [of]="etats.article" [value]="art.status" />
                </div>
              </div>
              <strong>{{ art.title }}</strong>
              <p class="suite-muted">{{ art.summary }}</p>
              @if (art.sourceTicketCode) {
                <span class="suite-muted">{{ 'libelle.programme.kb.source-ref' | texte: { code: art.sourceTicketCode } }}</span>
              }
              @if (art.tags.length) {
                <div class="suite-chips">
                  @for (tag of art.tags; track tag) {
                    <rjs-suite-badge [label]="tag" />
                  }
                </div>
              }
            </article>
          } @empty {
            <p class="suite-muted">{{ 'libelle.programme.kb.aucun' | texte }}</p>
          }
        </section>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="detail() !== null && saisie() === null"
        [title]="detail()?.article?.title ?? ''"
        [subtitle]="detail()?.article?.code ?? ''"
        [error]="store.erreur()"
        (closed)="detail.set(null)"
      >
        @if (detail(); as det) {
          <div class="suite-actions">
            <rjs-suite-state [of]="etats.categorieArticle" [value]="det.article.category" />
            <rjs-suite-state [of]="etats.article" [value]="det.article.status" />
            @if (det.sourceTicket; as ticket) {
              <rjs-suite-badge [label]="'libelle.programme.kb.source-ref' | texte: { code: ticket.code }" tone="accent" />
            }
          </div>
          <p class="suite-muted">{{ det.article.summary }}</p>
          <rjs-suite-markdown-view [content]="det.article.content" />
        }
        <ng-container drawerActions>
          @if (detail(); as det) {
            <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirSaisie(det.article)">
              {{ 'libelle.programme.kb.editer' | texte }}
            </button>
            @if (det.article.status !== 'publie') {
              <button type="button" class="suite-btn suite-btn-ok" (click)="changerStatut(det.article, 'publie')">
                {{ 'libelle.programme.kb.publier' | texte }}
              </button>
            }
            @if (det.article.status !== 'archive') {
              <button type="button" class="suite-btn suite-btn-warn" (click)="changerStatut(det.article, 'archive')">
                {{ 'libelle.programme.kb.archiver' | texte }}
              </button>
            }
          }
        </ng-container>
      </rjs-suite-drawer>

      <!-- La même saisie crée un article ou le modifie ; en renonçant à le modifier, on revient à sa lecture. -->
      <rjs-suite-drawer
        [open]="saisie() !== null"
        [title]="(saisie() === 'nouveau' ? 'libelle.programme.kb.creer' : 'libelle.programme.kb.editer') | texte"
        [error]="store.erreur()"
        (closed)="saisie.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="kb-title" [label]="'libelle.programme.champ.titre' | texte" [(value)]="formTitre" />
          <rjs-suite-field name="kb-cat" [label]="'libelle.programme.col.categorie' | texte" [options]="categoriesKb" [(value)]="formCat" />
          <rjs-suite-field name="kb-sum" [label]="'libelle.programme.champ.resume' | texte" [(value)]="formResume" />
          <rjs-suite-field name="kb-body" kind="longtext" [label]="'libelle.programme.champ.contenu' | texte" [(value)]="formContenu" />
          <rjs-suite-field name="kb-tags" [label]="'libelle.programme.champ.tags' | texte" [(value)]="formTags" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="!formTitre().trim() || !formResume().trim() || !formContenu().trim()"
          (save)="enregistrer()"
          (cancelled)="saisie.set(null)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ProgrammeKbPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly etats = PROGRAMME_ETATS;
  protected readonly categoriesKb = suiteStateOptions(PROGRAMME_ETATS.categorieArticle);

  protected readonly recherche = signal('');
  private readonly resultatServeur = signal(false);
  protected readonly filtreCat = signal<KbArticleRow['category'] | ''>('');
  protected readonly detail = signal<KbDetailData | null>(null);

  /** L'article en cours de saisie ; null quand personne n'écrit. */
  protected readonly saisie = signal<KbArticleRow | 'nouveau' | null>(null);
  protected readonly formTitre = signal('');
  protected readonly formCat = signal<KbArticleRow['category']>('procedure');
  protected readonly formResume = signal('');
  protected readonly formContenu = signal('');
  protected readonly formTags = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const stats = this.store.cockpit()?.statsExploitation;
    if (!stats) return [];
    return [
      {
        id: 'publies',
        label: texteDuSite('libelle.programme.kpi.kb-publies'),
        value: stats.kbPublies,
        hint: texteDuSite('libelle.programme.kpi.kb-hint', { total: stats.kbTotal }),
        tone: 'ok',
      },
      {
        id: 'capitalisation',
        label: texteDuSite('libelle.programme.kpi.capitalisation'),
        value: stats.ticketsResolus + stats.ticketsClos > 0 ? percentText(stats.tauxCapitalisationKbPct) : '—',
        hint: texteDuSite('libelle.programme.kpi.capitalises-hint', { nombre: stats.ticketsCapitalisesKb }),
        tone: 'info',
        tool: 'programme-tickets',
      },
    ];
  });

  protected readonly articlesFiltres = computed(() => {
    // Un résultat trouvé par la base (formes proches comprises) n'est pas filtré une seconde fois ici.
    const q = this.resultatServeur() ? '' : this.recherche().trim().toLowerCase();
    const cat = this.filtreCat();
    return this.store.kbArticles().filter(
      (a) => (!cat || a.category === cat)
        && (!q || `${a.code} ${a.title} ${a.summary} ${a.content} ${a.tags.join(' ')}`.toLowerCase().includes(q)),
    );
  });

  ngOnInit(): void {
    void this.store.chargerKb();
    const article = this.route.snapshot.queryParamMap.get('article');
    if (article) void this.ouvrirDetail(article);
  }

  protected rechercherSql(): void {
    if (!this.recherche().trim()) {
      this.resultatServeur.set(false);
      void this.store.chargerKb();
      return;
    }
    this.resultatServeur.set(true);
    void this.store.rechercherKbSql({ q: this.recherche().trim(), category: this.filtreCat() || undefined });
  }

  protected changerRecherche(texte: string): void {
    this.recherche.set(texte);
    if (!this.resultatServeur()) return;
    this.resultatServeur.set(false);
    void this.store.chargerKb();
  }

  protected async ouvrirDetail(id: string): Promise<void> {
    const det = await this.store.lireDetailKb(id);
    if (det) this.detail.set(det);
  }

  protected async changerStatut(art: KbArticleRow, status: KbArticleRow['status']): Promise<void> {
    const ok = await this.store.modifierKb(art.id, art.revision, { status });
    if (ok) await this.ouvrirDetail(art.id);
  }

  /** Sans article, la saisie en crée un. */
  protected ouvrirSaisie(art?: KbArticleRow): void {
    this.formTitre.set(art?.title ?? '');
    this.formCat.set(art?.category ?? 'procedure');
    this.formResume.set(art?.summary ?? '');
    this.formContenu.set(art?.content ?? '');
    this.formTags.set(art?.tags.join(', ') ?? '');
    this.saisie.set(art ?? 'nouveau');
  }

  protected async enregistrer(): Promise<void> {
    const saisie = this.saisie();
    if (!saisie) return;
    const contenu = {
      title: this.formTitre().trim(),
      category: this.formCat(),
      summary: this.formResume().trim(),
      content: this.formContenu().trim(),
      tags: this.formTags().split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    const id = saisie === 'nouveau'
      ? (await this.store.creerKb({ programId: this.store.programId(), ...contenu }))?.id
      : (await this.store.modifierKb(saisie.id, saisie.revision, contenu)) && saisie.id;
    if (!id) return;
    await this.ouvrirDetail(id);
    this.saisie.set(null);
  }

  protected async exporterJson(): Promise<void> {
    const connaissance = await this.store.exporterKb();
    if (!connaissance) return;
    const jour = connaissance.exportedAt.slice(0, 10);
    telechargerFichier(`rjs-forecast-kb-${jour}.json`, JSON.stringify(connaissance, null, 2), 'application/json');
  }
}
