import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CentsPipe } from '../core/format';
import { TextePipe } from '../core/textes';
import { AppHeroComponent } from '../shared/app-hero.component';
import { FinancerRelais } from './financer.relais';

/**
 * Financement (`/financement`) : cockpit du moteur de Financement `F_`.
 * Ses deux parties, ses organes et pistons, ses leviers et cibles branchées par application N3,
 * les enveloppes filtrables, leur détail multi-sources et la simulation d'abandon sans écriture.
 */
@Component({
  selector: 'financer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [FinancerRelais],
  imports: [FormsModule, TextePipe, CentsPipe, AppHeroComponent],
  styleUrls: ['./financer.page.scss'],
  template: `
    <section class="page fin-page" data-ui-pattern="page" aria-labelledby="fin-titre">
      <rjs-app-hero
        tone="indigo" headingId="fin-titre"
        [title]="'libelle.financer.titre' | texte"
        [kicker]="'libelle.financer.surtitre' | texte"
        [lead]="'libelle.financer.intro' | texte"
      >
        <button heroActions type="button" class="app-hero-action" (click)="relais.relire()">{{ 'libelle.commun.relire' | texte }}</button>
      </rjs-app-hero>

      @if (erreur()) {
        <p class="fin-erreur" role="alert">{{ erreur() }}</p>
      }

      @if (moteur(); as m) {
        <section class="fin-panneau" aria-labelledby="fin-moteur">
          <h2 id="fin-moteur">{{ 'libelle.financer.moteur' | texte: { version: m.version } }}</h2>
          <div class="fin-parties">
            @for (partie of m.parts; track partie.id) {
              <article class="fin-partie" [attr.data-partie]="partie.id" [attr.aria-labelledby]="'fin-partie-' + partie.id">
                <h3 [id]="'fin-partie-' + partie.id">{{ partie.label }}</h3>
                <p>{{ partie.purpose }}</p>
                <ol class="fin-organes">
                  @for (o of organesDe(partie.id); track o.code) {
                    <li class="fin-organe" [attr.data-organe]="o.code">
                      <strong>{{ o.code }} · {{ o.label }}</strong>
                      <span>{{ o.purpose }}</span>
                      @if (o.pistons; as p) {
                        @if (p.stages.length) { <code>{{ p.stages.join(' · ') }}</code> }
                        @for (l of p.levers; track l.name) {
                          <span class="fin-levier">{{ l.label }}@if (l.path) { <code>{{ l.method }} {{ l.path }}</code> }</span>
                        }
                      }
                    </li>
                  }
                </ol>
              </article>
            }
          </div>
        </section>
      } @else if (!erreur()) {
        <p role="status">{{ 'libelle.commun.chargement' | texte }}</p>
      }

      @if (regles(); as r) {
        <section class="fin-panneau" data-regles-financement aria-labelledby="fin-regles">
          <h2 id="fin-regles">{{ 'libelle.financer.regles.titre' | texte }}</h2>
          @if (r.cibles.length) {
            <p class="fin-cibles">
              <strong>{{ 'libelle.financer.regles.cibles' | texte: { nombre: r.cibles.length } }}</strong>
              @for (c of r.cibles; track c.targetType) {
                <code class="fin-badge">{{ c.targetType }}</code>
              }
            </p>
          }
          @if (r.parametres.length) {
            <div class="fin-tableau-scroll">
              <table class="fin-tableau">
                <thead>
                  <tr>
                    <th scope="col">{{ 'libelle.financer.regles.col-levier' | texte }}</th>
                    <th scope="col">{{ 'libelle.financer.regles.col-defaut' | texte }}</th>
                    <th scope="col">{{ 'libelle.financer.regles.col-applications' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of r.parametres; track p.key) {
                    <tr>
                      <td><strong>{{ p.label }}</strong></td>
                      <td>{{ relais.formaterLevier(p, p.valeurDefaut) }}</td>
                      <td class="fin-apps">
                        @for (a of p.parApplication; track a.appId) {
                          <span class="fin-badge" [attr.data-surcharge]="a.surcharge ? 'oui' : null">{{ a.libelle }} : {{ relais.formaterLevier(p, a.valeur) }}</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      <section class="fin-panneau" aria-labelledby="fin-enveloppes">
        <div class="fin-detail-entete">
          <h2 id="fin-enveloppes">{{ 'libelle.financer.enveloppes' | texte }}</h2>
          @if (enveloppes()?.length) {
            <div class="fin-filtres">
              <label class="fin-filtre">
                <span>{{ 'libelle.financer.filtre.recherche' | texte }}</span>
                <input
                  type="search"
                  name="recherche"
                  [ngModel]="recherche()"
                  (ngModelChange)="relais.definirRecherche($event)"
                />
              </label>
              <label class="fin-filtre">
                <span>{{ 'libelle.commun.etat' | texte }}</span>
                <select name="statut" [ngModel]="filtreStatut()" (ngModelChange)="relais.definirStatut($event)">
                  <option value="">{{ 'libelle.financer.filtre.tous' | texte }}</option>
                  @for (s of statutsDisponibles(); track s.code) {
                    <option [value]="s.code">{{ s.libelle }}</option>
                  }
                </select>
              </label>
            </div>
          }
        </div>
        @if (enveloppesFiltrees(); as liste) {
          @if (liste.length) {
            <div class="fin-tableau-scroll">
              <table class="fin-tableau">
                <thead>
                  <tr>
                    <th scope="col">{{ 'libelle.financer.colonne.cible' | texte }}</th>
                    <th scope="col">{{ 'libelle.commun.etat' | texte }}</th>
                    <th scope="col">{{ 'libelle.projets.reglements.col-attribue' | texte }}</th>
                    <th scope="col">{{ 'libelle.financer.colonne.plafond' | texte }}</th>
                    <th scope="col">{{ 'libelle.projets.reglements.col-regle' | texte }}</th>
                    <th scope="col">{{ 'libelle.quotidien.apercu.disponible' | texte }}</th>
                    <th scope="col">{{ 'libelle.financer.colonne.detail' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (e of liste; track e.id) {
                    <tr [attr.data-enveloppe]="e.id">
                      <td>{{ e.cible ?? e.targetType }}</td>
                      <td>{{ e.statusLabel }}</td>
                      <td>{{ e.amountCents | cents }}</td>
                      <td>{{ e.ceilingCents | cents }}</td>
                      <td>{{ e.paidCents | cents }}</td>
                      <td>{{ e.availableCents | cents }}</td>
                      <td>
                        <button type="button" class="btn btn-secondary" (click)="ouvrirDetail(e.id)">
                          {{ 'libelle.financer.voir-detail' | texte }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p>{{ (enveloppes()?.length ? 'libelle.financer.aucun-resultat' : 'libelle.financer.aucune-enveloppe') | texte }}</p>
          }
        }
      </section>

      @if (detail(); as d) {
        <section class="fin-panneau fin-detail" data-detail-enveloppe [attr.data-enveloppe-detail]="d.envelope.id" aria-labelledby="fin-detail-titre">
          <div class="fin-detail-entete">
            <h2 id="fin-detail-titre">{{ d.target?.title ?? d.target?.label ?? d.envelope.targetType }} · {{ d.figures.statusLabel }}</h2>
            <div class="fin-detail-actions">
              @if (d.envelope.status === 'active') {
                <button type="button" class="btn btn-secondary" data-enveloppe-action="liberer" [disabled]="actionEnCours() === 'liberer'" (click)="libererEnveloppe()">
                  {{ 'libelle.financer.detail.liberer' | texte }}
                </button>
              }
              @if (d.envelope.status === 'released' || d.envelope.status === 'abandoned') {
                <button type="button" class="btn btn-primary" data-enveloppe-action="reprendre" [disabled]="actionEnCours() === 'reprendre'" (click)="reprendreEnveloppe()">
                  {{ 'libelle.financer.detail.reprendre' | texte }}
                </button>
              }
              @if (d.envelope.status !== 'closed') {
                <button type="button" class="btn btn-secondary" data-enveloppe-action="cloturer" [disabled]="actionEnCours() === 'cloturer'" (click)="cloturerEnveloppe()">
                  {{ (aConfirmer() === d.envelope.id ? 'libelle.financer.detail.confirmer-cloture' : 'libelle.financer.detail.cloturer') | texte }}
                </button>
              }
              <button type="button" class="btn btn-secondary" data-simuler-abandon (click)="simulerAbandon(d.envelope.id)">
                {{ 'libelle.financer.detail.simuler-abandon' | texte }}
              </button>
              <button type="button" class="btn btn-secondary" (click)="relais.fermerDetail()">{{ 'libelle.commun.fermer' | texte }}</button>
            </div>
          </div>
          <dl class="fin-chiffres">
            <div><dt>{{ 'libelle.financer.colonne.plafond' | texte }}</dt><dd>{{ d.figures.ceilingCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.financer.detail.parts' | texte }}</dt><dd>{{ d.figures.sharesCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.calendrier.taches.engage' | texte }}</dt><dd>{{ d.figures.engagedCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.projets.reglements.col-regle' | texte }}</dt><dd>{{ d.figures.paidCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.quotidien.apercu.disponible' | texte }}</dt><dd>{{ d.figures.availableCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.financer.detail.reste' | texte }}</dt><dd>{{ d.figures.remainingCents | cents }}</dd></div>
          </dl>

          @if (apercuAbandon(); as a) {
            <article class="fin-partie" data-apercu-abandon>
              <h3>{{ 'libelle.financer.detail.apercu-abandon' | texte }}</h3>
              <dl class="fin-chiffres">
                <div><dt>{{ 'libelle.financer.detail.libere' | texte }}</dt><dd>{{ a.abandonPreview.releasedCents | cents }}</dd></div>
                <div><dt>{{ 'libelle.financer.detail.conserve' | texte }}</dt><dd>{{ a.abandonPreview.allocationAfterCents | cents }}</dd></div>
                <div><dt>{{ 'libelle.financer.detail.depassements-impactes' | texte }}</dt><dd>{{ a.abandonPreview.cancelledOverrunCount + a.abandonPreview.refusedPendingOverrunCount }}</dd></div>
              </dl>
            </article>
          }

          @if (d.sources?.length) {
            <article class="fin-partie" data-sources-enveloppe>
              <h3>{{ 'libelle.financer.detail.sources' | texte: { nombre: d.sources!.length } }}</h3>
              <dl class="fin-chiffres">
                @for (src of d.sources!; track src.id) {
                  <div><dt>{{ src.source }}</dt><dd>{{ src.allocatedCents | cents }} ({{ src.paidCents | cents }})</dd></div>
                }
              </dl>
            </article>
          }

          <div class="fin-parties">
            <article class="fin-partie">
              <div class="fin-detail-entete">
                <h3>{{ 'libelle.financer.detail.depassements' | texte: { nombre: d.overruns.length } }}</h3>
                @if (peutFacturerDepassements()) {
                  <button type="button" class="btn btn-secondary" data-facturer-depassements [disabled]="actionEnCours() === 'facturer'" (click)="facturerDepassements()">
                    {{ 'libelle.financer.detail.facturer' | texte }}
                  </button>
                }
              </div>
              @for (o of d.overruns; track o.id) {
                <div class="fin-overrun-row" [attr.data-depassement]="o.id">
                  <span>{{ o.reasonLabel }} · {{ o.amountCents | cents }} · {{ o.statusLabel }}</span>
                  @if (o.status === 'pending') {
                    <span class="fin-detail-actions">
                      <button
                        type="button"
                        class="btn btn-primary"
                        data-arbitrer="approve"
                        [disabled]="actionEnCours() === o.id"
                        (click)="arbitrerDepassement(o.id, 'approve')"
                      >
                        {{ 'libelle.financer.detail.autoriser' | texte }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-secondary"
                        data-arbitrer="refuse"
                        [disabled]="actionEnCours() === o.id"
                        (click)="arbitrerDepassement(o.id, 'refuse')"
                      >
                        {{ 'libelle.financer.detail.refuser' | texte }}
                      </button>
                    </span>
                  }
                </div>
              } @empty {
                <p>{{ 'libelle.financer.detail.aucun' | texte }}</p>
              }
            </article>
            <article class="fin-partie">
              <h3>{{ 'libelle.financer.detail.demandes' | texte: { nombre: d.requests.length } }}</h3>
              @for (r of d.requests; track r.id) {
                <div class="fin-overrun-row" [attr.data-demande]="r.id">
                  <span>{{ r.requesterId }} · {{ r.amountCents | cents }} · {{ r.statusLabel }}</span>
                  @if (r.status === 'pending') {
                    <span class="fin-detail-actions">
                      <button
                        type="button"
                        class="btn btn-primary"
                        data-arbitrer-demande="approve"
                        [disabled]="actionEnCours() === r.id"
                        (click)="arbitrerDemande(r.id, 'approve')"
                      >
                        {{ 'libelle.financer.detail.autoriser' | texte }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-secondary"
                        data-arbitrer-demande="refuse"
                        [disabled]="actionEnCours() === r.id"
                        (click)="arbitrerDemande(r.id, 'refuse')"
                      >
                        {{ 'libelle.financer.detail.refuser' | texte }}
                      </button>
                    </span>
                  }
                </div>
              } @empty {
                <p>{{ 'libelle.financer.detail.aucun' | texte }}</p>
              }
            </article>
            <article class="fin-partie">
              <h3>{{ 'libelle.financer.detail.retours' | texte: { nombre: d.returns.length } }}</h3>
              @for (ret of d.returns; track ret.id) {
                <div class="fin-overrun-row" [attr.data-retour]="ret.id">
                  <span>{{ ret.label }} · {{ ret.amountCents | cents }}@if (ret.triggered) { · {{ 'libelle.financer.detail.retour-declenche' | texte }} }</span>
                  @if (ret.active && !ret.triggered) {
                    <button
                      type="button"
                      class="btn btn-secondary"
                      data-declencher-retour
                      [disabled]="actionEnCours() === ret.id"
                      (click)="declencherRetour(ret.id)"
                    >
                      {{ 'libelle.financer.detail.declencher-retour' | texte }}
                    </button>
                  }
                </div>
              } @empty {
                <p>{{ 'libelle.financer.detail.aucun' | texte }}</p>
              }
            </article>
          </div>
        </section>
      }
    </section>
  `,
})
export class FinancerPage implements OnInit {
  protected readonly relais = inject(FinancerRelais);
  protected readonly moteur = this.relais.moteur;
  protected readonly regles = this.relais.regles;
  protected readonly enveloppes = this.relais.enveloppes;
  protected readonly enveloppesFiltrees = this.relais.enveloppesFiltrees;
  protected readonly statutsDisponibles = this.relais.statutsDisponibles;
  protected readonly recherche = this.relais.recherche;
  protected readonly filtreStatut = this.relais.filtreStatut;
  protected readonly detail = this.relais.detail;
  protected readonly apercuAbandon = this.relais.apercuAbandon;
  protected readonly actionEnCours = this.relais.actionEnCours;
  protected readonly peutFacturerDepassements = this.relais.peutFacturerDepassements;
  protected readonly erreur = this.relais.erreur;

