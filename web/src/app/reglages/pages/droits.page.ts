import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { CompteEtDroits, DroitsDesComptes, DroitsReglages, FamilleReglages, NiveauReglages } from '../../core/models';
import { DroitsReglagesService } from '../../core/droits-reglages';
import { confierRail } from './reglages-rail';
import { dateLisible } from './historique.page';
import { TextePipe } from '../../core/textes';
import { RouterLink } from '@angular/router';
import { REGLAGES_PAGES, reglagesUrl, type PageReglages } from '../../platform/reglage-du-site';
import { inputValue } from '../../shared/dom-events';

/** Nom d'un niveau de droit, en clair. */
export const NIVEAUX_LISIBLES: Record<NiveauReglages, string> = { aucun: 'Aucun accès', voir: 'Voir', regler: 'Régler' };

/**
 * Les pages de Réglages qu'ouvre une famille de droits (la famille d'une page est la sienne, ou son slug). Une
 * famille d'application autonome règle ses paramètres dans Paramètres du site. Les pages de toute la section et
 * celles de l'administration seule n'en dépendent pas.
 */
export function pagesDeLaFamille(famille: string): PageReglages[] {
  const cle = famille.startsWith('aa.') ? 'parametres' : famille;
  return REGLAGES_PAGES.filter((p) => !p.administration && !p.touteLaSection && (p.famille ?? p.slug) === cle);
}

/** Chiffres de la bande d'en-tête des droits. */
export function chiffresDesDroits(d: DroitsDesComptes | null) {
  const comptes = d?.comptes ?? [];
  const autres = comptes.filter((c) => c.role !== 'admin');
  const avecAcces = autres.filter((c) => Object.values(c.droits).some((n) => n !== 'aucun'));
  return {
    comptes: comptes.length,
    administrateurs: comptes.length - autres.length,
    avecAcces: avecAcces.length,
    sansAcces: autres.length - avecAcces.length,
  };
}

/**
 * Réglages › Droits (administration seule) : pour chaque compte du site, ce qu'il peut faire sur chaque famille de
 * réglages : aucun accès (la page ne lui est pas proposée), voir (lecture seule) ou régler. Un administrateur règle
 * tout ; ses droits ne se changent pas ici.
 */
