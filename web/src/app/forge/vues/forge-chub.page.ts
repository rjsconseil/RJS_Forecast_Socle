import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { formatNumber } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SUITE_PAGE,
  SuiteBadgeComponent,
  SuiteCheckComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFilterComponent,
  SuiteKpiStripComponent,
  SuiteMoreComponent,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteToolbarComponent,
  SuiteValueComponent,
  suiteState,
  suiteStateOptions,
  type SuiteFact,
  type SuiteKpi,
  type SuiteOption,
} from '../../suite-cadre';
import { FORGE_ETATS } from '../forge.etats';
import { ForgeStore } from '../tampon/forge.store';
import type {
  ChubCelluleConfig,
  ChubModeLivraison,
  ChubModeTopologie,
  ChubOrigineParametre,
  ChubTopologieConfig,
  ForgeChubConfigPayload,
} from '../tampon/forge.types';

const CAPACITES = [1000, 10000, 100000] as const;

/**
 * Outil « Console Paramètres CHUB » : régler la topologie des CHUB (mode, instances, cellules), toujours par une simulation
 * avant d'appliquer, puis lire le registre de tous leurs paramètres : d'où vient chaque valeur, à quoi elle sert. Un secret
 * n'est jamais montré.
 */
@Component({
  selector: 'forge-chub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe,
    Rjs2iamDirective,
    Rjs2iamStatusForDirective,
    SuiteBadgeComponent,
    SuiteCheckComponent,
    SuiteFactsComponent,
    SuiteFieldComponent,
    SuiteFilterComponent,
    SuiteKpiStripComponent,
    SuiteMoreComponent,
    SuitePanelComponent,
    SuitePhaseComponent,
    SuiteStateComponent,
    SuiteStatePipe,
    SuiteToolbarComponent,
    SuiteValueComponent,
  ],
  template: `
    <div class="astra-page">
      <rjs-suite-phase step="etat">
        <rjs-suite-kpi-strip [items]="kpis()" />
        <rjs-suite-facts [items]="reperes()" />
      </rjs-suite-phase>

      <rjs-suite-phase step="agir">
        <button
          phaseActions
          type="button"
          class="suite-btn"
          attribut="ACT_CHUB_SIMULER"
          rjs2iam="46"
          rjs2iamKind="back_action"
          rjs2iamTarget="40"
          rjs2iamBackend="93"
          [rjs2iamResult]="store.statutDe('46')"
          [disabled]="store.chargement()"
          (click)="simuler()"
        >
          {{ 'libelle.forge.btn.chub-simuler' | texte }}
        </button>
        <button
          phaseActions
          type="button"
          class="suite-btn suite-btn-primary"
          attribut="ACT_CHUB_APPLIQUER"
          rjs2iam="47"
          rjs2iamKind="back_action"
          rjs2iamTarget="40"
          rjs2iamBackend="94"
          [rjs2iamResult]="store.statutDe('47')"
          [disabled]="!peutAppliquer() || store.chargement()"
          (click)="appliquer()"
        >
          {{ 'libelle.forge.btn.chub-appliquer' | texte }}
        </button>
        <button phaseActions type="button" class="suite-btn suite-btn-ghost" [disabled]="store.chargement()" (click)="reprendreLesValeursActives()">
          {{ 'libelle.forge.btn.chub-reinitialiser' | texte }}
        </button>

        <div class="suite-stack" attribut="ZONE_RESULTAT_CHUB" rjs2iam="49" [rjs2iamStatusFor]="resultat().geste" [rjs2iamResult]="resultat().trace">
          @if (store.dernierDryRunChub(); as essai) {
            <rjs-suite-panel [title]="'libelle.forge.chub.resultat.titre' | texte">
              <rjs-suite-state panelActions [of]="etats.conformite" [value]="essai.ok ? 'conforme' : 'ecarts'" />
              @for (erreur of essai.erreurs; track erreur) {
                <div class="suite-alert suite-alert-error">{{ erreur }}</div>
              }
              @for (avertissement of essai.avertissements; track avertissement) {
                <div class="suite-alert suite-alert-warn">{{ avertissement }}</div>
              }
              @if (essai.modifications.length > 0) {
                <div class="suite-table-wrap">
                  <table class="suite-table">
                    <thead>
                      <tr>
                        <th>{{ 'libelle.forge.chub.col.nom' | texte }}</th>
                        <th>{{ 'libelle.astra.historique.avant' | texte }}</th>
                        <th>{{ 'libelle.astra.historique.apres' | texte }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (changement of essai.modifications; track changement.champ) {
                        <tr>
                          <td><code class="suite-code">{{ changement.champ }}</code></td>
                          <td><rjs-suite-value [text]="changement.avant" /></td>
                          <td><rjs-suite-value [text]="changement.apres" /></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else if (essai.ok) {
                <p class="suite-muted">{{ 'libelle.forge.chub.resultat.sans-changement' | texte }}</p>
              }
            </rjs-suite-panel>
          } @else if (store.dernierApplyChub(); as applique) {
            <div class="suite-alert suite-alert-ok">
              <strong>{{ 'libelle.forge.chub.resultat.applique' | texte }}</strong>
              <span>{{ applique._2iamResult?.summary }}</span>
              <code class="suite-code">{{ applique.fichierEcrit }}</code>
            </div>
          } @else {
            <p class="suite-muted">{{ 'libelle.forge.chub.dryrun-requis' | texte }}</p>
          }
        </div>

        <rjs-suite-panel [title]="'libelle.forge.chub.volet1.titre' | texte" accent>
          <p class="suite-muted">{{ 'libelle.forge.chub.volet1.desc' | texte }}</p>
          <div class="suite-grid-2">
            <rjs-suite-field
              name="chub-mode"
              attribut="CHAMP_CHUB_MODE"
              rjs2iam="42"
              rjs2iamKind="ui_field"
              rjs2iamTarget="40"
              [label]="'libelle.forge.chub.mode' | texte"
              [options]="modes"
              [(value)]="mode"
            />
            <rjs-suite-field name="chub-livraison" [label]="'libelle.forge.chub.livraison' | texte" [options]="livraisons" [(value)]="modeLivraison" />
            <rjs-suite-field name="chub-entete" [label]="'libelle.forge.chub.entete' | texte" [(value)]="enteteCible" />
          </div>
          <div class="suite-actions">
            <rjs-suite-check
              attribut="CHAMP_CHUB_MULTI_ACTIF"
              rjs2iam="43"
              rjs2iamKind="ui_field"
              rjs2iamTarget="40"
              [label]="'libelle.forge.chub.multi-actif' | texte"
              [checked]="multiInstancesActif()"
              (checkedChange)="changerMultiActif($event)"
            />
            <rjs-suite-check [label]="'libelle.forge.chub.mco-actif' | texte" [(checked)]="ordonnanceurMcoActif" />
          </div>

          <div class="suite-stack" attribut="CHAMP_CHUB_NB_INSTANCES" rjs2iam="44" rjs2iamKind="ui_field" rjs2iamTarget="40">
            <div class="suite-grid-2">
              <rjs-suite-field
                name="chub-j1-nb"
                kind="number"
                min="1"
                max="32"
                [label]="'libelle.forge.chub.nb-instances-j1' | texte"
                [disabled]="!multiInstancesActif() || mode() === 'jambe2-seule'"
                [(value)]="jambe1NbInstances"
              />
              <rjs-suite-field
                name="chub-j2-nb"
                kind="number"
                min="1"
                max="32"
                [label]="'libelle.forge.chub.nb-instances-j2' | texte"
                [disabled]="!multiInstancesActif() || mode() === 'jambe1-seule'"
                [(value)]="jambe2NbInstances"
              />
            </div>

            <div class="suite-panel-head">
              <h3 class="suite-subtitle">{{ 'libelle.forge.chub.cellules.titre' | texte }}</h3>
              <button type="button" class="suite-btn" [disabled]="!multiInstancesActif()" (click)="ajouterCellule()">
                {{ 'libelle.forge.chub.btn.ajouter-cellule' | texte }}
              </button>
            </div>
            <p class="suite-muted">{{ (cellules().length > 0 ? 'libelle.forge.chub.cellules.desc' : 'libelle.forge.chub.cellules.vide') | texte }}</p>
            @for (cellule of cellules(); track $index; let rang = $index) {
              <div class="suite-card cellule">
                <rjs-suite-field [name]="'chub-cel-id-' + rang" [label]="'libelle.forge.chub.cellule.id' | texte" [value]="cellule.cellId" (valueChange)="majCellule(rang, { cellId: $event })" />
                <rjs-suite-field [name]="'chub-cel-cap-' + rang" [label]="'libelle.forge.chub.cellule.capacite' | texte" [options]="capacites" [value]="'' + cellule.capaciteCible" (valueChange)="changerCapacite(rang, $event)" />
                <rjs-suite-field [name]="'chub-cel-strat-' + rang" [label]="'libelle.forge.chub.cellule.strategie' | texte" [options]="strategies" [value]="cellule.strategie" (valueChange)="majCellule(rang, { strategie: $event })" />
                <rjs-suite-field [name]="'chub-cel-port-' + rang" kind="number" min="1024" max="65535" [label]="'libelle.forge.chub.cellule.port' | texte" [value]="cellule.port" (valueChange)="majCellule(rang, { port: $event })" />
                <rjs-suite-field [name]="'chub-cel-env-' + rang" [label]="'libelle.forge.chub.cellule.pg-env' | texte" [value]="cellule.pgUrlEnv" (valueChange)="majCellule(rang, { pgUrlEnv: $event })" />
                <button type="button" class="suite-btn suite-btn-ghost" (click)="retirerCellule(rang)">{{ 'libelle.commun.retirer' | texte }}</button>
              </div>
            }
          </div>
        </rjs-suite-panel>

        <rjs-suite-panel attribut="ZONE_TABLE_CHUB" rjs2iam="48" rjs2iamKind="ui_field" rjs2iamTarget="40" [title]="'libelle.forge.chub.table-titre' | texte">
          <button panelActions type="button" class="suite-btn suite-btn-ghost" (click)="store.chargerParametresChub()">
            {{ 'libelle.forge.btn.rafraichir' | texte }}
          </button>
          <p class="suite-muted">{{ 'libelle.forge.chub.table-desc' | texte }}</p>
          <rjs-suite-toolbar
            attribut="CHAMP_CHUB_FILTRE"
            rjs2iam="45"
            rjs2iamKind="ui_field"
            rjs2iamTarget="40"
            [searchPlaceholder]="'libelle.forge.chub.filtre.recherche' | texte"
            [(search)]="filtreTexte"
          >
            <rjs-suite-filter toolbarFilters [label]="'libelle.object-management.object-management.categorie' | texte" [options]="categories()" [(value)]="filtreCategorie" />
            <rjs-suite-filter toolbarFilters [label]="'libelle.commun.origine' | texte" [options]="origines" [(value)]="filtreOrigine" />
            <rjs-suite-filter toolbarFilters [label]="'libelle.forge.chub.col.amont' | texte" [options]="amonts()" [(value)]="filtreAmont" />
            <rjs-suite-filter toolbarFilters [label]="'libelle.forge.chub.col.aval' | texte" [options]="avals()" [(value)]="filtreAval" />
            <button toolbarActions type="button" class="suite-btn suite-btn-ghost" (click)="effacerFiltres()">{{ 'libelle.forge.chub.filtre.effacer' | texte }}</button>
          </rjs-suite-toolbar>

          @if (parametres().length === 0) {
            <p class="suite-muted">{{ 'libelle.forge.chub.table.vide' | texte }}</p>
          } @else {
            <div class="suite-table-wrap">
              <table class="suite-table">
                <thead>
                  <tr>
                    <th>{{ 'libelle.forge.chub.col.amont' | texte }}</th>
                    <th>{{ 'libelle.forge.chub.col.aval' | texte }}</th>
                    <th>{{ 'libelle.forge.chub.col.nom' | texte }}</th>
                    <th>{{ 'libelle.object-management.object-management.valeur' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (parametre of parametres().slice(0, montres()); track parametre.id) {
                    <tr>
                      <td>{{ parametre.amont }}</td>
                      <td>{{ parametre.aval }}</td>
                      <td>
                        <code class="suite-code">{{ parametre.nom }}</code>
                        <div class="suite-muted">{{ parametre.description }}</div>
                        <div class="suite-chips">
                          <span class="suite-muted">{{ parametre.origine | suiteState: etats.origine }} · {{ parametre.categorie }}</span>
                          @if (parametre.modifiableUi) {
                            <rjs-suite-badge tone="ok" [label]="'libelle.forge.chub.badge.pilotable' | texte" />
                          }
                        </div>
                      </td>
                      <td>
                        <rjs-suite-value [text]="parametre.valeur" />
                        @if (parametre.masqueSecret) {
                          <rjs-suite-badge tone="warn" [label]="'libelle.forge.chub.badge.masque' | texte" />
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <rjs-suite-more [total]="parametres().length" [(shown)]="montres" />
          }
        </rjs-suite-panel>
      </rjs-suite-phase>
    </div>
  `,
  styles: [`
    .cellule {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      align-items: end;
      gap: var(--ecart-10);
    }
  `],
})
export class ForgeChubPage implements OnInit {
  protected readonly store = inject(ForgeStore);
  protected readonly etats = FORGE_ETATS;
  protected readonly modes = suiteStateOptions(FORGE_ETATS.mode);
  protected readonly livraisons = suiteStateOptions(FORGE_ETATS.livraison);
  protected readonly strategies = suiteStateOptions(FORGE_ETATS.strategie);
  protected readonly origines = suiteStateOptions(FORGE_ETATS.origine);
  protected readonly capacites: readonly SuiteOption[] = CAPACITES.map((capacite) => ({ value: `${capacite}`, label: formatNumber(capacite, 0) }));

