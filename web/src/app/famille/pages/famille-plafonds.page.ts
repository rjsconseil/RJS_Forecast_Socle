import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleExplication } from '../composants/famille-explication';
import { FamilleImagePoste } from '../composants/famille-image-poste';
import { FamilleJauge } from '../composants/famille-jauge';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePlafond } from '../composants/famille-plafond';
import { FamillePosteCarte } from '../composants/famille-poste-carte';
import { FamillePriorite, type TonDePriorite } from '../composants/famille-priorite';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVide } from '../composants/famille-vide';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesFoyer, URGENCES_DES_PLAFONDS, legendeDesNiveaux, relaisPlafonds, tuilesDesPlafonds, type Poste, type UrgenceDePlafond } from '../tampon';

type Vue = 'tous' | UrgenceDePlafond;
const PLAFONNES = URGENCES_DES_PLAFONDS.filter((cle) => cle !== 'sans');
const VUES: readonly { cle: Vue; label: string }[] = [
  { cle: 'tous', label: 'libelle.famille.filtre.tous' }, { cle: 'depasses', label: 'libelle.famille.filtre.depasses' }, { cle: 'a_surveiller', label: 'libelle.famille.mois.a-surveiller' },
  { cle: 'tenus', label: 'libelle.famille.filtre.tenus' }, { cle: 'sans', label: 'libelle.budget.plafond.sans-plafond-2' },
];
const NOMS_AU_PLUS = 3;
interface CeQuiPresse { ton: TonDePriorite; titre: string; detail: string; action?: string; agir?: () => void }

/** Les plafonds du cycle : chaque poste face à sa limite, le plus urgent d'abord, puis ceux qui n'en ont pas encore. */
@Component({
  selector: 'famille-plafonds-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, TextePipe, CentsPipe, PercentPipe, SignedCentsPipe, MetricTilesComponent, FamilleColonneBloc, FamilleCycles, FamilleExplication, FamilleImagePoste, FamilleJauge, FamilleLecture, FamillePlafond, FamillePosteCarte, FamillePriorite, FamilleSection, FamilleVide],
  templateUrl: './famille-plafonds.page.html',
})
export class FamillePlafondsPage {
  protected readonly relais = relaisPlafonds();
  protected readonly gestes = inject(GestesFoyer);
  private readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected readonly legende = legendeDesNiveaux();
  protected readonly tuiles = tuilesDesPlafonds;
  protected readonly reglages = familleUrl('reglages');
  private readonly lu = computed(() => this.relais.vue().donnees);
  /** Sans les montants, un poste sans limite n'apprend rien : on ne montre que ceux qui en ont une. */
  protected readonly vues = computed(() => (this.lu()?.detail ? VUES : VUES.filter((v) => v.cle !== 'sans')));
  protected readonly vue = computed<Vue>(() => this.vues().find((v) => v.cle === this.ctx.query().get('vue'))?.cle ?? 'tous');
  /** La carte dont on lit les mouvements : une à la fois. */
  protected readonly ouvert = signal<string | null>(null);
  protected readonly sansOuverts = signal(true);
  /** Le plafond qu'on règle ; sans poste, la fenêtre demande d'abord lequel. */
  protected readonly reglage = signal<{ poste: Poste | null } | null>(null);
  protected readonly ouvrable = computed(() => this.droits().gerer && !this.lu()?.cycle.clos);
  protected readonly modifiable = computed(() => this.ouvrable() && this.droits().configurer);

  protected readonly plafonnes = computed(() => PLAFONNES.flatMap((cle) => this.lu()?.urgences[cle] ?? []));
  protected readonly nombres = computed<Record<Vue, number>>(() => {
    const u = this.lu()?.urgences, tous = this.vues().flatMap((v) => (v.cle === 'tous' ? [] : u?.[v.cle] ?? []));
    return { tous: tous.length, depasses: u?.depasses.length ?? 0, a_surveiller: u?.a_surveiller.length ?? 0, tenus: u?.tenus.length ?? 0, sans: u?.sans.length ?? 0 };
  });
  protected readonly avec = computed(() => { const vue = this.vue(); return vue === 'tous' || vue === 'sans' ? this.plafonnes() : this.lu()?.urgences[vue] ?? []; });

  /** Un plafond dépassé, puis ceux qui s'en approchent ; quand tout est tenu, le plus gros poste qui n'en a pas. */
  protected readonly priorites = computed<CeQuiPresse[]>(() => {
    const d = this.lu();
    if (!d) return [];
    if (d.cycle.clos) return [{ ton: 'info', titre: texteDuSite('libelle.famille.priorite.cycle-clos'), detail: texteDuSite('libelle.famille.priorite.cycle-clos-aide') }];
    const { depasses, a_surveiller: surveiller, tenus, sans } = d.urgences;
    const points: CeQuiPresse[] = depasses.slice(0, NOMS_AU_PLUS).map((p) => ({
      ton: 'attente', titre: texteDuSite('libelle.famille.priorite.plafond-depasse', { poste: p.nom }),
      detail: p.suivi ? texteDuSite('libelle.famille.priorite.de-trop', { montant: p.suivi.depassementCents }) : '',
      ...(d.detail ? { action: texteDuSite('libelle.famille.action.comprendre'), agir: () => this.expliquer(p.id) } : {}),
    }));
    if (surveiller.length) {
      points.push({
        ton: 'info', titre: texteDuSite('libelle.famille.priorite.a-surveiller', { nombre: surveiller.length }), detail: surveiller.slice(0, NOMS_AU_PLUS).map((p) => p.nom).join(', ') + '.',
        ...(this.vue() === 'a_surveiller' ? {} : { action: texteDuSite('libelle.famille.action.les-voir'), agir: () => this.montrer('a_surveiller') }),
      });
    }
    if (points.length) return points;
    const plusGros = sans.find((p) => p.chiffres?.totalCents);
    if (tenus.length) points.push({ ton: 'succes', titre: texteDuSite('libelle.famille.cloture.postes-tenus'), detail: texteDuSite('libelle.famille.priorite.bravo') });
    if (plusGros) {
      points.push({
        ton: 'info', titre: texteDuSite('libelle.famille.priorite.sans-plafond', { poste: plusGros.nom }), detail: texteDuSite('libelle.famille.priorite.sans-plafond-detail', { montant: plusGros.chiffres!.totalCents }),
        ...(this.modifiable() ? { action: texteDuSite('libelle.budget.plafond.fixer-un-plafond'), agir: () => this.regler(plusGros) } : {}),
      });
    }
    return points;
  });
  /** Le bouton du titre : le geste utile maintenant, avec son objet. */
  protected readonly action = computed(() => {
    const d = this.lu(), depasse = d?.urgences.depasses[0];
    if (!d || d.cycle.clos) return null;
    if (depasse && d.detail) return { texte: texteDuSite('libelle.famille.action.voir-le-poste', { poste: depasse.nom }), agir: () => this.expliquer(depasse.id) };
    return this.modifiable() && d.urgences.sans.length ? { texte: texteDuSite('libelle.budget.plafond.fixer-un-plafond'), agir: () => this.regler(null) } : null;
  });

  protected montrer(vue: Vue): void { void this.ctx.setQuery({ vue: vue === 'tous' ? null : vue }, { replace: true }); }
  protected expliquer(posteId: string): void { void this.ctx.setQuery({ poste: posteId }); }
  protected readonly fixerPour = (poste: string): string => texteDuSite('libelle.famille.plafonds.fixer-pour', { poste });
  protected regler(poste: Poste | null): void { this.reglage.set({ poste }); }
}
