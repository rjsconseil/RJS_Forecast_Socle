import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChubClient } from '../chub/chub-client.service';
import { toApiError } from '../core/api-error';
import { TextePipe } from '../core/textes';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';

export interface ChubSchemaEntry {
  demande: string;
  domaine: string;
  acteur: string;
  methode: string;
  route: string;
  effet: string;
  transport: string;
  publique: boolean;
  entree: Record<string, unknown>;
  contexte: Record<string, unknown>;
  sortie: Record<string, unknown>;
}

export interface ChubSchemasBundle {
  protocole: string;
  dialecte: string;
  total: number;
  schemas: Record<string, ChubSchemaEntry>;
}

/**
 * Explorateur OpenAPI 3.1 & JSON Schema CHUB hors-ligne (`/admin/chub-api`).
 * Lit le contrat vivant directement depuis `CHUB.CATALOGUE.SCHEMAS.LIRE` et `CHUB.CATALOGUE.OPENAPI.LIRE`,
 * sans aucun CDN externe, pour aider les développeurs N3 et les opérateurs.
 */
@Component({
  selector: 'app-admin-chub-api',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TextePipe, AppHeroComponent],
  styleUrls: ['./configuration.page.scss', './admin-pages.scss'],
  styles: ['.chub-api-scroll { max-height: 70vh; overflow-y: auto; padding-right: 0.25rem; }'],
  template: `
    <section class="page cfg-page" data-ui-pattern="page" aria-labelledby="chub-api-title">
      <rjs-app-hero
        data-sticky-hero tone="indigo" headingId="chub-api-title"
        [title]="'libelle.admin.chub-api.titre' | texte"
        [kicker]="'libelle.admin.chub-api.surtitre' | texte"
        [lead]="'libelle.admin.chub-api.intro' | texte"
        [chips]="pastilles()"
      >
        <button heroPrimary type="button" class="app-hero-action" [disabled]="chargement()" (click)="telechargerOpenApi()">
          {{ 'libelle.admin.chub-api.exporter' | texte }}
        </button>
        <button heroActions type="button" class="app-hero-action" (click)="lire()">{{ 'libelle.commun.relire' | texte }}</button>
        <a heroActions class="app-hero-action is-secondary" routerLink="/admin">{{ 'libelle.admin.module.tous-les-modules' | texte }}</a>
      </rjs-app-hero>

      @if (erreur()) {
        <p class="cfg-error" role="alert">{{ erreur() }}</p>
      }

      <section class="cfg-panel" data-ui-pattern="panel" aria-labelledby="chub-api-liste">
        <h2 id="chub-api-liste">{{ 'libelle.admin.chub-api.catalogue' | texte }}</h2>
        <div class="cfg-actions">
          <label>
            <span>{{ 'libelle.commun.rechercher' | texte }}</span>
            <input type="search" name="recherche" [ngModel]="recherche()" (ngModelChange)="recherche.set($event)" />
          </label>
          <label>
            <span>{{ 'libelle.admin.chub-api.domaine' | texte }}</span>
            <select name="domaine" [ngModel]="domaine()" (ngModelChange)="domaine.set($event)">
              <option value="">{{ 'libelle.admin.chub-api.tous-domaines' | texte }}</option>
              @for (d of domaines(); track d) {
                <option [value]="d">{{ d }}</option>
              }
            </select>
          </label>
        </div>

        @if (chargement()) {
          <p class="cfg-notice" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
        } @else {
          <p class="cfg-hint">{{ 'libelle.admin.chub-api.resultat' | texte: { nombre: filtrees().length, total: toutes().length } }}</p>
          <div class="cfg-settings-grid chub-api-scroll">
            @for (item of filtrees(); track item.demande) {
              <article class="cfg-setting" [attr.data-chub-demande]="item.demande">
                <div class="cfg-setting-head">
                  <h3><code>{{ item.demande }}</code></h3>
                  <span class="cfg-setting-state">{{ item.methode }} · {{ item.effet }}</span>
                </div>
                <p class="cfg-setting-meta">
                  <code>{{ item.route }}</code> · {{ item.domaine }} · {{ item.acteur }}
                </p>
                <details>
                  <summary>{{ 'libelle.admin.chub-api.ouvrir-schema' | texte }}</summary>
                  <pre class="adm-value">{{ formaterSchema(item) }}</pre>
                </details>
              </article>
            }
          </div>
        }
      </section>
    </section>
  `,
})
export class AdminChubApiPage implements OnInit {
  private readonly chub = inject(ChubClient);
  readonly bundle = signal<ChubSchemasBundle | null>(null);
  readonly recherche = signal('');
  readonly domaine = signal('');
  readonly chargement = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly toutes = computed<ChubSchemaEntry[]>(() => {
    const b = this.bundle();
    if (!b?.schemas) return [];
    return Object.values(b.schemas).sort((a, bItem) => a.demande.localeCompare(bItem.demande));
  });

  readonly domaines = computed<string[]>(() =>
    [...new Set(this.toutes().map((x) => x.domaine))].sort((a, b) => a.localeCompare(b)),
  );

  readonly filtrees = computed<ChubSchemaEntry[]>(() => {
    const q = this.recherche().trim().toLowerCase();
    const dom = this.domaine();
    return this.toutes().filter((x) => {
      if (dom && x.domaine !== dom) return false;
      if (!q) return true;
      return `${x.demande} ${x.domaine} ${x.acteur} ${x.route} ${x.methode}`.toLowerCase().includes(q);
    });
  });

  readonly pastilles = computed<HeroChip[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    return [
      { label: 'Protocole', value: b.protocole },
      { label: 'Demandes', value: String(b.total) },
      { label: 'Domaines', value: String(this.domaines().length) },
    ];
  });

  ngOnInit(): void {
    void this.lire();
  }

  async lire(): Promise<void> {
    this.chargement.set(true);
    this.erreur.set(null);
    try {
      this.bundle.set(await this.chub.lireDonnees<ChubSchemasBundle>('CHUB.CATALOGUE.SCHEMAS.LIRE'));
    } catch (e) {
      this.erreur.set(toApiError(e).message);
    } finally {
      this.chargement.set(false);
    }
  }

  async telechargerOpenApi(): Promise<void> {
    this.erreur.set(null);
    try {
      const spec = await this.chub.lireDonnees<Record<string, unknown>>('CHUB.CATALOGUE.OPENAPI.LIRE');
      const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rjs-forecast-chub-openapi-3.1.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      this.erreur.set(toApiError(e).message);
    }
  }

  protected formaterSchema(item: ChubSchemaEntry): string {
    return JSON.stringify({ entree: item.entree, contexte: item.contexte, sortie: item.sortie }, null, 2);
  }
}
