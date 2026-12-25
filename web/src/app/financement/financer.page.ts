import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CentsPipe } from '../core/format';
import { TextePipe } from '../core/textes';
import { AppHeroComponent } from '../shared/app-hero.component';
import { type DescriptionDuMoteur, type DetailEnveloppe, type EnveloppeVue, FinancerAcces } from './financer-acces';

/**
 * Financement (`/financement`) : la vitrine du moteur de Financement. Ses deux parties et leurs organes, avec leurs pistons, puis
 * les enveloppes du compte telles que le moteur les lit (et le détail d'une enveloppe choisie). Aucune écriture : les enveloppes
 * s'ouvrent dans les applications qui financent.
 */
@Component({
  selector: 'financer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, AppHeroComponent],
  styleUrls: ['./financer.page.scss'],
  template: `
    <section class="page fin-page" data-ui-pattern="page" aria-labelledby="fin-titre">
      <rjs-app-hero
        tone="indigo" headingId="fin-titre"
        [title]="'libelle.financer.titre' | texte"
        [kicker]="'libelle.financer.surtitre' | texte"
        [lead]="'libelle.financer.intro' | texte"
      >
        <button heroActions type="button" class="app-hero-action" (click)="lire()">{{ 'libelle.commun.relire' | texte }}</button>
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

      <section class="fin-panneau" aria-labelledby="fin-enveloppes">
        <h2 id="fin-enveloppes">{{ 'libelle.financer.enveloppes' | texte }}</h2>
        @if (enveloppes(); as liste) {
          @if (liste.length) {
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
          } @else {
            <p>{{ 'libelle.financer.aucune-enveloppe' | texte }}</p>
          }
        }
      </section>

      @if (detail(); as d) {
        <section class="fin-panneau fin-detail" data-detail-enveloppe [attr.data-enveloppe-detail]="d.envelope.id" aria-labelledby="fin-detail-titre">
          <div class="fin-detail-entete">
            <h2 id="fin-detail-titre">{{ d.target?.title ?? d.target?.label ?? d.envelope.targetType }} · {{ d.figures.statusLabel }}</h2>
            <button type="button" class="btn btn-secondary" (click)="detail.set(null)">{{ 'libelle.commun.fermer' | texte }}</button>
          </div>
          <dl class="fin-chiffres">
            <div><dt>{{ 'libelle.financer.colonne.plafond' | texte }}</dt><dd>{{ d.figures.ceilingCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.financer.detail.parts' | texte }}</dt><dd>{{ d.figures.sharesCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.calendrier.taches.engage' | texte }}</dt><dd>{{ d.figures.engagedCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.projets.reglements.col-regle' | texte }}</dt><dd>{{ d.figures.paidCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.quotidien.apercu.disponible' | texte }}</dt><dd>{{ d.figures.availableCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.financer.detail.reste' | texte }}</dt><dd>{{ d.figures.remainingCents | cents }}</dd></div>
          </dl>
          <div class="fin-parties">
            <article class="fin-partie">
              <h3>{{ 'libelle.financer.detail.depassements' | texte: { nombre: d.overruns.length } }}</h3>
              @for (o of d.overruns; track o.id) {
                <p>{{ o.reasonLabel }} · {{ o.amountCents | cents }} · {{ o.statusLabel }}</p>
              } @empty {
                <p>{{ 'libelle.financer.detail.aucun' | texte }}</p>
              }
            </article>
            <article class="fin-partie">
              <h3>{{ 'libelle.financer.detail.demandes' | texte: { nombre: d.requests.length } }}</h3>
              @for (r of d.requests; track r.id) {
                <p>{{ r.requesterId }} · {{ r.amountCents | cents }} · {{ r.statusLabel }}</p>
              } @empty {
                <p>{{ 'libelle.financer.detail.aucun' | texte }}</p>
              }
            </article>
            <article class="fin-partie">
              <h3>{{ 'libelle.financer.detail.retours' | texte: { nombre: d.returns.length } }}</h3>
              @for (ret of d.returns; track ret.id) {
                <p>{{ ret.label }} · {{ ret.amountCents | cents }}</p>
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
  private readonly acces = inject(FinancerAcces);
  protected readonly moteur = signal<DescriptionDuMoteur | null>(null);
  protected readonly enveloppes = signal<EnveloppeVue[] | null>(null);
  protected readonly detail = signal<DetailEnveloppe | null>(null);
  protected readonly erreur = signal<string | null>(null);
  private readonly organes = computed(() => this.moteur()?.organs ?? []);

  ngOnInit(): void {
    void this.lire();
  }

  protected organesDe(partie: string) {
    return this.organes().filter((o) => o.part === partie);
  }

  protected async lire(): Promise<void> {
    this.erreur.set(null);
    try {
      const [moteur, { enveloppes }] = await Promise.all([this.acces.moteur(), this.acces.enveloppes()]);
      this.moteur.set(moteur);
      this.enveloppes.set(enveloppes);
    } catch (err) {
      this.erreur.set(err instanceof Error ? err.message : String(err));
    }
  }

  protected async ouvrirDetail(id: string): Promise<void> {
    this.erreur.set(null);
    try {
      this.detail.set(await this.acces.enveloppe(id));
    } catch (err) {
      this.erreur.set(err instanceof Error ? err.message : String(err));
    }
  }
}
