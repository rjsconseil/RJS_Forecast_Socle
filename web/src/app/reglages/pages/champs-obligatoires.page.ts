import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import {
  applyChampsObligatoires,
  estObligatoire,
  type ChampDeFormulaire,
  type ChampsObligatoires,
  type ChoixDesChamps,
  type FormulaireDuSite,
} from '../../core/champs-obligatoires';
import { TextePipe } from '../../core/textes';
import { inputChecked, inputValue } from '../../shared/dom-events';
import { confierRail, ReglagesCadre } from './reglages-rail';

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Chiffres de la bande d'en-tête : les champs de tous les formulaires, par statut, et ceux rendus obligatoires ici. */
export function chiffresDesObligatoires(d: ChampsObligatoires | null) {
  const champs = d?.formulaires.flatMap((f) => f.champs) ?? [];
  const reglables = champs.filter((c) => c.statut === 'choix');
  return {
    formulaires: d?.formulaires.length ?? 0,
    champs: champs.length,
    systeme: champs.filter((c) => c.statut === 'systeme').length,
    reglables: reglables.length,
    choisis: reglables.filter((c) => c.obligatoire).length,
  };
}

/** Les formulaires qui répondent à la recherche : par leur nom ou leur section (tous leurs champs), sinon par leurs champs. */
export function formulairesFiltres(formulaires: FormulaireDuSite[], recherche: string): FormulaireDuSite[] {
  const q = plie(recherche.trim());
  if (!q) return formulaires;
  return formulaires
    .map((f) => (plie(`${f.nom} ${f.section}`).includes(q) ? f : { ...f, champs: f.champs.filter((c) => plie(`${c.nom} ${c.champ}`).includes(q)) }))
    .filter((f) => f.champs.length);
}

/** Les choix du site avec un champ de plus ou de moins ; un formulaire sans choix ne garde pas d'entrée. */
export function choixAvec(choix: ChoixDesChamps, formulaire: string, champ: string, obligatoire: boolean): ChoixDesChamps {
  const champs = (choix[formulaire] ?? []).filter((c) => c !== champ);
  if (obligatoire) champs.push(champ);
  const { [formulaire]: _, ...autres } = choix;
  return champs.length ? { ...autres, [formulaire]: champs } : autres;
}

/**
 * Réglages › Champs obligatoires : chaque formulaire du site et ses champs. Un champ exigé par le système ou rempli par
 * défaut se lit ; un champ facultatif d'origine peut devenir obligatoire d'une case, enregistrée aussitôt. Le serveur
 * applique la règle à l'entrée du CHUB, donc à toutes les pages.
 */
