import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleExplication } from '../composants/famille-explication';
import { FamilleImagePoste } from '../composants/famille-image-poste';
import { FamilleJauge } from '../composants/famille-jauge';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite, type TonDePriorite } from '../composants/famille-priorite';
import { FamilleRegulier } from '../composants/famille-regulier';
import { Replis } from '../composants/famille-replis';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVersements } from '../composants/famille-versements';
import { FamilleVide } from '../composants/famille-vide';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesFoyer, GestesMouvements, etatDuPlafond, relaisBudget, tuilesDeLaPoche, tuilesDuMoisType } from '../tampon';

const POSTES_AU_PLUS = 4;
interface CeQuiPresse { ton: TonDePriorite; titre: string; detail: string; action?: string; agir?: () => void }

/** Le mois type du foyer : ce qui rentre et ce qui sort régulièrement, ce que chacun verse, et les postes à surveiller. */
@Component({
  selector: 'famille-budget-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, MetricTilesComponent, FamilleColonneBloc, FamilleCycles, FamilleExplication, FamilleImagePoste, FamilleJauge, FamilleLecture, FamillePriorite, FamilleRegulier, FamilleSection, FamilleVersements, FamilleVide],
  templateUrl: './famille-budget.page.html',
})
export class FamilleBudgetPage {
  protected readonly relais = relaisBudget();
  protected readonly gestes = inject(GestesFoyer);
  private readonly mouvements = inject(GestesMouvements);
  private readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected readonly tuiles = tuilesDuMoisType;
  protected readonly etat = etatDuPlafond;
  protected readonly plafonds = familleUrl('plafonds');
  protected readonly reglages = familleUrl('reglages');
  protected readonly replis = new Replis(false);
  private readonly lu = computed(() => this.relais.vue().donnees);
  protected readonly ouvrable = computed(() => this.droits().gerer && !this.lu()?.cycle.clos);
  protected readonly partage = computed(() => this.lu()?.comptes.some((c) => c.attenduCents || c.apporteCents) ?? false);
  protected readonly urgents = computed(() => { const u = this.lu()?.urgences; return u ? [...u.depasses, ...u.a_surveiller].slice(0, POSTES_AU_PLUS) : []; });
  /** Pour qui ne voit pas le budget : son argent de poche, s'il en reçoit. */
  protected readonly poche = computed(() => {
    const c = this.lu()?.comptes[0];
    return c?.pocheCents ? tuilesDeLaPoche({ pocheCents: c.pocheCents, pocheDepenseCents: c.pocheDepenseCents ?? 0, pocheResteCents: c.pocheResteCents ?? 0 }) : null;
  });

  /** Un mois type qui ne tient pas, puis une part encore à verser ; sinon, ce qu'il reste chaque mois. */
  protected readonly priorites = computed<CeQuiPresse[]>(() => {
    const d = this.lu(), r = d?.regulier;
    if (!d) return [];
    if (d.cycle.clos) return [{ ton: 'info', titre: texteDuSite('libelle.famille.priorite.cycle-clos'), detail: texteDuSite('libelle.famille.priorite.cycle-clos-aide') }];
    if (!r) {
      const depasse = d.urgences.depasses[0];
      return [depasse
        ? { ton: 'attente', titre: texteDuSite('libelle.famille.priorite.plafond-depasse', { poste: depasse.nom }), detail: texteDuSite('libelle.famille.priorite.faire-attention') }
        : { ton: 'succes', titre: texteDuSite('libelle.famille.priorite.rien-ne-presse'), detail: texteDuSite('libelle.famille.priorite.bravo') }];
    }
    const points: CeQuiPresse[] = [];
    if (!d.revenus.length) {
      points.push({
        ton: 'info', titre: texteDuSite('libelle.famille.priorite.quels-revenus'), detail: texteDuSite('libelle.famille.priorite.quels-revenus-aide'),
        ...(this.ouvrable() ? { action: texteDuSite('libelle.famille.geste.ajouter-un-revenu'), agir: () => this.gestes.creerSerie(d.postes, d.cycle, 'recette') } : {}),
      });
    } else if (r.soldeCents < 0) {
      points.push({ ton: 'danger', titre: texteDuSite('libelle.famille.priorite.mois-trop-lourd'), detail: texteDuSite('libelle.famille.priorite.mois-trop-lourd-aide', { montant: -r.soldeCents }) });
    }
    for (const c of d.comptes.filter((x) => x.ecartCents < 0)) {
      points.push({
        ton: 'attente', titre: texteDuSite('libelle.famille.priorite.part-a-verser', { nom: c.nom, montant: -c.ecartCents }), detail: texteDuSite('libelle.famille.priorite.part-a-verser-aide'),
        ...(this.ouvrable() ? { action: texteDuSite('libelle.famille.membres.noter-un-versement'), agir: () => this.mouvements.verser(c) } : {}),
      });
    }
    return points.length ? points : [{ ton: 'succes', titre: texteDuSite('libelle.famille.priorite.mois-tient'), detail: texteDuSite('libelle.famille.priorite.mois-tient-aide', { montant: r.soldeCents }) }];
  });

  protected expliquer(poste: string): void { void this.ctx.setQuery({ poste }); }
}
