import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleClotureEpargne } from '../composants/famille-cloture-epargne';
import { FamilleClotureEtape } from '../composants/famille-cloture-etape';
import { FamilleCloturePartage } from '../composants/famille-cloture-partage';
import { FamilleClotureResultat } from '../composants/famille-cloture-resultat';
import { FamilleClotureTete } from '../composants/famille-cloture-tete';
import { FamilleClotureVerifier } from '../composants/famille-cloture-verifier';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleReplis, Replis } from '../composants/famille-replis';
import { FamilleReserve } from '../composants/famille-reserve';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesEpargne, GestesMouvements, aCloreAvant, jourDansLeCycle, jourLocal, moisSeul, nomDeLEtape, prioriteDeLaCloture, relaisCloture, type EtapeDeCloture, type LectureCloture, type PrioriteDeLaCloture } from '../tampon';

const petitEcran = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;
/** Au téléphone, une seule étape s'ouvre : celle qui bloque, sinon la première à surveiller, sinon la dernière. */
const etapeQuiPresse = (etapes: readonly EtapeDeCloture[]) => (etapes.find((e) => e.etat === 'a_faire') ?? etapes.find((e) => e.etat === 'a_surveiller'))?.cle ?? 'clore';

/** Fermer un cycle en cinq étapes : vérifier, régler, partager, mettre de côté, clore. Ce qui est à jour reste replié. */
@Component({
  selector: 'famille-cloture-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, PercentPipe, TextePipe, FamilleColonneBloc, FamilleClotureEpargne, FamilleClotureEtape, FamilleCloturePartage, FamilleClotureResultat, FamilleClotureTete, FamilleClotureVerifier, FamilleMouvements,
    FamillePriorite, FamilleReplis, FamilleReserve,
  ],
  templateUrl: './famille-cloture.page.html',
})
export class FamilleCloturePage {
  protected readonly relais = relaisCloture();
  protected readonly gestes = inject(GestesEpargne);
  private readonly mouvementsGestes = inject(GestesMouvements);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected get jour(): string { return jourLocal(); }
  protected readonly bilans = familleUrl('bilans');
  protected readonly mouvements = familleUrl('mouvements');
  protected readonly recapitulatif = familleUrl('recapitulatif');
  protected readonly priorite = prioriteDeLaCloture;
  protected readonly avant = aCloreAvant;
  protected readonly mois = moisSeul;
  protected readonly jourDuGeste = jourDansLeCycle;
  protected readonly titre = nomDeLEtape;
  protected readonly cles = ['verifier', 'regler', 'partager', 'epargner', 'clore'];
  protected readonly replis = new Replis(true);
  protected readonly le = (iso: string) => dateEnClair(iso, 'jourMoisAnnee', { local: true });

  private readonly cycleLu = computed(() => this.relais.vue().donnees?.cycle.cle ?? null);
  constructor() {
    // À l'ouverture d'un cycle, une étape à jour est repliée : on voit d'abord ce qui reste à faire.
    effect(() => {
      if (!this.cycleLu()) return;
      untracked(() => {
        const etapes = this.relais.vue().donnees?.etapes ?? [], seule = petitEcran() ? etapeQuiPresse(etapes) : null;
        this.replis.tous(true);
        for (const e of etapes) if (seule ? e.cle !== seule : e.etat === 'a_jour' && e.cle !== 'clore') this.replis.basculer(e.cle);
      });
    });
  }

  /** Ce que comptait le cycle, et ce qui en est fait : les revenus, les dépenses, les échanges avec le pot commun. */
  protected readonly faits = ({ suivi: s }: LectureCloture) => [
    { cle: 'recettes', texte: 'libelle.famille.chiffre.revenus-recus', faits: s.recettesFaites, total: s.recettes },
    { cle: 'depenses', texte: 'libelle.famille.cloture.faits.depenses', faits: s.depensesFaites, total: s.depenses },
    { cle: 'internes', texte: 'libelle.famille.cloture.faits.internes', faits: s.internesFaits, total: s.internes },
  ].filter((f) => f.total);

  /** Un mouvement oublié, noté au dernier jour du cycle, déjà payé. */
  protected ajouterUnOubli(d: LectureCloture): void {
    const jour = jourDansLeCycle(d.cycle);
    void this.mouvementsGestes.saisir({ dejaRegle: true, datePrevue: jour, datePaiement: jour });
  }
  protected choisir(cycle: string): void { void this.ctx.setQuery({ cycle }); }
  /** Déplie une étape et l'amène sous les yeux. */
  protected ouvrir(cle: string): void {
    if (!this.replis.estOuvert(cle)) this.replis.basculer(cle);
    setTimeout(() => document.getElementById('etape-' + cle)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  }
  protected agir(p: PrioriteDeLaCloture, d: LectureCloture): void {
    const [point] = d.points;
    if (p.geste === 'clore') this.gestes.cloturer(d, this.jour);
    else if (p.geste === 'regler' && point) this.mouvementsGestes.regler(point, this.jour);
  }
}
