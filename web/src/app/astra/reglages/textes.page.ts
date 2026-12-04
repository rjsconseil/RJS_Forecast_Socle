import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { AmbiguiteDuTexte, RjsfTexte, TexteDeLInterface } from '../../core/models';
import { confierRail } from './reglages-rail';
import { composerEnVigueur, TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';

export const TEXTES_KEY = 'vocabulaire.textes';
/** Phrase d'essai proposée à l'ouverture : un accord, un terme accordé et un terme avec son article. */
export const ESSAI_D_ORIGINE = '{nombre} {terme:poste|#nombre} sans {terme:plafond}. {Terme:echeance|le} suivante attend {terme:accord|un}.';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Textes de l'interface qui répondent à la recherche (clé, texte ou texte d'origine), rangés par famille. */
export function textesParFamille(familles: string[], textes: TexteDeLInterface[], recherche: string) {
  const q = plie(recherche);
  const garde = (x: TexteDeLInterface) => !q || plie(`${x.cle} ${x.texte} ${x.origine}`).includes(q);
  return familles.map((famille) => ({ famille, textes: textes.filter((x) => x.famille === famille && garde(x)) })).filter((f) => f.textes.length);
}

/** Les raisons d'une ambiguïté, dans l'ordre de la section Débug. */
const RAISONS: readonly AmbiguiteDuTexte['raison'][] = ['affichage', 'genre', 'sens'];

/** Les ambiguïtés de la section Débug, rangées par raison puis par terme (le plus employé d'abord). */
export function debugParRaison(ambiguites: AmbiguiteDuTexte[], mots: Record<string, string>) {
  return RAISONS.map((raison) => {
    const parTerme = new Map<string, AmbiguiteDuTexte[]>();
    for (const a of ambiguites.filter((x) => x.raison === raison)) parTerme.set(a.terme, [...(parTerme.get(a.terme) ?? []), a]);
    const termes = [...parTerme].map(([terme, cas]) => ({ terme, mot: terme.split(', ').map((c) => mots[c] ?? c).join(', '), cas }))
      .sort((a, b) => b.cas.length - a.cas.length || a.mot.localeCompare(b.mot, 'fr'));
    return { raison, total: termes.reduce((n, t) => n + t.cas.length, 0), termes };
  }).filter((g) => g.total);
}

/** Chiffres de la bande d'en-tête de RJSF Texte Management. */
export function chiffresDuTexte(d: RjsfTexte | null) {
  const t = d?.textesDeLInterface;
  const situations = d?.situations ?? [];
  return {
    textes: t?.textes.length ?? 0,
    modifies: t?.textes.filter((x) => x.texte !== x.origine).length ?? 0,
    aTrous: d?.chiffres.aTrous ?? 0,
    accords: d?.chiffres.accords ?? 0,
    termes: d?.termes.length ?? 0,
    termesEmployes: d?.chiffres.termesEmployes ?? 0,
    situations: situations.length,
    cas: situations.reduce((n, s) => n + s.cas.length, 0),
    reglables: situations.reduce((n, s) => n + s.reglables, 0),
    enDur: situations.reduce((n, s) => n + s.enDur, 0),
  };
}

/**
 * Réglages › RJSF Texte Management (RJS Forecast Texte Management) : la page de la fonctionnalité transverse qui écrit
 * les phrases du site. À gauche, le moteur (les trous possibles, un essai en direct, ses réglages) et le dictionnaire du
 * socle qu'il emploie ; à droite, les situations où le site choisit une phrase selon le cas ; dessous, les textes de
 * l'interface, réglables un par un. Le moteur est le même que celui du serveur (api/src/socle/rjsf-texte/moteur.mjs).
 */