@Component({
  selector: 'astra-reglages-champs-obligatoires',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.obligatoires.chiffres' | texte" [attr.aria-busy]="!donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="k.choisis ? 'set' : null"><span>{{ 'libelle.astra.obligatoires.rendus-obligatoires' | texte }}</span><strong>{{ donnees() ? k.choisis : '—' }}</strong><small>{{ 'libelle.astra.obligatoires.sur-champs-reglables' | texte: { nombre: k.reglables } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.obligatoires.formulaires' | texte }}</span><strong>{{ donnees() ? k.formulaires : '—' }}</strong><small>{{ 'libelle.astra.obligatoires.ou-l-on-saisit' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.obligatoires.champs' | texte }}</span><strong>{{ donnees() ? k.champs : '—' }}</strong><small>{{ 'libelle.astra.obligatoires.tous-formulaires' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.obligatoires.exiges-par-le-systeme' | texte }}</span><strong>{{ donnees() ? k.systeme : '—' }}</strong><small>{{ 'libelle.astra.obligatoires.toujours-obligatoires' | texte }}</small></div>
        </div>
      </section>

      <p class="astra-controle-lead">{{ 'libelle.astra.obligatoires.introduction' | texte }}</p>
      @if (erreur()) { <p class="astra-calcul-error" role="alert">{{ erreur() }}</p> }
      @if (info()) { <p class="muted" role="status">{{ info() }}</p> }
      @if (donnees()) {
        <div class="astra-obligatoires-formulaires">
        @for (f of filtres(); track f.cle) {
          <section class="astra-obligatoires" [attr.data-formulaire]="f.cle" [attr.aria-labelledby]="'obligatoires-' + f.cle">
            <h3 class="astra-param-famille" [id]="'obligatoires-' + f.cle">{{ f.nom }} <small>{{ f.section }}</small></h3>
            <div class="astra-historique-scroll">
              <table class="astra-historique-table astra-obligatoires-table" [attr.aria-labelledby]="'obligatoires-' + f.cle">
                <thead><tr>
                  <th scope="col">{{ 'libelle.astra.obligatoires.champ' | texte }}</th>
                  <th scope="col">{{ 'libelle.astra.obligatoires.obligatoire' | texte }}</th>
                </tr></thead>
                <tbody>
                  @for (c of f.champs; track c.champ) {
                    <tr [attr.data-champ]="c.champ" [attr.data-statut]="c.statut">
                      <th scope="row">{{ c.nom }}@if (c.precision && c.statut !== 'defaut') { <small>{{ c.precision }}</small> }</th>
                      <td>
                        @switch (c.statut) {
                          @case ('systeme') { <span class="muted">{{ 'libelle.astra.obligatoires.toujours' | texte }}</span> }
                          @case ('defaut') { <span class="muted">{{ 'libelle.astra.obligatoires.rempli-par-defaut' | texte: { valeur: c.precision ?? '' } }}</span> }
                          @default {
                            <label class="astra-obligatoires-choix">
                              <input type="checkbox" [checked]="c.obligatoire" [disabled]="occupe()" [attr.aria-label]="'libelle.astra.obligatoires.rendre-obligatoire' | texte: { champ: c.nom, formulaire: f.nom }" (change)="basculer(f, c, $event)" />
                              {{ (c.obligatoire ? 'libelle.astra.obligatoires.oui' : 'libelle.astra.obligatoires.facultatif') | texte }}
                            </label>
                          }
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (f.ajoutRapide) { <p>{{ 'libelle.astra.obligatoires.ajout-rapide' | texte: { saisie: f.ajoutRapide } }}</p> }
          </section>
        } @empty { <p class="muted">{{ 'libelle.astra.obligatoires.aucun-champ-ne-correspond' | texte }}</p> }
        </div>
      } @else if (!erreur()) {
        <p class="muted" role="status">{{ 'libelle.astra.obligatoires.chargement' | texte }}</p>
      }
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="k.choisis ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (k.choisis) {
          <ul class="astra-obligatoires-choisis">@for (c of choisis(); track c) { <li>{{ c }}</li> }</ul>
        } @else { <p>{{ 'libelle.astra.obligatoires.rien-de-plus' | texte }}</p> }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p>{{ 'libelle.astra.obligatoires.enregistre-aussitot' | texte }}</p>
        @if (k.choisis) { <button type="button" class="btn btn-secondary" [disabled]="occupe() || lectureSeule()" (click)="toutRendreFacultatif()">{{ 'libelle.astra.obligatoires.tout-rendre-facultatif' | texte }}</button> }
      </section>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="obligatoires-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="obligatoires-recherche" type="search" [placeholder]="'libelle.astra.obligatoires.formulaire-ou-champ' | texte" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
    </ng-template>
  `,
})
export class ReglagesChampsObligatoiresPage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  protected readonly donnees = signal<ChampsObligatoires | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly occupe = signal(false);
  /** Lecture seule : chercher et exporter restent possibles, pas écrire. */
  protected readonly lectureSeule = inject(ReglagesCadre, { optional: true })?.lectureSeule ?? signal(false);
  protected readonly recherche = signal('');
  protected readonly chiffres = computed(() => chiffresDesObligatoires(this.donnees()));
  protected readonly filtres = computed(() => formulairesFiltres(this.donnees()?.formulaires ?? [], this.recherche()));
  protected readonly choisis = computed(() => (this.donnees()?.formulaires ?? []).flatMap((f) =>
    f.champs.filter((c) => c.statut === 'choix' && c.obligatoire).map((c) => `${f.nom} : ${c.nom}`)));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  async ngOnInit() {
    try {
      await this.lire();
    } catch (e) {
      this.erreur.set('Les champs obligatoires n’ont pas pu être lus : ' + toApiError(e).message);
    }
  }

  private async lire() {
    const d = await this.api.champsObligatoires();
    this.donnees.set(d);
    applyChampsObligatoires(d.parametre.value);
  }

  protected async basculer(f: FormulaireDuSite, c: ChampDeFormulaire, evenement: Event) {
    const obligatoire = inputChecked(evenement);
    const choix = choixAvec(this.donnees()!.parametre.value, f.cle, c.champ, obligatoire);
    await this.enregistrer(choix, `« ${c.nom} » est ${obligatoire ? 'obligatoire' : 'facultatif'} pour « ${f.nom} ».`);
    // Après un refus, la valeur liée n'a pas changé : la case, cochée par le clic, revient ici à l'état du site.
    (evenement.target as HTMLInputElement).checked = estObligatoire(f.cle, c.champ);
  }

  protected toutRendreFacultatif() {
    return this.enregistrer({}, 'Seuls les champs exigés par le système restent obligatoires.');
  }

  /** Enregistre puis relit : après un refus aussi, pour que chaque case montre l'état réel du site. */
  private async enregistrer(value: ChoixDesChamps, message: string) {
    const { key, revision } = this.donnees()!.parametre;
    this.occupe.set(true);
    this.erreur.set(null);
    this.info.set(null);
    let refus: string | null = null;
    try {
      await this.api.setParameter(key, { value, expectedRevision: revision });
    } catch (e) {
      refus = toApiError(e).message;
    }
    try {
      await this.lire();
    } catch (e) {
      refus ??= toApiError(e).message;
    }
    if (refus) this.erreur.set(refus); else this.info.set(message);
    this.occupe.set(false);
  }
}
