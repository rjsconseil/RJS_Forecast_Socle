import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleComparaison } from '../composants/famille-comparaison';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleDepenses } from '../composants/famille-depenses';
import { FamilleAlertes, FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FamillePriorite, type TonDePriorite } from '../composants/famille-priorite';
import { FamilleProjetEnveloppe } from '../composants/famille-projet-enveloppe';
import { Replis } from '../composants/famille-replis';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVersements } from '../composants/famille-versements';
import { FamilleVide } from '../composants/famille-vide';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleGestes, GestesEpargne, lectureDuRecapitulatif, relaisRecapitulatif, tuilesDuCycle } from '../tampon';

const NIVEAUX_PRESSANTS = ['rouge', 'orange', 'jaune'];
interface CeQuiPresse { ton: TonDePriorite; titre: string; detail: string; action?: string; agir?: () => void }

/** Le point complet à une date : où est parti l'argent, qui a versé quoi, les projets, l'épargne et ce qui demande de l'attention. */
@Component({
  selector: 'famille-recapitulatif-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, ShortDatePipe, MetricTilesComponent, FamilleColonneBloc, FamilleAlertes, FamilleComparaison, FamilleComptes, FamilleCycles, FamilleDepenses, FamilleEquilibre, FamilleLecture, FamilleMouvements, FamillePriorite, FamilleProjetEnveloppe, FamilleSection, FamilleVersements, FamilleVide],
  templateUrl: './famille-recapitulatif.page.html',
})
export class FamilleRecapitulatifPage {
  protected readonly relais = relaisRecapitulatif();
  protected readonly epargne = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly ctx = inject(TamponContextePage);
  protected readonly projetUrl = familleProjetUrl;
  protected readonly budget = familleUrl('budget');
  protected readonly tuiles = tuilesDuCycle;
  protected readonly replis = new Replis(false);
  protected readonly parts = new Replis(false);
  private readonly gestes = inject(FamilleGestes);
  private readonly router = inject(Router);
  private readonly lu = computed(() => this.relais.vue().donnees);
  protected readonly ouvrable = computed(() => this.droits().gerer && !this.lu()?.synthese.clos);
  /** Le jour que disent les chiffres : un cycle terminé se lit à son dernier jour. */
  protected readonly jourLu = computed(() => { const d = this.lu(); return !d ? '' : d.jour > d.synthese.fin ? d.synthese.fin : d.jour; });
  /** Ce qui demande un geste, à part de ce qui viendra en son temps. */
  protected readonly pressantes = computed(() => this.lu()?.alertes.filter((a) => NIVEAUX_PRESSANTS.includes(a.niveau)) ?? []);
  protected readonly lointaines = computed(() => this.lu()?.alertes.filter((a) => !NIVEAUX_PRESSANTS.includes(a.niveau)) ?? []);

  /** Un cycle qui finit dans le rouge, un retard, puis la dépense qui a le plus grossi ; sinon, où on en est du cycle d'avant. */
  protected readonly priorites = computed<CeQuiPresse[]>(() => {
    const d = this.lu();
    if (!d) return [];
    const c = d.synthese;
    const t = texteDuSite;
    if (c.clos) return [{ ton: 'info', titre: t('libelle.famille.priorite.cycle-clos'), detail: t('libelle.famille.priorite.cycle-fini', { montant: c.soldeProjeteCents }) }];
    const points: CeQuiPresse[] = [];
    if (c.soldeProjeteCents < 0) points.push({ ton: 'danger', titre: t('libelle.famille.priorite.fin-dans-le-rouge'), detail: t('libelle.famille.priorite.fin-dans-le-rouge-aide', { montant: -c.soldeProjeteCents }) });
    if (c.retards) {
      points.push({
        ton: 'danger', titre: t('libelle.famille.priorite.retards', { nombre: c.retards }), detail: t('libelle.famille.priorite.retards-en-tout', { montant: c.retardsCents }),
        action: t('libelle.famille.action.voir-les-retards'), agir: () => void this.router.navigate([familleUrl('mouvements')], { queryParams: { cycle: c.cle, vue: 'retards' } }),
      });
    }
    const grossie = d.repartitions.poste.filter((p) => p.precedentCents !== null && (p.ecartCents ?? 0) > 0).sort((a, b) => b.ecartCents! - a.ecartCents!)[0];
    if (grossie) {
      points.push({
        ton: 'attente', titre: t('libelle.famille.priorite.plus-que-d-habitude', { poste: grossie.libelle ?? t('libelle.famille.vide.sans-poste'), montant: grossie.ecartCents! }),
        detail: t('libelle.famille.priorite.plus-que-d-habitude-aide'), action: t('libelle.famille.action.voir-ces-depenses'), agir: () => this.montrer(`poste|${grossie.cle ?? ''}`),
      });
    }
    return points.length ? points : [{ ton: 'succes', titre: t('libelle.famille.priorite.rien-ne-presse'), detail: t('libelle.famille.priorite.bravo') }];
  });

  /** Ouvre une part des dépenses, sur le bon axe, et y amène la page. */
  private montrer(id: string): void {
    if (!this.parts.estOuvert(id)) this.parts.basculer(id);
    void this.ctx.setQuery({ par: null }, { replace: true });
    setTimeout(() => document.querySelector('.fam-depenses .is-ouvert')?.scrollIntoView({ block: 'center' }));
  }
  protected choisir(cle: string, valeur: string): void { void this.ctx.setQuery({ [cle]: valeur }); }
  protected exporter(format: 'HTML' | 'MARKDOWN' | 'CSV'): void {
    void this.gestes.telecharger(`CHUB.FAMILLE.RECAPITULATIF.EXPORTER_${format}`, lectureDuRecapitulatif(this.ctx.query()));
  }
}
