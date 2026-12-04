import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Api, toApiError } from '../../core/api.service';
import { MotDuSite, TexteDeLInterface, VerbeDuSite, Vocabulaire } from '../../core/models';
import { confierRail } from './reglages-rail';
import { TextesDuSiteService } from '../../core/textes';
import { TextePipe } from '../../core/textes';

export const MOTS_KEY = 'vocabulaire.mots';
/** Nombre de familles de mots placées dans la colonne de gauche. */
export const FAMILLES_A_GAUCHE = 3;
export const VERBES_KEY = 'vocabulaire.verbes';
export const TEXTES_KEY = 'vocabulaire.textes';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** « a, b ,, c » → ['a', 'b', 'c'] : la saisie d'une liste de mots refusés ou de verbes écartés. */
export const listeSaisie = (texte: string) => texte.split(',').map((x) => x.trim()).filter(Boolean);

/** Chiffres de la bande d'en-tête du vocabulaire. */
export function chiffresDuVocabulaire(v: Vocabulaire | null) {
  const t = v?.textesDeLInterface;
  const regles = [...(v?.parameters ?? []), ...(t ? [t.parameter] : [])].filter((p) => p.origin === 'administration');
  return {
    mots: v?.mots.length ?? 0,
    familles: new Set(v?.mots.map((m) => m.famille) ?? []).size,
    refuses: v?.mots.reduce((n, m) => n + (m.refuses?.length ?? 0), 0) ?? 0,
    verbes: v?.verbes.length ?? 0,
    ecartes: v?.verbes.reduce((n, x) => n + (x.ecartes?.length ?? 0), 0) ?? 0,
    textes: t?.textes.length ?? 0,
    textesModifies: t?.textes.filter((x) => x.texte !== x.origine).length ?? 0,
    listes: (v?.parameters.length ?? 0) + (t ? 1 : 0),
    regles: regles.length,
    reglesLabels: regles.map((p) => p.label),
  };
}

/** Mots qui répondent à la recherche (mot, définition ou mot refusé), rangés par famille dans l'ordre des familles. */
export function motsParFamille(familles: string[], mots: MotDuSite[], recherche: string) {
  const q = plie(recherche);
  const garde = (m: MotDuSite) => !q || plie(`${m.mot} ${m.definition} ${(m.refuses ?? []).join(' ')}`).includes(q);
  return familles
    .map((famille) => ({ famille, mots: mots.map((m, index) => ({ m, index })).filter(({ m }) => m.famille === famille && garde(m)) }))
    .filter((f) => f.mots.length);
}

/** Verbes qui répondent à la recherche (verbe, sens ou verbe écarté). */
export function verbesFiltres(verbes: VerbeDuSite[], recherche: string) {
  const q = plie(recherche);
  return verbes.map((v, index) => ({ v, index })).filter(({ v }) => !q || plie(`${v.verbe} ${v.sens} ${(v.ecartes ?? []).join(' ')}`).includes(q));
}

/** Textes de l'interface qui répondent à la recherche (clé, texte ou texte d'origine), rangés par famille. */
export function textesParFamille(familles: string[], textes: TexteDeLInterface[], recherche: string) {
  const q = plie(recherche);
  const garde = (x: TexteDeLInterface) => !q || plie(`${x.cle} ${x.texte} ${x.origine}`).includes(q);
  return familles.map((famille) => ({ famille, textes: textes.filter((x) => x.famille === famille && garde(x)) })).filter((f) => f.textes.length);
}

/**
 * Réglages › Vocabulaire : les mots qui, dans le site, ont le sens que RJS_Forecast leur donne (à gauche), et les
 * verbes des boutons (à droite). Chaque mot a sa définition et les mots à ne pas employer à sa place ; chaque verbe,
 * son sens et les verbes qu'il remplace. Le contrôle `npm run vocabulaire` refuse ces mots dans les sources.
 */
