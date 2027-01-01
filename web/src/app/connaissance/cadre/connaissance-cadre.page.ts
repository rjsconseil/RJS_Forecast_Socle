import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteApplicationComponent,
  SuiteLinks,
  telechargerFichier,
  type SuiteBadges,
  type SuiteBridge,
  type SuiteCreation,
  type SuiteEmptyState,
  type SuiteEngineStatus,
  type SuiteRailFocus,
} from '../../suite-cadre';
import { CONNAISSANCE_SUITE } from '../connaissance.application';
import { ConnaissanceStore } from '../tampon/connaissance.store';

/**
 * Poupée 3 · Connaissance Forecast : elle remplit le cadre commun avec le nombre d'espaces wiki (petits sites),
 * d'articles publiés et de brouillons à relire, sans dépendre de Programme.
 */
@Component({
  selector: 'connaissance-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConnaissanceStore],
  imports: [TextePipe, SuiteApplicationComponent],
  template: `
    <rjs-suite-application
      [application]="fiche"
      [badges]="pastilles()"
      [note]="note()"
      [creations]="creations()"
      [bridges]="ponts()"
      [focus]="priorite()"
      [engines]="moteurs()"
      [emptyState]="etatVide()"
      [toast]="store.toast()"
      [busy]="store.chargement() || store.actionEnCours()"
      [error]="store.erreur()"
      (reload)="store.chargerTout()"
      (create)="lancer($event)"
      (initialize)="lancer('espace')"
      (toastDismiss)="store.effacerToast()"
    >
      <button
        suiteActions
        type="button"
        class="suite-btn"
        [disabled]="store.actionEnCours()"
        (click)="exporter()"
      >
        {{ 'libelle.connaissance.btn.exporter' | texte }}
      </button>
    </rjs-suite-application>
  `,
})
export class ConnaissanceCadrePage implements OnInit {
  protected readonly store = inject(ConnaissanceStore);
  private readonly liens = inject(SuiteLinks);
  protected readonly fiche = CONNAISSANCE_SUITE;

  protected readonly pastilles = computed((): SuiteBadges<typeof CONNAISSANCE_SUITE> => ({
    'connaissance-espaces': { value: this.store.espacesActifs().length || null, tone: 'accent' },
    'connaissance-articles': { value: this.store.articlesPublies().length || null, tone: 'ok' },
  }));

  protected readonly note = computed(() => {
    if (!this.store.pret()) return '';
    return texteDuSite('libelle.connaissance.cadre.note', {
      espaces: this.store.espacesActifs().length,
      articles: this.store.totalArticles(),
    });
  });

  protected readonly creations = computed((): SuiteCreation[] => [
    { kind: 'espace', key: 'E', tool: 'connaissance-espaces', label: texteDuSite('libelle.connaissance.creation.espace') },
    { kind: 'article', key: 'A', tool: 'connaissance-articles', label: texteDuSite('libelle.connaissance.creation.article') },
    { kind: 'exporter', key: 'X', tool: 'connaissance-articles', label: texteDuSite('libelle.connaissance.creation.exporter') },
  ]);

  protected readonly priorite = computed((): SuiteRailFocus | null => {
    if (!this.store.pret()) return null;
    const brouillons = this.store.articlesBrouillons().length;
    if (brouillons > 0) {
      return {
        title: texteDuSite('libelle.connaissance.focus.brouillons-titre'),
        detail: texteDuSite('libelle.connaissance.focus.brouillons-detail', { nombre: brouillons }),
        tone: 'warn',
      };
    }
    if (this.store.espaces().length === 0 && this.store.articles().length === 0) {
      return {
        title: texteDuSite('libelle.connaissance.focus.vide-titre'),
        detail: texteDuSite('libelle.connaissance.focus.vide-detail'),
        tone: 'info',
      };
    }
    return {
      title: texteDuSite('libelle.connaissance.focus.ok-titre'),
      detail: texteDuSite('libelle.connaissance.focus.ok-detail', {
        espaces: this.store.espacesActifs().length,
        publies: this.store.articlesPublies().length,
      }),
      tone: 'ok',
    };
  });

  protected readonly ponts = computed((): SuiteBridge[] => [
    {
      tool: 'connaissance-espaces',
      label: texteDuSite('libelle.connaissance.nav.espaces'),
      value: this.store.espacesActifs().length,
      state: 'ok',
    },
    {
      tool: 'connaissance-articles',
      label: texteDuSite('libelle.connaissance.nav.articles'),
      value: this.store.totalArticles(),
      hint: this.store.articlesBrouillons().length > 0
        ? texteDuSite('libelle.connaissance.kpi.brouillons')
        : undefined,
      state: this.store.articlesBrouillons().length > 0 ? 'watch' : 'ok',
    },
    {
      tool: 'ticketing-file',
      label: texteDuSite('libelle.connaissance.pont.tickets'),
      value: '→',
    },
    {
      tool: 'programme-cockpit',
      label: texteDuSite('libelle.connaissance.pont.programme'),
      value: '→',
    },
  ]);

  protected readonly moteurs = computed((): SuiteEngineStatus[] => [
    {
      id: 'moteur-program',
      label: texteDuSite('libelle.connaissance.moteur.program'),
      detail: texteDuSite('libelle.connaissance.moteur.detail'),
      ok: this.store.pret() ? true : null,
    },
  ]);

  protected readonly etatVide = computed((): SuiteEmptyState | null => {
    if (!this.store.pret() || this.store.espaces().length > 0 || this.store.articles().length > 0) return null;
    return {
      title: texteDuSite('libelle.connaissance.vide.titre'),
      text: texteDuSite('libelle.connaissance.vide.texte'),
      action: texteDuSite('libelle.connaissance.btn.creer-espace'),
    };
  });

  ngOnInit(): void {
    void this.store.chargerTout();
  }

  protected lancer(kind: string): void {
    if (kind === 'exporter') {
      void this.exporter();
      return;
    }
    if (kind === 'espace') {
      this.store.demandeCreation.set('espace');
      this.liens.open('connaissance-espaces');
      return;
    }
    this.store.demandeCreation.set('article');
    this.liens.open('connaissance-articles');
  }

  protected async exporter(): Promise<void> {
    const data = await this.store.exporter();
    if (data) telechargerFichier('connaissance-forecast.json', JSON.stringify(data, null, 2));
  }
}