@Component({
  selector: 'astra-reglages-textes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-texte.chiffres-du-texte' | texte" [attr.aria-busy]="!donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</span><strong>{{ donnees() ? k.textes : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-modifies' | texte: { nombre: k.modifies } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-texte.phrases-a-trous' | texte }}</span><strong>{{ donnees() ? k.aTrous : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-accords' | texte: { nombre: k.accords } }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-texte.termes-du-dictionnaire' | texte }}</span><strong>{{ donnees() ? k.termes : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-employes' | texte: { nombre: k.termesEmployes } }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-texte.situations' | texte }}</span><strong>{{ donnees() ? k.situations : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-cas' | texte: { nombre: k.cas } }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.enDur ? 'set' : null"><span>{{ 'libelle.astra.rjsf-texte.phrases-ecrites-dans-le-code' | texte }}</span><strong>{{ donnees() ? k.enDur : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.dans-les-situations' | texte }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!donnees() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees(); as d) {
      <div class="astra-reglages-colonnes">
        <section class="astra-reglages-colonne" aria-labelledby="rjsf-moteur">
          <h2 class="astra-reglages-colonne-titre" id="rjsf-moteur">{{ 'libelle.astra.rjsf-texte.le-moteur-des-phrases' | texte }}</h2>
          <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-moteur' | texte }}</p>
          <dl class="astra-vocabulaire astra-rjsf-trous">
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.valeur }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-valeur' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.terme }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-terme' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.accord }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-accord' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt>{{ 'libelle.astra.rjsf-texte.majuscule' | texte }}</dt><dd><p>{{ 'libelle.astra.rjsf-texte.regle-majuscule' | texte }}</p></dd></div>
          </dl>

          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-texte.essayer-une-phrase' | texte }}</h3>
          <div class="astra-rjsf-essai">
            <label for="rjsf-essai">{{ 'libelle.astra.rjsf-texte.phrase-a-trous' | texte }}</label>
            <textarea id="rjsf-essai" rows="3" maxlength="800" (input)="essai.set($any($event.target).value)">{{ essai() }}</textarea>
            <label for="rjsf-nombre">{{ 'libelle.astra.rjsf-texte.valeur-du-trou-nombre' | texte }}</label>
            <input id="rjsf-nombre" type="number" [value]="nombre()" (input)="nombre.set(+$any($event.target).value || 0)" />
            <p class="astra-rjsf-rendu" role="status" aria-live="polite"><span>{{ 'libelle.astra.rjsf-texte.le-site-ecrit' | texte }}</span> {{ rendu() }}</p>
          </div>

          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-texte.reglages-du-moteur' | texte }}</h3>
          @for (r of d.reglages; track r.key) {
            <div class="astra-param-line">
              <label [for]="'rjsf-' + r.key">{{ r.label }}</label>
              <select [id]="'rjsf-' + r.key" (change)="setReglage(r.key, $any($event.target).value)">
                @for (c of r.choices ?? []; track c) { <option [value]="c" [selected]="c === valeurDuReglage(r.key)">{{ r.choiceLabels?.[c] ?? c }}</option> }
              </select>
              @if (r.description) { <small class="muted">{{ r.description }}</small> }
            </div>
            <div class="astra-calcul-actions">
              <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrerReglage(r.key)">{{ 'libelle.astra.rjsf-texte.enregistrer-le-reglage' | texte }}</button>
              @if (r.origin === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(r.key, r.revision)">{{ 'libelle.astra.rjsf-texte.reprendre-la-valeur-dorigine' | texte }}</button> }
              @if (info()?.key === r.key) { <small class="muted" role="status">{{ info()?.text }}</small> }
            </div>
          }

          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-texte.dictionnaire-du-socle' | texte }}</h3>
          <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-dictionnaire' | texte }} <a [routerLink]="vocabulaireUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-le-vocabulaire' | texte }}</a></p>
          <div class="table-wrap">
            <table class="astra-rjsf-termes">
              <thead><tr><th>{{ 'libelle.astra.rjsf-texte.terme' | texte }}</th><th>{{ 'libelle.astra.rjsf-texte.trou' | texte }}</th><th>{{ 'libelle.astra.rjsf-texte.formes' | texte }}</th><th class="num">{{ 'libelle.astra.rjsf-texte.phrases' | texte }}</th></tr></thead>
              <tbody>
                @for (t of d.termes; track t.cle) {
                  <tr [attr.data-terme]="t.cle"><td>{{ t.mot }}</td><td><code>{{ trouDuTerme(t.cle) }}</code></td><td>{{ t.formes.le }} · {{ t.formes.un }} · {{ t.formes.pluriel }}</td><td class="num">{{ t.emplois }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="astra-reglages-colonne" aria-labelledby="rjsf-situations">
          <h2 class="astra-reglages-colonne-titre" id="rjsf-situations">{{ 'libelle.astra.rjsf-texte.les-situations' | texte }}</h2>
          <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-situations' | texte }}</p>
          @for (s of d.situations; track s.cle) {
            <details class="astra-textes-famille astra-rjsf-situation" [attr.data-situation]="s.cle">
              <summary><h3 class="astra-param-famille">{{ s.titre }} <small class="muted">{{ 'libelle.astra.rjsf-texte.resume-situation' | texte: { nombre: s.cas.length, enDur: s.enDur } }}</small></h3></summary>
              <p class="muted astra-rjsf-ou">{{ s.famille }} · {{ s.ou }} · <code>{{ s.source }}</code></p>
              <ol class="astra-rjsf-cas">
                @for (c of s.cas; track $index) {
                  <li [attr.data-ton]="c.ton">
                    <span class="astra-rjsf-ton">{{ c.tonLibelle }}</span>
                    <span class="astra-rjsf-quand">{{ c.quand }}</span>
                    @if (c.texte) { <q>{{ c.texte }}</q> }
                    @if (c.texte && !c.reglable) { <small class="astra-rjsf-en-dur">{{ 'libelle.astra.rjsf-texte.ecrite-dans-le-code' | texte }}</small> }
                    @if (c.cle) { <small class="muted"><code>{{ c.cle }}</code></small> }
                  </li>
                }
              </ol>
            </details>
          }
        </section>
      </div>

      <section class="astra-rjsf-debug" aria-labelledby="rjsf-debug">
        <h2 class="astra-reglages-colonne-titre" id="rjsf-debug">{{ 'libelle.astra.rjsf-texte.debug' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-debug' | texte }}</p>
        @for (g of debug(); track g.raison) {
          @switch (g.raison) {
            @case ('affichage') {
              <h3 class="astra-param-famille" data-raison="affichage">{{ 'libelle.astra.rjsf-texte.debug-affichage' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-affichage-lead' | texte }}</p>
            }
            @case ('genre') {
              <h3 class="astra-param-famille" data-raison="genre">{{ 'libelle.astra.rjsf-texte.debug-genre' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-genre-lead' | texte }}</p>
            }
            @default {
              <h3 class="astra-param-famille" data-raison="sens">{{ 'libelle.astra.rjsf-texte.debug-sens' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-sens-lead' | texte }}</p>
            }
          }
          @for (x of g.termes; track x.terme) {
            <details class="astra-textes-famille" [attr.data-debug-terme]="x.terme">
              <summary><h4 class="astra-param-famille">{{ x.mot }} <small class="muted">{{ 'libelle.astra.rjsf-texte.n-emplois' | texte: { nombre: x.cas.length } }}</small></h4></summary>
              @if (g.raison === 'sens') { <p class="muted">{{ x.cas[0].detail }}</p> }
              <ul class="astra-rjsf-debug-cas">
                @for (a of x.cas; track a.cle) {
                  <li>
                    <code>{{ a.cle }}</code>
                    <q>{{ a.cle | texte }}</q>
                    @if (g.raison === 'genre') { <small class="muted">{{ a.detail }}</small> }
                    @if (g.raison === 'affichage') { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.rjsf-texte.avant' | texte: { avant: a.avant } }}</small> }
                  </li>
                }
              </ul>
            </details>
          }
        } @empty {
          <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-vide' | texte }}</p>
        }
      </section>

      @let t = d.textesDeLInterface;
      <section class="astra-reglages-textes" aria-labelledby="titre-textes">
        <h2 class="astra-reglages-colonne-titre" id="titre-textes">{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-textes' | texte }}</p>
        <div class="astra-param-line astra-vocabulaire-recherche">
          <label for="rjsf-recherche">{{ 'libelle.astra.rjsf-texte.chercher-un-texte' | texte }}</label>
          <input id="rjsf-recherche" type="search" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        </div>
        @for (f of textesParFamille(); track f.famille) {
          <details class="astra-textes-famille" [open]="!!recherche() || textesOuverts().has(f.famille)" (toggle)="basculerTextes(f.famille, $any($event.target).open)">
          <summary><h3 class="astra-param-famille">{{ f.famille }} <small class="muted">{{ f.textes.length }}</small></h3></summary>
          @if (recherche() || textesOuverts().has(f.famille)) {
          <dl class="astra-vocabulaire">
            @for (x of f.textes; track x.cle) {
              <div class="astra-vocabulaire-mot" [attr.data-texte]="x.cle">
                <dt>{{ x.cle }}</dt>
                <dd>
                  <textarea rows="2" maxlength="800" [attr.aria-label]="'Texte ' + x.cle" (input)="setTexte(x.cle, $any($event.target).value)">{{ x.texte }}</textarea>
                  @if (x.texte !== x.origine) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.a-lorigine' | texte }} {{ x.origine }}</small> }
                  @if (x.valeurs.length) { <small class="muted">{{ 'libelle.astra.vocabulaire.valeurs' | texte }} @for (n of x.valeurs; track n) { <code>{{ '{' + n + '}' }}</code> }</small> }
                  @if (x.termes?.length) { <small class="muted">{{ 'libelle.astra.rjsf-texte.termes' | texte }} @for (n of x.termes; track n) { <code>{{ trouDuTerme(n) }}</code> }</small> }
                </dd>
              </div>
            }
          </dl>
          }
          </details>
        }
        <div class="astra-calcul-actions">
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrerTextes()">{{ 'libelle.astra.vocabulaire.enregistrer-les-textes' | texte }}</button>
          @if (textesChanges()) { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annulerTextes()">{{ 'libelle.commun.annuler' | texte }}</button> }
          @if (t.parameter.origin === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(textesKey, t.parameter.revision)">{{ 'libelle.astra.vocabulaire.reprendre-les-textes-dorigine' | texte }}</button> }
          @if (info()?.key === textesKey) { <small class="muted" role="status">{{ info()?.text }}</small> }
        </div>
      </section>
      }
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.modifies ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.modifies) {
          <p>{{ 'libelle.astra.rjsf-texte.n-textes-regles-ici' | texte: { nombre: k.modifies } }}</p>
        } @else {
          <p>{{ 'libelle.astra.rjsf-texte.textes-dorigine' | texte }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.rjsf-texte.fonctionnalite-transverse' | texte }}</p>
        <p><a [routerLink]="vocabulaireUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-le-vocabulaire' | texte }}</a></p>
      </section>
    </ng-template>
  `,
})
export class ReglagesTextesPage implements OnInit {
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  protected readonly textesKey = TEXTES_KEY;
  protected readonly vocabulaireUrl = reglagesUrl('vocabulaire');
  /** Les trois sortes de trous, écrites telles qu'on les tape dans une phrase. */
  protected readonly exemples = { valeur: '{montant}', terme: '{terme:poste|le}', accord: '{accord:nombre|plafond dépassé|plafonds dépassés}' };
  protected readonly donnees = signal<RjsfTexte | null>(null);
  protected readonly brouillonTextes = signal<TexteDeLInterface[]>([]);
  protected readonly brouillonReglages = signal<Record<string, unknown>>({});
  protected readonly recherche = signal('');
  protected readonly textesOuverts = signal<ReadonlySet<string>>(new Set());
  protected readonly essai = signal(ESSAI_D_ORIGINE);
  protected readonly nombre = signal(3);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<{ key: string; text: string } | null>(null);
  protected readonly chiffres = computed(() => chiffresDuTexte(this.donnees()));
  /** La phrase d'essai composée par le moteur, avec le dictionnaire et les réglages en vigueur. */
  protected readonly rendu = computed(() => composerEnVigueur(this.essai(), { nombre: this.nombre(), montant: '1 250 €' }));
  protected readonly debug = computed(() => {
    const d = this.donnees();
    return debugParRaison(d?.debug ?? [], Object.fromEntries((d?.termes ?? []).map((t) => [t.cle, t.mot])));
  });
  protected readonly textesParFamille = computed(() => textesParFamille(this.donnees()?.textesDeLInterface.familles ?? [], this.brouillonTextes(), this.recherche()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  protected trouDuTerme(cle: string) {
    return `{terme:${cle}}`;
  }

  protected async lire() {
    try {
      const d = await this.api.rjsfTexte();
      this.donnees.set(d);
      this.brouillonTextes.set(structuredClone(d.textesDeLInterface.textes));
      this.brouillonReglages.set(Object.fromEntries(d.reglages.map((r) => [r.key, r.value])));
    } catch (e) {
      this.error.set('RJSF Texte Management n’a pas pu être lu : ' + toApiError(e).message);
    }
  }

  protected basculerTextes(famille: string, ouverte: boolean) {
    if (this.recherche() || ouverte === this.textesOuverts().has(famille)) return;
    const s = new Set(this.textesOuverts());
    if (ouverte) s.add(famille);
    else s.delete(famille);
    this.textesOuverts.set(s);
  }

  protected setTexte(cle: string, texte: string) {
    this.brouillonTextes.update((ts) => ts.map((x) => (x.cle === cle ? { ...x, texte } : x)));
  }

  private textes(liste: TexteDeLInterface[]) {
    return liste.map(({ cle, texte }) => ({ cle, texte }));
  }

  protected textesChanges() {
    return JSON.stringify(this.textes(this.brouillonTextes())) !== JSON.stringify(this.textes(this.donnees()?.textesDeLInterface.textes ?? []));
  }

  protected annulerTextes() {
    this.brouillonTextes.set(structuredClone(this.donnees()?.textesDeLInterface.textes ?? []));
  }

  protected valeurDuReglage(key: string) {
    return this.brouillonReglages()[key];
  }

  protected setReglage(key: string, valeur: unknown) {
    this.brouillonReglages.update((r) => ({ ...r, [key]: valeur }));
  }

  private async run(key: string, texte: string, work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      // Les textes, le dictionnaire et les réglages du moteur s'appliquent tout de suite dans les écrans du site.
      await this.textesDuSite.load();
      this.info.set({ key, text: texte });
      await this.lire();
    } catch (e) {
      this.info.set(null);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected enregistrerTextes() {
    const p = this.donnees()?.textesDeLInterface.parameter;
    if (!p) return;
    if (!this.textesChanges()) { this.info.set({ key: TEXTES_KEY, text: 'Aucun changement à enregistrer.' }); return; }
    void this.run(TEXTES_KEY, 'Enregistré.', () => this.api.setParameter(TEXTES_KEY, { value: this.textes(this.brouillonTextes()), expectedRevision: p.revision }));
  }

  protected enregistrerReglage(key: string) {
    const r = this.donnees()?.reglages.find((x) => x.key === key);
    if (!r) return;
    const valeur = this.brouillonReglages()[key];
    if (valeur === r.value) { this.info.set({ key, text: 'Aucun changement à enregistrer.' }); return; }
    void this.run(key, 'Enregistré.', () => this.api.setParameter(key, { value: valeur, expectedRevision: r.revision }));
  }

  protected reprendre(key: string, revision: number) {
    void this.run(key, 'Valeur d’origine reprise.', () => this.api.resetParameter(key, revision));
  }
}
