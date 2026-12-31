import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { CentsPipe, ShortDatePipe, shortDate } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleExplication } from '../composants/famille-explication';
import { FamilleFiche } from '../composants/famille-fiche';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite, type TonDePriorite } from '../composants/famille-priorite';
import { FamilleRegistre } from '../composants/famille-registre';
import { FamilleReplis, Replis } from '../composants/famille-replis';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVide } from '../composants/famille-vide';
import { FamilleVoirPour } from '../composants/famille-visage';
import { FILTRES_DES_MOUVEMENTS, FamilleFoyer, GestesMouvements, choixDuRegistre, jourLocal, relaisMouvements, texteDuCode, tuilesDeLaPoche, tuilesDesMouvements, type Mouvement } from '../tampon';

const VUES = [
  { cle: 'tous', nombre: 'tous', label: 'libelle.famille.filtre.tous' }, { cle: 'entrees', nombre: 'entrees', label: 'libelle.famille.filtre.entrees' }, { cle: 'depenses', nombre: 'depenses', label: 'libelle.famille.bilan.depenses' },
  { cle: 'retards', nombre: 'retards', label: 'libelle.site.calendar.en-retard' }, { cle: 'a_payer', nombre: 'aPayer', label: 'libelle.quotidien.gestion.a-payer' },
] as const;
const AXES = [
  { cle: 'poste', label: 'libelle.famille.champ.poste', titre: 'libelle.famille.mouvement.par-poste' }, { cle: 'date', label: 'libelle.site.calc-trace.date', titre: 'libelle.famille.mouvement.par-date' },
  { cle: 'personne', label: 'libelle.famille.vide.personne', titre: 'libelle.famille.mouvement.par-personne' }, { cle: 'projet', label: 'libelle.commun.projet', titre: 'libelle.famille.mouvement.par-projet' },
] as const;
interface CeQuiPresse { ton: TonDePriorite; titre: string; detail: string; action?: string; agir?: () => void }

/** Le registre : tout ce qui entre et sort sur un cycle, réuni comme on veut le lire, avec la fiche de chaque mouvement. */
@Component({
  selector: 'famille-mouvements-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, MetricTilesComponent, FamilleColonneBloc, FamilleCycles, FamilleExplication, FamilleFiche, FamilleLecture, FamillePriorite, FamilleRegistre, FamilleReplis, FamilleSection, FamilleVide, FamilleVoirPour],
  templateUrl: './famille-mouvements.page.html',
})
export class FamilleMouvementsPage {
  protected readonly relais = relaisMouvements();
  protected readonly gestes = inject(GestesMouvements);
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly ctx = inject(TamponContextePage);
  protected readonly vues = VUES;
  protected readonly axes = AXES;
  protected readonly replis = new Replis(false);
  protected readonly ecartes = new Replis(false);
  private get aujourdhui(): string { return jourLocal(); }
  private readonly lu = computed(() => this.relais.vue().donnees);
  protected readonly choix = computed(() => choixDuRegistre(this.ctx.query(), this.foyer.droits().voirBudget));
  protected readonly titre = computed(() => AXES.find((a) => a.cle === this.choix().groupe)!.titre);
  protected readonly cles = computed(() => this.lu()?.groupes.map((g) => g.id) ?? []);
  protected readonly tuiles = computed(() => { const d = this.lu(); return !d ? [] : d.bilan ? tuilesDesMouvements(d.cycle, d.bilan) : d.poche ? tuilesDeLaPoche(d.poche) : []; });

