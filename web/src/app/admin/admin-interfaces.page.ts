import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, ApiError, toApiError } from '../core/api.service';
import { ChubInterfaceInfo, ChubInterfaceService } from '../core/chub-interface';
import { EffectiveParameter } from '../core/models';
import { TextePipe } from '../core/textes';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { ReglageGuideComponent, SaisieDuReglage } from './reglage-guide.component';

const INTERFACE_ACTIVE = 'chub.interfaceActive';
/** Les réglages qui accompagnent le choix de l'interface : l'accès aux autres, et les écrans d'essai des middlewares. */
const ACCES = ['chub.verrouillerInterfacesInactives', 'chub.exposerVuesMiddleware'];

/** Interfaces Forecast (`/admin/interfaces`) : l'application qu'ouvre « RJS Forecast » depuis l'accueil du site. */
@Component({
  selector: 'app-admin-interfaces',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, AppHeroComponent, ReglageGuideComponent],
  styleUrls: ['./configuration.page.scss', './admin-pages.scss', './admin-module.scss'],
  template: `
    <section class="page cfg-page" data-ui-pattern="page" aria-labelledby="itf-title">
      <rjs-app-hero
        data-sticky-hero tone="indigo" headingId="itf-title"
        [title]="'libelle.admin.interfaces.titre' | texte"
        [kicker]="'libelle.admin.interfaces.surtitre' | texte"
        [lead]="'libelle.admin.interfaces.intro' | texte"
        [chips]="pastilles()"
        [result]="erreur() && !carte() ? { message: erreur()!.message, tone: 'danger' } : fait() ? { message: fait()!, tone: 'success' } : null"
      >
        <a heroPrimary class="app-hero-action" routerLink="/forecast">{{ 'libelle.admin.interfaces.ouvrir' | texte }}</a>
        <button heroActions type="button" class="app-hero-action" (click)="lire()">{{ 'libelle.commun.relire' | texte }}</button>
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
              <span class="cfg-number">{{ (i.role === 'standard' ? 'libelle.admin.interfaces.numero-standard' : 'libelle.admin.interfaces.numero') | texte: { numero: i.id } }}</span>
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
            <p class="cfg-notice" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
          }
        </div>
        @if (chub.origin() !== DEFAUT) {
          <div class="cfg-actions"><button type="button" class="btn btn-secondary" [disabled]="occupe()" (click)="revenirAuStandard()">{{ 'libelle.admin.interfaces.revenir' | texte }}</button></div>
        }
      </section>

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
    </section>
  `,
})
export class AdminInterfacesPage implements OnInit {
  private readonly api = inject(Api);
  protected readonly chub = inject(ChubInterfaceService);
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
    return active ? [{ label: 'Ouverte par RJS Forecast', value: active.label }, { label: 'Interfaces', value: String(this.chub.interfaces().length) }] : [];
  });
  /** D'où vient le choix en vigueur : personne ne l'a réglé, ou il est posé (ici ou dans la base). */
  protected readonly origine = computed(() => (this.chub.origin() === this.DEFAUT ? 'libelle.admin.interfaces.origine-defaut' : 'libelle.admin.interfaces.origine-reglee'));

  ngOnInit() {
    void this.lire();
  }

  protected async lire() {
    this.erreur.set(null);
    try {
      const [, choix, ...acces] = await Promise.all([this.chub.load(), this.api.adminParameter(INTERFACE_ACTIVE), ...ACCES.map((cle) => this.api.adminParameter(cle))]);
      this.choix.set(choix);
      this.acces.set(acces);
    } catch (e) {
      this.carte.set(null);
      this.erreur.set(toApiError(e));
    }
  }

  protected activer(i: ChubInterfaceInfo) {
    return this.agir(null, `RJS Forecast ouvre maintenant ${i.label}.`, () => this.api.activerInterface(i.id, this.choix()?.revision ?? 0));
  }
  protected revenirAuStandard() {
    return this.agir(null, 'RJS Forecast ouvre de nouveau l’interface standard.', () => this.api.reinitialiserInterface(this.choix()?.revision ?? 0));
  }
  protected regler(p: EffectiveParameter, saisie: SaisieDuReglage) {
    return this.agir(p.key, `${p.label} : enregistré.`, () => this.api.setParameter(p.key, { ...saisie, expectedRevision: p.revision }));
  }
  protected retablir(p: EffectiveParameter) {
    return this.agir(p.key, `${p.label} : valeur livrée rétablie.`, () => this.api.resetParameter(p.key, p.revision));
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
