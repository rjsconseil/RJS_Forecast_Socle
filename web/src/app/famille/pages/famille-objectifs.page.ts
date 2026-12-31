import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleObjectifCarte } from '../composants/famille-objectif-carte';
import { FamilleObjectifsChiffres } from '../composants/famille-objectifs-chiffres';
import { FamilleObjectifsFrise } from '../composants/famille-objectifs-frise';
import { FamilleObjectifsReussites } from '../composants/famille-objectifs-reussites';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleReplis, Replis } from '../composants/famille-replis';
import { FamilleReserve } from '../composants/famille-reserve';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVide } from '../composants/famille-vide';
import {
  FamilleFoyer, FamilleTextePipe, GestesEpargne, imageDeLObjectif, jourLocal, objectifQuiPresse, prioriteDesObjectifs, relaisPatrimoine,
  type LecturePatrimoine, type MouvementEpargne, type PrioriteDesObjectifs,
} from '../tampon';

/** Les objectifs en cours, dans l'ordre où on les filtre : ceux qui ont besoin d'aide d'abord. */
const ETATS = ['en_retard', 'a_surveiller', 'en_bonne_voie'];

const petitEcran = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;

/** Les objectifs de la famille : où en est chacun, pourquoi, et ce qui l'aiderait. Les filtres restent dans l'adresse. */
@Component({
  selector: 'famille-objectifs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe, FamilleTextePipe, FamilleColonneBloc, FamilleObjectifCarte, FamilleObjectifsChiffres, FamilleObjectifsFrise, FamilleObjectifsReussites, FamillePriorite, FamilleReplis, FamilleReserve, FamilleSection,
    FamilleVide,
  ],
  templateUrl: './famille-objectifs.page.html',
})
export class FamilleObjectifsPage {
  protected readonly relais = relaisPatrimoine();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected readonly etat = this.ctx.q('etat');
  protected readonly tri = this.ctx.q('tri');
  protected readonly vise = this.ctx.q('objectif');
  protected get jour(): string { return jourLocal(); }
  /** Sur un téléphone, chaque carte commence par l'essentiel ; on la déplie d'un doigt. */
  protected readonly replis = new Replis(!petitEcran());
  protected readonly abandons = signal(false);
  protected readonly priorite = prioriteDesObjectifs;
  protected readonly image = imageDeLObjectif;
  /** De quoi commencer quand la famille n'a encore aucun objectif. */
  protected readonly idees = ['libelle.famille.objectifs.idee.vacances', 'libelle.famille.objectifs.idee.reserve', 'libelle.famille.objectifs.idee.noel', 'libelle.famille.objectifs.idee.velo'].map((cle) => texteDuSite(cle));

  private readonly tous = computed(() => this.relais.vue().donnees?.objectifs ?? []);
  private readonly enCours = computed(() => this.tous().filter((o) => ETATS.includes(o.suivi.etat) || o.suivi.raison === 'reuni'));
  protected readonly dates = computed(() => this.enCours().filter((o) => o.echeance));
  protected readonly atteints = computed(() => this.tous().filter((o) => o.suivi.raison === 'atteint'));
  protected readonly abandonnes = computed(() => this.tous().filter((o) => o.suivi.etat === 'abandonne'));
  /** Les états présents, avec leur nombre. */
  protected readonly etats = computed(() => ETATS.map((code) => ({ code, nombre: this.enCours().filter((o) => o.suivi.etat === code).length })).filter((e) => e.nombre));
  protected readonly nombre = computed(() => this.enCours().length);
  protected readonly montres = computed(() => {
    const choisis = this.enCours().filter((o) => !this.etat() || o.suivi.etat === this.etat());
    return this.tri() === 'avancement' ? [...choisis].sort((a, b) => (b.chiffres.avancement ?? 0) - (a.chiffres.avancement ?? 0)) : choisis;
  });
  protected readonly cles = computed(() => this.montres().map((o) => o.id));
  protected readonly enRetard = computed(() => {
    const presse = objectifQuiPresse(this.tous());
    return presse?.suivi.etat === 'en_retard' ? presse : null;
  });

  constructor() {
    // Un lien vers un objectif amène sa carte sous les yeux.
    effect(() => {
      const id = this.vise();
      if (id && this.cles().includes(id)) setTimeout(() => document.getElementById('objectif-' + id)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }));
    });
  }

  protected choisir(filtres: Record<string, string | null>): void { void this.ctx.setQuery({ objectif: null, ...filtres }); }
  protected montrer(id: string): void { void this.ctx.setQuery({ etat: null, objectif: id }); }
  protected dernierDe(d: LecturePatrimoine, id: string): MouvementEpargne | null { return d.mouvements.find((m) => m.objectifId === id && m.sens !== 'sortie') ?? null; }
  protected agir(p: PrioriteDesObjectifs, d: LecturePatrimoine): void {
    if (p.geste === 'epargner' && p.objectif) this.gestes.epargnerPour(p.objectif, d, this.jour);
    else if (p.geste === 'atteindre' && p.objectif) this.gestes.marquerAtteint(p.objectif);
    else if (p.geste === 'creer') this.gestes.creerObjectif(d);
  }
}