  /** Les critères en vigueur, avec le nom de ce qu'ils gardent : chacun s'enlève d'un clic. */
  protected readonly filtres = computed(() => {
    const q = this.ctx.query(), d = this.lu();
    const noms: Record<(typeof FILTRES_DES_MOUVEMENTS)[number], (valeur: string) => string | undefined> = {
      etat: (v) => texteDuCode('etat', v), nature: (v) => this.foyer.libelle('familleNature', v), posteId: (v) => d?.postes.find((p) => p.id === v)?.nom,
      membreId: (v) => this.foyer.membres().find((m) => m.id === v)?.nom, projetId: (v) => d?.projets.find((p) => p.id === v)?.titre, texte: (v) => `« ${v} »`,
    };
    return FILTRES_DES_MOUVEMENTS.flatMap((cle) => { const valeur = q.get(cle); return valeur ? [{ cle, nom: noms[cle](valeur) ?? valeur }] : []; });
  });
  /** Chercher quelque chose de précis, c'est vouloir lire les lignes : les groupes s'ouvrent. */
  protected readonly cherche = computed(() => this.filtres().length > 0 || this.choix().vue !== 'tous');

  /** Ce qui compte d'abord : un retard, un plafond dépassé, sinon le prochain règlement. */
  protected readonly priorites = computed<CeQuiPresse[]>(() => {
    const d = this.lu();
    if (!d) return [];
    if (d.cycle.clos) return [{ ton: 'info', titre: texteDuSite('libelle.famille.priorite.cycle-clos'), detail: texteDuSite('libelle.famille.priorite.cycle-clos-aide') }];
    const { retards, retard, prochain, depasses, depasse } = d.priorite;
    const points: CeQuiPresse[] = [];
    if (retard) {
      points.push({
        ton: 'danger', titre: texteDuSite('libelle.famille.priorite.retards', { nombre: retards }),
        detail: texteDuSite('libelle.famille.priorite.retard-detail', { objet: retard.libelle, montant: retard.montantCents, date: shortDate(retard.datePrevue) }),
        ...(this.peut(retard) ? { action: texteDuSite('libelle.famille.action.regler'), agir: () => this.gestes.regler(retard, this.aujourdhui) } : {}),
      });
    }
    if (depasse) {
      points.push({
        ton: 'attente', titre: texteDuSite('libelle.famille.priorite.plafond-depasse', { poste: depasse.nom }),
        detail: depasses > 1 ? texteDuSite('libelle.famille.priorite.plusieurs-depasses', { montant: depasse.depassementCents, nombre: depasses }) : texteDuSite('libelle.famille.priorite.de-trop', { montant: depasse.depassementCents }),
        action: texteDuSite('libelle.famille.action.comprendre'), agir: () => this.expliquer(depasse.posteId),
      });
    }
    if (points.length) return points;
    return [{
      ton: 'succes', titre: texteDuSite('libelle.famille.priorite.rien-ne-presse'),
      detail: prochain ? texteDuSite('libelle.famille.priorite.prochain', { objet: prochain.libelle, montant: prochain.montantCents, date: shortDate(prochain.dateCompte) }) : texteDuSite('libelle.famille.priorite.tout-est-paye'),
    }];
  });
  /** Le bouton du titre : le geste utile maintenant, avec son objet. */
  protected readonly action = computed(() => {
    const d = this.lu();
    if (!d || d.cycle.clos) return null;
    const { retard, depasse } = d.priorite;
    if (retard && this.peut(retard)) return { texte: texteDuSite('libelle.famille.action.regler-le-retard', { objet: retard.libelle }), agir: () => this.gestes.regler(retard, this.aujourdhui) };
    return depasse ? { texte: texteDuSite('libelle.famille.action.voir-le-poste', { poste: depasse.nom }), agir: () => this.expliquer(depasse.posteId) } : null;
  });

  constructor() {
    effect(() => { const ouvrir = this.cherche() || !this.foyer.droits().voirBudget; untracked(() => this.replis.tous(ouvrir)); });
  }

  private peut(m: Mouvement): boolean { return this.foyer.droits().gerer || m.prive; }
  protected choisir(cle: string, valeur: string | null): void { void this.ctx.setQuery({ [cle]: valeur }, { replace: true }); }
  protected expliquer(posteId: string): void { void this.ctx.setQuery({ poste: posteId }); }
  protected effacer(): void { void this.ctx.setQuery(Object.fromEntries([...FILTRES_DES_MOUVEMENTS, 'vue'].map((cle) => [cle, null]))); }
}
