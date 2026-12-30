import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextePipe, texteDuSite } from '../../core/textes';
import {
  Rjs2iamDirective,
  Rjs2iamStatusForDirective,
  SuiteBadgeComponent,
  SuiteKpiStripComponent,
  type SuiteKpi,
} from '../../suite-cadre';
import { ForgeStore } from '../tampon/forge.store';
import type {
  ChubCelluleConfig,
  ChubModeLivraison,
  ChubModeTopologie,
  ChubStrategieCellule,
  ForgeChubConfigPayload,
} from '../tampon/forge.types';

/**
 * Écran 5 de Forge Forecast (`/forge/chub` · seq `40`) : Console Paramètres & Multi-Instances CHUB.
 *   - Volet 1 : Comportement technique & Multi-Instances CHUB (activation, nb d'instances J1/J2, mode topologique,
 *               livraison Jambe 1, en-tête cible, cellules 1 000 / 10 000 / 100 000) avec protocole strict Dry-Run → Appliquer ;
 *   - Volet 2 : Table canonique 4 colonnes obligatoires (`Amont` | `Aval` | `Nom du paramètre` | `Valeur`) filtrable
 *               en temps réel (Catégorie, Origine `json/env/bdd`, Amont, Aval, recherche) avec masquage strict des secrets (`***`).
 */
