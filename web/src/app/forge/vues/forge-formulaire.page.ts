import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TextePipe } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteCheckComponent,
  SuiteFieldComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  suiteStateOptions,
} from '../../suite-cadre';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';
import type { ForgeApplicationItem, ForgeSpecPayload } from '../tampon/forge.types';

interface LigneDraft {
  code: string;
  nom: string;
  description: string;
  moduleN2: string;
  transverses: readonly string[];
}

const LIGNE_VIDE: LigneDraft = { code: '', nom: '', description: '', moduleN2: '', transverses: [] };

/**
 * Outil « Créer / Modifier N3 + N2 » : une saisie en trois temps, l'application, ses lignes de service, puis la simulation qui
 * dit quels fichiers seraient écrits avant tout enregistrement. La même page modifie une application déjà là
 * (`modifier/<code>`).
 */
@Component({
  selector: 'forge-formulaire',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    Rjs2iamDirective,
    Rjs2iamStatusForDirective,
    SuiteCheckComponent,
    SuiteFieldComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase [label]="'libelle.forge.form.section-n3' | texte">
        <button
          phaseActions
          type="button"
          class="suite-btn suite-btn-ghost"
          attribut="NAV_RETOUR_LISTE"
          rjs2iam="15"
          rjs2iamKind="ui_navigation"
          rjs2iamTarget="1"
          (click)="store.naviguer2iam('15', '1', 'forge-catalogue')"
        >
          {{ 'libelle.forge.btn.retour' | texte }}
        </button>

        <rjs-suite-panel accent>
          <div class="suite-grid-2">
            <rjs-suite-field
              name="forge-code"
              attribut="CHAMP_CODE_N3"
              rjs2iam="9"
              rjs2iamKind="ui_field"
              rjs2iamTarget="2"
              [label]="'libelle.forge.form.code' | texte"
              [disabled]="mode() === 'modifier'"
              [(value)]="code"
            />
            <rjs-suite-field
              name="forge-nom"
              attribut="CHAMP_NOM_N3"
              rjs2iam="10"
              rjs2iamKind="ui_field"
              rjs2iamTarget="2"
              [label]="'libelle.forge.form.nom' | texte"
              [(value)]="nom"
            />
            <rjs-suite-field
              name="forge-jambe"
              attribut="CHAMP_JAMBE_N3"
              rjs2iam="12"
              rjs2iamKind="ui_field"
              rjs2iamTarget="2"
              [label]="'libelle.forge.form.jambe' | texte"
              [options]="jambes"
              [(value)]="jambe"
            />
          </div>
          <rjs-suite-field
            name="forge-desc"
            kind="longtext"
            attribut="CHAMP_DESC_N3"
            rjs2iam="11"
            rjs2iamKind="ui_field"
            rjs2iamTarget="2"
            [label]="'libelle.forge.form.description' | texte"
            [(value)]="description"
          />
          <rjs-suite-check [label]="'libelle.forge.form.generer-code' | texte" [(checked)]="genererCode" />
        </rjs-suite-panel>
      </rjs-suite-phase>

      <rjs-suite-phase [label]="'libelle.forge.form.section-lignes' | texte">
        <button
          phaseActions
          type="button"
          class="suite-btn"
          attribut="NAV_AJOUTER_LIGNE"
          rjs2iam="13"
          rjs2iamKind="ui_navigation"
          rjs2iamTarget="2"
          (click)="ajouterLigne()"
        >
          {{ 'libelle.forge.btn.ajouter-ligne' | texte }}
        </button>

        <p class="suite-muted">{{ 'libelle.forge.form.regle-lignes' | texte }}</p>

        @for (ligne of lignes(); track $index; let rang = $index) {
          <rjs-suite-panel [title]="'libelle.forge.form.ligne-titre' | texte: { rang: rang + 1 }">
            @if (lignes().length > 1) {
              <button panelActions type="button" class="suite-btn suite-btn-ghost" (click)="retirerLigne(rang)">
                {{ 'libelle.commun.retirer' | texte }}
              </button>
            }
            <div class="suite-grid-2">
              <rjs-suite-field [name]="'forge-l-code-' + rang" [label]="'libelle.forge.form.ligne-code' | texte" [value]="ligne.code" (valueChange)="nommerLigne(rang, $event)" />
              <rjs-suite-field [name]="'forge-l-nom-' + rang" [label]="'libelle.forge.form.ligne-nom' | texte" [value]="ligne.nom" (valueChange)="majLigne(rang, { nom: $event })" />
              <rjs-suite-field [name]="'forge-l-n2-' + rang" [label]="'libelle.forge.form.ligne-n2' | texte" [value]="ligne.moduleN2" (valueChange)="majLigne(rang, { moduleN2: $event })" />
              <rjs-suite-field [name]="'forge-l-desc-' + rang" [label]="'libelle.forge.form.ligne-desc' | texte" [value]="ligne.description" (valueChange)="majLigne(rang, { description: $event })" />
            </div>

            <h3 class="suite-subtitle">{{ 'libelle.forge.form.ligne-transverses' | texte }}</h3>
            <div class="transverses" attribut="CHAMP_TRANSVERSES_N2" rjs2iam="14" rjs2iamKind="ui_field" rjs2iamTarget="2">
              @for (transverse of store.transverses(); track transverse.id) {
                <div class="suite-card" [class.transverse-choisi]="ligne.transverses.includes(transverse.id)">
                  <div class="suite-chips">
                    <rjs-suite-check [label]="transverse.id" [checked]="ligne.transverses.includes(transverse.id)" (checkedChange)="basculerTransverse(rang, transverse.id)" />
                    <rjs-suite-state [of]="etats.perf" [value]="transverse.perfTier" />
                  </div>
                  <span class="suite-muted">{{ transverse.perfWarning }}</span>
                </div>
              }
            </div>
          </rjs-suite-panel>
        }
      </rjs-suite-phase>

      <rjs-suite-phase [label]="'libelle.forge.form.section-valider' | texte">
        <button
          phaseActions
          type="button"
          class="suite-btn"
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
            phaseActions
            type="button"
            class="suite-btn suite-btn-primary"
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
            phaseActions
            type="button"
            class="suite-btn suite-btn-primary"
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

        @if (store.dernierDryRun(); as essai) {
          <rjs-suite-panel
            attribut="ZONE_RESULTAT_SIMUL"
            rjs2iam="22"
            rjs2iamStatusFor="16"
            [rjs2iamResult]="essai._2iamResult ?? null"
            [title]="'libelle.forge.form.resultat-titre' | texte"
          >
            @if (!essai.ok) {
              <div class="suite-alert suite-alert-error">{{ 'libelle.forge.form.resultat-erreurs' | texte }}</div>
              <ul class="suite-issues">
                @for (erreur of essai.erreurs; track erreur) {
                  <li>{{ erreur }}</li>
                }
              </ul>
            } @else if (essai.avertissements.length > 0) {
              <div class="suite-alert suite-alert-warn">{{ 'libelle.forge.form.resultat-avertissements' | texte }}</div>
            } @else {
              <div class="suite-alert suite-alert-ok">{{ 'libelle.forge.form.resultat-ok' | texte }}</div>
            }
            @for (avertissement of essai.avertissements; track avertissement) {
              <p class="suite-muted">{{ avertissement }}</p>
            }
            @if (essai.fichiersPrevus.length > 0) {
              <div class="suite-table-wrap">
                <table class="suite-table">
                  <thead>
                    <tr>
                      <th>{{ 'libelle.forge.form.col.geste' | texte }}</th>
                      <th>{{ 'libelle.forge.form.col.contenu' | texte }}</th>
                      <th>{{ 'libelle.forge.form.col.fichier' | texte }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (fichier of essai.fichiersPrevus; track fichier.cheminRelatif) {
                      <tr>
                        <td><rjs-suite-state [of]="etats.gesteFichier" [value]="fichier.action" /></td>
                        <td>{{ fichier.nature | suiteState: etats.natureFichier }}</td>
                        <td><code class="suite-code">{{ fichier.cheminRelatif }}</code></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </rjs-suite-panel>
        }
      </rjs-suite-phase>
    </div>
  `,
  styles: [`
    .transverses {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
      gap: var(--ecart-10);
    }
    .transverse-choisi {
      border-color: var(--astra-iris);
      background: var(--astra-wash);
    }
  `],
})
export class ForgeFormulairePage {
  protected readonly store = inject(ForgeStore);
  protected readonly etats = FORGE_ETATS;
  protected readonly jambes = suiteStateOptions(FORGE_ETATS.jambe);

  /** Le code de l'application à modifier, lu dans l'adresse ; sans lui, la page en crée une. */
  private readonly aModifier = inject(ActivatedRoute).snapshot.paramMap.get('code');
  protected readonly mode = computed<'creer' | 'modifier'>(() => (this.aModifier ? 'modifier' : 'creer'));

  protected readonly code = signal('');
  protected readonly nom = signal('');
  protected readonly description = signal('');
  protected readonly jambe = signal<ForgeApplicationItem['jambe']>('jambe2');
  protected readonly genererCode = signal(false);
  protected readonly lignes = signal<readonly LigneDraft[]>([
    { ...LIGNE_VIDE, code: 'principal', nom: 'Service principal', transverses: ['ops-2iam'] },
  ]);

  constructor() {
    // Le résultat d'une simulation ne vaut que pour la saisie qui l'a demandée.
    this.store.dernierDryRun.set(null);
    if (!this.aModifier) return;
    // Ouverte par son adresse, la page attend la liste des applications ; elle remplit le formulaire une seule fois.
    const remplissage = effect(() => {
      this.store.applications();
      const app = untracked(() => this.store.trouverApplication(this.aModifier));
      if (!app) return;
      remplissage.destroy();
      untracked(() => this.remplir(app));
    });
  }

  private remplir(app: ForgeApplicationItem): void {
    this.code.set(app.code);
    this.nom.set(app.nom);
    this.description.set(app.description);
    this.jambe.set(app.jambe);
    if (app.lignesService.length === 0) return;
    this.lignes.set(app.lignesService.map(({ code, nom, description, moduleN2, transverses }) => ({ code, nom, description, moduleN2, transverses })));
  }

  protected ajouterLigne(): void {
    this.lignes.update((lignes) => [...lignes, LIGNE_VIDE]);
  }

  protected retirerLigne(rang: number): void {
    this.lignes.update((lignes) => lignes.filter((_, i) => i !== rang));
  }

  protected majLigne(rang: number, saisie: Partial<LigneDraft>): void {
    this.lignes.update((lignes) => lignes.map((ligne, i) => (i === rang ? { ...ligne, ...saisie } : ligne)));
  }

  /** Le code d'une ligne propose le nom de son module, tant que personne n'en a écrit un autre. */
  protected nommerLigne(rang: number, code: string): void {
    const { moduleN2, code: avant } = this.lignes()[rang];
    const suit = this.code() !== '' && (moduleN2 === '' || moduleN2 === `${this.code()}-${avant}`);
    this.majLigne(rang, suit ? { code, moduleN2: `${this.code()}-${code}` } : { code });
  }

  protected basculerTransverse(rang: number, id: string): void {
    const choisis = this.lignes()[rang].transverses;
    this.majLigne(rang, { transverses: choisis.includes(id) ? choisis.filter((choisi) => choisi !== id) : [...choisis, id] });
  }

  private construirePayload(): ForgeSpecPayload {
    const code = this.code().trim().toLowerCase();
    return {
      code,
      nom: this.nom().trim(),
      description: this.description().trim(),
      jambe: this.jambe(),
      genererCode: this.genererCode(),
      mode: this.mode(),
      lignesService: this.lignes().map((ligne) => ({
        code: ligne.code.trim().toLowerCase(),
        nom: ligne.nom.trim(),
        description: ligne.description.trim(),
        moduleN2: (ligne.moduleN2.trim() || `${code}-${ligne.code.trim()}`).toLowerCase(),
        transverses: [...ligne.transverses],
      })),
    };
  }

  protected async simuler(): Promise<void> {
    await this.store.simulerApplication(this.construirePayload());
  }

  protected async enregistrer(): Promise<void> {
    if (!(await this.store.sauvegarderApplication(this.mode(), this.construirePayload()))) return;
    this.store.naviguer2iam(this.mode() === 'creer' ? '17' : '18', '1', 'forge-catalogue');
  }
}