@Component({
  imports: [TextePipe, RouterLink],
  selector: 'astra-reglages-droits',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.droits.droits-sur-les-reglages' | texte" [attr.aria-busy]="!donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.droits.comptes-du-site' | texte }}</span><strong>{{ donnees() ? k.comptes : '—' }}</strong><small>{{ 'libelle.commun.dont' | texte }} {{ 'libelle.astra.droits.administrateur-s' | texte: { nombre: k.administrateurs } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.droits.avec-un-acces' | texte }}</span><strong>{{ donnees() ? k.avecAcces : '—' }}</strong><small>{{ 'libelle.astra.droits.voient-ou-reglent-au-moins-une-famille' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.droits.sans-acces' | texte }}</span><strong>{{ donnees() ? k.sansAcces : '—' }}</strong><small>{{ 'libelle.astra.droits.reglages-non-proposes' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.droits.familles' | texte }}</span><strong>{{ donnees()?.familles?.length ?? '—' }}</strong><small>{{ 'libelle.astra.droits.une-page-chacune' | texte }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!donnees() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.droits.chargement-des-droits' | texte }}</p> }

      @if (donnees(); as d) {
        <div class="astra-historique-scroll">
          <table class="astra-historique-table astra-droits-table">
            <caption class="astra-visually-hidden">{{ 'libelle.astra.droits.droits-de-chaque-compte-sur-chaque-famil' | texte }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ 'libelle.astra.droits.compte' | texte }}</th>
                @for (f of d.familles; track f.key) { <th scope="col">{{ f.label }}</th> }
                <th scope="col"><span class="astra-visually-hidden">{{ 'libelle.astra.droits.actions' | texte }}</span></th>
              </tr>
            </thead>
            <tbody>
              @for (c of d.comptes; track c.userId) {
                <tr [attr.data-compte]="c.userId">
                  <th scope="row">
                    {{ c.label }}
                    <small class="muted">@if (c.role === 'admin') { {{ 'libelle.astra.droits.administrateur-regle-tout' | texte }} } @else if (c.updatedAt) { {{ 'libelle.astra.droits.droits-du' | texte: { date: date(c.updatedAt) } }}@if (c.by?.label) { {{ 'libelle.astra.droits.par' | texte: { auteur: c.by.label } }} } } @else { {{ 'libelle.astra.droits.aucun-droit-donne' | texte }} }</small>
                  </th>
                  @for (f of d.familles; track f.key) {
                    <td>
                      @if (c.role === 'admin') {
                        <span class="astra-droit" data-niveau="regler">{{ lisible.regler }}</span>
                      } @else {
                        <select [attr.aria-label]="'Droit de ' + c.label + ' sur ' + f.label" [value]="valeur(c, f.key)" (change)="changer(c, f.key, inputValue($event))">
                          @for (n of d.niveaux; track n) { <option [value]="n" [selected]="valeur(c, f.key) === n">{{ lisible[n] }}</option> }
                        </select>
                      }
                    </td>
                  }
                  <td>
                    @if (c.role !== 'admin' && modifie(c)) {
                      <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="enregistrer(c)">{{ 'libelle.commun.enregistrer' | texte }}</button>
                      <button type="button" class="btn btn-secondary btn-sm" [disabled]="busy()" (click)="annuler(c)">{{ 'libelle.commun.annuler' | texte }}</button>
                    }
                    @if (info()?.userId === c.userId) { <small class="muted" role="status">{{ info()?.text }}</small> }
                  </td>
                </tr>
              } @empty {
                <tr><td [attr.colspan]="d.familles.length + 2" class="muted">{{ 'libelle.astra.droits.aucun-compte-sur-ce-site-le-poste-de-tra' | texte }}</td></tr>
              }
            </tbody>
          </table>
        </div>

        <section class="astra-droits-familles" aria-labelledby="droits-familles-titre">
          <h3 id="droits-familles-titre" class="astra-param-famille">{{ 'libelle.astra.droits.ce-que-couvre-chaque-famille' | texte }}</h3>
          <p class="astra-controle-lead">{{ 'libelle.astra.droits.lead-familles' | texte }}</p>
          <dl class="astra-droits-familles-liste">
            @for (f of d.familles; track f.key) {
              <div [attr.data-famille]="f.key">
                <dt>{{ f.label }}</dt>
                <dd>@for (p of pages(f.key); track p.slug; let last = $last) { <a [routerLink]="url(p.slug)">{{ p.label }}</a>@if (!last) {, } }</dd>
              </div>
            }
          </dl>
        </section>
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="focus">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        <p>{{ 'libelle.astra.droits.voir-la-page-souvre-en-lecture-seule-reg' | texte }}</p>
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.droits.le-serveur-applique-ces-droits-a-chaque' | texte }}</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesDroitsPage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  private readonly droitsService = inject(DroitsReglagesService);
  protected readonly lisible = NIVEAUX_LISIBLES;
  protected readonly date = dateLisible;
  protected readonly pages = pagesDeLaFamille;
  protected readonly url = reglagesUrl;
  protected readonly donnees = signal<DroitsDesComptes | null>(null);
  /** Brouillons par compte : les droits choisis, pas encore enregistrés. */
  protected readonly brouillons = signal<Record<string, DroitsReglages>>({});
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<{ userId: string; text: string } | null>(null);
  protected readonly chiffres = computed(() => chiffresDesDroits(this.donnees()));
  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  /** `enregistre` : le compte qui vient d'être écrit ; les choix en cours des autres restent. */
  protected async lire(enregistre?: string) {
    try {
      this.donnees.set(await this.api.droitsDesComptes());
      this.brouillons.update((b) => (enregistre ? Object.fromEntries(Object.entries(b).filter(([id]) => id !== enregistre)) : {}));
    } catch (e) {
      this.error.set('Les droits n’ont pas pu être lus : ' + toApiError(e).message);
    }
  }

  protected valeur(c: CompteEtDroits, f: FamilleReglages): NiveauReglages {
    return this.brouillons()[c.userId]?.[f] ?? c.droits[f];
  }

  protected changer(c: CompteEtDroits, f: FamilleReglages, n: NiveauReglages) {
    this.info.set(null);
    this.brouillons.update((b) => ({ ...b, [c.userId]: { ...(b[c.userId] ?? c.droits), [f]: n } }));
  }

  protected modifie(c: CompteEtDroits) {
    const b = this.brouillons()[c.userId];
    return !!b && JSON.stringify(b) !== JSON.stringify(c.droits);
  }

  protected annuler(c: CompteEtDroits) {
    this.brouillons.update((b) => { const { [c.userId]: _, ...reste } = b; return reste; });
  }

  protected async enregistrer(c: CompteEtDroits) {
    const b = this.brouillons()[c.userId];
    if (!b) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.api.setDroitsReglages(c.userId, b, c.revision);
      await this.lire(c.userId);
      this.info.set({ userId: c.userId, text: 'Droits enregistrés.' });
      void this.droitsService.charger(true);
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
