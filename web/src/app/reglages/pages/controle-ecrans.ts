import { ChangeDetectionStrategy, Component, computed, Directive, inject, input, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { PercentPipe } from '../../core/format';
import { ChampBrut, ControleEcrans, EcranControle } from '../../core/models';
import { TextePipe, texteDuSite } from '../../core/textes';

/** Nom lisible d'un écran : le titre de sa page (ou de la page qui le contient), sinon le nom de son composant. */
export const nomDeLEcran = (e: Pick<EcranControle, 'titre' | 'composant'>) =>
  e.titre?.replace(/\blibelle\.[\w.-]+/g, cle => texteDuSite(cle)) ?? e.composant;

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Écrans et champs du dictionnaire qui répondent à la recherche ; les écrans qui calculent eux-mêmes viennent d'abord. */
export function controleFiltre(c: ControleEcrans | null, recherche: string) {
  if (!c) return { ecrans: [] as EcranControle[], champs: [] as ChampBrut[] };
  const q = plie(recherche.trim());
  const noms = new Map(c.ecrans.map((e) => [e.composant, nomDeLEcran(e)]));
  const ecrans = q ? c.ecrans.filter((e) => plie(`${nomDeLEcran(e)} ${e.composant} ${e.fichier}`).includes(q)) : c.ecrans;
  const champs = q ? c.champs.filter((f) => plie(`${f.nom ?? ''} ${f.champ} ${f.natureLabel} ${f.calculs.join(' ')} ${f.ecrans.map((n) => noms.get(n) ?? n).join(' ')}`).includes(q)) : c.champs;
  return { ecrans, champs };
}

/** Ce que partagent le dictionnaire des champs et le contrôle des écrans : le relevé, la recherche, les renommages. */
@Directive()
export abstract class ReglagesControleBase {
  private readonly api = inject(Api);
  private readonly figureLabels = inject(FigureLabels);
  readonly controle = input.required<ControleEcrans>();
  /** Noms réglés ici depuis la lecture du rapport (champ → nom et révision). */
  private readonly renommes = signal<Record<string, { nom: string; revision: number }>>({});
  protected readonly occupe = signal(false);
  protected readonly erreur = signal<{ champ: string; texte: string } | null>(null);
  protected nomDe(c: ChampBrut): string {
    return this.renommes()[c.champ]?.nom ?? c.nom ?? '';
  }
  /** Renomme un champ : son nom change partout où le site le montre (pipe `chiffre`). */
  protected async renommer(event: Event, c: ChampBrut) {
    event.preventDefault();
    const p = c.labelParameter;
    const value = ((event.target as HTMLFormElement).querySelector('input')?.value ?? '').trim();
    if (!p || !value || value === this.nomDe(c)) return;
    this.occupe.set(true);
    this.erreur.set(null);
    try {
      const expectedRevision = this.renommes()[c.champ]?.revision ?? p.revision;
      const r = await this.api.setParameter(p.key, { value, expectedRevision });
      this.renommes.update((m) => ({ ...m, [c.champ]: { nom: value, revision: r.parameter?.revision ?? expectedRevision + 1 } }));
      await this.figureLabels.refresh();
    } catch (e) {
      this.erreur.set({ champ: c.champ, texte: toApiError(e).message });
    } finally {
      this.occupe.set(false);
    }
  }
  readonly recherche = input('');
  protected readonly filtre = computed(() => controleFiltre(this.controle(), this.recherche()));
  private readonly noms = computed(() => new Map(this.controle().ecrans.map((e) => [e.composant, nomDeLEcran(e)])));
  protected readonly nomEcran = nomDeLEcran;
  protected nom(composant: string) {
    return this.noms().get(composant) ?? composant;
  }
}

/**
 * Réglages › Calculs › Champs calculés : le dictionnaire des champs, chaque chiffre affiché tel quel, son nom réglable
 * (pipe `chiffre`) et sa source (calcul de base, calcul du serveur, saisie). Relevé automatique des sources du site.
 */
@Component({
  selector: 'astra-dictionnaire-des-champs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @let f = filtre();
    <h3 class="astra-param-famille" id="dictionnaire-des-champs">{{ 'libelle.astra.controle-ecrans.dictionnaire-des-champs' | texte: { nombre: f.champs.length } }}</h3>
    <p class="astra-controle-lead">{{ 'libelle.astra.controle-ecrans.chaque-chiffre-que-le-site-affiche-tel-q' | texte }}</p>
    @if (f.champs.length) {
      <div class="astra-historique-scroll">
        <table class="astra-historique-table astra-controle-table" [attr.aria-label]="'libelle.astra.controle-ecrans.dictionnaire-des-champs-2' | texte">
          <thead><tr><th scope="col">{{ 'libelle.astra.controle-ecrans.nom' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.source' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.affiche' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.ecrans' | texte }}</th></tr></thead>
          <tbody>
            @for (c of f.champs; track c.champ) {
              <tr [attr.data-state]="!c.nom || c.nature === 'inconnue' ? 'warning' : null" [attr.data-champ]="c.champ" [attr.data-reglage]="c.champ">
                <td>
                  @if (c.labelParameter) {
                    <form class="astra-champ-nom" (submit)="renommer($event, c)">
                      <input type="text" maxlength="80" [value]="nomDe(c)" [attr.aria-label]="'Nom du champ ' + c.champ" />
                      <button type="submit" class="btn btn-secondary" [disabled]="occupe()">{{ 'libelle.astra.controle-ecrans.renommer' | texte }}</button>
                    </form>
                  } @else { <strong>{{ c.nom ?? 'Sans nom' }}</strong> }
                  <small><code>{{ c.champ }}</code>@if (c.nomDOrigine && nomDe(c) !== c.nomDOrigine) { {{ 'libelle.astra.controle-ecrans.nom-dorigine' | texte: { nom: c.nomDOrigine } }} }</small>
                  @if (erreur()?.champ === c.champ) { <small class="astra-calcul-error" role="alert">{{ erreur()?.texte }}</small> }
                </td>
                <td>
                  <span class="astra-champ-nature" [attr.data-nature]="c.nature">{{ c.natureLabel }}</span>
                  @if (c.calculs.length) { <small>{{ 'libelle.astra.controle-ecrans.reprend' | texte: { calculs: c.calculs.join(', ') } }}</small> }
                  @if (c.definitions.length) {
                    <details class="astra-controle-details"><summary>{{ 'libelle.astra.controle-ecrans.ligne-s-de-code' | texte: { nombre: c.definitions.length } }}</summary>
                      <ul>@for (d of c.definitions; track $index) { <li><code>{{ d.expression }}</code><small>{{ d.fichier }}:{{ d.ligne }}</small></li> }</ul>
                    </details>
                  }
                </td>
                <td>{{ 'libelle.astra.controle-ecrans.fois' | texte: { nombre: c.occurrences } }}</td>
                <td>
                  @if (c.ecrans.length === 1) { {{ nom(c.ecrans[0]) }} }
                  @else {
                    <details class="astra-controle-details"><summary>{{ 'libelle.astra.controle-ecrans.ecrans-2' | texte: { nombre: c.ecrans.length } }}</summary>
                      <ul>@for (e of c.ecrans; track e) { <li>{{ nom(e) }}</li> }</ul>
                    </details>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else { <p class="muted">{{ 'libelle.astra.controle-ecrans.aucun-champ-ne-correspond-a-ta-recherche' | texte }}</p> }

  `,
})
export class ReglagesDictionnaireDesChamps extends ReglagesControleBase {}

/**
 * Réglages › Calculs › Contrôle des écrans : écran par écran, la part des chiffres lus tels quels ou tirés du registre
 * face à ceux que l'écran calcule lui-même.
 */
@Component({
  selector: 'astra-controle-ecrans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe],
  template: `
    @let f = filtre();
    <h3 class="astra-param-famille" id="controle-ecrans">{{ 'libelle.astra.controle-ecrans.controle-des-ecrans' | texte: { nombre: f.ecrans.length } }}</h3>
    <p class="astra-controle-lead">{{ 'libelle.astra.controle-ecrans.un-ecran-est-conforme-quand-il-affiche-s' | texte }}</p>
    @if (f.ecrans.length) {
      <div class="astra-historique-scroll">
        <table class="astra-historique-table astra-controle-table" [attr.aria-label]="'libelle.astra.controle-ecrans.controle-des-ecrans-2' | texte">
          <thead><tr><th scope="col">{{ 'libelle.astra.controle-ecrans.ecran' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.chiffres' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.registre' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.tels-quels' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.a-lecran' | texte }}</th><th scope="col">{{ 'libelle.astra.controle-ecrans.conformite' | texte }}</th></tr></thead>
          <tbody>
            @for (e of f.ecrans; track e.composant) {
              <tr [attr.data-state]="e.calculs ? 'warning' : null">
                <td>{{ nomEcran(e) }}<small>{{ e.composant }} · {{ e.fichier }}</small>
                  @if (e.sansFormat) { <small>{{ 'libelle.astra.controle-ecrans.chiffre-s-sans-format-du-site' | texte: { nombre: e.sansFormat } }} {{ e.detailSansFormat.join(', ') }}</small> }
                </td>
                <td>{{ e.affichages }}</td>
                <td>{{ e.registre }}</td>
                <td>{{ e.bruts }}</td>
                <td>
                  @if (e.calculs) {
                    <details class="astra-controle-details"><summary>{{ 'libelle.astra.controle-ecrans.calcul-s' | texte: { nombre: e.calculs } }}</summary>
                      <ul>@for (d of e.detailCalculs; track $index) { <li><code>{{ d.expression }}</code><small>{{ d.raison }}</small></li> }</ul>
                    </details>
                  } @else { 0 }
                </td>
                <td><strong>{{ e.conformite | pct }}</strong></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else { <p class="muted">{{ 'libelle.astra.controle-ecrans.aucun-ecran-ne-correspond-a-ta-recherche' | texte }}</p> }
  `,
})
export class ReglagesControleEcrans extends ReglagesControleBase {}
