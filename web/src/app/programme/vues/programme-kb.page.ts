import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteMarkdownViewComponent,
  SuiteToolbarComponent,
  type SuiteTone,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { KbArticleRow, KbDetailData } from '../tampon/programme.types';

/** Vue 2.3 (V2) : Base de Connaissance vivante — rendu éditorial structuré + édition complète en ligne + Export JSON. */
@Component({
  selector: 'programme-kb-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteToolbarComponent, SuiteBadgeComponent, SuiteDrawerComponent, SuiteMarkdownViewComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <section class="prg-phase" data-cockpit-phase="act">
      <p class="prg-phase-tag">{{ 'libelle.programme.phase.agir' | texte }}</p>

      <rjs-suite-toolbar
        [search]="recherche()"
        [searchPlaceholder]="'libelle.programme.kb.recherche' | texte"
        (searchChange)="changerRecherche($event)"
      >
        <select toolbarFilters class="prg-select" [value]="filtreCat()" (change)="filtreCat.set(inputValue($event))">
          <option value="">{{ 'libelle.programme.cadre.tous' | texte }}</option>
          @for (opt of categoriesKb; track opt) {
            <option [value]="opt" [selected]="opt === filtreCat()">{{ opt }}</option>
          }
        </select>
        <button toolbarActions type="button" class="prg-btn" (click)="rechercherSql()">
          {{ 'libelle.programme.kb.chercher-sql' | texte }}
        </button>
        <button toolbarActions type="button" class="prg-btn" [disabled]="store.actionEnCours()" (click)="exporterJson()">
          {{ 'libelle.programme.kb.exporter' | texte }}
        </button>
        <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreation()">
          {{ 'libelle.programme.kb.creer' | texte }}
        </button>
      </rjs-suite-toolbar>

      <section class="prg-grid-cards">
        @for (art of articlesFiltres(); track art.id) {
          <article
            class="prg-card prg-card-clickable"
            tabindex="0"
            role="button"
            (click)="ouvrirDetail(art.id)"
            (keydown.enter)="ouvrirDetail(art.id)"
          >
            <div class="prg-panel-head">
              <span class="prg-code">{{ art.code }}</span>
              <div class="prg-actions">
                <rjs-suite-badge [label]="art.category" tone="info" />
                <rjs-suite-badge [label]="art.status" [tone]="toneStatut(art.status)" />
              </div>
            </div>
            <strong>{{ art.title }}</strong>
            <p class="prg-muted">{{ art.summary }}</p>
            @if (art.sourceTicketCode) {
              <span class="prg-code">{{ 'libelle.programme.kb.source-ref' | texte: { code: art.sourceTicketCode } }}</span>
            }
            @if (art.tags.length) {
              <div class="prg-actions">
                @for (tag of art.tags; track tag) {
                  <rjs-suite-badge [label]="tag" tone="neutral" />
                }
              </div>
            }
          </article>
        } @empty {
          <p class="prg-muted">{{ 'libelle.programme.kb.aucun' | texte }}</p>
        }
      </section>
    </section>

    <!-- Tiroir 2.3.1 : Lecture structurée Markdown + Édition complète en ligne -->
    <rjs-suite-drawer
      [open]="detail() !== null"
      [title]="detail()?.article?.title ?? ''"
      [subtitle]="detail()?.article?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="fermerDetail()"
    >
      @if (detail(); as det) {
        <div class="prg-actions">
          <rjs-suite-badge [label]="det.article.category" tone="info" />
          <rjs-suite-badge [label]="det.article.status" [tone]="toneStatut(det.article.status)" />
          @if (det.sourceTicket; as src) {
            <rjs-suite-badge [label]="'libelle.programme.kb.source-ref' | texte: { code: src.code }" tone="accent" />
          }
        </div>

        @if (!editionActive()) {
          <p class="prg-muted">{{ det.article.summary }}</p>
          <rjs-suite-markdown-view
            [content]="det.article.content"
            [copyLabel]="'libelle.programme.kb.copier' | texte"
            [copiedLabel]="'libelle.programme.kb.copie' | texte"
          />
          <div class="prg-actions">
            <button type="button" class="prg-btn prg-btn-primary" (click)="demarrerEdition(det.article)">
              {{ 'libelle.programme.kb.editer' | texte }}
            </button>
            @if (det.article.status !== 'publie') {
              <button type="button" class="prg-btn prg-btn-ok" (click)="changerStatut(det.article, 'publie')">
                {{ 'libelle.programme.kb.publier' | texte }}
              </button>
            }
            @if (det.article.status !== 'archive') {
              <button type="button" class="prg-btn prg-btn-warn" (click)="changerStatut(det.article, 'archive')">
                {{ 'libelle.programme.kb.archiver' | texte }}
              </button>
            }
          </div>
        } @else {
          <div class="prg-form">
            <div class="prg-field">
              <label class="prg-field-label" for="kb-edit-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
              <input id="kb-edit-title" class="prg-input" [value]="editTitre()" (input)="editTitre.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="kb-edit-cat">{{ 'libelle.programme.col.categorie' | texte }}</label>
              <select id="kb-edit-cat" class="prg-select" [value]="editCat()" (change)="editCat.set(inputValue($event))">
                @for (opt of categoriesKb; track opt) {
                  <option [value]="opt" [selected]="opt === editCat()">{{ opt }}</option>
                }
              </select>
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="kb-edit-sum">{{ 'libelle.programme.champ.resume' | texte }}</label>
              <input id="kb-edit-sum" class="prg-input" [value]="editSummary()" (input)="editSummary.set(inputValue($event))" />
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="kb-edit-body">{{ 'libelle.programme.champ.contenu' | texte }}</label>
              <textarea id="kb-edit-body" class="prg-textarea" [value]="editContent()" (input)="editContent.set(inputValue($event))"></textarea>
            </div>
            <div class="prg-field">
              <label class="prg-field-label" for="kb-edit-tags">{{ 'libelle.programme.champ.tags' | texte }}</label>
              <input id="kb-edit-tags" class="prg-input" [value]="editTags()" (input)="editTags.set(inputValue($event))" />
            </div>
            <div class="prg-actions">
              <button
                type="button"
                class="prg-btn prg-btn-primary"
                [disabled]="!editTitre().trim() || !editSummary().trim() || !editContent().trim()"
                (click)="enregistrerEdition(det.article)"
              >
                {{ 'libelle.commun.enregistrer' | texte }}
              </button>
              <button type="button" class="prg-btn" (click)="editionActive.set(false)">
                {{ 'libelle.commun.annuler' | texte }}
              </button>
            </div>
          </div>
        }
      }
    </rjs-suite-drawer>

    <!-- Tiroir création article KB -->
    <rjs-suite-drawer
      [open]="creationOuverte()"
      [title]="'libelle.programme.kb.creer' | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationOuverte.set(false)"
    >
      <div class="prg-form">
        <div class="prg-field">
          <label class="prg-field-label" for="kb-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
          <input id="kb-title" class="prg-input" [value]="newTitre()" (input)="newTitre.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="kb-cat">{{ 'libelle.programme.col.categorie' | texte }}</label>
          <select id="kb-cat" class="prg-select" [value]="newCat()" (change)="newCat.set(inputValue($event))">
            @for (opt of categoriesKb; track opt) {
              <option [value]="opt" [selected]="opt === newCat()">{{ opt }}</option>
            }
          </select>
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="kb-sum">{{ 'libelle.programme.champ.resume' | texte }}</label>
          <input id="kb-sum" class="prg-input" [value]="newSummary()" (input)="newSummary.set(inputValue($event))" />
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="kb-body">{{ 'libelle.programme.champ.contenu' | texte }}</label>
          <textarea id="kb-body" class="prg-textarea" [value]="newContent()" (input)="newContent.set(inputValue($event))"></textarea>
        </div>
        <div class="prg-field">
          <label class="prg-field-label" for="kb-tags">{{ 'libelle.programme.champ.tags' | texte }}</label>
          <input id="kb-tags" class="prg-input" [value]="newTags()" (input)="newTags.set(inputValue($event))" />
        </div>
        <div class="prg-actions">
          <button
            type="button"
            class="prg-btn prg-btn-primary"
            [disabled]="!newTitre().trim() || !newSummary().trim() || !newContent().trim()"
            (click)="creerArticle()"
          >
            {{ 'libelle.commun.enregistrer' | texte }}
          </button>
          <button type="button" class="prg-btn" (click)="creationOuverte.set(false)">
            {{ 'libelle.commun.annuler' | texte }}
          </button>
        </div>
      </div>
    </rjs-suite-drawer>
  `,
})
export class ProgrammeKbPage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly categoriesKb = ['procedure', 'runbook', 'incident_resolu', 'architecture', 'postmortem'] as const;

  protected readonly recherche = signal('');
  private readonly resultatServeur = signal(false);
  protected readonly filtreCat = signal('');
  protected readonly detail = signal<KbDetailData | null>(null);
  protected readonly editionActive = signal(false);
  protected readonly creationOuverte = signal(false);

  protected readonly editTitre = signal('');
  protected readonly editCat = signal('procedure');
  protected readonly editSummary = signal('');
  protected readonly editContent = signal('');
  protected readonly editTags = signal('');

  protected readonly newTitre = signal('');
  protected readonly newCat = signal('procedure');
  protected readonly newSummary = signal('');
  protected readonly newContent = signal('');
  protected readonly newTags = signal('');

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

  protected toneStatut(st: string): SuiteTone {
    if (st === 'publie') return 'ok';
    if (st === 'archive') return 'neutral';
    return 'warn';
  }

  protected fermerDetail(): void {
    this.editionActive.set(false);
    this.detail.set(null);
  }

  protected async ouvrirDetail(id: string): Promise<void> {
    this.editionActive.set(false);
    const det = await this.store.lireDetailKb(id);
    if (det) this.detail.set(det);
  }

  protected demarrerEdition(art: KbArticleRow): void {
    this.editTitre.set(art.title);
    this.editCat.set(art.category);
    this.editSummary.set(art.summary);
    this.editContent.set(art.content);
    this.editTags.set(art.tags.join(', '));
    this.editionActive.set(true);
  }

  protected async enregistrerEdition(art: KbArticleRow): Promise<void> {
    const tags = this.editTags().split(',').map((t) => t.trim()).filter(Boolean);
    const ok = await this.store.modifierKb(art.id, art.revision, {
      title: this.editTitre().trim(),
      category: this.editCat() as KbArticleRow['category'],
      summary: this.editSummary().trim(),
      content: this.editContent().trim(),
      tags,
    });
    if (ok) await this.ouvrirDetail(art.id);
  }

  protected async changerStatut(art: KbArticleRow, status: KbArticleRow['status']): Promise<void> {
    const ok = await this.store.modifierKb(art.id, art.revision, { status });
    if (ok) await this.ouvrirDetail(art.id);
  }

  protected ouvrirCreation(): void {
    this.newTitre.set('');
    this.newSummary.set('');
    this.newContent.set('');
    this.newTags.set('');
    this.creationOuverte.set(true);
  }

  protected async creerArticle(): Promise<void> {
    const tags = this.newTags().split(',').map((t) => t.trim()).filter(Boolean);
    const created = await this.store.creerKb({
      programId: this.store.programId(),
      title: this.newTitre().trim(),
      category: this.newCat() as KbArticleRow['category'],
      summary: this.newSummary().trim(),
      content: this.newContent().trim(),
      tags,
    });
    if (created) {
      this.creationOuverte.set(false);
      await this.ouvrirDetail(created.id);
    }
  }

  protected async exporterJson(): Promise<void> {
    const bundle = await this.store.exporterKb();
    if (!bundle) return;
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rjs-forecast-kb-${bundle.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
