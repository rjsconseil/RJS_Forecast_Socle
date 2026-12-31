import { inputChecked, inputValue } from '../../shared/dom-events';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Api, toApiError } from '../../core/api.service';
import { RouterLink } from '@angular/router';
import { MotDuSite, VerbeDuSite, Vocabulaire } from '../../core/models';
import { UtiliseSur } from './utilise-sur';
import { confierRail } from './reglages-rail';
import { cleGenerique, TextePipe, TextesDuSiteService } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';

export const MOTS_KEY = 'vocabulaire.mots';
/** Nombre de familles de mots placées dans la colonne de gauche. */
export const FAMILLES_A_GAUCHE = 3;
export const VERBES_KEY = 'vocabulaire.verbes';
/** Les textes de l'interface se règlent dans Réglages › RJSF Texte Management (fonctionnalité transverse). */
export { textesParFamille } from './textes.page';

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

/**
 * Réglages › Vocabulaire : les mots qui, dans le site, ont le sens que RJS_Forecast leur donne (à gauche), et les
 * verbes des boutons (à droite). Chaque mot a sa définition et les mots à ne pas employer à sa place ; chaque verbe,
 * son sens et les verbes qu'il remplace. Le contrôle `npm run vocabulaire` refuse ces mots dans les sources.
 */
