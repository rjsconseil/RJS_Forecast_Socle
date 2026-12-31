import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Api, ApiError, toApiError } from '../core/api.service';
import { EffectiveParameter, PageDuModule, ReglageDApplication } from '../core/models';
import { TextePipe, texteDuSite } from '../core/textes';
import { AppHeroComponent, HeroChip } from '../shared/app-hero.component';
import { PageReglagesSlug, reglagesUrl } from '../platform/reglage-du-site';
import { adresseDuModule } from './adresse-module';
import { ReglageGuideComponent, SaisieDuReglage, valeurEnClair } from './reglage-guide.component';

/** L'erreur d'une carte : elle s'affiche sur la carte qui l'a causée, pas en haut de la page. */
interface ErreurDeCarte { carte: string; erreur: ApiError }

/**
 * La page de configuration d'un module (`/admin/<Module>`) : ce qu'il est, ses paramètres, puis, s'il sert des applications,
 * ce que chacune attend de lui. Un module et une application se règlent avec la même carte.
 */
@Component({
  selector: 'app-admin-module',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, AppHeroComponent, ReglageGuideComponent],
  styleUrls: ['./configuration.page.scss', './audit-admin.page.scss', './admin-pages.scss', './admin-module.scss'],
  templateUrl: './admin-module.page.html',
})
export class AdminModulePage {
  private readonly api = inject(Api);
  private readonly titre = inject(Title);

  /** Le nom du module dans l'adresse : identifiant, nom affiché ou alias. */
  readonly module = input.required<string>();

  protected readonly page = signal<PageDuModule | null>(null);
  protected readonly echec = signal<string | null>(null);
  protected readonly fait = signal<string | null>(null);
  protected readonly occupee = signal<string | null>(null);
  protected readonly erreur = signal<ErreurDeCarte | null>(null);

  protected readonly adresseDuModule = adresseDuModule;
  protected readonly adresseReglages = (slug: string) => reglagesUrl(slug as PageReglagesSlug);
  protected readonly historiqueDe = (p: EffectiveParameter) => p.history.slice().reverse();

  protected readonly groupes = computed(() => {
    const groupes = new Map<string, EffectiveParameter[]>();
    for (const p of this.page()?.parametres ?? []) groupes.set(p.group, [...(groupes.get(p.group) ?? []), p]);
    return [...groupes].map(([groupe, parametres]) => ({ groupe, parametres }));
  });
  protected readonly modulable = computed(() => (this.page()?.applications ?? []).some((a) => a.parametres.length > 0));
  protected readonly pastilles = computed<HeroChip[]>(() => {
    const p = this.page();
    if (!p) return [];
    return [
      { label: 'Niveau', value: `N${p.module.level}` },
      { label: 'Réglages', value: String(p.parametres.length) },
      { label: 'Réglés à la main', value: String(p.parametres.filter((x) => x.origin === 'administration').length) },
      ...(p.applications.length ? [{ label: 'Applications servies', value: String(p.applications.length) }] : []),
    ];
  });

  constructor() {
    effect(() => { void this.lire(this.module()); });
  }

  protected async lire(nom = this.module()) {
    this.echec.set(null);
    this.erreur.set(null);
    try {
      const page = await this.api.adminModule(nom);
      if (nom !== this.module()) return;
      this.page.set(page);
      this.titre.setTitle(`${page.module.label} — Administration — RJS Forecast`);
    } catch (e) {
      if (nom !== this.module()) return;
      this.page.set(null);
      this.echec.set(toApiError(e).message);
    }
  }

  protected etatDuModule = (p: EffectiveParameter) => (p.origin === 'administration' ? 'Réglé' : 'Valeur livrée');
  protected etatDeLApplication = (p: ReglageDApplication) => (p.origin === 'application' ? 'Réglé pour elle' : p.origin === 'profil livré' ? 'Valeur livrée' : 'Comme le module');
  protected valeurDuModule = (p: ReglageDApplication) => texteDuSite('libelle.admin.module.valeur-du-module', { valeur: valeurEnClair(p, p.valeurDuModule) });
  protected erreurDe = (carte: string) => (this.erreur()?.carte === carte ? this.erreur()!.erreur : null);

  protected regler(p: EffectiveParameter, saisie: SaisieDuReglage) {
    return this.agir(p.key, `${p.label} : enregistré.`, () => this.api.setParameter(p.key, { ...saisie, expectedRevision: p.revision }));
  }
  protected retablir(p: EffectiveParameter) {
    return this.agir(p.key, `${p.label} : valeur livrée rétablie.`, () => this.api.resetParameter(p.key, p.revision));
  }
  protected reglerPour(appId: string, libelle: string, p: ReglageDApplication, saisie: SaisieDuReglage) {
    return this.agir(`${appId}/${p.key}`, `${p.label} : enregistré pour ${libelle}.`, () => this.api.setAppParameter(p.module, appId, p.key, { ...saisie, expectedRevision: p.revision }));
  }
  protected retablirPour(appId: string, libelle: string, p: ReglageDApplication) {
    return this.agir(`${appId}/${p.key}`, `${p.label} : valeur livrée rétablie pour ${libelle}.`, () => this.api.resetAppParameter(p.module, appId, p.key, p.revision));
  }

  /** Un geste à la fois : écrit, relit la page (une valeur du module se voit aussi sous les applications), et le dit. */
  private async agir(carte: string, message: string, geste: () => Promise<unknown>) {
    this.fait.set(null);
    this.erreur.set(null);
    this.occupee.set(carte);
    try {
      await geste();
      await this.lire();
      this.fait.set(message);
    } catch (e) {
      this.erreur.set({ carte, erreur: toApiError(e) });
    } finally {
      this.occupee.set(null);
    }
  }
}