  ngOnInit(): void {
    void this.lire();
  }

  protected organesDe(partie: string) {
    return this.relais.organesDe(partie);
  }

  protected lire(): Promise<void> {
    return this.relais.lire();
  }

  protected ouvrirDetail(id: string): Promise<void> {
    this.aConfirmer.set(null);
    return this.relais.ouvrirDetail(id);
  }

  protected simulerAbandon(id: string): Promise<void> {
    return this.relais.simulerAbandon(id);
  }

  protected arbitrerDepassement(id: string, decision: 'approve' | 'refuse'): Promise<void> {
    return this.relais.arbitrerDepassement(id, decision);
  }

  protected facturerDepassements(): Promise<void> {
    return this.relais.facturerDepassements();
  }

  protected arbitrerDemande(id: string, decision: 'approve' | 'refuse'): Promise<void> {
    return this.relais.arbitrerDemande(id, decision);
  }

  protected declencherRetour(id: string): Promise<void> {
    return this.relais.declencherRetour(id);
  }

  protected libererEnveloppe(): Promise<void> {
    return this.relais.libererEnveloppe();
  }

  protected reprendreEnveloppe(): Promise<void> {
    return this.relais.reprendreEnveloppe();
  }

  protected readonly aConfirmer = signal<string | null>(null);
  protected cloturerEnveloppe(): Promise<void> {
    // Une enveloppe clôturée ne se rouvre pas : le premier clic demande confirmation.
    const id = this.relais.detail()?.envelope.id ?? null;
    if (this.aConfirmer() !== id) { this.aConfirmer.set(id); return Promise.resolve(); }
    this.aConfirmer.set(null);
    return this.relais.cloturerEnveloppe();
  }
}