  // La topologie en cours de saisie : elle part des valeurs du serveur, lues une seule fois.
  protected readonly mode = signal<ChubModeTopologie>('bi-jambe');
  protected readonly multiInstancesActif = signal(true);
  protected readonly jambe1NbInstances = signal(1);
  protected readonly jambe2NbInstances = signal(1);
  protected readonly modeLivraison = signal<ChubModeLivraison>('demo');
  protected readonly enteteCible = signal('x-rjs-jambe');
  protected readonly ordonnanceurMcoActif = signal(true);
  protected readonly cellules = signal<readonly ChubCelluleConfig[]>([]);

  // Le registre des paramètres : sa recherche et ses filtres.
  protected readonly filtreTexte = signal('');
  protected readonly filtreCategorie = signal('');
  protected readonly filtreOrigine = signal<ChubOrigineParametre | ''>('');
  protected readonly filtreAmont = signal('');
  protected readonly filtreAval = signal('');
  protected readonly montres = signal(SUITE_PAGE);

  protected readonly categories = computed(() => this.store.chubParams()?.facettes.categories ?? []);
  protected readonly amonts = computed(() => this.store.chubParams()?.facettes.amonts ?? []);
  protected readonly avals = computed(() => this.store.chubParams()?.facettes.avals ?? []);