@Component({
  selector: 'forge-chub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TextePipe, SuiteBadgeComponent, SuiteKpiStripComponent, Rjs2iamDirective, Rjs2iamStatusForDirective],
  styleUrls: ['../forge-ui.scss'],
  template: `
    <rjs-suite-kpi-strip [items]="kpis()" />

    <!-- VOLET 1 : COMPORTEMENT TECHNIQUE & MULTI-INSTANCES CHUB -->
    <section class="forge-card">
      <div class="forge-head-row">
        <div>
          <h3>{{ 'libelle.forge.chub.volet1.titre' | texte }}</h3>
          <p class="forge-muted">{{ 'libelle.forge.chub.volet1.desc' | texte }}</p>
        </div>
        @if (store.chubParams(); as chub) {
          <div class="forge-chips">
            <code class="forge-mono">{{ chub.sourceFichier }}</code>
            <rjs-suite-badge
              [tone]="chub.synthese.biChubActif ? 'ok' : 'warn'"
              [label]="chub.synthese.modeActif"
            />
          </div>
        }
      </div>

      <div class="forge-grid">
        <div class="forge-field">
          <label for="chub-mode">{{ 'libelle.forge.chub.mode' | texte }}</label>
          <select
            id="chub-mode"
            attribut="CHAMP_CHUB_MODE"
            rjs2iam="42"
            rjs2iamKind="ui_field"
            rjs2iamTarget="40"
            [ngModel]="mode()"
            (ngModelChange)="changerMode($event)"
          >
            <option value="bi-jambe">{{ 'libelle.forge.chub.mode.bi-jambe' | texte }}</option>
            <option value="jambe2-seule">{{ 'libelle.forge.chub.mode.jambe2-seule' | texte }}</option>
            <option value="jambe1-seule">{{ 'libelle.forge.chub.mode.jambe1-seule' | texte }}</option>
            <option value="federe">{{ 'libelle.forge.chub.mode.federe' | texte }}</option>
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-livraison">{{ 'libelle.forge.chub.livraison' | texte }}</label>
          <select
            id="chub-livraison"
            [ngModel]="modeLivraison()"
            (ngModelChange)="changerModeLivraison($event)"
          >
            <option value="demo">{{ 'libelle.forge.chub.livraison.demo' | texte }}</option>
            <option value="nue">{{ 'libelle.forge.chub.livraison.nue' | texte }}</option>
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-entete">{{ 'libelle.forge.chub.entete' | texte }}</label>
          <input
            id="chub-entete"
            type="text"
            [ngModel]="enteteCible()"
            (ngModelChange)="changerEntete($event)"
          />
        </div>
      </div>

      <hr class="forge-divider" />

      <div class="forge-head-row">
        <label class="forge-check-row" for="chub-multi-actif">
          <input
            id="chub-multi-actif"
            type="checkbox"
            attribut="CHAMP_CHUB_MULTI_ACTIF"
            rjs2iam="43"
            rjs2iamKind="ui_field"
            rjs2iamTarget="40"
            [ngModel]="multiInstancesActif()"
            (ngModelChange)="changerMultiActif($event)"
          />
          <span>{{ 'libelle.forge.chub.multi-actif' | texte }}</span>
        </label>

        <label class="forge-check-row" for="chub-mco-actif">
          <input
            id="chub-mco-actif"
            type="checkbox"
            [ngModel]="ordonnanceurMcoActif()"
            (ngModelChange)="changerOrdonnanceur($event)"
          />
          <span>{{ 'libelle.forge.chub.mco-actif' | texte }}</span>
        </label>
      </div>

      <div
        attribut="CHAMP_CHUB_NB_INSTANCES"
        rjs2iam="44"
        rjs2iamKind="ui_field"
        rjs2iamTarget="40"
      >
        <div class="forge-grid">
          <div class="forge-field">
            <label for="chub-j1-nb">{{ 'libelle.forge.chub.nb-instances-j1' | texte }}</label>
            <input
              id="chub-j1-nb"
              type="number"
              min="1"
              max="32"
              [disabled]="!multiInstancesActif() || mode() === 'jambe2-seule'"
              [ngModel]="jambe1NbInstances()"
              (ngModelChange)="changerJ1Nb($event)"
            />
          </div>

          <div class="forge-field">
            <label for="chub-j2-nb">{{ 'libelle.forge.chub.nb-instances-j2' | texte }}</label>
            <input
              id="chub-j2-nb"
              type="number"
              min="1"
              max="32"
              [disabled]="!multiInstancesActif() || mode() === 'jambe1-seule'"
              [ngModel]="jambe2NbInstances()"
              (ngModelChange)="changerJ2Nb($event)"
            />
          </div>
        </div>

        <hr class="forge-divider" />

        <div class="forge-head-row">
          <div>
            <strong>{{ 'libelle.forge.chub.cellules.titre' | texte }}</strong>
            <div class="forge-muted">{{ 'libelle.forge.chub.cellules.desc' | texte }}</div>
          </div>
          <button
            type="button"
            class="forge-btn"
            [disabled]="!multiInstancesActif()"
            (click)="ajouterCellule()"
          >
            {{ 'libelle.forge.chub.btn.ajouter-cellule' | texte }}
          </button>
        </div>

        @if (cellules().length === 0) {
          <p class="forge-muted">{{ 'libelle.forge.chub.cellules.vide' | texte }}</p>
        } @else {
          @for (cel of cellules(); track $index) {
            <div class="forge-chub-cell-row">
              <div class="forge-field">
                <label [for]="'chub-cel-id-' + $index">{{ 'libelle.forge.chub.cellule.id' | texte }}</label>
                <input
                  [id]="'chub-cel-id-' + $index"
                  type="text"
                  [ngModel]="cel.cellId"
                  (ngModelChange)="majCellule($index, { cellId: $event })"
                />
              </div>
              <div class="forge-field">
                <label [for]="'chub-cel-cap-' + $index">{{ 'libelle.forge.chub.cellule.capacite' | texte }}</label>
                <select
                  [id]="'chub-cel-cap-' + $index"
                  [ngModel]="cel.capaciteCible"
                  (ngModelChange)="majCelluleCapacite($index, $event)"
                >
                  <option [ngValue]="1000">1 000</option>
                  <option [ngValue]="10000">10 000</option>
                  <option [ngValue]="100000">100 000</option>
                </select>
              </div>
              <div class="forge-field">
                <label [for]="'chub-cel-strat-' + $index">{{ 'libelle.forge.chub.cellule.strategie' | texte }}</label>
                <select
                  [id]="'chub-cel-strat-' + $index"
                  [ngModel]="cel.strategie"
                  (ngModelChange)="majCellule($index, { strategie: $event })"
                >
                  <option value="chaude">{{ 'libelle.forge.chub.cellule.strategie.chaude' | texte }}</option>
                  <option value="tiede">{{ 'libelle.forge.chub.cellule.strategie.tiede' | texte }}</option>
                  <option value="reveil_demande">{{ 'libelle.forge.chub.cellule.strategie.reveil' | texte }}</option>
                </select>
              </div>
              <div class="forge-field">
                <label [for]="'chub-cel-port-' + $index">{{ 'libelle.forge.chub.cellule.port' | texte }}</label>
                <input
                  [id]="'chub-cel-port-' + $index"
                  type="number"
                  min="1024"
                  max="65535"
                  [ngModel]="cel.port"
                  (ngModelChange)="majCellule($index, { port: +$event })"
                />
              </div>
              <div class="forge-field">
                <label [for]="'chub-cel-env-' + $index">{{ 'libelle.forge.chub.cellule.pg-env' | texte }}</label>
                <input
                  [id]="'chub-cel-env-' + $index"
                  type="text"
                  [ngModel]="cel.pgUrlEnv"
                  (ngModelChange)="majCellule($index, { pgUrlEnv: $event })"
                />
              </div>
              <button
                type="button"
                class="forge-btn forge-btn--ghost"
                (click)="retirerCellule($index)"
              >
                {{ 'libelle.commun.retirer' | texte }}
              </button>
            </div>
          }
        }
      </div>

      <hr class="forge-divider" />

      <div class="forge-head-row">
        <div class="forge-actions">
          <button
            type="button"
            class="forge-btn"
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
            type="button"
            class="forge-btn forge-btn--primary"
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

          <button
            type="button"
            class="forge-btn forge-btn--ghost"
            [disabled]="store.chargement()"
            (click)="reinitialiserDepuisLive()"
          >
            {{ 'libelle.forge.btn.chub-reinitialiser' | texte }}
          </button>
        </div>

        @if (!peutAppliquer()) {
          <span class="forge-muted">{{ 'libelle.forge.chub.dryrun-requis' | texte }}</span>
        }
      </div>

      <div
        attribut="ZONE_RESULTAT_CHUB"
        rjs2iam="49"
        [rjs2iamStatusFor]="statutZoneChub().forSeq"
        [rjs2iamResult]="statutZoneChub().result"
        [class.forge-2iam-status]="!!(store.dernierDryRunChub() || store.dernierApplyChub())"
        [class.forge-2iam-status--ok]="statutZoneChub().tone === 'ok'"
        [class.forge-2iam-status--warn]="statutZoneChub().tone === 'warn'"
        [class.forge-2iam-status--err]="statutZoneChub().tone === 'err'"
      >
        @if (store.dernierDryRunChub(); as dry) {
          <div class="forge-head-row">
            <strong>{{ 'libelle.forge.chub.resultat.titre' | texte }}</strong>
            <rjs-suite-badge
              [tone]="dry.ok ? (dry.avertissements.length > 0 ? 'warn' : 'ok') : 'danger'"
              [label]="dry.ok ? ('libelle.forge.cat.conforme' | texte) : ('libelle.astra.etat-du-site.anomalies' | texte)"
            />
          </div>

          @if (dry.erreurs.length > 0) {
            <ul class="forge-chub-alert-list">
              @for (e of dry.erreurs; track e) {
                <li>{{ e }}</li>
              }
            </ul>
          }
          @if (dry.avertissements.length > 0) {
            <ul class="forge-chub-alert-list">
              @for (a of dry.avertissements; track a) {
                <li>{{ a }}</li>
              }
            </ul>
          }
          @if (dry.modifications.length > 0) {
            <table class="forge-table">
              <thead>
                <tr>
                  <th>{{ 'libelle.forge.chub.col.nom' | texte }}</th>
                  <th>{{ 'libelle.astra.historique.avant' | texte }}</th>
                  <th>{{ 'libelle.astra.historique.apres' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (m of dry.modifications; track m.champ) {
                  <tr>
                    <td><code class="forge-mono">{{ m.champ }}</code></td>
                    <td class="forge-muted"><code class="forge-mono">{{ m.avant }}</code></td>
                    <td><code class="forge-mono">{{ m.apres }}</code></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        } @else if (store.dernierApplyChub(); as appRes) {
          <div class="forge-head-row">
            <strong>{{ 'libelle.forge.chub.resultat.applique' | texte }}</strong>
            <code class="forge-mono">{{ appRes.fichierEcrit }}</code>
          </div>
          @if (appRes._2iamResult; as resApp) {
            @if (resApp.summary) {
              <div class="forge-muted">{{ resApp.summary }}</div>
            }
          }
        }
      </div>
    </section>

    <!-- VOLET 2 : TABLE CANONIQUE 4 COLONNES (AMONT / AVAL / NOM / VALEUR) -->
    <section
      class="forge-card"
      attribut="ZONE_TABLE_CHUB"
      rjs2iam="48"
      rjs2iamKind="ui_field"
      rjs2iamTarget="40"
    >
      <div class="forge-head-row">
        <div>
          <h3>{{ 'libelle.forge.chub.table-titre' | texte }}</h3>
          <p class="forge-muted">{{ 'libelle.forge.chub.table-desc' | texte }}</p>
        </div>
        <div class="forge-chips">
          <rjs-suite-badge tone="info" [label]="String(parametresFiltres().length)" />
          <button
            type="button"
            class="forge-btn forge-btn--ghost"
            (click)="store.chargerParametresChub()"
          >
            {{ 'libelle.forge.btn.rafraichir' | texte }}
          </button>
        </div>
      </div>

      <div
        class="forge-chub-filters"
        attribut="CHAMP_CHUB_FILTRE"
        rjs2iam="45"
        rjs2iamKind="ui_field"
        rjs2iamTarget="40"
      >
        <div class="forge-field">
          <label for="chub-filtre-cat">{{ 'libelle.object-management.object-management.categorie' | texte }}</label>
          <select id="chub-filtre-cat" [ngModel]="filtreCategorie()" (ngModelChange)="filtreCategorie.set($event)">
            <option value="">{{ 'libelle.forge.chub.filtre.tous' | texte }}</option>
            @for (cat of categories(); track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-filtre-orig">{{ 'libelle.commun.origine' | texte }}</label>
          <select id="chub-filtre-orig" [ngModel]="filtreOrigine()" (ngModelChange)="filtreOrigine.set($event)">
            <option value="">{{ 'libelle.forge.chub.filtre.tous' | texte }}</option>
            <option value="json">{{ 'libelle.forge.chub.origine.json' | texte }}</option>
            <option value="env">{{ 'libelle.forge.chub.origine.env' | texte }}</option>
            <option value="bdd">{{ 'libelle.forge.chub.origine.bdd' | texte }}</option>
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-filtre-amont">{{ 'libelle.forge.chub.col.amont' | texte }}</label>
          <select id="chub-filtre-amont" [ngModel]="filtreAmont()" (ngModelChange)="filtreAmont.set($event)">
            <option value="">{{ 'libelle.forge.chub.filtre.tous' | texte }}</option>
            @for (am of amonts(); track am) {
              <option [value]="am">{{ am }}</option>
            }
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-filtre-aval">{{ 'libelle.forge.chub.col.aval' | texte }}</label>
          <select id="chub-filtre-aval" [ngModel]="filtreAval()" (ngModelChange)="filtreAval.set($event)">
            <option value="">{{ 'libelle.forge.chub.filtre.tous' | texte }}</option>
            @for (av of avals(); track av) {
              <option [value]="av">{{ av }}</option>
            }
          </select>
        </div>

        <div class="forge-field">
          <label for="chub-filtre-q">{{ 'libelle.forge.chub.filtre.recherche' | texte }}</label>
          <input
            id="chub-filtre-q"
            type="search"
            [ngModel]="filtreTexte()"
            (ngModelChange)="filtreTexte.set($event)"
          />
        </div>

        <button
          type="button"
          class="forge-btn forge-btn--ghost"
          (click)="effacerFiltres()"
        >
          {{ 'libelle.forge.chub.filtre.effacer' | texte }}
        </button>
      </div>

      @if (parametresFiltres().length === 0) {
        <p class="forge-muted">{{ 'libelle.forge.chub.table.vide' | texte }}</p>
      } @else {
        <div class="forge-chub-table-wrap">
          <table class="forge-table">
            <thead>
              <tr>
                <th>{{ 'libelle.forge.chub.col.amont' | texte }}</th>
                <th>{{ 'libelle.forge.chub.col.aval' | texte }}</th>
                <th>{{ 'libelle.forge.chub.col.nom' | texte }}</th>
                <th>{{ 'libelle.object-management.object-management.valeur' | texte }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of parametresFiltres(); track row.id) {
                <tr>
                  <td>
                    <span class="forge-chub-flow">{{ row.amont }}</span>
                  </td>
                  <td>
                    <span class="forge-chub-flow">{{ row.aval }}</span>
                  </td>
                  <td>
                    <div><code class="forge-mono">{{ row.nom }}</code></div>
                    <div class="forge-chips">
                      <rjs-suite-badge
                        [tone]="row.origine === 'json' ? 'info' : row.origine === 'env' ? 'warn' : 'neutral'"
                        [label]="row.origine"
                      />
                      <rjs-suite-badge tone="neutral" [label]="row.categorie" />
                      @if (row.modifiableUi) {
                        <rjs-suite-badge tone="ok" [label]="'libelle.forge.chub.badge.pilotable' | texte" />
                      }
                    </div>
                    @if (row.description) {
                      <div class="forge-muted">{{ row.description }}</div>
                    }
                  </td>
                  <td>
                    <code class="forge-mono" [class.forge-chub-secret]="row.masqueSecret">{{ row.valeur }}</code>
                    @if (row.masqueSecret) {
                      <div><rjs-suite-badge tone="warn" [label]="'libelle.forge.chub.badge.masque' | texte" /></div>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class ForgeChubPage implements OnInit {
  protected readonly String = String;
  protected readonly store = inject(ForgeStore);

  // Volet 1 : État éditable de la topologie & multi-instances
  protected readonly mode = signal<ChubModeTopologie>('bi-jambe');
  protected readonly multiInstancesActif = signal(true);
  protected readonly jambe1NbInstances = signal(1);
  protected readonly jambe2NbInstances = signal(1);
  protected readonly modeLivraison = signal<ChubModeLivraison>('demo');
  protected readonly enteteCible = signal('x-rjs-jambe');
  protected readonly ordonnanceurMcoActif = signal(true);
  protected readonly cellules = signal<readonly ChubCelluleConfig[]>([]);
  private readonly initialiseDepuisServeur = signal(false);
  private readonly dryRunSignature = signal<string | null>(null);

  // Volet 2 : Filtres temps réel de la table 4 colonnes
  protected readonly filtreCategorie = signal('');
  protected readonly filtreOrigine = signal('');
  protected readonly filtreAmont = signal('');
  protected readonly filtreAval = signal('');
  protected readonly filtreTexte = signal('');

  protected readonly categories = computed(() => this.store.chubParams()?.facettes.categories ?? []);
  protected readonly amonts = computed(() => this.store.chubParams()?.facettes.amonts ?? []);
  protected readonly avals = computed(() => this.store.chubParams()?.facettes.avals ?? []);

  protected readonly parametresFiltres = computed(() => {
    const rows = this.store.chubParams()?.parametres ?? [];
    const cat = this.filtreCategorie().trim().toLowerCase();
    const orig = this.filtreOrigine().trim().toLowerCase();
    const am = this.filtreAmont().trim().toLowerCase();
    const av = this.filtreAval().trim().toLowerCase();
    const q = this.filtreTexte().trim().toLowerCase();
    return rows.filter((p) => {
      if (cat && p.categorie.toLowerCase() !== cat) return false;
      if (orig && p.origine.toLowerCase() !== orig) return false;
      if (am && p.amont.toLowerCase() !== am) return false;
      if (av && p.aval.toLowerCase() !== av) return false;
      if (q) {
        const txt = `${p.amont} ${p.aval} ${p.nom} ${p.valeur} ${p.categorie} ${p.description}`.toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly signatureCourante = computed(() => JSON.stringify(this.construirePayload()));

  protected readonly peutAppliquer = computed(() => {
    const dry = this.store.dernierDryRunChub();
    return Boolean(dry?.ok && this.dryRunSignature() === this.signatureCourante());
  });

  protected readonly statutZoneChub = computed(() => {
    const dry = this.store.dernierDryRunChub();
    if (dry) {
      return {
        forSeq: '46',
        result: this.store.statutDe('46'),
        tone: dry.ok ? (dry.avertissements.length > 0 ? 'warn' : 'ok') : 'err',
      } as const;
    }
    const appRes = this.store.dernierApplyChub();
    if (appRes) {
      return {
        forSeq: '47',
        result: this.store.statutDe('47'),
        tone: 'ok',
      } as const;
    }
    return { forSeq: '46', result: null, tone: null } as const;
  });

  protected readonly kpis = computed<readonly SuiteKpi[]>(() => {
    const s = this.store.chubParams()?.synthese;
    return [
      {
        id: 'chub-mode',
        label: texteDuSite('libelle.forge.chub.kpi.mode'),
        value: s ? s.modeActif : '—',
        tone: s?.biChubActif ? 'ok' : 'info',
      },
      {
        id: 'chub-instances',
        label: texteDuSite('libelle.forge.chub.kpi.instances'),
        value: s ? String(s.nbInstancesTotal) : '—',
        hint: s ? `J1:${s.jambe1NbInstances} · J2:${s.jambe2NbInstances} · Cel:${s.nbCellules}` : undefined,
        tone: s?.multiInstancesActif ? 'ok' : 'neutral',
      },
      {
        id: 'chub-params',
        label: texteDuSite('libelle.forge.chub.kpi.parametres'),
        value: s ? `${this.parametresFiltres().length} / ${s.totalParametres}` : '—',
        tone: 'info',
      },
      {
        id: 'chub-secrets',
        label: texteDuSite('libelle.forge.chub.kpi.secrets'),
        value: s ? String(s.totalMasques) : '—',
        tone: 'ok',
      },
    ];
  });

  constructor() {
    effect(() => {
      const chub = this.store.chubParams();
      if (chub && !this.initialiseDepuisServeur()) {
        this.hydraterDepuisTopologie(chub.topologie);
        this.initialiseDepuisServeur.set(true);
      }
    });
  }

  ngOnInit(): void {
    void this.store.chargerParametresChub();
  }

  private hydraterDepuisTopologie(topo: NonNullable<ReturnType<ForgeStore['chubParams']>>['topologie']): void {
    this.mode.set(topo.mode);
    this.multiInstancesActif.set(topo.multiInstances.actif);
    this.jambe1NbInstances.set(topo.multiInstances.jambe1NbInstances);
    this.jambe2NbInstances.set(topo.multiInstances.jambe2NbInstances);
    this.modeLivraison.set(topo.jambe1.modeLivraison);
    this.enteteCible.set(topo.routageChub.enteteCible);
    this.ordonnanceurMcoActif.set(topo.jambe2.ordonnanceurMcoActif);
    this.cellules.set(topo.multiInstances.cellules.map((c) => ({ ...c })));
    this.dryRunSignature.set(null);
  }

  protected reinitialiserDepuisLive(): void {
    const chub = this.store.chubParams();
    if (chub) this.hydraterDepuisTopologie(chub.topologie);
    this.store.dernierDryRunChub.set(null);
    this.store.dernierApplyChub.set(null);
  }

  protected changerMode(val: ChubModeTopologie): void {
    this.mode.set(val);
    this.invaliderDryRun();
  }

  protected changerMultiActif(val: boolean): void {
    this.multiInstancesActif.set(Boolean(val));
    if (!val) {
      this.jambe1NbInstances.set(1);
      this.jambe2NbInstances.set(1);
    }
    this.invaliderDryRun();
  }

  protected changerJ1Nb(val: number): void {
    this.jambe1NbInstances.set(Number(val) || 1);
    this.invaliderDryRun();
  }

  protected changerJ2Nb(val: number): void {
    this.jambe2NbInstances.set(Number(val) || 1);
    this.invaliderDryRun();
  }

  protected changerModeLivraison(val: ChubModeLivraison): void {
    this.modeLivraison.set(val);
    this.invaliderDryRun();
  }

  protected changerEntete(val: string): void {
    this.enteteCible.set(String(val ?? '').trim().toLowerCase());
    this.invaliderDryRun();
  }

  protected changerOrdonnanceur(val: boolean): void {
    this.ordonnanceurMcoActif.set(Boolean(val));
    this.invaliderDryRun();
  }

  protected ajouterCellule(): void {
    const idx = this.cellules().length + 1;
    const portSuivant = 3500 + idx * 10;
    const nouvelle: ChubCelluleConfig = {
      cellId: `cellule-${idx}`,
      capaciteCible: 10000,
      strategie: 'chaude',
      port: portSuivant,
      pgUrlEnv: `SOCLE_PG_URL_CELL_${idx}`,
    };
    this.cellules.update((list) => [...list, nouvelle]);
    this.invaliderDryRun();
  }

  protected majCellule(index: number, patch: Partial<ChubCelluleConfig>): void {
    this.cellules.update((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    this.invaliderDryRun();
  }

  protected majCelluleCapacite(index: number, valeur: unknown): void {
    const n = Number(valeur);
    const capaciteCible: 1000 | 10000 | 100000 = n === 1000 ? 1000 : n === 100000 ? 100000 : 10000;
    this.majCellule(index, { capaciteCible });
  }

  protected retirerCellule(index: number): void {
    this.cellules.update((list) => list.filter((_, i) => i !== index));
    this.invaliderDryRun();
  }

  protected effacerFiltres(): void {
    this.filtreCategorie.set('');
    this.filtreOrigine.set('');
    this.filtreAmont.set('');
    this.filtreAval.set('');
    this.filtreTexte.set('');
  }

  private invaliderDryRun(): void {
    this.dryRunSignature.set(null);
  }

  private construirePayload(): ForgeChubConfigPayload {
    return {
      mode: this.mode(),
      multiInstancesActif: this.multiInstancesActif(),
      jambe1NbInstances: this.jambe1NbInstances(),
      jambe2NbInstances: this.jambe2NbInstances(),
      modeLivraison: this.modeLivraison(),
      enteteCible: this.enteteCible(),
      ordonnanceurMcoActif: this.ordonnanceurMcoActif(),
      cellules: this.cellules().map((c) => ({
        cellId: String(c.cellId ?? '').trim().toLowerCase(),
        capaciteCible: (Number(c.capaciteCible) as 1000 | 10000 | 100000),
        strategie: c.strategie as ChubStrategieCellule,
        port: Number(c.port),
        pgUrlEnv: String(c.pgUrlEnv ?? '').trim().toUpperCase(),
      })),
    };
  }

  protected async simuler(): Promise<void> {
    const payload = this.construirePayload();
    const sig = JSON.stringify(payload);
    const res = await this.store.simulerParametresChub(payload);
    if (res?.ok) {
      this.dryRunSignature.set(sig);
    } else {
      this.dryRunSignature.set(null);
    }
  }

  protected async appliquer(): Promise<void> {
    if (!this.peutAppliquer()) return;
    const payload = this.construirePayload();
    const res = await this.store.appliquerParametresChub(payload);
    if (res?.ok) {
      this.dryRunSignature.set(null);
      this.hydraterDepuisTopologie(res.topologie);
    }
  }
}
