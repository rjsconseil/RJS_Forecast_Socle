import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { AmbiguiteDuTexte, RjsfTexte, TexteDeLInterface } from '../../core/models';
import { confierRail } from './reglages-rail';
import { composerEnVigueur, FORMATS_DE_VALEUR, TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { REGLAGES_PAGES, reglagesUrl } from '../../platform/reglage-du-site';
import { UtiliseSur } from './utilise-sur';
import { cheminDeLaPhrase, RjsfTexteDonnees, textesCherches, VALEUR_D_EXEMPLE } from './rjsf-donnees';
import { CarteDesReglagesService } from '../../core/carte-des-reglages';
import { inputValue } from '../../shared/dom-events';

export const TEXTES_KEY = 'vocabulaire.textes';
/** Phrase d'essai proposée à l'ouverture : un accord, un terme accordé et un terme avec son article. */
export const ESSAI_D_ORIGINE = '{nombre} {terme:TS_Poste|#nombre} sans {terme:TS_Plafond}. {Terme:TS_Echeance|le} suivante attend {terme:TS_Accord|un}.';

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
  imports: [TextePipe, RouterLink, UtiliseSur],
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
      <section class="astra-rjsf-explication" aria-labelledby="rjsf-chemin">
        <h2 id="rjsf-chemin" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.le-chemin-dune-phrase' | texte }}</h2>
        <p>{{ 'libelle.astra.rjsf-tm.chemin-lead' | texte }}</p>
        <ol class="astra-rjsf-etapes">
          <li><b>{{ 'libelle.astra.rjsf-tm.etape-1-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.etape-1' | texte }}</li>
          <li><b>{{ 'libelle.astra.rjsf-tm.etape-2-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.etape-2' | texte }} <a [routerLink]="contenusUrl">{{ 'libelle.astra.rjsf-tm.voir-textes-des-pages' | texte }}</a></li>
          <li><b>{{ 'libelle.astra.rjsf-tm.etape-3-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.etape-3' | texte }} <a [routerLink]="url('rjsf-termes')">{{ 'libelle.astra.rjsf-tm.voir-les-termes' | texte }}</a></li>
          <li><b>{{ 'libelle.astra.rjsf-tm.etape-4-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.etape-4' | texte }} <a [routerLink]="url('rjsf-generation')">{{ 'libelle.astra.rjsf-tm.voir-la-generation' | texte }}</a></li>
          <li><b>{{ 'libelle.astra.rjsf-tm.etape-5-titre' | texte }}</b> {{ 'libelle.astra.rjsf-tm.etape-5' | texte }} <a [routerLink]="url('rjsf-zones')">{{ 'libelle.astra.rjsf-tm.voir-les-zones' | texte }}</a></li>
        </ol>
      </section>

      <section class="astra-rjsf-explication astra-rjsf-suivre" aria-labelledby="rjsf-suivre">
        <h2 id="rjsf-suivre" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.suivre-une-phrase' | texte }}</h2>
        <div class="astra-param-line">
          <label for="rjsf-suivre-recherche">{{ 'libelle.astra.rjsf-tm.cle-ou-texte' | texte }}</label>
          <input id="rjsf-suivre-recherche" type="search" [value]="suivie()" (input)="suivie.set(inputValue($event))" />
        </div>
        @let trouves = cherches();
        @if (suivie() && !trouves.length) { <p class="muted">{{ 'libelle.astra.rjsf-tm.aucun-texte' | texte }}</p> }
        @for (c of trouves; track c.cle; let first = $first) {
          @if (first) {
            <dl class="astra-rjsf-chemin" [attr.data-cle]="c.cle">
              <div><dt>{{ 'libelle.astra.rjsf-tm.etape-1-titre' | texte }}</dt><dd><code>{{ c.cle }}</code></dd></div>
              <div><dt>{{ 'libelle.astra.rjsf-tm.zone' | texte }}</dt><dd>{{ c.zone }}</dd></div>
              <div><dt>{{ 'libelle.astra.rjsf-tm.etape-2-titre' | texte }}</dt><dd><code>{{ c.texte }}</code>@if (c.origine) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.rjsf-tm.a-lorigine' | texte: { texte: c.origine } }}</small> }</dd></div>
              <div><dt>{{ 'libelle.astra.rjsf-tm.etape-3-titre' | texte }}</dt><dd>
                @if (!c.valeurs.length && !c.termes.length && !c.accords) { <span class="muted">{{ 'libelle.astra.rjsf-tm.sans-trou' | texte }}</span> }
                @for (v of c.valeurs; track v) { <code>{{ '{' + v + '}' }}</code> }
                @for (t of c.termes; track t) { <a [routerLink]="url('rjsf-termes')" [queryParams]="{ cle: t }"><code>{{ '{terme:' + t + '}' }}</code></a> }
                @if (c.accords) { <small class="muted">{{ 'libelle.astra.rjsf-texte.n-accords' | texte: { nombre: c.accords } }}</small> }
              </dd></div>
              <div><dt>{{ 'libelle.astra.rjsf-tm.etape-4-titre' | texte }}</dt><dd><q>{{ c.rendu }}</q>@if (c.valeurs.length) { <small class="muted">{{ 'libelle.astra.rjsf-tm.valeurs-dexemple' | texte: { valeur: exemple } }}</small> }</dd></div>
              <div><dt>{{ 'libelle.astra.rjsf-tm.etape-5-titre' | texte }}</dt><dd><astra-utilise-sur [cle]="c.cle" /></dd></div>
            </dl>
            <p><a [routerLink]="contenusUrl" [queryParams]="{ cle: c.cle }">{{ 'libelle.astra.rjsf-tm.modifier-ce-texte' | texte }}</a></p>
          } @else {
            @if ($index === 1) { <p class="muted">{{ 'libelle.astra.rjsf-tm.autres-textes-trouves' | texte }}</p> }
            <button type="button" class="astra-utilise-sur-plus" (click)="suivie.set(c.cle)"><code>{{ c.cle }}</code></button>
          }
        }
      </section>

      <div class="astra-rjsf-moteur">
        <section class="astra-reglages-colonne" aria-labelledby="rjsf-moteur">
          <h2 class="astra-reglages-colonne-titre" id="rjsf-moteur">{{ 'libelle.astra.rjsf-texte.le-moteur-des-phrases' | texte }}</h2>
          <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-moteur' | texte }}</p>
          <dl class="astra-vocabulaire astra-rjsf-trous">
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.valeur }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-valeur' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.terme }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-terme' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt><code>{{ exemples.accord }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-accord' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot" data-trou="format"><dt><code>{{ exemples.format }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-format' | texte: { formats: formatsDeValeur } }}</p></dd></div>
            <div class="astra-vocabulaire-mot" data-trou="nom"><dt><code>{{ exemples.nom }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-nom' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot" data-trou="liste"><dt><code>{{ exemples.liste }}</code></dt><dd><p>{{ 'libelle.astra.rjsf-texte.trou-liste' | texte }}</p></dd></div>
            <div class="astra-vocabulaire-mot"><dt>{{ 'libelle.astra.rjsf-texte.majuscule' | texte }}</dt><dd><p>{{ 'libelle.astra.rjsf-texte.regle-majuscule' | texte }}</p></dd></div>
          </dl>

          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-texte.essayer-une-phrase' | texte }}</h3>
          <div class="astra-rjsf-essai">
            <label for="rjsf-essai">{{ 'libelle.astra.rjsf-texte.phrase-a-trous' | texte }}</label>
            <textarea id="rjsf-essai" rows="3" maxlength="800" (input)="essai.set(inputValue($event))">{{ essai() }}</textarea>
            <label for="rjsf-nombre">{{ 'libelle.astra.rjsf-texte.valeur-du-trou-nombre' | texte }}</label>
            <input id="rjsf-nombre" type="number" [value]="nombre()" (input)="nombre.set(+inputValue($event) || 0)" />
            <p class="astra-rjsf-rendu" role="status" aria-live="polite"><span>{{ 'libelle.astra.rjsf-texte.le-site-ecrit' | texte }}</span> {{ rendu() }}</p>
          </div>

          <h3 class="astra-param-famille">{{ 'libelle.astra.rjsf-texte.reglages-du-moteur' | texte }}</h3>
          @for (r of d.reglages; track r.key) {
            <div class="astra-param-line">
              <label [for]="'rjsf-' + r.key">{{ r.label }}</label>
              <select [id]="'rjsf-' + r.key" (change)="setReglage(r.key, inputValue($event))">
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

        </section>

      </div>


      <section class="astra-rjsf-explication" aria-labelledby="rjsf-pages">
        <h2 id="rjsf-pages" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.les-pages-de-rjsf-tm' | texte }}</h2>
        <ul class="astra-rjsf-sous-pages">
          @for (p of sousPages; track p.slug) { <li><a [routerLink]="url(p.slug)">{{ p.label }}</a><small class="muted">{{ p.lead }}</small></li> }
        </ul>
      </section>

      <p class="astra-rjsf-vers-contenus">{{ 'libelle.astra.rjsf-texte.vers-contenus' | texte }} <a [routerLink]="contenusUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-content-management' | texte }}</a></p>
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
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  protected readonly textesKey = TEXTES_KEY;
  protected readonly vocabulaireUrl = reglagesUrl('vocabulaire');
  protected readonly contenusUrl = reglagesUrl('contenus');
  protected readonly url = reglagesUrl;
  /** Les sous-pages de RJSF TM, dans l'ordre de l'onglet. */
  protected readonly sousPages = REGLAGES_PAGES.filter((p) => p.onglet === 'rjsf' && p.slug !== 'textes');
  protected readonly exemple = VALEUR_D_EXEMPLE;
  /** « Suivre une phrase » : la clé ou le texte cherché, puis le chemin du premier texte trouvé. */
  protected readonly suivie = signal('');
  protected readonly cherches = computed(() => textesCherches(this.donnees()?.textesDeLInterface.textes ?? [], this.suivie()).map(cheminDeLaPhrase));
  private readonly service = inject(RjsfTexteDonnees);
  private readonly carte = inject(CarteDesReglagesService);
  /** Les sortes de trous, écrites telles qu'on les tape dans une phrase. */
  protected readonly exemples = {
    valeur: '{montant}', terme: '{terme:TS_Poste|le}', accord: '{accord:nombre|plafond dépassé|plafonds dépassés}',
    format: '{reste|montant}', nom: '{Nom:champ.paidCents}', liste: '{liste:recurrences.cadence|cadence}',
  };
  /** Les formats qu'un trou de valeur peut demander (Réglages › Formats et listes). */
  protected readonly formatsDeValeur = FORMATS_DE_VALEUR.join(', ');
  protected readonly donnees = computed(() => this.service.donnees());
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
    void this.carte.charger();
    void this.lire();
  }

  protected trouDuTerme(cle: string) {
    return `{terme:${cle}}`;
  }

  protected async lire(relire = false) {
    await (relire ? this.service.relire() : this.service.charger());
    const d = this.service.donnees();
    if (!d) { this.error.set(this.service.erreur()); return; }
    this.brouillonTextes.set(structuredClone(d.textesDeLInterface.textes));
    this.brouillonReglages.set(Object.fromEntries(d.reglages.map((r) => [r.key, r.value])));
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
      await this.lire(true);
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
