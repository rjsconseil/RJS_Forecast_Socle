import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteBadgeComponent,
} from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';
import type { ForgeSpecPayload } from '../tampon/forge.types';

interface LigneDraft {
  code: string;
  nom: string;
  description: string;
  moduleN2: string;
  transverses: string[];
}

@Component({
  selector: 'forge-formulaire',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent, Rjs2iamDirective, Rjs2iamStatusForDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    <section class="forge-card">
      <div class="forge-head-row">
        <h3>{{ 'libelle.forge.form.section-n3' | texte }}</h3>
        <button
          type="button"
          class="forge-btn forge-btn--ghost"
          attribut="NAV_RETOUR_LISTE"
          rjs2iam="15"
          rjs2iamKind="ui_navigation"
          rjs2iamTarget="1"
          (click)="store.naviguer2iam('15', '1', '/forge')"
        >
          {{ 'libelle.forge.btn.retour' | texte }}
        </button>
      </div>

      <div class="forge-grid">
        <div class="forge-field">
          <label for="forge-code">{{ 'libelle.forge.form.code' | texte }}</label>
          <input
            id="forge-code"
            type="text"
            attribut="CHAMP_CODE_N3"
            rjs2iam="9"
            rjs2iamKind="ui_field"
            rjs2iamTarget="2"
            [disabled]="mode() === 'modifier'"
            [value]="code()"
            (input)="code.set(val($event))"
          />
        </div>

        <div class="forge-field">
          <label for="forge-nom">{{ 'libelle.forge.form.nom' | texte }}</label>
          <input
            id="forge-nom"
            type="text"
            attribut="CHAMP_NOM_N3"
            rjs2iam="10"
            rjs2iamKind="ui_field"
            rjs2iamTarget="2"
            [value]="nom()"
            (input)="nom.set(val($event))"
          />
        </div>

        <div class="forge-field">
          <label for="forge-jambe">{{ 'libelle.forge.form.jambe' | texte }}</label>
          <select
            id="forge-jambe"
            attribut="CHAMP_JAMBE_N3"
            rjs2iam="12"
            rjs2iamKind="ui_field"
            rjs2iamTarget="2"
            [value]="jambe()"
            (change)="jambe.set(val($event) === 'jambe1' ? 'jambe1' : 'jambe2')"
          >
            <option value="jambe2">{{ 'libelle.forge.form.jambe2' | texte }}</option>
            <option value="jambe1">{{ 'libelle.forge.form.jambe1' | texte }}</option>
          </select>
        </div>
      </div>

      <div class="forge-field" style="margin-top: 0.75rem;">
        <label for="forge-desc">{{ 'libelle.forge.form.description' | texte }}</label>
        <textarea
          id="forge-desc"
          rows="2"
          attribut="CHAMP_DESC_N3"
          rjs2iam="11"
          rjs2iamKind="ui_field"
          rjs2iamTarget="2"
          [value]="description()"
          (input)="description.set(val($event))"
        ></textarea>
      </div>

      <label class="forge-actions" style="margin-top: 0.75rem;">
        <input type="checkbox" [checked]="genererCode()" (change)="genererCode.set(!genererCode())" />
        <span>{{ 'libelle.forge.form.generer-code' | texte }}</span>
      </label>
    </section>

    <section class="forge-card">
      <div class="forge-head-row">
        <div>
          <h3>{{ 'libelle.forge.form.section-lignes' | texte }}</h3>
          <p class="forge-muted">{{ 'libelle.forge.form.regle-lignes' | texte }}</p>
        </div>
        <button
          type="button"
          class="forge-btn"
          attribut="NAV_AJOUTER_LIGNE"
          rjs2iam="13"
          rjs2iamKind="ui_navigation"
          rjs2iamTarget="2"
          (click)="ajouterLigne()"
        >
          {{ 'libelle.forge.btn.ajouter-ligne' | texte }}
        </button>
      </div>

      @for (ligne of lignes(); track $index; let idx = $index) {
        <div class="forge-ligne-box">
          <div class="forge-grid">
            <div class="forge-field">
              <label [attr.for]="'forge-l-code-' + idx">{{ 'libelle.forge.form.ligne-code' | texte }}</label>
              <input [id]="'forge-l-code-' + idx" type="text" [value]="ligne.code" (input)="majLigne(idx, 'code', val($event))" />
            </div>
            <div class="forge-field">
              <label [attr.for]="'forge-l-nom-' + idx">{{ 'libelle.forge.form.ligne-nom' | texte }}</label>
              <input [id]="'forge-l-nom-' + idx" type="text" [value]="ligne.nom" (input)="majLigne(idx, 'nom', val($event))" />
            </div>
            <div class="forge-field">
              <label [attr.for]="'forge-l-n2-' + idx">{{ 'libelle.forge.form.ligne-n2' | texte }}</label>
              <input [id]="'forge-l-n2-' + idx" type="text" [value]="ligne.moduleN2" (input)="majLigne(idx, 'moduleN2', val($event))" />
            </div>
            <div class="forge-field">
              <label [attr.for]="'forge-l-desc-' + idx">{{ 'libelle.forge.form.ligne-desc' | texte }}</label>
              <input [id]="'forge-l-desc-' + idx" type="text" [value]="ligne.description" (input)="majLigne(idx, 'description', val($event))" />
            </div>
          </div>

          <div style="margin-top: 0.65rem;">
            <strong class="forge-muted">{{ 'libelle.forge.form.ligne-transverses' | texte }}</strong>
            <div
              class="forge-transverses-grid"
              attribut="CHAMP_TRANSVERSES_N2"
              rjs2iam="14"
              rjs2iamKind="ui_field"
              rjs2iamTarget="2"
            >
              @for (tr of store.transverses(); track tr.id) {
                <label class="forge-transverse-opt" [class.forge-transverse-opt--actif]="ligne.transverses.includes(tr.id)">
                  <span class="forge-actions">
                    <input
                      type="checkbox"
                      [checked]="ligne.transverses.includes(tr.id)"
                      (change)="basculerTransverse(idx, tr.id)"
                    />
                    <code class="forge-mono">{{ tr.id }}</code>
                    <rjs-suite-badge
                      [tone]="tr.perfTier === 'lourd' ? 'danger' : tr.perfTier === 'modere' ? 'warn' : 'ok'"
                      [label]="tr.perfTier === 'lourd' ? ('libelle.forge.form.perf-lourd' | texte) : tr.perfTier === 'modere' ? ('libelle.forge.form.perf-modere' | texte) : ('libelle.forge.form.perf-leger' | texte)"
                    />
                  </span>
                  <span class="forge-muted">{{ tr.perfWarning }}</span>
                </label>
              }
            </div>
          </div>

          @if (lignes().length > 1) {
            <div style="margin-top: 0.6rem;">
              <button type="button" class="forge-btn forge-btn--ghost" (click)="retirerLigne(idx)">
                {{ 'libelle.commun.retirer' | texte }}
              </button>
            </div>
          }
        </div>
      }

      <div class="forge-actions" style="margin-top: 1rem;">
        <button
          type="button"
          class="forge-btn"
          attribut="ACT_SIMULER_APP"
          rjs2iam="16"
          rjs2iamKind="back_action"
          rjs2iamTarget="2"
          rjs2iamBackend="56"
          [rjs2iamResult]="store.statutDe('16')"
          (click)="simuler()"
        >
          {{ 'libelle.forge.btn.simuler' | texte }}
        </button>

        @if (mode() === 'creer') {
          <button
            type="button"
            class="forge-btn forge-btn--primary"
            attribut="ACT_CREER_APP"
            rjs2iam="17"
            rjs2iamKind="back_action"
            rjs2iamTarget="1"
            rjs2iamBackend="57"
            [rjs2iamResult]="store.statutDe('17')"
            (click)="enregistrer()"
          >
            {{ 'libelle.forge.btn.creer' | texte }}
          </button>
        } @else {
          <button
            type="button"
            class="forge-btn forge-btn--primary"
            attribut="ACT_MODIFIER_APP"
            rjs2iam="18"
            rjs2iamKind="back_action"
            rjs2iamTarget="1"
            rjs2iamBackend="58"
            [rjs2iamResult]="store.statutDe('18')"
            (click)="enregistrer()"
          >
            {{ 'libelle.forge.btn.enregistrer' | texte }}
          </button>
        }
      </div>

      @if (store.dernierDryRun(); as dry) {
        <div
          class="forge-2iam-status"
          attribut="ZONE_RESULTAT_SIMUL"
          rjs2iam="22"
          [class.forge-2iam-status--ok]="dry.ok && dry.avertissements.length === 0"
          [class.forge-2iam-status--warn]="dry.ok && dry.avertissements.length > 0"
          [class.forge-2iam-status--err]="!dry.ok"
          rjs2iamStatusFor="16"
          [rjs2iamResult]="dry._2iamResult ?? null"
        >
          <strong>{{ 'libelle.forge.form.resultat-titre' | texte }}</strong>
          @for (e of dry.erreurs; track e) {
            <div>✖ {{ e }}</div>
          }
          @for (a of dry.avertissements; track a) {
            <div>⚠ {{ a }}</div>
          }
          @for (f of dry.fichiersPrevus; track f.cheminRelatif) {
            <div class="forge-mono">[{{ f.action }}] {{ f.cheminRelatif }} ({{ f.nature }})</div>
          }
        </div>
      }
    </section>
  `,
})
export class ForgeFormulairePage {
  protected readonly store = inject(ForgeStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly codeParam = signal<string | null>(null);
  protected readonly mode = computed<'creer' | 'modifier'>(() => (this.codeParam() ? 'modifier' : 'creer'));

  protected readonly code = signal('');
  protected readonly nom = signal('');
  protected readonly description = signal('');
  protected readonly jambe = signal<'jambe2' | 'jambe1'>('jambe2');
  protected readonly genererCode = signal(false);
  protected readonly lignes = signal<LigneDraft[]>([
    { code: 'principal', nom: 'Service principal', description: '', moduleN2: '', transverses: ['ops-2iam'] },
  ]);

  protected readonly val = inputValue;

  constructor() {
    const param = this.route.snapshot.paramMap.get('code');
    this.codeParam.set(param);
    if (!param) return;
    // Ouverte par son adresse, la page attend la liste des applications ; elle remplit le formulaire une seule fois.
    const remplissage = effect(() => {
      this.store.applications();
      const app = untracked(() => this.store.trouverApplication(param));
      if (!app) return;
      remplissage.destroy();
      untracked(() => {
        this.code.set(app.code);
        this.nom.set(app.nom);
        this.description.set(app.description);
        this.jambe.set(app.jambe);
        if (app.lignesService.length > 0) {
          this.lignes.set(app.lignesService.map((l) => ({
            code: l.code,
            nom: l.nom,
            description: l.description,
            moduleN2: l.moduleN2,
            transverses: [...l.transverses],
          })));
        }
      });
    });
  }

  ajouterLigne(): void {
    this.lignes.update((arr) => [
      ...arr,
      { code: '', nom: '', description: '', moduleN2: '', transverses: [] },
    ]);
  }

  retirerLigne(idx: number): void {
    this.lignes.update((arr) => arr.filter((_, i) => i !== idx));
  }

  majLigne(idx: number, champ: 'code' | 'nom' | 'description' | 'moduleN2', valeur: string): void {
    this.lignes.update((arr) => arr.map((l, i) => {
      if (i !== idx) return l;
      const next = { ...l, [champ]: valeur };
      if (champ === 'code' && !l.moduleN2 && this.code()) {
        next.moduleN2 = `${this.code()}-${valeur}`;
      }
      return next;
    }));
  }

  basculerTransverse(idx: number, transverseId: string): void {
    this.lignes.update((arr) => arr.map((l, i) => {
      if (i !== idx) return l;
      const existe = l.transverses.includes(transverseId);
      return {
        ...l,
        transverses: existe ? l.transverses.filter((t) => t !== transverseId) : [...l.transverses, transverseId],
      };
    }));
  }

  private construirePayload(): ForgeSpecPayload {
    const appCode = this.code().trim().toLowerCase();
    return {
      code: appCode,
      nom: this.nom().trim(),
      description: this.description().trim(),
      jambe: this.jambe(),
      genererCode: this.genererCode(),
      mode: this.mode(),
      lignesService: this.lignes().map((l) => ({
        code: l.code.trim().toLowerCase(),
        nom: l.nom.trim(),
        description: l.description.trim(),
        moduleN2: (l.moduleN2.trim() || `${appCode}-${l.code.trim()}`).toLowerCase(),
        transverses: [...l.transverses],
      })),
    };
  }

  async simuler(): Promise<void> {
    await this.store.simulerApplication(this.construirePayload());
  }

  async enregistrer(): Promise<void> {
    const ok = await this.store.sauvegarderApplication(this.mode(), this.construirePayload());
    if (ok) {
      this.store.naviguer2iam(
        this.mode() === 'creer' ? '17' : '18',
        '1',
        '/forge',
      );
    }
  }
}
