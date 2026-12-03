import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { ChampBrut, ControleEcrans, EcranControle } from '../../core/models';

/** Nom lisible d'un écran : le titre de sa page (ou de la page qui le contient), sinon le nom de son composant. */
export const nomDeLEcran = (e: Pick<EcranControle, 'titre' | 'composant'>) => e.titre ?? e.composant;

const plie = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Écrans et champs bruts qui répondent à la recherche ; les écrans qui calculent eux-mêmes viennent d'abord. */
export function controleFiltre(c: ControleEcrans | null, recherche: string) {
  if (!c) return { ecrans: [] as EcranControle[], champs: [] as ChampBrut[] };
  const q = plie(recherche.trim());
  const noms = new Map(c.ecrans.map((e) => [e.composant, nomDeLEcran(e)]));
  const ecrans = q ? c.ecrans.filter((e) => plie(`${nomDeLEcran(e)} ${e.composant} ${e.fichier}`).includes(q)) : c.ecrans;
  const champs = q ? c.champs.filter((f) => plie(`${f.champ} ${f.ecrans.map((n) => noms.get(n) ?? n).join(' ')}`).includes(q)) : c.champs;
  return { ecrans, champs };
}

/**
 * Réglages › Calculs de base, bas de page : d'où vient chaque chiffre affiché par le site. Les champs bruts (fournis
 * par le serveur, affichés tels quels) et, écran par écran, la part des chiffres lus tels quels ou tirés du registre
 * face à ceux que l'écran calcule lui-même. Relevé automatique des sources du site.
 */
@Component({
  selector: 'astra-controle-ecrans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PercentPipe],
  template: `
    @let f = filtre();
    <h3 class="astra-param-famille" id="champs-bruts">Champs bruts affichés tels quels ({{ f.champs.length }})</h3>
    <p class="astra-controle-lead">Chaque champ fourni par le serveur qu’un écran affiche sans calcul, avec le nombre de fois où le site l’affiche et les écrans qui le montrent.</p>
    @if (f.champs.length) {
      <div class="astra-historique-scroll">
        <table class="astra-historique-table astra-controle-table" aria-label="Champs bruts affichés tels quels">
          <thead><tr><th scope="col">Champ</th><th scope="col">Affiché</th><th scope="col">Écrans</th></tr></thead>
          <tbody>
            @for (c of f.champs; track c.champ) {
              <tr>
                <td><code>{{ c.champ }}</code></td>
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
    } @else { <p class="muted">Aucun champ brut ne correspond à ta recherche.</p> }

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
