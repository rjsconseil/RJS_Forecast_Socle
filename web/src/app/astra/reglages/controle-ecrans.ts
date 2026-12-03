import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { ChampBrut, ControleEcrans, EcranControle } from '../../core/models';

/** Nom lisible d'un écran : le titre de sa page (ou de la page qui le contient), sinon le nom de son composant. */
export const nomDeLEcran = (e: Pick<EcranControle, 'titre' | 'composant'>) => e.titre ?? e.composant;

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

/**
 * Réglages › Calculs de base, bas de page : d'où vient chaque chiffre affiché par le site. Le dictionnaire des champs
 * (chaque chiffre affiché tel quel, son nom et sa source : calcul de base, calcul du serveur, saisie) et, écran par écran, la part des chiffres lus tels quels ou tirés du registre
 * face à ceux que l'écran calcule lui-même. Relevé automatique des sources du site.
 */
@Component({
  selector: 'astra-controle-ecrans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PercentPipe],
  template: `
    @let f = filtre();
    <h3 class="astra-param-famille" id="dictionnaire-des-champs">Dictionnaire des champs ({{ f.champs.length }})</h3>
    <p class="astra-controle-lead">Chaque chiffre que le site affiche tel quel, avec son nom et sa source, retrouvée dans le code : un calcul de base
      du registre, un calcul du serveur (le fichier et la ligne qui le font), une saisie, ou une valeur de l’écran qui reprend un chiffre déjà nommé.</p>
    @if (f.champs.length) {
      <div class="astra-historique-scroll">
        <table class="astra-historique-table astra-controle-table" aria-label="Dictionnaire des champs">
          <thead><tr><th scope="col">Nom</th><th scope="col">Source</th><th scope="col">Affiché</th><th scope="col">Écrans</th></tr></thead>
          <tbody>
            @for (c of f.champs; track c.champ) {
              <tr [attr.data-state]="!c.nom || c.nature === 'inconnue' ? 'warning' : null" [attr.data-champ]="c.champ">
                <td><strong>{{ c.nom ?? 'Sans nom' }}</strong><small><code>{{ c.champ }}</code></small></td>
                <td>
                  <span class="astra-champ-nature" [attr.data-nature]="c.nature">{{ c.natureLabel }}</span>
                  @if (c.calculs.length) { <small>Reprend {{ c.calculs.join(', ') }}</small> }
                  @if (c.definitions.length) {
                    <details class="astra-controle-details"><summary>{{ c.definitions.length }} ligne(s) de code</summary>
                      <ul>@for (d of c.definitions; track $index) { <li><code>{{ d.expression }}</code><small>{{ d.fichier }}:{{ d.ligne }}</small></li> }</ul>
                    </details>
                  }
                </td>
                <td>{{ c.occurrences }} fois</td>
                <td>
                  @if (c.ecrans.length === 1) { {{ nom(c.ecrans[0]) }} }
                  @else {
                    <details class="astra-controle-details"><summary>{{ c.ecrans.length }} écrans</summary>
                      <ul>@for (e of c.ecrans; track e) { <li>{{ nom(e) }}</li> }</ul>
                    </details>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else { <p class="muted">Aucun champ ne correspond à ta recherche.</p> }

    <h3 class="astra-param-famille" id="controle-ecrans">Contrôle des écrans ({{ f.ecrans.length }})</h3>
    <p class="astra-controle-lead">Un écran est conforme quand il affiche ses chiffres tels que le serveur ou le registre les donne, sans les calculer lui-même.
      Les écrans qui calculent viennent en premier, avec chaque calcul repéré.</p>
    @if (f.ecrans.length) {
      <div class="astra-historique-scroll">
        <table class="astra-historique-table astra-controle-table" aria-label="Contrôle des écrans">
          <thead><tr><th scope="col">Écran</th><th scope="col">Chiffres</th><th scope="col">Registre</th><th scope="col">Tels quels</th><th scope="col">À l’écran</th><th scope="col">Conformité</th></tr></thead>
          <tbody>
            @for (e of f.ecrans; track e.composant) {
              <tr [attr.data-state]="e.calculs ? 'warning' : null">
                <td>{{ nomEcran(e) }}<small>{{ e.composant }} · {{ e.fichier }}</small>
                  @if (e.sansFormat) { <small>{{ e.sansFormat }} chiffre(s) sans format du site : {{ e.detailSansFormat.join(', ') }}</small> }
                </td>
                <td>{{ e.affichages }}</td>
                <td>{{ e.registre }}</td>
                <td>{{ e.bruts }}</td>
                <td>
                  @if (e.calculs) {
                    <details class="astra-controle-details"><summary>{{ e.calculs }} calcul(s)</summary>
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
    } @else { <p class="muted">Aucun écran ne correspond à ta recherche.</p> }
  `,
})
export class ReglagesControleEcrans {
  readonly controle = input.required<ControleEcrans>();
  readonly recherche = input('');
  protected readonly filtre = computed(() => controleFiltre(this.controle(), this.recherche()));
  private readonly noms = computed(() => new Map(this.controle().ecrans.map((e) => [e.composant, nomDeLEcran(e)])));
  protected readonly nomEcran = nomDeLEcran;
  protected nom(composant: string) {
    return this.noms().get(composant) ?? composant;
  }
}
