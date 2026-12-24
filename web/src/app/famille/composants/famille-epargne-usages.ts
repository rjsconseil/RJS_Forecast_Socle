import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { imageDeLObjectif, imageDuProjet, type LecturePatrimoine } from '../tampon';
import { FamilleRepartition, type PartDeRepartition } from './famille-repartition';
import { FamilleSection } from './famille-section';

interface Usage { id: string; image: string; nom: string; detail: string; montantCents: number; lien: string }
const USAGES_MONTRES = 6;

/** À quoi sert l'épargne : la part des objectifs, celle des projets et la part libre, puis chaque usage avec sa page. */
@Component({
  selector: 'famille-epargne-usages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, TextePipe, FamilleRepartition, FamilleSection],
  template: `
    <famille-section [titre]="'libelle.famille.patrimoine.usages.titre'" icone="patrimoine">
      <famille-repartition [parts]="parts()" [label]="'libelle.famille.patrimoine.usages.barre' | texte" />
      @if (usages().length) {
        <ul class="fam-usages">
          @for (u of usages(); track u.id) {
            <li><span class="fam-embleme" data-taille="moyen" aria-hidden="true">{{ u.image }}</span><a [routerLink]="u.lien"><b>{{ u.nom }}</b><small>{{ u.detail }}</small></a><strong>{{ u.montantCents | cents: 'carte' }}</strong></li>
          }
        </ul>
        @if (reste() > 0) { <a class="fam-lien" [routerLink]="objectifs">{{ 'libelle.famille.patrimoine.usages.autres' | texte: { nombre: reste() } }}</a> }
      }
    </famille-section>
  `,
})
export class FamilleEpargneUsages {
  readonly lecture = input.required<LecturePatrimoine>();
  protected readonly objectifs = familleUrl('objectifs');
  protected readonly parts = computed<PartDeRepartition[]>(() => {
    const p = this.lecture().courant;
    if (!p) return [];
    return [
      { cle: 'objectifs', libelle: texteDuSite('libelle.famille.page.objectifs'), montantCents: p.affecteCents, ton: 't4', lien: this.objectifs },
      { cle: 'projets', libelle: texteDuSite('libelle.site.projects-board.projets'), montantCents: p.reserveCents, ton: 't1', lien: familleUrl('projets') },
      { cle: 'libre', libelle: texteDuSite('libelle.famille.patrimoine.usages.libre'), montantCents: p.libreCents, ton: p.libreCents < 0 ? 'depasse' : 't6' },
    ];
  });
  /** Chaque objectif et chaque projet qui tient une part de l'épargne, du plus gros au plus petit. */
  private readonly tous = computed<Usage[]>(() => [
    ...this.lecture().objectifs.filter((o) => o.chiffres.placeCents > 0).map((o) => ({
      id: o.id, image: imageDeLObjectif(o), nom: o.nom, montantCents: o.chiffres.placeCents, lien: this.objectifs,
      detail: texteDuSite(o.suivi.etat === 'atteint' ? 'libelle.famille.patrimoine.usages.objectif-atteint' : 'libelle.famille.patrimoine.usages.objectif', { montant: o.cibleCents }),
    })),
    ...this.lecture().projets.filter((p) => p.restePatrimoineCents > 0).map((p) => ({
      id: p.id, image: imageDuProjet(p.gabarit), nom: p.titre, montantCents: p.restePatrimoineCents, lien: familleProjetUrl(p.id),
      detail: texteDuSite(p.reglePatrimoineCents ? 'libelle.famille.patrimoine.usages.projet-paye' : 'libelle.famille.patrimoine.usages.projet', { montant: p.reglePatrimoineCents }),
    })),
  ].sort((a, b) => b.montantCents - a.montantCents));
  protected readonly usages = computed(() => this.tous().slice(0, USAGES_MONTRES));
  protected readonly reste = computed(() => this.tous().length - this.usages().length);
}
