import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { CarteDesReglages, SourcesDuContenu, TexteDeLInterface, TextesDeLInterface } from '../../core/models';
import { CarteDesReglagesService } from '../../core/carte-des-reglages';
import { TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { TEXTES_KEY } from './textes.page';
import { cleDeLAdresse } from './ciblage';
import { adresseOuvrable, UtiliseSur } from './utilise-sur';
import { nomDeSection } from './ensemble.page';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { inputValue, detailsOpen } from '../../shared/dom-events';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Les textes que la recherche garde (clé, texte, origine). */
const textesCherches = (textes: TexteDeLInterface[], recherche: string) => {
  const q = plie(recherche);
  return q ? textes.filter((x) => plie(`${x.cle} ${x.texte} ${x.origine}`).includes(q)) : textes;
};

/** Le bloc d'un contenu : l'écran qui l'affiche (libelle.<zone>.<page>.…), sinon sa famille (aides, météo, messages). */
export function blocDuContenu(x: Pick<TexteDeLInterface, 'cle' | 'famille'>): string {
  const [genre, zone, page] = x.cle.split('.');
  if (genre !== 'libelle') return x.famille;
  if (zone === 'commun') return 'Libellés communs';
  return `Écran ${zone} › ${page}`;
}

/** Les contenus du site rangés par bloc (dans l'ordre du fichier), filtrés par la recherche (clé, texte, origine). */
export function blocsDeContenu(textes: TexteDeLInterface[], recherche: string) {
  const blocs = new Map<string, TexteDeLInterface[]>();
  for (const x of textesCherches(textes, recherche)) {
    const b = blocDuContenu(x);
    blocs.set(b, [...(blocs.get(b) ?? []), x]);
  }
  return [...blocs].map(([bloc, contenus]) => ({ bloc, contenus }));
}

/** Un groupe de textes : une page du site (et les textes qu'elle affiche), ou un bloc du fichier. */
export interface GroupeDeContenus {
  id: string;
  titre: string;
  /** Section de la page, en clair (rangement par page). */
  section: string | null;
  /** Adresse où ouvrir la page (absente pour un bloc, ou une page à identifiant). */
  url: string | null;
  contenus: TexteDeLInterface[];
}

/** Id du groupe des textes qu'aucune page ne montre d'après la carte (messages du serveur, textes non relevés). */
export const SANS_PAGE = 'sans-page';

/**
 * Les textes rangés par page du site, d'après la carte des réglages : les pages du site d'abord, celles de
 * Réglages ensuite, puis les textes sans page détectée. Un texte affiché par plusieurs pages figure sous chacune.
 */
export function pagesDeContenu(textes: TexteDeLInterface[], carte: CarteDesReglages | null, recherche: string): GroupeDeContenus[] {
  const gardes = textesCherches(textes, recherche);
  const parCle = new Map(gardes.map((x) => [x.cle, x]));
  const vus = new Set<string>();
  const pages = [...(carte?.pages ?? [])].sort((a, b) => Number(a.section === 'reglages') - Number(b.section === 'reglages'));
  const groupes: GroupeDeContenus[] = [];
  for (const p of pages) {
    const contenus = (p.reglages.textes ?? []).map((c) => parCle.get(c)).filter((x): x is TexteDeLInterface => !!x);
    if (!contenus.length) continue;
    for (const x of contenus) vus.add(x.cle);
    groupes.push({ id: p.url, titre: p.label, section: p.section ? nomDeSection(p.section) : null, url: adresseOuvrable(p.url), contenus });
  }
  const reste = gardes.filter((x) => !vus.has(x.cle));
  if (reste.length) groupes.push({ id: SANS_PAGE, titre: 'Sans page détectée', section: null, url: null, contenus: reste });
  return groupes;
}

/** Les textes rangés par bloc du fichier, au même format que le rangement par page. */
export const groupesParBloc = (textes: TexteDeLInterface[], recherche: string): GroupeDeContenus[] =>
  blocsDeContenu(textes, recherche).map((b) => ({ id: b.bloc, titre: b.bloc, section: null, url: null, contenus: b.contenus }));

export type RangementDesTextes = 'page' | 'bloc';

/** Le fichier des contenus, au format de textes-du-site.json, avec les textes en vigueur (à reprendre dans le code). */
export function fichierDesContenus(t: TextesDeLInterface, textes: TexteDeLInterface[]) {
  return { familles: t.familles, textes: textes.map(({ cle, famille, texte }) => ({ cle, famille, texte })) };
}

/**
 * Réglages › Écriture › Textes des pages : tous les contenus écrits du site (titres, explications, libellés,
 * messages), rangés par page du site (d'après la carte des réglages) ou par bloc du fichier, et modifiables. Les textes d'origine sont dans api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json ;
 * un texte modifié ici est enregistré dans le réglage vocabulaire.textes, et le fichier complet peut être téléchargé.
 */
@Component({
  selector: 'astra-reglages-contenus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, UtiliseSur, RouterLink],
  template: `
    <div class="astra-page astra-reglages-page">
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.contenus.chiffres' | texte" [attr.aria-busy]="!donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.contenus.contenus' | texte }}</span><strong>{{ donnees() ? brouillon().length : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-modifies' | texte: { nombre: modifies() } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.contenus.pages' | texte }}</span><strong>{{ donnees() && carte() ? pagesAvecTextes() : '—' }}</strong><small>{{ 'libelle.astra.contenus.du-site-et-de-reglages' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.contenus.blocs' | texte }}</span><strong>{{ donnees() ? nombreDeBlocs() : '—' }}</strong><small>{{ 'libelle.astra.contenus.par-ecran' | texte }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!donnees() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees(); as t) {
      <section class="astra-reglages-textes" aria-labelledby="titre-contenus">
        <h2 class="astra-reglages-colonne-titre" id="titre-contenus">{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-textes' | texte }}</p>
        <div class="astra-contenus-outils">
          <div class="astra-param-line astra-vocabulaire-recherche">
            <label for="contenus-recherche">{{ 'libelle.astra.rjsf-texte.chercher-un-texte' | texte }}</label>
            <input id="contenus-recherche" type="search" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
          </div>
          <div class="astra-contenus-rangement" role="radiogroup" aria-labelledby="contenus-ranger-par">
            <span id="contenus-ranger-par">{{ 'libelle.astra.contenus.ranger-par' | texte }}</span>
            <label><input type="radio" name="contenus-rangement" value="page" [checked]="rangement() === 'page'" (change)="ranger('page')" /> {{ 'libelle.astra.contenus.par-page-du-site' | texte }}</label>
            <label><input type="radio" name="contenus-rangement" value="bloc" [checked]="rangement() === 'bloc'" (change)="ranger('bloc')" /> {{ 'libelle.astra.contenus.par-bloc-du-fichier' | texte }}</label>
          </div>
        </div>
        @if (rangement() === 'page' && !carte()) { <p class="muted" role="status">{{ 'libelle.astra.contenus.carte-en-lecture' | texte }}</p> }
        @for (b of groupes(); track b.id) {
          <details class="astra-textes-famille" [attr.data-bloc]="b.id" [open]="!!recherche() || ouverts().has(b.id)" (toggle)="basculer(b.id, detailsOpen($event))">
            <summary>
              <h3 class="astra-param-famille">{{ b.titre }} <small class="muted">{{ b.contenus.length }}</small>@if (b.section) { <small class="astra-contenus-section">{{ b.section }}</small> }</h3>
            </summary>
            @if (b.url) { <p class="astra-contenus-ouvrir"><a [routerLink]="b.url" [queryParams]="{ reperes: 'textes' }">{{ 'libelle.astra.contenus.ouvrir-la-page' | texte }}</a> <code>{{ b.url }}</code></p> }
            @if (recherche() || ouverts().has(b.id)) {
              <dl class="astra-vocabulaire">
                @for (x of b.contenus; track x.cle) {
                  <div class="astra-vocabulaire-mot" [attr.data-texte]="x.cle" [attr.data-reglage]="x.cle">
                    <dt>{{ x.cle }}</dt>
                    <dd>
                      <textarea rows="2" maxlength="800" [attr.aria-label]="'Texte ' + x.cle" [value]="x.texte" (input)="setTexte(x.cle, inputValue($event))"></textarea>
                      @if (x.texte !== x.origine) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.a-lorigine' | texte: { origine: x.origine } }}</small> }
                      @if (x.valeurs.length) { <small class="muted">{{ 'libelle.astra.vocabulaire.valeurs' | texte }} @for (n of x.valeurs; track n) { <code>{{ '{' + n + '}' }}</code> }</small> }
                      @if (x.termes?.length) { <small class="muted">{{ 'libelle.astra.rjsf-texte.termes' | texte }} @for (n of x.termes; track n) { <code>{{ '{terme:' + n + '}' }}</code> }</small> }
                      @if (sourcesDe(x.cle); as src) {
                        <small class="astra-contenus-sources">{{ 'libelle.astra.contenus.sources' | texte }}
                          @for (c of src; track c) { <span class="astra-rjsf-source-pastille" [attr.data-source]="c">{{ labelDeSource(c) }}</span> }
                          <a [routerLink]="sourcesUrl" [queryParams]="{ cle: x.cle }">{{ 'libelle.astra.contenus.voir-les-sources' | texte }}</a>
                        </small>
                      }
                      <astra-utilise-sur [cle]="x.cle" />
                    </dd>
                  </div>
                }
              </dl>
            }
          </details>
        }
        <div class="astra-calcul-actions">
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrer()">{{ 'libelle.astra.vocabulaire.enregistrer-les-textes' | texte }}</button>
          @if (changes()) { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annuler()">{{ 'libelle.commun.annuler' | texte }}</button> }
          <button type="button" class="btn btn-secondary" (click)="telecharger()">{{ 'libelle.astra.contenus.telecharger-le-fichier' | texte }}</button>
          @if (t.parameter.origin === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(t.parameter.revision)">{{ 'libelle.astra.vocabulaire.reprendre-les-textes-dorigine' | texte }}</button> }
          @if (info()) { <small class="muted" role="status">{{ info() }}</small> }
        </div>
      </section>
      }
    </div>
  `,
})
export class ReglagesContenusPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly detailsOpen = detailsOpen;
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  private readonly carteService = inject(CarteDesReglagesService);
  protected readonly carte = this.carteService.carte;
  /** Rangement des textes : par page du site (par défaut) ou par bloc du fichier. */
  protected readonly rangement = signal<RangementDesTextes>('page');
  /** Un texte visé par l'adresse (`?cle=`) : la recherche le montre seul, son bloc ouvert. */
  private readonly cible = cleDeLAdresse();
  protected readonly donnees = signal<TextesDeLInterface | null>(null);
  protected readonly brouillon = signal<TexteDeLInterface[]>([]);
  protected readonly recherche = signal('');
  protected readonly ouverts = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly groupes = computed(() =>
    this.rangement() === 'page' ? pagesDeContenu(this.brouillon(), this.carte(), this.recherche()) : groupesParBloc(this.brouillon(), this.recherche()));
  protected readonly nombreDeBlocs = computed(() => blocsDeContenu(this.brouillon(), '').length);
  protected readonly pagesAvecTextes = computed(() => pagesDeContenu(this.brouillon(), this.carte(), '').filter((g) => g.id !== SANS_PAGE).length);
  protected readonly modifies = computed(() => this.brouillon().filter((x) => x.texte !== x.origine).length);

  /** Les sources du contenu (RJSF TM › Sources du contenu) : d'où vient chaque trou d'un texte. Lues sans bloquer la page. */
  private readonly sources = signal<SourcesDuContenu | null>(null);
  private readonly sourcesParTexte = computed(() => new Map((this.sources()?.textes ?? []).map((t) => [t.cle, t.sources])));
  private readonly labelsDesSources = computed(() => new Map((this.sources()?.sources ?? []).map((s) => [s.cle, s.label])));
  protected readonly sourcesUrl = reglagesUrl('rjsf-sources');

  ngOnInit() {
    const cle = this.cible();
    if (cle) this.recherche.set(cle);
    void this.carteService.charger();
    void this.lire();
    void this.lireLesSources();
  }

  private async lireLesSources() {
    try {
      this.sources.set(await this.api.sourcesDuContenu());
    } catch {
      this.sources.set(null);
    }
  }

  /** Les sources d'un texte à trous (null pour un texte statique ou tant qu'elles ne sont pas lues). */
  protected sourcesDe(cle: string) {
    return this.sourcesParTexte().get(cle) ?? null;
  }
  protected labelDeSource(c: string) {
    return this.labelsDesSources().get(c as never) ?? c;
  }

  protected async lire() {
    try {
      const d = (await this.api.rjsfTexte()).textesDeLInterface;
      this.donnees.set(d);
      this.brouillon.set(structuredClone(d.textes));
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  protected ranger(r: RangementDesTextes) {
    this.rangement.set(r);
    this.ouverts.set(new Set());
  }

  protected basculer(bloc: string, ouvert: boolean) {
    if (this.recherche() || ouvert === this.ouverts().has(bloc)) return;
    const s = new Set(this.ouverts());
    if (ouvert) s.add(bloc);
    else s.delete(bloc);
    this.ouverts.set(s);
  }

  protected setTexte(cle: string, texte: string) {
    this.brouillon.update((ts) => ts.map((x) => (x.cle === cle ? { ...x, texte } : x)));
  }

  private valeur(liste: TexteDeLInterface[]) {
    return liste.map(({ cle, texte }) => ({ cle, texte }));
  }

  protected changes() {
    return JSON.stringify(this.valeur(this.brouillon())) !== JSON.stringify(this.valeur(this.donnees()?.textes ?? []));
  }

  protected annuler() {
    this.brouillon.set(structuredClone(this.donnees()?.textes ?? []));
  }

  private async run(message: string, work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      await this.textesDuSite.load();
      this.info.set(message);
      await this.lire();
    } catch (e) {
      this.info.set(null);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected enregistrer() {
    const p = this.donnees()?.parameter;
    if (!p) return;
    if (!this.changes()) { this.info.set('Aucun changement à enregistrer.'); return; }
    void this.run('Enregistré.', () => this.api.setParameter(TEXTES_KEY, { value: this.valeur(this.brouillon()), expectedRevision: p.revision }));
  }

  protected reprendre(revision: number) {
    void this.run('Valeur d’origine reprise.', () => this.api.resetParameter(TEXTES_KEY, revision));
  }

  /** Télécharge les contenus en vigueur au format de textes-du-site.json. */
  protected telecharger() {
    const d = this.donnees();
    if (!d) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(fichierDesContenus(d, this.brouillon()), null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'textes-du-site.json';
    a.click();
    URL.revokeObjectURL(url);
  }
}
