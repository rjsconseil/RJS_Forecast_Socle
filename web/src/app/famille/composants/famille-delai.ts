import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { joursAvant } from '../tampon';

/**
 * Le temps qui reste, en mots : « Aujourd'hui », « Dans 12 jours », « En retard de 3 jours ». `jours` vient du serveur quand
 * il le donne ; sinon le délai se lit sur `jour`. Un délai passé n'est un retard que si quelque chose reste à faire.
 */
@Component({
  selector: 'famille-delai',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fam-delai', '[attr.data-ton]': 'ton()', '[hidden]': 'reste() === null' },
  template: `{{ mots() }}`,
})
export class FamilleDelai {
  readonly jour = input<string | null | undefined>(null);
  readonly jours = input<number | null | undefined>(null);
  /** Rien n'est à faire : une date passée se dit « il y a 3 jours », sans alerte. */
  readonly informatif = input(false);
  /** Un compte à rebours : « J-12 ». */
  readonly court = input(false);
  /** À partir de combien de jours le délai se signale. */
  readonly proche = input(3);

  protected readonly reste = computed(() => this.jours() ?? joursAvant(this.jour()));
  protected readonly ton = computed(() => {
    const n = this.reste();
    if (n === null || this.informatif()) return null;
    return n < 0 ? 'danger' : n <= this.proche() ? 'attente' : null;
  });
  protected readonly mots = computed(() => {
    const n = this.reste();
    if (n === null) return '';
    if (n === 0) return texteDuSite('libelle.commun.aujourdhui');
    if (n > 0) return this.court() ? texteDuSite('libelle.famille.delai.j-moins', { nombre: n }) : n === 1 ? texteDuSite('libelle.famille.delai.demain') : texteDuSite('libelle.famille.projet.dans-jours', { nombre: n });
    return texteDuSite(this.informatif() ? 'libelle.famille.delai.il-y-a' : 'libelle.famille.delai.retard', { nombre: -n });
  });
}
