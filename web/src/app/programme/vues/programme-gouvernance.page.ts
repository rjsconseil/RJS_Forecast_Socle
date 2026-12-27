import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  type SuiteTimelineItem,
  type SuiteTone,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import type { DeliverableDetailData, DeliverableRow, GapRow, ProjectRow } from '../tampon/programme.types';

type OngletGouv = 'livrables' | 'projets' | 'arbitrages' | 'lacunes';

/** Vue 2.1 : Gouvernance Programme (Livrables L0–L4 & Porte 8/8, Projets V0–V4, Arbitrages V1–V8, Lacunes & Auto-évolution). */
@Component({
  selector: 'programme-gouvernance-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, SuiteToolbarComponent, SuiteDrawerComponent, SuiteTimelineComponent],
  styleUrls: ['../programme-ui.scss'],
  template: `
    <div class="prg-tabs" role="tablist">
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'livrables'" (click)="onglet.set('livrables')">
        {{ 'libelle.programme.gouv.onglet.livrables' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'projets'" (click)="onglet.set('projets')">
        {{ 'libelle.programme.gouv.onglet.projets' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'arbitrages'" (click)="onglet.set('arbitrages')">
        {{ 'libelle.programme.gouv.onglet.arbitrages' | texte }}
      </button>
      <button type="button" role="tab" class="prg-tab" [class.prg-tab-active]="onglet() === 'lacunes'" (click)="onglet.set('lacunes')">
        {{ 'libelle.programme.gouv.onglet.lacunes' | texte }}
      </button>
    </div>

    <rjs-suite-toolbar
      [search]="recherche()"
      [searchPlaceholder]="'libelle.programme.cadre.filtrer' | texte"
      (searchChange)="recherche.set($event)"
    >
      <button toolbarActions type="button" class="prg-btn prg-btn-primary" (click)="ouvrirCreation()">
        @if (onglet() === 'lacunes') {
          {{ 'libelle.programme.gouv.creer-lacune' | texte }}
        } @else if (onglet() === 'arbitrages') {
          {{ 'libelle.programme.gouv.creer-decision' | texte }}
        } @else {
          {{ 'libelle.programme.gouv.creer-livrable' | texte }}
        }
      </button>
    </rjs-suite-toolbar>

    @if (onglet() === 'livrables') {
      <section class="prg-panel">
        <div class="prg-table-wrap">
          <table class="prg-table">
            <thead>
              <tr>
                <th>{{ 'libelle.programme.col.code' | texte }}</th>
                <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                <th>{{ 'libelle.programme.col.maturite' | texte }}</th>
                <th>{{ 'libelle.programme.col.porte' | texte }}</th>
                <th>{{ 'libelle.programme.col.statut' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (d of livrablesFiltres(); track d.id) {
                <tr class="prg-row-click" (click)="ouvrirLivrable(d.id)">
                  <td><span class="prg-code">{{ d.code }}</span></td>
                  <td><strong>{{ d.title }}</strong></td>
                  <td><rjs-suite-badge [label]="d.maturityStage" [tone]="toneMaturite(d.maturityStage)" /></td>
                  <td>
                    <rjs-suite-badge
                      [label]="'libelle.programme.porte.ratio' | texte: { ok: d.score?.criteresValides ?? 0, total: d.score?.criteresTotal ?? 8 }"
                      [tone]="d.score?.pretPromotion ? 'ok' : 'neutral'"
                    />
                  </td>
                  <td><rjs-suite-badge [label]="d.syncStatus" [tone]="d.syncStatus === 'synchronise' || d.syncStatus === 'promu' ? 'ok' : 'warn'" /></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="prg-muted">{{ 'libelle.programme.cadre.aucune-donnee' | texte }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (onglet() === 'projets') {
      <section class="prg-panel">
        <div class="prg-table-wrap">
          <table class="prg-table">
            <thead>
              <tr>
                <th>{{ 'libelle.programme.col.code' | texte }}</th>
                <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                <th>{{ 'libelle.programme.col.actions' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of projetsFiltres(); track p.id) {
                <tr>
                  <td><span class="prg-code">{{ p.code }}</span></td>
                  <td>
                    <strong>{{ p.title }}</strong>
                    <div class="prg-muted">{{ p.ownerRole }}</div>
                  </td>
                  <td><rjs-suite-badge [label]="p.priority" [tone]="p.priority === 'P0' ? 'accent' : 'info'" /></td>
                  <td><rjs-suite-badge [label]="p.status" [tone]="toneProjet(p.status)" /></td>
                  <td>
                    <div class="prg-actions">
                      @if (p.status !== 'en_cours') {
                        <button type="button" class="prg-btn" (click)="changerStatutProjet(p, 'en_cours')">
                          {{ 'libelle.programme.gouv.demarrer-projet' | texte }}
                        </button>
                      }
                      @if (p.status !== 'termine') {
                        <button type="button" class="prg-btn prg-btn-ok" (click)="changerStatutProjet(p, 'termine')">
                          {{ 'libelle.programme.gouv.terminer-projet' | texte }}
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (onglet() === 'arbitrages') {
      <section class="prg-grid-cards">
        @for (dec of decisionsFiltrees(); track dec.id) {
          <article class="prg-card">
            <div class="prg-panel-head">
              <span class="prg-code">{{ dec.code }}</span>
              <rjs-suite-badge [label]="dec.decisionStatus" [tone]="dec.decisionStatus === 'valide' ? 'ok' : 'warn'" />
            </div>
            <strong>{{ dec.title }}</strong>
            <p class="prg-muted">{{ dec.proposal }}</p>
            @if (dec.rationale) {
              <p class="prg-pre">{{ dec.rationale }}</p>
            }
            @if (dec.decisionStatus !== 'valide') {
              <div class="prg-actions">
                <button type="button" class="prg-btn prg-btn-ok" (click)="store.arbitrerDecision(dec.id, dec.revision, 'valide', dec.rationale || dec.proposal)">
                  {{ 'libelle.programme.gouv.valider-decision' | texte }}
                </button>
                <button type="button" class="prg-btn prg-btn-warn" (click)="store.arbitrerDecision(dec.id, dec.revision, 'a_reprendre', dec.rationale)">
                  {{ 'libelle.programme.gouv.ajourner-decision' | texte }}
                </button>
              </div>
            }
          </article>
        }
      </section>
    }

    @if (onglet() === 'lacunes') {
      <section class="prg-panel">
        <div class="prg-table-wrap">
          <table class="prg-table">
            <thead>
              <tr>
                <th>{{ 'libelle.programme.col.categorie' | texte }}</th>
                <th>{{ 'libelle.programme.col.titre' | texte }}</th>
                <th>{{ 'libelle.programme.col.severite' | texte }}</th>
                <th>{{ 'libelle.programme.col.statut' | texte }}</th>
                <th>{{ 'libelle.programme.col.actions' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (g of lacunesFiltrees(); track g.id) {
                <tr>
                  <td><rjs-suite-badge [label]="g.category" [tone]="g.category === 'evolution_outil_prg' ? 'accent' : 'neutral'" /></td>
                  <td>
                    <strong>{{ g.title }}</strong>
                    @if (g.description) {
                      <div class="prg-muted">{{ g.description }}</div>
                    }
                  </td>
                  <td><rjs-suite-badge [label]="g.severity" [tone]="g.severity === 'bloquant' ? 'danger' : 'warn'" /></td>
                  <td><rjs-suite-badge [label]="g.status" [tone]="g.status === 'resolu' ? 'ok' : 'warn'" /></td>
                  <td>
                    @if (g.status !== 'resolu') {
                      <button type="button" class="prg-btn prg-btn-ok" (click)="store.resoudreLacune(g.id, g.revision)">
                        {{ 'libelle.programme.gouv.resoudre-lacune' | texte }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <!-- Tiroir 2.1.1 : Détail livrable, Porte de promotion 8/8, progression maturité et Preuves terrain -->
    <rjs-suite-drawer
      [open]="detailLivrable() !== null"
      [title]="detailLivrable()?.deliverable?.title ?? ''"
      [subtitle]="detailLivrable()?.deliverable?.code ?? ''"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="detailLivrable.set(null)"
    >
      @if (detailLivrable(); as det) {
        <div class="prg-actions">
          <rjs-suite-badge [label]="det.deliverable.maturityStage" [tone]="toneMaturite(det.deliverable.maturityStage)" />
          <rjs-suite-badge [label]="det.deliverable.syncStatus" [tone]="det.deliverable.syncStatus === 'synchronise' ? 'ok' : 'warn'" />
          @if (prochainStade(det.deliverable.maturityStage); as nextStage) {
            <button type="button" class="prg-btn prg-btn-primary" (click)="avancerMaturite(det.deliverable, nextStage)">
              {{ 'libelle.programme.gouv.avancer-maturite' | texte: { stade: nextStage } }}
            </button>
          }
        </div>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.gouv.porte-titre' | texte }}</h3>
          @for (chk of det.checks; track chk.id) {
            <div class="prg-check-row">
              <div>
                <span class="prg-code">{{ chk.criterionCode }}</span>
                <span>{{ chk.label }}</span>
              </div>
              <button
                type="button"
                class="prg-btn"
                [class.prg-btn-ok]="chk.passed"
                (click)="basculerCritere(det.deliverable.id, chk.criterionCode, chk.revision, !chk.passed)"
              >
                {{ (chk.passed ? 'libelle.programme.porte.valide' : 'libelle.programme.porte.a-valider') | texte }}
              </button>
            </div>
          }
        </section>

        <section class="prg-form">
          <h3 class="prg-panel-title">{{ 'libelle.programme.gouv.preuves-titre' | texte }}</h3>
          <rjs-suite-timeline [items]="preuvesTimeline()" [emptyText]="'libelle.programme.cadre.aucune-donnee' | texte" />
          <div class="prg-field">
            <label class="prg-field-label" for="evd-summary">{{ 'libelle.programme.champ.resume' | texte }}</label>
            <input id="evd-summary" class="prg-input" [value]="preuveResume()" (input)="preuveResume.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="evd-cmd">{{ 'libelle.programme.champ.commande' | texte }}</label>
            <input id="evd-cmd" class="prg-input" [value]="preuveCmd()" (input)="preuveCmd.set(inputValue($event))" />
          </div>
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!preuveResume().trim()" (click)="enregistrerPreuve(det.deliverable.id)">
            {{ 'libelle.programme.gouv.ajouter-preuve' | texte }}
          </button>
        </section>
      }
    </rjs-suite-drawer>

    <!-- Tiroir 2.1.2 : Création rapide Livrable / Lacune / Décision -->
    <rjs-suite-drawer
      [open]="creationOuverte()"
      [title]="titreCreation() | texte"
      [closeLabel]="'libelle.commun.fermer' | texte"
      (closed)="creationOuverte.set(false)"
    >
      <div class="prg-form">
        @if (onglet() === 'lacunes') {
          <div class="prg-field">
            <label class="prg-field-label" for="gap-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="gap-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="gap-cat">{{ 'libelle.programme.col.categorie' | texte }}</label>
            <select id="gap-cat" class="prg-select" [value]="formCat()" (change)="formCat.set(inputValue($event))">
              @for (opt of categoriesLacune; track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="gap-sev">{{ 'libelle.programme.col.severite' | texte }}</label>
            <select id="gap-sev" class="prg-select" [value]="formSev()" (change)="formSev.set(inputValue($event))">
              @for (opt of severitesLacune; track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="gap-desc">{{ 'libelle.programme.champ.description' | texte }}</label>
            <textarea id="gap-desc" class="prg-textarea" [value]="formDesc()" (input)="formDesc.set(inputValue($event))"></textarea>
          </div>
        } @else if (onglet() === 'arbitrages') {
          <div class="prg-field">
            <label class="prg-field-label" for="dec-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="dec-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dec-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="dec-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dec-prop">{{ 'libelle.programme.champ.rationale' | texte }}</label>
            <textarea id="dec-prop" class="prg-textarea" [value]="formDesc()" (input)="formDesc.set(inputValue($event))"></textarea>
          </div>
        } @else {
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-code">{{ 'libelle.programme.champ.code' | texte }}</label>
            <input id="dlv-code" class="prg-input" [value]="formCode()" (input)="formCode.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-title">{{ 'libelle.programme.champ.titre' | texte }}</label>
            <input id="dlv-title" class="prg-input" [value]="formTitre()" (input)="formTitre.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-src">{{ 'libelle.programme.champ.source-path' | texte }}</label>
            <input id="dlv-src" class="prg-input" [value]="formSource()" (input)="formSource.set(inputValue($event))" />
          </div>
          <div class="prg-field">
            <label class="prg-field-label" for="dlv-pdf">{{ 'libelle.programme.champ.pdf-path' | texte }}</label>
            <input id="dlv-pdf" class="prg-input" [value]="formPdf()" (input)="formPdf.set(inputValue($event))" />
          </div>
        }
        <div class="prg-actions">
          <button type="button" class="prg-btn prg-btn-primary" [disabled]="!formTitre().trim()" (click)="validerCreation()">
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
export class ProgrammeGouvernancePage implements OnInit {
  protected readonly store = inject(ProgrammeStore);
  protected readonly inputValue = inputValue;
  protected readonly categoriesLacune = ['profondeur', 'cas_limite', 'hors_perimetre', 'evolution_outil_prg'] as const;
  protected readonly severitesLacune = ['bloquant', 'majeur', 'mineur'] as const;

  protected readonly onglet = signal<OngletGouv>('livrables');
  protected readonly recherche = signal('');
  protected readonly detailLivrable = signal<DeliverableDetailData | null>(null);
  protected readonly creationOuverte = signal(false);

  protected readonly preuveResume = signal('');
  protected readonly preuveCmd = signal('');
  protected readonly formCode = signal('');
  protected readonly formTitre = signal('');
  protected readonly formDesc = signal('');
  protected readonly formCat = signal('profondeur');
  protected readonly formSev = signal('majeur');
  protected readonly formSource = signal('');
  protected readonly formPdf = signal('');

  protected readonly titreCreation = computed(() => {
    if (this.onglet() === 'lacunes') return 'libelle.programme.gouv.creer-lacune';
    if (this.onglet() === 'arbitrages') return 'libelle.programme.gouv.creer-decision';
    return 'libelle.programme.gouv.creer-livrable';
  });

  protected readonly livrablesFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.livrables().filter((d) => !q || `${d.code} ${d.title} ${d.maturityStage}`.toLowerCase().includes(q));
  });

  protected readonly projetsFiltres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.projets().filter((p) => !q || `${p.code} ${p.title} ${p.status}`.toLowerCase().includes(q));
  });

  protected readonly decisionsFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.decisions().filter((d) => !q || `${d.code} ${d.title} ${d.proposal}`.toLowerCase().includes(q));
  });

  protected readonly lacunesFiltrees = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.store.lacunes().filter((g) => !q || `${g.category} ${g.title} ${g.description}`.toLowerCase().includes(q));
  });

  protected readonly preuvesTimeline = computed<SuiteTimelineItem[]>(() =>
    (this.detailLivrable()?.evidences ?? []).map((e) => ({
      id: e.id,
      at: e.recordedAt,
      title: e.summary,
      detail: e.commandOrRef || undefined,
      badge: e.result,
      tone: e.result === 'pass' ? 'ok' : e.result === 'partial' ? 'warn' : 'danger',
    })),
  );

  ngOnInit(): void {
    void this.store.chargerGouvernance();
  }

  protected toneMaturite(stage: string): SuiteTone {
    if (stage === 'promu_officiel' || stage === 'pret_promotion') return 'ok';
    if (stage === 'eprouve_terrain' || stage === 'en_approfondissement') return 'info';
    return 'neutral';
  }

  protected toneProjet(status: string): SuiteTone {
    if (status === 'termine') return 'ok';
    if (status === 'en_cours') return 'info';
    if (status === 'bloque') return 'danger';
    return 'neutral';
  }

  protected prochainStade(stage: DeliverableRow['maturityStage']): DeliverableRow['maturityStage'] | null {
    const ordre: DeliverableRow['maturityStage'][] = [
      'brouillon_md',
      'ebauche_pdf',
      'en_approfondissement',
      'eprouve_terrain',
      'pret_promotion',
      'promu_officiel',
    ];
    const idx = ordre.indexOf(stage);
    return idx >= 0 && idx < ordre.length - 1 ? ordre[idx + 1] : null;
  }

  protected async ouvrirLivrable(id: string): Promise<void> {
    const det = await this.store.lireDetailLivrable(id);
    if (det) this.detailLivrable.set(det);
  }

  protected async avancerMaturite(d: DeliverableRow, next: DeliverableRow['maturityStage']): Promise<void> {
    const ok = await this.store.modifierLivrable(d.id, d.revision, { maturityStage: next });
    if (ok) await this.ouvrirLivrable(d.id);
  }

  protected async basculerCritere(id: string, code: string, rev: number, passed: boolean): Promise<void> {
    const ok = await this.store.evaluerPromotion(id, code, rev, passed);
    if (ok) await this.ouvrirLivrable(id);
  }

  protected async enregistrerPreuve(id: string): Promise<void> {
    const ok = await this.store.ajouterPreuve(id, {
      evidenceType: 'test_terrain',
      summary: this.preuveResume().trim(),
      commandOrRef: this.preuveCmd().trim(),
      result: 'pass',
    });
    if (ok) {
      this.preuveResume.set('');
      this.preuveCmd.set('');
      await this.ouvrirLivrable(id);
    }
  }

  protected changerStatutProjet(p: ProjectRow, status: ProjectRow['status']): void {
    void this.store.modifierProjet(p.id, p.revision, { status });
  }

  protected ouvrirCreation(): void {
    this.formCode.set('');
    this.formTitre.set('');
    this.formDesc.set('');
    this.formSource.set('');
    this.formPdf.set('');
    this.creationOuverte.set(true);
  }

  protected async validerCreation(): Promise<void> {
    const pid = this.store.programId();
    if (!pid) return;
    let ok = false;
    if (this.onglet() === 'lacunes') {
      ok = await this.store.creerLacune({
        programId: pid,
        category: this.formCat() as GapRow['category'],
        severity: this.formSev() as GapRow['severity'],
        title: this.formTitre().trim(),
        description: this.formDesc().trim(),
      });
    } else if (this.onglet() === 'arbitrages') {
      ok = await this.store.creerDecision({
        programId: pid,
        code: this.formCode().trim() || 'V-NEW',
        title: this.formTitre().trim(),
        proposal: this.formDesc().trim() || this.formTitre().trim(),
      });
    } else {
      const firstProj = this.store.projets()[0];
      if (!firstProj) return;
      const created = await this.store.creerLivrable({
        projectId: firstProj.id,
        code: this.formCode().trim() || 'RJSF-NEW',
        title: this.formTitre().trim(),
        deliverableType: 'document_pdf',
        sourcePath: this.formSource().trim(),
        pdfPath: this.formPdf().trim(),
      });
      ok = Boolean(created);
    }
    if (ok) this.creationOuverte.set(false);
  }
}
