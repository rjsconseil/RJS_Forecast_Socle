import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteLinkPipe,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteSubmitComponent,
  SuiteToolbarComponent,
  suiteStateOptions,
  type SuiteKpi,
} from '../../suite-cadre';
import { CONNAISSANCE_ETATS } from '../connaissance.etats';
import { ConnaissanceStore } from '../tampon/connaissance.store';
import type { KbSpaceRow, KbSpaceStatus, KbSpaceTone } from '../tampon/connaissance.types';

/**
 * Outil « Espaces wiki » : les petits sites de la Base de Connaissance.
 * Chaque espace regroupe ses propres articles, sa teinte et sa page d'accueil.
 */
@Component({
  selector: 'connaissance-espaces-page',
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
            {{ 'libelle.connaissance.btn.creer-espace' | texte }}
          </button>
          <a class="suite-btn" [routerLink]="'connaissance-articles' | suiteLink">
            {{ 'libelle.connaissance.nav.articles' | texte }}
          </a>
        </ng-container>

        <rjs-suite-toolbar [searchPlaceholder]="'libelle.connaissance.recherche.placeholder' | texte" [(search)]="recherche">
          <rjs-suite-filter toolbarFilters [label]="'libelle.connaissance.filtre.statut' | texte" [options]="statutsEspace" [(value)]="filtreStatut" />
        </rjs-suite-toolbar>

        <section class="suite-grid-cards">
          @for (esp of espacesFiltres(); track esp.id) {
            <article class="suite-card" [attr.data-hue]="esp.tone">
              <div class="suite-panel-head">
                <span class="suite-code">{{ esp.code }}</span>
                <rjs-suite-state [of]="etats.espace" [value]="esp.status" />
              </div>
              <strong>{{ esp.title }}</strong>
              <p class="suite-muted">{{ esp.description }}</p>
              <span class="suite-muted">
                {{ 'libelle.connaissance.espace.compteur' | texte: { publies: esp.articlesPublies ?? 0, total: esp.articlesTotal ?? 0 } }}
              </span>
              @if (esp.tags.length) {
                <div class="suite-chips">
                  @for (tag of esp.tags; track tag) {
                    <rjs-suite-badge [label]="tag" />
                  }
                </div>
              }
              <div class="suite-actions">
                <a class="suite-btn suite-btn-primary" [routerLink]="'connaissance-espaces' | suiteLink: esp.id">
                  {{ 'libelle.connaissance.btn.ouvrir-site' | texte }}
                </a>
                <button type="button" class="suite-btn" (click)="ouvrirSaisie(esp)">
                  {{ 'libelle.connaissance.btn.editer-espace' | texte }}
                </button>
              </div>
            </article>
          } @empty {
            <p class="suite-muted">{{ 'libelle.connaissance.espace.aucun' | texte }}</p>
          }
        </section>
      </rjs-suite-phase>

      <rjs-suite-drawer
        [open]="saisie() !== null"
        [title]="(saisie() === 'nouveau' ? 'libelle.connaissance.btn.creer-espace' : 'libelle.connaissance.btn.editer-espace') | texte"
        [error]="store.erreur()"
        (closed)="saisie.set(null)"
      >
        <div class="suite-form">
          <rjs-suite-field name="esp-title" [label]="'libelle.connaissance.champ.titre' | texte" [(value)]="formTitre" />
          <rjs-suite-field name="esp-slug" [label]="'libelle.connaissance.champ.slug' | texte" [(value)]="formSlug" />
          <rjs-suite-field name="esp-tone" [label]="'libelle.connaissance.champ.teinte' | texte" [options]="teintes" [(value)]="formTeinte" />
          @if (saisie() !== 'nouveau') {
            <rjs-suite-field name="esp-status" [label]="'libelle.connaissance.champ.statut' | texte" [options]="statutsEspace" [(value)]="formStatut" />
          }
          <rjs-suite-field name="esp-desc" kind="longtext" [label]="'libelle.connaissance.champ.description' | texte" [(value)]="formDescription" />
          <rjs-suite-field name="esp-tags" [label]="'libelle.connaissance.champ.tags' | texte" [(value)]="formTags" />
        </div>
        <rjs-suite-submit
          drawerActions
          [disabled]="!formTitre().trim() || !formDescription().trim() || store.actionEnCours()"
          (save)="enregistrer()"
          (cancelled)="saisie.set(null)"
        />
      </rjs-suite-drawer>
    </div>
  `,
})
export class ConnaissanceEspacesPage implements OnInit {
  protected readonly store = inject(ConnaissanceStore);
  protected readonly etats = CONNAISSANCE_ETATS;
  protected readonly statutsEspace = suiteStateOptions(CONNAISSANCE_ETATS.espace);
  protected readonly teintes = suiteStateOptions(CONNAISSANCE_ETATS.teinte);

  protected readonly recherche = signal('');
  protected readonly filtreStatut = signal<KbSpaceStatus | ''>('');

  protected readonly saisie = signal<KbSpaceRow | 'nouveau' | null>(null);
  protected readonly formTitre = signal('');
  protected readonly formSlug = signal('');
  protected readonly formTeinte = signal<KbSpaceTone>('projets');
  protected readonly formStatut = signal<KbSpaceStatus>('actif');
  protected readonly formDescription = signal('');
  protected readonly formTags = signal('');

  protected readonly kpis = computed<SuiteKpi[]>(() => [
    {
      id: 'espaces-actifs',
      label: texteDuSite('libelle.connaissance.kpi.espaces'),
      value: this.store.espacesActifs().length,
      hint: texteDuSite('libelle.connaissance.kpi.espaces-hint', { total: this.store.espaces().length }),
      tone: 'accent',
    },
    {
      id: 'articles-publies',
      label: texteDuSite('libelle.connaissance.kpi.publies'),
      value: this.store.articlesPublies().length,
      tone: 'ok',
      tool: 'connaissance-articles',
    },
    {
      id: 'articles-brouillons',
      label: texteDuSite('libelle.connaissance.kpi.brouillons'),
      value: this.store.articlesBrouillons().length,
      tone: this.store.articlesBrouillons().length > 0 ? 'warn' : 'ok',
      tool: 'connaissance-articles',
    },
    {
      id: 'articles-sans-espace',
      label: texteDuSite('libelle.connaissance.kpi.sans-espace'),
      value: this.store.articlesSansEspace(),
      tone: 'info',
      tool: 'connaissance-articles',
    },
  ]);

  protected readonly espacesFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const st = this.filtreStatut();
    return this.store.espaces().filter(
      (e) => (!st || e.status === st)
        && (!q || `${e.code} ${e.slug} ${e.title} ${e.description} ${e.tags.join(' ')}`.toLowerCase().includes(q)),
    );
  });

  constructor() {
    effect(() => {
      if (this.store.consommerDemandeCreation('espace')) {
        this.ouvrirSaisie();
      }
    });
  }

  ngOnInit(): void {
    void this.store.chargerEspaces();
  }

  protected ouvrirSaisie(esp?: KbSpaceRow): void {
    this.formTitre.set(esp?.title ?? '');
    this.formSlug.set(esp?.slug ?? '');
    this.formTeinte.set(esp?.tone ?? 'projets');
    this.formStatut.set(esp?.status ?? 'actif');
    this.formDescription.set(esp?.description ?? '');
    this.formTags.set((esp?.tags ?? []).join(', '));
    this.saisie.set(esp ?? 'nouveau');
  }

  protected async enregistrer(): Promise<void> {
    const cible = this.saisie();
    if (!cible) return;
    const tags = this.formTags().split(',').map((t) => t.trim()).filter(Boolean);
    const payload = {
      title: this.formTitre().trim(),
      slug: this.formSlug().trim() || undefined,
      description: this.formDescription().trim(),
      tone: this.formTeinte(),
      tags,
    };
    const res = cible === 'nouveau'
      ? await this.store.creerEspace(payload)
      : await this.store.modifierEspace(cible.id, cible.revision, { ...payload, status: this.formStatut() });
    if (res) this.saisie.set(null);
  }
}