@Component({
  selector: 'astra-reglages-vocabulaire',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, NgTemplateOutlet, RouterLink, UtiliseSur],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.vocabulaire.vocabulaire-du-site' | texte" [attr.aria-busy]="!vocabulaire()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.vocabulaire.mots-du-site' | texte }}</span><strong>{{ vocabulaire() ? k.mots : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.familles' | texte: { nombre: k.familles } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.mots-refuses' | texte }}</span><strong>{{ vocabulaire() ? k.refuses : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.controles-dans-les-sources' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.verbes-des-boutons' | texte }}</span><strong>{{ vocabulaire() ? k.verbes : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.un-verbe-un-sens' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.textes-de-linterface' | texte }}</span><strong>{{ vocabulaire() ? k.textes : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-modifies' | texte: { nombre: k.textesModifies } }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.vocabulaire.verbes-ecartes' | texte }}</span><strong>{{ vocabulaire() ? k.ecartes : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.remplaces-par-un-verbe-du-site' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ vocabulaire() ? k.regles : '—' }}</strong><small>{{ 'libelle.astra.vocabulaire.listes' | texte: { nombre: k.listes } }}</small></div>
        </div>
      </section>

      <div class="astra-param-line astra-vocabulaire-recherche">
        <label for="vocabulaire-recherche">{{ 'libelle.astra.vocabulaire.chercher-un-mot' | texte }}</label>
        <input id="vocabulaire-recherche" type="search" [placeholder]="'libelle.astra.vocabulaire.poste-enveloppe-regler' | texte" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </div>
      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (!vocabulaire() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.vocabulaire.chargement-du-vocabulaire' | texte }}</p> }

      @if (vocabulaire(); as v) {
      <ng-template #motTpl let-x>
        <div class="astra-vocabulaire-mot" [attr.data-mot]="x.m.mot" [attr.data-reglage]="x.m.cle" [class.is-editing]="edite() === 'm' + x.index">
          @if (edite() === 'm' + x.index) {
            <dt><input type="text" maxlength="60" [attr.aria-label]="'Mot ' + x.m.mot" [value]="x.m.mot" (input)="setMot(x.index, 'mot', inputValue($event))" /></dt>
            <dd>
              <textarea rows="3" maxlength="400" [attr.aria-label]="'Définition de ' + x.m.mot" (input)="setMot(x.index, 'definition', inputValue($event))">{{ x.m.definition }}</textarea>
              <label class="astra-vocabulaire-refuses">{{ 'libelle.astra.vocabulaire.mots-refuses' | texte }}
                <input type="text" [value]="x.m.refuses.join(', ')" [placeholder]="'libelle.astra.vocabulaire.aucun' | texte" (change)="setMot(x.index, 'refuses', listeSaisie(inputValue($event)))" />
              </label>
              <span class="astra-vocabulaire-formes">
                <label>{{ 'libelle.astra.vocabulaire.genre' | texte }}
                  <select (change)="setMot(x.index, 'genre', inputValue($event))">
                    <option value="m" [selected]="x.m.genre !== 'f'">{{ 'libelle.astra.vocabulaire.masculin' | texte }}</option>
                    <option value="f" [selected]="x.m.genre === 'f'">{{ 'libelle.astra.vocabulaire.feminin' | texte }}</option>
                  </select>
                </label>
                <label>{{ 'libelle.astra.vocabulaire.pluriel' | texte }}
                  <input type="text" maxlength="60" [value]="x.m.pluriel ?? ''" [placeholder]="'libelle.astra.vocabulaire.regle-generale' | texte" (input)="setMot(x.index, 'pluriel', inputValue($event))" />
                </label>
              </span>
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
              @if (x.m.cle) { <small class="muted astra-vocabulaire-cle" [title]="'libelle.astra.vocabulaire.cle-generique-aide' | texte">{{ 'libelle.astra.vocabulaire.cle-generique' | texte: { cle: x.m.cle } }}</small> <astra-utilise-sur [cle]="x.m.cle" /> }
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
            <input id="nouveau-mot" type="text" maxlength="60" [value]="nouveauMot()" (input)="nouveauMot.set(inputValue($event))" />
            <select [attr.aria-label]="'libelle.astra.vocabulaire.famille-du-nouveau-mot' | texte" (change)="nouvelleFamille.set(inputValue($event))">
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
                    <textarea rows="2" maxlength="300" [attr.aria-label]="'Sens de ' + x.v.verbe" (input)="setVerbe(x.index, 'sens', inputValue($event))">{{ x.v.sens }}</textarea>
                    <label class="astra-vocabulaire-refuses">{{ 'libelle.astra.vocabulaire.verbes-ecartes' | texte }}
                      <input type="text" [value]="x.v.ecartes.join(', ')" [placeholder]="'libelle.astra.vocabulaire.aucun' | texte" (change)="setVerbe(x.index, 'ecartes', listeSaisie(inputValue($event)))" />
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

      <p class="astra-controle-lead astra-vocabulaire-vers-textes">{{ 'libelle.astra.vocabulaire.les-textes-se-reglent-dans-rjsf' | texte }} <a [routerLink]="textesUrl">{{ 'libelle.astra.vocabulaire.ouvrir-rjsf-texte-management' | texte }}</a></p>
      }
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.regles ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.regles) {
          <p><b>{{ 'libelle.astra.vocabulaire.liste-s-reglee-s-ici' | texte: { nombre: k.regles } }}</b> {{ k.reglesLabels.join(', ') }}.</p>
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
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  private readonly api = inject(Api);
  private readonly textesDuSite = inject(TextesDuSiteService);
  protected readonly motsKey = MOTS_KEY;
  protected readonly verbesKey = VERBES_KEY;
  protected readonly textesUrl = reglagesUrl('textes');
  protected readonly listeSaisie = listeSaisie;
  protected readonly vocabulaire = signal<Vocabulaire | null>(null);
  /** Brouillons modifiables : les mots et les verbes en cours de réglage. */
  protected readonly mots = signal<MotDuSite[]>([]);
  protected readonly brouillonVerbes = signal<VerbeDuSite[]>([]);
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

  /** `ecrit` : la liste qui vient d'être enregistrée ; la saisie en cours de l'autre reste. */
  protected async lire(ecrit?: string) {
    try {
      const v = await this.api.vocabulaire();
      const garderMots = !!ecrit && ecrit !== MOTS_KEY && this.change(MOTS_KEY);
      const garderVerbes = ecrit === MOTS_KEY && JSON.stringify(this.brouillonVerbes()) !== JSON.stringify(this.vocabulaire()?.verbes);
      this.vocabulaire.set(v);
      if (!garderMots) this.mots.set(structuredClone(v.mots));
      if (!garderVerbes) this.brouillonVerbes.set(structuredClone(v.verbes));
      if (!this.nouvelleFamille()) this.nouvelleFamille.set(v.familles[0] ?? '');
    } catch (e) {
      this.error.set('Le vocabulaire n’a pas pu être lu : ' + toApiError(e).message);
    }
  }

  private rangFamille(famille: string) {
    return this.vocabulaire()?.familles.indexOf(famille) ?? 0;
  }

  private param(key: string) {
    return this.vocabulaire()?.parameters.find((p) => p.key === key);
  }

  protected origine(key: string) {
    return this.param(key)?.origin;
  }

  private brouillon(key: string): unknown {
    return key === MOTS_KEY ? this.mots() : this.brouillonVerbes();
  }

  private enVigueur(key: string): unknown {
    const v = this.vocabulaire();
    return key === MOTS_KEY ? v?.mots : v?.verbes;
  }

  protected change(key: string) {
    return JSON.stringify(this.brouillon(key)) !== JSON.stringify(this.enVigueur(key));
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
    // Clé générique tirée du nom au départ (TS_ + le mot : phrases à trous `{terme:TS_…}`), unique dans le dictionnaire.
    const prises = new Set(this.mots().map((m) => m.cle ?? cleGenerique(m.mot)));
    let cle = cleGenerique(mot);
    for (let i = 2; prises.has(cle); i++) cle = `${cleGenerique(mot)}${i}`;
    this.mots.update((ms) => [...ms, { cle, mot, famille: this.nouvelleFamille(), definition: 'À définir.', refuses: [], genre: 'm' }]);
    this.edite.set('m' + (this.mots().length - 1));
    this.nouveauMot.set('');
  }

  protected annuler(key: string) {
    const v = this.vocabulaire();
    if (!v) return;
    if (key === MOTS_KEY) this.mots.set(structuredClone(v.mots));
    else this.brouillonVerbes.set(structuredClone(v.verbes));
  }

  private async run(key: string, texte: string, work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      // Un mot renommé change tout de suite les phrases du site qui l'emploient (RJSF Texte Management).
      if (key === MOTS_KEY) await this.textesDuSite.load();
      this.info.set({ key, text: texte });
      await this.lire(key);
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
