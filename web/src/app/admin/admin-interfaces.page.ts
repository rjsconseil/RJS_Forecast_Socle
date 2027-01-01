import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, ApiError, toApiError } from '../core/api.service';
import { ChubInterfaceInfo, ChubInterfaceService, Jambe2InterfaceService, PORTE_JAMBE_1, PORTE_JAMBE_2 } from '../core/chub-interface';
import { EffectiveParameter } from '../core/models';
import { TextePipe, texteDuSite } from '../core/textes';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { ReglageGuideComponent, SaisieDuReglage } from './reglage-guide.component';

const INTERFACE_ACTIVE = 'chub.interfaceActive';
const VERROU = 'chub.verrouillerInterfacesInactives';
/** Ce qui change d'une jambe à l'autre : la porte, les textes, et les écrans d'essai des middlewares, propres à la Jambe 1. */
const JAMBE_1 = {
  porte: PORTE_JAMBE_1, nom: 'libelle.site.app.rjs-forecast', titre: 'libelle.admin.interfaces.titre', intro: 'libelle.admin.interfaces.intro', ouvrir: 'libelle.admin.interfaces.ouvrir',
  acces: [VERROU, 'chub.exposerVuesMiddleware'], autre: '/admin/interfaces-jambe-2', autreTitre: 'libelle.admin.interfaces.jambe-2.titre',
};
const JAMBE_2 = {
  porte: PORTE_JAMBE_2, nom: 'libelle.site.home.forecast-jambe-2', titre: 'libelle.admin.interfaces.jambe-2.titre', intro: 'libelle.admin.interfaces.jambe-2.intro', ouvrir: 'libelle.admin.interfaces.jambe-2.ouvrir',
  acces: [VERROU], autre: '/admin/interfaces', autreTitre: 'libelle.admin.interfaces.titre',
};

/**
 * Interfaces Forecast (`/admin/interfaces`) : l'application qu'ouvre « RJS Forecast » depuis l'accueil du site.
 * La même page règle « Forecast_Jambe_2 » (`/admin/interfaces-jambe-2`, donnée de route `jambe2`), dans la base de la Jambe 2.
 */
@Component({
  selector: 'app-admin-interfaces',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, AppHeroComponent, ReglageGuideComponent],
  styleUrls: ['./configuration.page.scss', './admin-pages.scss', './admin-module.scss'],
  template: `
    <section class="page cfg-page" data-ui-pattern="page" aria-labelledby="itf-title">
      <rjs-app-hero
        data-sticky-hero tone="indigo" headingId="itf-title"
        [title]="cote.titre | texte"
        [kicker]="'libelle.admin.interfaces.surtitre' | texte"
        [lead]="cote.intro | texte"
        [chips]="pastilles()"
        [result]="erreur() && !carte() ? { message: erreur()!.message, tone: 'danger' } : fait() ? { message: fait()!, tone: 'success' } : null"
      >
        <a heroPrimary class="app-hero-action" [routerLink]="'/' + cote.porte">{{ cote.ouvrir | texte }}</a>
        <button heroActions type="button" class="app-hero-action" (click)="lire()">{{ 'libelle.commun.relire' | texte }}</button>
        <a heroActions class="app-hero-action is-secondary" [routerLink]="cote.autre">{{ cote.autreTitre | texte }}</a>
        <a heroActions class="app-hero-action is-secondary" routerLink="/admin">{{ 'libelle.admin.module.tous-les-modules' | texte }}</a>
      </rjs-app-hero>

      <section class="cfg-panel" data-ui-pattern="panel" aria-labelledby="itf-choix">
        <span class="cfg-number">{{ 'libelle.admin.interfaces.interface-du-site' | texte }}</span>
        <h2 id="itf-choix">{{ 'libelle.admin.interfaces.laquelle-ouvrir' | texte }}</h2>
        <p>{{ origine() | texte }}</p>
        <div class="itf-grille">
          @for (i of chub.interfaces(); track i.id) {
            @let active = i.id === chub.interfaceId();
            <article class="itf-carte" [class.est-active]="active" [attr.data-interface]="i.code" [attr.aria-labelledby]="'itf-' + i.id">
              <span class="cfg-number">{{ (i.id === chub.defaultInterfaceId() ? 'libelle.admin.interfaces.numero-standard' : 'libelle.admin.interfaces.numero') | texte: { numero: i.id } }}</span>
              <h3 [id]="'itf-' + i.id">{{ i.label }}</h3>
              <p>{{ i.description }}</p>
              <p><code>{{ i.basePath }}</code></p>
              @if (active) {
                <p class="itf-etat">{{ 'libelle.admin.interfaces.active' | texte }}</p>
              } @else {
                <button type="button" class="btn btn-primary" [disabled]="occupe()" (click)="activer(i)">{{ 'libelle.admin.interfaces.activer' | texte }}</button>
              }
            </article>
          } @empty {
            <p class="cfg-notice" role="status">{{ (absente() ? 'libelle.admin.interfaces.jambe-2.absente' : 'libelle.commun.chargement') | texte }}</p>
          }
        </div>
        @if (chub.origin() !== DEFAUT) {
          <div class="cfg-actions"><button type="button" class="btn btn-secondary" [disabled]="occupe()" (click)="revenirAuStandard()">{{ 'libelle.admin.interfaces.revenir' | texte }}</button></div>
        }
      </section>

      @if (!absente()) {
        <section class="cfg-panel" data-ui-pattern="panel" aria-labelledby="itf-acces">
          <span class="cfg-number">{{ 'libelle.admin.interfaces.acces' | texte }}</span>
          <h2 id="itf-acces">{{ 'libelle.admin.interfaces.acces-aux-autres' | texte }}</h2>
          <div class="cfg-settings-grid">
            @for (p of acces(); track p.key) {
              <rjs-reglage-guide
                [reglage]="p" [etat]="p.origin === 'administration' ? 'Réglé' : 'Valeur livrée'" [administre]="p.origin === 'administration'"
                [historique]="p.history.slice().reverse()" [occupe]="occupe()" [erreur]="carte() === p.key ? erreur() : null"
                (enregistrer)="regler(p, $event)" (retablir)="retablir(p)" (relire)="lire()"
              />
            }
          </div>
        </section>
      }
    </section>
  `,
})
export class AdminInterfacesPage implements OnInit {
  private readonly api = inject(Api);
  private readonly jambe2 = inject(ActivatedRoute).snapshot?.data?.['jambe2'] === true;
  protected readonly chub: ChubInterfaceService = inject(this.jambe2 ? Jambe2InterfaceService : ChubInterfaceService);
  protected readonly cote = this.jambe2 ? JAMBE_2 : JAMBE_1;
  private readonly jambe = this.jambe2 ? ('jambe2' as const) : undefined;
  /** La Jambe 2 n'a pas répondu : rien à régler tant qu'elle est arrêtée. */
  protected readonly absente = signal(false);
  protected readonly DEFAUT = 'défaut du code';

