import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { TexteDeLInterface, TextesDeLInterface } from '../../core/models';
import { TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { TEXTES_KEY } from './textes.page';
import { cleDeLAdresse } from './ciblage';
import { UtiliseSur } from './utilise-sur';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Le bloc d'un contenu : l'écran qui l'affiche (libelle.<zone>.<page>.…), sinon sa famille (aides, météo, messages). */
export function blocDuContenu(x: Pick<TexteDeLInterface, 'cle' | 'famille'>): string {
  const [genre, zone, page] = x.cle.split('.');
  if (genre !== 'libelle') return x.famille;
  if (zone === 'commun') return 'Libellés communs';
  return `Écran ${zone} › ${page}`;
}

/** Les contenus du site rangés par bloc (dans l'ordre du fichier), filtrés par la recherche (clé, texte, origine). */
export function blocsDeContenu(textes: TexteDeLInterface[], recherche: string) {
  const q = plie(recherche);
  const blocs = new Map<string, TexteDeLInterface[]>();
  for (const x of textes) {
    if (q && !plie(`${x.cle} ${x.texte} ${x.origine}`).includes(q)) continue;
    const b = blocDuContenu(x);
    blocs.set(b, [...(blocs.get(b) ?? []), x]);
  }
  return [...blocs].map(([bloc, contenus]) => ({ bloc, contenus }));
}

/** Le fichier des contenus, au format de textes-du-site.json, avec les textes en vigueur (à reprendre dans le code). */
export function fichierDesContenus(t: TextesDeLInterface, textes: TexteDeLInterface[]) {
  return { familles: t.familles, textes: textes.map(({ cle, famille, texte }) => ({ cle, famille, texte })) };
}

/**
 * Réglages › RJSF TM › Content Management : tous les contenus écrits du site (titres, explications, libellés,
 * messages), rangés par bloc et modifiables. Les textes d'origine sont dans api/src/socle/rjsf-texte/textes-du-site.json ;
 * un texte modifié ici est enregistré dans le réglage vocabulaire.textes, et le fichier complet peut être téléchargé.
 */
@Component({
  selector: 'astra-reglages-contenus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, UtiliseSur],
  template: `
    <div class="astra-page astra-reglages-page">
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.contenus.chiffres' | texte" [attr.aria-busy]="!donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.contenus.contenus' | texte }}</span><strong>{{ donnees() ? brouillon().length : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-modifies' | texte: { nombre: modifies() } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.contenus.blocs' | texte }}</span><strong>{{ donnees() ? blocs().length : '—' }}</strong><small>{{ 'libelle.astra.contenus.par-ecran' | texte }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!donnees() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees(); as t) {
      <section class="astra-reglages-textes" aria-labelledby="titre-contenus">
        <h2 class="astra-reglages-colonne-titre" id="titre-contenus">{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-textes' | texte }}</p>
        <div class="astra-param-line astra-vocabulaire-recherche">
          <label for="contenus-recherche">{{ 'libelle.astra.rjsf-texte.chercher-un-texte' | texte }}</label>
          <input id="contenus-recherche" type="search" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        </div>
        @for (b of blocs(); track b.bloc) {
          <details class="astra-textes-famille" [attr.data-bloc]="b.bloc" [open]="!!recherche() || ouverts().has(b.bloc)" (toggle)="basculer(b.bloc, $any($event.target).open)">
            <summary><h3 class="astra-param-famille">{{ b.bloc }} <small class="muted">{{ b.contenus.length }}</small></h3></summary>
            @if (recherche() || ouverts().has(b.bloc)) {
              <dl class="astra-vocabulaire">
                @for (x of b.contenus; track x.cle) {
                  <div class="astra-vocabulaire-mot" [attr.data-texte]="x.cle" [attr.data-reglage]="x.cle">
                    <dt>{{ x.cle }}</dt>
                    <dd>
                      <textarea rows="2" maxlength="800" [attr.aria-label]="'Texte ' + x.cle" (input)="setTexte(x.cle, $any($event.target).value)">{{ x.texte }}</textarea>
                      @if (x.texte !== x.origine) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.a-lorigine' | texte }} {{ x.origine }}</small> }
                      @if (x.valeurs.length) { <small class="muted">{{ 'libelle.astra.vocabulaire.valeurs' | texte }} @for (n of x.valeurs; track n) { <code>{{ '{' + n + '}' }}</code> }</small> }
                      @if (x.termes?.length) { <small class="muted">{{ 'libelle.astra.rjsf-texte.termes' | texte }} @for (n of x.termes; track n) { <code>{{ '{terme:' + n + '}' }}</code> }</small> }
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
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  /** Un texte visé par l'adresse (`?cle=`) : la recherche le montre seul, son bloc ouvert. */
  private readonly cible = cleDeLAdresse();
  protected readonly donnees = signal<TextesDeLInterface | null>(null);
  protected readonly brouillon = signal<TexteDeLInterface[]>([]);
  protected readonly recherche = signal('');
  protected readonly ouverts = signal<ReadonlySet<string>>(new Set());
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly blocs = computed(() => blocsDeContenu(this.brouillon(), this.recherche()));
  protected readonly modifies = computed(() => this.brouillon().filter((x) => x.texte !== x.origine).length);

  ngOnInit() {
    const cle = this.cible();
    if (cle) this.recherche.set(cle);
    void this.lire();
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