  protected readonly parametres = computed(() => {
    const [texte, categorie, origine, amont, aval] = [this.filtreTexte().trim().toLowerCase(), this.filtreCategorie(), this.filtreOrigine(), this.filtreAmont(), this.filtreAval()];
    return (this.store.chubParams()?.parametres ?? []).filter((p) => (!categorie || p.categorie === categorie)
      && (!origine || p.origine === origine)
      && (!amont || p.amont === amont)
      && (!aval || p.aval === aval)
      && (!texte || `${p.amont} ${p.aval} ${p.nom} ${p.valeur} ${p.categorie} ${p.description}`.toLowerCase().includes(texte)));
  });

  private readonly demande = computed((): ForgeChubConfigPayload => ({
    mode: this.mode(),
    multiInstancesActif: this.multiInstancesActif(),
    jambe1NbInstances: this.jambe1NbInstances(),
    jambe2NbInstances: this.jambe2NbInstances(),
    modeLivraison: this.modeLivraison(),
    enteteCible: this.enteteCible().trim().toLowerCase(),
    ordonnanceurMcoActif: this.ordonnanceurMcoActif(),
    cellules: this.cellules().map((cellule) => ({
      ...cellule,
      cellId: cellule.cellId.trim().toLowerCase(),
      pgUrlEnv: cellule.pgUrlEnv.trim().toUpperCase(),
    })),
  }));