  /** Le réglage de l'interface active : sa révision protège d'une écriture faite entre-temps ailleurs. */
  private readonly choix = signal<EffectiveParameter | null>(null);
  protected readonly acces = signal<EffectiveParameter[]>([]);
  protected readonly occupe = signal(false);
  protected readonly fait = signal<string | null>(null);
  protected readonly erreur = signal<ApiError | null>(null);
  /** Le réglage d'accès qui a causé l'erreur (`null` : le choix de l'interface). */
  protected readonly carte = signal<string | null>(null);

  protected readonly pastilles = computed<HeroChip[]>(() => {
    const active = this.chub.interfaces().find((i) => i.id === this.chub.interfaceId());
    return active ? [{ label: `Ouverte par ${texteDuSite(this.cote.nom)}`, value: active.label }, { label: 'Interfaces', value: String(this.chub.interfaces().length) }] : [];
  });
  /** D'où vient le choix en vigueur : personne ne l'a réglé, ou il est posé (ici ou dans la base). */
  protected readonly origine = computed(() => (this.chub.origin() === this.DEFAUT ? 'libelle.admin.interfaces.origine-defaut' : 'libelle.admin.interfaces.origine-reglee'));

  ngOnInit() {
    void this.lire();
  }

  protected async lire() {
    this.erreur.set(null);
    try {
      const lecture = this.chub.load();
      if (this.jambe2) {
        await lecture;
        this.absente.set(!this.chub.loaded());
        if (this.absente()) return;
      }
      const [, choix, ...acces] = await Promise.all([lecture, this.api.adminParameter(INTERFACE_ACTIVE, this.jambe), ...this.cote.acces.map((cle) => this.api.adminParameter(cle, this.jambe))]);
      this.choix.set(choix);
      this.acces.set(this.jambe2 ? acces.map((p) => ({ ...p, description: texteDuSite('libelle.admin.interfaces.jambe-2.verrou') })) : acces);
    } catch (e) {
      this.carte.set(null);
      this.erreur.set(toApiError(e));
    }
  }

  protected activer(i: ChubInterfaceInfo) {
    return this.agir(null, `${texteDuSite(this.cote.nom)} ouvre maintenant ${i.label}.`, () => this.api.activerInterface(i.id, this.choix()?.revision ?? 0, this.jambe));
  }
  protected revenirAuStandard() {
    return this.agir(null, `${texteDuSite(this.cote.nom)} ouvre de nouveau l’interface standard.`, () => this.api.reinitialiserInterface(this.choix()?.revision ?? 0, this.jambe));
  }
  protected regler(p: EffectiveParameter, saisie: SaisieDuReglage) {
    return this.agir(p.key, `${p.label} : enregistré.`, () => this.api.setParameter(p.key, { ...saisie, expectedRevision: p.revision }, this.jambe));
  }
  protected retablir(p: EffectiveParameter) {
    return this.agir(p.key, `${p.label} : valeur livrée rétablie.`, () => this.api.resetParameter(p.key, p.revision, this.jambe));
  }

  private async agir(carte: string | null, message: string, geste: () => Promise<unknown>) {
    this.fait.set(null);
    this.erreur.set(null);
    this.carte.set(carte);
    this.occupe.set(true);
    try {
      await geste();
      await this.lire();
      this.fait.set(message);
    } catch (e) {
      this.erreur.set(toApiError(e));
    } finally {
      this.occupe.set(false);
    }
  }
}