@Component({
  selector: 'astra-reglages-vocabulaire',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, NgTemplateOutlet],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.vocabulaire.vocabulaire-du-site' | texte" [attr.aria-busy]="!vocabulaire()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.vocabulaire.mots-du-site' | texte }}</span><strong>{{ vocabulaire() ? k.mots : '—' }}</strong><small>{{ 'libelle.commun.en' | texte }} {{ k.familles }} {{ 'libelle.astra.vocabulaire.familles' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.mots-refuses' | texte }}</span><strong>{{ vocabulaire() ? k.refuses : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.controles-dans-les-sources' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.verbes-des-boutons' | texte }}</span><strong>{{ vocabulaire() ? k.verbes : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.un-verbe-un-sens' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</span><strong>{{ vocabulaire() ? k.textes : '—' }}</strong><small>{{ k.textesModifies }} {{ 'libelle.astra.vocabulaire.modifie-s' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.verbes-ecartes' | texte }}</span><strong>{{ vocabulaire() ? k.ecartes : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.remplaces-par-un-verbe-du-site' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ vocabulaire() ? k.regles : '—' }}</strong><small>{{ 'libelle.commun.sur' | texte }} {{ k.listes }} {{ 'libelle.astra.vocabulaire.listes' | texte }}</small></div>
        </div>
      </section>

      <div class="astra-param-line astra-vocabulaire-recherche">
        <label for="vocabulaire-recherche">{{ 'libelle.astra.vocabulaire.chercher-un-mot' | texte }}</label>
        <input id="vocabulaire-recherche" type="search" [placeholder]="'libelle.astra.vocabulaire.poste-enveloppe-regler' | texte" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
      </div>
      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!vocabulaire() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.vocabulaire.chargement-du-vocabulaire' | texte }}</p> }

      @if (vocabulaire(); as v) {
      <ng-template #motTpl let-x>
        <div class="astra-vocabulaire-mot" [attr.data-mot]="x.m.mot" [class.is-editing]="edite() === 'm' + x.index">
          @if (edite() === 'm' + x.index) {
            <dt><input type="text" maxlength="60" [attr.aria-label]="'Mot ' + x.m.mot" [value]="x.m.mot" (input)="setMot(x.index, 'mot', $any($event.target).value)" /></dt>
            <dd>
              <textarea rows="3" maxlength="400" [attr.aria-label]="'Définition de ' + x.m.mot" (input)="setMot(x.index, 'definition', $any($event.target).value)">{{ x.m.definition }}</textarea>
              <label class="astra-vocabulaire-refuses">{{ 'libelle.astra.vocabulaire.mots-refuses' | texte }}
                <input type="text" [value]="x.m.refuses.join(', ')" [placeholder]="'libelle.astra.vocabulaire.aucun' | texte" (change)="setMot(x.index, 'refuses', listeSaisie($any($event.target).value))" />
              </label>
              <span class="astra-vocabulaire-gestes">
                <button type="button" class="btn btn-secondary btn-sm" (click)="edite.set(null)">{{ 'libelle.commun.fermer' | texte }}</button>
                <button type="button" class="btn btn-secondary btn-sm" (click)="retirerMot(x.index)">{{ 'libelle.astra.vocabulaire.retirer-le-mot' | texte }}</button>
              </span>
            </dd>
          } @else {
            <dt>{{ x.m.mot }}</dt>
            <dd>
              <p>{{ x.m.definition }}</p>
              @if (x.m.refuses.length) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.pas' | texte }} @for (r of x.m.refuses; track r) { <s>{{ r }}</s> }</small> }
              <button type="button" class="astra-vocabulaire-modifier" [attr.aria-label]="'Modifier ' + x.m.mot" (click)="edite.set('m' + x.index)">{{ 'libelle.commun.modifier' | texte }}</button>
            </dd>
          }
        </div>
      </ng-template>

      <div class="astra-reglages-colonnes">
        <section class="astra-reglages-colonne" aria-labelledby="colonne-mots">
          <h2 class="astra-reglages-colonne-titre" id="colonne-mots">{{ 'libelle.astra.vocabulaire.les-mots-de-rjs-forecast' | texte }}</h2>
          <p class="astra-controle-lead">{{ 'libelle.astra.vocabulaire.ailleurs-ces-mots-ont-un-autre-sens-dans' | texte }}</p>
          @for (f of famillesGauche(); track f.famille) {
            <h3 class="astra-param-famille">{{ f.famille }}</h3>
            <dl class="astra-vocabulaire">
              @for (x of f.mots; track x.index) { <ng-container *ngTemplateOutlet="motTpl; context: { $implicit: x }" /> }
            </dl>
          }
          @if (!familles().length) { <p class="muted">{{ 'libelle.astra.vocabulaire.aucun-mot-ne-correspond-a-ta-recherche' | texte }}</p> }
        </section>

        <section class="astra-reglages-colonne" aria-labelledby="colonne-verbes">
          @for (f of famillesDroite(); track f.famille) {
            <h3 class="astra-param-famille">{{ f.famille }}</h3>
            <dl class="astra-vocabulaire">
              @for (x of f.mots; track x.index) { <ng-container *ngTemplateOutlet="motTpl; context: { $implicit: x }" /> }
            </dl>
          }
          <div class="astra-vocabulaire-ajout">
            <label for="nouveau-mot">{{ 'libelle.astra.vocabulaire.nouveau-mot' | texte }}</label>
            <input id="nouveau-mot" type="text" maxlength="60" [value]="nouveauMot()" (input)="nouveauMot.set($any($event.target).value)" />
            <select [attr.aria-label]="'libelle.astra.vocabulaire.famille-du-nouveau-mot' | texte" (change)="nouvelleFamille.set($any($event.target).value)">
              @for (fam of v.familles; track fam) { <option [value]="fam" [selected]="fam === nouvelleFamille()">{{ fam }}</option> }
            </select>
            <button type="button" class="btn btn-secondary" [disabled]="!nouveauMot().trim()" (click)="ajouterMot()">{{ 'libelle.astra.vocabulaire.creer-le-mot' | texte }}</button>
          </div>
          <div class="astra-calcul-actions">
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrer(motsKey)">{{ 'libelle.astra.vocabulaire.enregistrer-les-mots' | texte }}</button>
            @if (change(motsKey)) { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annuler(motsKey)">{{ 'libelle.commun.annuler' | texte }}</button> }
            @if (origine(motsKey) === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(motsKey)">{{ 'libelle.astra.vocabulaire.reprendre-les-mots-dorigine' | texte }}</button> }
            @if (info()?.key === motsKey) { <small class="muted" role="status">{{ info()?.text }}</small> }
          </div>

          <h2 class="astra-reglages-colonne-titre" id="colonne-verbes">{{ 'libelle.astra.vocabulaire.les-verbes-des-boutons' | texte }}</h2>
          <p class="astra-controle-lead">{{ 'libelle.astra.vocabulaire.tout-bouton-commence-par-lun-de-ces-verb' | texte }}</p>
          <dl class="astra-vocabulaire">
            @for (x of verbes(); track x.index) {
              <div class="astra-vocabulaire-mot" [attr.data-verbe]="x.v.verbe" [class.is-editing]="edite() === 'v' + x.index">
                <dt>{{ x.v.verbe }}</dt>
                @if (edite() === 'v' + x.index) {
                  <dd>
                    <textarea rows="2" maxlength="300" [attr.aria-label]="'Sens de ' + x.v.verbe" (input)="setVerbe(x.index, 'sens', $any($event.target).value)">{{ x.v.sens }}</textarea>
                    <label class="astra-vocabulaire-refuses">{{ 'libelle.astra.vocabulaire.verbes-ecartes' | texte }}
                      <input type="text" [value]="x.v.ecartes.join(', ')" [placeholder]="'libelle.astra.vocabulaire.aucun' | texte" (change)="setVerbe(x.index, 'ecartes', listeSaisie($any($event.target).value))" />
                    </label>
                    <span class="astra-vocabulaire-gestes"><button type="button" class="btn btn-secondary btn-sm" (click)="edite.set(null)">{{ 'libelle.commun.fermer' | texte }}</button></span>
                  </dd>
                } @else {
                  <dd>
                    <p>{{ x.v.sens }}</p>
                    @if (x.v.ecartes.length) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.pas' | texte }} @for (r of x.v.ecartes; track r) { <s>{{ r }}</s> }</small> }
                    <button type="button" class="astra-vocabulaire-modifier" [attr.aria-label]="'Modifier ' + x.v.verbe" (click)="edite.set('v' + x.index)">{{ 'libelle.commun.modifier' | texte }}</button>
                  </dd>
                }
              </div>
            } @empty { <p class="muted">{{ 'libelle.astra.vocabulaire.aucun-verbe-ne-correspond-a-ta-recherche' | texte }}</p> }
          </dl>
          <div class="astra-calcul-actions">
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrer(verbesKey)">{{ 'libelle.astra.vocabulaire.enregistrer-les-verbes' | texte }}</button>
            @if (change(verbesKey)) { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annuler(verbesKey)">{{ 'libelle.commun.annuler' | texte }}</button> }
            @if (origine(verbesKey) === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(verbesKey)">{{ 'libelle.astra.vocabulaire.reprendre-les-verbes-dorigine' | texte }}</button> }
            @if (info()?.key === verbesKey) { <small class="muted" role="status">{{ info()?.text }}</small> }
          </div>
        </section>
      </div>

      @if (v.textesDeLInterface; as t) {
      <section class="astra-reglages-textes" aria-labelledby="titre-textes">
        <h2 class="astra-reglages-colonne-titre" id="titre-textes">{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.vocabulaire.les-phrases-que-le-serveur-ecrit-pour-le' | texte }} {{ '{montant}' }}{{ 'libelle.astra.vocabulaire.sont-remplies-par-le-site-un-texte-ne-pe' | texte }}</p>
        @for (f of textesParFamille(); track f.famille) {
          <details class="astra-textes-famille" [open]="!!recherche() || textesOuverts().has(f.famille)" (toggle)="basculerTextes(f.famille, $any($event.target).open)">
          <summary><h3 class="astra-param-famille">{{ f.famille }} <small class="muted">{{ f.textes.length }}</small></h3></summary>
          @if (recherche() || textesOuverts().has(f.famille)) {
          <dl class="astra-vocabulaire">
            @for (x of f.textes; track x.cle) {
              <div class="astra-vocabulaire-mot" [attr.data-texte]="x.cle">
                <dt>{{ x.cle }}</dt>
                <dd>
                  <textarea rows="2" maxlength="400" [attr.aria-label]="'Texte ' + x.cle" (input)="setTexte(x.cle, $any($event.target).value)">{{ x.texte }}</textarea>
                  @if (x.texte !== x.origine) { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.vocabulaire.a-lorigine' | texte }} {{ x.origine }}</small> }
                  @if (x.valeurs.length) { <small class="muted">{{ 'libelle.astra.vocabulaire.valeurs' | texte }} @for (n of x.valeurs; track n) { <code>{{ '{' + n + '}' }}</code> }</small> }
                </dd>
              </div>
            }
          </dl>
          }
          </details>
        }
        <div class="astra-calcul-actions">
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="enregistrer(textesKey)">{{ 'libelle.astra.vocabulaire.enregistrer-les-textes' | texte }}</button>
          @if (change(textesKey)) { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annuler(textesKey)">{{ 'libelle.commun.annuler' | texte }}</button> }
          @if (t.parameter.origin === 'administration') { <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(textesKey)">{{ 'libelle.astra.vocabulaire.reprendre-les-textes-dorigine' | texte }}</button> }
          @if (info()?.key === textesKey) { <small class="muted" role="status">{{ info()?.text }}</small> }
        </div>
      </section>
      }
      }
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.regles) {
          <p><b>{{ k.regles }} {{ 'libelle.astra.vocabulaire.liste-s-reglee-s-ici' | texte }}</b> {{ k.reglesLabels.join(', ') }}.</p>
        } @else {
          <p>{{ 'libelle.astra.vocabulaire.le-vocabulaire-est-celui-dorigine-tire-d' | texte }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.vocabulaire.un-mot-refuse-ou-un-verbe-ecarte-est-che' | texte }}</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesVocabulairePage implements OnInit {
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  protected readonly motsKey = MOTS_KEY;
  protected readonly verbesKey = VERBES_KEY;
  protected readonly textesKey = TEXTES_KEY;
  protected readonly listeSaisie = listeSaisie;
  protected readonly vocabulaire = signal<Vocabulaire | null>(null);
  /** Brouillons modifiables : les mots et les verbes en cours de réglage. */
  protected readonly mots = signal<MotDuSite[]>([]);
  protected readonly brouillonVerbes = signal<VerbeDuSite[]>([]);
  protected readonly brouillonTextes = signal<TexteDeLInterface[]>([]);
  /** Textes de l'interface qui répondent à la recherche, rangés par famille. */
  /** Familles de textes dépliées : les textes ne s'affichent que dans une famille ouverte (ou pendant une recherche). */
  protected readonly textesOuverts = signal<ReadonlySet<string>>(new Set());
  protected basculerTextes(famille: string, ouverte: boolean) {
    if (this.recherche() || ouverte === this.textesOuverts().has(famille)) return;
    const s = new Set(this.textesOuverts());
    if (ouverte) s.add(famille);
    else s.delete(famille);
    this.textesOuverts.set(s);
  }
  protected readonly textesParFamille = computed(() => textesParFamille(this.vocabulaire()?.textesDeLInterface?.familles ?? [], this.brouillonTextes(), this.recherche()));
  protected readonly recherche = signal('');
  protected readonly nouveauMot = signal('');
  protected readonly nouvelleFamille = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<{ key: string; text: string } | null>(null);
  protected readonly chiffres = computed(() => chiffresDuVocabulaire(this.vocabulaire()));
  protected readonly familles = computed(() => motsParFamille(this.vocabulaire()?.familles ?? [], this.mots(), this.recherche()));
  /** Familles de mots à gauche (les trois premières) et à droite (les autres, au-dessus des verbes) : deux colonnes de même hauteur. */
  protected readonly famillesGauche = computed(() => this.familles().filter((f) => this.rangFamille(f.famille) < FAMILLES_A_GAUCHE));
  protected readonly famillesDroite = computed(() => this.familles().filter((f) => this.rangFamille(f.famille) >= FAMILLES_A_GAUCHE));
  /** Mot ou verbe en cours de modification (`m3`, `v2`), sinon null : chaque ligne se lit, puis s'ouvre pour être modifiée. */
  protected readonly edite = signal<string | null>(null);
  protected readonly verbes = computed(() => verbesFiltres(this.brouillonVerbes(), this.recherche()));

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  protected async lire() {
    try {
      const v = await this.api.vocabulaire();
      this.vocabulaire.set(v);
      this.mots.set(structuredClone(v.mots));
      this.brouillonVerbes.set(structuredClone(v.verbes));
      this.brouillonTextes.set(structuredClone(v.textesDeLInterface?.textes ?? []));
      if (!this.nouvelleFamille()) this.nouvelleFamille.set(v.familles[0] ?? '');
    } catch (e) {
      this.error.set('Le vocabulaire n’a pas pu être lu : ' + toApiError(e).message);
    }
  }

  private rangFamille(famille: string) {
    return this.vocabulaire()?.familles.indexOf(famille) ?? 0;
  }

  private param(key: string) {
    const v = this.vocabulaire();
    if (key === TEXTES_KEY) return v?.textesDeLInterface?.parameter;
    return v?.parameters.find((p) => p.key === key);
  }

  protected origine(key: string) {
    return this.param(key)?.origin;
  }

  private brouillon(key: string): unknown {
    if (key === TEXTES_KEY) return this.brouillonTextes().map(({ cle, texte }) => ({ cle, texte }));
    return key === MOTS_KEY ? this.mots() : this.brouillonVerbes();
  }

  private enVigueur(key: string): unknown {
    const v = this.vocabulaire();
    if (key === TEXTES_KEY) return v?.textesDeLInterface?.textes.map(({ cle, texte }) => ({ cle, texte }));
    return key === MOTS_KEY ? v?.mots : v?.verbes;
  }

  protected change(key: string) {
    return JSON.stringify(this.brouillon(key)) !== JSON.stringify(this.enVigueur(key));
  }

  protected setTexte(cle: string, texte: string) {
    this.brouillonTextes.update((ts) => ts.map((x) => (x.cle === cle ? { ...x, texte } : x)));
  }

  protected setMot(index: number, champ: keyof MotDuSite, valeur: string | string[]) {
    this.mots.update((ms) => ms.map((m, i) => (i === index ? { ...m, [champ]: valeur } : m)));
  }

  protected setVerbe(index: number, champ: keyof VerbeDuSite, valeur: string | string[]) {
    this.brouillonVerbes.update((vs) => vs.map((v, i) => (i === index ? { ...v, [champ]: valeur } : v)));
  }

  protected retirerMot(index: number) {
    this.mots.update((ms) => ms.filter((_, i) => i !== index));
    this.edite.set(null);
  }

  protected ajouterMot() {
    const mot = this.nouveauMot().trim();
    if (!mot) return;
    this.mots.update((ms) => [...ms, { mot, famille: this.nouvelleFamille(), definition: 'À définir.', refuses: [] }]);
    this.edite.set('m' + (this.mots().length - 1));
    this.nouveauMot.set('');
  }

  protected annuler(key: string) {
    const v = this.vocabulaire();
    if (!v) return;
    if (key === MOTS_KEY) this.mots.set(structuredClone(v.mots));
    else if (key === TEXTES_KEY) this.brouillonTextes.set(structuredClone(v.textesDeLInterface?.textes ?? []));
    else this.brouillonVerbes.set(structuredClone(v.verbes));
  }

  private async run(key: string, texte: string, work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      // Les textes d'aide réglés s'affichent tout de suite dans les écrans du site.
      if (key === TEXTES_KEY) await this.textesDuSite.load();
      this.info.set({ key, text: texte });
      await this.lire();
    } catch (e) {
      this.info.set(null);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected enregistrer(key: string) {
    const p = this.param(key);
    if (!p) return;
    if (!this.change(key)) { this.info.set({ key, text: 'Aucun changement à enregistrer.' }); return; }
    void this.run(key, 'Enregistré.', () => this.api.setParameter(key, { value: this.brouillon(key), expectedRevision: p.revision }));
  }

  protected reprendre(key: string) {
    const p = this.param(key);
    if (!p) return;
    void this.run(key, 'Valeurs d’origine reprises.', () => this.api.resetParameter(key, p.revision));
  }
}