  /** La saisie que la dernière simulation a acceptée : toute autre saisie redemande une simulation. */
  private readonly demandeSimulee = signal<string | null>(null);
  protected readonly peutAppliquer = computed(() => Boolean(this.store.dernierDryRunChub()?.ok) && this.demandeSimulee() === JSON.stringify(this.demande()));

  /** Le geste 2IAM dont la zone de résultat montre l'issue. */
  protected readonly resultat = computed(() => {
    const geste = this.store.dernierApplyChub() && !this.store.dernierDryRunChub() ? '47' : '46';
    return { geste, trace: this.store.statutDe(geste) };
  });

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const s = this.store.chubParams()?.synthese;
    return [
      {
        id: 'chub-instances',
        label: texteDuSite('libelle.forge.chub.kpi.instances'),
        value: s?.nbInstancesTotal ?? '—',
        hint: s && texteDuSite('libelle.forge.chub.kpi.instances-detail', { une: s.jambe1NbInstances, deux: s.jambe2NbInstances, cellules: s.nbCellules }),
        tone: s?.multiInstancesActif ? 'ok' : 'neutral',
      },
      {
        id: 'chub-params',
        label: texteDuSite('libelle.forge.chub.kpi.parametres'),
        value: s?.totalParametres ?? '—',
        hint: s && texteDuSite('libelle.forge.chub.kpi.parametres-detail', { affiches: this.parametres().length, reglables: s.totalModifiables }),
        tone: 'info',
      },
      { id: 'chub-secrets', label: texteDuSite('libelle.forge.chub.kpi.secrets'), value: s?.totalMasques ?? '—', tone: 'ok' },
    ];
  });

  protected readonly reperes = computed((): SuiteFact[] => {
    const chub = this.store.chubParams();
    const mode = suiteState(FORGE_ETATS.mode, chub?.synthese.modeActif);
    return [
      { label: texteDuSite('libelle.forge.chub.kpi.mode'), value: mode.label, tone: mode.tone },
      { label: texteDuSite('libelle.forge.chub.source'), value: chub?.sourceFichier },
    ];
  });

  constructor() {
    const reprise = effect(() => {
      const chub = this.store.chubParams();
      if (!chub) return;
      reprise.destroy();
      this.reprendre(chub.topologie);
    });
  }

  ngOnInit(): void {
    void this.store.chargerParametresChub();
  }

  private reprendre(topologie: ChubTopologieConfig): void {
    this.mode.set(topologie.mode);
    this.multiInstancesActif.set(topologie.multiInstances.actif);
    this.jambe1NbInstances.set(topologie.multiInstances.jambe1NbInstances);
    this.jambe2NbInstances.set(topologie.multiInstances.jambe2NbInstances);
    this.modeLivraison.set(topologie.jambe1.modeLivraison);
    this.enteteCible.set(topologie.routageChub.enteteCible);
    this.ordonnanceurMcoActif.set(topologie.jambe2.ordonnanceurMcoActif);
    this.cellules.set(topologie.multiInstances.cellules);
    this.demandeSimulee.set(null);
  }

  protected reprendreLesValeursActives(): void {
    const chub = this.store.chubParams();
    if (chub) this.reprendre(chub.topologie);
    this.store.dernierDryRunChub.set(null);
    this.store.dernierApplyChub.set(null);
  }

  /** Sans multi-instances, chaque jambe n'en a qu'une. */
  protected changerMultiActif(actif: boolean): void {
    this.multiInstancesActif.set(actif);
    if (actif) return;
    this.jambe1NbInstances.set(1);
    this.jambe2NbInstances.set(1);
  }

  protected ajouterCellule(): void {
    const rang = this.cellules().length + 1;
    this.cellules.update((cellules) => [...cellules, {
      cellId: `cellule-${rang}`,
      capaciteCible: 10000,
      strategie: 'chaude',
      port: 3500 + rang * 10,
      pgUrlEnv: `SOCLE_PG_URL_CELL_${rang}`,
    }]);
  }

  protected majCellule(rang: number, saisie: Partial<ChubCelluleConfig>): void {
    this.cellules.update((cellules) => cellules.map((cellule, i) => (i === rang ? { ...cellule, ...saisie } : cellule)));
  }

  protected changerCapacite(rang: number, choix: string): void {
    this.majCellule(rang, { capaciteCible: CAPACITES.find((capacite) => `${capacite}` === choix) ?? 10000 });
  }

  protected retirerCellule(rang: number): void {
    this.cellules.update((cellules) => cellules.filter((_, i) => i !== rang));
  }

  protected effacerFiltres(): void {
    for (const filtre of [this.filtreTexte, this.filtreCategorie, this.filtreOrigine, this.filtreAmont, this.filtreAval]) filtre.set('');
  }

  protected async simuler(): Promise<void> {
    const demande = this.demande();
    const essai = await this.store.simulerParametresChub(demande);
    this.demandeSimulee.set(essai?.ok ? JSON.stringify(demande) : null);
  }

  protected async appliquer(): Promise<void> {
    if (!this.peutAppliquer()) return;
    const applique = await this.store.appliquerParametresChub(this.demande());
    if (applique?.ok) this.reprendre(applique.topologie);
  }
}
