import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ReglageGuideComponent, type SaisieDuReglage } from '../../admin/reglage-guide.component';
import { toApiError, type ApiError } from '../../core/api-error';
import type { EffectiveParameter } from '../../core/models';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  SuiteKpiStripComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteTabsComponent,
  SuiteToolbarComponent,
  type SuiteKpi,
  type SuiteTabItem,
} from '../../suite-cadre';
import { ProgrammeStore } from '../tampon/programme.store';
import { ReglagesAcces } from '../tampon/reglages.acces';
import { FAMILLES_DE_REGLES, familleDeLaRegle, type FamilleDeRegles } from '../tampon/regles-programme';

const LIBELLES: Record<FamilleDeRegles, SuiteTabItem<FamilleDeRegles>['key']> = {
  argent: 'libelle.programme.regles.argent',
  cycles: 'libelle.programme.regles.cycles',
  capital: 'libelle.programme.regles.capital',
  gouvernance: 'libelle.programme.regles.gouvernance',
  tickets: 'libelle.programme.regles.tickets',
  mco: 'libelle.programme.regles.mco',
  outils: 'libelle.programme.regles.outils',
  savoir: 'libelle.programme.regles.savoir',
};

/** Outil « Règles » : ce qui règle le comportement de Programme et de ses services, dans la base de la Jambe 2 seule. */
@Component({
  selector: 'programme-regles-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, ReglageGuideComponent, SuiteKpiStripComponent, SuitePanelComponent, SuitePhaseComponent, SuiteTabsComponent, SuiteToolbarComponent],
  styles: `
    .regles-grille { display: grid; gap: var(--ecart-16); grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); align-items: start; }
    .regles-lecture { display: contents; border: 0; margin: 0; padding: 0; min-inline-size: 0; }
  `,
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <rjs-suite-tabs [tabs]="onglets" [(active)]="famille" />
        <rjs-suite-toolbar [searchPlaceholder]="'libelle.programme.regles.chercher' | texte" [(search)]="recherche" />
        @if (lectureSeule()) {
          <p class="suite-alert" role="note">{{ 'libelle.programme.regles.lecture-seule' | texte }}</p>
        }
        <rjs-suite-panel accent>
          <fieldset class="regles-lecture" [disabled]="lectureSeule()">
            <div class="regles-grille">
              @for (r of visibles(); track r.key) {
                <rjs-reglage-guide
                  portee="programme"
                  [reglage]="r"
                  [etat]="(r.origin === 'administration' ? 'libelle.astra.calculs.etat-regle' : 'libelle.astra.parametres.valeur-dorigine') | texte"
                  [administre]="r.origin === 'administration'"
                  [historique]="r.history"
                  [occupe]="occupe() === r.key"
                  [erreur]="refus()?.cle === r.key ? refus()!.erreur : null"
                  (enregistrer)="regler(r, $event)"
                  (retablir)="retablir(r)"
                  (relire)="lire()"
                />
              } @empty {
                <p class="suite-muted">{{ (regles() ? 'libelle.programme.cadre.aucune-donnee' : 'libelle.programme.regles.fermees') | texte }}</p>
              }
            </div>
          </fieldset>
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
})
export class ProgrammeReglesPage implements OnInit {
  private readonly acces = inject(ReglagesAcces);
  private readonly store = inject(ProgrammeStore);

  /** Les règles de Programme ; null tant qu'elles ne sont pas lues, ou si le compte n'y a pas droit. */
  protected readonly regles = signal<(EffectiveParameter & { famille: FamilleDeRegles })[] | null>(null);
  protected readonly lectureSeule = signal(false);
  protected readonly famille = signal<FamilleDeRegles>('argent');
  protected readonly recherche = signal('');
  protected readonly occupe = signal<string | null>(null);
  protected readonly refus = signal<{ cle: string; erreur: ApiError } | null>(null);

  protected readonly onglets: readonly SuiteTabItem<FamilleDeRegles>[] = FAMILLES_DE_REGLES.map((id) => ({ id, key: LIBELLES[id] }));

  /** Une recherche traverse toutes les familles ; sans elle, l'onglet ouvert décide. */
  protected readonly visibles = computed(() => {
    const mots = this.recherche().trim().toLowerCase();
    return (this.regles() ?? []).filter((r) =>
      mots ? `${r.label} ${r.description ?? ''}`.toLowerCase().includes(mots) : r.famille === this.famille());
  });

  protected readonly kpis = computed<SuiteKpi[]>(() => {
    const regles = this.regles();
    if (!regles) return [];
    const ici = regles.filter((r) => r.origin === 'administration').length;
    return [
      { id: 'regles', label: texteDuSite('libelle.programme.regles.total'), value: regles.length, tone: 'info' },
      { id: 'ici', label: texteDuSite('libelle.commun.regles-ici'), value: ici, tone: ici ? 'accent' : 'neutral' },
      { id: 'origine', label: texteDuSite('libelle.astra.parametres.valeur-dorigine'), value: regles.length - ici, tone: 'neutral' },
    ];
  });

  ngOnInit(): void {
    void this.lire();
  }

  protected async lire(): Promise<void> {
    this.refus.set(null);
    try {
      const [parametres, droits] = await Promise.all([this.acces.lister(), this.acces.droits()]);
      this.lectureSeule.set(droits.droits.parametres !== 'regler');
      this.regles.set(parametres.flatMap((p) => {
        const famille = familleDeLaRegle(p);
        return famille ? [{ ...p, famille }] : [];
      }));
    } catch (e) {
      this.store.notifier({ text: toApiError(e).message });
    }
  }

  protected regler(r: EffectiveParameter, { value, note }: SaisieDuReglage): Promise<void> {
    return this.ecrire(r, () => this.acces.regler(r.key, value, r.revision, note));
  }

  protected retablir(r: EffectiveParameter): Promise<void> {
    return this.ecrire(r, () => this.acces.retablir(r.key, r.revision));
  }

  private async ecrire(r: EffectiveParameter, geste: () => Promise<{ parameter: EffectiveParameter }>): Promise<void> {
    this.occupe.set(r.key);
    this.refus.set(null);
    try {
      const { parameter } = await geste();
      this.regles.update((liste) => liste?.map((x) => (x.key === r.key ? { ...parameter, famille: x.famille } : x)) ?? null);
      this.store.notifier({ text: texteDuSite('libelle.programme.regles.enregistree', { regle: r.label }) });
      void this.store.chargerCockpit();
    } catch (e) {
      this.refus.set({ cle: r.key, erreur: toApiError(e) });
    } finally {
      this.occupe.set(null);
    }
  }
}
