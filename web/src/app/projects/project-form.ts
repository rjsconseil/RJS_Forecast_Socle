import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, ApiError, newRequestKey, toApiError } from '../core/api.service';
import { CoreProject, PRIORITY_LABEL, Priority } from '../core/models';
import { FormStatusComponent } from './workspace-parts';
import { AppHeroComponent } from '../shared/app-hero.component';
import { PageResult } from '../shared/page-toolbar.component';
import { workspaceContextQuery } from '../plan/page-workspace';
import { TextePipe } from '../core/textes';
import { MentionPipe } from '../core/champs-obligatoires';

/**
 * Création et modification d'un projet, sur le gabarit de la fenêtre d'édition de la référence
 * (`entity-editor.component.ts` : en-tête, sections « 01 · Définir » / « 02 · Organiser et planifier »,
 * champs `.field`, barre `.form-actions` avec `rjs-form-status`). Ici la fenêtre est une page routée,
 * précédée de l'en-tête de page compact de la fiche projet.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-project-form',
  imports: [TextePipe, MentionPipe, ReactiveFormsModule, RouterLink, FormStatusComponent, AppHeroComponent],
  styleUrl: './entity-editor.page.scss',
  template: `
    <div class="page">
      <rjs-app-hero tone="indigo" headingId="core-project-editor-title" [kicker]="'libelle.site.project-form.noyau-projet' | texte"
        [title]="title()" [lead]="'libelle.site.project-form.posez-le-cadre-du-projet-son-etat-et-ses' | texte"
        [scope]="id() ? 'Projet ' + id() : 'Nouveau projet · brouillon'" [result]="result()" [toolsLabel]="'libelle.site.project-form.enregistrer-le-projet' | texte">
        <button heroPrimary type="submit" form="core-project-form" class="app-hero-action" [disabled]="saving() || loading() || !!loadError()">
          {{ saving() ? 'Enregistrement…' : id() ? 'Enregistrer les modifications' : 'Créer le projet' }}
        </button>
        <a heroActions class="app-hero-action is-secondary" [routerLink]="cancelLink()" [queryParams]="returnQuery()">{{ id() ? '← Retour au projet' : 'Annuler' }}</a>
      </rjs-app-hero>

      @if (loadError()) {
        <div class="empty-state" role="alert">
          <div class="empty-mark">!</div>
          <h2>{{ 'libelle.commun.projet-indisponible' | texte }}</h2>
          <p>{{ loadError() }}</p>
          <a class="btn btn-secondary" routerLink="/projects" [queryParams]="returnQuery()">{{ 'libelle.site.project-form.retour-aux-projets' | texte }}</a>
        </div>
      } @else {
        <section class="entity-editor-panel" [attr.aria-label]="title()">
          <div class="modal-head">
            <div>
              <p class="eyebrow">{{ 'libelle.site.project-form.informations-du-projet' | texte }}</p>
              <h2>{{ title() }}</h2>
              @if (id()) {
                <p class="entity-id">{{ 'libelle.site.project-form.identifiant' | texte }} <code>{{ id() }}</code></p>
              }
            </div>
          </div>
          <form id="core-project-form" class="editor-form" [formGroup]="form" [attr.aria-busy]="saving() || loading()" (ngSubmit)="submit()">
            <fieldset class="editor-fields" [disabled]="saving() || loading()">
              <h3 class="editor-section-title">{{ 'libelle.site.project-form.01-definir-le-projet' | texte }}</h3>
              <label class="field field-full"
                >{{ 'libelle.site.project-form.nom-du-projet' | texte }} <span class="field-requirement">{{ 'libelle.commun.obligatoire' | texte }}</span>
                <input
                  formControlName="title"
                  maxlength="200"
                  required
                  [placeholder]="'libelle.site.project-form.ex-preparer-mon-installation' | texte"
                  aria-describedby="project-hint-title"
                />
                <small class="field-hint" id="project-hint-title"
                  >{{ 'libelle.site.project-form.un-nom-court-qui-decrit-le-resultat-a-at' | texte }}</small
                >
              </label>
              <label class="field field-full"
                >{{ 'libelle.site.project-form.resume-et-perimetre' | texte | mention: 'projet' : 'description' }}
                <textarea
                  formControlName="description"
                  rows="6"
                  [placeholder]="'libelle.site.project-form.resultat-attendu-contexte-ce-que-le-proj' | texte"
                ></textarea>
              </label>

              <h3 class="editor-section-title">{{ 'libelle.site.project-form.02-organiser-et-planifier' | texte }}</h3>
              <label class="field"
                >{{ 'libelle.commun.priorite' | texte }}
                <select formControlName="priority">
                  @for (p of priorities; track p[0]) {
                    <option [value]="p[0]">{{ p[1] }}</option>
                  }
                </select>
              </label>
              <label class="field"
                >{{ 'libelle.site.project-form.date-de-debut-prevue' | texte | mention: 'projet' : 'startDate' }}
                <input type="date" formControlName="startDate" />
              </label>
              <label class="field"
                >{{ 'libelle.site.project-form.echeance-cible' | texte | mention: 'projet' : 'dueDate' }}
                <input type="date" formControlName="dueDate" />
              </label>
              @if (planningHint()) {
                <p class="field field-full editor-planning-hint" role="status">{{ planningHint() }}</p>
              }
              <p class="field-hint field-full">
                {{ 'libelle.site.project-form.l-etat-et-les-chiffres-agreges-sont-calc' | texte }}
              </p>
            </fieldset>

            @if (error()?.isConflict) {
              <div class="editor-conflict" role="alert">
                <p>{{ 'libelle.commun.votre-saisie-est-conservee-vous-pouvez-r' | texte }}</p>
                <div class="editor-conflict-actions">
                  <button type="button" class="btn btn-secondary" (click)="reloadCurrent()">{{ 'libelle.commun.relire-la-version-actuelle' | texte }}</button>
                  <button type="button" class="btn btn-secondary" (click)="rebase()">{{ 'libelle.commun.reappliquer-ma-saisie' | texte }}</button>
                </div>
              </div>
            }

            <div class="form-actions">
              <rjs-form-status
                [busy]="saving()"
                [dirty]="form.dirty"
                [touched]="form.touched"
                [invalid]="form.invalid"
                [error]="errorText()"
              />
              <span class="form-spacer"></span>
              <a class="btn btn-secondary" [routerLink]="cancelLink()" [queryParams]="returnQuery()">{{ 'libelle.commun.annuler' | texte }}</a>
              <button class="btn btn-primary" type="submit" [disabled]="saving() || loading()">
                {{ saving() ? 'Enregistrement…' : id() ? 'Enregistrer' : 'Créer le projet' }}
              </button>
            </div>
          </form>
        </section>
      }
    </div>
  `,
})
export class ProjectForm implements OnInit {
  readonly id = input<string>();
  private api = inject(Api);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private query = toSignal(this.route.queryParams, { initialValue: this.route.snapshot.queryParams });
  protected returnQuery = computed(() => {
    this.query();
    return workspaceContextQuery(this.router.url, '/projects');
  });

  protected priorities = Object.entries(PRIORITY_LABEL) as [Priority, string][];
  protected saving = signal(false);
  protected loading = signal(false);
  protected error = signal<ApiError | null>(null);
  protected loadError = signal<string | null>(null);
  private revision = 0;
  // Une seule demande logique par formulaire de création : une nouvelle tentative réutilise la même clé.
  private requestKey = newRequestKey();

  protected form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true }),
    priority: new FormControl<Priority>('medium', { nonNullable: true }),
    startDate: new FormControl('', { nonNullable: true }),
    dueDate: new FormControl('', { nonNullable: true }),
  });

  protected title = computed(() => (this.id() ? 'Modifier le projet' : 'Nouveau projet'));
  protected cancelLink = computed(() => (this.id() ? ['/projects', this.id()!] : ['/projects']));
  protected errorText = computed(() => {
    const e = this.error();
    return e ? `${e.body.action ?? 'Action'} refusée : ${e.message}` : '';
  });
  protected result = computed<PageResult | null>(() => {
    const error = this.loadError() || this.errorText();
    if (error) return { message: error, tone: 'danger' };
    if (this.loading()) return { message: 'Lecture du projet…', tone: 'info' };
    return this.saving() ? { message: 'Enregistrement en cours…', tone: 'info' } : null;
  });

  private values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  /** Simple repère de lecture (référence `planningHint`) : aucune règle n'empêche l'enregistrement. */
  protected planningHint = computed(() => {
    const { startDate, dueDate } = this.values();
    return startDate && dueDate && startDate > dueDate
      ? 'À vérifier : la date de début dépasse l’échéance. Vous pouvez conserver ce décalage pour le suivre.'
      : '';
  });

  async ngOnInit() {
    if (!this.id()) return;
    this.loading.set(true);
    try {
      this.fill((await this.api.project(this.id()!)).project);
    } catch (err) {
      this.loadError.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  private fill(p: CoreProject) {
    this.revision = p.revision;
    this.form.setValue({
      title: p.title,
      description: p.description,
      priority: p.priority,
      startDate: p.startDate ?? '',
      dueDate: p.dueDate ?? '',
    });
  }

  async submit() {
    if (this.saving() || this.loading() || this.loadError()) return;
    const v = this.form.getRawValue();
    if (!v.title.trim()) {
      this.form.markAllAsTouched();
      this.error.set(new ApiError(400, { code: 'VALIDATION', action: null, message: 'Le nom est obligatoire.' }));
      return;
    }
    const body = { ...v, startDate: v.startDate || null, dueDate: v.dueDate || null };
    this.saving.set(true);
    this.error.set(null);
    try {
      const r = this.id()
        ? await this.api.updateProject(this.id()!, { ...body, expectedRevision: this.revision })
        : await this.api.createProject({ ...body, requestKey: this.requestKey });
      await this.router.navigate(['/projects', r.project.id], { queryParams: this.returnQuery() });
    } catch (err) {
      this.error.set(toApiError(err));
    } finally {
      this.saving.set(false);
    }
  }

  async reloadCurrent() {
    this.fill((await this.api.project(this.id()!)).project);
    this.error.set(null);
  }

  async rebase() {
    this.revision = (await this.api.project(this.id()!)).project.revision;
    this.error.set(null);
  }
}
