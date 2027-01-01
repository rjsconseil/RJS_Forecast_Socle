import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuiteMarkdownViewComponent,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  suiteStateOptions,
  type SuiteKpi,
} from '../../suite-cadre';
import { CONNAISSANCE_ETATS } from '../connaissance.etats';
import { ConnaissanceStore } from '../tampon/connaissance.store';
import type { KbArticleCategory, KbArticleRow, KbArticleStatus, KbSpaceDetailData } from '../tampon/connaissance.types';

/**
 * Vue « Petit site wiki » d'un espace Connaissance Forecast (`/connaissance/espaces/:id`).
 * Affiche le sommaire de ses articles, sa page d'accueil ou l'article sélectionné en Markdown,
 * et permet d'enrichir directement ce petit site.
 */
@Component({
  selector: 'connaissance-espace-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TextePipe,
    SuiteBadgeComponent,
    SuiteDrawerComponent,
    SuiteFieldComponent,
    SuiteKpiStripComponent,
    SuiteLinkPipe,
    SuiteMarkdownViewComponent,
    SuiteOpenDirective,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteSubmitComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <ng-container phaseActions>
          <a class="suite-btn" [routerLink]="'connaissance-espaces' | suiteLink">
            {{ 'libelle.connaissance.btn.retour-espaces' | texte }}
          </a>
          <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirSaisie()">
            {{ 'libelle.connaissance.btn.creer-article-espace' | texte }}
          </button>
        </ng-container>

        @if (detail(); as det) {
          <rjs-suite-panel [title]="det.space.title" [attr.data-hue]="det.space.tone" accent>
            <div panelActions class="suite-actions">
              <span class="suite-code">{{ det.space.code }}</span>
              <rjs-suite-state [of]="etats.espace" [value]="det.space.status" />
            </div>
            <p class="suite-muted">{{ det.space.description }}</p>

            @if (det.articles.length === 0) {
              <p class="suite-muted">{{ 'libelle.connaissance.espace.aucun-article' | texte }}</p>
            } @else {
              <div class="suite-grid-cards">
                <rjs-suite-panel [title]="'libelle.connaissance.espace.sommaire' | texte">
                  <div class="suite-list">
                    @for (art of det.articles; track art.id) {
                      <div class="suite-row" (suiteOpen)="selectionId.set(art.id)">
                        <div class="suite-row-main">
                          <span class="suite-code">{{ art.code }}</span>
                          <strong>{{ art.title }}</strong>
                          <span class="suite-muted">{{ art.summary }}</span>
                        </div>
                        <div class="suite-row-meta">
                          @if (det.space.homeArticleId === art.id) {
                            <rjs-suite-badge [label]="'libelle.connaissance.espace.accueil-badge' | texte" tone="accent" />
                          }
                          <rjs-suite-state [of]="etats.article" [value]="art.status" />
                        </div>
                      </div>
                    }
                  </div>
                </rjs-suite-panel>

                @if (articleActif(); as art) {
                  <rjs-suite-panel [title]="art.title" accent>
                    <div panelActions class="suite-actions">
                      <span class="suite-code">{{ art.code }}</span>
                      <rjs-suite-state [of]="etats.categorie" [value]="art.category" />
                      <rjs-suite-state [of]="etats.article" [value]="art.status" />
                    </div>
                    <p class="suite-muted">{{ art.summary }}</p>
                    <rjs-suite-markdown-view [content]="art.content" />
                    <div class="suite-actions">
                      <button type="button" class="suite-btn suite-btn-primary" (click)="ouvrirSaisie(art)">
                        {{ 'libelle.connaissance.btn.editer-article' | texte }}
                      </button>
                      @if (det.space.homeArticleId !== art.id) {
                        <button type="button" class="suite-btn" [disabled]="store.actionEnCours()" (click)="definirAccueil(art)">
                          {{ 'libelle.connaissance.btn.definir-accueil' | texte }}
                        </button>
                      }
                      <a class="suite-btn" [routerLink]="'connaissance-articles' | suiteLink" [queryParams]="{ article: art.id }">
                        {{ 'libelle.connaissance.nav.articles' | texte }}
                      </a>
                    </div>
                  </rjs-suite-panel>
                }
              </div>
            }
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="saisie() !== null"
        [title]="(saisie() === 'nouveau' ? 'libelle.connaissance.btn.creer-article-espace' : 'libelle.connaissance.btn.editer-article') | texte"
        [error]="store.erreur()"
        (closed)="saisie.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="espart-title" [label]="'libelle.connaissance.champ.titre' | texte" [(value)]="formTitre" />
          <rjs-suite-field name="espart-cat" [label]="'libelle.connaissance.champ.categorie' | texte" [options]="categories" [(value)]="formCat" />
          <rjs-suite-field name="espart-status" [label]="'libelle.connaissance.champ.statut' | texte" [options]="statuts" [(value)]="formStatut" />
          <rjs-suite-field name="espart-sum" [label]="'libelle.connaissance.champ.resume' | texte" [(value)]="formResume" />
          <rjs-suite-field name="espart-body" kind="longtext" [label]="'libelle.connaissance.champ.contenu' | texte" [(value)]="formContenu" />
          <rjs-suite-field name="espart-tags" [label]="'libelle.connaissance.champ.tags' | texte" [(value)]="formTags" />
          @if (saisie() !== 'nouveau') {
            <rjs-suite-field name="espart-note" [label]="'libelle.connaissance.champ.note-version' | texte" [(value)]="formNote" />
          }
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="!formTitre().trim() || !formResume().trim() || !formContenu().trim() || store.actionEnCours()"
          (save)="enregistrerArticle()"
          (cancelled)="saisie.set(null)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ConnaissanceEspaceDetailPage implements OnInit {
  protected readonly store = inject(ConnaissanceStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly etats = CONNAISSANCE_ETATS;
  protected readonly categories = suiteStateOptions(CONNAISSANCE_ETATS.categorie);
  protected readonly statuts = suiteStateOptions(CONNAISSANCE_ETATS.article);

  protected readonly detail = signal<KbSpaceDetailData | null>(null);
  protected readonly selectionId = signal<string | null>(null);

  protected readonly saisie = signal<KbArticleRow | 'nouveau' | null>(null);
  protected readonly formTitre = signal('');
  protected readonly formCat = signal<KbArticleCategory>('procedure');
  protected readonly formStatut = signal<KbArticleStatus>('publie');
  protected readonly formResume = signal('');
  protected readonly formContenu = signal('');
  protected readonly formTags = signal('');
  protected readonly formNote = signal('');

  protected readonly articleActif = computed<KbArticleRow | null>(() => {
    const det = this.detail();
    if (!det) return null;
    const id = this.selectionId();
    return (id ? det.articles.find((a) => a.id === id) : null) ?? det.homeArticle ?? det.articles[0] ?? null;
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const det = this.detail();
    if (!det) return [];
    const publies = det.articles.filter((a) => a.status === 'publie').length;
    const brouillons = det.articles.filter((a) => a.status === 'brouillon').length;
    return [
      { id: 'site-total', label: texteDuSite('libelle.connaissance.kpi.articles'), value: det.articles.length, tone: 'accent' },
      { id: 'site-pub', label: texteDuSite('libelle.connaissance.kpi.publies'), value: publies, tone: 'ok' },
      { id: 'site-br', label: texteDuSite('libelle.connaissance.kpi.brouillons'), value: brouillons, tone: brouillons > 0 ? 'warn' : 'ok' },
    ];
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) void this.charger(id);
  }

  protected async charger(id: string): Promise<void> {
    const det = await this.store.lireDetailEspace(id);
    if (det) {
      this.detail.set(det);
      if (!this.selectionId() && det.homeArticle) this.selectionId.set(det.homeArticle.id);
    }
  }

  protected ouvrirSaisie(art?: KbArticleRow): void {
    this.formTitre.set(art?.title ?? '');
    this.formCat.set(art?.category ?? 'procedure');
    this.formStatut.set(art?.status ?? 'publie');
    this.formResume.set(art?.summary ?? '');
    this.formContenu.set(art?.content ?? '');
    this.formTags.set((art?.tags ?? []).join(', '));
    this.formNote.set('');
    this.saisie.set(art ?? 'nouveau');
  }

  protected async enregistrerArticle(): Promise<void> {
    const det = this.detail();
    const cible = this.saisie();
    if (!det || !cible) return;
    const tags = this.formTags().split(',').map((t) => t.trim()).filter(Boolean);
    const res = cible === 'nouveau'
      ? await this.store.creerArticle({
        spaceId: det.space.id,
        title: this.formTitre().trim(),
        category: this.formCat(),
        status: this.formStatut(),
        summary: this.formResume().trim(),
        content: this.formContenu().trim(),
        tags,
      })
      : await this.store.modifierArticle(cible.id, cible.revision, {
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
      this.selectionId.set(res.id);
      await this.charger(det.space.id);
    }
  }

  protected async definirAccueil(art: KbArticleRow): Promise<void> {
    const det = this.detail();
    if (!det) return;
    const maj = await this.store.modifierEspace(det.space.id, det.space.revision, { homeArticleId: art.id });
    if (maj) await this.charger(det.space.id);
  }
}
